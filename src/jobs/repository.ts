import { inArray, or } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { jobs, type NewJob } from '../db/schema.js';
import type { JobListing } from '../sources/job-source.js';
import { dedupeHash } from './dedupe.js';

export interface JobStore {
  /** Drops listings that are already stored. */
  filterNew(listings: JobListing[]): Promise<JobListing[]>;
  /** Returns false if the job turned out to be a duplicate. */
  save(job: NewJob): Promise<boolean>;
}

export class JobRepository implements JobStore {
  readonly #db: Db;

  constructor(db: Db) {
    this.#db = db;
  }

  async filterNew(listings: JobListing[]): Promise<JobListing[]> {
    if (listings.length === 0) return [];

    const known = await this.#db
      .select({ url: jobs.url, hash: jobs.dedupeHash })
      .from(jobs)
      .where(
        or(
          inArray(
            jobs.url,
            listings.map((listing) => listing.url),
          ),
          inArray(jobs.dedupeHash, listings.map(dedupeHash)),
        ),
      );
    const urls = new Set(known.map((job) => job.url));
    const hashes = new Set(known.map((job) => job.hash));

    return listings.filter((listing) => !urls.has(listing.url) && !hashes.has(dedupeHash(listing)));
  }

  async save(job: NewJob): Promise<boolean> {
    // No conflict target: covers both unique constraints, url and dedupe_hash.
    const inserted = await this.#db
      .insert(jobs)
      .values(job)
      .onConflictDoNothing()
      .returning({ id: jobs.id });
    return inserted.length > 0;
  }
}
