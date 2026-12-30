const router = require('express').Router();
const c = require('../../controllers/raport.controller');
const av = require('../../validations/akademik.validation');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorize } = require('../../middlewares/auth.middleware');

// Khusus Siswa, hanya data miliknya sendiri (REQ-30, REQ-32)
router.use(authenticate, authorize('siswa'));

router.get('/saya', av.pilihKelasSemester, validate, c.lihat);
router.get('/saya/cetak', av.pilihKelasSemester, validate, c.cetak);

module.exports = router;
