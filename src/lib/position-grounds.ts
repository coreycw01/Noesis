import type { PhilosophicalLink, VaultEntry } from './types';

type Side = 'for' | 'against';
type PositionGroundsInput = Pick<VaultEntry, 'id' | 'evidenceFor' | 'evidenceAgainst'>;
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** Only explicit, reasoned links count. Other relations remain in Connections. */
export function resolvePositionGrounds(position: PositionGroundsInput, links: readonly PhilosophicalLink[]) {
  const written = { for: position.evidenceFor ?? [], against: position.evidenceAgainst ?? [] };
  const counts = { for: 0, against: 0 };
  const linked: Record<Side, PhilosophicalLink[]> = { for: [], against: [] };
  for (const side of ['for', 'against'] as const) {
    const notes = new Set(written[side].map(normalize).filter(Boolean));
    const records = new Set<string>();
    counts[side] = notes.size;
    for (const link of links) {
      if (link.toType !== 'position' || link.toId !== position.id) continue;
      if (link.fromType === 'position' && link.fromId === position.id) continue;
      if (link.acceptedByUser === false || (link.createdFrom === 'suggestion' && !link.acceptedByUser)) continue;
      const direction = link.type === 'supports' || link.type === 'strengthens' ? 'for'
        : ['challenges', 'contradicts', 'weakens'].includes(link.type) ? 'against' : null;
      const reason = normalize(link.note ?? '');
      if (direction !== side || !reason) continue;
      const key = `${link.fromType}:${link.fromId}`;
      if (records.has(key) || notes.has(reason)) continue;
      records.add(key);
      notes.add(reason);
      linked[side].push(link);
      counts[side]++;
    }
  }
  return { supportCount: counts.for, challengeCount: counts.against, linked };
}

/** Share of recorded grounds on the supporting side, not a truth probability. */
export function evidenceBalance(supportCount: number, challengeCount: number) {
  const total = supportCount + challengeCount;
  return total ? Math.round(supportCount / total * 100) : null;
}

export function distinctPositionStatement(title: string, statement: string) {
  const comparable = (text: string) => normalize(text).replace(/[.!?]+$/, '').trim();
  return comparable(title) === comparable(statement) ? '' : statement.trim();
}

export const CONFIDENCE_GAP_POINTS = 10;

export function hasConfidenceGap(confidence: number, support: number, challenges: number) {
  const balance = evidenceBalance(support, challenges);
  return support > 0 && challenges > 0 && balance !== null && Math.abs(confidence - balance) > CONFIDENCE_GAP_POINTS;
}

export function positionReviewCue(confidence: number, support: number, challenges: number) {
  if (!support && !challenges) return 'Add evidence';
  if (!support) return 'Look for supporting evidence';
  if (!challenges) return 'Consider a counterargument';
  const gap = confidence - evidenceBalance(support, challenges)!;
  return hasConfidenceGap(confidence, support, challenges) ? `Review confidence: ${Math.abs(gap)} points ${gap > 0 ? 'above' : 'below'} evidence balance` : '';
}

/**
 * Reads confidence against its grounds in one line. A confidence more than
 * 15 points past the share of recorded grounds that support it is
 * *flaring*: more fire than its fuel can hold. The Position fire
 * (ConfidenceEmber) draws the flare; this gives the words for it.
 */
export function flameState(confidence: number, supports: number, challenges: number) {
  const value = Math.max(0, Math.min(100, Math.round(confidence)));
  const ground = evidenceBalance(supports, challenges);
  const gap = ground === null ? 0 : Math.max(0, value - ground);
  const flaring = gap > 15;
  const name = flaring ? 'flaring' : value < 25 ? 'coals' : value < 70 ? 'burning' : 'a steady blaze';
  const line = flaring ? `${value}% · flaring, ${gap} points past its grounds`
    : ground === null ? `${value}% · no grounds recorded yet`
    : `${value}% · ${name}, held by its grounds`;
  return { value, gap, flaring, name, line };
}
