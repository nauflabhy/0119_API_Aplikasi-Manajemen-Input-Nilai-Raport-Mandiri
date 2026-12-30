const sequelize = require('../config/database');
const Guru = require('./Guru.model');
const Siswa = require('./Siswa.model');
const Semester = require('./Semester.model');
const Kelas = require('./Kelas.model');
const MataPelajaran = require('./MataPelajaran.model');
const KelasMapel = require('./KelasMapel.model');
const Nilai = require('./Nilai.model');
const RefreshToken = require('./RefreshToken.model');

const fk = (name, allowNull = false) => ({ foreignKey: { name, allowNull } });

// Refresh token dimiliki oleh Guru ATAU Siswa (salah satu FK terisi)
Guru.hasMany(RefreshToken, { ...fk('guruId', true), as: 'refreshTokens', onDelete: 'CASCADE' });
RefreshToken.belongsTo(Guru, { ...fk('guruId', true), as: 'guru' });
Siswa.hasMany(RefreshToken, { ...fk('siswaId', true), as: 'refreshTokens', onDelete: 'CASCADE' });
RefreshToken.belongsTo(Siswa, { ...fk('siswaId', true), as: 'siswa' });

// Siswa tergabung dalam satu Kelas (kolom siswa.kelasId). RESTRICT: kelas yang masih berisi siswa tidak bisa dihapus.
Kelas.hasMany(Siswa, { foreignKey: { name: 'kelasId', allowNull: false }, as: 'siswa', onDelete: 'RESTRICT' });
Siswa.belongsTo(Kelas, { foreignKey: { name: 'kelasId', allowNull: false }, as: 'kelas' });

// Mata pelajaran per kelas dan semester
KelasMapel.belongsTo(Kelas, { ...fk('kelasId'), as: 'kelas' });
KelasMapel.belongsTo(MataPelajaran, { ...fk('mataPelajaranId'), as: 'mataPelajaran' });
KelasMapel.belongsTo(Semester, { ...fk('semesterId'), as: 'semester' });
Kelas.hasMany(KelasMapel, { ...fk('kelasId'), as: 'kelasMapel' });
MataPelajaran.hasMany(KelasMapel, { ...fk('mataPelajaranId'), as: 'kelasMapel' });
Semester.hasMany(KelasMapel, { ...fk('semesterId'), as: 'kelasMapel' });

// Nilai
Nilai.belongsTo(Siswa, { ...fk('siswaId'), as: 'siswa' });
Nilai.belongsTo(Kelas, { ...fk('kelasId'), as: 'kelas' });
Nilai.belongsTo(MataPelajaran, { ...fk('mataPelajaranId'), as: 'mataPelajaran' });
Nilai.belongsTo(Semester, { ...fk('semesterId'), as: 'semester' });
Nilai.belongsTo(Guru, { ...fk('diinputOlehGuruId', true), as: 'diinputOleh' });
Siswa.hasMany(Nilai, { ...fk('siswaId'), as: 'nilai', onDelete: 'CASCADE' });
MataPelajaran.hasMany(Nilai, { ...fk('mataPelajaranId'), as: 'nilai' });
Semester.hasMany(Nilai, { ...fk('semesterId'), as: 'nilai' });

const db = {
  sequelize, Guru, Siswa, Semester, Kelas, MataPelajaran, KelasMapel, Nilai, RefreshToken,
};

const connectDB = async () => {
  await sequelize.authenticate();
  await sequelize.sync();
  // sync() tidak mengubah tabel lama: tambahkan kolom baru, akun lama dianggap sudah disetujui
  const qi = sequelize.getQueryInterface();
  if (!(await qi.describeTable('siswa')).disetujui) {
    await qi.addColumn('siswa', 'disetujui', db.Siswa.getAttributes().disetujui);
  }
};

module.exports = { db, connectDB };
