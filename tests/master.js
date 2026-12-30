// Jalankan setelah seed, server menyala: BASE_URL=http://localhost:3000 node tests/master.js
require('dotenv').config();
const assert = require('assert');
const base = `${process.env.BASE_URL || 'http://localhost:3000'}/api/v1`;
let token;
const call = async (method, path, data) => {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: data && JSON.stringify(data) });
  return { s: r.status, d: (await r.json()).data };
};
(async () => {
  const x = String(Date.now()).slice(-8);
  const akun = { role: 'guru', kodeSekolah: process.env.KODE_GURU, nip: x, nama: 'Guru Uji', email: `g${x}@uji.id`, password: 'rahasia123' };
  assert.strictEqual((await call('POST', '/auth/register', { ...akun, kodeSekolah: 'salah' })).s, 403);
  assert.strictEqual((await call('POST', '/auth/register', akun)).s, 201);
  token = (await call('POST', '/auth/login', akun)).d.accessToken;
  const y = 2100 + (Number(x) % 800);
  const tahunAjaran = `${y}/${y + 1}`;
  const sem = await call('POST', '/semester', { jenis: 'Ganjil', tahunAjaran, aktif: false });
  const kls = await call('POST', '/kelas', { nama: `Uji ${x}`, tahunAjaran });
  const mp = await call('POST', '/mapel', { nama: `Mapel ${x}` });
  assert.deepStrictEqual([sem.s, kls.s, mp.s], [201, 201, 201]);
  assert.strictEqual((await call('POST', '/mapel', { nama: `Mapel ${x}` })).s, 409);
  assert.strictEqual((await call('POST', '/kelas', { nama: '', tahunAjaran: '2026' })).s, 422);
  assert.strictEqual((await call('GET', `/mapel?search=${x}`)).d.length, 1);
  assert.strictEqual((await call('GET', `/semester?search=${y}`)).d.length, 1);
  assert.strictEqual((await call('PUT', `/mapel/${mp.d.id}`, { nama: `Baru ${x}` })).s, 200);
  const atur = (mapelIds) => call('PUT', `/kelas/${kls.d.id}/mapel`, { semesterId: sem.d.id, mapelIds });
  assert.strictEqual((await atur([mp.d.id])).s, 200);
  assert.deepStrictEqual((await call('GET', `/kelas/${kls.d.id}/mapel?semesterId=${sem.d.id}`)).d, [mp.d.id]);
  assert.strictEqual((await call('DELETE', `/mapel/${mp.d.id}`)).s, 409);
  assert.strictEqual((await atur([])).s, 200);
  for (const p of [`/mapel/${mp.d.id}`, `/kelas/${kls.d.id}`, `/semester/${sem.d.id}`]) assert.strictEqual((await call('DELETE', p)).s, 200, p);
  token = null;
  assert.strictEqual((await call('POST', '/mapel', { nama: 'x' })).s, 401);
  console.log('Tes master lulus');
})().catch((e) => { console.error(e); process.exit(1); });
