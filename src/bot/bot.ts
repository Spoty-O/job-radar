import { Bot, type BotConfig, type Context } from 'grammy';
import { matchesFilter, type JobFilter } from '../jobs/match.js';
import { errorMessage } from './errors.js';
import { formatJob } from './format.js';
import type { SubscriptionRepository } from './subscriptions.js';

const LATEST_COUNT = 5;

export const MESSAGE_OPTIONS = {
  parse_mode: 'HTML',
  link_preview_options: { is_disabled: true },
} as const;

export function createBot(
  token: string,
  subscriptions: Pick<SubscriptionRepository, 'subscribe' | 'recentJobs'>,
  filter: JobFilter,
  botConfig?: BotConfig<Context>,
): Bot {
  const bot = new Bot(token, botConfig);

  bot.command('start', async (ctx) => {
    await subscriptions.subscribe(ctx.chat.id);
    await ctx.reply(
      'Hi! I look for junior TypeScript jobs (Node.js, React, Angular, Vue) in Germany and will message you when new ones appear.\n\n' +
        `/latest shows the ${LATEST_COUNT} most recent matches.\n` +
        'To unsubscribe, just block the bot.',
    );
  });

  bot.command('latest', async (ctx) => {
    const jobs = (await subscriptions.recentJobs())
      .filter((job) => matchesFilter(job, filter))
      .slice(0, LATEST_COUNT);

    if (jobs.length === 0) {
      await ctx.reply('No matching jobs yet. Please try again later.');
      return;
    }
    await ctx.reply(jobs.map(formatJob).join('\n\n'), MESSAGE_OPTIONS);
  });

  bot.catch(({ error }) => console.error('Bot update failed:', errorMessage(error)));

  return bot;
}
