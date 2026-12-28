import type { CollectionReference } from './product-records';
import type { InquiryEvidence } from './types';

/**
 * A finding kept from the Thinking Room.
 *
 * A round card used to say "Your answer stays in this round", and it did: the
 * answer was never written anywhere. A finding is that answer kept — one line,
 * not a document, so it stays inside a collection Noesis already has
 * (thoughtGameSessions) and can be placed later wherever it belongs.
 *
 * A finding has no destination when it is kept. That is the point: a result you
 * cannot place yet is still worth keeping. Placing it is a separate, reviewed
 * step, the way the field games already work.
 */
export const ROOM_FINDING_KINDS = ['assumption', 'challenge', 'boundary', 'answer', 'question'] as const;
export type RoomFindingKind = (typeof ROOM_FINDING_KINDS)[number];

export const ROOM_FINDING_KIND_LABELS: Record<RoomFindingKind, string> = {
  assumption: 'An assumption',
  challenge: 'A challenge',
  boundary: 'A boundary',
  answer: 'An answer',
  question: 'A question',
};

export const ROOM_FINDING_KIND_HINTS: Record<RoomFindingKind, string> = {
  assumption: 'Something you were taking for granted.',
  challenge: 'An objection or a counterexample.',
  boundary: 'Where the idea stops holding.',
  answer: 'A claim you would stand behind for now.',
  question: 'A question the round opened up.',
};

/**
 * Which way a kept finding leans when it is placed as evidence. A challenge
 * tells against; an answer tells for; the rest set the scene until the person
 * says otherwise, which they can do when they place it.
 */
export const ROOM_FINDING_DIRECTION: Record<RoomFindingKind, InquiryEvidence['direction']> = {
  assumption: 'contextualizes',
  challenge: 'challenges',
  boundary: 'contextualizes',
  answer: 'supports',
  question: 'contextualizes',
};

export const ROOM_FINDING_TEXT_LIMIT = 1000;
export const ROOM_FINDING_PROMPT_LIMIT = 500;
export const ROOM_FINDING_GAME_LIMIT = 120;
export const ROOM_FINDING_ROUND_LIMIT = 6000;

export interface RoomFinding {
  id: string;
  form: 'finding';
  kind: RoomFindingKind;
  /** What the person wrote. */
  text: string;
  /** The card's own question, so the line still reads months later. */
  prompt: string;
  /** Which game or round it came from. */
  game: string;
  /** The record the card was about, where it had one. */
  source?: CollectionReference;
  /** The kept line this one answers. */
  answers?: string;
  /** The round it came out of, so the board can be laid out again. Only its own game reads it. */
  round?: string;
  /** That record's title at the time, so a renamed record still reads. */
  anchor?: string;
  recordRevision?: number;
  dateCreated?: string;
  dateUpdated?: string;
}

/** The line that closes an earlier copy of a round kept again. */
export const KEPT_AGAIN = 'Kept again in new words';
/** The room's wall holds four notes. A date moved or an old copy closed is housekeeping, not something to pin up. */
export function wallFindings(findings: readonly RoomFinding[]): RoomFinding[] {
  const replaced = new Set(findings.filter((finding) => finding.answers && finding.text.startsWith(KEPT_AGAIN)).map((finding) => finding.answers));
  // Words put right after they were kept leave an older line behind. Only the newest goes up.
  const heard = (finding: RoomFinding) => finding.answers && /^(Heard back\.|Looking back: |Looked back\.|(It happened|It didn’t happen|Can’t tell)\. I’d said |(It came back|It came back less|It hasn’t come back|I didn’t try it)\.)/.test(finding.text);
  const outdated = (finding: RoomFinding) => heard(finding) && findings.some((other) => heard(other) && other.answers === finding.answers && (other.dateCreated || '') > (finding.dateCreated || ''));
  return findings.filter((finding) => !replaced.has(finding.id) && !outdated(finding) && !(finding.answers && new RegExp(`^(${KEPT_AGAIN}|Left unasked\\.|Set aside unanswered\\.|Not yet\\. I’ll |Shown on its Work\\.|No longer shown on its Work\\.)`).test(finding.text)));
}

export function isRoomFinding(record: { form?: unknown }): record is RoomFinding {
  return record.form === 'finding';
}

/** Where a kept finding came from, as one line on the evidence record. */
export function roomFindingOrigin(finding: Pick<RoomFinding, 'game' | 'anchor'>) {
  return finding.anchor ? `Thinking Room · ${finding.game} · ${finding.anchor}` : `Thinking Room · ${finding.game}`;
}

/** A kept finding as a draft evidence record, ready for the person to review. */
export function roomFindingEvidence(finding: RoomFinding): Omit<InquiryEvidence, 'id' | 'date'> {
  return {
    claim: finding.text.trim(),
    type: finding.kind === 'challenge' || finding.kind === 'boundary' ? 'counterexample' : 'personal observation',
    direction: ROOM_FINDING_DIRECTION[finding.kind],
    strength: 'moderate',
    reliability: 'moderate',
    candidateId: '',
    origin: roomFindingOrigin(finding),
    notes: finding.prompt.trim(),
  };
}
