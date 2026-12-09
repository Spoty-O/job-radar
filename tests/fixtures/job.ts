import type { Job } from '../../src/db/schema.js';
import type { JobFilter } from '../../src/jobs/match.js';

export const filter: JobFilter = {
  keywords: ['developer', 'full stack'],
  excludeKeywords: ['senior', 'lead'],
  languages: ['en'],
  stackKeywords: ['typescript', 'react', 'node.js'],
  otherStackKeywords: ['java', 'python'],
};

export function job(overrides: Partial<Job> = {}): Job {
  return {
    id: 1,
    title: 'Junior Developer',
    company: 'Example GmbH',
    city: 'Berlin',
    description: 'We build our product with TypeScript.',
    url: 'https://jobs.example/1',
    source: 'test',
    language: 'en',
    postedAt: new Date('2026-12-07T00:00:00Z'),
    dedupeHash: 'hash',
    createdAt: new Date('2026-12-08T00:00:00Z'),
    ...overrides,
  };
}
