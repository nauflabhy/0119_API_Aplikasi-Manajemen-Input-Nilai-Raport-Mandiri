const AuthService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');

exports.kelasRegistrasi = asyncHandler(async (req, res) => {
  ok(res, await AuthService.listKelasRegistrasi(), 'Data kelas berhasil diambil');
});

exports.register = asyncHandler(async (req, res) => {
  const data = await AuthService.register(req.body, { ip: req.ip });
  created(res, data, 'Registrasi berhasil, silakan masuk dengan email dan kata sandi Anda');
});

exports.login = asyncHandler(async (req, res) => {
  const data = await AuthService.login(req.body.email, req.body.password, { ip: req.ip, role: req.body.role });
  ok(res, data, 'Login berhasil');
});

exports.refresh = asyncHandler(async (req, res) => {
  const data = await AuthService.refresh(req.body.refreshToken);
  ok(res, data, 'Token diperbarui');
});

exports.logout = asyncHandler(async (req, res) => {
  await AuthService.logout(req.body.refreshToken);
  ok(res, null, 'Anda telah keluar');
});

exports.me = asyncHandler(async (req, res) => {
  ok(res, await AuthService.me(req.user), 'Data pengguna');
});
