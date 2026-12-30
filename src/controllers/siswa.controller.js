const SiswaService = require('../services/siswa.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');

exports.create = asyncHandler(async (req, res) => {
  created(res, await SiswaService.create(req.body, { ip: req.ip }), 'Siswa berhasil ditambahkan');
});

exports.update = asyncHandler(async (req, res) => {
  ok(res, await SiswaService.update(req.params.siswaId, req.body), 'Siswa berhasil diubah');
});

exports.remove = asyncHandler(async (req, res) => {
  ok(res, await SiswaService.remove(req.params.siswaId, req.user.id), 'Siswa berhasil dihapus');
});

exports.pending = asyncHandler(async (req, res) => {
  ok(res, await SiswaService.pending(), 'Daftar pendaftar');
});

exports.approve = asyncHandler(async (req, res) => {
  ok(res, await SiswaService.approve(req.params.siswaId, req.user.id), 'Akun siswa disetujui');
});

exports.reject = asyncHandler(async (req, res) => {
  ok(res, await SiswaService.reject(req.params.siswaId, req.user.id), 'Pendaftaran ditolak');
});
