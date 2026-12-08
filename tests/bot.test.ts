import { type Bot, GrammyError } from 'grammy';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBot } from '../src/bot/bot.js';
import { formatJob } from '../src/bot/format.js';
import { notifySubscribers } from '../src/bot/notifier.js';
import type { Job } from '../src/db/schema.js';
import { filter, job } from './fixtures/job.js';

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

describe('formatJob', () => {
  it('escapes HTML from job data', () => {
    const text = formatJob(job({ title: 'Dev <b>&', company: 'A & B' }));
    expect(text).toBe(
      '<a href="https://jobs.example/1">Dev &lt;b&gt;&amp;</a>\nA &amp; B · Berlin · 2026-12-07',
    );
  });

  it('omits missing details', () => {
    const text = formatJob(job({ company: null, city: null, postedAt: null }));
    expect(text).toBe('<a href="https://jobs.example/1">Junior Developer</a>');
  });
});

describe('commands', () => {
  function setup(jobs: Job[] = []) {
    const subscribe = vi.fn().mockResolvedValue(undefined);
    const subscriptions = { subscribe, recentJobs: () => Promise.resolve(jobs) };
    const botInfo = { id: 1, is_bot: true, first_name: 'Test', username: 'test_bot' };
    const bot = createBot('test-token', subscriptions, filter, {
      botInfo: botInfo as Bot['botInfo'],
    });
    const replies: string[] = [];
    // Intercepts every API call, so nothing reaches Telegram.
    bot.api.config.use((_prev, _method, payload) => {
      replies.push((payload as { text: string }).text);
      return Promise.resolve({ ok: true, result: true as never });
    });
    const send = (text: string) =>
      bot.handleUpdate({
        update_id: 1,
        message: {
          message_id: 1,
          date: 0,
          text,
          chat: { id: 42, type: 'private', first_name: 'User' },
          from: { id: 42, is_bot: false, first_name: 'User' },
          entities: [{ type: 'bot_command', offset: 0, length: text.length }],
        },
      });
    return { send, replies, subscribe };
  }

  it('/start subscribes the chat', async () => {
    const { send, replies, subscribe } = setup();
    await send('/start');
    expect(subscribe).toHaveBeenCalledExactlyOnceWith(42);
    expect(replies).toHaveLength(1);
  });

  it('/latest shows at most five matching jobs', async () => {
    const matching = Array.from({ length: 7 }, (_, i) => job({ title: `Developer ${i}` }));
    const { send, replies } = setup([job({ title: 'Senior Developer' }), ...matching]);
    await send('/latest');
    expect(replies[0]?.match(/<a /g)).toHaveLength(5);
    expect(replies[0]).not.toContain('Senior');
  });

  it('/latest explains when nothing matches', async () => {
    const { send, replies } = setup();
    await send('/latest');
    expect(replies).toEqual([expect.stringContaining('No matching jobs')]);
  });
});

describe('notifySubscribers', () => {
  function setup(pending: { chatId: number; job: Job }[]) {
    return {
      pending: () => Promise.resolve(pending),
      markSent: vi.fn().mockResolvedValue(undefined),
      unsubscribe: vi.fn().mockResolvedValue(undefined),
    };
  }

  it('sends and marks only matching jobs', async () => {
    const store = setup([
      { chatId: 1, job: job() },
      { chatId: 1, job: job({ id: 2, title: 'Senior Developer' }) },
    ]);
    const send = vi.fn().mockResolvedValue(undefined);
    expect(await notifySubscribers(store, send, filter, { delayMs: 0 })).toBe(1);
    expect(store.markSent).toHaveBeenCalledExactlyOnceWith(1, 1);
  });

  it('does not mark a failed message and does not log the nested error', async () => {
    const store = setup([{ chatId: 1, job: job() }]);
    const error = Object.assign(new Error('Network request failed'), { error: 'SECRET' });
    const send = vi.fn().mockRejectedValue(error);
    expect(await notifySubscribers(store, send, filter, { delayMs: 0 })).toBe(0);
    expect(store.markSent).not.toHaveBeenCalled();
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('SECRET');
  });

  it('removes a chat that blocked the bot and stops sending to it', async () => {
    const store = setup([
      { chatId: 1, job: job() },
      { chatId: 1, job: job({ id: 2 }) },
    ]);
    const response = { ok: false, error_code: 403, description: 'Forbidden' } as const;
    const send = vi.fn().mockRejectedValue(new GrammyError('x', response, 'sendMessage', {}));
    await notifySubscribers(store, send, filter, { delayMs: 0 });
    expect(send).toHaveBeenCalledOnce();
    expect(store.unsubscribe).toHaveBeenCalledExactlyOnceWith(1);
  });
});
