const router = require('express').Router();

router.use('/auth', require('./auth.routes'));
router.use('/nilai', require('./nilai.routes'));
router.use('/raport', require('./raport.routes'));
router.use('/', require('./master.routes')); // sebelum akademik.routes
router.use('/', require('./akademik.routes'));

module.exports = router;
