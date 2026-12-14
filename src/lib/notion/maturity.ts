/**
 * Collection-specific development criteria (spec §6).
 *
 * "Development" measures how completely a record has been worked through. It is
 * deliberately NOT a measure of truth, evidence strength or endorsement — a
 * fully developed position can still be one the user rejects. Endorsement is a
 * separate property the user controls.
 */

import type { Concept, Practice, Question, VaultEntry } from '@/lib/types';
import { inquiryCandidateCount, inquiryHasRecordedObjection } from '@/lib/inquiry-state';
import { isRepeatablePractice } from '@/lib/workflow-integrity';
import type { NotionCollection, NotionStage } from './types';

export interface MaturityCriterion {
  key: string;
  label: string;
  met: boolean;
}

export interface MaturityAssessment {
  collection: NotionCollection;
  criteria: MaturityCriterion[];
  /** 0–100, the share of criteria met, rounded. */
  development: number;
  /** True once every criterion is met. */
  reviewReady: boolean;
  /** The criteria still outstanding, for display. */
  gaps: string[];
}

const filled = (value?: string | null) => Boolean(value && value.trim());
const anyFilled = (values?: readonly (string | undefined)[] | null) =>
  Boolean(values?.some((value) => filled(value)));

function assess(collection: NotionCollection, criteria: MaturityCriterion[]): MaturityAssessment {
  const met = criteria.filter((criterion) => criterion.met).length;
  return {
    collection,
    criteria,
    development: criteria.length ? Math.round((met / criteria.length) * 100) : 0,
    reviewReady: criteria.length > 0 && met === criteria.length,
    gaps: criteria.filter((criterion) => !criterion.met).map((criterion) => criterion.label),
  };
}

/** Clarity, definition, documentation, source quality. */
export function conceptMaturity(concept: Concept): MaturityAssessment {
  return assess('concepts', [
    { key: 'definition', label: 'a written definition', met: filled(concept.description) },
    {
      key: 'boundary',
      label: 'boundaries — examples and what it is not',
      met: anyFilled(concept.examples) && (anyFilled(concept.counterexamples) || anyFilled(concept.notSameAs)),
    },
    { key: 'sources', label: 'at least one source', met: Boolean(concept.sourceIds?.length) },
    { key: 'connections', label: 'a link to another concept', met: Boolean(concept.links?.length) },
  ]);
}

/** Investigation, competing explanations, documented conclusion, unresolved limitations. */
export function inquiryMaturity(question: Question): MaturityAssessment {
  return assess('inquiries', [
    { key: 'stakes', label: 'why the question matters', met: filled(question.whyItMatters) },
    {
      key: 'investigation',
      label: 'evidence gathered',
      met: Boolean(question.sourceIds?.length || question.evidenceIds?.length || question.evidenceRecords?.length),
    },
    { key: 'competing', label: 'more than one candidate answer', met: inquiryCandidateCount(question) > 1 },
    { key: 'objection', label: 'a recorded objection', met: inquiryHasRecordedObjection(question) },
    {
      key: 'conclusion',
      label: 'a documented conclusion',
      met: filled(question.answer) && filled(question.resolutionSummary),
    },
    {
      key: 'limitations',
      label: 'remaining uncertainty named',
      met: filled(question.uncertainty) || anyFilled(question.assumptions),
    },
  ]);
}

/** Evidence, assumptions, logical reasoning, strongest counterarguments. */
export function positionMaturity(position: VaultEntry): MaturityAssessment {
  return assess('positions', [
    { key: 'claim', label: 'a stated claim', met: filled(position.statement) },
    {
      key: 'evidence',
      label: 'supporting evidence',
      met: anyFilled(position.evidenceFor) || Boolean(position.sourceIds?.length),
    },
    { key: 'assumptions', label: 'assumptions named', met: anyFilled(position.assumptions) },
    { key: 'reasoning', label: 'reasoning written out', met: filled(position.rationale) || filled(position.confidenceReasoning) },
    {
      key: 'counterargument',
      label: 'the strongest counterargument',
      met: anyFilled(position.evidenceAgainst),
    },
    {
      key: 'falsification',
      label: 'what would change your mind',
      met: filled(position.falsification),
    },
  ]);
}

/** Testing protocol, sufficient observations, documented outcomes, reflection. */
export function practiceMaturity(practice: Practice): MaturityAssessment {
  const observations = (practice.logs?.length || 0) + (practice.logDates?.length || 0);
  const repeatable = isRepeatablePractice(practice.type);
  return assess('practices', [
    {
      key: 'protocol',
      label: 'a testing protocol',
      met: repeatable ? filled(practice.action) : filled(practice.action) && filled(practice.observationMethod),
    },
    {
      key: 'basis',
      label: 'an intellectual basis',
      met: filled(practice.intellectualBasis) || Boolean(practice.positionIds?.length || practice.questionIds?.length),
    },
    { key: 'observations', label: 'enough observations recorded', met: observations >= 3 },
    { key: 'outcome', label: 'a documented outcome', met: filled(practice.observedOutcome) || filled(practice.conclusion?.whatHappened) },
    {
      key: 'reflection',
      label: 'reflection on what it changed',
      met: filled(practice.interpretation) || filled(practice.effectOnPosition) || filled(practice.conclusion?.intellectualChange),
    },
    {
      key: 'alternative',
      label: 'an alternative explanation considered',
      met: filled(practice.alternativeExplanation) || filled(practice.conclusion?.alternativeExplanation),
    },
  ]);
}

/**
 * Evolution rows record a revision that already happened. They are complete
 * when both sides of the change and its reason are present.
 */
export function evolutionMaturity(entry: { previous?: string; revised?: string; reason?: string; date?: string }): MaturityAssessment {
  return assess('evolution', [
    { key: 'previous', label: 'the previous position', met: filled(entry.previous) },
    { key: 'revised', label: 'the revised position', met: filled(entry.revised) },
    { key: 'reason', label: 'why it changed', met: filled(entry.reason) },
    { key: 'date', label: 'a decision date', met: filled(entry.date) },
  ]);
}

/**
 * Stage follows development, except that a record the user has already reviewed
 * stays Reviewed. Stage is a workflow marker, not a verdict on the content.
 */
export function stageFor(assessment: MaturityAssessment, alreadyReviewed = false): NotionStage {
  if (alreadyReviewed) return 'Reviewed';
  if (assessment.reviewReady) return 'Review ready';
  if (assessment.development >= 40) return 'Developing';
  return 'Draft';
}

/** A one-line explanation of why an item is or is not ready, for the review record. */
export function maturitySummary(assessment: MaturityAssessment) {
  if (assessment.reviewReady) {
    return `Every development criterion is met (${assessment.criteria.map((criterion) => criterion.label).join('; ')}).`;
  }
  return `Still missing: ${assessment.gaps.join('; ')}.`;
}
