const NilaiService = require('../services/nilai.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');

exports.hitung = asyncHandler(async (req, res) => {
  const { tugas, uts, uas } = req.body;
  ok(res, NilaiService.hitung({ tugas, uts, uas }), 'Nilai akhir berhasil dihitung');
});

exports.form = asyncHandler(async (req, res) => {
  const data = await NilaiService.form({
    siswaId: req.params.siswaId,
    mataPelajaranId: req.params.mataPelajaranId,
    kelasId: req.query.kelasId,
    semesterId: req.query.semesterId,
  });
  ok(res, data, 'Data nilai berhasil diambil');
});

exports.create = asyncHandler(async (req, res) => {
  const data = await NilaiService.create(req.guru, req.body);
  created(res, data, 'Nilai berhasil disimpan');
});

exports.getOne = asyncHandler(async (req, res) => {
  const nilai = await NilaiService.getById(req.params.id);
  ok(res, nilai, 'Data nilai berhasil diambil');
});

exports.update = asyncHandler(async (req, res) => {
  const data = await NilaiService.update(req.guru, req.params.id, req.body);
  ok(res, data, 'Nilai berhasil diperbarui');
});

exports.remove = asyncHandler(async (req, res) => {
  await NilaiService.remove(req.guru, req.params.id);
  ok(res, null, 'Nilai berhasil dihapus');
});
