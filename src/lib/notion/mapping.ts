/**
 * Mapping between Noesis records and Notion database rows.
 *
 * Two rules govern everything here:
 *  - User-authored text is carried verbatim into `userWords`. It is never
 *    rewritten, summarized or merged with model output (spec §11, test 11).
 *  - Model output goes to `aiAnalysis` and nowhere else, so the two stay
 *    separable on both sides of the sync.
 */

import type { Concept, Practice, PositionVersionRecord, Question, VaultEntry } from '@/lib/types';
import { viewToPath } from '@/lib/noesis-routes';
import {
  conceptMaturity,
  evolutionMaturity,
  inquiryMaturity,
  type MaturityAssessment,
  positionMaturity,
  practiceMaturity,
  stageFor,
} from './maturity';
import { PROPERTY_TEXT_BUDGET, splitForProperty } from './properties';
import type { NotionCollection, NotionEndorsement, NotionRecordFields } from './types';

const list = (values?: readonly (string | undefined)[] | null) =>
  (values || []).map((value) => (value || '').trim()).filter(Boolean).join('\n\n');

const text = (value?: string | null) => (value || '').trim();

export interface MappingContext {
  /** Origin of the Noesis deployment, e.g. https://noesis-0--project.hosted.app */
  appOrigin: string;
  workspaceId: string;
}

function deepLink(origin: string, path: string) {
  // next.config.ts sets trailingSlash: true.
  const normalized = path.endsWith('/') ? path : `${path}/`;
  try {
    return new URL(normalized, origin).toString();
  } catch {
    return '';
  }
}

/**
 * Endorsement is the user's own stance and is never inferred from maturity.
 * The mapper only carries across a stance the record already records
 * explicitly; everything else stays "Exploring" until the user says otherwise.
 */
function endorsementFromPosition(position: VaultEntry): NotionEndorsement {
  switch (position.status) {
    case 'rejected':
    case 'abandoned':
    case 'replaced':
      return 'Rejected';
    case 'suspended':
      return 'Deferred';
    case 'defended':
    case 'active':
      return 'Endorsed';
    case 'contested':
    case 'challenged':
    case 'unstable':
      return 'Testing';
    default:
      return 'Exploring';
  }
}

function overflowFrom(entries: Array<{ heading: string; value: string }>) {
  const overflow: Array<{ heading: string; body: string }> = [];
  const specific: Record<string, string> = {};
  for (const entry of entries) {
    const split = splitForProperty(entry.value, PROPERTY_TEXT_BUDGET);
    specific[entry.heading] = split.head;
    if (split.overflow) overflow.push({ heading: entry.heading, body: split.overflow });
  }
  return { specific, overflow };
}

function base(
  name: string,
  assessment: MaturityAssessment,
  options: {
    endorsement: NotionEndorsement;
    sourceUrl: string;
    userWords: string;
    aiAnalysis: string;
    alreadyReviewed?: boolean;
    highPriority?: boolean;
  },
) {
  const userSplit = splitForProperty(options.userWords);
  const aiSplit = splitForProperty(options.aiAnalysis);
  return {
    name: name || 'Untitled',
    stage: stageFor(assessment, options.alreadyReviewed),
    endorsement: options.endorsement,
    development: assessment.development,
    reviewPriority: (options.highPriority || assessment.reviewReady ? 'High' : 'Normal') as 'High' | 'Normal',
    sourceUrl: options.sourceUrl,
    userWords: userSplit.head,
    aiAnalysis: aiSplit.head,
    extraOverflow: [
      ...(userSplit.overflow ? [{ heading: 'User words (continued)', body: userSplit.overflow }] : []),
      ...(aiSplit.overflow ? [{ heading: 'AI analysis (continued)', body: aiSplit.overflow }] : []),
    ],
  };
}

export function mapConcept(concept: Concept, context: MappingContext): NotionRecordFields {
  const assessment = conceptMaturity(concept);
  const { specific, overflow } = overflowFrom([{ heading: 'Definition', value: text(concept.description) }]);
  const common = base(concept.name, assessment, {
    endorsement: concept.philosophyStatus === 'core' ? 'Endorsed' : 'Exploring',
    sourceUrl: deepLink(context.appOrigin, viewToPath('concepts', { conceptId: concept.id })),
    userWords: list([
      ...(concept.examples || []).map((item) => `Example: ${item}`),
      ...(concept.counterexamples || []).map((item) => `Not an example: ${item}`),
      ...(concept.edgeCases || []).map((item) => `Edge case: ${item}`),
    ]),
    aiAnalysis: text(concept.boundaryReview),
    alreadyReviewed: concept.atlasReviewStatus === 'confirmed',
  });
  const { extraOverflow, ...fields } = common;
  const broader = text(concept.broaderDefinition);
  return { ...fields, specific, overflow: [...overflow, ...(broader ? [{ heading: 'Broader definition', body: broader }] : []), ...extraOverflow] };
}

export function mapInquiry(question: Question, context: MappingContext): NotionRecordFields {
  const assessment = inquiryMaturity(question);
  const { specific, overflow } = overflowFrom([
    { heading: 'Question', value: text(question.text) },
    { heading: 'Conclusion', value: text(question.resolutionSummary) || text(question.answer) },
  ]);
  const common = base(text(question.text).slice(0, 120) || 'Untitled inquiry', assessment, {
    endorsement: question.status === 'resolved' || question.status === 'answered' ? 'Endorsed' : 'Exploring',
    sourceUrl: deepLink(context.appOrigin, viewToPath('questions', { questionId: question.id })),
    userWords: list([
      question.whyItMatters && `Why it matters: ${question.whyItMatters}`,
      question.currentIntuition && `Current view: ${question.currentIntuition}`,
      question.uncertainty && `Remaining uncertainty: ${question.uncertainty}`,
      ...(question.assumptions || []).map((item) => `Assumption: ${item}`),
      ...(question.candidateAnswers || []).map((candidate) =>
        `Candidate answer: ${candidate.statement}${candidate.objection ? `\nObjection: ${candidate.objection}` : ''}`),
    ]),
    aiAnalysis: list((question.investigationNotes || [])
      .filter((note) => note.origin === 'ai-assisted')
      .map((note) => `${note.title ? `${note.title}: ` : ''}${note.text}`)),
    alreadyReviewed: question.status === 'resolved',
  });
  const { extraOverflow, ...fields } = common;
  return { ...fields, specific, overflow: [...overflow, ...extraOverflow] };
}

export function mapPosition(position: VaultEntry, context: MappingContext): NotionRecordFields {
  const assessment = positionMaturity(position);
  const { specific, overflow } = overflowFrom([
    { heading: 'Claim', value: text(position.statement) },
    { heading: 'Evidence', value: list(position.evidenceFor) },
    {
      heading: 'Challenges',
      value: list([
        ...(position.evidenceAgainst || []),
        ...(position.assumptions || []).map((item) => `Assumption: ${item}`),
        position.falsification && `What would change my mind: ${position.falsification}`,
      ]),
    },
  ]);
  const common = base(position.title, assessment, {
    endorsement: endorsementFromPosition(position),
    sourceUrl: deepLink(context.appOrigin, viewToPath('vault', { positionId: position.id })),
    userWords: list([
      position.description,
      position.rationale && `Reasoning: ${position.rationale}`,
      position.confidenceReasoning && `Confidence reasoning: ${position.confidenceReasoning}`,
    ]),
    aiAnalysis: '',
    alreadyReviewed: position.status === 'defended',
    // A position under challenge deserves attention whether or not it is complete (spec §7).
    highPriority: ['contested', 'challenged', 'unstable'].includes(position.status),
  });
  const { extraOverflow, ...fields } = common;
  return { ...fields, specific, overflow: [...overflow, ...extraOverflow] };
}

export function mapPractice(practice: Practice, context: MappingContext): NotionRecordFields {
  const assessment = practiceMaturity(practice);
  const { specific, overflow } = overflowFrom([
    {
      heading: 'Protocol',
      value: list([
        practice.hypothesis && `Hypothesis: ${practice.hypothesis}`,
        practice.action && `Action: ${practice.action}`,
        practice.observationMethod && `Observation: ${practice.observationMethod}`,
        practice.expectedOutcome && `Expected: ${practice.expectedOutcome}`,
      ]),
    },
    {
      heading: 'Outcomes',
      value: list([
        practice.observedOutcome,
        practice.conclusion?.whatHappened,
        practice.interpretation && `Interpretation: ${practice.interpretation}`,
        practice.effectOnPosition && `Effect on position: ${practice.effectOnPosition}`,
        practice.alternativeExplanation && `Alternative explanation: ${practice.alternativeExplanation}`,
      ]),
    },
  ]);
  const common = base(practice.title, assessment, {
    endorsement: practice.status === 'integrated' ? 'Endorsed'
      : practice.status === 'abandoned' ? 'Rejected'
      : practice.status === 'active' ? 'Testing'
      : 'Exploring',
    sourceUrl: deepLink(context.appOrigin, viewToPath('labs', { practiceId: practice.id })),
    userWords: list([practice.description, practice.intellectualBasis, practice.notes]),
    aiAnalysis: text(practice.aiOutcomeReview),
    alreadyReviewed: practice.status === 'concluded' || practice.status === 'integrated',
  });
  const { extraOverflow, ...fields } = common;
  return { ...fields, specific, overflow: [...overflow, ...extraOverflow] };
}

/**
 * Evolution rows come from reviewed revisions, not the activity timeline.
 *
 * A PositionVersionRecord is a *snapshot* of the position at one point, not a
 * before/after pair: `description` is how the position read at that version.
 * The revised side therefore comes from the next snapshot in date order, or
 * from the position's current statement when this is the most recent one. The
 * caller resolves that and passes it in; this mapper does not guess.
 */
export interface EvolutionEntry {
  version: PositionVersionRecord;
  /** The next snapshot's description, or the position's current statement. */
  revisedStatement: string;
  positionTitle: string;
}

export function mapEvolution(entry: EvolutionEntry, context: MappingContext): NotionRecordFields {
  const previous = text(entry.version.description);
  const revised = text(entry.revisedStatement);
  const reason = text(entry.version.reason);
  const decisionDate = text(entry.version.date);
  const assessment = evolutionMaturity({ previous, revised, reason, date: decisionDate });
  const { specific, overflow } = overflowFrom([
    { heading: 'Previous position', value: previous },
    { heading: 'Revised position', value: revised },
  ]);
  const common = base(
    entry.positionTitle ? `${entry.positionTitle} — revision` : 'Position revision',
    assessment,
    {
      // Evolution records a change the user already made; it is history, not a
      // claim awaiting endorsement.
      endorsement: 'Endorsed',
      sourceUrl: deepLink(context.appOrigin, viewToPath('evolution')),
      userWords: reason,
      aiAnalysis: '',
      alreadyReviewed: true,
    },
  );
  const { extraOverflow, ...fields } = common;
  return {
    ...fields,
    specific,
    decisionDate: decisionDate ? decisionDate.slice(0, 10) : undefined,
    overflow: [...overflow, ...extraOverflow],
  };
}

/** Stable, order-independent hash of the mapped fields. Drives change detection. */
export async function contentHash(fields: NotionRecordFields): Promise<string> {
  const canonical = JSON.stringify({
    name: fields.name,
    specific: Object.fromEntries(Object.entries(fields.specific).sort(([a], [b]) => a.localeCompare(b))),
    stage: fields.stage,
    endorsement: fields.endorsement,
    development: fields.development,
    reviewPriority: fields.reviewPriority,
    sourceUrl: fields.sourceUrl,
    userWords: fields.userWords,
    aiAnalysis: fields.aiAnalysis,
    decisionDate: fields.decisionDate ?? null,
    overflow: fields.overflow ?? [],
  });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const COLLECTION_LABELS: Record<NotionCollection, string> = {
  concepts: 'Concepts',
  inquiries: 'Inquiries',
  positions: 'Positions',
  practices: 'Practices',
  evolution: 'Evolution',
};
