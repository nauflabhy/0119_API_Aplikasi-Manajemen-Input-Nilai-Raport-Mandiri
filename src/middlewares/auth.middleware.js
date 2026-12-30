const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { db } = require('../models');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * REQ-8: server memvalidasi access token pada setiap permintaan (selain registrasi, login, refresh).
 * Token kedaluwarsa -> 401 + code TOKEN_EXPIRED agar aplikasi memicu alur refresh token.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw new AppError(401, 'Akses ditolak, token tidak ada', { code: 'TOKEN_MISSING' });
  }

  let payload;
  try {
    payload = jwt.verify(header.slice(7), config.jwt.secret, {
      algorithms: ['HS256'], // cegah pemalsuan token dengan alg lain (NFR-14)
      issuer: 'raport-api',
    });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError(401, 'Access token kedaluwarsa', { code: 'TOKEN_EXPIRED' });
    }
    throw new AppError(401, 'Token tidak valid', { code: 'TOKEN_INVALID' });
  }

  if (!['guru', 'siswa'].includes(payload.role)) {
    throw new AppError(401, 'Token tidak valid', { code: 'TOKEN_INVALID' });
  }

  // Muat akun dari tabel sesuai peran; akun yang sudah dihapus kehilangan akses
  const account = await (payload.role === 'guru' ? db.Guru : db.Siswa).findByPk(payload.sub);
  if (!account) throw new AppError(401, 'Akun tidak ditemukan', { code: 'TOKEN_INVALID' });

  req.user = {
    id: account.id,
    role: payload.role,
    email: account.email,
    guru: payload.role === 'guru' ? account : null,
    siswa: payload.role === 'siswa' ? account : null,
  };
  req.guru = req.user.guru;
  req.siswa = req.user.siswa;
  next();
});

/** REQ-10, NFR-12: pembatasan hak akses dilakukan di sisi server. */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(new AppError(403, 'Anda tidak memiliki hak akses untuk fitur ini', { code: 'FORBIDDEN' }));
  }
  next();
};

module.exports = { authenticate, authorize };
