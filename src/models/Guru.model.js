const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Akun Guru: kredensial login ada langsung di tabel ini (tidak ada tabel users terpisah).
// password & status kunci disembunyikan dari query biasa; login memakai Guru.unscoped().
const Guru = sequelize.define('Guru', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  nip: { type: DataTypes.STRING(30), allowNull: false, unique: true },
  nama: { type: DataTypes.STRING(120), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
  failedLoginCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  lockedUntil: { type: DataTypes.DATE, allowNull: true },
}, {
  tableName: 'guru',
  defaultScope: { attributes: { exclude: ['password', 'failedLoginCount', 'lockedUntil'] } },
});

module.exports = Guru;
