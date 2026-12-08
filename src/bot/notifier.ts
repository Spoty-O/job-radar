import { setTimeout as sleep } from 'node:timers/promises';
import { GrammyError } from 'grammy';
import { matchesFilter, type JobFilter } from '../jobs/match.js';
import { errorMessage } from './errors.js';
import { formatJob } from './format.js';
import type { SubscriptionRepository } from './subscriptions.js';

export interface NotifyOptions {
  /** Telegram allows about one message per second in a chat. */
  delayMs?: number;
  signal?: AbortSignal;
}

export async function notifySubscribers(
  subscriptions: Pick<SubscriptionRepository, 'pending' | 'markSent' | 'unsubscribe'>,
  send: (chatId: number, html: string) => Promise<unknown>,
  filter: JobFilter,
  { delayMs = 1000, signal }: NotifyOptions = {},
): Promise<number> {
  const blocked = new Set<number>();
  let sent = 0;

  for (const { chatId, job } of await subscriptions.pending()) {
    if (signal?.aborted) break;
    if (blocked.has(chatId) || !matchesFilter(job, filter)) continue;

    try {
      await send(chatId, formatJob(job));
    } catch (error) {
      if (error instanceof GrammyError && error.error_code === 403) {
        // The user blocked the bot.
        blocked.add(chatId);
        await subscriptions.unsubscribe(chatId);
      } else {
        console.error('Notification failed, will retry next time:', errorMessage(error));
      }
      continue;
    }
    // Marked after sending: a crash in between repeats a message instead of losing it.
    await subscriptions.markSent(chatId, job.id);
    sent++;
    await sleep(delayMs);
  }

  return sent;
}
