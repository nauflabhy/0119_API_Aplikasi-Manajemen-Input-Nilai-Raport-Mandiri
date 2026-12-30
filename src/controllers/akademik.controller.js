const AkademikService = require('../services/akademik.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

exports.semester = asyncHandler(async (req, res) => {
  ok(res, await AkademikService.listSemester({ aktif: req.query.aktif, search: req.query.search }), 'Data semester berhasil diambil');
});

exports.kelas = asyncHandler(async (req, res) => {
  ok(res, await AkademikService.listKelas(req.user, { search: req.query.search }), 'Data kelas berhasil diambil');
});

exports.siswaKelas = asyncHandler(async (req, res) => {
  const data = await AkademikService.listSiswa({
    kelasId: req.params.kelasId,
    semesterId: req.query.semesterId,
    search: req.query.search,
  });
  ok(res, data, 'Data siswa berhasil diambil');
});

exports.mapelSiswa = asyncHandler(async (req, res) => {
  const data = await AkademikService.mapelSiswa(req.user, {
    siswaId: req.params.siswaId,
    kelasId: req.query.kelasId,
    semesterId: req.query.semesterId,
  });
  ok(res, data, 'Data mata pelajaran berhasil diambil');
});
