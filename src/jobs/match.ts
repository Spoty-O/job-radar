import type { Job } from '../db/schema.js';

export interface TitleFilter {
  keywords: string[];
  excludeKeywords: string[];
}

export interface JobFilter extends TitleFilter {
  languages: string[];
  /** Technologies of the wanted stack; the job must mention at least one. */
  stackKeywords: string[];
  /** Other stacks: a title naming one of them, and none of ours, is a job for another stack. */
  otherStackKeywords: string[];
}

/**
 * Role and seniority are checked in the title only: descriptions mention "software" or
 * "senior colleagues" in almost any ad. The stack may be named in the title or the description.
 */
export function matchesFilter(
  job: Pick<Job, 'title' | 'language' | 'description'>,
  filter: JobFilter,
): boolean {
  return (
    job.language !== null &&
    filter.languages.includes(job.language) &&
    matchesTitle(job.title, filter) &&
    matchesStack(job, filter)
  );
}

/** The part of the filter that needs no description: used before the description is loaded. */
export function matchesTitle(title: string, filter: TitleFilter): boolean {
  return containsAny(title, filter.keywords) && !containsAny(title, filter.excludeKeywords);
}

function matchesStack(
  job: Pick<Job, 'title' | 'description'>,
  filter: Pick<JobFilter, 'stackKeywords' | 'otherStackKeywords'>,
): boolean {
  if (containsAny(job.title, filter.stackKeywords)) return true;
  // "Java Developer" whose ad lists React as nice to have is not a TypeScript job.
  if (containsAny(job.title, filter.otherStackKeywords)) return false;
  return job.description !== null && containsAny(job.description, filter.stackKeywords);
}

function containsAny(text: string, words: string[]): boolean {
  return words.some((word) => containsWord(text, word));
}

/** Whole words only, so "lead" does not match "leading" and "C" does not match "C++" or "C#". */
function containsWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}+#])`, 'iu').test(text);
}
