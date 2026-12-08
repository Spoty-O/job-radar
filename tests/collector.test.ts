import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { collectJobs } from '../src/collector.js';
import type { JobSource } from '../src/sources/job-source.js';
import { listing } from './fixtures/listing.js';

const known = listing();
const fresh = listing({ externalId: '2', title: 'QA Engineer', url: 'https://jobs.example/2' });

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

function setup() {
  const search = vi.fn<JobSource['search']>().mockResolvedValue([known, fresh]);
  const fetchDescription = vi.fn<JobSource['fetchDescription']>().mockResolvedValue('Text');
  const save = vi.fn().mockResolvedValue(true);
  const store = {
    filterNew: (jobs: (typeof known)[]) => Promise.resolve(jobs.filter((j) => j.url !== known.url)),
    save,
  };
  return { source: { name: 'test', search, fetchDescription }, store, save };
}

it('loads descriptions and saves only new jobs, once across queries', async () => {
  const { source, store, save } = setup();
  const result = await collectJobs(source, store, ['a', 'b'], { delayMs: 0 });
  expect(result).toEqual({ found: 2, saved: 1, failed: 0 });
  expect(source.fetchDescription).toHaveBeenCalledExactlyOnceWith(fresh);
  expect(save).toHaveBeenCalledOnce();
});

it('does not save a job whose description failed, so it is retried later', async () => {
  const { source, store, save } = setup();
  source.fetchDescription.mockRejectedValue(new Error('timeout'));
  const result = await collectJobs(source, store, ['a'], { delayMs: 0 });
  expect(result).toEqual({ found: 2, saved: 0, failed: 1 });
  expect(save).not.toHaveBeenCalled();
});

it('continues with other queries when one search fails', async () => {
  const { source, store } = setup();
  source.search.mockRejectedValueOnce(new Error('HTTP 503'));
  const result = await collectJobs(source, store, ['a', 'b'], { delayMs: 0 });
  expect(result).toEqual({ found: 2, saved: 1, failed: 1 });
});
