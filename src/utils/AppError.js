class AppError extends Error {
  /**
   * @param {number} status HTTP status code
   * @param {string} message pesan untuk pengguna
   * @param {object} [extra] { code, errors: [{ field, message }] }
   */
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = extra.code;
    this.errors = extra.errors;
    this.isOperational = true;
  }
}

module.exports = AppError;
