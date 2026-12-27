import type { CollectionReference } from './product-records';
import { pieceLines, type PieceRecord, type PieceRole, type RecordPiece } from './record-pieces';
import type { RoomFinding } from './room-findings';

/**
 * What every instrument's board shares: pieces you can move, records Noesis
 * may read when you tick them, and replies that land on the board.
 */
export const ROUND_TEXT_LIMIT = 280;

export type PieceOrigin = 'you' | 'record' | 'example' | 'noesis';
export interface RoundPiece {
  id: string; text: string; from: PieceOrigin;
  /** The box it was written in, when it came from a saved item. */
  role?: PieceRole;
}
export const clip = (value: string, limit = ROUND_TEXT_LIMIT) => {
  const line = value.replace(/\s+/g, ' ').trim();
  return line.length <= limit ? line : `${line.slice(0, limit - 1).trimEnd()}…`;
};

export const fromRecord = (piece: Pick<RecordPiece, 'role' | 'text'>, id: string): RoundPiece =>
  ({ id, text: clip(piece.text), from: 'record', role: piece.role });

/** The same words, whatever the punctuation. */
export const same = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const lookByLine = (day: string) => `I’ll look by ${day}.`;
/** The day promised when the test was kept, if one was. */
export const lookByDay = (test: RoomFinding) => test.text.match(/[\s\S]*I’ll look by (.+)\.$/)?.[1];

export const sameSource = (finding: RoomFinding, source: CollectionReference) =>
  finding.source?.type === source.type && finding.source.id === source.id;

/**
 * What was found about one kept question. Answers name it by id; ones kept
 * before that carry the start of its words instead.
 */
export const answersFor = (findings: readonly RoomFinding[], question: RoomFinding, game: string) => findings.filter((finding) =>
  finding.game === game && finding.kind === 'answer' && (finding.answers ? finding.answers === question.id
    : finding.source?.id === question.source?.id && finding.prompt.includes(question.text.slice(0, 400))));

/** Whether changed words are still mostly someone else's. */
export function stillTheirs(was: string, now: string): boolean {
  const [before, after] = [same(was).split(' '), new Set(same(now).split(' '))];
  return Boolean(same(now)) && before.filter((word) => after.has(word)).length >= before.length / 2;
}

/** Words somebody else supplied, as they first stood. */
export interface Supplied { text: string; from: PieceOrigin }
/** Whose the words are now, worked out afresh each time, so an undo gives the credit back too. */
export const whose = (idea: Supplied | undefined, now: string): PieceOrigin => idea && stillTheirs(idea.text, now) ? idea.from : 'you';

/** One record Noesis may read, only when the person ticks it. */
export interface RoundRecord { key: string; label: string; href: string; lines: string[] }

/** This item and the ones linked to it, each with its boxes named. */
export function roundRecords(key: string, all: readonly PieceRecord[], href: (record: PieceRecord) => string): RoundRecord[] {
  const own = all.find((record) => record.key === key);
  if (!own) return [];
  return [own, ...own.linked.flatMap((other) => all.find((record) => record.key === other) ?? [])].slice(0, 8)
    .map((record) => ({ key: record.key, label: record.title, href: href(record), lines: pieceLines(record) }));
}

export type ReplyKind = 'record' | 'example' | 'idea';
export interface BoardReply { kind: ReplyKind; text: string; quote?: string; href?: string; label?: string }

const flat = (value: string) => value.toLowerCase().replace(/[“”"‘’']/g, '').replace(/\s+/g, ' ').trim();
const plain = (value: string) => value.replace(/\*\*|__|`/g, '').replace(/^[-*+#>\s]+/, '').trim();

/**
 * Reads what came back into notes for the board. "From your records" is only
 * ever said when the words quoted are really in a record that was sent; a
 * quote that is not there is dropped and the note becomes an idea.
 */
export function readBoardReplies(cap: number, content: string, records: readonly RoundRecord[]): BoardReply[] {
  const replies = content.split('\n').flatMap((line): BoardReply[] => {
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
  if (replies.length) return replies.slice(0, cap);
  const text = clip(content.split('\n').map(plain).filter(Boolean).join(' '), 480);
  return text && !/\|\|/.test(text) ? [{ kind: 'idea', text }] : [];
}

export const REPLY_LABELS: Record<ReplyKind, string> = {
  record: 'From your records',
  example: 'A made-up example',
  idea: 'An idea, not evidence',
};

