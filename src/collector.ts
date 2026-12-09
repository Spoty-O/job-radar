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
  /**
   * Jobs that fail this check are neither loaded nor stored. Company boards and feeds return
   * every job of a company, so without it the table fills up with sales and finance ads.
   */
  relevant?: (listing: JobListing) => boolean;
}

export async function collectJobs(
  sources: JobSource[],
  store: JobStore,
  queries: string[],
  { delayMs = 200, signal, relevant = () => true }: CollectOptions = {},
): Promise<CollectResult> {
  const result: CollectResult = { found: 0, saved: 0, failed: 0 };
  const listings: JobListing[] = [];
  // Several instances share one listing.source name, so the instance is remembered per listing.
  const sourceOf = new Map<JobListing, JobSource>();

  for (const source of sources) {
    const requests =
      'search' in source
        ? queries.map((query) => ({ label: `search "${query}"`, load: () => source.search(query) }))
        : [{ label: 'list', load: () => source.list() }];

    for (const { label, load } of requests) {
      if (signal?.aborted) break;
      try {
        for (const listing of (await load()).filter(relevant)) {
          listings.push(listing);
          sourceOf.set(listing, source);
        }
      } catch (error) {
        result.failed++;
        console.error(`[${source.name}] ${label} failed:`, error);
      }
    }
  }

  const unique = dedupeListings(listings);
  result.found = unique.length;

  // Descriptions may cost one request each, so they are loaded only for jobs we have not seen.
  for (const listing of await store.filterNew(unique)) {
    if (signal?.aborted) break;
    const source = sourceOf.get(listing);
    let requested = false;
    try {
      let description = listing.description ?? null;
      if (listing.description === undefined && source?.fetchDescription) {
        requested = true;
        description = await source.fetchDescription(listing);
      }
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
      console.error(`[${source?.name ?? listing.source}] job ${listing.externalId} failed:`, error);
    }
    if (requested) await sleep(delayMs);
  }

  return result;
}
