const express = require('express');
const helmet = require('helmet');
const { db, connectDB } = require('./models');
const routes = require('./routes/v1');
const { notFound, errorHandler } = require('./middlewares/error.middleware');
const logger = require('./utils/logger');

const app = express();
app.set('trust proxy', 1); // di belakang proxy (Vercel / reverse proxy) agar req.ip benar
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({ limit: '100kb' }));

app.get('/health', async (req, res) => {
  try {
    await db.sequelize.authenticate();
    res.json({ status: 'UP', database: 'Connected', timestamp: new Date().toISOString() });
  } catch (error) {
    res.status(503).json({ status: 'DOWN', database: 'Disconnected', timestamp: new Date().toISOString() });
  }
});

app.use('/api/v1', routes);
app.use(notFound);
app.use(errorHandler);

// Sinkronisasi tabel saat start (satu kali per proses)
app.ready = connectDB().catch((err) => {
  logger.error('db_connect_failed', { error: err.message });
});

module.exports = app;
