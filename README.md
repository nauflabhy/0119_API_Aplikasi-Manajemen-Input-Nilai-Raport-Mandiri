# Raport Backend (SRS v0.5)

REST API untuk **Aplikasi Manajemen Input Nilai Raport Mandiri** (Guru & Siswa).
Stack: Node.js, Express, Sequelize, **MySQL**, JWT + refresh token. Tanpa Room.

## Menjalankan

```bash
npm install
cp .env.example .env        # isi DB_* dan JWT_SECRET
npm run seed                # data awal: semester, kelas, mapel, penempatan siswa
npm run dev                 # atau: npm start
npm test                    # smoke test (server harus sedang jalan, BASE_URL=http://localhost:PORT)
```

Tabel dibuat otomatis saat server start (`sequelize.sync()`). Deploy ke Vercel sudah disiapkan (`vercel.json`).

## Data awal (seed)

Tanpa peran Admin (SRS 2.5), data referensi disiapkan lewat `npm run seed`: tahun ajaran 2026/2027
(Ganjil & Genap), kelas `X IPA 1`, `X IPA 2`, `XI IPA 1`, dan 10 mata pelajaran per kelas/semester.
**Siswa tidak di-seed**: siswa memilih kelasnya sendiri lewat dropdown saat registrasi (disimpan di kolom `siswa.kelasId`; tidak ada tabel `siswa_kelas`).

> Tidak ada tabel `users`. Email, password, dan status kunci akun disimpan langsung di tabel `guru` dan `siswa`;
> peran ditentukan oleh tabelnya. Jika memakai database dari versi sebelumnya, **hapus dan buat ulang database**
> (`sync()` tidak mengubah tabel lama), lalu jalankan `npm run seed` lagi.

## Format respons

```jsonc
{ "success": true,  "message": "...", "data": { } }
{ "success": false, "code": "VALIDATION_ERROR", "message": "...", "errors": [ { "field": "email", "message": "..." } ] }
```

Semua endpoint selain `register`, `login`, `refresh`, `logout` memerlukan header `Authorization: Bearer <accessToken>`.

## Endpoint (`/api/v1`)

| Method | Path | Peran | Keterangan | REQ |
|---|---|---|---|---|
| GET | `/auth/kelas` | publik | isi dropdown kelas di layar Registrasi Siswa (`id`, `nama`, `tahunAjaran`) | 4 |
| POST | `/auth/register` | publik | `role`: `guru` (+`nip`) / `siswa` (+`nis`, **`kelasId`**), `nama`, `email`, `password` (min 8) | 2–6 |
| POST | `/auth/login` | publik | `email`, `password` → `accessToken`, `refreshToken`, `user`, `sessionIdleTimeoutMinutes` | 1, 7, 12 |
| POST | `/auth/refresh` | publik | `refreshToken` → pasangan token baru (rotasi) | 9 |
| POST | `/auth/logout` | publik | `refreshToken` dicabut | 11 |
| GET | `/auth/me` | semua | profil pengguna | 13 |
| GET | `/semester?aktif=true` | semua | pilihan Ganjil / Genap | 14 |
| GET | `/kelas?search=` | semua | Guru: semua kelas; Siswa: kelasnya saja | 15 |
| GET | `/kelas/:kelasId/siswa?semesterId=&search=` | guru | daftar siswa (nama, NIS), urut nama, **Search** nama/NIS | 16, 17, 19 |
| GET | `/siswa/:siswaId/mapel?kelasId=&semesterId=` | guru / siswa (diri sendiri) | mapel + nilai akhir ("Belum ada nilai" bila kosong) | 20, 31 |
| GET | `/nilai/form/:siswaId/:mataPelajaranId?kelasId=&semesterId=` | guru | prefill form + bobot | 21 |
| POST | `/nilai/hitung` | guru | tombol **Total**: `tugas`,`uts`,`uas` → `nilaiAkhir` | 22–24 |
| POST | `/nilai` | guru | **Create** (tombol Simpan) | 25, 26 |
| GET | `/nilai/:id` | guru | **Read** | – |
| PUT | `/nilai/:id` | guru | **Update** | 27 |
| DELETE | `/nilai/:id` | guru | **Delete** (konfirmasi dilakukan di aplikasi) | 28 |
| GET | `/raport/saya?kelasId=&semesterId=` | siswa | data siswa + mapel + nilai akhir | 18, 30–32 |
| GET | `/raport/saya/cetak?kelasId=&semesterId=` | siswa | data untuk PDF + `tanggalCetak`; 422 `NO_GRADES` bila belum ada nilai | 33–35 |

### Alur registrasi Siswa (dropdown kelas)
1. Saat layar Registrasi dibuka dan jenis akun Siswa dipilih: `GET /auth/kelas` → isi dropdown.
2. `POST /auth/register` `{ "role":"siswa", "nis":"2026001", "nama":"...", "email":"...", "password":"...", "kelasId":1 }`
3. Error validasi per kolom (`errors[].field`, termasuk `kelasId`) → tampilkan pada kolom yang bersangkutan.

### Contoh alur Guru

1. `POST /auth/login` → simpan token
2. `GET /semester`, `GET /kelas` → dasbor
3. `GET /kelas/1/siswa?semesterId=1` → daftar siswa
4. `GET /siswa/1/mapel?kelasId=1&semesterId=1` → daftar mapel
5. `GET /nilai/form/1/1?kelasId=1&semesterId=1` → form
6. `POST /nilai/hitung` `{tugas:80,uts:70,uas:90}` → `nilaiAkhir: 81`
7. `POST /nilai` `{siswaId,kelasId,semesterId,mataPelajaranId,tugas,uts,uas,nilaiAkhir:81}`
   (jika nilai sudah ada → `PUT /nilai/:id`)

## Catatan untuk aplikasi Android

- **Access token kedaluwarsa** → respons `401` dengan `code: "TOKEN_EXPIRED"`. Panggil `/auth/refresh`, lalu ulangi
  permintaan (mis. `Authenticator` OkHttp). Bila `/auth/refresh` mengembalikan `REFRESH_INVALID` → arahkan ke layar Masuk.
- Refresh token **dirotasi**: selalu simpan refresh token terbaru dari setiap respons `/auth/refresh`.
- Simpan token di EncryptedSharedPreferences / Keystore (NFR-17).
- Timeout tidak aktif 30 menit dikelola aplikasi; nilainya dikirim server pada `sessionIdleTimeoutMinutes`.
- **Simpan wajib setelah Total**: server memverifikasi `nilaiAkhir` = hasil hitung ulang. Jika Guru mengubah nilai
  setelah Total, panggil lagi `/nilai/hitung` (kalau tidak → `422 TOTAL_OUTDATED`).
- PDF dibuat di aplikasi dan disimpan ke penyimpanan lokal; isinya diambil dari `/raport/saya/cetak`.

## Konfigurasi (.env)

Bobot nilai (`BOBOT_TUGAS/UTS/UAS`, total harus 100), masa berlaku token, batas login gagal & lama kunci,
dan timeout sesi dapat diubah tanpa mengubah kode (NFR-22). Lihat `.env.example`.

## Keamanan (ringkas)

bcrypt hash (NFR-10) · JWT HS256 dengan issuer & expiry · refresh token disimpan sebagai hash SHA-256 ·
pembatasan peran di server (NFR-12) · kunci akun 15 menit setelah 5× gagal (REQ-12) · pesan login generik (REQ-7) ·
validasi input (express-validator) · query terparameter via Sequelize · helmet + rate limit · log audit
registrasi / login gagal / hapus nilai (NFR-16, tanpa password/token).

## Struktur

```
src/
  config/        env, koneksi database
  models/        Guru, Siswa, Semester, Kelas, MataPelajaran, KelasMapel, Nilai, RefreshToken
  validations/   aturan input per fitur
  middlewares/   auth (JWT + role), validate, error
  services/      logika bisnis (auth, token, akademik, nilai, raport)
  controllers/   handler HTTP tipis
  routes/v1/     routing
  seeders/       data awal
tests/smoke.js   40 pengecekan end-to-end yang dipetakan ke REQ
```
