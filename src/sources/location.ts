import type { JobListing } from './job-source.js';

const GERMANY =
  /\b(?:germany|deutschland|berlin|munich|münchen|hamburg|cologne|köln|frankfurt|stuttgart|düsseldorf|leipzig|dresden|nuremberg|nürnberg|hanover|hannover|bonn|karlsruhe|essen|dortmund|bremen|mannheim|potsdam|heidelberg|freiburg|aachen|münster)\b/i;
const REMOTE = /\bremote\b/i;
const EUROPE = /\b(?:europe|european|emea|eu|dach|cet)\b/i;

/**
 * Company boards list offices all over the world. Keeps jobs in Germany and remote jobs open to
 * Europe; "Remote" alone is dropped, because it usually means remote within the US.
 */
export function isGermanyOrEuropeRemote(locations: (string | null | undefined)[]): boolean {
  return locations.some(
    (location) =>
      location != null &&
      (GERMANY.test(location) || (REMOTE.test(location) && EUROPE.test(location))),
  );
}

/** A listing with every place the job is offered in, for filtering before the places are lost. */
export interface LocatedListing {
  listing: JobListing;
  locations: (string | null | undefined)[];
}

export function inGermanyOrEuropeRemote(jobs: LocatedListing[]): JobListing[] {
  return jobs.filter((job) => isGermanyOrEuropeRemote(job.locations)).map((job) => job.listing);
}

// Countries and big cities seen in the locations of pan-European boards.
const ABROAD = new RegExp(
  `\\b(?:${[
    'united kingdom|uk|england|scotland|wales|verenigd koninkrijk|ireland|dublin',
    'london|bristol|cambridge|oxford|manchester|edinburgh|newcastle|york|durham',
    'france|paris|marseille|lyon|lille|bordeaux|toulouse|nantes|nice|biarritz|annecy',
    'switzerland|schweiz|suisse|zurich|zürich|lausanne|geneva|genève|basel|bern|zug|luzern',
    'netherlands|nederland|amsterdam|rotterdam|den haag|utrecht|eindhoven|delft|maastricht',
    'belgium|brussels|austria|österreich|vienna|wien|spain|madrid|barcelona|italy|milan|rome',
    'portugal|lisbon|poland|warsaw|krakow|czechia|prague|denmark|copenhagen|sweden|stockholm',
    'norway|oslo|finland|helsinki|usa|us|united states|canada|australia|sydney|india',
  ].join('|')})\\b`,
  'i',
);

/**
 * For boards that list German towns without the country: anything not recognisably abroad.
 * A blank location is kept, because the ad usually says it in the text.
 */
export function isProbablyGermany(location: string | null): boolean {
  if (location === null || isGermanyOrEuropeRemote([location])) return true;
  return !ABROAD.test(location);
}
