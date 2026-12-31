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
export const caliperForConcept = (concept: Pick<Concept, 'id' | 'name' | 'description'>) => newCaliper(concept.name, concept.description ?? '', concept.id);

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
