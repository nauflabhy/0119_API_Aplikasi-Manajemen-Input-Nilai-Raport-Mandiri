require('dotenv').config();
/**
 * Smoke test end-to-end terhadap server yang sedang berjalan.
 * Prasyarat: server aktif + `npm run seed` sudah dijalankan.
 * Pakai:  BASE_URL=http://localhost:3000 npm test
 */
const assert = require('node:assert/strict');

const BASE = (process.env.BASE_URL || 'http://localhost:3000') + '/api/v1';
const run = Date.now();
let passed = 0;

const call = async (method, path, { body, token } = {}) => {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try { json = await res.json(); } catch { /* kosong */ }
  return { status: res.status, body: json };
};

const test = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}\n    ${err.message}`);
    process.exitCode = 1;
  }
};

(async () => {
  const guruEmail = `guru${run}@sekolah.test`;
  const siswaEmail = `siswa${run}@sekolah.test`;
  const siswa2Email = `siswa2_${run}@sekolah.test`;
  const nip = String(run).slice(-10);
  const nis1 = `${String(run).slice(-8)}1`; // Ahmad, X IPA 1
  const nis2 = `${String(run).slice(-8)}2`; // Fajar,  X IPA 2
  const nis3 = `${String(run).slice(-8)}3`; // Bunga,  X IPA 1
  let kelasA; let kelasB;
  const pass = 'rahasia123';
  let g; let s; let s2; let semesterId; let kelasId; let siswaId; let mapelId; let nilaiId;
  let kelas2Id; let siswaLainId;

  console.log('Registrasi & Login');
  await test('REQ-5: registrasi tidak valid -> 422 per kolom', async () => {
    const r = await call('POST', '/auth/register', { body: { role: 'guru', nama: '', email: 'x', password: '123' } });
    assert.equal(r.status, 422);
    const fields = r.body.errors.map((e) => e.field);
    for (const f of ['nip', 'nama', 'email', 'password']) assert.ok(fields.includes(f), `kolom ${f}`);
  });
  await test('REQ-3: registrasi Guru', async () => {
    const r = await call('POST', '/auth/register', { body: { role: 'guru', kodeSekolah: process.env.KODE_GURU, nip, nama: 'Bu Sari', email: guruEmail, password: pass } });
    assert.equal(r.status, 201);
  });
  await test('REQ-5: NIP & email unik -> 409', async () => {
    const r = await call('POST', '/auth/register', { body: { role: 'guru', kodeSekolah: process.env.KODE_GURU, nip, nama: 'Dobel', email: guruEmail, password: pass } });
    assert.equal(r.status, 409);
    const fields = r.body.errors.map((e) => e.field).sort();
    assert.deepEqual(fields, ['email', 'nip']);
  });
  await test('Dropdown: GET /auth/kelas publik (tanpa token) berisi kelas aktif', async () => {
    const r = await call('GET', '/auth/kelas');
    assert.equal(r.status, 200);
    kelasA = r.body.data.find((k) => k.nama === 'X IPA 1');
    kelasB = r.body.data.find((k) => k.nama === 'X IPA 2');
    assert.ok(kelasA && kelasB);
    assert.equal(kelasA.tahunAjaran, '2026/2027');
  });
  await test('REQ-4: registrasi Siswa wajib memilih kelas', async () => {
    const tanpa = await call('POST', '/auth/register', { body: { role: 'siswa', nis: nis1, nama: 'Ahmad Fauzi', email: siswaEmail, password: pass } });
    assert.equal(tanpa.status, 422);
    assert.equal(tanpa.body.errors[0].field, 'kelasId');
    const palsu = await call('POST', '/auth/register', { body: { role: 'siswa', nis: nis1, nama: 'Ahmad Fauzi', email: siswaEmail, password: pass, kelasId: 999999 } });
    assert.equal(palsu.status, 422);
    assert.equal(palsu.body.errors[0].field, 'kelasId');
  });
  await test('REQ-4: registrasi Siswa dengan NIS + kelas (dropdown)', async () => {
    const r = await call('POST', '/auth/register', { body: { role: 'siswa', nis: nis1, nama: 'Ahmad Fauzi', email: siswaEmail, password: pass, kelasId: kelasA.id } });
    assert.equal(r.status, 201);
  });
  await test('REQ-5: NIS & email siswa yang sudah dipakai -> 409', async () => {
    const r = await call('POST', '/auth/register', { body: { role: 'siswa', nis: nis1, nama: 'Pura-pura', email: siswaEmail, password: pass, kelasId: kelasA.id } });
    assert.equal(r.status, 409);
    assert.deepEqual(r.body.errors.map((e) => e.field).sort(), ['email', 'nis']);
  });
  await test('REQ-5: email Guru tidak boleh dipakai Siswa (unik lintas tabel)', async () => {
    const r = await call('POST', '/auth/register', { body: { role: 'siswa', nis: `${nis1}9`, nama: 'X', email: guruEmail, password: pass, kelasId: kelasA.id } });
    assert.equal(r.status, 409);
    assert.equal(r.body.errors[0].field, 'email');
  });
  await test('REQ-4: siswa kedua (kelas X IPA 2) dan ketiga (X IPA 1)', async () => {
    const r = await call('POST', '/auth/register', { body: { role: 'siswa', nis: nis2, nama: 'Fajar Nugroho', email: siswa2Email, password: pass, kelasId: kelasB.id } });
    assert.equal(r.status, 201);
    const r3 = await call('POST', '/auth/register', { body: { role: 'siswa', nis: nis3, nama: 'Bunga Lestari', email: `siswa3_${run}@sekolah.test`, password: pass, kelasId: kelasA.id } });
    assert.equal(r3.status, 201);
  });
  await test('REQ-7: login salah -> pesan umum', async () => {
    const a = await call('POST', '/auth/login', { body: { email: guruEmail, password: 'salahsalah' } });
    const b = await call('POST', '/auth/login', { body: { email: 'tidakada@x.test', password: 'salahsalah' } });
    assert.equal(a.status, 401);
    assert.equal(a.body.message, b.body.message);
    assert.equal(a.body.message, 'Email atau kata sandi salah');
  });
  await test('REQ-1/8/9: login Guru -> access + refresh token', async () => {
    const r = await call('POST', '/auth/login', { body: { email: guruEmail, password: pass } });
    assert.equal(r.status, 200);
    g = r.body.data;
    assert.ok(g.accessToken && g.refreshToken);
    assert.equal(g.user.role, 'guru');
    assert.equal(g.expiresIn, 900);
  });
  await test('Persetujuan: siswa baru ditolak login sampai disetujui Guru', async () => {
    const belum = await call('POST', '/auth/login', { body: { email: siswaEmail, password: pass } });
    assert.equal(belum.status, 403);
    assert.equal(belum.body.code, 'ACCOUNT_PENDING');
    const daftar = await call('GET', '/siswa/pending', { token: g.accessToken });
    const baru = daftar.body.data.filter((x) => [nis1, nis2, nis3].includes(x.nis));
    assert.equal(baru.length, 3);
    for (const x of baru) {
      assert.equal((await call('POST', `/siswa/${x.id}/setujui`, { token: g.accessToken })).status, 200);
    }
    assert.equal((await call('DELETE', `/siswa/${baru[0].id}/tolak`, { token: g.accessToken })).status, 409);
  });
  await test('Login Siswa', async () => {
    const r = await call('POST', '/auth/login', { body: { email: siswaEmail, password: pass } });
    s = r.body.data;
    assert.equal(s.user.role, 'siswa');
    assert.equal(s.user.nama, 'Ahmad Fauzi');
    assert.equal(s.user.nis, nis1);
    assert.equal(s.user.kelas.nama, 'X IPA 1'); // kelas hasil pilihan saat registrasi
    assert.equal(s.user.password, undefined);
    const r2 = await call('POST', '/auth/login', { body: { email: siswa2Email, password: pass } });
    s2 = r2.body.data;
  });
  await test('Hash password & kolom sensitif tidak bocor di /auth/me', async () => {
    const r = await call('GET', '/auth/me', { token: s.accessToken });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.role, 'siswa');
    assert.equal(JSON.stringify(r.body).includes('password'), false);
  });
  await test('REQ-8: tanpa / token palsu -> 401', async () => {
    assert.equal((await call('GET', '/kelas')).status, 401);
    const r = await call('GET', '/kelas', { token: 'abc.def.ghi' });
    assert.equal(r.status, 401);
    assert.equal(r.body.code, 'TOKEN_INVALID');
  });
  await test('REQ-9: refresh token dirotasi, token lama tidak berlaku', async () => {
    const r = await call('POST', '/auth/refresh', { body: { refreshToken: g.refreshToken } });
    assert.equal(r.status, 200);
    const lama = g.refreshToken;
    g = { ...g, ...r.body.data };
    assert.notEqual(lama, g.refreshToken);
    const reuse = await call('POST', '/auth/refresh', { body: { refreshToken: lama } });
    assert.equal(reuse.status, 401);
    assert.equal(reuse.body.code, 'REFRESH_INVALID');
  });

  console.log('Dasbor, Kelas, Semester');
  await test('REQ-14: semester Ganjil & Genap', async () => {
    const r = await call('GET', '/semester?aktif=true', { token: g.accessToken });
    assert.equal(r.status, 200);
    assert.deepEqual(r.body.data.map((x) => x.jenis).sort(), ['Ganjil', 'Genap']);
    semesterId = r.body.data.find((x) => x.jenis === 'Ganjil').id;
  });
  await test('REQ-15: Guru lihat semua kelas, Siswa hanya kelasnya', async () => {
    const gk = await call('GET', '/kelas', { token: g.accessToken });
    assert.ok(gk.body.data.length >= 3);
    const sk = await call('GET', '/kelas', { token: s.accessToken });
    assert.equal(sk.body.data.length, 1);
    assert.equal(sk.body.data[0].nama, 'X IPA 1');
    kelasId = sk.body.data[0].id;
    const sk2 = await call('GET', '/kelas', { token: s2.accessToken });
    kelas2Id = sk2.body.data[0].id;
  });
  await test('REQ-16: semester wajib dipilih', async () => {
    const r = await call('GET', `/kelas/${kelasId}/siswa`, { token: g.accessToken });
    assert.equal(r.status, 422);
    assert.equal(r.body.errors[0].field, 'semesterId');
  });
  await test('REQ-17: daftar siswa (nama & NIS) urut nama', async () => {
    const r = await call('GET', `/kelas/${kelasId}/siswa?semesterId=${semesterId}`, { token: g.accessToken });
    assert.equal(r.status, 200);
    const names = r.body.data.siswa.map((x) => x.nama);
    assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
    assert.ok(names.includes('Ahmad Fauzi') && names.includes('Bunga Lestari'));
    assert.ok(!r.body.data.siswa.some((x) => x.nis === nis2)); // siswa kelas lain tidak muncul
    assert.equal(r.body.data.siswa[0].password, undefined);
    siswaId = r.body.data.siswa.find((x) => x.nis === nis1).id;
    siswaLainId = r.body.data.siswa.find((x) => x.nis === nis3).id;
  });
  await test('REQ-19: cari siswa berdasar nama / NIS', async () => {
    const byNama = await call('GET', `/kelas/${kelasId}/siswa?semesterId=${semesterId}&search=bunga`, { token: g.accessToken });
    assert.ok(byNama.body.data.siswa.some((x) => x.nis === nis3));
    const byNis = await call('GET', `/kelas/${kelasId}/siswa?semesterId=${semesterId}&search=${nis3}`, { token: g.accessToken });
    assert.equal(byNis.body.data.siswa.length, 1);
    assert.equal(byNis.body.data.siswa[0].nama, 'Bunga Lestari');
    const wild = await call('GET', `/kelas/${kelasId}/siswa?semesterId=${semesterId}&search=%25`, { token: g.accessToken });
    assert.equal(wild.body.data.siswa.length, 0);
  });
  await test('REQ-10: Siswa tidak boleh membuka daftar siswa kelas', async () => {
    const r = await call('GET', `/kelas/${kelasId}/siswa?semesterId=${semesterId}`, { token: s.accessToken });
    assert.equal(r.status, 403);
  });

  console.log('Input Nilai (Guru)');
  await test('REQ-20/31: daftar mapel siswa, "Belum ada nilai" bukan 0', async () => {
    const r = await call('GET', `/siswa/${siswaId}/mapel?kelasId=${kelasId}&semesterId=${semesterId}`, { token: g.accessToken });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.mataPelajaran.length, 8);
    for (const m of r.body.data.mataPelajaran) {
      assert.equal(m.nilaiAkhir, null);
      assert.equal(m.keterangan, 'Belum ada nilai');
    }
    mapelId = r.body.data.mataPelajaran.find((m) => m.nama === 'Matematika').mataPelajaranId;
  });
  await test('REQ-21: form nilai kosong -> nilai null + bobot', async () => {
    const r = await call('GET', `/nilai/form/${siswaId}/${mapelId}?kelasId=${kelasId}&semesterId=${semesterId}`, { token: g.accessToken });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.nilai, null);
    assert.deepEqual(r.body.data.bobot, { tugas: 30, uts: 30, uas: 40 });
  });
  await test('REQ-22: tolak teks, negatif, >100, kosong; nol diterima', async () => {
    const r = await call('POST', '/nilai/hitung', { token: g.accessToken, body: { tugas: 'abc', uts: -1, uas: 101 } });
    assert.equal(r.status, 422);
    assert.deepEqual(r.body.errors.map((e) => e.field).sort(), ['tugas', 'uas', 'uts']);
    const k = await call('POST', '/nilai/hitung', { token: g.accessToken, body: { tugas: 80, uts: null } });
    assert.equal(k.status, 422);
    const nol = await call('POST', '/nilai/hitung', { token: g.accessToken, body: { tugas: 0, uts: 0, uas: 0 } });
    assert.equal(nol.status, 200);
    assert.equal(nol.body.data.nilaiAkhir, 0);
  });
  await test('REQ-23/24: Total = 80*0.3 + 70*0.3 + 90*0.4 = 81', async () => {
    const r = await call('POST', '/nilai/hitung', { token: g.accessToken, body: { tugas: 80, uts: 70, uas: 90 } });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.nilaiAkhir, 81);
    const d = await call('POST', '/nilai/hitung', { token: g.accessToken, body: { tugas: 85.5, uts: 77.25, uas: 90 } });
    assert.equal(d.body.data.nilaiAkhir, 84.83); // 25.65 + 23.175 + 36 = 84.825 -> 84.83
  });
  await test('REQ-25: Simpan tanpa Total / nilai akhir basi -> ditolak', async () => {
    const base = { siswaId, kelasId, semesterId, mataPelajaranId: mapelId, tugas: 80, uts: 70, uas: 90 };
    const tanpa = await call('POST', '/nilai', { token: g.accessToken, body: base });
    assert.equal(tanpa.status, 422);
    assert.equal(tanpa.body.errors[0].field, 'nilaiAkhir');
    const basi = await call('POST', '/nilai', { token: g.accessToken, body: { ...base, nilaiAkhir: 50 } });
    assert.equal(basi.status, 422);
    assert.equal(basi.body.code, 'TOTAL_OUTDATED');
  });
  await test('REQ-25/26: Simpan berhasil (Create)', async () => {
    const r = await call('POST', '/nilai', { token: g.accessToken, body: { siswaId, kelasId, semesterId, mataPelajaranId: mapelId, tugas: 80, uts: 70, uas: 90, nilaiAkhir: 81 } });
    assert.equal(r.status, 201);
    assert.equal(r.body.data.nilaiAkhir, 81);
    nilaiId = r.body.data.id;
  });
  await test('Satu data per siswa+mapel+semester -> 409', async () => {
    const r = await call('POST', '/nilai', { token: g.accessToken, body: { siswaId, kelasId, semesterId, mataPelajaranId: mapelId, tugas: 80, uts: 70, uas: 90, nilaiAkhir: 81 } });
    assert.equal(r.status, 409);
    assert.equal(r.body.code, 'NILAI_EXISTS');
  });
  await test('Siswa tidak di kelas / mapel tak tersedia -> ditolak', async () => {
    const r = await call('POST', '/nilai', { token: g.accessToken, body: { siswaId, kelasId: kelas2Id, semesterId, mataPelajaranId: mapelId, tugas: 1, uts: 1, uas: 1, nilaiAkhir: 1 } });
    assert.equal(r.status, 422);
    assert.equal(r.body.code, 'SISWA_NOT_IN_KELAS');
  });
  await test('REQ-21: form terisi nilai tersimpan; daftar mapel menampilkan nilai akhir', async () => {
    const f = await call('GET', `/nilai/form/${siswaId}/${mapelId}?kelasId=${kelasId}&semesterId=${semesterId}`, { token: g.accessToken });
    assert.equal(f.body.data.nilai.uts, 70);
    const l = await call('GET', `/siswa/${siswaId}/mapel?kelasId=${kelasId}&semesterId=${semesterId}`, { token: g.accessToken });
    assert.equal(l.body.data.mataPelajaran.find((m) => m.mataPelajaranId === mapelId).nilaiAkhir, 81);
  });
  await test('REQ-27: Update nilai', async () => {
    const r = await call('PUT', `/nilai/${nilaiId}`, { token: g.accessToken, body: { tugas: 100, uts: 100, uas: 100, nilaiAkhir: 100 } });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.nilaiAkhir, 100);
    const basi = await call('PUT', `/nilai/${nilaiId}`, { token: g.accessToken, body: { tugas: 10, uts: 10, uas: 10, nilaiAkhir: 100 } });
    assert.equal(basi.status, 422);
  });

  console.log('Nilai Raport & Cetak (Siswa)');
  await test('REQ-30/31: Siswa melihat nilai akhir miliknya', async () => {
    const r = await call('GET', `/raport/saya?kelasId=${kelasId}&semesterId=${semesterId}`, { token: s.accessToken });
    assert.equal(r.status, 200);
    assert.equal(r.body.data.siswa.nis, nis1);
    const mtk = r.body.data.mataPelajaran.find((m) => m.mataPelajaranId === mapelId);
    assert.equal(mtk.nilaiAkhir, 100);
    const lain = r.body.data.mataPelajaran.find((m) => m.mataPelajaranId !== mapelId);
    assert.equal(lain.keterangan, 'Belum ada nilai');
    assert.equal(lain.nilaiAkhir, null);
  });
  await test('REQ-15: Siswa membuka kelas yang bukan miliknya -> 403', async () => {
    const r = await call('GET', `/raport/saya?kelasId=${kelas2Id}&semesterId=${semesterId}`, { token: s.accessToken });
    assert.equal(r.status, 403);
  });
  await test('REQ-32/NFR-12: Siswa tak bisa lihat siswa lain, tak bisa tulis nilai', async () => {
    const lihat = await call('GET', `/siswa/${siswaLainId}/mapel?kelasId=${kelasId}&semesterId=${semesterId}`, { token: s.accessToken });
    assert.equal(lihat.status, 403);
    const tulis = await call('POST', '/nilai', { token: s.accessToken, body: { siswaId, kelasId, semesterId, mataPelajaranId: mapelId, tugas: 100, uts: 100, uas: 100, nilaiAkhir: 100 } });
    assert.equal(tulis.status, 403);
    assert.equal((await call('PUT', `/nilai/${nilaiId}`, { token: s.accessToken, body: { tugas: 0, uts: 0, uas: 0, nilaiAkhir: 0 } })).status, 403);
    assert.equal((await call('DELETE', `/nilai/${nilaiId}`, { token: s.accessToken })).status, 403);
  });
  await test('Guru tak boleh memakai endpoint raport siswa', async () => {
    const r = await call('GET', `/raport/saya?kelasId=${kelasId}&semesterId=${semesterId}`, { token: g.accessToken });
    assert.equal(r.status, 403);
  });
  await test('REQ-33/34: data cetak PDF memuat tanggal cetak dd/mm/yyyy', async () => {
    const r = await call('GET', `/raport/saya/cetak?kelasId=${kelasId}&semesterId=${semesterId}`, { token: s.accessToken });
    assert.equal(r.status, 200);
    assert.match(r.body.data.tanggalCetak, /^\d{2}\/\d{2}\/\d{4}$/);
    assert.equal(r.body.data.semester.tahunAjaran, '2026/2027');
  });
  await test('REQ-35: belum ada nilai sama sekali -> 422, tanpa PDF', async () => {
    const r = await call('GET', `/raport/saya/cetak?kelasId=${kelas2Id}&semesterId=${semesterId}`, { token: s2.accessToken });
    assert.equal(r.status, 422);
    assert.equal(r.body.code, 'NO_GRADES');
  });

  console.log('Hapus nilai & sesi');
  await test('REQ-28: Delete nilai, lalu kembali "Belum ada nilai"', async () => {
    const r = await call('DELETE', `/nilai/${nilaiId}`, { token: g.accessToken });
    assert.equal(r.status, 200);
    assert.equal((await call('GET', `/nilai/${nilaiId}`, { token: g.accessToken })).status, 404);
    const c = await call('GET', `/raport/saya/cetak?kelasId=${kelasId}&semesterId=${semesterId}`, { token: s.accessToken });
    assert.equal(c.status, 422);
  });
  await test('REQ-11: logout mencabut refresh token', async () => {
    const r = await call('POST', '/auth/logout', { body: { refreshToken: g.refreshToken } });
    assert.equal(r.status, 200);
    const again = await call('POST', '/auth/refresh', { body: { refreshToken: g.refreshToken } });
    assert.equal(again.status, 401);
  });
  await test('REQ-12: 5x gagal -> akun terkunci, benar pun ditolak (423)', async () => {
    for (let i = 0; i < 5; i += 1) {
      const r = await call('POST', '/auth/login', { body: { email: siswa2Email, password: 'salahsalah' } });
      assert.equal(r.status, 401);
    }
    const locked = await call('POST', '/auth/login', { body: { email: siswa2Email, password: pass } });
    assert.equal(locked.status, 423);
    assert.equal(locked.body.code, 'ACCOUNT_LOCKED');
  });

  console.log(`\n${passed} tes lulus${process.exitCode ? ', ADA YANG GAGAL' : ''}.`);
})();
