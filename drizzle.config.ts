import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  // Only db:migrate connects to the database; db:generate works without it.
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
