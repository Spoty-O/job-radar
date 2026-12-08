import { and, desc, eq, getTableColumns, gte, isNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { jobs, notifications, subscribers, type Job } from '../db/schema.js';

export interface PendingNotification {
  chatId: number;
  job: Job;
}

export class SubscriptionRepository {
  readonly #db: Db;

  constructor(db: Db) {
    this.#db = db;
  }

  async subscribe(chatId: number): Promise<void> {
    await this.#db.insert(subscribers).values({ chatId }).onConflictDoNothing();
  }

  async unsubscribe(chatId: number): Promise<void> {
    await this.#db.delete(subscribers).where(eq(subscribers.chatId, chatId));
  }

  /** Recent jobs, newest first, before keyword filtering. */
  async recentJobs(limit = 500): Promise<Job[]> {
    return this.#db
      .select()
      .from(jobs)
      .orderBy(sql`${jobs.postedAt} desc nulls last`, desc(jobs.id))
      .limit(limit);
  }

  /** Jobs collected after the chat subscribed, at most a week ago, and not sent to it yet. */
  async pending(): Promise<PendingNotification[]> {
    return this.#db
      .select({ chatId: subscribers.chatId, job: getTableColumns(jobs) })
      .from(subscribers)
      .innerJoin(jobs, gte(jobs.createdAt, subscribers.createdAt))
      .leftJoin(
        notifications,
        and(eq(notifications.chatId, subscribers.chatId), eq(notifications.jobId, jobs.id)),
      )
      .where(and(isNull(notifications.jobId), gte(jobs.createdAt, sql`now() - interval '7 days'`)))
      .orderBy(jobs.id);
  }

  async markSent(chatId: number, jobId: number): Promise<void> {
    await this.#db.insert(notifications).values({ chatId, jobId }).onConflictDoNothing();
  }
}
