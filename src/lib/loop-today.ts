/**
 * The loop, read against one day.
 *
 * Noesis's six stages are a cycle: you meet something, you say what it is,
 * you ask about it, you take a position, you act on it, you express it. The
 * desk shows which of them you worked in today.
 *
 * A stage lights from the history the app writes when you make or change
 * something: a new definition, a check-in, a revised page. Opening a record,
 * a blank new document and anything the assistant or the app did on its own
 * write nothing here, so they light nothing.
 */

import { localDateKey } from '@/lib/calendar';
import { thinkingHistoryDate } from '@/lib/evolution-history';
import type { ThinkingEvent } from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';

export type LoopStageKey = 'Notice' | 'Outline' | 'Examine' | 'Stand' | 'Implement' | 'Survey';

export const LOOP_TODAY_STAGES: readonly LoopStageKey[] = ['Notice', 'Outline', 'Examine', 'Stand', 'Implement', 'Survey'];

/** The tone token each stage paints with, matching NOESIS_NAV_SECTION_TONE. */
export const LOOP_TODAY_TONE: Record<LoopStageKey, string> = {
  Notice: 'encounter', Outline: 'outline', Examine: 'examine',
  Stand: 'claim', Implement: 'act', Survey: 'more',
};

/** One piece of work done today: what was done, to which record. */
export interface LoopDeed { stage: LoopStageKey; did: string; entityType: ThinkingEvent['entityType']; entityId: string; sourceId?: string; at: number }
export type LoopReading = { stage: LoopStageKey; deeds: LoopDeed[] };

/** Fields that change without anyone thinking: dates, places on a map, marks the app keeps. */
const HOUSEKEEPING = new Set(['dateUpdated', 'updatedAt', 'revision', 'x', 'y', 'stage', 'philosophyStatus', 'atlasReviewStatus', 'aiReviewHistory', 'lastOpenedAt', 'userId', 'conceptIds', 'progress']);

const DEEDS: Partial<Record<ThinkingEvent['entityType'], [LoopStageKey, Partial<Record<ThinkingEvent['eventType'], string>>]>> = {
  source: ['Notice', { source_created: 'Added', annotation_created: 'Annotated', source_distilled: 'Took notes on' }],
  annotation: ['Notice', { annotation_created: 'Noted', edited: 'Reworked' }],
  concept: ['Outline', { created: 'Named', concept_defined: 'Defined', concept_redefined: 'Redefined', edited: 'Worked on' }],
  inquiry: ['Examine', { question_created: 'Asked', question_promoted: 'Asked', question_resolved: 'Resolved', edited: 'Worked on' }],
  position: ['Stand', {
    position_created: 'Took a position:', position_formed: 'Took a position:', position_revised: 'Revised', revised: 'Revised', edited: 'Worked on',
    position_replaced: 'Replaced', position_abandoned: 'Let go of', evidence_added: 'Added grounds to', challenge_added: 'Challenged',
    stress_test_answered: 'Tested', confidence_changed: 'Reweighed',
  }],
  practice: ['Implement', { practice_created: 'Planned', practice_logged: 'Checked in on', practice_concluded: 'Concluded', edited: 'Worked on' }],
  work: ['Survey', { created: 'Started', work_created: 'Started', work_revised: 'Wrote in' }],
};

/** What an event says was done, or null when it is not the person's own work. */
export function loopDeed(event: ThinkingEvent): LoopDeed | null {
  const [stage, verbs] = DEEDS[event.entityType] ?? [];
  const did = verbs?.[event.eventType];
  if (!stage || !did || event.origin !== 'user') return null;
  if (event.eventType === 'edited' && event.changedFields?.length && event.changedFields.every((field) => HOUSEKEEPING.has(field))) return null;
  // A new document with nothing in it has only been opened.
  if (stage === 'Survey' && event.eventType !== 'work_revised' && !(Number(event.after?.contentLength) > 0)) return null;
  return { stage, did, entityType: event.entityType, entityId: event.entityId, sourceId: event.relatedEntityIds?.sourceIds?.[0], at: thinkingHistoryDate(event.createdAt) };
}

/** Always all six stages in loop order, each with the day's work in it: newest first, one line for a record. */
export function loopToday(events: readonly ThinkingEvent[], day: string): LoopReading[] {
  const deeds = events.flatMap((event) => loopDeed(event) ?? [])
    .filter(({ at }) => Number.isFinite(at) && localDateKey(new Date(at)) === day)
    .sort((a, b) => b.at - a.at);
  const seen = new Set<string>();
  const once = deeds.filter(({ stage, entityId }) => { const key = `${stage}:${entityId}`; return !seen.has(key) && seen.add(key); });
  return LOOP_TODAY_STAGES.map((stage) => ({ stage, deeds: once.filter((deed) => deed.stage === stage) }));
}

/** The latest work of the day, in any stage. */
export function loopLatest(readings: readonly LoopReading[]): LoopDeed | undefined {
  return readings.flatMap(({ deeds }) => deeds[0] ?? []).sort((a, b) => b.at - a.at)[0];
}

/** A first step in each stage, offered while it is still dark. */
export const LOOP_STAGE_INVITE: Record<LoopStageKey, string> = {
  Notice: 'Add a source or keep a line from one', Outline: 'Define a word you use', Examine: 'Open an inquiry or weigh an answer',
  Stand: 'Say what you believe, or test it', Implement: 'Check in on a practice', Survey: 'Write a few lines of a work',
};

/**
 * Where each stage of the loop lives, for the desk's ring. Typed against
 * NoesisView so a renamed route breaks here rather than at a click.
 */
export const LOOP_STAGE_VIEW: Record<LoopStageKey, NoesisView> = {
  Notice: 'library', Outline: 'concepts', Examine: 'questions',
  Stand: 'vault', Implement: 'labs', Survey: 'writing',
};
