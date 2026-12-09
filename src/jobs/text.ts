/** Collapses whitespace and removes zero-width characters; blank text becomes null. */
export function cleanLine(value: string | null | undefined): string | null {
  return (
    removeZeroWidth(value ?? '')
      .replace(/\s+/g, ' ')
      .trim() || null
  );
}

/** Like cleanLine, but keeps line breaks. */
export function cleanText(value: string | null | undefined): string | null {
  return removeZeroWidth(value ?? '').trim() || null;
}

const BLOCK_END = /<\/(?:p|div|li|h[1-6]|ul|ol|tr)>|<br\s*\/?>/gi;

/** Plain text of an HTML fragment: enough for keyword matching and language detection. */
export function htmlToText(html: string | null | undefined): string | null {
  const text = decodeEntities(
    (html ?? '')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(BLOCK_END, '\n')
      .replace(/<[^>]*>/g, ' '),
  );
  return cleanText(
    text
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n'),
  );
}

/** Tags often name the stack when the text does not, so they take part in keyword matching. */
export function withTags(
  description: string | null,
  tags: readonly string[] | null | undefined,
): string | null {
  const tagLine = tags?.length ? `Tags: ${tags.join(', ')}` : null;
  return [description, tagLine].filter((part) => part !== null).join('\n\n') || null;
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code.startsWith('#')) {
      const point =
        code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
  });
}

function removeZeroWidth(value: string): string {
  return value.replace(/\u200B|\u200C|\u200D|\uFEFF/g, '');
}
