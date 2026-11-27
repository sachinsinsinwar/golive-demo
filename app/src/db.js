const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
});

// Creates the table on first start. Retries while the database is still booting.
async function migrate(retries = 15) {
  for (let attempt = 1; ; attempt++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS counters (
          name  TEXT PRIMARY KEY,
          value BIGINT NOT NULL DEFAULT 0
        )
      `);
      return;
    } catch (err) {
      if (attempt >= retries) throw err;
      console.log(`Database not ready (${attempt}/${retries}), retrying in 2s...`);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

module.exports = { pool, migrate };
