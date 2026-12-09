import { collectJobs } from './collector.js';
import { jobFilter, loadConfig } from './config.js';
import { createDb } from './db/client.js';
import { JobRepository } from './jobs/repository.js';
import { matchesTitle } from './jobs/match.js';
import { createSources } from './sources/index.js';

const config = loadConfig();
const filter = jobFilter(config);
const { db, pool } = createDb(config.DATABASE_URL);

try {
  const { found, saved, failed } = await collectJobs(
    createSources(config),
    new JobRepository(db),
    config.SEARCH_QUERIES,
    { relevant: (listing) => matchesTitle(listing.title, filter) },
  );
  console.log(`Found ${found} unique jobs, saved ${saved} new, ${failed} failed`);
  if (failed > 0) process.exitCode = 1;
} finally {
  await pool.end();
}
