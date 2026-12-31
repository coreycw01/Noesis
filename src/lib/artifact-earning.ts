import type { ArtifactRecordType } from './artifacts';
import { countWords } from './caliper-steps';
import { isInquiryClosed, inquiryCanCompare, inquiryWeighedCount } from './inquiry-state';
import { resolvePositionGrounds } from './position-grounds';
import { isPracticeConcluded, practiceLogDates } from './practice-state';
import { plainTextFromHtml } from './html-entities';
import type { Annotation, Concept, Draft, Media, PhilosophicalLink, Practice, Question, VaultEntry } from './types';

/* A figure is earned. Any record may be put in an Artifact, but its part stays
   a dashed outline with an unlit star until the record itself has been worked
   on. Nothing new is stored: each rule reads what the record already holds, so
   a part lights by itself, in every Artifact that has it, once the work is done. */

/** What lights a part, said as something to do. */
export const EARNED_BY: Record<ArtifactRecordType, string> = {
  concept: 'define it, then add an example or a relation',
  inquiry: 'weigh evidence on two answers, or resolve it',
  position: 'record a reason for or against it',
  practice: 'check in on three days, or finish it',
  source: 'make an annotation in it',
  work: 'write 100 words, or finish it',
  annotation: 'connect it to your thinking',
};

const some = (values?: readonly string[]) => Boolean(values?.some((value) => value.trim()));

export const conceptEarned = (concept: Concept) => Boolean(concept.description?.trim() || concept.broaderDefinition?.trim())
  && [concept.examples, concept.counterexamples, concept.edgeCases, concept.notSameAs, concept.opposedTo, concept.links].some(some);

export const inquiryEarned = (question: Question) => isInquiryClosed(question) || (inquiryCanCompare(question) && inquiryWeighedCount(question) > 0);

export function positionEarned(position: VaultEntry, links: readonly PhilosophicalLink[]) {
  const { supportCount, challengeCount } = resolvePositionGrounds(position, links);
  return supportCount + challengeCount > 0;
}

export const practiceEarned = (practice: Practice) => isPracticeConcluded(practice) || practiceLogDates(practice).length >= 3;

export const sourceEarned = (source: Pick<Media, 'annotations'>) => Boolean(source.annotations?.length);

/** A recording or a drawing has no words, so having one is the work. */
export const workEarned = (work: Draft) => ['complete', 'final', 'published'].includes(work.status)
  || Boolean(work.durationSeconds || work.canvasData || work.canvasAsset || work.drawingState)
  || [work.body || work.draftContent || work.finalContent, ...(work.documentPages ?? []).map(({ content }) => content)]
    .reduce((count, text) => count + countWords(plainTextFromHtml(text ?? '')), 0) >= 100;

export const annotationEarned = (annotation: Annotation) => ['connected', 'questioned', 'used_in_position', 'promoted'].includes(annotation.philosophyStatus ?? '')
  || Boolean(annotation.marks?.length || annotation.createdPositionId || annotation.createdInquiryId || annotation.linkedPositionIds?.length || annotation.consequenceNote?.trim());
