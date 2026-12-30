const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const config = require('../config/env');

const notFound = (req, res, next) =>
  next(new AppError(404, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`, { code: 'NOT_FOUND' }));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.isOperational) {
    return res.status(err.status).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err.name === 'SequelizeUniqueConstraintError') {
    const field = err.errors?.[0]?.path || 'data';
    return res.status(409).json({
      success: false,
      code: 'DUPLICATE',
      message: 'Data sudah ada',
      errors: [{ field, message: 'Data sudah digunakan' }],
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, code: 'BAD_JSON', message: 'Format JSON tidak valid' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, code: 'TOO_LARGE', message: 'Permintaan terlalu besar' });
  }

  // Kesalahan tak terduga: jangan bocorkan detail ke klien (NFR-14)
  logger.error('unhandled_error', { path: req.originalUrl, method: req.method, error: err.message, stack: err.stack });
  return res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message: 'Terjadi kesalahan pada server',
    ...(config.env === 'development' ? { detail: err.message } : {}),
  });
};

module.exports = { notFound, errorHandler };
