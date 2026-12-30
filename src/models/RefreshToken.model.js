const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Pemilik token: salah satu dari guruId atau siswaId (diisi di models/index.js).
// Token disimpan dalam bentuk hash (SHA-256), bukan teks asli.
const RefreshToken = sequelize.define('RefreshToken', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  tokenHash: { type: DataTypes.CHAR(64), allowNull: false, unique: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false },
  revokedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'refresh_tokens' });

module.exports = RefreshToken;
