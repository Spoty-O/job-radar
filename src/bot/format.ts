import type { Job } from '../db/schema.js';

const MAX_FIELD_LENGTH = 200;

/** Telegram HTML. Job data comes from outside, so every field is escaped. */
export function formatJob(job: Pick<Job, 'title' | 'company' | 'city' | 'url' | 'postedAt'>) {
  const details = [job.company, job.city, job.postedAt?.toISOString().slice(0, 10)]
    .filter((value) => value != null)
    .map((value) => escapeHtml(truncate(value)));

  const link = `<a href="${escapeHtml(job.url)}">${escapeHtml(truncate(job.title))}</a>`;
  return details.length > 0 ? `${link}\n${details.join(' · ')}` : link;
}

function truncate(value: string): string {
  return value.length > MAX_FIELD_LENGTH ? `${value.slice(0, MAX_FIELD_LENGTH - 1)}…` : value;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
