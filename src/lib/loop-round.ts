import { CONTEXTUAL_AI_POLICIES, type AiContextEnvelope, type ContextualAiAction } from './contextual-ai';
import { answersFor, clip, readBoardReplies, same, sameSource, whose, type BoardReply, type PieceOrigin, type RoundRecord, type Supplied } from './instrument-round';
import { LOOP_SHELF, type LoopBeltRound, type LoopDayRound, type LoopShelfRound } from './loop-shelf';
import { practiceCalendarDate } from './practice-state';
import type { CollectionReference } from './product-records';
import type { PieceRecord } from './record-pieces';
import { KEPT_AGAIN, ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_ROUND_LIMIT, type RoomFinding } from './room-findings';
import { dayFrom, dayWords, isDay } from './sieve-round';
import type { PracticeLog } from './types';

/**
 * The Loop. Say what keeps happening, lay out the days, join up what you think
 * keeps it going, then hold that up against each day.
 *
 * Counting days can show that something isn't needed, or isn't enough. It never
 * shows what caused what, and nothing here says that it does.
 */
export const LOOP_GAME = 'The loop';
export const LOOP_LINE_LIMIT = 900;
export const LOOP_DAY_LIMIT = 10;
export const LOOP_STEP_LIMIT = 6;
/** The other explanation is checked against the days like any step. */
export const RIVAL = 'rival';

export interface LoopDay { id: string; label: string; text: string; from: PieceOrigin; happened: boolean | null; /** Taken from what the log says, not said by the person. */ auto?: boolean }
export interface LoopStep { id: string; text: string; from: PieceOrigin; /** It takes a while to reach the next. */ slow?: boolean }
type Settled = 'pattern' | 'days' | 'ring' | 'check' | 'change' | 'guess' | 'belts';
export type LoopMove = 'pattern' | 'days' | 'ring' | 'check' | 'change' | 'keep' | 'guess' | 'belts' | 'turn' | 'after';
export interface LoopRound {
  use: 'own' | 'shelf';
  source?: { type: PieceRecord['type']; id: string; title: string };
  shelf?: string;
  pattern: string; patternFrom?: PieceOrigin;
  days: LoopDay[]; daysOut?: LoopDay[];
  steps: LoopStep[]; stepsOut?: LoopStep[];
  /** Whether the last step leads back to the first. */
  closes: boolean | null;
  /** What sets it off again from outside, when it doesn't. */
  starter: string;
  /** What was there on each day: step id, then day id. */
  marks: Record<string, Record<string, boolean>>;
  /** What else could explain it. Null once they've said they can't think of one. */
  rival: string | null; rivalFrom?: PieceOrigin;
  /** The step they mean to change. */
  cut: string | null;
  change: string;
  track: string; trackFrom?: PieceOrigin;
  by: string;
  /** What is different in their life since an earlier map of this. */
  since: string; after?: string;
  /** A belt round: the first answer, each belt as they set it, and whether it has been turned. */
  guess: string; belts: (boolean | null)[]; turned: boolean;
  done: Settled[];
  ideas?: { rival?: Supplied; track?: Supplied };
  /** The person's own words that an idea took the place of. */
  swapped?: { rival?: { text: string | null; from?: PieceOrigin }[]; track?: { text: string | null; from?: PieceOrigin }[] };
  started: string;
  edit?: { from: string; text: string };
  saved?: boolean;
}

const newId = () => crypto.randomUUID().slice(0, 8);
export const emptyLoop = (pattern = ''): LoopRound => ({ use: 'own', pattern: clip(pattern), days: [], steps: [], closes: null, starter: '', marks: {}, rival: '', cut: null, change: '', track: '', by: '', since: '', guess: '', belts: [], turned: false, done: pattern.trim() ? ['pattern'] : [], started: new Date().toISOString() });
export const loopShelfRound = (round: Pick<LoopRound, 'shelf'>): LoopShelfRound | undefined => LOOP_SHELF.find((entry) => entry.id === round.shelf);
export const nextLoopShelf = (played: readonly string[]) => LOOP_SHELF.find((entry) => !played.includes(entry.id)) ?? LOOP_SHELF[played.length % LOOP_SHELF.length];
export function shelfLoop(shelf: LoopShelfRound): LoopRound {
  if (shelf.mode === 'belts') return { ...emptyLoop(shelf.name), use: 'shelf', shelf: shelf.id, closes: null, belts: shelf.belts.map(() => null), done: [] };
  return { ...emptyLoop(shelf.pattern), use: 'shelf', shelf: shelf.id, patternFrom: 'example', done: ['pattern', 'days'],
    days: shelf.days.map((day, index) => ({ id: `d${index}`, label: day.label, text: day.text, from: 'example', happened: day.happened })),
    // Dealt out of order, so the arranging is theirs.
    stepsOut: shelf.pieces.map((text, index) => ({ id: `s${index}`, text, from: 'example' as const })).sort((a, b) => (a.text.length * 7) % 5 - (b.text.length * 7) % 5) };
}

/** What a saved item already says that this instrument needs. */
export interface LoopFacts { logs?: PracticeLog[]; experiment?: boolean }
const logText = (log: PracticeLog) => clip([log.observations, log.outcome, log.unexpectedResult, log.context].map((text) => text?.trim()).filter((text) => text && !/^(kept|missed)$/i.test(text)).join(' ') || (log.actionCompleted ? 'Kept it. Nothing else noted.' : 'Missed it. Nothing else noted.'));
/** Dated entries as days, newest last. Days missed count as "it happened" only while the pattern is about missing it. */
export function logDays(logs: readonly PracticeLog[], missing: boolean): LoopDay[] {
  return [...logs].map((log) => ({ log, day: practiceCalendarDate(log.date) })).filter(({ day }) => isDay(day)).sort((a, b) => a.day!.localeCompare(b.day!)).slice(-LOOP_DAY_LIMIT)
    .map(({ log, day }) => ({ id: `l${log.id}`.slice(0, 40), label: day!, text: logText(log), from: 'record', happened: missing ? !log.actionCompleted : null, ...(missing && { auto: true }) }));
}
export function loopFromRecord(record: Pick<PieceRecord, 'type' | 'id' | 'title'>, facts: LoopFacts = {}): LoopRound {
  const source = { type: record.type, id: record.id, title: record.title }, logs = facts.logs ?? [], missed = record.type === 'practice' && logs.some((log) => !log.actionCompleted);
  return { ...emptyLoop(), source, pattern: missed ? clip(`I miss “${record.title}”`) : '', patternFrom: missed ? 'record' : undefined, days: logDays(logs, missed) };
}
export const loopSource = (round: Pick<LoopRound, 'source'>): CollectionReference | undefined => round.source && round.source.type !== 'annotation' ? { type: round.source.type, id: round.source.id } : undefined;
/** A day the way it reads on a card: a real date, or a weekday in a made-up diary. */
export const dayLabel = (day: Pick<LoopDay, 'label'>) => isDay(day.label) ? new Date(`${day.label}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : day.label || 'Some day';

/* ---------- Moves ---------- */
const has = (round: LoopRound, step: Settled) => round.done.includes(step);
export function loopMove(round: LoopRound): LoopMove {
  if (loopShelfRound(round)?.mode === 'belts') return !has(round, 'guess') ? 'guess' : !has(round, 'belts') ? 'belts' : round.turned ? 'after' : 'turn';
  if (!has(round, 'pattern') || !round.pattern.trim()) return 'pattern';
  if (!has(round, 'days')) return 'days';
  if (!has(round, 'ring') || !ringReady(round)) return 'ring';
  if (!has(round, 'check')) return 'check';
  if (!has(round, 'change')) return 'change';
  return 'keep';
}
export const settle = (round: LoopRound, step: Settled): LoopRound => {
  const now = { ...round, done: [...round.done.filter((entry) => entry !== step), step] };
  // Whether a day counts was read from the log for one sentence. Said another way, it has to be asked.
  return step === 'pattern' && round.patternFrom !== 'record' ? { ...now, days: now.days.map(({ auto, ...day }) => auto ? { ...day, happened: null } : day) } : now;
};
const ORDER: Settled[] = ['pattern', 'days', 'ring', 'check', 'change'];
/** Going back to a move undoes the ones after it. What was written stays. */
export const backTo = (round: LoopRound, step: Settled): LoopRound => ({ ...round, done: round.done.filter((entry) => ORDER.indexOf(entry) < ORDER.indexOf(step)) });

export function addDay(round: LoopRound, day: Pick<LoopDay, 'label' | 'text' | 'from' | 'happened'>): LoopRound {
  const text = clip(day.text);
  if (!text || round.days.length >= LOOP_DAY_LIMIT || round.days.some((entry) => entry.label === day.label && same(entry.text) === same(text))) return round;
  const days = [...round.days, { ...day, text, id: newId() }];
  return { ...round, days: days.every((entry) => isDay(entry.label)) ? days.sort((a, b) => a.label.localeCompare(b.label)) : days };
}
export const setDay = (round: LoopRound, id: string, patch: Partial<Pick<LoopDay, 'text' | 'happened' | 'label' | 'from'>>): LoopRound => ({ ...round, days: round.days.map(({ auto, ...day }) => day.id === id ? { ...day, ...patch } : { ...day, ...(auto && { auto }) }) });
export const dropDay = (round: LoopRound, id: string): LoopRound => ({ ...round, days: round.days.filter((day) => day.id !== id), daysOut: [...round.daysOut ?? [], ...round.days.filter((day) => day.id === id)].slice(-6) });
export const putDayBack = (round: LoopRound, id: string): LoopRound => {
  const day = round.daysOut?.find((entry) => entry.id === id);
  return !day || round.days.length >= LOOP_DAY_LIMIT ? round : { ...round, days: [...round.days, day].sort((a, b) => isDay(a.label) && isDay(b.label) ? a.label.localeCompare(b.label) : 0), daysOut: round.daysOut!.filter((entry) => entry.id !== id) };
};
export const daysReady = (round: LoopRound) => round.days.every((day) => day.happened !== null);

export function addStep(round: LoopRound, text: string, from: PieceOrigin): LoopRound {
  const words = clip(text, 160), out = round.stepsOut?.find((step) => same(step.text) === same(words));
  if (!words || round.steps.length >= LOOP_STEP_LIMIT || round.steps.some((step) => same(step.text) === same(words))) return round;
  return { ...round, steps: [...round.steps, out ?? { id: newId(), text: words, from }], stepsOut: round.stepsOut?.filter((step) => step !== out) };
}
export const setStep = (round: LoopRound, id: string, patch: Partial<Pick<LoopStep, 'text' | 'slow' | 'from'>>): LoopRound => {
  if (patch.text !== undefined && (!patch.text.trim() || round.steps.some((step) => step.id !== id && same(step.text) === same(patch.text!)))) return round;
  const was = round.steps.find((step) => step.id === id);
  const marks = was && patch.text !== undefined && same(patch.text) !== same(was.text) ? Object.fromEntries(Object.entries(round.marks).filter(([key]) => key !== id)) : round.marks;
  return { ...round, marks, steps: round.steps.map((step) => step.id === id ? { ...step, ...patch, ...(patch.text !== undefined && { text: clip(patch.text, 160) }) } : step) };
};
export const dropStep = (round: LoopRound, id: string): LoopRound => ({ ...round, cut: round.cut === id ? null : round.cut, steps: round.steps.filter((step) => step.id !== id), stepsOut: [...round.stepsOut ?? [], ...round.steps.filter((step) => step.id === id)].slice(-8) });
export function moveStep(round: LoopRound, id: string, to: number): LoopRound {
  const step = round.steps.find((entry) => entry.id === id), rest = round.steps.filter((entry) => entry.id !== id), at = Math.max(0, Math.min(rest.length, to));
  return step ? { ...round, steps: [...rest.slice(0, at), step, ...rest.slice(at)] } : round;
}
export const ringReady = (round: LoopRound) => round.steps.length >= 2 && round.closes !== null;

/* ---------- What the drawing does ---------- */
/** An odd number of "less" links pushes back; otherwise it feeds itself. */
export const pushesBack = (less: readonly boolean[]) => less.filter(Boolean).length % 2 === 1;
export type LoopKind = 'feeds' | 'settles' | 'swings' | 'chain';
export const loopKind = (less: readonly boolean[], slow: boolean, closes: boolean): LoopKind => !closes ? 'chain' : pushesBack(less) ? slow ? 'swings' : 'settles' : 'feeds';
export const KIND_WORDS: Record<LoopKind, string> = {
  feeds: 'It comes back the same way it left, so each turn adds to the last. As drawn, this feeds itself.',
  settles: 'It comes back flipped, so each turn undoes some of the last. As drawn, this pushes back and settles.',
  swings: 'It comes back flipped, but late. By then you’ve gone too far, so it swings before it settles.',
  chain: 'It doesn’t come back. This is a chain, and something outside starts it again.',
};
/** A sketch of one wheel over time, worked out from the links. It shows a shape, not an amount: -1 to 1. */
export function loopTrace(kind: LoopKind, down = false): number[] {
  const line = [0];
  if (kind === 'chain') for (let turn = 1; turn <= 24; turn += 1) line.push(turn % 8 === 1 ? 1 : line.at(-1)! * .45);
  else if (kind === 'feeds') for (let turn = 1; turn <= 24; turn += 1) { const was = line.at(-1)! || .04; line.push(was + .38 * was * (1 - was)); }
  else { line.push(1); for (let turn = 2; turn <= 24; turn += 1) line.push(line.at(-1)! - .5 * (kind === 'swings' ? line[Math.max(0, turn - 3)] : line.at(-1)!)); }
  return line.map((value) => down ? -value : value);
}
export const storyKind = (shelf: LoopBeltRound): LoopKind => loopKind(shelf.belts.map((belt) => belt.less), shelf.belts.some((belt) => belt.slow), shelf.closes);
export const drawnKind = (round: LoopRound, shelf: LoopBeltRound): LoopKind => loopKind(round.belts.map(Boolean), shelf.belts.some((belt) => belt.slow), round.closes !== false);
export const beltsReady = (round: LoopRound) => round.belts.length > 0 && round.belts.slice(0, -1).every((belt) => belt !== null) && (round.closes === false || round.belts.at(-1) !== null);
/** Belts set against the story. Allowed, but pointed out. */
export const beltsOff = (round: LoopRound, shelf: LoopBeltRound): number[] => shelf.belts.flatMap((belt, index) => index === shelf.belts.length - 1 && (round.closes === false || !shelf.closes) ? round.closes === null || (round.closes !== false) === shelf.closes ? [] : [index] : round.belts[index] !== null && round.belts[index] !== belt.less ? [index] : []);

/* ---------- Against the days ---------- */
export const markDay = (round: LoopRound, step: string, day: string, there: boolean): LoopRound => {
  const { [day]: was, ...rest } = round.marks[step] ?? {};
  return { ...round, marks: { ...round.marks, [step]: was === there ? rest : { ...rest, [day]: there } } };
};
export interface Tally { /** Days it happened with this there, out of the ones they could tell. */ bad: number; ofBad: number; good: number; ofGood: number; /** It never happened on any day laid out. */ never?: boolean }
export function tally(round: LoopRound, step: string): Tally {
  const marks = round.marks[step] ?? {}, count = (happened: boolean, there?: boolean) => round.days.filter((day) => day.happened === happened && marks[day.id] !== undefined && (there === undefined || marks[day.id] === there)).length;
  return { bad: count(true, true), ofBad: count(true), good: count(false, true), ofGood: count(false), never: !round.days.some((day) => day.happened) };
}
export type Finding = 'nothing' | 'missing' | 'also' | 'alone' | 'fits';
export function reading(count: Tally): Finding {
  if (!count.ofBad) return 'nothing';
  if (count.bad < count.ofBad) return 'missing';
  if (count.good > 0) return 'also';
  return count.ofGood ? 'fits' : 'alone';
}
const times = (count: number) => count === 1 ? '1 day' : `${count} days`;
export function readingWords(count: Tally): string {
  const kind = reading(count);
  if (count.never) return 'You have no days it happened, so there’s nothing to check yet.';
  if (kind === 'nothing') return 'You couldn’t tell on any day it happened.';
  const seen = `There on ${count.bad} of the ${times(count.ofBad)} it happened${count.ofGood ? `, and ${count.good} of the ${times(count.ofGood)} it didn’t` : ''}.`;
  if (kind === 'missing') return `${seen} ${count.bad ? 'It can happen without this.' : 'It happened without this every time.'}`;
  if (kind === 'also') return `${seen} So this isn’t enough by itself.`;
  if (kind === 'alone') return `${seen} You have no other days to compare, so this could be there all the time.`;
  return `${seen} That fits. ${count.ofBad + count.ofGood < 10 ? 'With this few days it could be chance, so it’s worth testing.' : 'It still doesn’t show what causes what.'}`;
}
export const checked = (round: LoopRound) => [...round.steps.map((step) => step.id), ...(round.rival?.trim() ? [RIVAL] : [])];

/* ---------- Ideas ---------- */
export function takeIdea(round: LoopRound, field: 'rival' | 'track', text: string): LoopRound {
  const own = round[field]?.trim() && round[`${field}From`] !== 'noesis';
  const marks = field === 'rival' ? Object.fromEntries(Object.entries(round.marks).filter(([key]) => key !== RIVAL)) : round.marks;
  return { ...round, marks, [field]: clip(text), [`${field}From`]: 'noesis', ideas: { ...round.ideas, [field]: { text: clip(text), from: 'noesis' } },
    ...(own && { swapped: { ...round.swapped, [field]: [...round.swapped?.[field] ?? [], { text: round[field], from: round[`${field}From`] }] } }) };
}
export function putWordsBack(round: LoopRound, field: 'rival' | 'track'): LoopRound {
  const last = round.swapped?.[field]?.at(-1);
  return last ? { ...round, [field]: last.text ?? '', [`${field}From`]: last.from, swapped: { ...round.swapped, [field]: round.swapped![field]!.slice(0, -1) }, ...(field === 'rival' && { marks: Object.fromEntries(Object.entries(round.marks).filter(([key]) => key !== RIVAL)) }) } : round;
}
export const writeIn = (round: LoopRound, field: 'rival' | 'track', text: string): LoopRound => {
  // Another explanation is another thing to look for, so its days are asked again.
  const marks = field === 'rival' && same(text) !== same(round.rival ?? '') && !same(text).startsWith(same(round.rival ?? '') || '\n') && !same(round.rival ?? '').startsWith(same(text) || '\n') ? Object.fromEntries(Object.entries(round.marks).filter(([key]) => key !== RIVAL)) : round.marks;
  return { ...round, marks, [field]: text, [`${field}From`]: whose(round.ideas?.[field], text) };
};

/* ---------- What is kept ---------- */
const bare = (text: string) => text.trim().replace(/[.\s]+$/, '');
const credit = (from: PieceOrigin | undefined) => from === 'noesis' ? ' (Noesis’s idea)' : '';
const lower = (text: string) => /^(I\b|I’|[A-Z]{2})/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1);
export const chainWords = (round: LoopRound, cut = 160) => round.steps.map((step) => clip(bare(step.text), cut)).join(' → ') + (round.closes ? ' → and round again' : '');
export function loopLine(round: LoopRound): string {
  return [1, .7, .5, .35, .22].map((scale) => lineAt(round, scale)).find((line) => line.length <= LOOP_LINE_LIMIT) ?? clip(lineAt(round, .22), LOOP_LINE_LIMIT);
}
function lineAt(round: LoopRound, scale: number): string {
  const cut = (text: string, limit: number) => clip(bare(text), Math.floor(limit * scale)), shelf = loopShelfRound(round);
  if (shelf?.mode === 'belts') return `A made-up round, ${lower(shelf.name)}. I said: ${lower(round.guess)}. As I drew it, ${{ feeds: 'it feeds itself', settles: 'it pushes back and settles', swings: 'it pushes back late, so it swings', chain: 'it’s a chain, not a circle' }[drawnKind(round, shelf)]}.`;
  const seen = (id: string) => { const count = tally(round, id); return count.ofBad ? ` (there ${count.bad} of ${count.ofBad} times it happened${count.ofGood ? `, ${count.good} of ${count.ofGood} it didn’t` : ''})` : ''; };
  const cutStep = round.steps.find((step) => step.id === round.cut), rival = round.rival?.trim();
  return [shelf && `A made-up round, ${lower(shelf.name)}.`, `Why this keeps happening: ${cut(round.pattern, 200)}.`, `My guess: ${round.steps.map((step) => cut(step.text, 110)).join(' → ')}${round.closes ? ' → and round again' : ''}.`,
    !round.closes && round.starter.trim() && `What starts it: ${cut(round.starter, 120)}.`,
    rival && `Or it could be: ${cut(rival, 200)}${credit(round.rivalFrom)}${seen(RIVAL)}.`,
    round.change.trim() && `I’ll change${cutStep ? ` “${cut(cutStep.text, 80)}”` : ' one thing'}: ${cut(round.change, 200)}.`,
    round.track.trim() && `Next time I’ll look for: ${cut(round.track, 200)}${credit(round.trackFrom)}.`, round.use === 'own' && isDay(round.by) && `I’ll look again on ${dayWords(round.by)}.`].filter(Boolean).join(' ');
}
export const loopContext = (round: LoopRound) => clip(round.use === 'shelf' ? `Why does this keep happening? ${bare(round.pattern)}. A made-up round.` : `Why does this keep happening? ${bare(round.pattern)}.`, ROOM_FINDING_PROMPT_LIMIT);
/** A map with a day on it waits to be looked at again. */
export const loopFindingKind = (round: LoopRound) => round.use === 'own' && isDay(round.by) ? 'question' as const : 'answer' as const;
export const dayPassed = (round: Pick<LoopRound, 'use' | 'by'>, today = dayFrom(0)) => round.use === 'own' && Boolean(round.by) && round.by <= today;

const packAt = ({ use, shelf, pattern, patternFrom, days, steps, closes, starter, marks, rival, rivalFrom, cut, change, track, trackFrom, by, since, after, guess, belts, turned, done, started }: LoopRound, scale: number) => {
  const dayId = new Map(days.map((day, index) => [day.id, `d${index}`])), stepId = new Map<string, string>([...steps.map((step, index): [string, string] => [step.id, `s${index}`]), [RIVAL, RIVAL]]);
  return JSON.stringify({ use, shelf, pattern: clip(pattern), patternFrom, closes, starter: clip(starter, 200 * scale), rival: rival && clip(rival, 280 * scale), rivalFrom, cut: cut && stepId.get(cut), change: clip(change, 280 * scale), track: clip(track, 280 * scale), trackFrom, by, since: clip(since, 280 * scale), after, guess, belts, turned, done, started,
    days: days.map((day) => ({ id: dayId.get(day.id), label: day.label, text: clip(day.text, 280 * scale), from: day.from, happened: day.happened })),
    steps: steps.map((step) => ({ ...step, id: stepId.get(step.id), text: clip(step.text, Math.max(60, 160 * scale)) })),
    marks: Object.fromEntries(Object.entries(marks).flatMap(([step, seen]) => stepId.has(step) ? [[stepId.get(step), Object.fromEntries(Object.entries(seen).flatMap(([day, there]) => dayId.has(day) ? [[dayId.get(day), there]] : []))]] : [])) });
};
/** Kept whole when it fits, and shortened evenly when it doesn't. */
export const packLoop = (round: LoopRound): string => [1, .8, .6, .4, .25].map((scale) => packAt(round, scale)).find((packed) => packed.length <= ROOM_FINDING_ROUND_LIMIT) ?? packAt(round, .12);
const words = (value: unknown): value is string => typeof value === 'string';
export function readLoop(value: string | null | undefined): LoopRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as LoopRound;
    return round && ['own', 'shelf'].includes(round.use) && [round.pattern, round.starter, round.change, round.track, round.by, round.since, round.guess, round.started].every(words) && (round.rival === null || words(round.rival))
      && [round.days, round.steps, round.belts, round.done].every(Array.isArray) && round.days.every((day) => day && words(day.id) && words(day.label) && words(day.text)) && round.steps.every((step) => step && words(step.id) && words(step.text))
      && round.marks && typeof round.marks === 'object' && (round.use !== 'shelf' || Boolean(loopShelfRound(round))) ? round : null;
  } catch { return null; }
}

/* ---------- Looking again ---------- */
export type Turned = 'back' | 'less' | 'gone' | 'untried';
export const TURNED: Record<Turned, string> = { back: 'It came back', less: 'It came back less', gone: 'It hasn’t come back', untried: 'I didn’t try it' };
const SET_ASIDE = 'Set aside unanswered.';
const verdict = (finding: RoomFinding): { turned?: Turned; by?: string } => { try { const value = JSON.parse(finding.round || '') as { turned?: Turned; by?: string }; return value && typeof value === 'object' ? { ...(value.turned && value.turned in TURNED && { turned: value.turned }), ...(isDay(value.by) && { by: value.by }) } : {}; } catch { return {}; } };
const newest = (findings: readonly RoomFinding[]) => [...findings].sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''));
export const loopAnswers = (findings: readonly RoomFinding[], kept: RoomFinding) => newest(answersFor(findings, kept, LOOP_GAME));
export const isLoopMap = (finding: RoomFinding) => finding.game === LOOP_GAME && !finding.answers && readLoop(finding.round)?.use === 'own';
export const turnedOf = (findings: readonly RoomFinding[], kept: RoomFinding): Turned | undefined => loopAnswers(findings, kept).map((entry) => verdict(entry).turned).find(Boolean);
/** What they wrote about how it went, without the line the app put before it. */
export const turnedNote = (findings: readonly RoomFinding[], kept: RoomFinding): string => { const answer = loopAnswers(findings, kept).find((entry) => verdict(entry).turned), turned = answer && verdict(answer).turned; return answer && turned ? answer.text.slice(TURNED[turned].length + 1).trim() : ''; };
const replacedBy = (findings: readonly RoomFinding[], kept: RoomFinding) => loopAnswers(findings, kept).some((entry) => entry.text.startsWith(KEPT_AGAIN));
export const setAside = (findings: readonly RoomFinding[], kept: RoomFinding): boolean => loopAnswers(findings, kept).find((entry) => entry.text === SET_ASIDE || verdict(entry).by || verdict(entry).turned)?.text === SET_ASIDE;
export const loopDue = (findings: readonly RoomFinding[], kept: RoomFinding) => loopAnswers(findings, kept).map((entry) => verdict(entry).by).find(Boolean) ?? readLoop(kept.round)?.by ?? '';
export const waitingLoops = (findings: readonly RoomFinding[]) => findings.filter((finding) => isLoopMap(finding) && finding.kind === 'question' && !turnedOf(findings, finding) && !replacedBy(findings, finding) && !setAside(findings, finding)).sort((a, b) => loopDue(findings, a).localeCompare(loopDue(findings, b)));
/** Every map of the same thing, oldest first: the same saved item, or the same words. */
export const earlierLoops = (findings: readonly RoomFinding[], round: Pick<LoopRound, 'source' | 'pattern' | 'started'>): RoomFinding[] => {
  const source = loopSource(round);
  return newest(findings.filter((finding) => isLoopMap(finding) && !replacedBy(findings, finding) && readLoop(finding.round)!.started !== round.started && (source ? sameSource(finding, source) : same(readLoop(finding.round)!.pattern) === same(round.pattern) && Boolean(round.pattern.trim())))).reverse();
};
const base = (kept: Pick<RoomFinding, 'id' | 'source'>) => ({ kind: 'answer' as const, prompt: 'About a loop I drew.', game: LOOP_GAME, source: kept.source, answers: kept.id });
export const turnedDraft = (kept: RoomFinding, turned: Turned, note: string) => ({ ...base(kept), text: `${TURNED[turned]}.${note.trim() ? ` ${clip(note, 400)}` : ''}`, prompt: clip(`About this loop: ${bare(readLoop(kept.round)!.pattern)}.`, ROOM_FINDING_PROMPT_LIMIT), round: JSON.stringify({ turned }) });
export const laterDraft = (kept: RoomFinding, by: string) => ({ ...base(kept), text: `Not yet. I’ll look on ${dayWords(by)}.`, round: JSON.stringify({ by }) });
export const asideDraft = (kept: RoomFinding) => ({ ...base(kept), text: SET_ASIDE });
/** The same pattern, mapped again: the old steps to start from, and new days. */
export function drawAgain(kept: RoomFinding): LoopRound | null {
  const was = readLoop(kept.round);
  return was && { ...emptyLoop(was.pattern), patternFrom: was.patternFrom, steps: was.steps, closes: was.closes, starter: was.starter, rival: was.rival, rivalFrom: was.rivalFrom, after: kept.id };
}

/* ---------- Ask Noesis on the board ---------- */
export type LoopAsk = 'cause' | 'delay' | 'track' | 'ask';
export const LOOP_ASKS: Record<LoopAsk, { label: string; action: ContextualAiAction }> = {
  cause: { label: 'Suggest another cause', action: 'loop_another_cause' },
  delay: { label: 'Show where a delay might matter', action: 'loop_where_delay' },
  track: { label: 'What should I track next time?', action: 'loop_what_to_track' },
  ask: { label: 'Ask my own question', action: 'loop_own_question' },
};
export function loopAskWaits(ask: LoopAsk, round: LoopRound, stuck: boolean): string | null {
  if (!round.pattern.trim()) return 'Say what keeps happening first.';
  if (ask === 'ask') return null;
  const shelf = loopShelfRound(round);
  if (shelf?.mode === 'belts') return ask !== 'delay' ? 'Everything you need is in this round.' : round.turned || stuck ? null : 'Turn it yourself first.';
  return stuck || has(round, 'ring') ? null : 'Join up your own loop first.';
}
export function loopMemory(round: LoopRound): string[] {
  const shelf = loopShelfRound(round);
  if (shelf?.mode === 'belts') return [`A made-up practice round: ${shelf.setup}`, `The user's first answer to "${shelf.ask}": ${round.guess || 'none yet'}`, round.turned ? `They have turned it: ${KIND_WORDS[drawnKind(round, shelf)]}` : 'The user has not turned it yet.'];
  const seen = (id: string) => { const count = tally(round, id); return count.ofBad || count.ofGood ? ` [there on ${count.bad} of ${count.ofBad} days it happened, ${count.good} of ${count.ofGood} days it did not]` : ' [not checked against the days]'; };
  return [...(shelf ? ['This is a made-up practice round.'] : []), `What keeps happening: ${round.pattern}`,
    ...round.days.map((day) => `${dayLabel(day)} (${day.happened === null ? 'not said' : day.happened ? 'it happened' : 'it did not happen'}): ${day.text}`),
    round.steps.length ? `The user's own guess at what keeps it going: ${round.steps.map((step) => `${step.text}${seen(step.id)}${step.slow ? ' [takes a while]' : ''}`).join(' → ')}` : 'The user has not made their own guess yet.',
    ...(round.closes === null ? [] : [round.closes ? 'They think it leads back to the start.' : `They think it does not lead back. What starts it: ${round.starter || 'not said'}`]),
    ...(round.rival?.trim() ? [`What else the user thinks could explain it: ${round.rival}${seen(RIVAL)}`] : []), ...(round.change.trim() ? [`The change they mean to try: ${round.change}`] : []), ...(round.track.trim() ? [`What they mean to look for: ${round.track}`] : [])];
}
export function loopEnvelope(ask: LoopAsk, round: LoopRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = LOOP_ASKS[ask];
  return { ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'loop-round', itemMemory: loopMemory(round), linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined, reasoningDepth: depth };
}
export const readLoopReplies = (ask: LoopAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(ask === 'track' ? 2 : 1, content, records);
export type { LoopBeltRound, LoopDayRound };
