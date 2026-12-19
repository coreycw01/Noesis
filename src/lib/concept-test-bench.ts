import type { Concept } from './types';
import { boundaryCases, boundaryNumbering, type BoundaryZone } from './concept-boundary-findings';

/**
 * The test bench puts one case in front of the definition at a time and asks
 * the only question a definition can be held to: does it decide this?
 *
 * The map asks where a case belongs, which the person answers from intuition.
 * The bench asks whether the written definition settles it, which the person
 * can only answer by reading what they wrote. The third answer — "it doesn't
 * say" — is the point of the instrument: it is not a failure to sort, it is a
 * finding about the definition, and it is recorded as the clause the
 * definition would need before it could decide the case.
 */
export type BenchVerdict = 'inside' | 'outside' | 'undecided';

/** Which zone each verdict sorts a case into. */
export const BENCH_ZONE: Record<BenchVerdict, BoundaryZone> = {
  inside: 'fits',
  outside: 'outside',
  undecided: 'edge',
};

export const BENCH_ANSWERS: { verdict: BenchVerdict; label: string; hint: string }[] = [
  { verdict: 'inside', label: 'Yes — it is inside', hint: 'The definition as written covers this case.' },
  { verdict: 'outside', label: 'Yes — it is outside', hint: 'The definition as written rules this case out.' },
  { verdict: 'undecided', label: "My definition doesn't say", hint: 'Name the clause it would need to decide this.' },
];

export interface BenchCase {
  text: string;
  number: number;
  zone: BoundaryZone;
  /** The clause the definition would need, when the person said it doesn't say. */
  gap?: string;
  /** True once the bench has heard a verdict on this case. */
  tested: boolean;
}

/**
 * The bench's running order: cases it has never heard a verdict on come
 * first, so the person always meets an untested case before a rerun. Within
 * each half, boundary numbering keeps the order the person already knows.
 */
export function benchQueue(concept: Concept): BenchCase[] {
  const lists = boundaryCases(concept);
  const { numbers } = boundaryNumbering(concept, lists);
  const gaps = concept.definitionGaps || {};
  const reasons = concept.caseReasons || {};
  const cases: BenchCase[] = [];
  for (const zone of ['fits', 'edge', 'outside'] as BoundaryZone[]) {
    for (const text of lists[zone]) {
      const gap = gaps[text]?.trim();
      cases.push({
        text,
        number: numbers.get(text) ?? 0,
        zone,
        ...(gap ? { gap } : {}),
        // A verdict leaves one of two traces: a recorded gap, or a reason
        // written when the case crossed the edge of "fits".
        tested: Boolean(gap || reasons[text]?.trim()),
      });
    }
  }
  return cases.sort((a, b) => Number(a.tested) - Number(b.tested) || a.number - b.number);
}

/** What the bench has settled so far, for the progress line. */
export function benchProgress(concept: Concept) {
  const queue = benchQueue(concept);
  return {
    total: queue.length,
    tested: queue.filter(item => item.tested).length,
    gaps: queue.filter(item => item.gap).length,
  };
}

/** Every clause the definition is still missing, in bench order. */
export function definitionGaps(concept: Concept): { text: string; number: number; gap: string }[] {
  return benchQueue(concept)
    .filter((item): item is BenchCase & { gap: string } => Boolean(item.gap))
    .map(({ text, number, gap }) => ({ text, number, gap }))
    .sort((a, b) => a.number - b.number);
}

/**
 * The patch a verdict writes. A decided case loses any gap it carried, since
 * the definition now settles it; an undecided one keeps the clause, which is
 * what makes the gap list a record of work still to do rather than a log.
 */
export function benchPatch(concept: Concept, text: string, verdict: BenchVerdict, clause = ''): Partial<Concept> | null {
  const value = text.trim();
  if (!value) return null;
  const lists = boundaryCases(concept);
  const to = BENCH_ZONE[verdict];
  const next = {
    fits: lists.fits.filter(item => item !== value),
    edge: lists.edge.filter(item => item !== value),
    outside: lists.outside.filter(item => item !== value),
  };
  next[to] = [...next[to], value];
  const gaps = { ...(concept.definitionGaps || {}) };
  if (verdict === 'undecided' && clause.trim()) gaps[value] = clause.trim();
  else delete gaps[value];
  return {
    ...boundaryNumbering(concept, next).patch,
    examples: next.fits,
    edgeCases: next.edge,
    counterexamples: next.outside,
    definitionGaps: gaps,
    philosophyStatus: concept.philosophyStatus === 'undefined' && verdict !== 'undecided' ? 'emerging' : concept.philosophyStatus,
  };
}
