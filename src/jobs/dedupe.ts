import { createHash } from 'node:crypto';
import type { JobListing } from '../sources/job-source.js';

type HashInput = Pick<JobListing, 'company' | 'title' | 'city' | 'url'>;

// "(m/w/d)", "(w|m|x)", "(f/m/div.)" and similar
const GENDER_MARKER = /\(\s*(?:[mwfdxi]|div\.?)(?:\s*[/|,*]\s*(?:[mwfdxi]|div\.?))+\s*\)/gi;

function normalizeForHash(value: string | null): string {
  return (
    (value ?? '')
      .normalize('NFKC')
      .toLowerCase()
      .replace(GENDER_MARKER, ' ')
      // "+" and "#" stay, otherwise C, C++ and C# jobs would look the same
      .replace(/[^\p{L}\p{N}+#]+/gu, ' ')
      .trim()
  );
}

export function dedupeHash(job: HashInput): string {
  const company = normalizeForHash(job.company);
  // Without a company, equal titles in one city may be different jobs, so only the URL identifies it.
  const parts = company
    ? [company, normalizeForHash(job.title), normalizeForHash(job.city)]
    : [job.url];
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

/** Keeps the first listing for every URL and every company + title + city. */
export function dedupeListings(listings: JobListing[]): JobListing[] {
  const urls = new Set<string>();
  const hashes = new Set<string>();

  return listings.filter((listing) => {
    const hash = dedupeHash(listing);
    if (urls.has(listing.url) || hashes.has(hash)) return false;
    urls.add(listing.url);
    hashes.add(hash);
    return true;
  });
}
