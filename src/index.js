const config = require('./config/env');
const app = require('./app');
const logger = require('./utils/logger');

// Di Vercel, aplikasi diekspor sebagai handler; di lokal / server biasa, jalankan listen.
if (!process.env.VERCEL) {
  app.ready.then(() => {
    app.listen(config.port, () => logger.info('server_started', { port: config.port }));
  });
}

module.exports = app;
