const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// DECIMAL dari MySQL dikembalikan sebagai string; ubah ke Number saat dibaca.

const decimalField = (name) => ({
  type: DataTypes.DECIMAL(5, 2),
  allowNull: false,
  get() {
    const v = this.getDataValue(name);
    return v === null || v === undefined ? null : Number(v);
  },
});

// Satu data per kombinasi siswa, mata pelajaran, dan semester (Appendix B)
const Nilai = sequelize.define('Nilai', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  tugas: decimalField('tugas'),
  uts: decimalField('uts'),
  uas: decimalField('uas'),
  nilaiAkhir: decimalField('nilaiAkhir'),
}, {
  tableName: 'nilai',
  indexes: [{ unique: true, fields: ['siswaId', 'mataPelajaranId', 'semesterId'] }],
});

module.exports = Nilai;
