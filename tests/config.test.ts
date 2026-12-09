import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const validEnv = {
  BOT_TOKEN: 'test-token',
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
};

describe('loadConfig', () => {
  it('parses a valid environment and applies defaults', () => {
    expect(loadConfig(validEnv)).toMatchObject({
      ...validEnv,
      NODE_ENV: 'development',
      SOURCES: ['arbeitsagentur', 'arbeitnow', 'himalayas', 'greenhouse', 'ashby'],
      JOB_LANGUAGES: ['en'],
      COLLECT_INTERVAL_MINUTES: 60,
    });
    expect(loadConfig(validEnv).SEARCH_QUERIES).toContain('TypeScript');
    expect(loadConfig(validEnv).STACK_KEYWORDS).toContain('typescript');
  });

  it('splits comma-separated search queries', () => {
    const config = loadConfig({ ...validEnv, SEARCH_QUERIES: ' Node.js , ,TypeScript' });
    expect(config.SEARCH_QUERIES).toEqual(['Node.js', 'TypeScript']);
  });

  it('allows empty company board lists but rejects unknown sources', () => {
    const config = loadConfig({ ...validEnv, GREENHOUSE_BOARDS: '', SOURCES: 'greenhouse, ashby' });
    expect(config.GREENHOUSE_BOARDS).toEqual([]);
    expect(config.SOURCES).toEqual(['greenhouse', 'ashby']);
    expect(() => loadConfig({ ...validEnv, SOURCES: 'linkedin' })).toThrow(/SOURCES/);
  });

  it('reports every invalid variable at once', () => {
    expect(() => loadConfig({})).toThrow(/BOT_TOKEN[\s\S]*DATABASE_URL/);
  });

  it('rejects a blank bot token', () => {
    expect(() => loadConfig({ ...validEnv, BOT_TOKEN: '  ' })).toThrow(/BOT_TOKEN/);
  });

  it('rejects a non-postgres URL without leaking its value', () => {
    const load = () => loadConfig({ ...validEnv, DATABASE_URL: 'https://secret.example' });
    expect(load).toThrow(/DATABASE_URL/);
    expect(load).not.toThrow(/secret/);
  });
});
