const { Op } = require('sequelize');
const { db } = require('../models');
const AppError = require('../utils/AppError');
const logger = require('../utils/logger');
const { escapeLike } = require('../utils/nilai.util');

const like = (s) => ({ [Op.like]: `%${escapeLike(s)}%` });

// used: tabel yang memakai data ini; kunci: kolom yang tidak boleh berubah bila sudah dipakai
const RES = {
  semester: { model: 'Semester', fk: 'semesterId', fields: ['jenis', 'tahunAjaran', 'aktif'], unique: ['jenis', 'tahunAjaran'], field: 'tahunAjaran', used: ['KelasMapel', 'Nilai'], kunci: ['jenis', 'tahunAjaran'] },
  kelas: { model: 'Kelas', fk: 'kelasId', fields: ['nama', 'tahunAjaran'], unique: ['nama', 'tahunAjaran'], field: 'nama', used: ['Siswa', 'KelasMapel', 'Nilai'], kunci: ['tahunAjaran'] },
  mapel: { model: 'MataPelajaran', fk: 'mataPelajaranId', fields: ['nama'], unique: ['nama'], field: 'nama', used: ['KelasMapel', 'Nilai'], kunci: [] },
};

const pick = (data, fields) => Object.fromEntries(fields.filter((f) => data[f] !== undefined).map((f) => [f, data[f]]));

async function cari(r, id) {
  const row = await db[r.model].findByPk(id);
  if (!row) throw new AppError(404, 'Data tidak ditemukan', { code: 'NOT_FOUND' });
  return row;
}

async function cekUnik(r, data, id) {
  const lain = await db[r.model].findOne({ where: pick(data, r.unique) });
  if (lain && lain.id !== id) {
    throw new AppError(409, 'Data sudah ada', { code: 'DUPLICATE', errors: [{ field: r.field, message: 'Data sudah ada' }] });
  }
}

async function dipakai(r, id) {
  for (const t of r.used) {
    if (await db[t].count({ where: { [r.fk]: id } })) return t;
  }
  return null;
}

const ALASAN = { Siswa: 'masih berisi siswa', KelasMapel: 'masih dipakai pada penempatan mata pelajaran', Nilai: 'sudah memiliki nilai' };

exports.listMapel = (search) => db.MataPelajaran.findAll({ where: search ? { nama: like(search) } : {}, order: [['nama', 'ASC']] });

exports.create = async (name, data) => {
  const r = RES[name];
  await cekUnik(r, data);
  return db[r.model].create(pick(data, r.fields));
};

exports.update = async (name, id, data) => {
  const r = RES[name];
  const row = await cari(r, id);
  if (r.kunci.some((f) => data[f] !== undefined && data[f] !== row[f]) && (await dipakai(r, id))) {
    throw new AppError(409, 'Data sudah dipakai, tahun ajaran atau jenisnya tidak dapat diubah', { code: 'IN_USE' });
  }
  await cekUnik(r, { ...row.get(), ...data }, id);
  return row.update(pick(data, r.fields));
};

exports.remove = async (name, id, guruId) => {
  const r = RES[name];
  const row = await cari(r, id);
  const t = await dipakai(r, id);
  if (t) throw new AppError(409, `Tidak dapat dihapus karena ${ALASAN[t]}`, { code: 'IN_USE' });
  await row.destroy();
  logger.audit(`${name}_deleted`, { id, guruId });
};

exports.mapelKelas = async (kelasId, semesterId) => {
  const rows = await db.KelasMapel.findAll({ where: { kelasId, semesterId } });
  return rows.map((x) => x.mataPelajaranId);
};

/** Ganti daftar mata pelajaran sebuah kelas pada satu semester (SRS 3.5.2 langkah 6). */
exports.aturMapel = async (kelasId, semesterId, ids) => {
  const kelas = await cari(RES.kelas, kelasId);
  const semester = await cari(RES.semester, semesterId);
  if (kelas.tahunAjaran !== semester.tahunAjaran) {
    throw new AppError(422, 'Semester tidak sesuai dengan tahun ajaran kelas', { code: 'TAHUN_AJARAN_MISMATCH' });
  }
  const unik = [...new Set(ids)];
  if ((await db.MataPelajaran.count({ where: { id: unik } })) !== unik.length) {
    throw new AppError(422, 'Mata pelajaran tidak ditemukan', { code: 'MAPEL_NOT_FOUND' });
  }
  const lama = await exports.mapelKelas(kelasId, semesterId);
  const hapus = lama.filter((id) => !unik.includes(id));
  if (hapus.length && (await db.Nilai.count({ where: { kelasId, semesterId, mataPelajaranId: hapus } }))) {
    throw new AppError(409, 'Mata pelajaran yang sudah memiliki nilai tidak dapat dilepas', { code: 'IN_USE' });
  }
  await db.sequelize.transaction(async (transaction) => {
    if (hapus.length) await db.KelasMapel.destroy({ where: { kelasId, semesterId, mataPelajaranId: hapus }, transaction });
    const baru = unik.filter((id) => !lama.includes(id)).map((mataPelajaranId) => ({ kelasId, semesterId, mataPelajaranId }));
    await db.KelasMapel.bulkCreate(baru, { transaction });
  });
  return unik;
};
