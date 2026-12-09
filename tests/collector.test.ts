import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { collectJobs } from '../src/collector.js';
import type { FeedSource, JobListing, SearchSource } from '../src/sources/job-source.js';
import { listing } from './fixtures/listing.js';

const known = listing();
const fresh = listing({ externalId: '2', title: 'QA Engineer', url: 'https://jobs.example/2' });

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

function setup() {
  const search = vi.fn<SearchSource['search']>().mockResolvedValue([known, fresh]);
  const fetchDescription = vi
    .fn<(listing: JobListing) => Promise<string | null>>()
    .mockResolvedValue('Text');
  const save = vi.fn().mockResolvedValue(true);
  const store = {
    filterNew: (jobs: JobListing[]) => Promise.resolve(jobs.filter((j) => j.url !== known.url)),
    save,
  };
  const source: SearchSource = { name: 'test', search, fetchDescription };
  return { source, search, fetchDescription, store, save };
}

it('loads descriptions and saves only new jobs, once across queries', async () => {
  const { source, fetchDescription, store, save } = setup();
  const result = await collectJobs([source], store, ['a', 'b'], { delayMs: 0 });
  expect(result).toEqual({ found: 2, saved: 1, failed: 0 });
  expect(fetchDescription).toHaveBeenCalledExactlyOnceWith(fresh);
  expect(save).toHaveBeenCalledOnce();
});

it('does not save a job whose description failed, so it is retried later', async () => {
  const { source, fetchDescription, store, save } = setup();
  fetchDescription.mockRejectedValue(new Error('timeout'));
  const result = await collectJobs([source], store, ['a'], { delayMs: 0 });
  expect(result).toEqual({ found: 2, saved: 0, failed: 1 });
  expect(save).not.toHaveBeenCalled();
});

it('continues with other queries when one search fails', async () => {
  const { source, search, store } = setup();
  search.mockRejectedValueOnce(new Error('HTTP 503'));
  const result = await collectJobs([source], store, ['a', 'b'], { delayMs: 0 });
  expect(result).toEqual({ found: 2, saved: 1, failed: 1 });
});

it('reads a feed once and keeps the description that came with the list', async () => {
  const { source, store, save } = setup();
  const feedJob = listing({
    externalId: 'f',
    title: 'Frontend Developer',
    url: 'https://feed.example/f',
    description: 'Feed',
  });
  const list = vi.fn<FeedSource['list']>().mockResolvedValue([feedJob]);
  const feed: FeedSource = { name: 'feed', list };

  const result = await collectJobs([feed, source], store, ['a', 'b'], { delayMs: 0 });
  expect(list).toHaveBeenCalledOnce();
  expect(result).toEqual({ found: 3, saved: 2, failed: 0 });
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({ url: feedJob.url, description: 'Feed' }),
  );
});

it('neither loads nor stores irrelevant jobs', async () => {
  const { source, fetchDescription, store, save } = setup();
  const result = await collectJobs([source], store, ['a'], {
    delayMs: 0,
    relevant: (job) => job.title !== fresh.title,
  });
  expect(result).toEqual({ found: 1, saved: 0, failed: 0 });
  expect(fetchDescription).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
});

it('continues with other sources when one fails', async () => {
  const { source, store } = setup();
  const broken: FeedSource = { name: 'broken', list: () => Promise.reject(new Error('HTTP 500')) };
  const result = await collectJobs([broken, source], store, ['a'], { delayMs: 0 });
  expect(result).toEqual({ found: 2, saved: 1, failed: 1 });
});
