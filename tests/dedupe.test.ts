import { describe, expect, it } from 'vitest';
import { dedupeHash, dedupeListings } from '../src/jobs/dedupe.js';
import { listing } from './fixtures/listing.js';

describe('dedupeHash', () => {
  it('ignores case, punctuation, gender markers and the URL', () => {
    const a = listing({ title: 'Junior Developer (m/w/d)', url: 'https://a.example' });
    const b = listing({ title: 'JUNIOR  Developer - (w|m|x)', url: 'https://b.example' });
    expect(dedupeHash(a)).toBe(dedupeHash(b));
  });

  it.each([{ title: 'Senior Developer' }, { company: 'Other GmbH' }, { city: 'Hamburg' }])(
    'differs when %o differs',
    (change) => {
      expect(dedupeHash(listing(change))).not.toBe(dedupeHash(listing()));
    },
  );

  it('tells C, C++ and C# apart', () => {
    const hashes = ['C', 'C++', 'C#'].map((lang) => dedupeHash(listing({ title: `${lang} Dev` })));
    expect(new Set(hashes).size).toBe(3);
  });

  it('does not merge different ads without a company', () => {
    const a = listing({ company: null, url: 'https://a.example' });
    const b = listing({ company: null, url: 'https://b.example' });
    expect(dedupeHash(a)).not.toBe(dedupeHash(b));
  });
});

describe('dedupeListings', () => {
  it('drops repeats by URL and by hash, keeping the first', () => {
    const first = listing();
    const sameUrl = listing({ title: 'Renamed' });
    const sameHash = listing({ url: 'https://jobs.example/2' });
    const other = listing({ title: 'QA Engineer', url: 'https://jobs.example/3' });
    expect(dedupeListings([first, sameUrl, sameHash, other])).toEqual([first, other]);
  });
});
