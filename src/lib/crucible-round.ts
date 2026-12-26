import type { AiContextEnvelope, ContextualAiAction } from './contextual-ai';
import { CONTEXTUAL_AI_POLICIES } from './contextual-ai';
import type { PositionBlank } from './field-games';
import type { CollectionReference } from './product-records';
import { ROOM_FINDING_PROMPT_LIMIT, ROOM_FINDING_TEXT_LIMIT, type RoomFinding } from './room-findings';
import { pieceLines, type PieceRecord, type PieceRole, type RecordPiece } from './record-pieces';

/**
 * One round of the Crucible: what would make me revise this?
 *
 * A claim rests on reasons. The person pulls out the one they lean on most and
 * asks what else could explain it if the claim were wrong: that is the rival,
 * and it competes with the claim, never with the reason, which may be true
 * either way. Then they write what they would expect to see under each. Only a
 * clue that fits one and not the other can settle anything.
 *
 * What the person types is never left in a box: each reason and each clue is a
 * piece they can move.
 */
export const CRUCIBLE_GAME = 'The crucible';
export const CRUCIBLE_CHALLENGE_GAME = 'The crucible, a challenge from Ask Noesis';
export const ROUND_TEXT_LIMIT = 280;
export const ROUND_GROUND_LIMIT = 6;
/** How many saved reasons are laid out at the start, leaving room for new ones. */
export const ROUND_OPENING_GROUNDS = 4;
export const ROUND_CLUE_LIMIT = 8;

export type PieceOrigin = 'you' | 'record' | 'example' | 'noesis';
export type ClueSide = 'mine' | 'rival' | 'both';
export interface RoundPiece {
  id: string; text: string; from: PieceOrigin;
  /** The box it was written in, when it came from a saved item. */
  role?: PieceRole;
}
export interface RoundClue extends RoundPiece {
  side: ClueSide | null;
  /** The rival it was sorted against. A different rival means a second look. */
  against?: string;
}
export type RoundSource = { type: 'position' | 'inquiry'; id: string; title: string };

export interface CrucibleRound {
  source?: RoundSource;
  claim: string;
  grounds: RoundPiece[];
  pulled: string | null;
  rival: string;
  rivalFrom: PieceOrigin;
  clues: RoundClue[];
  /** The clue chosen to settle it. */
  test: string | null;
  /** The person's own wording of the kept line, while the drafted one still stands. */
  edit?: { from: string; text: string };
  /** The day they said they would look. */
  when?: string;
  /** Set once the test is kept, and gone again as soon as anything moves. */
  saved?: boolean;
}

const clip = (value: string, limit = ROUND_TEXT_LIMIT) => {
  const line = value.replace(/\s+/g, ' ').trim();
  return line.length <= limit ? line : `${line.slice(0, limit - 1).trimEnd()}…`;
};

export const emptyRound = (claim = ''): CrucibleRound => ({
  claim: clip(claim), grounds: [], pulled: null, rival: '', rivalFrom: 'you', clues: [], test: null,
});

export function exampleRound(): CrucibleRound {
  return {
    ...emptyRound('Our meetings run long because people come unprepared.'),
    grounds: [
      'People ask questions the document already answers.',
      'The first twenty minutes go on catching up.',
      'The shortest meeting this month was one everyone had read for.',
    ].map((text, index) => ({ id: `example-${index}`, text, from: 'example' as const })),
  };
}

const GROUND_ROLES: readonly PieceRole[] = ['support', 'evidence', 'assumption'];

export const fromRecord = (piece: Pick<RecordPiece, 'role' | 'text'>, id: string): RoundPiece =>
  ({ id, text: clip(piece.text), from: 'record', role: piece.role });

/**
 * A saved item opens with its own claim and the reasons already written for
 * it. Its challenges are not laid out as reasons: they wait in the tray, where
 * the person can pick one up as the rival. Null when it has no claim to test.
 */
export function roundFromRecord(record: PieceRecord): CrucibleRound | null {
  const claim = record.pieces.find((piece) => piece.role === 'claim');
  if (!claim) return null;
  return {
    ...emptyRound(claim.text),
    ...(record.type === 'position' || record.type === 'inquiry' ? { source: { type: record.type, id: record.id, title: record.title } } : {}),
    grounds: record.pieces.filter((piece) => GROUND_ROLES.includes(piece.role)).slice(0, ROUND_OPENING_GROUNDS)
      .map((piece, index) => fromRecord(piece, `record-${index}`)),
  };
}

export const pulledGround = (round: CrucibleRound) => round.grounds.find((ground) => ground.id === round.pulled) ?? null;

/** Only a clue that fits one explanation and not the other can settle it. */
export const canSettle = (clue: RoundClue) => clue.side === 'mine' || clue.side === 'rival';

export function placeClue(round: CrucibleRound, id: string, side: ClueSide): CrucibleRound {
  const clues = round.clues.map((clue) => clue.id === id ? { ...clue, side, against: round.rival } : clue);
  return { ...round, clues, test: round.test === id && side === 'both' ? null : round.test };
}

/** A clue in new words has to be sorted again. */
export function rewordClue(round: CrucibleRound, id: string, text: string): CrucibleRound {
  const line = clip(text);
  const clue = round.clues.find((entry) => entry.id === id);
  if (!clue || !line || line === clue.text) return round;
  return { ...round, clues: round.clues.map((entry) => entry.id === id ? { id, text: line, from: 'you', side: null } : entry), test: round.test === id ? null : round.test };
}

const same = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Sorted clues that were placed against a rival that has since changed. */
export const staleClues = (round: CrucibleRound) =>
  round.clues.filter((clue) => clue.side && clue.against !== undefined && same(clue.against) !== same(round.rival));
/** The person has looked again and the sorting still holds. */
export const recheckClues = (round: CrucibleRound): CrucibleRound =>
  ({ ...round, clues: round.clues.map((clue) => clue.side ? { ...clue, against: round.rival } : clue) });

/** Changing the reason under test empties what was built against the old one. */
export function pullGround(round: CrucibleRound, id: string): CrucibleRound {
  if (round.pulled === id || !round.grounds.some((ground) => ground.id === id)) return round;
  return { ...round, pulled: id, clues: round.clues.map((clue) => ({ ...clue, side: null })), test: null };
}

export type RoundStep = 'claim' | 'pull' | 'rival' | 'clues' | 'settle';
export function roundStep(round: CrucibleRound): RoundStep {
  if (!round.claim.trim() || !round.grounds.length) return 'claim';
  if (!pulledGround(round)) return 'pull';
  if (!round.rival.trim()) return 'rival';
  return round.clues.some(canSettle) && !staleClues(round).length ? 'settle' : 'clues';
}

export interface BlankQuestion { blank: PositionBlank; ask: string; draft: string }

/**
 * A box left blank on the Position, asked at the point in the round where the
 * person has just been thinking about it. One per step, and only ever filled
 * with their own words: a rival that came from Noesis is not offered back.
 */
export function blankQuestion(record: PieceRecord | undefined, round: CrucibleRound): BlankQuestion | null {
  if (record?.type !== 'position' || round.source?.id !== record.id) return null;
  const has = (role: PieceRole) => record.pieces.some((piece) => piece.role === role);
  const step = roundStep(round);
  if (step === 'rival' && !has('assumption')) return { blank: 'assumptions', ask: 'For that reason to hold, what has to be true?', draft: '' };
  if (step === 'clues' && !has('challenge')) return { blank: 'evidenceAgainst', ask: 'Nothing counts against this claim yet. What would you put there?', draft: round.rivalFrom === 'you' ? round.rival : '' };
  if (step === 'settle' && !has('missing')) return { blank: 'missingEvidence', ask: 'What would you still have to find out before you could be sure?', draft: '' };
  return null;
}

const stop = (text: string) => text.trim().replace(/[.\s]+$/, '');

/** The line worth keeping: what would have to turn up for this to be revised. */
export function settlingLine(round: CrucibleRound): string {
  const clue = round.clues.find((item) => item.id === round.test);
  if (!clue || !canSettle(clue) || !pulledGround(round) || !round.rival.trim() || staleClues(round).length) return '';
  const seen = clue.side === 'rival' ? `I saw this: “${stop(clue.text)}.”` : `I looked for this and it wasn’t there: “${stop(clue.text)}.”`;
  return `I would revise this if ${seen} That would point to “${stop(round.rival)}” instead of my claim.`.slice(0, ROOM_FINDING_TEXT_LIMIT);
}

/** What the kept line was about, so it still reads a year from now. */
export function settlingContext(round: CrucibleRound): string {
  const names: string[] = [];
  if (round.rivalFrom === 'noesis') names.push('rival');
  if (round.clues.find((item) => item.id === round.test)?.from === 'noesis') names.push('clue');
  const credit = names.length ? ` The ${names.join(' and ')} came from Ask Noesis.` : '';
  return `Claim: ${clip(round.claim, ROOM_FINDING_PROMPT_LIMIT - credit.length - 7)}${credit}`;
}

/** Adds the new test under an earlier one, or stands in for it. */
export function joinedCriterion(current: string | undefined, line: string, replace: boolean) {
  const held = current?.trim() || '';
  if (!held || replace) return line;
  return held.includes(line) ? held : `${held}\n\n${line}`;
}

const sameSource = (finding: RoomFinding, source: CollectionReference) =>
  finding.source?.type === source.type && finding.source.id === source.id;

/** Tests set on this record before now, newest first. */
export const earlierTests = (findings: readonly RoomFinding[], source: CollectionReference) =>
  findings.filter((finding) => finding.game === CRUCIBLE_GAME && finding.kind === 'challenge' && sameSource(finding, source));

export const TEST_RESULTS = [
  { id: 'against', label: 'It counts against my claim' },
  { id: 'holds', label: 'My claim still holds' },
  { id: 'unsure', label: 'I can’t tell yet' },
] as const;

/** An answer names its test, so a claim typed in the room can find its own. */
export const answerPrompt = (test: RoomFinding, day: string) => `The test set on ${day}: ${test.text}`.slice(0, ROOM_FINDING_PROMPT_LIMIT);
export const answersTo = (findings: readonly RoomFinding[], test: RoomFinding) => findings.filter((finding) =>
  finding.game === CRUCIBLE_GAME && finding.kind === 'answer' && finding.source?.id === test.source?.id && finding.prompt.includes(test.text.slice(0, 400)));

/** Every test still waiting for an answer that settles it, newest first. */
export const waitingTests = (findings: readonly RoomFinding[]) => findings.filter((finding) =>
  finding.game === CRUCIBLE_GAME && finding.kind === 'challenge'
  && !answersTo(findings, finding).some((answer) => TEST_RESULTS.some((result) => result.id !== 'unsure' && answer.text.startsWith(result.label))));

export const lookByLine = (day: string) => `I’ll look by ${day}.`;
/** The day promised when the test was kept, if one was. */
export const lookByDay = (test: RoomFinding) => test.text.match(/I’ll look by ([^.]+)\.$/)?.[1];

/** The claim a kept test was about, read back from its own line. */
export const testClaim = (test: RoomFinding) => test.prompt.replace(/^Claim:\s*/, '').replace(/ The (?:rival|clue|rival and clue) came from Ask Noesis\.$/, '');

/* ---------- Ask Noesis on the board ---------- */

export type CrucibleAsk = 'challenge' | 'rival' | 'settle' | 'ask';
export const CRUCIBLE_ASKS: Record<CrucibleAsk, { label: string; action: ContextualAiAction }> = {
  challenge: { label: 'Challenge my strongest reason', action: 'crucible_challenge_reason' },
  rival: { label: 'Give me a rival explanation', action: 'crucible_rival_explanation' },
  settle: { label: 'What could settle this?', action: 'crucible_settling_clues' },
  ask: { label: 'Ask my own question', action: 'crucible_own_question' },
};

/**
 * Why an ask has to wait. The person makes each move before they see what
 * comes back, unless they say they are stuck. Null means it is ready.
 */
export function askWaitsFor(ask: CrucibleAsk, round: CrucibleRound, stuck: boolean): string | null {
  if (!round.claim.trim()) return 'Bring a claim first.';
  if (ask === 'ask') return null;
  if (!pulledGround(round)) return 'Pull out a reason first.';
  if (ask === 'rival' && !round.rival.trim() && !stuck) return 'Try your own rival first, or say you’re stuck.';
  if (ask === 'settle') {
    if (!round.rival.trim()) return 'Lay a rival beside it first.';
    if (!round.clues.length && !stuck) return 'Write one clue first, or say you’re stuck.';
  }
  return null;
}

/** One record Noesis may read, only when the person ticks it. */
export interface RoundRecord { key: string; label: string; href: string; lines: string[] }

/** This item and the ones linked to it, each with its boxes named. */
export function roundRecords(key: string, all: readonly PieceRecord[], href: (record: PieceRecord) => string): RoundRecord[] {
  const own = all.find((record) => record.key === key);
  if (!own) return [];
  return [own, ...own.linked.flatMap((other) => all.find((record) => record.key === other) ?? [])].slice(0, 8)
    .map((record) => ({ key: record.key, label: record.title, href: href(record), lines: pieceLines(record) }));
}

const SIDE_LABEL: Record<ClueSide, string> = { mine: 'only if my claim is right', rival: 'only if the rival is right', both: 'either way' };

/** Exactly what is sent, line for line, so the person can read it first. */
export function roundMemory(round: CrucibleRound): string[] {
  const ground = pulledGround(round);
  return [
    `Claim: ${round.claim.trim()}`,
    ...(round.grounds.length ? [`Reasons given: ${round.grounds.map((item) => item.text).join(' | ')}`] : []),
    ...(ground ? [`The reason relied on most: ${ground.text}`] : []),
    ...(round.rival.trim() ? [`Rival explanation: ${round.rival.trim()}`] : []),
    ...round.clues.map((clue) => `Clue, ${clue.side ? `expected ${SIDE_LABEL[clue.side]}` : 'not placed yet'}: ${clue.text}`),
  ];
}

export function crucibleEnvelope(ask: CrucibleAsk, round: CrucibleRound, records: readonly RoundRecord[], question = '', depth?: AiContextEnvelope['reasoningDepth']): AiContextEnvelope {
  const { action } = CRUCIBLE_ASKS[ask];
  return {
    ...CONTEXTUAL_AI_POLICIES[action], action, targetId: 'crucible-round',
    itemMemory: roundMemory(round),
    linkedMemory: records.slice(0, 20).map((record) => [record.label, ...record.lines].join('\n').slice(0, 4_000)),
    userPrompt: ask === 'ask' ? question.trim() || undefined : undefined,
    reasoningDepth: depth,
  };
}

export type ReplyKind = 'record' | 'example' | 'idea';
export interface CrucibleReply { kind: ReplyKind; text: string; quote?: string; href?: string; label?: string }

const REPLY_CAP: Record<CrucibleAsk, number> = { challenge: 1, rival: 2, settle: 3, ask: 1 };
const flat = (value: string) => value.toLowerCase().replace(/[“”"‘’']/g, '').replace(/\s+/g, ' ').trim();
const plain = (value: string) => value.replace(/\*\*|__|`/g, '').replace(/^[-*+#>\s]+/, '').trim();

/**
 * Reads what came back into notes for the board. "From your records" is only
 * ever said when the words quoted are really in a record that was sent; a
 * quote that is not there is dropped and the note becomes an idea.
 */
export function readCrucibleReplies(ask: CrucibleAsk, content: string, records: readonly RoundRecord[]): CrucibleReply[] {
  const replies = content.split('\n').flatMap((line): CrucibleReply[] => {
    const match = plain(line).match(/^KIND:\s*(RECORD|EXAMPLE|IDEA)\s*\|\|\s*TEXT:\s*(.+?)(?:\s*\|\|\s*QUOTE:\s*(.*))?$/i);
    if (!match) return [];
    const text = clip(plain(match[2]), 480);
    if (!text) return [];
    const claimed = match[1].toUpperCase();
    if (claimed === 'EXAMPLE') return [{ kind: 'example', text }];
    const quote = (match[3] || '').trim().replace(/^[“”"'‘’]+|[“”"'‘’]+$/g, '').trim();
    const wanted = flat(quote);
    const home = wanted.length >= 12 && claimed === 'RECORD'
      ? records.find((record) => record.lines.some((item) => flat(item).includes(wanted))) : undefined;
    return [home ? { kind: 'record', text, quote, href: home.href, label: home.label } : { kind: 'idea', text }];
  });
  if (replies.length) return replies.slice(0, REPLY_CAP[ask]);
  const text = clip(content.split('\n').map(plain).filter(Boolean).join(' '), 480);
  return text && !/\|\|/.test(text) ? [{ kind: 'idea', text }] : [];
}

export const REPLY_LABELS: Record<ReplyKind, string> = {
  record: 'From your records',
  example: 'A made-up example',
  idea: 'An idea, not evidence',
};

/** A round kept in this tab, read back only if it still has its shape. */
export function readRound(value: string | null): CrucibleRound | null {
  if (!value) return null;
  try {
    const round = JSON.parse(value) as CrucibleRound;
    const piece = (item: unknown) => !!item && typeof (item as RoundPiece).id === 'string' && typeof (item as RoundPiece).text === 'string';
    return round && typeof round.claim === 'string' && typeof round.rival === 'string'
      && Array.isArray(round.grounds) && round.grounds.every(piece) && Array.isArray(round.clues) && round.clues.every(piece) ? round : null;
  } catch { return null; }
}
