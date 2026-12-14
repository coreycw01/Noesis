/**
 * Inbound import: turning a row created in Notion into a Noesis record.
 *
 * Until now synchronization ran one way. `syncCollection` iterates records read
 * from Firestore, and the only Notion read is a duplicate check filtered to a
 * Noesis ID the app already holds, so a row written in Notion by a person or an
 * assistant was never enumerated at all.
 *
 * What makes the round trip safe is identity assignment. A row created outside
 * Noesis has no Noesis ID. On import, Noesis mints one and writes it back into
 * the row, which converts it into an ordinary linked record: every later pass
 * finds it through the existing duplicate check and no second copy is created.
 *
 * Nothing here writes anywhere. It decides what an import *would* be, so the
 * decision is testable without Notion or Firestore, and so the user can be
 * shown the consequence before it happens.
 */

import type { Question } from '../types';
import type {
  NotionCollection,
  NotionEndorsement,
  NotionReviewItem,
  NotionStage,
} from './types';
import { dedupeKeyFor } from './attention';

/** A candidate answer as it stands in the Notion Candidate Answers database. */
export interface DiscoveredAnswer {
  notionPageId: string;
  statement: string;
  confidence?: number;
  support?: string;
  objection?: string;
  consequence?: string;
}

/** A Notion row carrying no Noesis ID, read but not yet imported. */
export interface DiscoveredRow {
  collection: NotionCollection;
  notionPageId: string;
  notionUrl: string;
  title: string;
  question: string;
  conclusion: string;
  userWords: string;
  aiAnalysis: string;
  stage: NotionStage;
  endorsement: NotionEndorsement;
  lastEditedTime: string;
  candidateAnswers: DiscoveredAnswer[];
}

export type ImportRefusal = 'not_importable_collection' | 'no_question_text';

export interface ImportCheck {
  importable: boolean;
  refusal?: ImportRefusal;
  /** Why, in words the user reads in the Attention Center. */
  explanation?: string;
}

/**
 * Only inquiries import today.
 *
 * The other collections are projections of records whose Noesis shape carries
 * structure the Notion row does not have — a position's evidence and challenge
 * lists, an evolution entry's version chain. Importing one of those would mean
 * inventing that structure, so they stay export-only until each has a mapping
 * of its own rather than a guess.
 */
export const IMPORTABLE_COLLECTIONS: readonly NotionCollection[] = ['inquiries'];

export function checkImportable(row: DiscoveredRow): ImportCheck {
  if (!IMPORTABLE_COLLECTIONS.includes(row.collection)) {
    return {
      importable: false,
      refusal: 'not_importable_collection',
      explanation: `Rows created in Notion are not imported for ${row.collection} yet, because the Noesis record holds structure this row does not carry.`,
    };
  }
  if (!questionTextOf(row)) {
    return {
      importable: false,
      refusal: 'no_question_text',
      explanation: 'This row has neither a Question property nor a title, so there is nothing to import as an inquiry.',
    };
  }
  return { importable: true };
}

/** The Question property, falling back to the title, which is often the same. */
export function questionTextOf(row: DiscoveredRow) {
  return (row.question || row.title).trim();
}

/**
 * Where a Notion row's Stage lands in Noesis.
 *
 * Deliberately conservative at the top end: `Reviewed` in Notion becomes
 * `comparing_answers`, not `answered`. An assistant marking a row reviewed is
 * not the user concluding an inquiry, and importing it as answered would put
 * words in their mouth. The conclusion text still comes across.
 */
export function statusFromStage(stage: NotionStage): Question['status'] {
  switch (stage) {
    case 'Draft': return 'captured';
    case 'Developing': return 'clarifying';
    case 'Review ready': return 'gathering_evidence';
    case 'Reviewed': return 'comparing_answers';
    default: return 'captured';
  }
}

export interface ImportedQuestion {
  question: Omit<Question, 'id'>;
  /** Notion page ID → the candidate answer ID Noesis assigned it. */
  answerIds: Array<{ notionPageId: string; answerId: string }>;
}

/**
 * Builds the Noesis inquiry an import would create.
 *
 * The user's own words are carried across verbatim into an investigation note
 * marked `user`; model output from the row's AI analysis becomes a separate
 * note marked `ai-assisted`. They are never merged, because the whole point of
 * the separation elsewhere in the integration is that the user can always tell
 * which words are theirs.
 */
export function importedQuestion(
  row: DiscoveredRow,
  options: { now: string; newId: () => string; notionUrl?: string },
): ImportedQuestion {
  const answerIds: ImportedQuestion['answerIds'] = [];
  const candidateAnswers = row.candidateAnswers
    .filter((answer) => answer.statement.trim())
    .map((answer) => {
      const answerId = options.newId();
      answerIds.push({ notionPageId: answer.notionPageId, answerId });
      return {
        id: answerId,
        statement: answer.statement,
        ...(typeof answer.confidence === 'number' ? { confidence: answer.confidence } : {}),
        ...(answer.support ? { support: answer.support } : {}),
        ...(answer.objection ? { objection: answer.objection } : {}),
        ...(answer.consequence ? { consequence: answer.consequence } : {}),
      };
    });

  const investigationNotes: NonNullable<Question['investigationNotes']> = [];
  if (row.userWords.trim()) {
    investigationNotes.push({
      id: options.newId(),
      title: 'Imported from Notion',
      text: row.userWords,
      origin: 'user',
      date: options.now,
    });
  }
  if (row.aiAnalysis.trim()) {
    investigationNotes.push({
      id: options.newId(),
      title: 'Assistant analysis, imported from Notion',
      text: row.aiAnalysis,
      origin: 'ai-assisted',
      date: options.now,
    });
  }

  const question: Omit<Question, 'id'> = {
    text: questionTextOf(row),
    status: statusFromStage(row.stage),
    // An inquiry sits at the 'question' stage of the Noesis pipeline by
    // definition. Notion's Stage is a review state, not a pipeline stage, so it
    // maps onto `condition` instead — and only to flag that someone thinks it
    // is ready to look at, which is a claim about attention, not about truth.
    stage: 'question',
    ...(row.stage === 'Review ready' || row.stage === 'Reviewed'
      ? { condition: 'ready_for_review' as const }
      : {}),
    evidenceIds: [],
    conceptIds: [],
    type: 'manual',
    dateCreated: options.now,
    dateUpdated: options.now,
    ...(candidateAnswers.length ? { candidateAnswers } : {}),
    ...(investigationNotes.length ? { investigationNotes } : {}),
    ...(row.conclusion.trim() ? { resolutionSummary: row.conclusion } : {}),
  };

  return { question, answerIds };
}

type NewItem = Omit<NotionReviewItem, 'id' | 'createdAt' | 'updatedAt'>;

/**
 * Asks the user whether to import a row, rather than importing it.
 *
 * This is the gate: anything with write access to the Notion database can
 * create a row, so a row is a request, not an instruction. Approving it is what
 * makes it a Noesis record.
 */
export function importReview(input: {
  workspaceId: string;
  row: DiscoveredRow;
  check?: ImportCheck;
}): NewItem {
  const { row, workspaceId } = input;
  const check = input.check ?? checkImportable(row);
  const answers = row.candidateAnswers.filter((answer) => answer.statement.trim());

  // Paragraphs, not lines. Each entry is one block of the explanation and they
  // are joined with a blank line between them, so the Attention Center shows
  // separated paragraphs rather than one dense run of text. A paragraph is
  // written as a single string even when it is long: every '\n' inside one
  // becomes a visible break, which is how a sentence ends up split in half.
  // Only an absent optional block is dropped — the spacing is not optional.
  const paragraphs = check.importable
    ? [
      'A row in Notion carries no Noesis ID, so Noesis has never seen it.',
      [
        `Question: ${questionTextOf(row)}`,
        row.conclusion ? `Conclusion recorded in Notion: ${row.conclusion}` : '',
      ].filter(Boolean).join('\n'),
      answers.length
        ? `${answers.length} candidate ${answers.length === 1 ? 'answer' : 'answers'}:\n${answers
          .map((answer, index) => `  ${index + 1}. ${answer.statement}`)
          .join('\n')}`
        : 'No candidate answers are attached to this row.',
      'Approving creates the inquiry in Noesis and writes the identifier it is given back into the Notion row, so the two stay one record.',
    ]
    : [check.explanation || 'This row cannot be imported.'];

  const evidence = paragraphs.join('\n\n');

  return {
    reviewId: `import-${row.collection}-${row.notionPageId}`,
    workspaceId,
    kind: 'Import',
    priority: 'Normal',
    decision: 'Pending',
    name: `Import from Notion: ${questionTextOf(row).slice(0, 80) || row.title.slice(0, 80)}`,
    evidence,
    proposedChange: questionTextOf(row),
    sourceUrl: '',
    comparisonUrl: row.notionUrl,
    userDecision: '',
    decisionDate: '',
    notionPageId: row.notionPageId,
    // Keyed on the Notion page, not on the text: editing the question in Notion
    // should not produce a second pending import for the same row.
    dedupeKey: dedupeKeyFor({
      kind: 'Import',
      workspaceId,
      subject: `import:${row.collection}:${row.notionPageId}`,
    }),
  };
}
