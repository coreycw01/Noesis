/* Widths of the words on a poster. They come from tables and not from the page,
   so a name breaks the same way on every machine. */

export type PosterFont = 'display' | 'serif';

/* Advance widths of the printable ASCII characters, space first, in hundredths
   of the type size: Playfair Display 600 italic and Spectral 400. */
const ASCII: Record<PosterFont, readonly number[]> = {
  display: [
    26, 30, 36, 63, 59, 79, 85, 22, 39, 39, 49, 58, 28, 51, 27, 47, 61, 37, 53, 51, 53, 47, 56, 50, 57, 55, 30, 31, 60, 66, 60, 47,
    86, 65, 67, 69, 76, 63, 59, 73, 80, 38, 67, 72, 60, 90, 81, 77, 63, 82, 70, 58, 68, 69, 66, 96, 73, 72, 66, 35, 50, 35, 53, 75,
    33, 55, 54, 46, 57, 46, 34, 47, 56, 32, 30, 54, 30, 84, 60, 52, 58, 54, 46, 41, 35, 59, 53, 69, 56, 49, 46, 35, 36, 35, 65,
  ],
  serif: [
    25, 25, 45, 50, 50, 75, 70, 25, 25, 25, 35, 50, 25, 38, 25, 25, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 25, 25, 50, 50, 50, 48,
    82, 75, 66, 73, 78, 66, 62, 77, 81, 39, 39, 72, 64, 96, 80, 81, 64, 81, 67, 54, 68, 81, 74, 99, 74, 72, 65, 25, 25, 25, 50, 50,
    27, 49, 56, 48, 56, 49, 35, 55, 59, 32, 32, 56, 30, 86, 59, 54, 57, 56, 40, 44, 36, 57, 48, 76, 50, 48, 49, 25, 25, 25, 50,
  ],
};
/* Punctuation people do use in names. */
const COMMON: Record<string, number> = { '·': 0.3, '‘': 0.3, '’': 0.3, '“': 0.46, '”': 0.46, '«': 0.58, '»': 0.58, '–': 0.72, '¿': 0.5, '¡': 0.3, 'ı': 0.32, 'ł': 0.34 };

/* Characters the embedded fonts lack come from whatever the viewer has, so they
   are given the most room any common font takes. A joined emoji counts every
   part, because a font that cannot join them draws them side by side. */
const WIDE: readonly [RegExp, number][] = [
  [/[\p{Mn}\p{Me}\p{Cf}]/u, 0],
  [/\p{Mc}/u, 0.9],
  [/\ufdfd/u, 13],
  [/[\u{12000}-\u{1254f}\ua980-\ua9df]/u, 8],
  [/[\u2e3a\u2e3b\ufb50-\ufdff]/u, 3.2],
  [/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}]/u, 1.45],
  [/[\u{900}-\u{dff}\u{1000}-\u{109f}\u{1780}-\u{17ff}\u{10000}-\u{1ffff}]/u, 1.6],
  [/[\u0416\u0428\u0429\u042e\u042b\u041c\u0424\u03a9]/u, 1.3], // The widest Cyrillic and Greek capitals.
  [/[\u0436\u0448\u0449\u044e\u044b\u043c\u0444\u0442\u043f\u03c9\u03c8]/u, 1.1], // And small letters.
  [/(?=\p{Ll})[\p{Script=Cyrillic}\p{Script=Greek}]/u, 0.8],
  [/[\p{Script=Arabic}\p{Script=Hebrew}]/u, 0.95],
];

const widths = new Map<string, number>();
function characterWidth(character: string, font: PosterFont): number {
  const key = font + character;
  let width = widths.get(key);
  if (width === undefined) {
    const plain = ASCII[font][character.codePointAt(0)! - 32];
    const base = character.normalize('NFD')[0];
    width = plain !== undefined ? plain / 100
      : COMMON[character] ?? (/[A-Za-z]/.test(base) ? characterWidth(base, font) + 0.06
        : WIDE.find(([pattern]) => pattern.test(character))?.[1] ?? 1.15);
    widths.set(key, width);
  }
  return width;
}

/** How wide a line is, in multiples of its type size. Never less than it will be drawn. */
export const textWidth = (text: string, font: PosterFont) => [...text].reduce((sum, character) => sum + characterWidth(character, font), 0);

/** One line of text that XML can hold: no control characters, no half characters. */
export function posterWords(text: string): string {
  return text.replace(/\p{Cs}|[\ufffe\uffff]/gu, '').replace(/\s+/g, ' ').replace(/\p{Cc}/gu, '').trim();
}

/** Words written from right to left. */
export const readsLeft = (text: string) => /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u.test(text);

interface Piece { text: string; gap: string; width: number }
const pieces = (texts: readonly { text: string; gap: string }[], font: PosterFont): Piece[] =>
  texts.map(({ text, gap }) => ({ text, gap, width: textWidth(text, font) }));

/* Chinese and Japanese are written without spaces and may break after any character. */
const UNSPACED = /(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])(?=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/u;

const splitWords = (text: string, by: string, inside: (word: string) => string[]) =>
  text.split(by).flatMap((word, first) => inside(word).map((part, index) => ({ text: part, gap: index || !first ? '' : by })));

const characters = (word: string) => [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(word)].map(({ segment }) => segment);

/* Break into at most `most` lines so that the longest is as short as it can be. */
function balance(parts: readonly Piece[], most: number, font: PosterFont): { lines: string[]; width: number } {
  let best = parts.map((_, end) => ({ width: 0, breaks: [0], end }));
  const until: number[] = [];
  parts.forEach(({ gap, width }, index) => { until[index] = (until[index - 1] ?? 0) + (index ? textWidth(gap, font) : 0) + width; });
  const across = (from: number, to: number) => until[to] - (from ? until[from - 1] + textWidth(parts[from].gap, font) : 0);
  best = best.map(({ end }) => ({ width: across(0, end), breaks: [0], end }));
  for (let line = 1; line < most; line += 1) {
    best = best.map((whole) => {
      let found = whole;
      for (let from = 1; from <= whole.end; from += 1) {
        const width = Math.max(best[from - 1].width, across(from, whole.end));
        if (width < found.width) found = { width, breaks: [...best[from - 1].breaks, from], end: whole.end };
      }
      return found;
    });
  }
  const { width, breaks } = best[best.length - 1];
  return {
    width,
    lines: breaks.map((from, index) => parts.slice(from, breaks[index + 1]).map(({ text, gap }, at) => (at ? gap : '') + text).join('')),
  };
}

/** Under this size a long word is broken rather than set any smaller. */
const LEAST = 34;

/**
 * Sets text in as few lines as it can without becoming small. `sizes` are the
 * largest size for one line, for two, and so on. The text is never cut: when it
 * does not fit, it is set smaller.
 */
export function fitText(text: string, font: PosterFont, { room, sizes, by = ' ' }: {
  room: number; sizes: readonly number[]; by?: string;
}): { lines: string[]; size: number } {
  const set = (parts: Piece[]) => {
    let best: { lines: string[]; size: number } | undefined;
    for (let most = 1; most <= sizes.length; most += 1) {
      const { lines, width } = balance(parts, most, font);
      const size = Math.min(sizes[most - 1], Math.floor(room / Math.max(width, 0.1) * 10) / 10);
      if (!best || size > best.size) best = { lines, size };
      if (best.size >= (sizes[most] ?? 0)) break;
    }
    return best!;
  };
  const whole = set(pieces(splitWords(text, by, (word) => word.split(UNSPACED)), font));
  if (whole.size >= LEAST || by !== ' ') return whole;
  const broken = set(pieces(splitWords(text, by, characters), font));
  return broken.size > whole.size * 1.15 ? broken : whole;
}
