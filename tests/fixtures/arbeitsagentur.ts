/** Invented ad with the structure of a real /pc/v6/jobs item. */
export function searchItem(overrides: Record<string, unknown> = {}) {
  return {
    stellenangebotsart: 'ARBEIT',
    stellenangebotsTitel: 'Junior Software Engineer (m/w/d)',
    stellenlokationen: [
      {
        adresse: { plz: '10115', ort: 'Berlin', region: 'BERLIN', land: 'DEUTSCHLAND' },
        breite: 52.53,
        laenge: 13.38,
      },
    ],
    datumErsteVeroeffentlichung: '2026-12-07',
    externeURL: 'https://jobs.example/1?utm_source=bundesagentur',
    firma: 'Example GmbH',
    referenznummer: '10000-1234567890-S',
    ...overrides,
  };
}
