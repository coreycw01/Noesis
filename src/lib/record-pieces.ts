import { annotationGameCards } from './annotation-game';
import type { Concept, Draft, Media, Practice, Question, VaultEntry } from './types';

/**
 * What a person has already written on their saved items, as pieces an
 * instrument can pick up. Every box on a record keeps the job it had there: a
 * challenge written on a Position arrives in the Thinking Room as a challenge.
 *
 * One list for every instrument, so none of them has to guess what a field
 * means, and the AI is told the same names the person sees.
 */
export type PieceRole = 'claim' | 'support' | 'evidence' | 'assumption' | 'challenge' | 'missing' | 'follows' | 'test' | 'example' | 'result' | 'passage' | 'note';

export const PIECE_ROLE_LABELS: Record<PieceRole, string> = {
  claim: 'Claim',
  support: 'Support',
  evidence: 'Evidence',
  assumption: 'Assumption',
  challenge: 'Challenge',
  missing: 'Missing evidence',
  follows: 'What follows',
  test: 'What would change it',
  example: 'Example',
  result: 'What happened',
  passage: 'Passage',
  note: 'Note',
};

export type PieceRecordType = 'position' | 'inquiry' | 'concept' | 'practice' | 'work' | 'source' | 'annotation';
export interface RecordPiece { id: string; role: PieceRole; text: string }
export interface PieceRecord {
  key: string;
  type: PieceRecordType;
  id: string;
  title: string;
  /** The source an annotation was taken from. */
  parent?: string;
  pieces: RecordPiece[];
  /** Keys of the records this one is linked to, in either direction. */
  linked: string[];
}

export const PIECE_RECORD_LABELS: Record<PieceRecordType, string> = {
  position: 'Position', inquiry: 'Inquiry', concept: 'Concept', practice: 'Practice', work: 'Work', source: 'Source', annotation: 'Annotation',
};

type Entry = [PieceRole, string | undefined | null | ReadonlyArray<string | undefined>];

function pieces(entries: Entry[]): RecordPiece[] {
  const seen = new Set<string>();
  return entries.flatMap(([role, value]) => (Array.isArray(value) ? value : [value]).flatMap((item: unknown) => {
    const text = typeof item === 'string' ? item.trim() : '';
    const key = text.toLowerCase();
    if (!text || seen.has(key)) return [];
    seen.add(key);
    return [{ role, text }];
  })).map((piece, index) => ({ ...piece, id: `${piece.role}-${index}` }));
}

const keys = (type: PieceRecordType, ids?: readonly string[]) => (ids || []).filter(Boolean).map((id) => `${type}:${id}`);

export function positionPieces(position: VaultEntry): RecordPiece[] {
  return pieces([
    ['claim', position.statement],
    ['support', position.rationale],
    ['evidence', position.evidenceFor],
    ['assumption', position.assumptions],
    ['challenge', position.evidenceAgainst],
    ['missing', position.missingEvidence],
    ['test', position.falsification],
    ['follows', [...(position.consequences || []), ...(position.applications || [])]],
    ['note', [position.description, position.confidenceReasoning]],
  ]);
}

export function inquiryPieces(inquiry: Question): RecordPiece[] {
  const evidence = inquiry.evidenceRecords || [];
  const claims = (direction: string) => evidence.filter((item) => item.direction === direction).map((item) => item.claim);
  const answers = inquiry.candidateAnswers || [];
  return pieces([
    ['claim', [inquiry.answer, ...answers.map((item) => item.statement), inquiry.currentIntuition]],
    ['support', answers.map((item) => item.support)],
    ['evidence', claims('supports')],
    ['assumption', inquiry.assumptions],
    ['challenge', [...answers.map((item) => item.objection), ...claims('challenges')]],
    ['follows', answers.map((item) => item.consequence)],
    ['note', [inquiry.whyItMatters, inquiry.uncertainty, ...claims('contextualizes')]],
  ]);
}

export function conceptPieces(concept: Concept): RecordPiece[] {
  const why = (text: string) => concept.caseReasons?.[text]?.trim() ? `${text} (${concept.caseReasons[text].trim()})` : text;
  return pieces([
    ['claim', concept.description],
    ['example', (concept.examples || []).map(why)],
    ['challenge', (concept.counterexamples || []).map(why)],
    ['note', [concept.broaderDefinition, ...(concept.edgeCases || []).map(why)]],
  ]);
}

export function practicePieces(practice: Practice): RecordPiece[] {
  return pieces([
    ['claim', practice.hypothesis],
    ['support', practice.intellectualBasis],
    ['follows', practice.expectedOutcome],
    ['result', [practice.conclusion?.whatHappened, practice.observedOutcome, practice.interpretation]],
    ['challenge', [practice.conclusion?.alternativeExplanation, practice.alternativeExplanation]],
  ]);
}

export function workPieces(work: Draft): RecordPiece[] {
  const argument = work.argumentSkeleton;
  return pieces([
    ['claim', [argument?.centralClaim, argument?.conclusion]],
    ['support', argument?.supportingClaims],
    ['evidence', argument?.evidence],
    ['challenge', argument?.objections],
    ['example', argument?.examples],
    ['follows', argument?.implications],
    ['note', argument?.responses],
  ]);
}

const ANNOTATION_ROLE: Record<string, PieceRole> = { evidence: 'evidence', objection: 'challenge', claim: 'claim' };

export function sourcePieces(source: Media): RecordPiece[] {
  const after = source.capture?.after;
  return pieces([
    ['claim', after?.coreArgument],
    ['support', after?.strongestArgument],
    ['challenge', after?.weakestArgument],
    ...(source.annotations || []).flatMap((note): Entry[] => [
      [ANNOTATION_ROLE[note.consequenceKind || ''] || 'note', note.text],
      ['note', note.consequenceNote],
    ]),
  ]);
}

/**
 * A saved passage on its own, for the instruments that start from the exact
 * words. Kept apart from `pieceRecords`, where it arrives inside its source.
 */
export function annotationRecords(media: readonly Media[]): PieceRecord[] {
  return annotationGameCards([...media]).map((note) => ({
    key: annotationRecordKey(note.source.id, note.id), type: 'annotation' as const, id: note.id, parent: note.source.id,
    title: note.text.trim().length > 90 ? `${note.text.trim().slice(0, 89)}…` : note.text.trim(),
    pieces: pieces([
      ['claim', note.consequenceNote],
      ['passage', note.text],
      ['note', [note.context, note.savedReason, note.answer]],
    ]),
    linked: [`source:${note.source.id}`],
  }));
}
export const annotationRecordKey = (sourceId: string, id: string) => `annotation:${sourceId}:${id}`;

export interface PieceWorkspace {
  positions: readonly VaultEntry[];
  inquiries: readonly Question[];
  media: readonly Media[];
  concepts?: readonly Concept[];
  practices?: readonly Practice[];
  works?: readonly Draft[];
}

/** Every saved item that has something written on it, with links read both ways. */
export function pieceRecords(workspace: PieceWorkspace): PieceRecord[] {
  const record = (type: PieceRecordType, id: string, title: string, list: RecordPiece[], linked: string[] = []): PieceRecord =>
    ({ key: `${type}:${id}`, type, id, title: title.trim() || 'Untitled', pieces: list, linked });
  const records = [
    ...workspace.positions.filter((item) => !['abandoned', 'rejected'].includes(item.status)).map((item) => record('position', item.id, item.title, positionPieces(item),
      [...keys('source', item.sourceIds), ...keys('concept', item.conceptIds), ...keys('inquiry', item.sourceInquiryId ? [item.sourceInquiryId] : [])])),
    ...workspace.inquiries.filter((item) => !['archived', 'abandoned'].includes(item.status)).map((item) => record('inquiry', item.id, item.text, inquiryPieces(item),
      [...keys('source', item.sourceIds), ...keys('concept', item.conceptIds), ...keys('position', item.beliefIds), ...keys('practice', item.practiceIds)])),
    ...(workspace.practices || []).map((item) => record('practice', item.id, item.title, practicePieces(item),
      [...keys('position', item.positionIds), ...keys('source', item.sourceIds), ...keys('inquiry', item.questionIds)])),
    ...(workspace.works || []).map((item) => record('work', item.id, item.title, workPieces(item))),
    ...(workspace.concepts || []).map((item) => record('concept', item.id, item.name, conceptPieces(item))),
    ...workspace.media.map((item) => record('source', item.id, item.title, sourcePieces(item))),
  ].filter((item) => item.pieces.length);
  const byKey = new Map(records.map((item) => [item.key, item]));
  const links = new Map(records.map((item) => [item.key, new Set<string>()]));
  for (const item of records) for (const other of item.linked) {
    if (!byKey.has(other) || other === item.key) continue;
    links.get(item.key)!.add(other);
    links.get(other)!.add(item.key);
  }
  return records.map((item) => ({ ...item, linked: [...links.get(item.key)!] }));
}

/** The same names the person sees, as lines for Ask Noesis. */
export const pieceLines = (record: Pick<PieceRecord, 'pieces'>) =>
  record.pieces.map((piece) => `${PIECE_ROLE_LABELS[piece.role]}: ${piece.text}`);
