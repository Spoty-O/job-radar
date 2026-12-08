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
}

export interface JobSource {
  readonly name: string;
  search(query: string): Promise<JobListing[]>;
  /** Returns null if the ad has no description or no longer exists. Throws on other failures. */
  fetchDescription(listing: JobListing): Promise<string | null>;
}
