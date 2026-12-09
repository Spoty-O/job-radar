import { z } from 'zod';
import type { JobFilter } from './jobs/match.js';

const list = z.string().transform((value) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
);
const commaSeparated = list.pipe(z.array(z.string()).min(1, 'must contain at least one value'));

export const SOURCE_NAMES = [
  'arbeitsagentur',
  'arbeitnow',
  'himalayas',
  'greenhouse',
  'ashby',
] as const;

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BOT_TOKEN: z.string().trim().min(1, 'must not be empty'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/, error: 'must be a postgresql:// URL' }),
  SOURCES: commaSeparated.pipe(z.array(z.enum(SOURCE_NAMES))).prefault(SOURCE_NAMES.join(',')),
  // Company boards of startups; the name is the one in the board URL.
  GREENHOUSE_BOARDS: list.prefault(
    'contentful,n26,sumup,commercetools,raisin,celonis,solarisbank,staffbase,trivago,hellofresh',
  ),
  ASHBY_BOARDS: list.prefault('n8n,parloa,pliant,enpal,tacto,knowunity,buena,langdock,deepl'),
  // For sources with search. Company boards and Arbeitnow are read whole and filtered here.
  SEARCH_QUERIES: commaSeparated.prefault(
    'TypeScript,JavaScript,Node.js,React,Angular,Vue.js,Frontend Developer,Fullstack Developer',
  ),
  KEYWORDS: commaSeparated.prefault(
    'software,developer,entwickler,programmer,backend,frontend,front end,fullstack,full stack,full-stack,web,product engineer,founding engineer',
  ),
  EXCLUDE_KEYWORDS: commaSeparated.prefault(
    'senior,sr,sr.,lead,principal,staff,head,manager,architect,director,vp,designer',
  ),
  STACK_KEYWORDS: commaSeparated.prefault(
    'typescript,javascript,node.js,nodejs,node,nestjs,nest.js,next.js,nextjs,react,react native,angular,vue,vue.js,nuxt,svelte,express.js,deno',
  ),
  OTHER_STACK_KEYWORDS: list.prefault(
    'java,kotlin,scala,php,python,ruby,go,golang,rust,c,c++,c#,.net,swift,ios,android,flutter,sap,abap,salesforce,embedded,data,ml,qa',
  ),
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

export function jobFilter(config: Config): JobFilter {
  return {
    keywords: config.KEYWORDS,
    excludeKeywords: config.EXCLUDE_KEYWORDS,
    languages: config.JOB_LANGUAGES,
    stackKeywords: config.STACK_KEYWORDS,
    otherStackKeywords: config.OTHER_STACK_KEYWORDS,
  };
}
