import { expect, it } from 'vitest';
import { matchesFilter } from '../src/jobs/match.js';
import { filter, job } from './fixtures/job.js';

it.each([
  [{ title: 'Junior DEVELOPER (m/w/d)' }, true],
  [{ title: 'Full Stack Engineer' }, true],
  [{ title: 'Accountant' }, false],
  [{ title: 'Senior Developer' }, false],
  [{ title: 'Developer at a leading company' }, true],
  [{ language: 'de' }, false],
  [{ language: null }, false],
])('matches %o: %s', (overrides, expected) => {
  expect(matchesFilter(job(overrides), filter)).toBe(expected);
});

it.each([
  ['C', 'C++ Dev', false],
  ['C', 'C# Dev', false],
  ['C++', 'C++ Dev', true],
  ['.NET', 'C#/.NET Dev', true],
])('keyword %s in "%s": %s', (keyword, title, expected) => {
  expect(matchesFilter(job({ title }), { ...filter, keywords: [keyword] })).toBe(expected);
});
