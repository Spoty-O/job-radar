import { cleanText } from '../../jobs/text.js';
import type { JobListing, SearchSource } from '../job-source.js';
import { normalizeSearchItem, SOURCE_NAME } from './normalize.js';
import { jobDetailsSchema, searchResponseSchema } from './schemas.js';

const BASE_URL = 'https://rest.arbeitsagentur.de/jobboerse/jobsuche-service';
// Public client ID of the job search website, not a secret.
const API_KEY = 'jobboerse-jobsuche';
const TIMEOUT_MS = 15_000;

export interface ArbeitsagenturOptions {
  /** Injected in tests so that they never touch the network. */
  fetch?: typeof fetch;
  publishedWithinDays?: number;
  pageSize?: number;
  maxPages?: number;
}

export class ArbeitsagenturSource implements SearchSource {
  readonly name = SOURCE_NAME;
  readonly #fetch: typeof fetch;
  readonly #publishedWithinDays: number;
  readonly #pageSize: number;
  readonly #maxPages: number;

  constructor(options: ArbeitsagenturOptions = {}) {
    this.#fetch = options.fetch ?? fetch;
    this.#publishedWithinDays = options.publishedWithinDays ?? 7;
    this.#pageSize = options.pageSize ?? 50;
    this.#maxPages = options.maxPages ?? 3;
  }

  async search(query: string): Promise<JobListing[]> {
    const listings: JobListing[] = [];

    for (let page = 1; page <= this.#maxPages; page++) {
      const params = new URLSearchParams({
        was: query,
        angebotsart: '1', // regular jobs, no apprenticeships
        veroeffentlichtseit: String(this.#publishedWithinDays),
        page: String(page),
        size: String(this.#pageSize),
      });
      const response = await this.#get(`/pc/v6/jobs?${params.toString()}`);
      if (!response.ok) throw new Error(`Arbeitsagentur search failed: HTTP ${response.status}`);

      const { ergebnisliste: items, maxErgebnisse: total } = searchResponseSchema.parse(
        await response.json(),
      );
      const valid = items.map(normalizeSearchItem).filter((listing) => listing !== null);

      // One broken ad is skipped, but a page without a single usable ad means the API has changed.
      const expectsItems = total > (page - 1) * this.#pageSize;
      if (expectsItems && valid.length === 0) {
        throw new Error('Arbeitsagentur search: unexpected response format');
      }
      listings.push(...valid);

      if (page * this.#pageSize >= total) break;
    }

    return listings;
  }

  async fetchDescription(listing: JobListing): Promise<string | null> {
    const id = encodeURIComponent(Buffer.from(listing.externalId).toString('base64'));
    const response = await this.#get(`/pc/v4/jobdetails/${id}`);
    if (response.status === 404 || response.status === 410) return null;
    if (!response.ok) throw new Error(`Arbeitsagentur details failed: HTTP ${response.status}`);

    const details = jobDetailsSchema.parse(await response.json());
    return cleanText(details.stellenangebotsBeschreibung);
  }

  #get(path: string): Promise<Response> {
    return this.#fetch(BASE_URL + path, {
      headers: { 'X-API-Key': API_KEY },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  }
}
