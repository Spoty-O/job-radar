import { setTimeout as sleep } from 'node:timers/promises';
import { dedupeHash, dedupeListings } from './jobs/dedupe.js';
import { detectLanguage } from './jobs/language.js';
import type { JobStore } from './jobs/repository.js';
import type { JobListing, JobSource } from './sources/job-source.js';

export interface CollectResult {
  found: number;
  saved: number;
  failed: number;
}

export interface CollectOptions {
  /** Pause between description requests, to be polite to a public API. */
  delayMs?: number;
  /** Stops the run between two jobs. */
  signal?: AbortSignal;
}

export async function collectJobs(
  source: JobSource,
  store: JobStore,
  queries: string[],
  { delayMs = 200, signal }: CollectOptions = {},
): Promise<CollectResult> {
  const result: CollectResult = { found: 0, saved: 0, failed: 0 };
  const listings: JobListing[] = [];

  for (const query of queries) {
    try {
      listings.push(...(await source.search(query)));
    } catch (error) {
      result.failed++;
      console.error(`[${source.name}] search "${query}" failed:`, error);
    }
  }

  const unique = dedupeListings(listings);
  result.found = unique.length;

  // Descriptions cost one request each, so they are loaded only for jobs we have not seen.
  for (const listing of await store.filterNew(unique)) {
    if (signal?.aborted) break;
    try {
      const description = await source.fetchDescription(listing);
      const saved = await store.save({
        title: listing.title,
        company: listing.company,
        city: listing.city,
        url: listing.url,
        source: listing.source,
        postedAt: listing.postedAt,
        description,
        language: detectLanguage(description),
        dedupeHash: dedupeHash(listing),
      });
      if (saved) result.saved++;
    } catch (error) {
      // Not saved, so the next run tries this job again.
      result.failed++;
      console.error(`[${source.name}] job ${listing.externalId} failed:`, error);
    }
    await sleep(delayMs);
  }

  return result;
}
