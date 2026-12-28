const NAMED = new Map([['amp', '&'], ['apos', "'"], ['gt', '>'], ['lt', '<'], ['nbsp', ' '], ['quot', '"']]);

/** Reads each entity once, so "&amp;lt;" is the text "&lt;". The result is plain text, never HTML. */
export function decodeHtmlEntities(value: string) {
  return value.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (match, hex?: string, decimal?: string, name?: string) => {
    if (name) return NAMED.get(name.toLowerCase()) ?? match;
    const code = hex ? Number.parseInt(hex, 16) : Number.parseInt(decimal!, 10);
    if (code === 160) return ' ';
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : match;
  });
}

/** The words of formatted writing, a line for each block. */
export function plainTextFromHtml(value = '') {
  return decodeHtmlEntities(value.replace(/<\/(p|div|h\d|li|blockquote)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')).replace(/\n{3,}/g, '\n\n').trim();
}
