/**
 * Use this for every error that may come from Telegram. grammY keeps the original network error
 * inside its own, and that one can contain the request URL with the bot token.
 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown error';
}
