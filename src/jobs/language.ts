export type AdLanguage = 'de' | 'en';

// Frequent words that exist in only one of the two languages.
const STOPWORDS: Record<AdLanguage, ReadonlySet<string>> = {
  de: new Set(
    'und der das mit für wir sie ist eine einen zu von auf bei oder dich deine'.split(' '),
  ),
  en: new Set('and the with for we you is of to our your are or as on this'.split(' ')),
};

/**
 * The API has no language field, so we compare stopword counts. This is the language of the ad:
 * an English ad can still require German.
 */
export function detectLanguage(text: string | null): AdLanguage | null {
  const words = text?.toLowerCase().match(/\p{L}+/gu) ?? [];
  const de = words.filter((word) => STOPWORDS.de.has(word)).length;
  const en = words.filter((word) => STOPWORDS.en.has(word)).length;

  if (de + en < 5) return null; // too little text to decide
  if (de >= en * 2) return 'de';
  if (en >= de * 2) return 'en';
  return null;
}
