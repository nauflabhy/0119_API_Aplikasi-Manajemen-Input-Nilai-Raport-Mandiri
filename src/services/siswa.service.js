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
    return AuthService.register({ ...data, role: 'siswa' }, ctx);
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
