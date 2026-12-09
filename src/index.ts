import { setTimeout as sleep } from 'node:timers/promises';
import { createBot, MESSAGE_OPTIONS } from './bot/bot.js';
import { errorMessage } from './bot/errors.js';
import { notifySubscribers } from './bot/notifier.js';
import { SubscriptionRepository } from './bot/subscriptions.js';
import { collectJobs } from './collector.js';
import { jobFilter, loadConfig, type Config } from './config.js';
import { createDb } from './db/client.js';
import { JobRepository } from './jobs/repository.js';
import { matchesTitle } from './jobs/match.js';
import { createSources } from './sources/index.js';

async function main(config: Config): Promise<void> {
  const { db, pool } = createDb(config.DATABASE_URL);
  const subscriptions = new SubscriptionRepository(db);
  const jobStore = new JobRepository(db);
  const sources = createSources(config);
  const filter = jobFilter(config);
  const bot = createBot(config.BOT_TOKEN, subscriptions, filter);

  const shutdown = new AbortController();
  const { signal } = shutdown;
  const stop = () => {
    shutdown.abort();
    if (bot.isRunning()) {
      bot.stop().catch((error: unknown) => console.error('Bot stop failed:', errorMessage(error)));
    }
  };
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);

  // Waits after each run instead of using setInterval, so runs never overlap.
  const collectLoop = async () => {
    while (!signal.aborted) {
      try {
        const result = await collectJobs(sources, jobStore, config.SEARCH_QUERIES, {
          signal,
          relevant: (listing) => matchesTitle(listing.title, filter),
        });
        const sent = await notifySubscribers(
          subscriptions,
          (chatId, html) => bot.api.sendMessage(chatId, html, MESSAGE_OPTIONS),
          filter,
          { signal },
        );
        console.log(`Collected ${result.saved} new jobs, sent ${sent} notifications`);
      } catch (error) {
        console.error('Collection run failed:', errorMessage(error));
      }
      await sleep(config.COLLECT_INTERVAL_MINUTES * 60_000, undefined, { signal }).catch(() => {});
    }
  };

  try {
    await bot.init();
    if (signal.aborted) return;
    const loop = collectLoop();
    try {
      await bot.start({ onStart: () => console.log('Bot is running') });
    } finally {
      shutdown.abort();
      await loop;
    }
  } finally {
    await pool.end();
  }
}

try {
  await main(loadConfig());
} catch (error) {
  console.error('Fatal:', errorMessage(error));
  process.exitCode = 1;
}
