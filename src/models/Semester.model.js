const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Semester = sequelize.define('Semester', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  jenis: { type: DataTypes.ENUM('Ganjil', 'Genap'), allowNull: false },
  tahunAjaran: { type: DataTypes.STRING(9), allowNull: false }, // contoh: 2026/2027
  aktif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'semester',
  indexes: [{ unique: true, fields: ['jenis', 'tahunAjaran'] }],
});

module.exports = Semester;
