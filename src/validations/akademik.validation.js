const { param, query } = require('express-validator');

const id = (loc, name, label) => loc(name).isInt({ min: 1 }).withMessage(`${label} tidak valid`).toInt();

// REQ-16: kelas dan semester wajib dipilih sebelum data ditampilkan
exports.pilihKelasSemester = [
  query('kelasId').notEmpty().withMessage('Kelas belum dipilih')
    .bail().isInt({ min: 1 }).withMessage('Kelas tidak valid').toInt(),
  query('semesterId').notEmpty().withMessage('Semester belum dipilih')
    .bail().isInt({ min: 1 }).withMessage('Semester tidak valid').toInt(),
];

exports.daftarSiswa = [
  id(param, 'kelasId', 'Kelas'),
  query('semesterId').notEmpty().withMessage('Semester belum dipilih')
    .bail().isInt({ min: 1 }).withMessage('Semester tidak valid').toInt(),
  query('search').optional().trim().isLength({ max: 100 }).withMessage('Kata kunci maksimal 100 karakter'),
];

exports.mapelSiswa = [
  id(param, 'siswaId', 'Siswa'),
  ...exports.pilihKelasSemester,
];

exports.formNilai = [
  id(param, 'siswaId', 'Siswa'),
  id(param, 'mataPelajaranId', 'Mata pelajaran'),
  ...exports.pilihKelasSemester,
];

exports.filterKelas = [
  query('search').optional().trim().isLength({ max: 100 }).withMessage('Kata kunci maksimal 100 karakter'),
];

exports.filterSemester = [
  query('aktif').optional().isIn(['true', 'false']).withMessage('aktif harus true atau false'),
];
