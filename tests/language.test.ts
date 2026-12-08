import { expect, it } from 'vitest';
import { detectLanguage } from '../src/jobs/language.js';

it.each([
  ['We are looking for you to join our team and work with the best tools.', 'en'],
  ['Wir suchen dich für unser Team und bieten eine Stelle mit Zukunft bei der Firma.', 'de'],
  ['TypeScript, Node.js, PostgreSQL', null],
  [null, null],
])('detects the language of %j as %j', (text, expected) => {
  expect(detectLanguage(text)).toBe(expected);
});
