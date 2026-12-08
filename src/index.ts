import { loadConfig } from './config.js';
import { createDb } from './db/client.js';

const config = loadConfig();
const { pool } = createDb(config.DATABASE_URL);

try {
  await pool.query('select 1');
  console.log('job-radar: config is valid, database is reachable');
} finally {
  await pool.end();
}
