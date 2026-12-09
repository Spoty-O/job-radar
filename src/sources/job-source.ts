/** A job ad in the common format, before it is stored. */
export interface JobListing {
  /** ID inside the source, used to request the description. */
  externalId: string;
  source: string;
  title: string;
  company: string | null;
  city: string | null;
  url: string;
  postedAt: Date | null;
  /** Set by sources that return the description in the list; the others load it separately. */
  description?: string | null;
}

interface BaseSource {
  /** Shown in logs; one source type may have several instances, e.g. one per company board. */
  readonly name: string;
  /**
   * Needed only when the list has no descriptions.
   * Returns null if the ad has no description or no longer exists. Throws on other failures.
   */
  fetchDescription?(listing: JobListing): Promise<string | null>;
}

/** A source with server-side search: called once per search query. */
export interface SearchSource extends BaseSource {
  search(query: string): Promise<JobListing[]>;
}

/** A source without search, such as a company job board: its whole list is read once per run. */
export interface FeedSource extends BaseSource {
  list(): Promise<JobListing[]>;
}

export type JobSource = SearchSource | FeedSource;
