import type { Job } from '../db/schema.js';

export interface JobFilter {
  keywords: string[];
  excludeKeywords: string[];
  languages: string[];
}

/**
 * Checks the title only: descriptions mention "software" or "senior colleagues" in almost any ad.
 */
export function matchesFilter(job: Pick<Job, 'title' | 'language'>, filter: JobFilter): boolean {
  return (
    job.language !== null &&
    filter.languages.includes(job.language) &&
    filter.keywords.some((keyword) => containsWord(job.title, keyword)) &&
    !filter.excludeKeywords.some((keyword) => containsWord(job.title, keyword))
  );
}

/** Whole words only, so "lead" does not match "leading" and "C" does not match "C++" or "C#". */
function containsWord(text: string, word: string): boolean {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}+#])`, 'iu').test(text);
}
