const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../../controllers/auth.controller');
const v = require('../../validations/auth.validation');
const validate = require('../../middlewares/validate.middleware');
const { authenticate } = require('../../middlewares/auth.middleware');
const config = require('../../config/env');

// Perlambat penyalahgunaan endpoint publik (NFR-14). Batas longgar karena jaringan sekolah berbagi IP;
// pertahanan utama brute-force adalah penguncian akun (REQ-12).
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.env === 'test',
  message: { success: false, code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan, coba lagi nanti' },
});

// Batasi tebakan kode sekolah: 5 kali gagal per 15 menit per IP
const limiterGuru = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  skip: (req) => config.env === 'test' || req.body?.role !== 'guru',
  message: { success: false, code: 'RATE_LIMITED', message: 'Terlalu banyak percobaan daftar Guru, coba lagi nanti' },
});

router.get('/kelas', limiter, c.kelasRegistrasi); // dropdown kelas untuk registrasi Siswa (publik)
router.post('/register', limiter, limiterGuru, v.register, validate, c.register);
router.post('/login', limiter, v.login, validate, c.login);
router.post('/refresh', limiter, v.refreshToken, validate, c.refresh);
router.post('/logout', v.refreshToken, validate, c.logout); // publik: tetap bisa keluar saat access token sudah kedaluwarsa
router.get('/me', authenticate, c.me);

module.exports = router;
