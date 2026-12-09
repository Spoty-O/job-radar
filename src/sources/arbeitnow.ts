import { z } from 'zod';
import { cleanLine, htmlToText, withTags } from '../jobs/text.js';
import { getJson, normalizeAll, type HttpOptions } from './http.js';
import type { FeedSource, JobListing } from './job-source.js';
import { isProbablyGermany } from './location.js';

const SOURCE_NAME = 'arbeitnow';
// Free public API of a European job board with many German startups. The terms ask to link back to
// the site, which every notification does.
const API_URL = 'https://www.arbeitnow.com/api/job-board-api';

/** Field names checked against a live response on 2026-12-09. */
const responseSchema = z.object({
  data: z.array(z.unknown()),
  links: z.object({ next: z.string().nullish() }).nullish(),
});

const itemSchema = z.object({
  slug: z.string().min(1),
  title: z.string(),
  company_name: z.string().nullish(),
  location: z.string().nullish(),
  remote: z.boolean().nullish(),
  url: z.url(),
  description: z.string().nullish(),
  tags: z.array(z.string()).nullish(),
  // Unix seconds
  created_at: z.number().nullish(),
});

export function normalizeArbeitnowItem(item: unknown): JobListing | null {
  const parsed = itemSchema.safeParse(item);
  if (!parsed.success) return null;

  const job = parsed.data;
  const title = cleanLine(job.title);
  if (!title) return null;

  return {
    externalId: job.slug,
    source: SOURCE_NAME,
    title,
    company: cleanLine(job.company_name),
    city: cleanLine(job.location) ?? (job.remote ? 'Remote' : null),
    url: job.url,
    postedAt: job.created_at ? new Date(job.created_at * 1000) : null,
    description: withTags(htmlToText(job.description), job.tags),
  };
}

export interface ArbeitnowOptions extends HttpOptions {
  /** A page has a few hundred ads, newest first. */
  maxPages?: number;
}

export class ArbeitnowSource implements FeedSource {
  readonly name = SOURCE_NAME;
  readonly #fetch: typeof fetch;
  readonly #maxPages: number;

  constructor(options: ArbeitnowOptions = {}) {
    this.#fetch = options.fetch ?? fetch;
    this.#maxPages = options.maxPages ?? 2;
  }

  async list(): Promise<JobListing[]> {
    const listings: JobListing[] = [];
    for (let page = 1; page <= this.#maxPages; page++) {
      const { data, links } = responseSchema.parse(
        await getJson(this.#fetch, `${API_URL}?page=${page}`, SOURCE_NAME),
      );
      const jobs = normalizeAll(data, normalizeArbeitnowItem, SOURCE_NAME);
      listings.push(...jobs.filter((job) => job.city === 'Remote' || isProbablyGermany(job.city)));
      if (!links?.next) break;
    }
    return listings;
  }
}
