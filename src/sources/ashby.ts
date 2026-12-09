import { z } from 'zod';
import { cleanLine, cleanText, htmlToText } from '../jobs/text.js';
import { getJson, normalizeAll, type HttpOptions } from './http.js';
import type { FeedSource, JobListing } from './job-source.js';
import { inGermanyOrEuropeRemote, type LocatedListing } from './location.js';

const SOURCE_NAME = 'ashby';
// Public job board API of the Ashby ATS, popular with young startups. No key needed.
const API_URL = 'https://api.ashbyhq.com/posting-api/job-board';

/** Field names checked against a live response on 2026-12-09. */
const responseSchema = z.object({ jobs: z.array(z.unknown()) });

const itemSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  jobUrl: z.url(),
  location: z.string().nullish(),
  secondaryLocations: z.array(z.object({ location: z.string().nullish() })).nullish(),
  workplaceType: z.string().nullish(),
  isListed: z.boolean().nullish(),
  publishedAt: z.iso.datetime({ offset: true }).nullish(),
  descriptionPlain: z.string().nullish(),
  descriptionHtml: z.string().nullish(),
});

/** board: the response has no company name, so the board name stands in for it. */
export function normalizeAshbyItem(item: unknown, board: string): LocatedListing | null {
  const parsed = itemSchema.safeParse(item);
  if (!parsed.success) return null;

  const job = parsed.data;
  const title = cleanLine(job.title);
  if (!title) return null;

  const location = cleanLine(job.location);
  const listing: JobListing = {
    externalId: job.id,
    source: SOURCE_NAME,
    title,
    company: board,
    city: job.workplaceType === 'Remote' && location ? `${location} (remote)` : location,
    url: job.jobUrl,
    postedAt: job.publishedAt ? new Date(job.publishedAt) : null,
    description: cleanText(job.descriptionPlain) ?? htmlToText(job.descriptionHtml),
  };
  // An unlisted job is reachable by link only and was not meant to be published.
  const locations =
    job.isListed === false
      ? []
      : [location, ...(job.secondaryLocations ?? []).map((place) => place.location)];
  return { listing, locations };
}

export class AshbySource implements FeedSource {
  readonly name: string;
  readonly #board: string;
  readonly #fetch: typeof fetch;

  /** board: the company name in the board URL, e.g. "n8n" for jobs.ashbyhq.com/n8n. */
  constructor(board: string, options: HttpOptions = {}) {
    this.#board = board;
    this.name = `${SOURCE_NAME}/${board}`;
    this.#fetch = options.fetch ?? fetch;
  }

  async list(): Promise<JobListing[]> {
    const url = `${API_URL}/${encodeURIComponent(this.#board)}`;
    const { jobs } = responseSchema.parse(await getJson(this.#fetch, url, this.name));
    const normalize = (item: unknown) => normalizeAshbyItem(item, this.#board);
    return inGermanyOrEuropeRemote(normalizeAll(jobs, normalize, this.name));
  }
}
