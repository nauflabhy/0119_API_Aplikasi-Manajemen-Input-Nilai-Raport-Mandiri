const config = require('../config/env');
const { db } = require('../models');
const AkademikService = require('./akademik.service');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { hitungNilaiAkhir } = require('../utils/nilai.util');

const serialize = (n) => ({
  id: n.id,
  siswaId: n.siswaId,
  kelasId: n.kelasId,
  semesterId: n.semesterId,
  mataPelajaranId: n.mataPelajaranId,
  tugas: n.tugas,
  uts: n.uts,
  uas: n.uas,
  nilaiAkhir: n.nilaiAkhir,
  updatedAt: n.updatedAt,
});

/** REQ-25: Simpan ditolak bila Total belum ditekan atau nilai diubah setelah Total. */
const verifikasiNilaiAkhir = ({ tugas, uts, uas, nilaiAkhir }) => {
  const hitung = hitungNilaiAkhir({ tugas, uts, uas });
  if (Math.abs(hitung - nilaiAkhir) > 0.005) {
    throw new AppError(422, 'Nilai akhir belum berlaku, tekan Total ulang sebelum Simpan', {
      code: 'TOTAL_OUTDATED',
      errors: [{ field: 'nilaiAkhir', message: 'Tekan Total ulang karena nilai berubah' }],
    });
  }
  return hitung;
};

class NilaiService {
  static bobot() {
    return { ...config.nilai.bobot };
  }

  /** REQ-23, REQ-24: perhitungan "Total" dilakukan server dengan bobot yang dikonfigurasi */
  static hitung({ tugas, uts, uas }) {
    return { tugas, uts, uas, nilaiAkhir: hitungNilaiAkhir({ tugas, uts, uas }), bobot: NilaiService.bobot() };
  }

  /** REQ-21: data form input (terisi bila nilai sudah ada) */
  static async form({ siswaId, mataPelajaranId, kelasId, semesterId }) {
    const { kelas, semester } = await AkademikService.resolveKelasSemester(kelasId, semesterId);
    const siswa = await AkademikService.assertSiswaDiKelas(siswaId, kelasId);
    const kelasMapel = await db.KelasMapel.findOne({
      where: { kelasId, semesterId, mataPelajaranId },
      include: [{ model: db.MataPelajaran, as: 'mataPelajaran' }],
    });
    if (!kelasMapel) {
      throw new AppError(404, 'Mata pelajaran tidak tersedia pada kelas dan semester ini', { code: 'MAPEL_NOT_FOUND' });
    }
    const nilai = await db.Nilai.findOne({ where: { siswaId, mataPelajaranId, semesterId } });
    return {
      siswa: { id: siswa.id, nis: siswa.nis, nama: siswa.nama },
      kelas: { id: kelas.id, nama: kelas.nama },
      semester: { id: semester.id, jenis: semester.jenis, tahunAjaran: semester.tahunAjaran },
      mataPelajaran: { id: kelasMapel.mataPelajaran.id, nama: kelasMapel.mataPelajaran.nama },
      nilai: nilai ? serialize(nilai) : null,
      bobot: NilaiService.bobot(),
    };
  }

  static async getById(id) {
    const nilai = await db.Nilai.findByPk(id);
    if (!nilai) throw new AppError(404, 'Nilai tidak ditemukan', { code: 'NILAI_NOT_FOUND' });
    return nilai;
  }

  /** Create (REQ-25, REQ-26) */
  static async create(guru, payload) {
    const { siswaId, kelasId, semesterId, mataPelajaranId } = payload;
    // Validasi konteks: kelas-semester, siswa di kelas, mapel tersedia
    await NilaiService.form({ siswaId, mataPelajaranId, kelasId, semesterId });
    const nilaiAkhir = verifikasiNilaiAkhir(payload);

    const existing = await db.Nilai.findOne({ where: { siswaId, mataPelajaranId, semesterId } });
    if (existing) {
      throw new AppError(409, 'Nilai untuk mata pelajaran ini sudah ada, gunakan ubah nilai', {
        code: 'NILAI_EXISTS',
        errors: [{ field: 'mataPelajaranId', message: `Nilai sudah ada (id ${existing.id})` }],
      });
    }

    const nilai = await db.Nilai.create({
      siswaId, kelasId, semesterId, mataPelajaranId,
      tugas: payload.tugas, uts: payload.uts, uas: payload.uas, nilaiAkhir,
      diinputOlehGuruId: guru.id,
    });
    logger.audit('nilai_created', { nilaiId: nilai.id, siswaId, mataPelajaranId, semesterId, guruId: guru.id });
    return serialize(nilai);
  }

  /** Update (REQ-27) */
  static async update(guru, id, payload) {
    const nilai = await NilaiService.getById(id);
    const nilaiAkhir = verifikasiNilaiAkhir(payload);
    await nilai.update({
      tugas: payload.tugas, uts: payload.uts, uas: payload.uas, nilaiAkhir,
      diinputOlehGuruId: guru.id,
    });
    logger.audit('nilai_updated', { nilaiId: nilai.id, siswaId: nilai.siswaId, guruId: guru.id });
    return serialize(nilai);
  }

  /** Delete / mengosongkan nilai (REQ-28); dicatat pada log (NFR-16) */
  static async remove(guru, id) {
    const nilai = await NilaiService.getById(id);
    const snapshot = {
      nilaiId: nilai.id, siswaId: nilai.siswaId, mataPelajaranId: nilai.mataPelajaranId,
      semesterId: nilai.semesterId, nilaiAkhirSebelumnya: nilai.nilaiAkhir, guruId: guru.id,
    };
    await nilai.destroy();
    logger.audit('nilai_deleted', snapshot);
  }
}

module.exports = NilaiService;
