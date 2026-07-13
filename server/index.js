require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const express = require('express');
const cors = require('cors');
const path = require('path');

const authMiddleware = require('./middleware/auth');
const certificatesRouter = require('./routes/certificates');
const deliveryRouter = require('./routes/delivery');
const datasetsRouter = require('./routes/datasets');

const app = express();
const PORT = process.env.PORT || 3001;

// ── CORS ────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);

// ── Body parsers ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ── Static uploads (for serving uploaded template images) ────────────────────
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ── Auth middleware on all /api routes ───────────────────────────────────────
app.use('/api', authMiddleware);

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/api', certificatesRouter);
app.use('/api/delivery', deliveryRouter);
app.use('/api/datasets', datasetsRouter);

// ── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// ── Global error handler ─────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  console.error('[Error]', err.message, err.stack);

  const status = err.status || err.statusCode || 500;
  const message = err.expose ? err.message : 'Internal server error';

  res.status(status).json({ error: message });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`Genzis Certificate Engine server running on http://localhost:${PORT}`);
});

module.exports = app;
