const { db } = require('../models');
const AuthService = require('./auth.service');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');

const cari = async (id) => {
  const siswa = await db.Siswa.findByPk(id);
  if (!siswa) throw new AppError(404, 'Siswa tidak ditemukan', { code: 'SISWA_NOT_FOUND' });
  return siswa;
};

class SiswaService {
  /** REQ-53: memakai alur registrasi agar cek unik dan hash kata sandi sama. */
  static async create(data, ctx) {
    return AuthService.register({ ...data, role: 'siswa' }, { ...ctx, disetujui: true }); // ditambah Guru: langsung aktif
  }

  /** Akun yang mendaftar sendiri dan belum diputuskan */
  static async pending() {
    const [rows, kelas] = await Promise.all([
      db.Siswa.findAll({ where: { disetujui: false }, order: [['nama', 'ASC']] }),
      db.Kelas.findAll(),
    ]);
    const nama = new Map(kelas.map((k) => [k.id, k.nama]));
    return rows.map((s) => ({ id: s.id, nis: s.nis, nama: s.nama, email: s.email, kelas: nama.get(s.kelasId) || '-' }));
  }

  static async approve(id, guruId) {
    const siswa = await cari(id);
    await siswa.update({ disetujui: true });
    logger.audit('siswa_approved', { siswaId: id, guruId });
    return { id };
  }

  /** Menolak = menghapus akun yang masih menunggu, supaya NIS dan email bisa dipakai lagi */
  static async reject(id, guruId) {
    const siswa = await cari(id);
    if (siswa.disetujui) throw new AppError(409, 'Akun sudah disetujui', { code: 'ALREADY_APPROVED' });
    await siswa.destroy();
    logger.audit('siswa_rejected', { siswaId: id, guruId });
    return { id };
  }

  /** REQ-55: ubah NIS, nama, kelas. Baris nilai tidak disentuh. */
  static async update(id, { nis, nama, kelasId }) {
    const siswa = await cari(id);
    const pemilik = await db.Siswa.findOne({ where: { nis } });
    if (pemilik && pemilik.id !== siswa.id) {
      throw new AppError(409, 'Data sudah terdaftar', { code: 'DUPLICATE', errors: [{ field: 'nis', message: 'NIS sudah terdaftar' }] });
    }
    if (!(await db.Kelas.findByPk(kelasId))) {
      throw new AppError(422, 'Validasi gagal', { code: 'VALIDATION_ERROR', errors: [{ field: 'kelasId', message: 'Kelas tidak ditemukan' }] });
    }
    await siswa.update({ nis, nama, kelasId });
    return { id: siswa.id, nis, nama, kelasId };
  }

  /** REQ-56: nilai dan refresh token siswa ikut terhapus (CASCADE). */
  static async remove(id, guruId) {
    const siswa = await cari(id);
    await siswa.destroy();
    logger.audit('siswa_deleted', { siswaId: id, guruId });
    return { id };
  }
}

module.exports = SiswaService;
