// NFR-16: login gagal, registrasi, dan penghapusan nilai dicatat pada log server.
// Log berupa JSON per baris ke stdout (aman untuk Vercel / container).
// Jangan pernah mencatat password atau token (NFR-17).
const write = (level, event, meta = {}) => {
  console.log(JSON.stringify({ time: new Date().toISOString(), level, event, ...meta }));
};

module.exports = {
  info: (event, meta) => write('info', event, meta),
  warn: (event, meta) => write('warn', event, meta),
  error: (event, meta) => write('error', event, meta),
  audit: (event, meta) => write('audit', event, meta),
};
