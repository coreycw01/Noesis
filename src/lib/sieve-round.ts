import { CONTEXTUAL_AI_POLICIES, type AiContextEnvelope, type ContextualAiAction } from './contextual-ai';
import { answersFor, clip, readBoardReplies, same, sameSource, whose, type BoardReply, type PieceOrigin, type RoundRecord, type Supplied } from './instrument-round';
import type { CollectionReference } from './product-records';
import type { PieceRecord, PieceRole } from './record-pieces';
import { KEPT_AGAIN, ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_ROUND_LIMIT, type RoomFinding } from './room-findings';
import { SIEVE_SHELF, type SieveShelfRound } from './sieve-shelf';
import type { VaultEntry } from './types';

/**
 * The Sieve. Say how sure you are, shake out what you would see either way, set
 * the number again, and seal it until the day.
 *
 * The number is always the person's own. Nothing here works one out for them,
 * except by counting in a made-up round. A sealed number cannot be changed,
 * only followed by another, because people remember their old numbers as better
 * than they were.
 */
export const SIEVE_GAME = 'The sieve';
export const SIEVE_LINE_LIMIT = 900;
export const CLUE_LIMIT = 8;

/** Which way a clue leans. One you would see either way falls through. */
export type ClueWay = 'either' | 'up' | 'down';
export interface Clue { id: string; text: string; from: PieceOrigin; role?: PieceRole; way: ClueWay | null }
export type SieveUse = 'forecast' | 'position' | 'shelf';
export type SieveStep = 'claim' | 'sure' | 'sift' | 'move' | 'keep' | 'range' | 'pour' | 'after';
type Settled = 'claim' | 'sure' | 'sift' | 'move';

export interface SieveRound {
  use: SieveUse;
  source?: { type: PieceRecord['type']; id: string; title: string };
  shelf?: string;
  claim: string; claimFrom?: PieceOrigin;
  /** What will count as it having happened. */
  counts: string;
  /** The day to look, as YYYY-MM-DD. */
  by: string;
  /** The number given before anything else was looked at. */
  first: number | null;
  now: number | null;
  /** The top of a range, in rounds that ask for one. */
  high: number | null;
  clues: Clue[];
  /** Clues taken out, kept so they can go back. */
  out?: Clue[];
  /** How often something like this went that way before: the person's own count. */
  like: string; likeFrom?: PieceOrigin; hits: string; tries: string;
  /** What they say moved them, in their own words. */
  why: string;
  /** What they mean to look out for. */
  watch: string; watchFrom?: PieceOrigin;
  /** Numbers sealed before this one, oldest first. */
  trail: { value: number; on: string }[];
  /** The sealed forecast this one takes over from. */
  after?: string;
  /** How many times a made-up round has been poured. */
  poured: number;
  done: Settled[];
  ideas?: { like?: Supplied; watch?: Supplied };
  /** The person's own words that an idea took the place of, so they can go back. */
  swapped?: { like?: Pick<SieveRound, 'like' | 'likeFrom' | 'hits' | 'tries'>[]; watch?: Pick<SieveRound, 'watch' | 'watchFrom'>[] };
  /** The very first number in a run of forecasts, and what was counted in the earlier ones. */
  gut?: number;
  before?: { text: string; way: ClueWay | null }[];
  /** What the Experiment already said when this was sealed, so an old result is never taken for the answer. */
  known?: string;
  started: string;
  edit?: { from: string; text: string };
  /** The Position has been given the new number. */
  wrote?: boolean;
  saved?: boolean;
}

const BEFORE_LIMIT = 120;
export const emptySieve = (claim = ''): SieveRound => ({ use: 'forecast', claim: clip(claim), counts: '', by: '', first: null, now: null, high: null, clues: [], like: '', hits: '', tries: '', why: '', watch: '', trail: [], poured: 0, done: [], started: new Date().toISOString() });
export const shelfSieve = (shelf: SieveShelfRound): SieveRound => ({ ...emptySieve(shelf.ask), use: 'shelf', shelf: shelf.id });
export const sieveShelfRound = (round: Pick<SieveRound, 'shelf'>) => SIEVE_SHELF.find((entry) => entry.id === round.shelf);
export const nextSieveShelf = (played: readonly string[]) => SIEVE_SHELF.find((entry) => !played.includes(entry.id)) ?? SIEVE_SHELF[played.length % SIEVE_SHELF.length];

/** What a saved item already says that this instrument needs. */
export interface SieveFacts { claim?: string; confidence?: number; counts?: string; by?: string; result?: string; /** Why the Position says its present number. */ reason?: string; grounds?: string[] }

/* ---------- Days ---------- */
const two = (value: number) => String(value).padStart(2, '0');
/** A day in the person's own calendar, not in Greenwich. */
export const dayKey = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export const dayFrom = (days: number, now = new Date()) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12));
export const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(new Date(`${value}T12:00:00`).getTime()) && dayKey(new Date(`${value}T12:00:00`)) === value;
export const dayWords = (value: string) => isDay(value) ? new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : 'an unknown day';

export function sieveFromRecord(record: Pick<PieceRecord, 'type' | 'id' | 'title'>, facts: SieveFacts = {}, today = dayFrom(0)): SieveRound {
  const source = { type: record.type, id: record.id, title: record.title };
  if (record.type === 'position') return { ...emptySieve(facts.claim || record.title), use: 'position', source, claimFrom: 'record', first: facts.confidence ?? null, now: null, done: facts.confidence === undefined ? ['claim'] : ['claim', 'sure'] };
  // A result that is already in can't be forecast, so the next run starts blank.
  if (facts.result) return { ...emptySieve(), source, known: facts.result };
  return { ...emptySieve(facts.claim), source, claimFrom: facts.claim ? 'record' : undefined, counts: clip(facts.counts ?? ''), by: isDay(facts.by) && facts.by >= today ? facts.by : '' };
}
export const sieveSource = (round: Pick<SieveRound, 'source'>): CollectionReference | undefined => round.source && round.source.type !== 'annotation' ? { type: round.source.type, id: round.source.id } : undefined;

/* ---------- Moves ---------- */
const has = (round: SieveRound, step: Settled) => round.done.includes(step);
export const claimReady = (round: SieveRound, today = dayFrom(0)) => Boolean(round.claim.trim() && round.counts.trim() && isDay(round.by) && round.by >= today);
/** A forecast can only be sealed while its day is still to come, or is today. */
export const dayPassed = (round: Pick<SieveRound, 'use' | 'by'>, today = dayFrom(0)) => round.use === 'forecast' && round.by < today;
export function sieveStep(round: SieveRound): SieveStep {
  if (round.use === 'shelf') return !has(round, 'sure') ? 'range' : round.poured < (sieveShelfRound(round)?.pours.length ?? 0) ? 'pour' : 'after';
  if (!has(round, 'claim') || !round.claim.trim() || (round.use === 'forecast' && (!round.counts.trim() || !isDay(round.by)))) return 'claim';
  if (!has(round, 'sure') || round.first === null) return 'sure';
  if (!has(round, 'sift')) return 'sift';
  if (!has(round, 'move') || round.now === null) return 'move';
  return 'keep';
}
export const settle = (round: SieveRound, step: Settled): SieveRound => ({ ...round, done: [...round.done.filter((entry) => entry !== step), step] });
const ORDER: Settled[] = ['claim', 'sure', 'sift', 'move'];
/** Going back to a move undoes the ones after it. What was written stays. */
export const backTo = (round: SieveRound, step: Settled): SieveRound => ({ ...round, done: round.done.filter((entry) => ORDER.indexOf(entry) < ORDER.indexOf(step)), ...(step === 'claim' || step === 'sure' ? { first: null, now: round.now ?? round.first } : {}) });
/** Even a sure thing leaves a little room, unless it is a Position, which already allows 0 and 100. */
export const clampSure = (value: number, use: SieveUse) => Math.max(use === 'position' ? 0 : 1, Math.min(use === 'position' ? 100 : 99, Math.round(value)));
/** The number as it stands. The first one is written down here, before anything else is looked at. */
export const giveFirst = (round: SieveRound): SieveRound => round.now === null ? round : settle({ ...round, first: round.now }, 'sure');

export function addClue(round: SieveRound, clue: Omit<Clue, 'way'>): SieveRound {
  const text = clip(clue.text);
  if (!text || round.clues.length >= CLUE_LIMIT || round.clues.some((entry) => same(entry.text) === same(text))) return round;
  return { ...round, clues: [...round.clues, { ...clue, text, way: null }], out: round.out?.filter((entry) => same(entry.text) !== same(text)) };
}
export const sortClue = (round: SieveRound, id: string, way: ClueWay | null): SieveRound => ({ ...round, clues: round.clues.map((clue) => clue.id === id ? { ...clue, way } : clue) });
export const rewordClue = (round: SieveRound, id: string, text: string): SieveRound => {
  const now = clip(text);
  return !now || round.clues.some((clue) => clue.id !== id && same(clue.text) === same(now)) ? round : { ...round, clues: round.clues.map((clue) => clue.id === id ? { ...clue, text: now, from: clue.from === 'you' ? 'you' : whose({ text: clue.text, from: clue.from }, now) } : clue) };
};
export const dropClue = (round: SieveRound, id: string): SieveRound => ({ ...round, clues: round.clues.filter((clue) => clue.id !== id), out: [...round.out ?? [], ...round.clues.filter((clue) => clue.id === id)].slice(-4) });
export const putClueBack = (round: SieveRound, id: string): SieveRound => {
  const clue = round.out?.find((entry) => entry.id === id);
  return !clue || round.clues.length >= CLUE_LIMIT ? round : { ...round, clues: [...round.clues, clue], out: round.out!.filter((entry) => entry.id !== id) };
};
export const stayed = (round: SieveRound) => round.clues.filter((clue) => clue.way === 'up' || clue.way === 'down');
export const unsorted = (round: SieveRound) => round.clues.filter((clue) => !clue.way);

/** The person's own count of what happened before, when it makes sense. */
export function pastCount(round: Pick<SieveRound, 'hits' | 'tries'>): { hits: number; tries: number; percent: number } | null {
  if (!/^\d{1,4}$/.test(round.hits.trim()) || !/^\d{1,4}$/.test(round.tries.trim())) return null;
  const hits = Number(round.hits), tries = Number(round.tries);
  return tries > 0 && hits <= tries ? { hits, tries, percent: Math.round(hits / tries * 100) } : null;
}
export const pastWrong = (round: Pick<SieveRound, 'hits' | 'tries'>) => Boolean(round.hits.trim() && round.tries.trim()) && !pastCount(round);

const moved = (round: SieveRound) => round.now !== null && round.first !== null && round.now !== round.first;
/** A number that moved needs something that moved it. Any one of these will do. */
export const needsWhy = (round: SieveRound) => moved(round) && !stayed(round).length && !pastCount(round) && !round.why.trim();
/** Said when the number and what is left in the sieve point different ways. It never stops anyone. */
export function sieveNudge(round: SieveRound): string {
  if (round.now === null || round.first === null) return '';
  const left = stayed(round), up = left.some((clue) => clue.way === 'up'), down = left.some((clue) => clue.way === 'down');
  if (moved(round) && left.length && up !== down && (round.now > round.first) !== up) return `What stayed points ${up ? 'up' : 'down'}, but your number went ${up ? 'down' : 'up'}. What else do you know?`;
  if (moved(round) && !left.length && round.clues.length > 0 && !pastCount(round)) return 'Everything fell through, so none of it should move you. What did?';
  if (!moved(round) && left.length > 0 && up !== down) return `What stayed points ${up ? 'up' : 'down'}. It may be too small to matter, or already in your number.`;
  return '';
}

/** Clues already counted, so the same one is not poured in twice. */
export function countedBefore(findings: readonly RoomFinding[], source: CollectionReference | undefined, started: string): string[] {
  return !source ? [] : findings.flatMap((finding) => finding.game === SIEVE_GAME && sameSource(finding, source) && (finding.dateCreated || '') < started ? stayed(readSieve(finding.round) ?? emptySieve()).map((clue) => clue.text) : []);
}
/** Compared at the length an earlier clue is kept at, so a long one is still recognised. */
export const wasCounted = (text: string, counted: readonly string[]) => counted.some((entry) => same(clip(entry, BEFORE_LIMIT)) === same(clip(text, BEFORE_LIMIT)));

/* ---------- Made-up rounds ---------- */
export interface SieveBalls { all: number; reds: number; stays?: readonly [number, number] }
/** The last pour of a made-up round, or what is about to be poured. */
export function shelfBalls(round: SieveRound): SieveBalls {
  const shelf = sieveShelfRound(round);
  if (!shelf) return { all: 0, reds: 0 };
  const last = shelf.pours[round.poured - 1], reds = last?.from?.[0] ?? shelf.reds;
  return { all: shelf.all, reds, ...(last && { stays: shelf.mode === 'weeks' ? [inRange(round, shelf).length, 0] as const : last.stays }) };
}
export const inRange = (round: Pick<SieveRound, 'now' | 'high'>, shelf: SieveShelfRound) => (shelf.marks ?? []).filter((mark) => round.now !== null && round.high !== null && mark >= round.now && mark <= round.high);
/** Whole numbers, unless one more place makes it exact: 4 of 44 is 9%, 45 of 1,000 is 4.5%. */
const percent = (part: number, of: number) => { const value = part / of * 100, tenth = Math.round(value * 10) / 10; return `${Math.abs(value - tenth) < 1e-6 ? tenth : Math.round(value)}%`; };
/** What counting gives after a pour: "4 of 44, about 9%". */
export function pourCount(shelf: SieveShelfRound, index: number): { of: string; percent: string; value: number } | null {
  const pour = shelf.pours[index];
  if (!pour || shelf.mode === 'weeks') return null;
  const [red, white] = pour.stays, all = shelf.whole ? shelf.all : red + white;
  return { of: `${red.toLocaleString()} of ${all.toLocaleString()}`, percent: percent(red, all), value: red / all * 100 };
}
export function shelfReady(round: SieveRound): boolean {
  const mode = sieveShelfRound(round)?.mode;
  return round.now !== null && (mode === 'one' || (round.high !== null && round.high >= round.now));
}
/** The guess and the count, side by side, with no mark given. */
export function shelfResult(round: SieveRound): string {
  const shelf = sieveShelfRound(round);
  if (!shelf || !shelfReady(round)) return '';
  if (shelf.mode === 'weeks') return `I said ${round.now} to ${round.high} weeks. That range holds ${inRange(round, shelf).length} of my last five.`;
  const last = pourCount(shelf, shelf.pours.length - 1)!;
  if (shelf.mode === 'one') return `I said ${round.now}%. Counting gave ${last.of}, ${shelf.whole ? '' : 'about '}${last.percent}.`;
  const low = pourCount(shelf, 0)!;
  return `I said ${round.now}% to ${round.high}%. Counting gave ${low.of} (${low.percent}) up to ${last.of} (${last.percent}).`;
}

/** Takes an idea into a box. Whatever was there can be put back. */
export function takeIdea(round: SieveRound, field: 'like' | 'watch', text: string): SieveRound {
  const { like, likeFrom, hits, tries, watch, watchFrom } = round, own = round[field].trim() && round[`${field}From`] !== 'noesis';
  const kept = field === 'like' ? { like: [...round.swapped?.like ?? [], { like, likeFrom, hits, tries }] } : { watch: [...round.swapped?.watch ?? [], { watch, watchFrom }] };
  return { ...round, [field]: text, [`${field}From`]: 'noesis', ideas: { ...round.ideas, [field]: { text, from: 'noesis' } }, ...(field === 'like' && { hits: '', tries: '' }), ...((own || (field === 'like' && (hits || tries))) && { swapped: { ...round.swapped, ...kept } }) };
}
export const putWordsBack = (round: SieveRound, field: 'like' | 'watch'): SieveRound => ({ ...round, ...round.swapped?.[field]?.at(-1), swapped: { ...round.swapped, [field]: round.swapped?.[field]?.slice(0, -1) } });
/** Every number in a run of forecasts, from the first gut one to the last. */
export const numbersGiven = (round: SieveRound): number[] => [round.gut ?? round.first, ...round.trail.map((entry) => entry.value), round.now].filter((value, index, list): value is number => value !== null && value !== list[index - 1]);

/* ---------- What is kept ---------- */
const bare = (text: string) => text.trim().replace(/[.\s]+$/, '');
const credit = (from: PieceOrigin | undefined) => from === 'noesis' ? ' (Noesis’s idea)' : '';
export function sieveLine(round: SieveRound): string {
  const full = lineAt(round, 1);
  return full.length <= SIEVE_LINE_LIMIT ? full : [.8, .6, .45, .3].map((scale) => lineAt(round, scale)).find((line) => line.length <= SIEVE_LINE_LIMIT) ?? clip(full, SIEVE_LINE_LIMIT);
}
function lineAt(round: SieveRound, scale: number): string {
  const cut = (text: string, limit: number) => clip(bare(text), Math.floor(limit * scale));
  if (round.use === 'shelf') { const shelf = sieveShelfRound(round); return shelf ? `A made-up round, ${shelf.name.charAt(0).toLowerCase()}${shelf.name.slice(1)}. ${shelfResult(round)}` : ''; }
  if (round.now === null || round.first === null) return '';
  const left = stayed(round), past = pastCount(round), why = round.why.trim();
  const list = (clues: Clue[]) => clues.map((clue) => cut(clue.text, 420 / clues.length)).join('; ');
  const started = moved(round) ? `, ${round.now > round.first ? 'up' : 'down'} from ${round.first}%` : '';
  const reasons = [why && `${moved(round) ? 'What moved me' : 'Why'}: ${cut(why, 240)}.`, left.length ? `${moved(round) && !why ? 'What moved me' : 'What stayed in the sieve'}: ${list(left)}.` : '',
    past ? `${round.like.trim() ? `${cut(round.like, 120)}${credit(round.likeFrom)}: ` : 'Before now: '}${past.hits} of ${past.tries}.` : ''];
  if (round.use === 'position') return [`I’m ${moved(round) ? 'now' : 'still'} ${round.now}% sure${started}: “${cut(round.claim, 280)}”.`, ...reasons].filter(Boolean).join(' ');
  return [`I’m ${round.now}% sure${started}: “${cut(round.claim, 280)}”.`, `It counts if: ${cut(round.counts, 200)}.`, ...reasons,
    round.watch.trim() ? `I’ll watch for: ${cut(round.watch, 200)}${credit(round.watchFrom)}.` : '', `I’ll look on ${dayWords(round.by)}.`].filter(Boolean).join(' ');
}
export const sieveContext = (round: SieveRound) => clip(round.use === 'shelf' ? `${round.claim} A made-up round.` : round.use === 'position' ? `How sure am I of this now? ${bare(round.claim)}.` : `Will it happen? ${bare(round.claim)}.`, ROOM_FINDING_PROMPT_LIMIT);
/** A forecast waits for its day. A Position and a made-up round do not. */
export const sieveKind = (round: SieveRound) => round.use === 'forecast' ? 'question' as const : 'answer' as const;

const packAt = ({ use, shelf, claim, claimFrom, counts, by, first, now, high, clues, like, likeFrom, hits, tries, why, watch, watchFrom, trail, poured, done, started, gut, before, known }: SieveRound, scale: number) =>
  JSON.stringify({ use, shelf, claim, claimFrom, counts: clip(counts, 280 * scale), by, first, now, high, clues: clues.map((clue, index) => ({ ...clue, text: clip(clue.text, 280 * scale), id: `c${index}` })), like: clip(like, 160 * scale), likeFrom, hits, tries, why: clip(why, 280 * scale), watch: clip(watch, 280 * scale), watchFrom, trail: trail.length > 6 ? [trail[0], ...trail.slice(-5)] : trail, poured, done, started, gut, before: before?.slice(-6).map((entry) => ({ ...entry, text: clip(entry.text, BEFORE_LIMIT * scale) })), known: known && clip(known, 200) });
/** Kept whole when it fits. Quotation marks take more room once packed, so a very full round is shortened evenly. */
export const packSieve = (round: SieveRound): string => [1, .8, .6, .4].map((scale) => packAt(round, scale)).find((packed) => packed.length <= ROOM_FINDING_ROUND_LIMIT) ?? packAt(round, .25);
const numeric = (value: unknown) => value === null || (typeof value === 'number' && Number.isFinite(value));
export function readSieve(value: string | null | undefined): SieveRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as SieveRound;
    return round && ['forecast', 'position', 'shelf'].includes(round.use) && [round.claim, round.counts, round.by, round.like, round.hits, round.tries, round.why, round.watch, round.started].every((text) => typeof text === 'string')
      && [round.first, round.now, round.high].every(numeric) && typeof round.poured === 'number' && Array.isArray(round.done) && Array.isArray(round.trail) && (round.before === undefined || Array.isArray(round.before))
      && Array.isArray(round.clues) && round.clues.every((clue) => !!clue && typeof clue.id === 'string' && typeof clue.text === 'string')
      && (round.use !== 'shelf' || Boolean(sieveShelfRound(round))) ? round : null;
  } catch { return null; }
}

/* ---------- The day itself ---------- */
export type Came = 'yes' | 'no' | 'unclear';
export const CAME: Record<Came, string> = { yes: 'It happened', no: 'It didn’t happen', unclear: 'Can’t tell' };
const SET_ASIDE = 'Set aside unanswered.';
interface Verdict { came?: Came; by?: string }
const verdict = (finding: RoomFinding): Verdict => { try { const value = JSON.parse(finding.round || '') as Verdict; return value && typeof value === 'object' ? { ...(value.came && value.came in CAME && { came: value.came }), ...(isDay(value.by) && { by: value.by }) } : {}; } catch { return {}; } };
const newest = (findings: readonly RoomFinding[]) => [...findings].sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''));
export const sieveAnswers = (findings: readonly RoomFinding[], kept: RoomFinding) => newest(answersFor(findings, kept, SIEVE_GAME));
const isForecast = (finding: RoomFinding) => finding.game === SIEVE_GAME && finding.kind === 'question' && !finding.answers && readSieve(finding.round)?.use === 'forecast';
/** How it turned out. The latest answer counts, so a mistake can be put right. */
export const cameOf = (findings: readonly RoomFinding[], kept: RoomFinding): Came | undefined => sieveAnswers(findings, kept).map((entry) => verdict(entry).came).find(Boolean);
const replacedBy = (findings: readonly RoomFinding[], kept: RoomFinding) => sieveAnswers(findings, kept).some((entry) => entry.text.startsWith(KEPT_AGAIN));
/** Set aside, unless it has been picked up again since. */
export const setAside = (findings: readonly RoomFinding[], kept: RoomFinding): boolean => { const last = sieveAnswers(findings, kept).find((entry) => entry.text === SET_ASIDE || verdict(entry).by || verdict(entry).came); return last?.text === SET_ASIDE; };
export const waitingSieve = (findings: readonly RoomFinding[]) => findings.filter((finding) => isForecast(finding) && !cameOf(findings, finding) && !replacedBy(findings, finding) && !setAside(findings, finding))
  .sort((a, b) => sieveDue(findings, a).localeCompare(sieveDue(findings, b)));
export const waitingSieveFor = (findings: readonly RoomFinding[], source: CollectionReference) => waitingSieve(findings).filter((finding) => sameSource(finding, source));
/** The day to look: the one sealed, or a later one given since. */
export const sieveDue = (findings: readonly RoomFinding[], kept: RoomFinding) => sieveAnswers(findings, kept).map((entry) => verdict(entry).by).find(Boolean) ?? readSieve(kept.round)?.by ?? '';
export const cameDraft = (kept: RoomFinding, came: Came, note: string) => {
  const round = readSieve(kept.round)!;
  return { kind: 'answer' as const, text: `${CAME[came]}. I’d said ${round.now}%${round.trail.length ? `, and ${sealedFirst(round)}% the first time I sealed it` : round.first !== round.now ? `, and ${round.first}% before I looked at the evidence` : ''}.${note.trim() ? ` ${clip(note, 400)}` : ''}`,
    prompt: clip(`About my forecast: ${bare(round.claim)}.`, ROOM_FINDING_PROMPT_LIMIT), game: SIEVE_GAME, source: kept.source, answers: kept.id, round: JSON.stringify({ came }) };
};
export const laterDraft = (kept: RoomFinding, by: string) => ({ kind: 'answer' as const, text: `Not yet. I’ll look on ${dayWords(by)}.`, prompt: 'About a forecast I sealed in the sieve.', game: SIEVE_GAME, source: kept.source, answers: kept.id, round: JSON.stringify({ by }) });
export const asideDraft = (kept: RoomFinding) => ({ kind: 'answer' as const, text: SET_ASIDE, prompt: 'About a forecast I sealed in the sieve.', game: SIEVE_GAME, source: kept.source, answers: kept.id });
export const againDraft = (kept: Pick<RoomFinding, 'id' | 'source'>) => ({ kind: 'answer' as const, text: `${KEPT_AGAIN}.`, prompt: 'About a forecast I sealed in the sieve.', game: SIEVE_GAME, source: kept.source, answers: kept.id });

/** New evidence for a sealed forecast. The sealed number stays on the trail, and the sieve starts empty so nothing is counted twice. */
export function reopenSealed(kept: RoomFinding, findings: readonly RoomFinding[]): SieveRound | null {
  const was = readSieve(kept.round);
  if (!was || was.now === null) return null;
  const past = pastCount(was);
  return { ...was, by: sieveDue(findings, kept) || was.by, first: was.now, now: null, clues: [], out: undefined, like: '', likeFrom: undefined, hits: '', tries: '', why: '', ideas: undefined, swapped: undefined, gut: was.gut ?? was.first ?? was.now,
    before: [...was.before ?? [], ...stayed(was).map(({ text, way }) => ({ text, way })), ...(past ? [{ text: `${bare(was.like) || 'Times before'}: ${past.hits} of ${past.tries}`, way: null }] : [])], edit: undefined, saved: undefined, after: kept.id, trail: [...was.trail, { value: was.now, on: kept.dateCreated || '' }], done: ['claim', 'sure'], started: new Date().toISOString() };
}

/** The Experiment has gained a result since this forecast was begun, so sealing it now would be looking back. */
export const resultArrived = (round: Pick<SieveRound, 'use' | 'known'>, result: string | undefined) => round.use === 'forecast' && Boolean(result) && clip(result!, 200) !== clip(round.known ?? '', 200);

/* ---------- The jar ---------- */
export interface JarBall { kept: RoomFinding; round: SieveRound; came: Came; /** The number they sealed first, 1 to 99. */ said: number; happened: boolean }
/** The first number sealed is the one that counts. A number moved the day before is an easier call. */
export const sealedFirst = (round: SieveRound) => round.trail[0]?.value ?? round.now ?? 50;
export function sieveJar(findings: readonly RoomFinding[]): { balls: JarBall[]; unclear: number } {
  const all = findings.filter(isForecast).flatMap((kept): JarBall[] => {
    const round = readSieve(kept.round)!, came = cameOf(findings, kept);
    return came && !replacedBy(findings, kept) ? [{ kept, round, came, said: sealedFirst(round), happened: came === 'yes' }] : [];
  });
  return { balls: all.filter((ball) => ball.came !== 'unclear'), unclear: all.filter((ball) => ball.came === 'unclear').length };
}
export const JAR_ENOUGH = 10;
/**
 * How rare a gap has to be before it is named. The jar is read again after every
 * result, so a loose cutoff would sooner or later accuse everyone. In a simulation
 * of someone whose numbers are exactly right, this one is wrong about 3% of the
 * time over 50 forecasts. At 5% it would be wrong about a quarter of the time.
 */
const JAR_RARE = .005;
export interface JarShelf { label: string; balls: JarBall[]; happened: number; expected: number; runs?: 'high' | 'low'; /** Not a pattern yet, but further off than luck usually puts it. */ leans?: 'high' | 'low' }
/** Low, middle and high numbers are kept apart, so one kind of miss can't hide another. */
export const jarShelves = (balls: readonly JarBall[]): JarShelf[] => ([['1 to 30%', 1, 30], ['31 to 69%', 31, 69], ['70 to 99%', 70, 99]] as const).flatMap(([label, low, high]): JarShelf[] => {
  const list = balls.filter((ball) => ball.said >= low && ball.said <= high), said = list.map((ball) => ball.said), happened = list.filter((ball) => ball.happened).length;
  const off = (rare: number) => list.length < JAR_ENOUGH ? undefined : chanceOfAtMost(said, happened) <= rare ? 'high' as const : 1 - chanceOfAtMost(said, happened - 1) <= rare ? 'low' as const : undefined;
  const runs = off(JAR_RARE), leans = runs ? undefined : off(.05);
  return list.length ? [{ label, balls: list, happened, expected: said.reduce((sum, value) => sum + value / 100, 0), runs, leans }] : [];
});
/** The chance of this many or fewer happening, if every number had been exactly right. */
export function chanceOfAtMost(said: readonly number[], happened: number): number {
  let odds = [1];
  for (const value of said) odds = Array.from({ length: odds.length + 1 }, (_, hits) => (odds[hits] ?? 0) * (1 - value / 100) + (odds[hits - 1] ?? 0) * value / 100);
  return odds.slice(0, happened + 1).reduce((sum, value) => sum + value, 0);
}
/** One result is a case. A pattern is only named when luck would rarely make it. */
export function jarSays(balls: readonly JarBall[]): string {
  if (balls.length === 1) return 'One result can’t show whether your number was right. It’s a case to look into.';
  const rows = jarShelves(balls), found = rows.filter((row) => row.runs);
  if (found.length) return `${found.map((row) => `Your numbers from ${row.label} look too ${row.runs}: those things happened ${row.runs === 'high' ? 'less' : 'more'} often than you said.`).join(' ')} Luck can still do this now and then, so it’s a pattern to check.`;
  if (!rows.some((row) => row.balls.length >= JAR_ENOUGH)) return `${balls.length} results are cases to look into. It takes at least ten in one group before a pattern can show.`;
  const leaning = rows.filter((row) => row.leans);
  if (leaning.length) return `${leaning.map((row) => `When you said ${row.label}, it happened ${row.leans === 'high' ? 'less' : 'more'} often than your numbers expected.`).join(' ')} That isn’t enough to call a pattern, but it’s worth watching.`;
  return 'No clear pattern so far. The gaps here could be luck.';
}

/* ---------- On a Position ---------- */
export function positionPatch(position: VaultEntry, round: SieveRound, text: string, withGrounds: boolean, today: string): Partial<VaultEntry> {
  const history = position.versionHistory ?? [], again = history.at(-1)?.description === text && history.at(-1)?.date === today;
  const add = (list: string[] | undefined, way: ClueWay) => [...list ?? [], ...stayed(round).filter((clue) => clue.way === way && !(list ?? []).some((entry) => same(entry) === same(clue.text))).map((clue) => clue.text)];
  const old = position.confidenceReasoning?.trim(), earlier = old && old !== text && !history.some((entry) => entry.description === old || entry.description === `Earlier reason: ${old}`) ? [{ date: today, eventType: 'refined' as const, description: `Earlier reason: ${old}`, confidence: position.confidence }] : [];
  return { confidence: round.now ?? position.confidence, confidenceReasoning: text, dateUpdated: today,
    ...(!again && { versionHistory: [...history, ...earlier, { date: today, eventType: round.now !== null && round.now !== position.confidence ? 'revised' as const : 'refined' as const, description: text, confidence: round.now ?? position.confidence }] }),
    ...(withGrounds && { evidenceFor: add(position.evidenceFor, 'up'), evidenceAgainst: add(position.evidenceAgainst, 'down') }) };
}

/* ---------- Ask Noesis on the board ---------- */
export type SieveAsk = 'numbers' | 'comparison' | 'evidence' | 'ask';
export const SIEVE_ASKS: Record<SieveAsk, { label: string; action: ContextualAiAction }> = {
  numbers: { label: 'Show the numbers behind this', action: 'sieve_show_numbers' },
  comparison: { label: 'Find a useful comparison', action: 'sieve_find_comparison' },
  evidence: { label: 'What evidence should move my estimate?', action: 'sieve_moving_evidence' },
  ask: { label: 'Ask my own question', action: 'sieve_own_question' },
};
export function sieveAskWaits(ask: SieveAsk, round: SieveRound, stuck: boolean): string | null {
  if (!round.claim.trim()) return 'Say what you think will happen first.';
  if (ask === 'ask') return null;
  if (round.use === 'shelf') return ask !== 'numbers' ? 'Everything you need is in this round.' : sieveStep(round) !== 'range' || stuck ? null : 'Give your own number first.';
  return stuck || round.first !== null ? null : 'Give your own number first.';
}
export function sieveMemory(round: SieveRound): string[] {
  const shelf = sieveShelfRound(round), past = pastCount(round);
  if (shelf) return [`A made-up practice round: ${shelf.setup}`, `The question: ${shelf.ask}`, ...(has(round, 'sure') ? [`The user's own answer: ${shelf.mode === 'one' ? `${round.now}%` : `${round.now} to ${round.high}${shelf.mode === 'weeks' ? ' weeks' : '%'}`}`] : ['The user has not given their own number yet.']),
    ...(round.poured >= shelf.pours.length ? [`The user has counted what is left: ${shelfResult(round)}`] : ['The user has not finished counting yet.'])];
  return [`${round.use === 'position' ? 'A claim the user holds' : 'What the user is forecasting'}: ${round.claim.trim()}`,
    ...(round.counts.trim() ? [`It counts as happening if: ${round.counts.trim()}`] : []), ...(isDay(round.by) ? [`The user will look on: ${round.by}`] : []),
    ...(round.first === null ? ['The user has not given their own number yet.'] : [`The user's number before looking at the evidence: ${round.first}%`]), ...(has(round, 'move') && round.now !== null ? [`The user's number now: ${round.now}%`] : []),
    ...round.clues.map((clue) => `What the user knows${clue.way === 'either' ? ' (they say they would see this either way)' : clue.way ? ` (they say it points ${clue.way === 'up' ? 'toward' : 'away from'} it)` : ''}: ${clue.text}`),
    ...(past ? [`The user's own count${round.like.trim() ? ` of ${round.like.trim()}` : ''}: ${past.hits} of ${past.tries} went that way`] : ['The user has not counted any past cases.']),
    ...(round.watch.trim() ? [`The user will watch for: ${round.watch.trim()}`] : [])];
}
export function sieveEnvelope(ask: SieveAsk, round: SieveRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = SIEVE_ASKS[ask];
  return { ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'sieve-round', itemMemory: sieveMemory(round),
    linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined, reasoningDepth: depth };
}
export const readSieveReplies = (ask: SieveAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(ask === 'evidence' ? 2 : 1, content, records);
