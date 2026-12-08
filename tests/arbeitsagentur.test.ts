import { describe, expect, it, vi } from 'vitest';
import { ArbeitsagenturSource } from '../src/sources/arbeitsagentur/client.js';
import { normalizeSearchItem } from '../src/sources/arbeitsagentur/normalize.js';
import { searchItem } from './fixtures/arbeitsagentur.js';
import { listing } from './fixtures/listing.js';

describe('normalizeSearchItem', () => {
  it('maps an API item to the common format', () => {
    expect(normalizeSearchItem(searchItem())).toEqual({
      externalId: '10000-1234567890-S',
      source: 'arbeitsagentur',
      title: 'Junior Software Engineer (m/w/d)',
      company: 'Example GmbH',
      city: 'Berlin',
      url: 'https://www.arbeitsagentur.de/jobsuche/jobdetail/10000-1234567890-S',
      postedAt: new Date('2026-12-07T00:00:00Z'),
    });
  });

  it('uses null for missing optional fields', () => {
    const item = searchItem({
      firma: undefined,
      stellenlokationen: [],
      datumErsteVeroeffentlichung: undefined,
    });
    expect(normalizeSearchItem(item)).toMatchObject({ company: null, city: null, postedAt: null });
  });

  it('cleans up whitespace and zero-width characters', () => {
    const item = searchItem({ stellenangebotsTitel: ' Junior\u200B \n  Developer ', firma: '  ' });
    expect(normalizeSearchItem(item)).toMatchObject({ title: 'Junior Developer', company: null });
  });

  it.each(['referenznummer', 'stellenangebotsTitel'])('rejects an item without %s', (field) => {
    expect(normalizeSearchItem(searchItem({ [field]: undefined }))).toBeNull();
  });
});

function sourceWith(responses: Response[], options = {}) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  return { fetchMock, source: new ArbeitsagenturSource({ fetch: fetchMock, ...options }) };
}

describe('ArbeitsagenturSource', () => {
  it('loads pages until all results are read', async () => {
    const { source, fetchMock } = sourceWith(
      [
        Response.json({ maxErgebnisse: 2, ergebnisliste: [searchItem({ referenznummer: 'a' })] }),
        Response.json({ maxErgebnisse: 2, ergebnisliste: [searchItem({ referenznummer: 'b' })] }),
      ],
      { pageSize: 1 },
    );
    const result = await source.search('junior');
    expect(result.map((job) => job.externalId)).toEqual(['a', 'b']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns an empty list when the API omits the results field', async () => {
    const { source } = sourceWith([Response.json({ maxErgebnisse: 0, page: 1, size: 50 })]);
    expect(await source.search('nothing')).toEqual([]);
  });

  it('skips a broken item but fails when no item is usable', async () => {
    const mixed = sourceWith([
      Response.json({ maxErgebnisse: 2, ergebnisliste: [{}, searchItem()] }),
    ]);
    expect(await mixed.source.search('x')).toHaveLength(1);

    const broken = sourceWith([Response.json({ maxErgebnisse: 1, ergebnisliste: [{}] })]);
    await expect(broken.source.search('x')).rejects.toThrow(/unexpected response format/);
  });

  it('requests the description by base64-encoded reference number', async () => {
    const { source, fetchMock } = sourceWith([
      Response.json({ stellenangebotsBeschreibung: ' Text ' }),
    ]);
    const job = listing({ externalId: '10001-1002716922-S' });
    expect(await source.fetchDescription(job)).toBe('Text');
    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/jobdetails\/MTAwMDEtMTAwMjcxNjkyMi1T$/);
  });

  it('returns null for a removed ad and throws on other errors', async () => {
    const { source } = sourceWith([
      new Response(null, { status: 404 }),
      new Response(null, { status: 500 }),
    ]);
    expect(await source.fetchDescription(listing())).toBeNull();
    await expect(source.fetchDescription(listing())).rejects.toThrow(/HTTP 500/);
  });
});
