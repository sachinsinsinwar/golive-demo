const path = require('path');
const express = require('express');
const { pool, migrate } = require('./db');
const { formatUptime } = require('./util');

const VERSION = process.env.APP_VERSION || 'dev';
const BUILD_TIME = process.env.BUILD_TIME || 'unknown';

const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));

// Used by Docker, the deploy script and uptime monitoring.
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', version: VERSION });
  } catch (err) {
    res.status(503).json({ status: 'error', db: 'down', version: VERSION });
  }
});

// Live status shown on the demo page. Also counts visits in Postgres,
// so the database (and its backups) hold real data.
app.get('/api/status', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const base = { version: VERSION, buildTime: BUILD_TIME, uptime: formatUptime(process.uptime()) };
  const started = Date.now();
  try {
    const { rows } = await pool.query(`
      INSERT INTO counters (name, value) VALUES ('visits', 1)
      ON CONFLICT (name) DO UPDATE SET value = counters.value + 1
      RETURNING value
    `);
    res.json({
      ...base,
      status: 'ok',
      db: { status: 'ok', latencyMs: Date.now() - started },
      visits: Number(rows[0].value),
    });
  } catch (err) {
    console.error('status check failed:', err.message);
    res.status(503).json({ ...base, status: 'degraded', db: { status: 'down' } });
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'internal error' });
});

async function start() {
  await migrate();
  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, () => {
    console.log(`golive-demo ${VERSION} listening on :${port}`);
  });

  // Finish open requests before exiting, so deploys don't drop traffic.
  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(() => pool.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
}

module.exports = app;
