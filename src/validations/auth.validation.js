const { body } = require('express-validator');
const config = require('../config/env');

const min = config.security.minPasswordLength;

// REQ-5 / REQ-3 / REQ-4: semua kolom wajib, email valid, kata sandi minimal 8 karakter.
// Keunikan email / NIP / NIS dicek di service (hasilnya 409 per kolom).
exports.register = [
  body('role')
    .isIn(['guru', 'siswa']).withMessage('Jenis akun harus guru atau siswa'),
  body('nip')
    .if(body('role').equals('guru'))
    .trim().notEmpty().withMessage('NIP wajib diisi')
    .isLength({ max: 30 }).withMessage('NIP maksimal 30 karakter')
    .matches(/^[0-9]+$/).withMessage('NIP hanya boleh berisi angka'),
  body('nis')
    .if(body('role').equals('siswa'))
    .trim().notEmpty().withMessage('NIS wajib diisi')
    .isLength({ max: 30 }).withMessage('NIS maksimal 30 karakter')
    .matches(/^[0-9]+$/).withMessage('NIS hanya boleh berisi angka'),
  // Dropdown kelas pada layar registrasi Siswa
  body('kelasId')
    .if(body('role').equals('siswa'))
    .notEmpty().withMessage('Kelas wajib dipilih')
    .bail().isInt({ min: 1 }).withMessage('Kelas tidak valid').toInt(),
  body('nama')
    .trim().notEmpty().withMessage('Nama wajib diisi')
    .isLength({ max: 120 }).withMessage('Nama maksimal 120 karakter')
    .bail().matches(/^[\p{L} .'-]+$/u).withMessage('Nama tidak boleh berisi angka atau simbol'),
  body('email')
    .trim().notEmpty().withMessage('Email wajib diisi')
    .isEmail().withMessage('Format email tidak valid')
    .isLength({ max: 150 }).withMessage('Email maksimal 150 karakter')
    .normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false }),
  body('password')
    .notEmpty().withMessage('Kata sandi wajib diisi')
    .isLength({ min }).withMessage(`Kata sandi minimal ${min} karakter`)
    .isLength({ max: 72 }).withMessage('Kata sandi maksimal 72 karakter'), // batas bcrypt
];

exports.login = [
  body('role').optional().isIn(['guru', 'siswa']).withMessage('Jenis akun harus guru atau siswa'),
  body('email').trim().notEmpty().withMessage('Email wajib diisi')
    .isEmail().withMessage('Format email tidak valid')
    .normalizeEmail({ gmail_remove_dots: false, gmail_remove_subaddress: false }),
  body('password').notEmpty().withMessage('Kata sandi wajib diisi'),
];

exports.refreshToken = [
  body('refreshToken').isString().notEmpty().withMessage('refreshToken wajib diisi'),
];
