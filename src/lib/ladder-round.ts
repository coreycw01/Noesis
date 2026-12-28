import type { AiContextEnvelope, ContextualAiAction } from './contextual-ai';
import { CONTEXTUAL_AI_POLICIES } from './contextual-ai';
import { answersFor, clip, fromRecord, readBoardReplies, same, sameSource, type BoardReply, type PieceOrigin, type RoundPiece, type RoundRecord, type Supplied } from './instrument-round';
import { LADDER_SHELF, type ShelfRound } from './ladder-shelf';
import type { CollectionReference } from './product-records';
import type { PieceRecord, PieceRole } from './record-pieces';
import { ROOM_FINDING_PROMPT_LIMIT, type RoomFinding } from './room-findings';

/**
 * One round of the Ladder: what did I see, and what did I add?
 *
 * A reading of something sits at the top. Underneath it the person puts what
 * makes them think so, and sorts each note: seen, added, or felt. What was seen
 * lies on the floor, and a ladder with nothing on the floor does not touch the
 * ground. Then a second ladder goes up from the same floor to another reading,
 * and each fact is asked which of the two it fits.
 *
 * The board never says which reading is true. Facts that fit both cannot tell
 * them apart, and that is the most it will claim.
 */
export const LADDER_GAME = 'The ladder';
export const LADDER_NOTE_LIMIT = 8;
/** Room for the date line and for what already stands in the box. */
export const LADDER_LINE_LIMIT = 900;

export type Rung = 'saw' | 'added' | 'felt';
export type Fit = 'mine' | 'other' | 'both';
export const SURE = ['A guess', 'Maybe', 'Fairly sure', 'Certain'] as const;
export type Sure = (typeof SURE)[number];

export interface LadderNote extends RoundPiece {
  place: Rung | null;
  /** A rung on the second ladder, once the two readings have changed places. */
  under?: 'other';
  fit?: Fit | null;
  /** The two readings it was compared under. New words mean a second look. */
  against?: string;
}
export interface LadderRound {
  source?: { type: PieceRecord['type']; id: string; title: string; parent?: string };
  /** The made-up round being played, when it is one. */
  shelf?: string;
  reading: string;
  readingFrom?: PieceOrigin;
  notes: LadderNote[];
  sure: Sure | null;
  other: string;
  otherFrom: PieceOrigin;
  sureNow: Sure | null;
  check: string;
  checkFrom: PieceOrigin;
  ideas?: { reading?: Supplied; other?: Supplied; check?: Supplied };
  /** The readings have changed places, so they can be changed back. */
  swapped?: boolean;
  edit?: { from: string; text: string };
  when?: string;
  saved?: boolean;
}

export const emptyLadder = (reading = ''): LadderRound => ({
  reading: clip(reading), notes: [], sure: null, other: '', otherFrom: 'you', sureNow: null, check: '', checkFrom: 'you',
});

export function shelfLadder(round: ShelfRound): LadderRound {
  return { ...emptyLadder(round.reading), readingFrom: 'example', ideas: { reading: { text: round.reading, from: 'example' } }, shelf: round.id, notes: round.notes.map((note, index) => ({ id: `shelf-${index}`, text: note.text, from: 'example', place: null })) };
}
export const shelfRound = (round: LadderRound) => LADDER_SHELF.find((entry) => entry.id === round.shelf);
/** The next one not played yet, going round again once all have been. */
export const nextShelf = (played: readonly string[]) => LADDER_SHELF.find((entry) => !played.includes(entry.id)) ?? LADDER_SHELF[played.length % LADDER_SHELF.length];

const OPENING_ROLES: readonly PieceRole[] = ['passage', 'evidence', 'support', 'result', 'example'];

/** The reading on its own, when what is saved is a line this board wrote. */
export const readingIn = (text = '') => [...text.matchAll(/I read it as “(.+?)”(?: \(Noesis’s idea\)\.)? It could also be “/g)].at(-1)?.[1] ?? text;

/**
 * What counts as “seen” depends on what is being read. An event could have been
 * caught by a camera; a passage has words you can point to; an idea of your own
 * has neither, so the test is whether you could show it to someone.
 */
export const lookingAt = (round: LadderRound): 'scene' | 'page' | 'idea' => {
  const type = round.source?.type;
  return type === 'annotation' || type === 'source' ? 'page' : !type || type === 'practice' ? 'scene' : 'idea';
};

/**
 * A saved item opens with what it already says at the top and its own evidence
 * waiting to be sorted. Nothing arrives sorted: a box called Evidence can still
 * hold something that was added.
 */
export function ladderFromRecord(record: PieceRecord): LadderRound {
  return {
    ...emptyLadder(readingIn(record.pieces.find((piece) => piece.role === 'claim')?.text)),
    source: { type: record.type, id: record.id, title: record.title, ...(record.parent && { parent: record.parent }) },
    notes: record.pieces.filter((piece) => OPENING_ROLES.includes(piece.role)).slice(0, 5)
      .map((piece, index) => ({ ...fromRecord(piece, `record-${index}`), place: null })),
  };
}
/** Something with a reading in it, or a passage to read. */
export const canClimb = (record: PieceRecord) => record.type === 'annotation' || record.pieces.some((piece) => piece.role === 'claim');

export const sourceRef = (source: LadderRound['source']): CollectionReference | undefined => !source ? undefined
  : source.type === 'annotation' ? (source.parent ? { type: 'annotation', id: source.id, annotationSourceId: source.parent } : undefined)
    : { type: source.type, id: source.id };

export const placedAt = (round: LadderRound, place: Rung | null) => round.notes.filter((note) => note.place === place);
/** A reading held up by nothing that was seen. */
export const isHanging = (round: LadderRound) => !placedAt(round, 'saw').length;

const pair = (round: LadderRound) => `${same(round.reading)}|${same(round.other)}`;
export const staleFits = (round: LadderRound) => placedAt(round, 'saw').filter((note) => note.fit && note.against !== pair(round));
export const recheckFits = (round: LadderRound): LadderRound =>
  ({ ...round, notes: round.notes.map((note) => note.fit ? { ...note, against: pair(round) } : note) });

const patch = (round: LadderRound, id: string, next: Partial<LadderNote>): LadderRound =>
  ({ ...round, notes: round.notes.map((note) => note.id === id ? { ...note, ...next } : note) });
/** Putting a note where it already is changes nothing, its fit included. */
export const placeNote = (round: LadderRound, id: string, place: Rung | null) =>
  round.notes.some((note) => note.id === id && note.place === place) ? round : patch(round, id, { place, fit: null, against: undefined, under: undefined });
/** Moves a rung to the other ladder. */
export const moveRung = (round: LadderRound, id: string, under?: 'other') => patch(round, id, { place: 'added', fit: null, against: undefined, under });
export const fitNote = (round: LadderRound, id: string, fit: Fit) => patch(round, id, { fit, against: pair(round) });
/** New words are the person's own, and have to be sorted again. */
export function rewordNote(round: LadderRound, id: string, text: string): LadderRound {
  const line = clip(text);
  const note = round.notes.find((entry) => entry.id === id);
  return !note || !line || line === note.text ? round : { ...round, notes: round.notes.map((entry) => entry.id === id ? { id, text: line, from: 'you', place: null } : entry) };
}

/** One note that carried both becomes two: what was there, and what was put on it. */
export function cutNote(round: LadderRound, id: string, saw: string, added: string, ids: [string, string]): LadderRound {
  const [seen, put] = [clip(saw), clip(added)];
  if (!seen || !put || !round.notes.some((note) => note.id === id) || round.notes.length >= LADDER_NOTE_LIMIT) return round;
  return { ...round, notes: round.notes.flatMap((note): LadderNote[] => note.id !== id ? [note]
    : [{ id: ids[0], text: seen, from: 'you', place: 'saw' }, { id: ids[1], text: put, from: 'you', place: 'added' }]) };
}

/** The same words at the top of both ladders is still one reading. */
export const sameTwice = (round: LadderRound) => Boolean(same(round.other)) && same(round.other) === same(round.reading);

/** The readings change places. Every fact keeps the reading it fitted, and every rung stays under the one it was a step toward. */
export function swapReadings(round: LadderRound): LadderRound {
  const flip: Record<Fit, Fit> = { mine: 'other', other: 'mine', both: 'both' };
  const now: LadderRound = { ...round, reading: round.other, readingFrom: round.otherFrom, other: round.reading, otherFrom: round.readingFrom ?? 'you', sure: null, sureNow: null,
    ideas: { ...round.ideas, reading: round.ideas?.other, other: round.ideas?.reading }, swapped: !round.swapped };
  return { ...now, notes: round.notes.map((note) => note.place === 'added' ? { ...note, under: note.under ? undefined : 'other' }
    : note.fit ? { ...note, fit: flip[note.fit], against: pair(now) } : note) };
}

export type LadderStep = 'reading' | 'notes' | 'sort' | 'ground' | 'other' | 'fit' | 'check';
export function ladderStep(round: LadderRound): LadderStep {
  if (!round.reading.trim()) return 'reading';
  if (!round.notes.length) return 'notes';
  if (placedAt(round, null).length) return 'sort';
  if (isHanging(round)) return 'ground';
  if (!round.other.trim() || sameTwice(round)) return 'other';
  return placedAt(round, 'saw').every((note) => note.fit) && !staleFits(round).length ? 'check' : 'fit';
}

/** What the facts on the floor can and cannot do, counted and nothing more. */
export const leaning = (round: LadderRound, fit: Fit) => staleFits(round).length ? 0 : placedAt(round, 'saw').filter((note) => note.fit === fit).length;
export function fitVerdict(round: LadderRound): string {
  const seen = placedAt(round, 'saw');
  const [mine, other] = [leaning(round, 'mine'), leaning(round, 'other')];
  const facts = (n: number) => `${n} ${n === 1 ? 'fact leans' : 'facts lean'}`;
  if (!mine && !other) return seen.length === 1 ? 'The one fact here fits both readings. It can’t tell you which is right.' : `All ${seen.length} facts here fit both readings. They can’t tell you which is right.`;
  if (mine && other) return `${facts(mine)} toward your reading and ${other} toward the other. The floor is mixed.`;
  return mine ? `${facts(mine)} toward your reading. That’s a reason to prefer it, not proof.` : `${facts(other)} toward the other reading. Which would you put at the top now?`;
}

/** Where a made-up round and the player sorted a note differently. Shown after, as another view. */
export function shelfDifferences(round: LadderRound): string[] {
  const shelf = shelfRound(round);
  if (!shelf) return [];
  const words: Record<Rung, string> = { saw: 'with what was seen', added: 'with what was added', felt: 'with what was felt' };
  return shelf.notes.flatMap(({ text, place }) => {
    const note = round.notes.find((entry) => entry.text === text);
    if (!note?.place || note.place === place) return [];
    return [place === 'cut' ? `We’d cut “${text}” in two.` : `We’d put “${text}” ${words[place]}.`];
  });
}

const stop = (text: string) => text.trim().replace(/[.\s]+$/, '');
const ended = (text: string) => /[!?…]$/.test(stop(text)) ? stop(text) : `${stop(text)}.`;
/** Words Noesis supplied say so wherever they are kept. */
const IDEA = ' (Noesis’s idea).';
const quoted = (text: string, from?: PieceOrigin) => from === 'noesis' ? `“${stop(text)}”${IDEA}` : `“${ended(text)}”`;
const SAW = { scene: 'I saw', page: 'It says', idea: 'I can point to' } as const;

/** The line worth keeping. On an annotation the passage is already there, so what was seen is left out. */
export function ladderLine(round: LadderRound, withSeen: boolean): string {
  if (ladderStep(round) !== 'check' || !round.check.trim()) return '';
  const seen = placedAt(round, 'saw').map((note) => `“${stop(note.text)}”`);
  const rest = `I read it as ${quoted(round.reading, round.readingFrom)} It could also be ${quoted(round.other, round.otherFrom)} To find out, I’ll check: ${round.checkFrom === 'noesis' ? `${stop(round.check)}${IDEA}` : ended(round.check)}`;
  if (!withSeen) return rest;
  const room = LADDER_LINE_LIMIT - rest.length - 40;
  const whole = seen.filter((_, index) => seen.slice(0, index + 1).join('; ').length <= room);
  // A very long first fact is shortened rather than dropped.
  const fits = whole.length ? whole : room > 40 ? [`“${clip(seen[0].slice(1, -1), Math.min(120, room - 2))}”`] : [];
  const more = seen.length - fits.length;
  return `${fits.length ? `${SAW[lookingAt(round)]} ${fits.join('; ')}${more ? ` and ${more} more` : ''}. ` : ''}${rest}`;
}

/** What the kept line was about, and how sure they were before and after. */
export function ladderContext(round: LadderRound): string {
  const helped = [round.readingFrom === 'noesis' && 'reading', round.otherFrom === 'noesis' && 'other reading', round.checkFrom === 'noesis' && 'check'].filter(Boolean);
  const sure = round.sure ? ` Sure: ${round.sure}${round.sureNow ? `, then ${round.sureNow}` : ''}.` : '';
  const credit = helped.length ? ` The ${helped.join(' and ')} came from Ask Noesis.` : '';
  const made = round.shelf ? ' A made-up round.' : '';
  return `Reading: ${clip(round.reading, ROOM_FINDING_PROMPT_LIMIT - sure.length - credit.length - made.length - 9)}${sure}${credit}${made}`;
}
export const checkReading = (finding: RoomFinding) => finding.prompt.replace(/^Reading:\s*/, '').replace(/ A made-up round\.$/, '').replace(/ The [a-z ]+ came from Ask Noesis\.$/, '').replace(/ Sure: [A-Z][^.]*\.$/, '');

/** The board as it stood, kept with the check so it can be laid out again. */
export const packRound = ({ shelf, reading, readingFrom, notes, sure, sureNow, other, otherFrom, check, checkFrom, ideas, swapped }: LadderRound) =>
  JSON.stringify({ shelf, reading, readingFrom, notes: notes.map(({ text, from, role, place, fit, under }, index) => ({ id: `kept-${index}`, text, from, role, place, fit, under })), sure, sureNow, other, otherFrom, check, checkFrom, ideas, swapped });

/** The kept round again, with what was found waiting to be sorted. Older checks have only their reading. */
export function climbAgain(finding: RoomFinding, found: string, id: string): LadderRound {
  const was = readLadder(finding.round ?? null);
  const next: LadderRound = was ? { ...recheckFits(was), sure: was.sureNow ?? was.sure, sureNow: null, check: '', checkFrom: 'you' } : emptyLadder(checkReading(finding));
  const room = next.notes.length < LADDER_NOTE_LIMIT ? next.notes : next.notes.filter((note) => note !== (next.notes.find((entry) => entry.place !== 'saw') ?? next.notes[0]));
  return { ...next, notes: [...room, { id, text: clip(found), from: 'you', place: null }] };
}
export const keptCheck = (finding: RoomFinding) => {
  const round = readLadder(finding.round ?? null);
  return !round?.check.trim() ? '' : round.checkFrom === 'noesis' ? `${stop(round.check)}${IDEA}` : round.check.trim();
};
export const isMadeUp = (finding: RoomFinding) => / A made-up round\.$/.test(finding.prompt);

/** The interpretation as it will read, with the earlier one kept unless it is already inside. */
export function joinedInterpretation(held: string | undefined, line: string, replace: boolean): string {
  const was = held?.trim() || '';
  return !was || replace || holdsAlready(was, line) ? line : `${was}\n\n${line}`;
}
export const holdsAlready = (held: string, line: string) => same(line).includes(same(held));

export const CHECK_RESULTS = [
  { id: 'mine', label: 'It fits my reading' },
  { id: 'other', label: 'It fits the other one' },
  { id: 'neither', label: 'It was something else' },
  { id: 'unsure', label: 'I still don’t know' },
] as const;

const isCheck = (finding: RoomFinding) => finding.game === LADDER_GAME && finding.kind === 'question' && finding.prompt.startsWith('Reading: ');
export const checkAnswerPrompt = (check: RoomFinding, day: string) => `The check set on ${day}: ${check.text}`.slice(0, ROOM_FINDING_PROMPT_LIMIT);
export const checkAnswers = (findings: readonly RoomFinding[], check: RoomFinding) => answersFor(findings, check, LADDER_GAME);
const settled = (findings: readonly RoomFinding[], check: RoomFinding) =>
  checkAnswers(findings, check).some((answer) => CHECK_RESULTS.some((result) => result.id !== 'unsure' && answer.text.startsWith(result.label)));

/** Every check not settled yet, newest first. */
export const waitingChecks = (findings: readonly RoomFinding[]) => findings.filter((finding) => isCheck(finding) && !settled(findings, finding));
/** The ones still open on one saved item. */
export const earlierChecks = (findings: readonly RoomFinding[], source: CollectionReference) => waitingChecks(findings).filter((finding) => sameSource(finding, source));

/* ---------- Ask Noesis on the board ---------- */

export type LadderAsk = 'split' | 'other' | 'check' | 'ask';
export const LADDER_ASKS: Record<LadderAsk, { label: string; action: ContextualAiAction }> = {
  split: { label: 'Check my split', action: 'ladder_check_split' },
  other: { label: 'Show another reading', action: 'ladder_another_reading' },
  check: { label: 'What should I check?', action: 'ladder_what_to_check' },
  ask: { label: 'Ask my own question', action: 'ladder_own_question' },
};

/** The sorting is the game, so nothing but the person can do it first. */
export function ladderAskWaits(ask: LadderAsk, round: LadderRound, stuck: boolean): string | null {
  if (!round.reading.trim()) return 'Write your reading first.';
  if (ask === 'ask') return null;
  if (!round.notes.length || placedAt(round, null).length) return 'Sort your notes first.';
  if (ask === 'split') return null;
  if (isHanging(round)) return 'Put something you saw on the floor first.';
  if (ask === 'other') return !round.other.trim() && !stuck ? 'Try your own first, or say you’re stuck.' : null;
  if (!round.other.trim() || sameTwice(round)) return 'Find another reading first.';
  return !round.check.trim() && !stuck ? 'Write your own check first, or say you’re stuck.' : null;
}

const FIT_WORDS: Record<Fit, string> = { mine: 'fits the first reading better', other: 'fits the other reading better', both: 'fits both' };

/** Exactly what is sent, line for line, so the person can read it first. */
export function ladderMemory(round: LadderRound): string[] {
  const place: Record<Rung, string> = { saw: 'Seen', added: 'Added', felt: 'Felt' };
  return [
    `Reading: ${round.reading.trim()}`,
    ...round.notes.map((note) => `${note.place ? place[note.place] : 'Not sorted yet'}${note.under ? ' toward the other reading' : ''}: ${note.text}${note.fit ? ` (${FIT_WORDS[note.fit]})` : ''}`),
    ...(round.other.trim() ? [`Other reading: ${round.other.trim()}`] : []),
    ...(round.check.trim() ? [`Check: ${round.check.trim()}`] : []),
  ];
}

export function ladderEnvelope(ask: LadderAsk, round: LadderRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = LADDER_ASKS[ask];
  return {
    ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'ladder-round',
    itemMemory: ladderMemory(round),
    linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined,
    reasoningDepth: depth,
  };
}
const REPLY_CAP: Record<LadderAsk, number> = { split: 2, other: 2, check: 3, ask: 1 };
export const readLadderReplies = (ask: LadderAsk, content: string, records: readonly RoundRecord[]): BoardReply[] => readBoardReplies(REPLY_CAP[ask], content, records);

/** A round kept in this tab, read back only if it still has its shape. */
export function readLadder(value: string | null): LadderRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as LadderRound;
    return round && [round.reading, round.other, round.check].every((text) => typeof text === 'string')
      && Array.isArray(round.notes) && round.notes.every((note) => !!note && typeof note.id === 'string' && typeof note.text === 'string') ? round : null;
  } catch { return null; }
}
