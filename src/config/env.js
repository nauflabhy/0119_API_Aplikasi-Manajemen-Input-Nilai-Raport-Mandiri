require('dotenv').config();

const num = (value, fallback) =>
  value === undefined || value === '' ? fallback : Number(value);

const config = {
  env: process.env.NODE_ENV || 'development',
  port: num(process.env.PORT, 3000),
  db: {
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    host: process.env.DB_HOST || '127.0.0.1',
    port: num(process.env.DB_PORT, 3306),
    ssl: process.env.DB_SSL === 'true',
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    accessExpiresMinutes: num(process.env.JWT_ACCESS_EXPIRES_MINUTES, 15), // REQ-8
    refreshExpiresDays: num(process.env.JWT_REFRESH_EXPIRES_DAYS, 7), // REQ-9
  },
  security: {
    maxLoginAttempts: num(process.env.MAX_LOGIN_ATTEMPTS, 5), // REQ-12
    lockMinutes: num(process.env.LOCK_MINUTES, 15), // REQ-12
    bcryptRounds: 10,
    minPasswordLength: 8, // REQ-5, NFR-11
  },
  // Kode rahasia untuk registrasi Guru. Kosong = registrasi Guru ditutup.
  kodeGuru: (process.env.KODE_GURU || '').trim(),
  session: {
    idleTimeoutMinutes: num(process.env.SESSION_IDLE_TIMEOUT_MINUTES, 30), // REQ-11
  },
  nilai: {
    // REQ-24: bobot dapat dikonfigurasi, tidak ditulis tetap di kode (NFR-22)
    bobot: {
      tugas: num(process.env.BOBOT_TUGAS, 30),
      uts: num(process.env.BOBOT_UTS, 30),
      uas: num(process.env.BOBOT_UAS, 40),
    },
  },
};

const problems = [];
if (!config.jwt.secret) problems.push('JWT_SECRET belum diisi');
if (!config.db.name || !config.db.user) problems.push('DB_NAME / DB_USER belum diisi');
const { tugas, uts, uas } = config.nilai.bobot;
if (tugas + uts + uas !== 100) problems.push('Jumlah BOBOT_TUGAS + BOBOT_UTS + BOBOT_UAS harus 100');
if (problems.length) {
  throw new Error(`Konfigurasi .env tidak valid:\n- ${problems.join('\n- ')}`);
}

module.exports = config;
