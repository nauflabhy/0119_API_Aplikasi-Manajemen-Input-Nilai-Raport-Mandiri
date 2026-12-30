const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Kelas = sequelize.define('Kelas', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  nama: { type: DataTypes.STRING(50), allowNull: false },
  tahunAjaran: { type: DataTypes.STRING(9), allowNull: false },
}, {
  tableName: 'kelas',
  indexes: [{ unique: true, fields: ['nama', 'tahunAjaran'] }],
});

module.exports = Kelas;
