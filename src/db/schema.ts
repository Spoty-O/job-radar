import { bigint, integer, pgEnum, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';

export const jobs = pgTable('jobs', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  title: text().notNull(),
  // Nullable: sources may omit these (anonymous or remote ads, description loaded separately).
  company: text(),
  city: text(),
  description: text(),
  url: text().notNull().unique(),
  source: text().notNull(),
  // Language the ad is written in, not the language the job requires.
  language: text(),
  postedAt: timestamp('posted_at', { withTimezone: true }),
  // Hash of company + title + city: catches the same job published under different URLs.
  dedupeHash: text('dedupe_hash').notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const applicationStatus = pgEnum('application_status', [
  'saved',
  'applied',
  'interview',
  'offer',
  'rejected',
]);

export const applications = pgTable('applications', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  // No cascade: a job with an application must not disappear by accident.
  jobId: integer('job_id')
    .notNull()
    .unique()
    .references(() => jobs.id, { onDelete: 'restrict' }),
  status: applicationStatus().notNull().default('saved'),
  appliedAt: timestamp('applied_at', { withTimezone: true }),
  notes: text(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const subscribers = pgTable('subscribers', {
  // Telegram chat IDs do not fit into 32 bits, but are safe as JS numbers.
  chatId: bigint('chat_id', { mode: 'number' }).primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Which job was already sent to which chat. */
export const notifications = pgTable(
  'notifications',
  {
    chatId: bigint('chat_id', { mode: 'number' })
      .notNull()
      .references(() => subscribers.chatId, { onDelete: 'cascade' }),
    jobId: integer('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.chatId, table.jobId] })],
);

export type Job = typeof jobs.$inferSelect;
export type NewJob = typeof jobs.$inferInsert;
