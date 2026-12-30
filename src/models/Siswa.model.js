const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Akun Siswa: kredensial login ada langsung di tabel ini. Kelas dipilih saat registrasi
// dan disimpan pada kolom kelasId (ditambahkan di models/index.js).
const Siswa = sequelize.define('Siswa', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  nis: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  nama: { type: DataTypes.STRING(120), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
  // false = mendaftar sendiri dan menunggu persetujuan Guru
  disetujui: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  failedLoginCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  lockedUntil: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'siswa',
  defaultScope: { attributes: { exclude: ['password', 'failedLoginCount', 'lockedUntil'] } },
});

module.exports = Siswa;
