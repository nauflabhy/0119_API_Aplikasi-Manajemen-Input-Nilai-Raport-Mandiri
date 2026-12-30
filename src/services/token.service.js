const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const config = require('../config/env');
const { db } = require('../models');
const AppError = require('../utils/AppError');

const sha256 = (text) => crypto.createHash('sha256').update(text).digest('hex');
const ownerKey = (role) => (role === 'guru' ? 'guruId' : 'siswaId');

class TokenService {
  /** REQ-8: access token JWT memuat id akun (sub) dan peran, masa berlaku singkat. */
  static signAccessToken(role, account) {
    return jwt.sign({ role }, config.jwt.secret, {
      algorithm: 'HS256',
      subject: String(account.id),
      issuer: 'raport-api',
      expiresIn: `${config.jwt.accessExpiresMinutes}m`,
    });
  }

  /** REQ-9: refresh token acak; hanya hash-nya yang disimpan di basis data. */
  static async createRefreshToken(role, account) {
    const raw = crypto.randomBytes(48).toString('hex');
    const expiresAt = new Date(Date.now() + config.jwt.refreshExpiresDays * 24 * 60 * 60 * 1000);
    await db.RefreshToken.create({ [ownerKey(role)]: account.id, tokenHash: sha256(raw), expiresAt });
    return raw;
  }

  static async issuePair(role, account) {
    return {
      accessToken: TokenService.signAccessToken(role, account),
      refreshToken: await TokenService.createRefreshToken(role, account),
      tokenType: 'Bearer',
      expiresIn: config.jwt.accessExpiresMinutes * 60, // detik
    };
  }

  /** Refresh token dirotasi: token lama dicabut, pasangan baru diterbitkan. */
  static async rotate(rawToken) {
    const invalid = () =>
      new AppError(401, 'Sesi berakhir, silakan masuk kembali', { code: 'REFRESH_INVALID' });

    const record = await db.RefreshToken.findOne({
      where: { tokenHash: sha256(rawToken) },
      include: [
        { model: db.Guru, as: 'guru' },
        { model: db.Siswa, as: 'siswa' },
      ],
    });
    if (!record || record.revokedAt || record.expiresAt <= new Date()) throw invalid();

    const role = record.guru ? 'guru' : 'siswa';
    const account = record.guru || record.siswa;
    if (!account) throw invalid();

    // Pencabutan atomik: hanya satu permintaan yang boleh memakai token ini
    const [affected] = await db.RefreshToken.update(
      { revokedAt: new Date() },
      { where: { id: record.id, revokedAt: null } },
    );
    if (affected === 0) throw invalid();

    return { role, account, tokens: await TokenService.issuePair(role, account) };
  }

  /** REQ-11: Keluar mencabut refresh token di server. Idempotent. */
  static async revoke(rawToken) {
    const [affected] = await db.RefreshToken.update(
      { revokedAt: new Date() },
      { where: { tokenHash: sha256(rawToken), revokedAt: null } },
    );
    return affected > 0;
  }

  static async purgeExpired(role, account) {
    await db.RefreshToken.destroy({
      where: {
        [ownerKey(role)]: account.id,
        [Op.or]: [{ expiresAt: { [Op.lt]: new Date() } }, { revokedAt: { [Op.ne]: null } }],
      },
    });
  }
}

module.exports = TokenService;
