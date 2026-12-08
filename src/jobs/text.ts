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

function removeZeroWidth(value: string): string {
  return value.replace(/\u200B|\u200C|\u200D|\uFEFF/g, '');
}
