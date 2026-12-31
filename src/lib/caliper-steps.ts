import type { Concept } from './types';

/**
 * The caliper: say what a word means in forty words, then close the jaws and
 * say it again in twenty, ten, five, and one. Every version is kept, so the
 * jaws can be opened again to read what was there before.
 */
export const CALIPER_GAME = 'The caliper';
export const CALIPER_STEPS = [40, 20, 10, 5, 1] as const;
export const LAST_STEP = CALIPER_STEPS.length - 1;
const KEEP_LIMIT = 1000;

export interface CaliperWords {
  word: string;
  conceptId?: string;
  /** What was written at each step, widest first. */
  texts: string[];
  /** Which step the jaws are at. */
  at: number;
}

export const stepName = (step: number) => `${CALIPER_STEPS[step]} ${CALIPER_STEPS[step] === 1 ? 'word' : 'words'}`;
export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
export const isWritten = (words: CaliperWords, step: number) => countWords(words.texts[step]) > 0;
export const isOver = (words: CaliperWords, step: number) => countWords(words.texts[step]) > CALIPER_STEPS[step];
const isDone = (words: CaliperWords, step: number) => isWritten(words, step) && !isOver(words, step);

export const newCaliper = (word = '', first = '', conceptId?: string): CaliperWords =>
  ({ word: word.trim(), ...(conceptId && { conceptId }), texts: CALIPER_STEPS.map((_, step) => step ? '' : first.trim()), at: 0 });
type Defined = Pick<Concept, 'description' | 'definitionLengths'>;
export function caliperForConcept(concept: Pick<Concept, 'id' | 'name'> & Defined): CaliperWords {
  const words = newCaliper(concept.name, '', concept.id);
  return { ...words, texts: words.texts.map((_, step) => { const found = definitionAt(concept, step); return found.from === 'own' || step <= definitionStep(concept) ? found.text : ''; }) };
}

/** The narrowest step the definition in use fits. One that is longer than forty words sits at the widest. */
export function definitionStep(concept: Defined): number {
  const count = countWords(concept.description ?? '');
  return Math.max(0, count ? CALIPER_STEPS.findLastIndex((limit) => count <= limit) : 0);
}
/** What the concept says with the jaws at a step: its own wording there, or the definition in use where that fits. */
export function definitionAt(concept: Defined, step: number): { text: string; from: 'own' | 'definition' | 'none' } {
  const own = concept.definitionLengths?.[step]?.trim(), definition = concept.description?.trim() ?? '';
  if (own) return { text: own, from: own === definition ? 'definition' : 'own' };
  return definition && step <= definitionStep(concept) ? { text: definition, from: 'definition' } : { text: '', from: 'none' };
}
const lengths = (concept: Defined, put: Record<number, string>) => CALIPER_STEPS.map((_, step) => (put[step] ?? concept.definitionLengths?.[step] ?? '').trim());
/** Writes one length. The definition in use is only rewritten at the step it sits at. */
export function writeDefinitionAt<T extends Defined>(concept: T, step: number, text: string): T {
  const { from } = definitionAt(concept, step);
  return from === 'definition' && step === definitionStep(concept) || !concept.description?.trim() ? { ...concept, description: text.trim(), ...(concept.definitionLengths && { definitionLengths: lengths(concept, { [step]: '' }) }) } : { ...concept, definitionLengths: lengths(concept, { [step]: text }) };
}
/** Puts the wording at a step in use as the definition. The one it replaces keeps its place, or the next wider one that is free. */
export function putDefinitionInUse<T extends Defined>(concept: T, step: number): T {
  const { text, from } = definitionAt(concept, step), old = concept.description?.trim() ?? '', home = definitionStep(concept);
  if (from !== 'own') return concept;
  let place = home;
  while (place >= 0 && place !== step && concept.definitionLengths?.[place]?.trim()) place -= 1;
  return { ...concept, description: text, definitionLengths: lengths(concept, { [step]: '', ...(old && place >= 0 && { [place]: old }) }) };
}

/** Keeps every finished length from the caliper on the concept, leaving the definition in use as it is. */
export const keepLengths = <T extends Defined>(concept: T, words: CaliperWords): T => {
  const definition = concept.description?.trim();
  return { ...concept, ...(!definition && { description: words.texts[writtenSteps(words).at(-1) ?? 0].trim() }), definitionLengths: words.texts.map((text, step) => isDone(words, step) && text.trim() !== definition ? text.trim() : '') };
};

/** Every word of two wordings in one line: kept in both, cut from the wider, or new in the narrower. */
export type FoldWord = { word: string; state: 'kept' | 'cut' | 'new' };
export function foldWords(wide: string, narrow: string): FoldWord[] {
  const a = wide.trim().split(/\s+/).filter(Boolean), b = narrow.trim().split(/\s+/).filter(Boolean), same = (word: string) => word.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, '') || word;
  const best = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) for (let j = b.length - 1; j >= 0; j -= 1) best[i][j] = same(a[i]) === same(b[j]) ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const line: FoldWord[] = [];
  for (let i = 0, j = 0; i < a.length || j < b.length;) {
    if (i < a.length && j < b.length && same(a[i]) === same(b[j])) { line.push({ word: b[j], state: 'kept' }); i += 1; j += 1; }
    else if (j >= b.length || (i < a.length && best[i + 1][j] >= best[i][j + 1])) { line.push({ word: a[i], state: 'cut' }); i += 1; }
    else { line.push({ word: b[j], state: 'new' }); j += 1; }
  }
  return line;
}
/** How much of each word shows, from 0 to 1, with the jaws `share` of the way from the wide wording to the narrow one. Words leave one after another while the new ones arrive, so the count runs steadily from one to the other. */
export function foldShares(line: readonly FoldWord[], share: number): number[] {
  const all = { cut: line.filter(({ state }) => state === 'cut').length, new: line.filter(({ state }) => state === 'new').length }, turn = { cut: 0, new: 0 };
  return line.map(({ state }) => { if (state === 'kept') return 1; const done = Math.max(0, Math.min(1, share * all[state] - turn[state])); turn[state] += 1; return state === 'cut' ? 1 - done : done; });
}

/** How far the jaws can close: every wider step has to be written, and fit, first. */
export function furthestStep(words: CaliperWords): number {
  const open = CALIPER_STEPS.findIndex((_, step) => !isDone(words, step));
  return open < 0 ? LAST_STEP : open;
}
/**
 * Opening is always allowed. Closing stops at the first step still to be
 * written, which starts from the words before it, so there is something to cut.
 */
export function moveTo(words: CaliperWords, step: number): CaliperWords {
  const at = Math.max(0, Math.min(step <= words.at ? step : Math.max(words.at, furthestStep(words)), step, LAST_STEP));
  return { ...words, at, texts: at > 0 && !isWritten(words, at) ? words.texts.map((text, index) => index === at ? words.texts[at - 1] : text) : words.texts };
}
export const write = (words: CaliperWords, text: string): CaliperWords =>
  ({ ...words, texts: words.texts.map((old, step) => step === words.at ? text : old) });

/** What stops the jaws closing from here, in words. */
export function whyNotCloser(words: CaliperWords): string | null {
  const count = countWords(words.texts[words.at]), over = count - CALIPER_STEPS[words.at];
  if (words.at === LAST_STEP && over <= 0) return null;
  if (!count) return `Write it in ${words.at === LAST_STEP ? 'one word' : `${stepName(words.at)} or fewer`}.`;
  return over > 0 ? `Cut ${over} more ${over === 1 ? 'word' : 'words'} to fit.` : null;
}
/** The steps written so far, narrowest first. */
export const writtenSteps = (words: CaliperWords) => CALIPER_STEPS.map((_, step) => step).filter((step) => isDone(words, step)).reverse();

/** One line for the note board: the shortest version first, then what it was cut from. */
export function caliperLine(words: CaliperWords): string {
  const [first, ...rest] = writtenSteps(words);
  if (first === undefined) return '';
  const said = (step: number) => words.texts[step].trim().replace(/[.\s]+$/, '');
  return [`${words.word.trim()}, in ${stepName(first)}: ${said(first)}.`, ...rest.map((step) => `In ${CALIPER_STEPS[step]}: ${said(step)}.`)].join(' ').slice(0, KEEP_LIMIT);
}

export const packCaliper = (words: CaliperWords) => JSON.stringify(words);
/** Reads a saved caliper, and one from the earlier version of the game, which held a single wording. */
export function readCaliper(value: string | null | undefined): CaliperWords | null {
  if (!value) return null;
  try {
    const saved = JSON.parse(value) as Partial<CaliperWords> & { wording?: unknown; source?: { id?: unknown } };
    if (!saved || typeof saved.word !== 'string') return null;
    if (typeof saved.wording === 'string') return newCaliper(saved.word, saved.wording, typeof saved.source?.id === 'string' ? saved.source.id : undefined);
    if (!Array.isArray(saved.texts) || saved.texts.length !== CALIPER_STEPS.length || !saved.texts.every((text) => typeof text === 'string')) return null;
    const words: CaliperWords = { word: saved.word, ...(typeof saved.conceptId === 'string' && { conceptId: saved.conceptId }), texts: saved.texts, at: 0 };
    return moveTo(words, Number.isInteger(saved.at) ? saved.at! : 0);
  } catch { return null; }
}
