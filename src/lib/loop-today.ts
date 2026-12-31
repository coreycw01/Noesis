/**
 * The loop, read against one day.
 *
 * Noesis's six stages are not a menu, they are a cycle: you meet something,
 * you say what it is, you ask about it, you take a position, you act on it,
 * you express it. The desk can show how far round that cycle you actually
 * went today, which no page does at the moment.
 *
 * A stage counts as touched when a record belonging to it was created or
 * changed today. Nothing here infers intent: a record you did not touch
 * leaves its arc dark.
 */

import type { NoesisView } from '@/lib/noesis-routes';

export type LoopStageKey = 'Notice' | 'Outline' | 'Examine' | 'Stand' | 'Implement' | 'Survey';

export const LOOP_TODAY_STAGES: readonly LoopStageKey[] = ['Notice', 'Outline', 'Examine', 'Stand', 'Implement', 'Survey'];

/** The tone token each stage paints with, matching NOESIS_NAV_SECTION_TONE. */
export const LOOP_TODAY_TONE: Record<LoopStageKey, string> = {
  Notice: 'encounter', Outline: 'outline', Examine: 'examine',
  Stand: 'claim', Implement: 'act', Survey: 'more',
};

/**
 * The record kinds spell their dates three different ways: a source has
 * `dateAdded`, everything else has `dateCreated`, and the product records
 * use `createdAt`. All of them are read here so the ring does not have to
 * know which kind it is looking at.
 */
export type LoopDated = {
  dateUpdated?: string; dateCreated?: string; dateAdded?: string;
  updatedAt?: string; createdAt?: string;
};

/** The day part of an ISO timestamp, or '' when there isn't one. */
export function loopDayOf(record: LoopDated): string {
  const stamp = record.dateUpdated || record.updatedAt
    || record.dateCreated || record.dateAdded || record.createdAt || '';
  return stamp.slice(0, 10);
}

export function loopTouchedToday(records: readonly LoopDated[], day: string): boolean {
  return records.some((record) => loopDayOf(record) === day);
}

export type LoopReading = { stage: LoopStageKey; touched: boolean; total: number };

/**
 * One reading per stage, always all six and always in loop order, so the ring
 * is drawn the same way whatever the workspace holds.
 */
export function loopToday(sets: Record<LoopStageKey, readonly LoopDated[]>, day: string): LoopReading[] {
  return LOOP_TODAY_STAGES.map((stage) => {
    const records = sets[stage] ?? [];
    return { stage, touched: loopTouchedToday(records, day), total: records.length };
  });
}

/** How far round the loop the day went, 0 to 6. */
export function loopClosed(readings: readonly LoopReading[]): number {
  return readings.filter((reading) => reading.touched).length;
}

/**
 * The arc for one of six equal segments of a circle, with a gap between
 * neighbours so the ring reads as six arcs and not one line. Starts at the
 * top and runs clockwise, because the loop is read that way everywhere else.
 */
export function loopArcPath(index: number, radius: number, cx: number, cy: number, gapDegrees = 7): string {
  const span = 360 / 6;
  const from = index * span - 90 + gapDegrees / 2;
  const to = (index + 1) * span - 90 - gapDegrees / 2;
  const point = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return `${(cx + radius * Math.cos(radians)).toFixed(2)} ${(cy + radius * Math.sin(radians)).toFixed(2)}`;
  };
  return `M${point(from)}A${radius} ${radius} 0 0 1 ${point(to)}`;
}

/**
 * The line a stage's name is written along, just outside its arc. The two
 * stages at the bottom run the other way, so no name is ever upside down.
 */
export function loopNamePath(index: number, radius: number, cx: number, cy: number): string {
  const middle = index * 60 + 30 - 90;
  const under = middle > 30 && middle < 150;
  const r = radius + (under ? 25 : 14);
  const point = (degrees: number) => {
    const radians = (degrees * Math.PI) / 180;
    return `${(cx + r * Math.cos(radians)).toFixed(2)} ${(cy + r * Math.sin(radians)).toFixed(2)}`;
  };
  return under ? `M${point(middle + 34)}A${r} ${r} 0 0 0 ${point(middle - 34)}` : `M${point(middle - 34)}A${r} ${r} 0 0 1 ${point(middle + 34)}`;
}

/**
 * Where each stage of the loop lives, for the desk's ring. Typed against
 * NoesisView so a renamed route breaks here rather than at a click.
 */
export const LOOP_STAGE_VIEW: Record<LoopStageKey, NoesisView> = {
  Notice: 'library', Outline: 'concepts', Examine: 'questions',
  Stand: 'vault', Implement: 'labs', Survey: 'writing',
};
