import { describe, expect, it, vi } from 'vitest';
import { htmlToText } from '../src/jobs/text.js';
import { ArbeitnowSource, normalizeArbeitnowItem } from '../src/sources/arbeitnow.js';
import { AshbySource } from '../src/sources/ashby.js';
import { GreenhouseSource } from '../src/sources/greenhouse.js';
import { HimalayasSource } from '../src/sources/himalayas.js';
import { isGermanyOrEuropeRemote, isProbablyGermany } from '../src/sources/location.js';

function fetchReturning(...bodies: unknown[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const body of bodies) {
    fetchMock.mockResolvedValueOnce(body instanceof Response ? body : Response.json(body));
  }
  return fetchMock;
}

describe('htmlToText', () => {
  it('keeps paragraphs and decodes entities', () => {
    expect(htmlToText('<p>Node.js &amp; <b>React</b></p><ul><li>TS&nbsp;5</li></ul>')).toBe(
      'Node.js & React\nTS 5',
    );
  });

  it('returns null for empty HTML', () => {
    expect(htmlToText('<p> </p>')).toBeNull();
  });
});

describe('isGermanyOrEuropeRemote', () => {
  it.each([
    ['Berlin, Germany', true],
    ['München', true],
    ['Remote - EMEA', true],
    ['Remote (Europe)', true],
    ['Remote', false],
    ['New York, New York, United States', false],
  ])('%s: %s', (location, expected) => {
    expect(isGermanyOrEuropeRemote([location])).toBe(expected);
  });
});

/** Invented items with the structure of real responses, checked on 2026-12-09. */
const arbeitnowItem = (overrides: Record<string, unknown> = {}) => ({
  slug: 'junior-frontend-developer-berlin-1',
  company_name: 'Example GmbH',
  title: 'Junior Frontend Developer (m/w/d)',
  description: '<p>We use <strong>TypeScript</strong> and React.</p>',
  remote: false,
  url: 'https://www.arbeitnow.com/jobs/companies/example/junior-frontend-developer-berlin-1',
  tags: ['Software Development'],
  job_types: ['Full time'],
  location: 'Berlin',
  created_at: 1796844649,
  ...overrides,
});

describe('Arbeitnow', () => {
  it('maps an item with its description and tags', () => {
    expect(normalizeArbeitnowItem(arbeitnowItem())).toEqual({
      externalId: 'junior-frontend-developer-berlin-1',
      source: 'arbeitnow',
      title: 'Junior Frontend Developer (m/w/d)',
      company: 'Example GmbH',
      city: 'Berlin',
      url: 'https://www.arbeitnow.com/jobs/companies/example/junior-frontend-developer-berlin-1',
      postedAt: new Date(1796844649 * 1000),
      description: 'We use TypeScript and React.\n\nTags: Software Development',
    });
  });

  it('follows pages until there is no next link', async () => {
    const fetchMock = fetchReturning(
      {
        data: [arbeitnowItem()],
        links: { next: 'https://www.arbeitnow.com/api/job-board-api?page=2' },
      },
      { data: [arbeitnowItem({ slug: 'b' })], links: { next: null } },
    );
    const jobs = await new ArbeitnowSource({ fetch: fetchMock, maxPages: 5 }).list();
    expect(jobs.map((job) => job.externalId)).toEqual(['junior-frontend-developer-berlin-1', 'b']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails when no item is usable', async () => {
    const source = new ArbeitnowSource({ fetch: fetchReturning({ data: [{}], links: {} }) });
    await expect(source.list()).rejects.toThrow(/unexpected response format/);
  });
});

describe('Himalayas', () => {
  const item = {
    title: 'Frontend Engineer (React, TypeScript)',
    companyName: 'Example',
    description: '<p>Remote team</p>',
    categories: ['Frontend-Developer'],
    pubDate: 1793535400,
    guid: 'https://himalayas.app/companies/example/jobs/frontend-engineer',
    applicationLink:
      'https://himalayas.app/companies/example/jobs/frontend-engineer?utm_source=api',
  };

  it('searches remote jobs open to Germany and uses the URL without tracking', async () => {
    const fetchMock = fetchReturning({ totalCount: 1, jobs: [item] });
    const [job] = await new HimalayasSource({ fetch: fetchMock }).search('TypeScript');
    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/[?&]q=TypeScript&country=Germany&page=1$/);
    expect(job).toMatchObject({
      source: 'himalayas',
      url: item.guid,
      city: 'Remote',
      description: 'Remote team\n\nTags: Frontend Developer',
    });
  });

  it('throws on HTTP errors', async () => {
    const source = new HimalayasSource({
      fetch: fetchReturning(new Response(null, { status: 429 })),
    });
    await expect(source.search('x')).rejects.toThrow(/HTTP 429/);
  });
});

describe('Greenhouse', () => {
  const item = (id: number, location: string) => ({
    id,
    title: 'Software Engineer',
    absolute_url: `https://job-boards.greenhouse.io/example/jobs/${id}`,
    company_name: 'Example',
    location: { name: location },
    offices: [],
    first_published: '2026-11-16T12:05:24-05:00',
    content: '&lt;p&gt;TypeScript &amp;amp; Node.js&lt;/p&gt;',
  });

  it('keeps jobs in Germany and decodes the double-encoded HTML', async () => {
    const fetchMock = fetchReturning({
      jobs: [item(1, 'Berlin, Germany'), item(2, 'Austin, Texas')],
    });
    const jobs = await new GreenhouseSource('example', { fetch: fetchMock }).list();
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://boards-api.greenhouse.io/v1/boards/example/jobs?content=true',
    );
    expect(jobs).toEqual([
      {
        externalId: '1',
        source: 'greenhouse',
        title: 'Software Engineer',
        company: 'Example',
        city: 'Berlin, Germany',
        url: 'https://job-boards.greenhouse.io/example/jobs/1',
        postedAt: new Date('2026-11-16T17:05:24Z'),
        description: 'TypeScript & Node.js',
      },
    ]);
  });

  it('does not mistake a board with jobs abroad only for a broken format', async () => {
    const source = new GreenhouseSource('example', {
      fetch: fetchReturning({ jobs: [item(2, 'Austin, Texas')] }),
    });
    expect(await source.list()).toEqual([]);
  });
});

describe('Ashby', () => {
  const item = (overrides: Record<string, unknown> = {}) => ({
    id: 'a1',
    title: 'Product Engineer',
    location: 'Germany',
    secondaryLocations: [],
    workplaceType: 'Remote',
    isListed: true,
    publishedAt: '2026-11-26T16:16:41.328+00:00',
    jobUrl: 'https://jobs.ashbyhq.com/example/a1',
    descriptionPlain: 'Next.js and TypeScript',
    ...overrides,
  });

  it('maps listed jobs in Germany', async () => {
    const fetchMock = fetchReturning({
      jobs: [
        item(),
        item({ id: 'us', location: 'Massachusetts, United States' }),
        item({ id: 'hidden', isListed: false }),
      ],
    });
    const jobs = await new AshbySource('example', { fetch: fetchMock }).list();
    expect(jobs).toEqual([
      {
        externalId: 'a1',
        source: 'ashby',
        title: 'Product Engineer',
        company: 'example',
        city: 'Germany (remote)',
        url: 'https://jobs.ashbyhq.com/example/a1',
        postedAt: new Date('2026-11-26T16:16:41.328Z'),
        description: 'Next.js and TypeScript',
      },
    ]);
  });

  it('keeps a job whose secondary location is in Germany', async () => {
    const fetchMock = fetchReturning({
      jobs: [item({ location: 'London', secondaryLocations: [{ location: 'Munich' }] })],
    });
    expect(await new AshbySource('example', { fetch: fetchMock }).list()).toHaveLength(1);
  });
});

describe('isProbablyGermany', () => {
  it.each([
    ['Siegburg', true],
    ['Gilching, Bayern, Germany', true],
    [null, true],
    ['Paris, Île-de-France, France', false],
    ['Zurich, Zürich, Switzerland', false],
    ['London', false],
    ['Amersfoort, Utrecht, Nederland', false],
  ])('%s: %s', (location, expected) => {
    expect(isProbablyGermany(location)).toBe(expected);
  });
});
