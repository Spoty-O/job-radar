import { z } from 'zod';
import { cleanLine, decodeEntities, htmlToText } from '../jobs/text.js';
import { getJson, normalizeAll, type HttpOptions } from './http.js';
import type { FeedSource, JobListing } from './job-source.js';
import { inGermanyOrEuropeRemote, type LocatedListing } from './location.js';

const SOURCE_NAME = 'greenhouse';
// Public job board API of the Greenhouse ATS, used by many startups. No key needed.
const API_URL = 'https://boards-api.greenhouse.io/v1/boards';

/** Field names checked against a live response on 2026-12-09. */
const responseSchema = z.object({ jobs: z.array(z.unknown()) });

const itemSchema = z.object({
  id: z.number(),
  title: z.string(),
  absolute_url: z.url(),
  company_name: z.string().nullish(),
  location: z.object({ name: z.string().nullish() }).nullish(),
  offices: z.array(z.object({ location: z.string().nullish() })).nullish(),
  first_published: z.iso.datetime({ offset: true }).nullish(),
  updated_at: z.iso.datetime({ offset: true }).nullish(),
  // HTML that is itself entity-encoded: "&lt;p&gt;".
  content: z.string().nullish(),
});

export function normalizeGreenhouseItem(item: unknown, board: string): LocatedListing | null {
  const parsed = itemSchema.safeParse(item);
  if (!parsed.success) return null;

  const job = parsed.data;
  const title = cleanLine(job.title);
  const location = cleanLine(job.location?.name);
  if (!title) return null;

  const published = job.first_published ?? job.updated_at;
  const listing: JobListing = {
    externalId: String(job.id),
    source: SOURCE_NAME,
    title,
    company: cleanLine(job.company_name) ?? board,
    city: location,
    url: job.absolute_url,
    postedAt: published ? new Date(published) : null,
    description: htmlToText(decodeEntities(job.content ?? '')),
  };
  return {
    listing,
    locations: [location, ...(job.offices ?? []).map((office) => office.location)],
  };
}

export class GreenhouseSource implements FeedSource {
  readonly name: string;
  readonly #board: string;
  readonly #fetch: typeof fetch;

  /** board: the company name in the board URL, e.g. "contentful". */
  constructor(board: string, options: HttpOptions = {}) {
    this.#board = board;
    this.name = `${SOURCE_NAME}/${board}`;
    this.#fetch = options.fetch ?? fetch;
  }

  async list(): Promise<JobListing[]> {
    const url = `${API_URL}/${encodeURIComponent(this.#board)}/jobs?content=true`;
    const { jobs } = responseSchema.parse(await getJson(this.#fetch, url, this.name));
    const normalize = (item: unknown) => normalizeGreenhouseItem(item, this.#board);
    return inGermanyOrEuropeRemote(normalizeAll(jobs, normalize, this.name));
  }
}
