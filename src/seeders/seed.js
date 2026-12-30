/**
 * Data awal (SRS 2.5 & 2.7): kelas, mata pelajaran, dan semester disiapkan di basis data
 * karena tidak ada peran Admin pada rilis ini. Siswa memilih kelasnya sendiri saat registrasi.
 * Idempotent: aman dijalankan berulang kali.   Jalankan: npm run seed
 */
const { db, connectDB } = require('../models');

const TAHUN_AJARAN = '2026/2027';

const MAPEL = [
  'Matematika', 'Bahasa Indonesia', 'Bahasa Inggris', 'Fisika', 'Kimia',
  'Biologi', 'Pendidikan Agama', 'PPKn', 'Sejarah Indonesia', 'PJOK',
];

const KELAS = [
  { nama: 'X IPA 1', jumlahMapel: 8 },
  { nama: 'X IPA 2', jumlahMapel: 8 },
  { nama: 'XI IPA 1', jumlahMapel: 10 },
];

const run = async () => {
  await connectDB();
  const t = await db.sequelize.transaction();
  try {
    const semesters = [];
    for (const jenis of ['Ganjil', 'Genap']) {
      const [s] = await db.Semester.findOrCreate({
        where: { jenis, tahunAjaran: TAHUN_AJARAN },
        defaults: { aktif: true },
        transaction: t,
      });
      semesters.push(s);
    }

    const mapel = [];
    for (const nama of MAPEL) {
      const [m] = await db.MataPelajaran.findOrCreate({ where: { nama }, transaction: t });
      mapel.push(m);
    }

    for (const k of KELAS) {
      const [kelas] = await db.Kelas.findOrCreate({
        where: { nama: k.nama, tahunAjaran: TAHUN_AJARAN },
        transaction: t,
      });

      // Contoh: tiap kelas memakai sebagian / seluruh mata pelajaran
      const daftarMapel = mapel.slice(0, k.jumlahMapel);
      for (const s of semesters) {
        for (const m of daftarMapel) {
          await db.KelasMapel.findOrCreate({
            where: { kelasId: kelas.id, mataPelajaranId: m.id, semesterId: s.id },
            transaction: t,
          });
        }
      }
    }

    await t.commit();
    console.log('Seed selesai: 2 semester, %d mata pelajaran, %d kelas.', MAPEL.length, KELAS.length);
  } catch (err) {
    await t.rollback();
    console.error('Seed gagal:', err);
    process.exitCode = 1;
  } finally {
    await db.sequelize.close();
  }
};

run();
