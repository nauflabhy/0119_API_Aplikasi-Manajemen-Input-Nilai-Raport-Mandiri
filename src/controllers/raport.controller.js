const RaportService = require('../services/raport.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/response');

exports.lihat = asyncHandler(async (req, res) => {
  ok(res, await RaportService.lihat(req.user, req.query), 'Nilai raport berhasil diambil');
});

exports.cetak = asyncHandler(async (req, res) => {
  ok(res, await RaportService.cetak(req.user, req.query), 'Data cetak raport berhasil diambil');
});
