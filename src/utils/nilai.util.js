const config = require('../config/env');

/**
 * REQ-24: nilai akhir = (Tugas x bobot Tugas) + (UTS x bobot UTS) + (UAS x bobot UAS)
 * Dihitung dalam satuan 1/100 agar bebas galat floating point, dibulatkan ke 2 desimal.
 */
const hitungNilaiAkhir = ({ tugas, uts, uas }) => {
  const { bobot } = config.nilai;
  const t = Math.round(tugas * 100);
  const u = Math.round(uts * 100);
  const a = Math.round(uas * 100);
  const hasil100 = (t * bobot.tugas + u * bobot.uts + a * bobot.uas) / 100;
  return Math.round(hasil100) / 100;
};

/** Tanggal cetak format dd/mm/yyyy, zona WIB (Bagian 6, REQ-34). */
const tanggalCetakWIB = (date = new Date()) =>
  date.toLocaleDateString('en-GB', { timeZone: 'Asia/Jakarta' });

/** Escape wildcard LIKE agar pencarian "50%" tidak dianggap pola. */
const escapeLike = (text) => String(text).replace(/[\\%_]/g, (c) => `\\${c}`);

module.exports = { hitungNilaiAkhir, tanggalCetakWIB, escapeLike };
