import type { Config } from '../config.js';
import { ArbeitnowSource } from './arbeitnow.js';
import { ArbeitsagenturSource } from './arbeitsagentur/client.js';
import { AshbySource } from './ashby.js';
import { GreenhouseSource } from './greenhouse.js';
import { HimalayasSource } from './himalayas.js';
import type { JobSource } from './job-source.js';

export function createSources(
  config: Pick<Config, 'SOURCES' | 'GREENHOUSE_BOARDS' | 'ASHBY_BOARDS'>,
): JobSource[] {
  const factories: Record<Config['SOURCES'][number], () => JobSource[]> = {
    arbeitsagentur: () => [new ArbeitsagenturSource()],
    arbeitnow: () => [new ArbeitnowSource()],
    himalayas: () => [new HimalayasSource()],
    greenhouse: () => config.GREENHOUSE_BOARDS.map((board) => new GreenhouseSource(board)),
    ashby: () => config.ASHBY_BOARDS.map((board) => new AshbySource(board)),
  };
  return [...new Set(config.SOURCES)].flatMap((name) => factories[name]());
}
