import { z } from 'zod';
import { cleanLine, htmlToText, withTags } from '../jobs/text.js';
import { getJson, normalizeAll, type HttpOptions } from './http.js';
import type { JobListing, SearchSource } from './job-source.js';

const SOURCE_NAME = 'himalayas';
// Free public API of a board for remote jobs, many of them at startups.
const SEARCH_URL = 'https://himalayas.app/jobs/api/search';
const PAGE_SIZE = 20; // fixed by the API

/** Field names checked against a live response on 2026-12-09. */
const responseSchema = z.object({
  jobs: z.array(z.unknown()).default([]),
  totalCount: z.number().nullish(),
});

const itemSchema = z.object({
  // The job page URL, without the utm parameters of applicationLink.
  guid: z.url(),
  title: z.string(),
  companyName: z.string().nullish(),
  description: z.string().nullish(),
  categories: z.array(z.string()).nullish(),
  // Unix seconds
  pubDate: z.number().nullish(),
});

export function normalizeHimalayasItem(item: unknown): JobListing | null {
  const parsed = itemSchema.safeParse(item);
  if (!parsed.success) return null;

  const job = parsed.data;
  const title = cleanLine(job.title);
  if (!title) return null;

  return {
    externalId: job.guid,
    source: SOURCE_NAME,
    title,
    company: cleanLine(job.companyName),
    city: 'Remote',
    url: job.guid,
    postedAt: job.pubDate ? new Date(job.pubDate * 1000) : null,
    description: withTags(htmlToText(job.description), job.categories?.map(fromSlug)),
  };
}

/** "Frontend-Developer" → "Frontend Developer" */
function fromSlug(category: string): string {
  return category.replaceAll('-', ' ');
}

export interface HimalayasOptions extends HttpOptions {
  /** Only remote jobs open to people in this country. */
  country?: string;
  maxPages?: number;
}

export class HimalayasSource implements SearchSource {
  readonly name = SOURCE_NAME;
  readonly #fetch: typeof fetch;
  readonly #country: string;
  readonly #maxPages: number;

  constructor(options: HimalayasOptions = {}) {
    this.#fetch = options.fetch ?? fetch;
    this.#country = options.country ?? 'Germany';
    this.#maxPages = options.maxPages ?? 2;
  }

  async search(query: string): Promise<JobListing[]> {
    const listings: JobListing[] = [];
    for (let page = 1; page <= this.#maxPages; page++) {
      const params = new URLSearchParams({ q: query, country: this.#country, page: String(page) });
      const { jobs, totalCount } = responseSchema.parse(
        await getJson(this.#fetch, `${SEARCH_URL}?${params.toString()}`, SOURCE_NAME),
      );
      listings.push(...normalizeAll(jobs, normalizeHimalayasItem, SOURCE_NAME));
      if (jobs.length < PAGE_SIZE || page * PAGE_SIZE >= (totalCount ?? 0)) break;
    }
    return listings;
  }
}
