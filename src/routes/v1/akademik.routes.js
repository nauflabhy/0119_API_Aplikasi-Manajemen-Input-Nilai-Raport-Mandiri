const router = require('express').Router();
const c = require('../../controllers/akademik.controller');
const v = require('../../validations/akademik.validation');
const validate = require('../../middlewares/validate.middleware');
const { authenticate, authorize } = require('../../middlewares/auth.middleware');
const siswa = require('../../controllers/siswa.controller');
const sv = require('../../validations/siswa.validation');

router.use(authenticate);

// Dasbor: pilihan semester & kelas (Guru dan Siswa)
router.get('/semester', v.filterSemester, validate, c.semester);
router.get('/kelas', v.filterKelas, validate, c.kelas);

// Guru: daftar siswa per kelas (REQ-17, REQ-19)
router.get('/kelas/:kelasId/siswa', authorize('guru'), v.daftarSiswa, validate, c.siswaKelas);

// Guru (atau Siswa untuk dirinya sendiri): mata pelajaran + nilai akhir (REQ-20)
router.get('/siswa/:siswaId/mapel', v.mapelSiswa, validate, c.mapelSiswa);

// Guru: persetujuan akun siswa yang mendaftar sendiri
router.get('/siswa/pending', authorize('guru'), siswa.pending);
router.post('/siswa/:siswaId/setujui', authorize('guru'), sv.remove, validate, siswa.approve);
router.delete('/siswa/:siswaId/tolak', authorize('guru'), sv.remove, validate, siswa.reject);

// Guru: kelola data siswa (REQ-53, REQ-55, REQ-56)
router.post('/siswa', authorize('guru'), sv.create, validate, siswa.create);
router.put('/siswa/:siswaId', authorize('guru'), sv.update, validate, siswa.update);
router.delete('/siswa/:siswaId', authorize('guru'), sv.remove, validate, siswa.remove);

module.exports = router;
