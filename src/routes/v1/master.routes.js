// Kelola Semester, Kelas, Mata Pelajaran: CRUDS khusus Guru (REQ-36..52, 58)
const router = require('express').Router();
const { body, param, query } = require('express-validator');
const S = require('../../services/master.service');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorize } = require('../../middlewares/auth.middleware');
const asyncHandler = require('../../utils/asyncHandler');
const { ok, created } = require('../../utils/response');

const guru = [authenticate, authorize('guru')];
const id = (name) => param(name).isInt({ min: 1 }).withMessage('ID tidak valid').toInt();
const teks = (f, label, max) => body(f).isString().withMessage(`${label} wajib diisi`).bail()
  .trim().notEmpty().withMessage(`${label} wajib diisi`)
  .isLength({ max }).withMessage(`${label} maksimal ${max} karakter`)
  .bail().matches(/^[\p{L}\p{N} .-]+$/u).withMessage(`${label} tidak boleh berisi simbol`);
const tahun = body('tahunAjaran').isString().trim()
  .custom((v) => /^\d{4}\/\d{4}$/.test(v) && Number(v.slice(5)) === Number(v.slice(0, 4)) + 1)
  .withMessage('Tahun ajaran berformat yyyy/yyyy, mis. 2026/2027');

const RULES = {
  semester: [body('jenis').isIn(['Ganjil', 'Genap']).withMessage('Jenis harus Ganjil atau Genap'), tahun,
    body('aktif').optional().isBoolean().withMessage('Status aktif tidak valid').toBoolean()],
  kelas: [teks('nama', 'Nama kelas', 50), tahun],
  mapel: [teks('nama', 'Nama mata pelajaran', 100)],
};

router.get('/mapel', ...guru, query('search').optional().trim().isLength({ max: 100 }), validate,
  asyncHandler(async (req, res) => ok(res, await S.listMapel(req.query.search), 'Data mata pelajaran')));

for (const [name, rules] of Object.entries(RULES)) {
  router.post(`/${name}`, ...guru, rules, validate,
    asyncHandler(async (req, res) => created(res, await S.create(name, req.body), 'Data berhasil ditambahkan')));
  router.put(`/${name}/:id`, ...guru, id('id'), rules, validate,
    asyncHandler(async (req, res) => ok(res, await S.update(name, req.params.id, req.body), 'Data berhasil diubah')));
  router.delete(`/${name}/:id`, ...guru, id('id'), validate,
    asyncHandler(async (req, res) => {
      await S.remove(name, req.params.id, req.user.id);
      ok(res, null, 'Data berhasil dihapus');
    }));
}

router.get('/kelas/:kelasId/mapel', ...guru, id('kelasId'), query('semesterId').isInt({ min: 1 }).toInt(), validate,
  asyncHandler(async (req, res) => ok(res, await S.mapelKelas(req.params.kelasId, req.query.semesterId), 'Mata pelajaran kelas')));
router.put('/kelas/:kelasId/mapel', ...guru, id('kelasId'),
  body('semesterId').isInt({ min: 1 }).toInt(), body('mapelIds').isArray(), body('mapelIds.*').isInt({ min: 1 }).toInt(), validate,
  asyncHandler(async (req, res) => ok(res, await S.aturMapel(req.params.kelasId, req.body.semesterId, req.body.mapelIds), 'Mata pelajaran kelas disimpan')));

module.exports = router;
