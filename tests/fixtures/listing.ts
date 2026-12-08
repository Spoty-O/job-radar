import type { JobListing } from '../../src/sources/job-source.js';

export function listing(overrides: Partial<JobListing> = {}): JobListing {
  return {
    externalId: '1',
    source: 'test',
    title: 'Junior Developer',
    company: 'Example GmbH',
    city: 'Berlin',
    url: 'https://jobs.example/1',
    postedAt: null,
    ...overrides,
  };
}
