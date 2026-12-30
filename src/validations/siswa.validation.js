const { body, param } = require('express-validator');
const { register } = require('./auth.validation');

const id = param('siswaId').isInt({ min: 1 }).withMessage('Siswa tidak valid').toInt();

const dataSiswa = [
  body('nis').trim().notEmpty().withMessage('NIS wajib diisi')
    .isLength({ max: 30 }).withMessage('NIS maksimal 30 karakter')
    .matches(/^[0-9]+$/).withMessage('NIS hanya boleh berisi angka'),
  body('nama').trim().notEmpty().withMessage('Nama wajib diisi')
    .isLength({ max: 120 }).withMessage('Nama maksimal 120 karakter')
    .bail().matches(/^[\p{L} .'-]+$/u).withMessage('Nama tidak boleh berisi angka atau simbol'),
  body('kelasId').notEmpty().withMessage('Kelas wajib dipilih')
    .bail().isInt({ min: 1 }).withMessage('Kelas tidak valid').toInt(),
];

// Tambah siswa memakai aturan yang sama dengan registrasi (email & kata sandi awal)
exports.create = [(req, res, next) => { req.body = { ...req.body, role: 'siswa' }; next(); }, ...register];
exports.update = [id, ...dataSiswa];
exports.remove = [id];
