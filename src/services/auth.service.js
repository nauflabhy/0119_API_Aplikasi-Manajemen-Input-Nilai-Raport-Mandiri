const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const { db } = require('../models');
const TokenService = require('./token.service');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

// Hash tiruan agar waktu respons sama baik email ada maupun tidak (cegah user enumeration)
const DUMMY_HASH = bcrypt.hashSync('dummy-password-timing', config.security.bcryptRounds);

const GENERIC_LOGIN_ERROR = 'Email atau kata sandi salah'; // REQ-7

const hash = (s) => crypto.createHash('sha256').update(String(s ?? '').trim()).digest();
const kodeGuruBenar = (kode) => config.kodeGuru !== '' && crypto.timingSafeEqual(hash(kode), hash(config.kodeGuru));

/** Profil yang dikirim ke aplikasi (tanpa password / status kunci). */
const buildProfile = async (role, account) => {
  const base = { id: account.id, role, email: account.email, nama: account.nama };
  if (role === 'guru') return { ...base, nip: account.nip };

  const kelas = await db.Kelas.findByPk(account.kelasId, { attributes: ['id', 'nama', 'tahunAjaran'] });
  return { ...base, nis: account.nis, kelas };
};

class AuthService {
  /** Pilihan kelas untuk dropdown registrasi Siswa (publik): kelas pada tahun ajaran aktif. */
  static async listKelasRegistrasi() {
    const aktif = await db.Semester.findAll({ where: { aktif: true }, attributes: ['tahunAjaran'], group: ['tahunAjaran'] });
    const tahun = aktif.map((s) => s.tahunAjaran);
    return db.Kelas.findAll({
      where: { tahunAjaran: tahun },
      attributes: ['id', 'nama', 'tahunAjaran'],
      order: [['nama', 'ASC']],
    });
  }

  /** REQ-2..6 */
  static async register(data, ctx = {}) {
    // Diperiksa paling awal agar orang tanpa kode tidak bisa mengecek NIP / email terdaftar
    if (data.role === 'guru' && !kodeGuruBenar(data.kodeSekolah)) {
      logger.warn('register_guru_rejected', { ip: ctx.ip });
      throw new AppError(403, 'Kode sekolah tidak valid', {
        code: 'INVALID_SCHOOL_CODE',
        errors: [{ field: 'kodeSekolah', message: 'Kode sekolah tidak valid' }],
      });
    }
    const t = await db.sequelize.transaction();
    try {
      const errors = [];

      // Email harus unik di seluruh akun (Guru maupun Siswa)
      const [guruEmail, siswaEmail] = await Promise.all([
        db.Guru.findOne({ where: { email: data.email }, transaction: t }),
        db.Siswa.findOne({ where: { email: data.email }, transaction: t }),
      ]);
      if (guruEmail || siswaEmail) errors.push({ field: 'email', message: 'Email sudah digunakan' });

      let kelas = null;
      if (data.role === 'guru') {
        const nipTaken = await db.Guru.findOne({ where: { nip: data.nip }, transaction: t });
        if (nipTaken) errors.push({ field: 'nip', message: 'NIP sudah terdaftar' });
      } else {
        const nisTaken = await db.Siswa.findOne({ where: { nis: data.nis }, transaction: t });
        if (nisTaken) errors.push({ field: 'nis', message: 'NIS sudah terdaftar' });

        kelas = await db.Kelas.findByPk(data.kelasId, { transaction: t });
        if (!kelas) errors.push({ field: 'kelasId', message: 'Kelas tidak ditemukan' });
      }

      if (errors.length) {
        const status = errors.some((e) => e.field === 'kelasId') ? 422 : 409;
        throw new AppError(status, status === 409 ? 'Data sudah terdaftar' : 'Validasi gagal', {
          code: status === 409 ? 'DUPLICATE' : 'VALIDATION_ERROR',
          errors,
        });
      }

      const password = await bcrypt.hash(data.password, config.security.bcryptRounds); // NFR-10
      let account;
      if (data.role === 'guru') {
        account = await db.Guru.create(
          { nip: data.nip, nama: data.nama, email: data.email, password },
          { transaction: t },
        );
      } else {
        account = await db.Siswa.create(
          { nis: data.nis, nama: data.nama, email: data.email, password, kelasId: kelas.id, disetujui: ctx.disetujui === true },
          { transaction: t },
        );
      }

      await t.commit();
      logger.audit('register', { role: data.role, email: data.email, ip: ctx.ip }); // NFR-16
      return { id: account.id, role: data.role, email: account.email };
    } catch (error) {
      await t.rollback();
      throw error;
    }
  }

  /** REQ-1, REQ-7, REQ-12 */
  static async login(email, password, ctx = {}) {
    // unscoped(): ambil kolom password & status kunci yang disembunyikan secara bawaan
    // ctx.role = peran yang dipilih di layar Masuk; hanya akun peran itu yang dicari
    let role = 'guru';
    let account = ctx.role === 'siswa' ? null : await db.Guru.unscoped().findOne({ where: { email } });
    if (!account && ctx.role !== 'guru') {
      role = 'siswa';
      account = await db.Siswa.unscoped().findOne({ where: { email } });
    }

    if (!account) {
      await bcrypt.compare(password, DUMMY_HASH);
      logger.warn('login_failed', { email, reason: 'unknown_email', ip: ctx.ip });
      throw new AppError(401, GENERIC_LOGIN_ERROR, { code: 'INVALID_CREDENTIALS' });
    }

    // REQ-12: akun terkunci sementara
    if (account.lockedUntil && account.lockedUntil > new Date()) {
      const menit = Math.ceil((account.lockedUntil - Date.now()) / 60000);
      logger.warn('login_blocked_locked', { role, accountId: account.id, ip: ctx.ip });
      throw new AppError(423, `Akun dikunci sementara karena terlalu banyak percobaan gagal. Coba lagi dalam ${menit} menit.`, {
        code: 'ACCOUNT_LOCKED',
      });
    }

    const match = await bcrypt.compare(password, account.password);
    if (!match) {
      const failed = account.failedLoginCount + 1;
      if (failed >= config.security.maxLoginAttempts) {
        await account.update({
          failedLoginCount: 0,
          lockedUntil: new Date(Date.now() + config.security.lockMinutes * 60 * 1000),
        });
        logger.warn('account_locked', { role, accountId: account.id, email, ip: ctx.ip });
      } else {
        await account.update({ failedLoginCount: failed });
      }
      logger.warn('login_failed', { role, accountId: account.id, email, attempt: failed, ip: ctx.ip }); // NFR-16
      throw new AppError(401, GENERIC_LOGIN_ERROR, { code: 'INVALID_CREDENTIALS' });
    }

    // Diperiksa setelah kata sandi benar agar status akun tidak bisa ditebak orang lain
    if (role === 'siswa' && !account.disetujui) {
      throw new AppError(403, 'Akun Anda masih menunggu persetujuan Guru', { code: 'ACCOUNT_PENDING' });
    }

    if (account.failedLoginCount > 0 || account.lockedUntil) {
      await account.update({ failedLoginCount: 0, lockedUntil: null });
    }

    await TokenService.purgeExpired(role, account);
    const tokens = await TokenService.issuePair(role, account);
    logger.info('login_success', { role, accountId: account.id, ip: ctx.ip });

    return {
      user: await buildProfile(role, account),
      ...tokens,
      sessionIdleTimeoutMinutes: config.session.idleTimeoutMinutes, // REQ-11 (dipakai aplikasi)
    };
  }

  /** REQ-9 */
  static async refresh(rawToken) {
    const { role, tokens } = await TokenService.rotate(rawToken);
    return { ...tokens, role, sessionIdleTimeoutMinutes: config.session.idleTimeoutMinutes };
  }

  /** REQ-11 */
  static async logout(rawToken) {
    await TokenService.revoke(rawToken);
  }

  static me(reqUser) {
    return buildProfile(reqUser.role, reqUser.guru || reqUser.siswa);
  }
}

module.exports = AuthService;
