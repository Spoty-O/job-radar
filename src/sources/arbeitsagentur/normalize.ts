import { cleanLine } from '../../jobs/text.js';
import type { JobListing } from '../job-source.js';
import { searchItemSchema } from './schemas.js';

export const SOURCE_NAME = 'arbeitsagentur';

const JOB_PAGE_URL = 'https://www.arbeitsagentur.de/jobsuche/jobdetail/';

/** Returns null if the item lacks the fields we cannot work without. */
export function normalizeSearchItem(item: unknown): JobListing | null {
  const parsed = searchItemSchema.safeParse(item);
  if (!parsed.success) return null;

  const job = parsed.data;
  const title = cleanLine(job.stellenangebotsTitel);
  if (!title) return null;

  return {
    externalId: job.referenznummer,
    source: SOURCE_NAME,
    title,
    company: cleanLine(job.firma),
    // An ad may list several locations; the first one is enough for display and deduplication.
    city: cleanLine(job.stellenlokationen?.[0]?.adresse?.ort),
    // Not externeURL: it is often missing and carries tracking parameters, so it is a poor key.
    url: JOB_PAGE_URL + encodeURIComponent(job.referenznummer),
    postedAt: job.datumErsteVeroeffentlichung ? new Date(job.datumErsteVeroeffentlichung) : null,
  };
}
