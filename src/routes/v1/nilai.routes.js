const router = require('express').Router();
const c = require('../../controllers/nilai.controller');
const v = require('../../validations/nilai.validation');
const av = require('../../validations/akademik.validation');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorize } = require('../../middlewares/auth.middleware');

// Seluruh fitur input nilai khusus Guru. Siswa ditolak di server (REQ-32, NFR-12).
router.use(authenticate, authorize('guru'));

router.post('/hitung', v.hitung, validate, c.hitung); // tombol Total
router.get('/form/:siswaId/:mataPelajaranId', av.formNilai, validate, c.form); // prefill form
router.post('/', v.create, validate, c.create); // Create
router.get('/:id', v.byId, validate, c.getOne); // Read
router.put('/:id', v.update, validate, c.update); // Update
router.delete('/:id', v.byId, validate, c.remove); // Delete

module.exports = router;
