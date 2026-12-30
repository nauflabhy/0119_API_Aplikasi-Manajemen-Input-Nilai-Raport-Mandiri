const { db } = require('../models');
const AkademikService = require('./akademik.service');
const AppError = require('../utils/AppError');
const { tanggalCetakWIB } = require('../utils/nilai.util');

class RaportService {
  /** REQ-18, REQ-30: Siswa melihat data dirinya, mata pelajaran, dan nilai akhir */
  static async lihat(requester, { kelasId, semesterId }) {
    const siswa = requester.siswa;
    if (!siswa) throw new AppError(403, 'Akun siswa tidak ditemukan', { code: 'FORBIDDEN' });

    const { kelas, semester } = await AkademikService.resolveKelasSemester(kelasId, semesterId);
    // REQ-15: hanya kelas tempat siswa tercatat
    if (siswa.kelasId !== kelasId) throw new AppError(403, 'Anda tidak tercatat pada kelas ini', { code: 'FORBIDDEN' });

    const mataPelajaran = await AkademikService.daftarMapelDenganNilai(siswa.id, kelasId, semesterId);
    return {
      siswa: { id: siswa.id, nis: siswa.nis, nama: siswa.nama },
      kelas: { id: kelas.id, nama: kelas.nama },
      semester: { id: semester.id, jenis: semester.jenis, tahunAjaran: semester.tahunAjaran },
      mataPelajaran,
    };
  }

  /**
   * REQ-33..35: data untuk berkas PDF. PDF dibuat di aplikasi (disimpan ke penyimpanan lokal);
   * server menjamin isi identik dengan layar (NFR-19) dan menolak bila belum ada nilai sama sekali.
   */
  static async cetak(requester, params) {
    const data = await RaportService.lihat(requester, params);
    const adaNilai = data.mataPelajaran.some((m) => m.nilaiAkhir !== null);
    if (!adaNilai) {
      throw new AppError(422, 'Belum ada nilai pada kelas dan semester ini, PDF tidak dapat dibuat', {
        code: 'NO_GRADES',
      });
    }
    return { ...data, tanggalCetak: tanggalCetakWIB() };
  }
}

module.exports = RaportService;
