const TIMEOUT_MS = 15_000;

export interface HttpOptions {
  /** Injected in tests so that they never touch the network. */
  fetch?: typeof fetch;
}

/** GET request that throws on any non-2xx status; the error names the source, not the URL. */
export async function getJson(
  fetchFn: typeof fetch,
  url: string,
  source: string,
): Promise<unknown> {
  const response = await fetchFn(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${source} request failed: HTTP ${response.status}`);
  return response.json();
}

/**
 * Validates list items one by one: a broken ad is skipped, but a non-empty list without a single
 * usable ad means the API has changed.
 */
export function normalizeAll<T>(
  items: unknown[],
  normalize: (item: unknown) => T | null,
  source: string,
): T[] {
  const valid = items.map(normalize).filter((item) => item !== null);
  if (items.length > 0 && valid.length === 0) {
    throw new Error(`${source}: unexpected response format`);
  }
  return valid;
}
