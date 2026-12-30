const { Op } = require('sequelize');
const { db } = require('../models');
const AppError = require('../utils/AppError');
const { escapeLike } = require('../utils/nilai.util');

const BELUM_ADA_NILAI = 'Belum ada nilai'; // REQ-31

class AkademikService {
  /** REQ-14: pilihan semester Ganjil / Genap pada tahun ajaran aktif */
  static async listSemester({ aktif, search } = {}) {
    const where = {};
    if (search) {
      const s = { [Op.like]: `%${escapeLike(search)}%` };
      where[Op.or] = [{ tahunAjaran: s }, { jenis: s }]; // REQ-42
    }
    if (aktif !== undefined) where.aktif = aktif === 'true';
    return db.Semester.findAll({ where, order: [['tahunAjaran', 'DESC'], ['jenis', 'ASC']] });
  }

  /** REQ-15: Guru melihat semua kelas; Siswa hanya kelas tempat ia tercatat */
  static async listKelas(requester, { search } = {}) {
    const where = {};
    if (search) where.nama = { [Op.like]: `%${escapeLike(search)}%` };

    if (requester.role === 'guru') {
      // REQ-44: sertakan jumlah siswa
      const rows = await db.Kelas.findAll({ where, order: [['nama', 'ASC']] });
      return Promise.all(rows.map(async (k) => ({ ...k.get(), jumlahSiswa: await db.Siswa.count({ where: { kelasId: k.id, disetujui: true } }) })));
    }
    if (!requester.siswa) return [];
    return db.Kelas.findAll({ where: { ...where, id: requester.siswa.kelasId }, order: [['nama', 'ASC']] });
  }

  /** Pastikan kelas & semester ada dan berada pada tahun ajaran yang sama. */
  static async resolveKelasSemester(kelasId, semesterId) {
    const [kelas, semester] = await Promise.all([db.Kelas.findByPk(kelasId), db.Semester.findByPk(semesterId)]);
    if (!kelas) throw new AppError(404, 'Kelas tidak ditemukan', { code: 'KELAS_NOT_FOUND' });
    if (!semester) throw new AppError(404, 'Semester tidak ditemukan', { code: 'SEMESTER_NOT_FOUND' });
    if (kelas.tahunAjaran !== semester.tahunAjaran) {
      throw new AppError(422, 'Semester tidak sesuai dengan tahun ajaran kelas', { code: 'TAHUN_AJARAN_MISMATCH' });
    }
    return { kelas, semester };
  }

  static async assertSiswaDiKelas(siswaId, kelasId) {
    const siswa = await db.Siswa.findByPk(siswaId);
    if (!siswa) throw new AppError(404, 'Siswa tidak ditemukan', { code: 'SISWA_NOT_FOUND' });
    if (siswa.kelasId !== kelasId) throw new AppError(422, 'Siswa tidak tercatat pada kelas ini', { code: 'SISWA_NOT_IN_KELAS' });
    return siswa;
  }

  /** REQ-17, REQ-19: daftar siswa (nama & NIS) diurutkan menurut nama + pencarian */
  static async listSiswa({ kelasId, semesterId, search }) {
    const { kelas, semester } = await AkademikService.resolveKelasSemester(kelasId, semesterId);

    const siswaWhere = { kelasId, disetujui: true };
    if (search) {
      const like = { [Op.like]: `%${escapeLike(search)}%` };
      siswaWhere[Op.or] = [{ nama: like }, { nis: like }];
    }

    const siswa = await db.Siswa.findAll({
      where: siswaWhere,
      attributes: ['id', 'nis', 'nama'],
      order: [['nama', 'ASC']],
    });
    return { kelas, semester, siswa };
  }

  /**
   * Daftar mata pelajaran siswa pada kelas & semester terpilih beserta nilai akhir.
   * Dipakai Guru (REQ-20) dan Siswa (REQ-18, REQ-30). Mata pelajaran tanpa nilai
   * ditampilkan "Belum ada nilai", bukan 0 (REQ-31).
   */
  static async daftarMapelDenganNilai(siswaId, kelasId, semesterId) {
    const rows = await db.KelasMapel.findAll({
      where: { kelasId, semesterId },
      include: [{ model: db.MataPelajaran, as: 'mataPelajaran', attributes: ['id', 'nama'] }],
    });
    const nilaiRows = await db.Nilai.findAll({ where: { siswaId, semesterId } });
    const nilaiByMapel = new Map(nilaiRows.map((n) => [n.mataPelajaranId, n]));

    return rows
      .map((r) => {
        const n = nilaiByMapel.get(r.mataPelajaranId);
        return {
          mataPelajaranId: r.mataPelajaranId,
          nama: r.mataPelajaran.nama,
          nilaiId: n ? n.id : null,
          nilaiAkhir: n ? n.nilaiAkhir : null,
          keterangan: n ? null : BELUM_ADA_NILAI,
        };
      })
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  }

  /** REQ-20 (Guru) dengan pembatasan Siswa hanya miliknya sendiri (REQ-10, REQ-32) */
  static async mapelSiswa(requester, { siswaId, kelasId, semesterId }) {
    if (requester.role === 'siswa' && requester.siswa?.id !== siswaId) {
      throw new AppError(403, 'Anda hanya dapat melihat nilai milik sendiri', { code: 'FORBIDDEN' });
    }
    const { kelas, semester } = await AkademikService.resolveKelasSemester(kelasId, semesterId);
    const siswa = await AkademikService.assertSiswaDiKelas(siswaId, kelasId);
    const mapel = await AkademikService.daftarMapelDenganNilai(siswaId, kelasId, semesterId);
    return {
      siswa: { id: siswa.id, nis: siswa.nis, nama: siswa.nama },
      kelas: { id: kelas.id, nama: kelas.nama },
      semester: { id: semester.id, jenis: semester.jenis, tahunAjaran: semester.tahunAjaran },
      mataPelajaran: mapel,
    };
  }
}

module.exports = AkademikService;
