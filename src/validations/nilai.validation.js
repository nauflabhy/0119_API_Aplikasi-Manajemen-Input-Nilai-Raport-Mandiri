const { body, param } = require('express-validator');

const kosong = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

// REQ-22: hanya bilangan 0-100; tolak teks, negatif, dan > 100. Kosong dibedakan dari 0.
const skor = (field, label) =>
  body(field)
    .custom((value) => {
      if (kosong(value)) throw new Error(`Nilai ${label} wajib diisi`);
      const isNumber = typeof value === 'number';
      const isNumericString = typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim());
      if (!isNumber && !isNumericString) throw new Error(`Nilai ${label} harus berupa angka`);
      const n = Number(value);
      if (!Number.isFinite(n)) throw new Error(`Nilai ${label} harus berupa angka`);
      if (n < 0) throw new Error(`Nilai ${label} tidak boleh kurang dari 0`);
      if (n > 100) throw new Error(`Nilai ${label} tidak boleh lebih dari 100`);
      if (Math.round(n * 100) !== n * 100 && Math.abs(Math.round(n * 100) - n * 100) > 1e-9) {
        throw new Error(`Nilai ${label} maksimal 2 angka di belakang koma`);
      }
      return true;
    })
    .bail()
    .customSanitizer((v) => Number(v));

const komponen = [skor('tugas', 'Tugas'), skor('uts', 'UTS'), skor('uas', 'UAS')];

// REQ-23: Total hanya berfungsi bila ketiga nilai terisi dan valid
exports.hitung = komponen;

// REQ-25: Simpan membawa nilaiAkhir hasil tombol Total; server memverifikasinya
const nilaiAkhir = body('nilaiAkhir')
  .custom((v) => {
    if (kosong(v)) throw new Error('Tekan Total terlebih dahulu sebelum Simpan');
    if (!Number.isFinite(Number(v))) throw new Error('Nilai akhir harus berupa angka');
    return true;
  })
  .bail()
  .customSanitizer((v) => Number(v));

const idBody = (field, label) =>
  body(field).notEmpty().withMessage(`${label} wajib diisi`)
    .bail().isInt({ min: 1 }).withMessage(`${label} tidak valid`).toInt();

exports.create = [
  idBody('siswaId', 'Siswa'),
  idBody('kelasId', 'Kelas'),
  idBody('semesterId', 'Semester'),
  idBody('mataPelajaranId', 'Mata pelajaran'),
  ...komponen,
  nilaiAkhir,
];

exports.update = [
  param('id').isInt({ min: 1 }).withMessage('ID nilai tidak valid').toInt(),
  ...komponen,
  nilaiAkhir,
];

exports.byId = [
  param('id').isInt({ min: 1 }).withMessage('ID nilai tidak valid').toInt(),
];
