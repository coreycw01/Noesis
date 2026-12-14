/* The series behind Evolution's Compare reading: each position's confidence
   over time, with the marks of what moved it. The drawn Belief River that used
   to live here is gone; the series it was built from is still the one Compare
   reads. */
import type { ThinkingEvent, VaultEntry } from '@/lib/types';

interface RiverPoint { time: number; confidence: number }
interface RiverMark { time: number; kind: 'support' | 'challenge' | 'revision' | 'other' }

const time = (value?: string) => { const parsed = Date.parse(value || ''); return Number.isFinite(parsed) ? parsed : NaN; };
const clamp = (value: number) => Math.max(0, Math.min(100, value));

function markKind(type: string): RiverMark['kind'] {
  if (/support|strength/.test(type)) return 'support';
  if (/challeng|contradiction|stress_test|assumption_challenged/.test(type)) return 'challenge';
  if (/revis|replac|redefin|abandon/.test(type)) return 'revision';
  return 'other';
}

/**
 * Each live position's confidence over time. Recorded numbers come from the
 * position's versions and from confidence changes in its thinking events;
 * nothing is interpolated or invented. Other events on the position become
 * marks along the river.
 */
export function beliefRiverSeries(positions: VaultEntry[], thinkingEvents: ThinkingEvent[] = [], now = Date.now()) {
  const byPosition = new Map<string, ThinkingEvent[]>();
  for (const event of thinkingEvents) {
    for (const id of new Set([event.entityId, event.targetId])) {
      if (!id) continue;
      const group = byPosition.get(id);
      if (group) group.push(event); else byPosition.set(id, [event]);
    }
  }
  return positions
    .filter((position) => !['abandoned', 'rejected', 'replaced'].includes(position.status))
    .map((position) => {
      const points: RiverPoint[] = (position.versionHistory || [])
        .filter((version) => typeof version.confidence === 'number' && Number.isFinite(time(version.date)))
        .map((version) => ({ time: time(version.date), confidence: clamp(version.confidence as number) }));
      const events = byPosition.get(position.id) || [];
      const marks: RiverMark[] = [];
      for (const event of events) {
        const at = time(event.createdAt);
        if (!Number.isFinite(at)) continue;
        if (typeof event.confidenceBefore === 'number') points.push({ time: at - 1, confidence: clamp(event.confidenceBefore) });
        if (typeof event.confidenceAfter === 'number') points.push({ time: at, confidence: clamp(event.confidenceAfter) });
        if (typeof event.confidenceAfter !== 'number') marks.push({ time: at, kind: markKind(event.eventType) });
      }
      points.push({ time: now, confidence: clamp(position.confidence || 0) });
      points.sort((a, b) => a.time - b.time);
      const changes = points.filter((point, index) => index > 0 && point.confidence !== points[index - 1].confidence).length;
      return { position, points, marks, changes, events: events.length };
    })
    .sort((a, b) => (b.changes + b.events) - (a.changes + a.events) || b.position.confidence - a.position.confidence);
}
