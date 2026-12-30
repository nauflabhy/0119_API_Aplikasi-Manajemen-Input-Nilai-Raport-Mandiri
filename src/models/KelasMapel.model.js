const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// "Mata Pelajaran tersedia pada Kelas dan Semester tertentu" (Appendix B)
const KelasMapel = sequelize.define('KelasMapel', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
}, {
  tableName: 'kelas_mapel',
  indexes: [{ unique: true, fields: ['kelasId', 'mataPelajaranId', 'semesterId'] }],
});

module.exports = KelasMapel;
