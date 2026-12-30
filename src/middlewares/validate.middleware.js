const { validationResult } = require('express-validator');

// Kesalahan dikembalikan per kolom agar dapat ditampilkan pada kolom yang bersangkutan (REQ-5, REQ-22)
module.exports = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const seen = new Set();
  const errors = [];
  for (const e of result.array()) {
    if (seen.has(e.path)) continue; // satu pesan per kolom
    seen.add(e.path);
    errors.push({ field: e.path, message: e.msg });
  }
  return res.status(422).json({
    success: false,
    code: 'VALIDATION_ERROR',
    message: 'Validasi gagal',
    errors,
  });
};
