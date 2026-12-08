import { z } from 'zod';

const commaSeparated = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  )
  .pipe(z.array(z.string()).min(1, 'must contain at least one value'));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BOT_TOKEN: z.string().trim().min(1, 'must not be empty'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgresql:// URL' }),
  SEARCH_QUERIES: commaSeparated.prefault('Junior Software Engineer,Junior Developer'),
  KEYWORDS: commaSeparated.prefault(
    'software,developer,entwickler,programmer,backend,frontend,fullstack,full stack,web,devops',
  ),
  EXCLUDE_KEYWORDS: commaSeparated.prefault('senior,lead,principal,staff,head,manager,architect'),
  JOB_LANGUAGES: commaSeparated.pipe(z.array(z.enum(['de', 'en']))).prefault('en'),
  COLLECT_INTERVAL_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
});

export type Config = z.infer<typeof envSchema>;

/**
 * Takes env as an argument so tests do not have to mutate process.env.
 * Errors contain variable names and reasons only, never the values.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment variables:\n${details}`);
  }
  return result.data;
}
