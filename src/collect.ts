import { collectJobs } from './collector.js';
import { loadConfig } from './config.js';
import { createDb } from './db/client.js';
import { JobRepository } from './jobs/repository.js';
import { ArbeitsagenturSource } from './sources/arbeitsagentur/client.js';

const config = loadConfig();
const { db, pool } = createDb(config.DATABASE_URL);

try {
  const { found, saved, failed } = await collectJobs(
    new ArbeitsagenturSource(),
    new JobRepository(db),
    config.SEARCH_QUERIES,
  );
  console.log(`Found ${found} unique jobs, saved ${saved} new, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
} finally {
  await pool.end();
}
