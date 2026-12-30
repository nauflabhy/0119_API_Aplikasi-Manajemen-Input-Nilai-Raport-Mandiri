const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const MataPelajaran = sequelize.define('MataPelajaran', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  nama: { type: DataTypes.STRING(100), allowNull: false, unique: true },
}, { tableName: 'mata_pelajaran' });

module.exports = MataPelajaran;
