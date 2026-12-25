"use client";

import { exportCanvas } from '@/lib/map-export';
import { placeAtlasRegions, seeded } from './atlas-region-placement';
import { TerritoryMapControls } from './TerritoryMapControls';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Concept, Draft, GoalItem, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '@/lib/types';
import type { AtlasRegionViewModel } from './atlas-diagnostics';
import { conceptKey } from '@/lib/readex';
import { cssColor } from '@/lib/css-color';
import { conceptBoundaryMarks, type BoundaryKind } from '@/lib/concept-boundary-findings';
import { NOESIS_GLYPH_PARTS, type NoesisGlyphKey } from '@/lib/noesis-icons';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { cn } from '@/lib/utils';

/**
 * The Atlas ground, read from the theme so it follows light and dark. Lit from
 * the horizon up, the way land is, rather than scattered with stars.
 */
const CANVAS_GROUND = () => [
  cssColor('--canvas-ground-near', 1, '#10242a'),
  cssColor('--canvas-ground-mid', 1, '#0b1720'),
  cssColor('--canvas-ground-far', 1, '#070e14'),
] as const;

/**
 * The Atlas is one continuous map read at three distances.
 *
 *   Far   — land seen from above. Each region is a coastline drawn around the
 *           concepts settled in it, with contour rings inside showing how far
 *           the ground has been worked. The coast groups the region; it claims
 *           nothing about how those concepts relate. Constellations are not
 *           here: the Atlas is ground, and the sky belongs to Artifacts.
 *   Mid   — the water comes up and each concept is its own island, its
 *           coastline drawn in contour rings for how much rests on it.
 *   Near  — the records are landmarks on and around that island: flags for
 *           positions, fog for open inquiries, docks for sources, workshops
 *           for works, footprints for praxis, pins for annotations, and boats
 *           offshore for the boundaries the concept records about itself.
 *
 * Zoom is continuous throughout: the three names are places to jump to, never
 * stops, and nothing has to be selected before the map will move.
 */

type RecordType = 'position' | 'inquiry' | 'source' | 'practice' | 'work' | 'annotation';
interface MapRegion { id: string; name: string; conceptIds: string[] }
interface WorldConcept { id: string; name: string; definition: string; status?: string; clarity: number; born: number; region: number; wx: number; wy: number; island: number }
interface WorldRecord {
  id: string; type: RecordType; label: string; conceptId: string; born: number; wx: number; wy: number;
  /** Stated confidence for a position, 0–100. Never a judgement of its evidence. */
  confidence?: number;
  /** How thick an inquiry's fog is: 1 open, less once an answer is written, 0 resolved. */
  fog?: number;
  detail?: string;
}
export interface WorldBoundary { id: string; conceptId: string; kind: BoundaryKind; text: string; reason?: string; wx: number; wy: number }

export type AtlasCanvasSelection =
  | { kind: 'region'; region: MapRegion; index: number }
  | { kind: 'concept'; concept: WorldConcept }
  | { kind: 'record'; record: WorldRecord; conceptName: string }
  | { kind: 'boundary'; boundary: WorldBoundary; conceptName: string }
  | { kind: 'link'; link: PhilosophicalLink; from: WorldConcept; to: WorldConcept };

/** Three reading distances. Zoom runs smoothly between and past them. */
/**
 * An island is not drawn as a circle of radius r. `blob` stretches it 1.2×
 * across and wobbles its edge out by up to 20%, so its land reaches 1.44r at
 * the widest, and the water ring around it another 1.16× past that.
 *
 * Seating used to clear islands on r alone, which is why a worked-over
 * concept's shoreline could lie across its neighbour's land. These two numbers
 * are the real drawn extents, and the gap below is measured against them.
 */
export const ISLAND_LAND_REACH = 1.2 * 1.2;
export const ISLAND_LAND_RISE = 0.85 * 1.2;
export const ISLAND_WATER_REACH = ISLAND_LAND_REACH * 1.16;

/**
 * How far an island's land actually reaches in one direction. It is an
 * ellipse, so two islands side by side need far more room between them than
 * two stacked one above the other — clearing every pair at the widest reach
 * would spread the whole region out for the sake of the few pairs that need
 * it. `dx`/`dy` is the direction from one island to the other.
 */
export function islandReach(radius: number, dx: number, dy: number) {
  const span = Math.hypot(dx, dy) || 1;
  const across = (dx / span) * ISLAND_LAND_REACH;
  const up = (dy / span) * ISLAND_LAND_RISE;
  return radius * Math.hypot(across, up);
}

/** Three reading distances. Zoom runs smoothly between and past them. */
const LEVELS: Array<[string, number]> = [['Regions', 0.13], ['Concepts', 0.62], ['Records', 1.9]];

/**
 * A landmark takes the colour of its own kind, read from the same `--kind-*`
 * tokens the rest of the app reads. The map used to name the stage colours
 * directly and had drifted: works were drawn in the Integrate purple while
 * every other surface drew them in the works colour.
 */
const RECORD_TONE: Record<RecordType, string> = {
  position: '--kind-position', inquiry: '--kind-inquiry', source: '--kind-source',
  practice: '--kind-practice', work: '--kind-work', annotation: '--kind-annotation',
};
/** Each record wears the glyph its own tab wears. */
const GLYPH_FOR: Record<RecordType, NoesisGlyphKey> = {
  position: 'position', inquiry: 'inquiry', source: 'source',
  practice: 'praxis', work: 'work', annotation: 'annotation',
};
const RECORD_NOUN: Record<RecordType, string> = {
  position: 'positions', inquiry: 'inquiries', source: 'sources',
  practice: 'praxis', work: 'works', annotation: 'annotations',
};
const LINK_TONE = (type: string) => /contradicts|challenges|weakens|questions/.test(type) ? '--stage-claim'
  : /supports|strengthens|coheres/.test(type) ? '--stage-act'
    : /defines|refines|exemplifies/.test(type) ? '--stage-encounter'
      : /tested_by|expressed_in/.test(type) ? '--stage-integrate' : '--stage-examine';

const LINK_PHRASE: Record<string, [string, string]> = {
  supports: ['supports', 'is supported by'],
  strengthens: ['strengthens', 'is strengthened by'],
  coheres: ['coheres with', 'coheres with'],
  challenges: ['challenges', 'is challenged by'],
  weakens: ['weakens', 'is weakened by'],
  contradicts: ['contradicts', 'is contradicted by'],
  defines: ['defines', 'is defined by'],
  refines: ['refines', 'is refined by'],
  exemplifies: ['is an example of', 'is exemplified by'],
  explains: ['explains', 'is explained by'],
  explained_by: ['is explained by', 'explains'],
  depends_on: ['depends on', 'is depended on by'],
  derived_from: ['is derived from', 'is the source of'],
  questions: ['questions', 'is questioned by'],
  expands: ['expands', 'is expanded by'],
  replaces: ['replaces', 'is replaced by'],
  tested_by: ['is tested by', 'tests'],
  expressed_in: ['is expressed in', 'expresses'],
  changed_by: ['was changed by', 'changed'],
  inspired_by: ['was inspired by', 'inspired'],
  references: ['references', 'is referenced by'],
  relates: ['relates to', 'relates to'],
};
/** How a link reads from one end of it: outward, or looking back. */
export function linkPhrase(type: string, outward: boolean) {
  const pair = LINK_PHRASE[type];
  if (pair) return outward ? pair[0] : pair[1];
  const plain = type.replace(/_/g, ' ');
  return outward ? plain : `${plain} (from the other end)`;
}

/* The key draws each mark rather than naming it, so the word and the thing on
   the canvas can be matched by eye. These are small, plain versions of what
   the painter draws — same shape, no wobble. */
function KeyGlyph({ mark }: { mark: string }) {
  const stroke = 'currentColor';
  const common = { width: 22, height: 22, viewBox: '0 0 22 22', 'aria-hidden': true as const, className: 'shrink-0' };
  switch (mark) {
    case 'Coast':
      return <svg {...common}><path d="M3 11a8 6 0 1 0 16 0 8 6 0 1 0-16 0" fill="none" stroke={stroke} strokeWidth="1.3" /></svg>;
    case 'Island':
      return <svg {...common}><ellipse cx="11" cy="11" rx="8" ry="5.5" fill={stroke} opacity=".22" /><ellipse cx="11" cy="11" rx="8" ry="5.5" fill="none" stroke={stroke} strokeWidth="1.2" /></svg>;
    case 'Contours':
      return <svg {...common}><ellipse cx="11" cy="11" rx="8" ry="5.5" fill="none" stroke={stroke} strokeWidth="1" opacity=".5" /><ellipse cx="11" cy="11" rx="5.4" ry="3.7" fill="none" stroke={stroke} strokeWidth="1" opacity=".75" /><ellipse cx="11" cy="11" rx="2.8" ry="1.9" fill="none" stroke={stroke} strokeWidth="1" /></svg>;
    case 'Route':
      return <svg {...common}><path d="M2 15q9-11 18-8" fill="none" stroke={stroke} strokeWidth="1.4" strokeDasharray="4 3" /></svg>;
    case 'Flag':
      return <svg {...common}><path d="M7 19V4" fill="none" stroke={stroke} strokeWidth="1.4" /><path d="M7.6 4.6 16 8l-8.4 3.4Z" fill={stroke} /></svg>;
    case 'Fog':
      return <svg {...common}><path d="M3 9h16M5 13h12M7 17h8" fill="none" stroke={stroke} strokeWidth="1.5" opacity=".55" strokeLinecap="round" /></svg>;
    case 'Book':
      return <svg {...common}><path d="M4 5h6v13H4zM12 5h6v13h-6z" fill="none" stroke={stroke} strokeWidth="1.3" /></svg>;
    case 'Sheet':
      return <svg {...common}><path d="M6 3h7l3 3v13H6z" fill="none" stroke={stroke} strokeWidth="1.3" /><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" stroke={stroke} strokeWidth="1" /></svg>;
    case 'Target':
      return <svg {...common}><circle cx="11" cy="11" r="7" fill="none" stroke={stroke} strokeWidth="1.2" /><circle cx="11" cy="11" r="2.4" fill={stroke} /><path d="M11 1v4M11 17v4M1 11h4M17 11h4" stroke={stroke} strokeWidth="1" /></svg>;
    case 'Ink trail':
      return <svg {...common}><path d="M3 17q4-5 8-3t8-8" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" /></svg>;
    case 'Boat':
      return <svg {...common}><path d="M3 14h16l-3 4H6Z" fill={stroke} opacity=".3" /><path d="M3 14h16l-3 4H6Z" fill="none" stroke={stroke} strokeWidth="1.2" /><path d="M11 13V3l6 10Z" fill="none" stroke={stroke} strokeWidth="1.2" /></svg>;
    default:
      return <svg {...common} />;
  }
}

const time = (value?: string) => { const parsed = Date.parse(value || ''); return Number.isFinite(parsed) ? parsed : 0; };
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
/** Fades in over `soft` octaves once the zoom passes `at`. */
const fadeIn = (k: number, at: number, soft = 0.5) => clamp01((Math.log(k) - Math.log(at)) / soft);
const fadeOut = (k: number, at: number, soft = 0.5) => 1 - fadeIn(k, at, soft);

/** How many records, links and notes rest on each concept. */
export function conceptInvolvement(world: { concepts: Array<{ id: string }>; records: Array<{ conceptId: string }>; notes: Array<{ conceptId: string }> }, links: PhilosophicalLink[]) {
  const counts = new Map(world.concepts.map((concept) => [concept.id, 0]));
  const bump = (id: string) => { if (counts.has(id)) counts.set(id, (counts.get(id) || 0) + 1); };
  world.records.forEach((record) => bump(record.conceptId));
  world.notes.forEach((note) => bump(note.conceptId));
  links.forEach((link) => { if (link.fromType === 'concept') bump(link.fromId); if (link.toType === 'concept') bump(link.toId); });
  return counts;
}

/** Elevation in contour rings: one for bare ground, then one per doubling of involvement, up to eight. */
export function elevationRings(involvement: number) {
  return Math.min(8, 1 + Math.floor(Math.log2(1 + Math.max(0, involvement))));
}

/**
 * The clear air a landmark needs around its centre, in world units.
 *
 * A landmark's glyph spans about 17 world units at the Records distance, so a
 * seat of 26 leaves air on every side at the zoom where landmarks are read.
 * Spacing is a constant, not a proportion: a landmark does not become easier
 * to tell apart because it sits on a bigger island.
 */
const SEAT = 26;
/** Islands are drawn flattened, so a seat needs more room north–south. */
const ISLAND_SQUASH = 0.85;
/** The first ring stands off the summit, where the elevation mark sits. */
const FIRST_RING = SEAT * 0.95;
/** Shore left between the outermost landmark and the coastline. */
const SHORE = SEAT * 0.8;

/** The radial step between rings, widened because the island is flattened. */
const RADIAL = SEAT / ISLAND_SQUASH;

/** How many seats fit on one ring before they start to crowd. */
function ringCapacity(reach: number) {
  return Math.max(1, Math.floor((Math.PI * 2 * reach * ISLAND_SQUASH) / SEAT));
}

/**
 * Where a concept's landmarks stand, and how big its island has to be to hold
 * them without crowding.
 *
 * Landmarks sit on concentric rings. Every seat clears its neighbours by at
 * least one `SEAT` — along a ring because the ring's capacity is worked out
 * from its own circumference, and between rings because the rings never step
 * closer than `RADIAL`. That is the whole guarantee: **the count decides the
 * size**, and a concept can never end up with more landmarks than its ground
 * can seat.
 *
 * Called with a count alone, it packs as tightly as it legibly can and reports
 * the smallest island that works — which is what floors `islandRadius`. Called
 * with the island it is actually seating, it opens the rings out across the
 * ground available, so a worked-over concept's records are spread over its
 * island rather than huddled on the summit of a large empty one.
 *
 * Seats come back ordered from the summit outward, which is what gives sources
 * the coast: they are seated last, so they take the outermost ring.
 */
export function islandSeating(count: number, island?: number) {
  const seats: Array<{ reach: number; angle: number }> = [];
  // Nothing rests on it, so nothing has to fit: an untouched concept is left
  // to whatever size the growth curve gives it.
  if (count <= 0) return { radius: 0, seats };

  // The tightest legible packing, which sets the smallest island that works.
  let tight = FIRST_RING;
  let held = 0;
  let needed = 1;
  while (held + ringCapacity(tight) < count) { held += ringCapacity(tight); tight += RADIAL; needed += 1; }
  const radius = tight + SHORE;

  // Then spread over the ground the island actually has.
  const edge = Math.max(FIRST_RING, Math.max(island ?? radius, radius) - SHORE);
  const rings = Math.max(needed, Math.min(Math.floor((edge - FIRST_RING) / RADIAL) + 1, count));
  const step = rings > 1 ? (edge - FIRST_RING) / (rings - 1) : 0;
  const reaches = Array.from({ length: rings }, (_, ring) => FIRST_RING + ring * step);
  const caps = reaches.map(ringCapacity);

  // Share the landmarks out by how much room each ring has, never leaving a
  // ring bare and never pushing one past what it can hold.
  const room = caps.reduce((sum, cap) => sum + cap, 0);
  const take = caps.map((cap) => Math.max(1, Math.min(cap, Math.floor((count * cap) / room))));
  const spare = () => take.reduce((sum, value) => sum + value, 0);
  while (spare() < count) {
    let best = 0;
    for (let ring = 1; ring < rings; ring += 1) if (caps[ring] - take[ring] > caps[best] - take[best]) best = ring;
    take[best] += 1;
  }
  while (spare() > count) {
    let best = 0;
    for (let ring = 0; ring < rings; ring += 1) if (take[ring] > take[best]) best = ring;
    if (take[best] <= 1) break;
    take[best] -= 1;
  }

  reaches.forEach((reach, ring) => {
    // Each ring is turned by a share of its own step so the rings do not line
    // up into spokes running down the hillside.
    const turn = ring * 2.399;
    for (let seat = 0; seat < take[ring]; seat += 1) {
      seats.push({ reach, angle: turn + (seat / take[ring]) * Math.PI * 2 });
    }
  });
  return { radius, seats };
}

/**
 * An island grows with what rests on it, and the growth diminishes: doubling
 * the work adds the same small step each time, so a busy concept never eats
 * its neighbours' water. Confidence and repeated edits do not enter into it.
 *
 * Whatever that curve says, the island is never smaller than the room its own
 * landmarks need: `landmarks` sets a floor, so a crowded concept grows until
 * its records have space rather than stacking them on top of each other.
 */
export function islandRadius(involvement: number, clarity: number, landmarks = 0) {
  const grown = 30 + 21 * Math.log2(1 + Math.max(0, involvement)) + 6 * Math.max(0, clarity);
  // The seating floor rounds up, never down: rounding an island a fraction
  // smaller than its own seats need would put a landmark in the water.
  return Math.max(Math.round(grown), Math.ceil(islandSeating(landmarks).radius));
}

/**
 * How thick an inquiry's fog is.
 *
 * Open questions sit under full fog. Writing a working answer thins it,
 * resolving it clears the air, and reopening brings the fog back — the fog
 * follows the recorded state and nothing else.
 */
export function inquiryFog(status?: string) {
  const state = (status || 'open').toLowerCase();
  if (/resolved|converted|no_longer_meaningful|archived/.test(state)) return 0;
  if (/answered/.test(state)) return 0.38;
  if (/suspended|enduring/.test(state)) return 0.6;
  return 1;
}

/**
 * The order concepts sit in around their region.
 *
 * Concepts a person has explicitly marked as easy to confuse — "not the same
 * as", or sharing an alias — are placed side by side, because that is where
 * the distinction is worth seeing. Ones marked as opposed are pushed apart.
 * Only explicit records count: silence between two concepts means nothing.
 * The walk is deterministic, so a map does not rearrange itself between visits.
 */
export function orderRegionConcepts(
  concepts: Array<Pick<Concept, 'id' | 'name' | 'notSameAs' | 'opposedTo' | 'aliases'>>,
  related: (left: string, right: string) => number = () => 0,
) {
  if (concepts.length < 3) return concepts.map((concept) => concept.id);
  const names = new Map(concepts.map((concept) => [concept.id, conceptKey(concept.name)]));
  const mentions = (concept: typeof concepts[number], list: string[] | undefined, other: typeof concepts[number]) =>
    (list || []).some((value) => conceptKey(value) === names.get(other.id));
  const affinity = (a: typeof concepts[number], b: typeof concepts[number]) => {
    if (a.id === b.id) return 0;
    let score = related(a.id, b.id);
    if (mentions(a, a.notSameAs, b) || mentions(b, b.notSameAs, a)) score += 2;
    if ((a.aliases || []).some((alias) => (b.aliases || []).some((other) => conceptKey(alias) === conceptKey(other)))) score += 1;
    if (mentions(a, a.opposedTo, b) || mentions(b, b.opposedTo, a)) score -= 6;
    return score;
  };
  const pull = new Map(concepts.map((concept) => [concept.id, concepts.reduce((sum, other) => sum + Math.abs(affinity(concept, other)), 0)]));
  const rest = [...concepts].sort((a, b) => (pull.get(b.id) || 0) - (pull.get(a.id) || 0) || a.name.localeCompare(b.name));
  const chain = [rest.shift()!];
  while (rest.length) {
    const last = chain[chain.length - 1];
    let best = 0;
    for (let index = 1; index < rest.length; index += 1) {
      const gain = affinity(last, rest[index]) - affinity(last, rest[best]);
      if (gain > 0 || (gain === 0 && rest[index].name.localeCompare(rest[best].name) < 0)) best = index;
    }
    chain.push(rest.splice(best, 1)[0]);
  }
  // The ring closes, so the join between the last and the first is a seam like
  // any other. Turn the chain so the seam falls where it costs least.
  let seam = 0;
  for (let turn = 1; turn < chain.length; turn += 1) {
    const here = affinity(chain[(turn + chain.length - 1) % chain.length], chain[turn]);
    const bestSoFar = affinity(chain[(seam + chain.length - 1) % chain.length], chain[seam]);
    if (here > bestSoFar) seam = turn;
  }
  return [...chain.slice(seam), ...chain.slice(0, seam)].map((concept) => concept.id);
}

/**
 * The gap left between two islands' *land*, which is small on purpose: it
 * clears the coastlines but leaves the water rings to run into each other, so
 * neighbours in a region read as one piece of sea rather than as separate
 * cards. Land never overlaps; water always does.
 */
const WATER = 22;

/**
 * How the concepts of one region are settled across its ground.
 *
 * A regular ring would give every region with the same number of concepts the
 * same outline, so five four-concept regions would be five identical squares.
 * Each region instead draws its own figure from its id: its own rotation, how
 * flattened it is, which way it leans, how wide each concept's wedge of sky
 * is, and a slow swell in and out of the centre.
 *
 * Two things are deliberately held fixed. The **order** around the ring is
 * left exactly as `orderRegionConcepts` worked it out — each concept is
 * jittered only within its own wedge, so concepts marked easy to confuse stay
 * neighbours. And the figure is sized by scaling it **whole**: the shape the
 * seed drew is kept, and grown until every pair of coastlines clears open
 * water. Nudging islands apart one at a time would pull every region back
 * toward a circle, which is the thing being fixed.
 *
 * Because the clearance is read from the islands' own radii, a region of
 * worked-over concepts opens out to make room for them.
 */
export function regionSettlement(seed: string, radii: number[]) {
  const count = radii.length;
  if (count === 0) return [];
  if (count === 1) return [{ dx: 0, dy: 0 }];
  const random = seeded(seed);
  const turn = random() * Math.PI * 2;
  const squash = 0.62 + random() * 0.38;
  const lean = (random() - 0.5) * 0.6;
  // How far the figure is allowed to depart from a plain ring. A small region
  // has sky to spare, so it can be pulled about freely; a crowded one is held
  // closer to the ring, because the scale that clears its coastlines is set by
  // its tightest pair and wild shapes would push every region apart.
  const licence = 0.22 + 1.8 / count;
  const swell = { amount: Math.min(0.46, 0.08 + random() * licence), pace: 1 + Math.floor(random() * 3), phase: random() * Math.PI * 2 };
  // Every concept gets a wedge of sky. The widths vary but sum to a full turn,
  // so the ring stays closed and no two wedges overlap.
  const widths = radii.map(() => 1 - licence / 2 + random() * licence);
  const total = widths.reduce((sum, width) => sum + width, 0);
  let swept = 0;
  const points = radii.map((_, slot) => {
    const width = (widths[slot] / total) * Math.PI * 2;
    const angle = turn + swept + width / 2;
    swept += width;
    const out = 1 + swell.amount * Math.sin(slot * swell.pace + swell.phase);
    const x = Math.cos(angle) * out;
    const y = Math.sin(angle) * out * squash;
    return { x: x + y * lean, y };
  });
  const mid = points.reduce((sum, point) => ({ x: sum.x + point.x / count, y: sum.y + point.y / count }), { x: 0, y: 0 });
  const centred = points.map((point) => ({ x: point.x - mid.x, y: point.y - mid.y }));
  let scale = 1;
  for (let a = 0; a < count; a += 1) {
    for (let b = a + 1; b < count; b += 1) {
      const apart = Math.hypot(centred[a].x - centred[b].x, centred[a].y - centred[b].y);
      if (apart < 1e-6) continue;
      const dx = centred[a].x - centred[b].x; const dy = centred[a].y - centred[b].y;
      const needed = islandReach(radii[a], dx, dy) + islandReach(radii[b], dx, dy) + WATER;
      scale = Math.max(scale, needed / apart);
    }
  }
  return centred.map((point) => ({ dx: point.x * scale, dy: point.y * scale }));
}

export function buildAtlasWorld({ regions, concepts, positions, inquiries, sources, practices, works, commitments, links }: {
  regions: MapRegion[]; concepts: Concept[]; positions: VaultEntry[]; inquiries: Question[]; sources: Media[]; practices: Practice[]; works?: Draft[];
  /** Commitments ride with the position they promise to live out. */
  commitments?: GoalItem[];
  /** Counted into how much rests on a concept, which sets its height. */
  links?: PhilosophicalLink[];
}) {
  const byKey = new Map(concepts.map((concept) => [conceptKey(concept.name), concept]));
  const regionOf = new Map<string, number>();
  regions.forEach((region, index) => region.conceptIds.forEach((id) => { if (!regionOf.has(id)) regionOf.set(id, index); }));
  const loose = concepts.filter((concept) => !regionOf.has(concept.id));
  const allRegions: MapRegion[] = loose.length ? [...regions, { id: 'loose', name: 'Unmapped', conceptIds: loose.map((concept) => concept.id) }] : regions;
  loose.forEach((concept) => regionOf.set(concept.id, allRegions.length - 1));
  const conceptById = new Map(concepts.map((concept) => [concept.id, concept]));

  const conceptIdForTags = (tags: string[], ids: string[] = []) => {
    const direct = ids.find((id) => conceptById.has(id));
    if (direct) return direct;
    for (const tag of tags) { const match = byKey.get(conceptKey(tag)); if (match) return match.id; }
    return undefined;
  };
  // A commitment has no concept of its own: it is a promise about a position,
  // so it belongs on whatever island that position stands on. One without a
  // linked position has nothing to anchor it, and gets no landmark.
  const conceptForCommitment = (commitment: GoalItem) => {
    for (const id of commitment.relatedObjectIds?.positionIds || []) {
      const position = positions.find((item) => item.id === id);
      const concept = position && conceptIdForTags(position.tags || []);
      if (concept) return concept;
    }
    return undefined;
  };

  // Which landmarks each island will carry, gathered before anything is
  // placed. The island has to be sized to seat exactly these, so this list is
  // the one source of truth: anything counted here gets a seat, and nothing
  // gets a seat that was not counted.
  type Landmark = Omit<WorldRecord, 'wx' | 'wy'>;
  const landmarks: Landmark[] = [];
  const claim = (type: RecordType, id: string, label: string, born: string | undefined, conceptId: string | undefined, extra: Partial<WorldRecord> = {}) => {
    if (!conceptId || !conceptById.has(conceptId) || !label?.trim()) return;
    landmarks.push({ id: `${type}:${id}`, type, label, conceptId, born: time(born), ...extra });
  };
  positions.filter((p) => !['abandoned', 'rejected', 'replaced'].includes(p.status)).forEach((p) =>
    claim('position', p.id, p.title, p.dateCreated, conceptIdForTags(p.tags || []), { confidence: typeof p.confidence === 'number' ? Math.max(0, Math.min(100, p.confidence)) : undefined, detail: p.statement }));
  inquiries.forEach((q) =>
    claim('inquiry', q.id, q.text, q.dateCreated, conceptIdForTags((q as Question & { conceptTags?: string[] }).conceptTags || [], (q as Question & { conceptIds?: string[] }).conceptIds || []), { fog: inquiryFog(q.status), detail: q.status?.replace(/_/g, ' ') }));
  practices.forEach((x) => claim('practice', x.id, x.title, x.startDate || x.dateCreated, conceptIdForTags(x.conceptTags || []), { detail: (x.type || 'practice').replace(/_/g, ' ') }));
  (works || []).forEach((w) => claim('work', w.id, w.title, w.dateCreated, conceptIdForTags(w.conceptTags || []), { detail: (w.type || 'work').replace(/_/g, ' ') }));
  (commitments || []).filter((item) => !['completed', 'abandoned'].includes(item.status)).forEach((item) =>
    claim('practice', item.id, item.title, item.createdAt, conceptForCommitment(item), { detail: 'commitment' }));
  sources.forEach((source) => (source.annotations || []).forEach((note) =>
    claim('annotation', note.id || `${source.id}:${note.text.slice(0, 12)}`, note.text, note.date || source.dateAdded, conceptIdForTags(note.conceptTags || [], []), { detail: source.title })));
  sources.forEach((s) => claim('source', s.id, s.title, s.dateAdded, conceptIdForTags(s.tags || [], s.conceptIds || []), { detail: s.creator }));

  const seatCount = new Map<string, number>(concepts.map((concept) => [concept.id, 0]));
  landmarks.forEach((landmark) => seatCount.set(landmark.conceptId, (seatCount.get(landmark.conceptId) || 0) + 1));

  // How much rests on each concept — the one number behind both its height in
  // contour rings and how far its coast reaches. Annotations are handed over
  // as the notes, separately from the rest, so a note is counted once.
  const involvement = conceptInvolvement({
    concepts,
    records: landmarks.filter((landmark) => landmark.type !== 'annotation'),
    notes: landmarks.filter((landmark) => landmark.type === 'annotation'),
  }, links || []);

  const clarityOf = (concept: Concept) => [concept.description?.trim(), (concept.examples || []).length, (concept.aliases || []).length || (concept.notSameAs || []).length, (concept.counterexamples || []).length].filter(Boolean).length;
  const radiusOf = (concept: Concept) => islandRadius(involvement.get(concept.id) || 0, clarityOf(concept), seatCount.get(concept.id) || 0);

  // Each region draws its own figure, sized so its islands never touch.
  const regionMemberships = allRegions.map(region => new Set(region.conceptIds.filter(id => conceptById.has(id))));
  const conceptPair = (a: string, b: string) => JSON.stringify(a < b ? [a, b] : [b, a]);
  const closePairs = new Set((links || []).filter(link => link.fromType === 'concept' && link.toType === 'concept'
    && link.acceptedByUser !== false && (link.createdFrom !== 'suggestion' || link.acceptedByUser)
    && !['challenges', 'contradicts', 'weakens'].includes(link.type)).map(link => conceptPair(link.fromId, link.toId)));
  const regionPlans = allRegions.map((region, index) => {
    const members = Array.from(regionMemberships[index]).filter(id => regionOf.get(id) === index).map(id => conceptById.get(id)!);
    const order = orderRegionConcepts(members, (a, b) => {
      const shared = regionMemberships.filter((ids, other) => other !== index && ids.has(a) && ids.has(b)).length;
      return Math.min(2, shared) + (closePairs.has(conceptPair(a, b)) ? 2 : 0);
    });
    const sorted = order.map((id) => members.find((concept) => concept.id === id)!).filter(Boolean);
    const radii = sorted.map(radiusOf);
    const shape = regionSettlement(region.id, radii);
    // An island is drawn wider than its radius (the land is 1.2x with a wobble,
    // and its water ring wider still), so a region's reach is measured from the
    // water's edge. Measuring from the bare radius understated every region and
    // let neighbouring regions run into each other when zoomed out.
    const reach = Math.max(210, ...shape.map((point, slot) =>
      Math.hypot(point.dx, point.dy) + radii[slot] * ISLAND_WATER_REACH)) + 70;
    return { members: sorted, radii, shape, reach };
  });

  const regionalPlacement = placeAtlasRegions(allRegions.map((region, index) => ({
    id: region.id, reach: regionPlans[index].reach, conceptIds: Array.from(regionMemberships[index]),
  })));
  const regionCenters = allRegions.map(region => {
    const point = regionalPlacement.get(region.id);
    return { wx: (point?.x ?? 0) * ISLAND_LAND_REACH, wy: (point?.y ?? 0) * ISLAND_LAND_RISE };
  });

  const worldConcepts: WorldConcept[] = [];
  regionPlans.forEach((plan, region) => {
    plan.members.forEach((concept, slot) => {
      worldConcepts.push({
        id: concept.id, name: concept.name, definition: concept.description || '', status: concept.philosophyStatus,
        clarity: clarityOf(concept), born: time(concept.dateCreated), region, island: plan.radii[slot],
        wx: regionCenters[region].wx + plan.shape[slot].dx,
        wy: regionCenters[region].wy + plan.shape[slot].dy,
      });
    });
  });

  // Seat the landmarks each island was sized for. Sources are seated last so
  // they take the outermost ring: a source docks at the shore.
  const conceptPlace = new Map(worldConcepts.map((concept) => [concept.id, concept]));
  const perIsland = new Map<string, Landmark[]>();
  landmarks.forEach((landmark) => {
    const list = perIsland.get(landmark.conceptId) || [];
    list.push(landmark);
    perIsland.set(landmark.conceptId, list);
  });
  const records: WorldRecord[] = [];
  perIsland.forEach((list, conceptId) => {
    const concept = conceptPlace.get(conceptId);
    if (!concept) return;
    const ordered = [...list.filter((item) => item.type !== 'source'), ...list.filter((item) => item.type === 'source')];
    // Seated against this island, so the rings use the ground it actually has.
    const { seats } = islandSeating(ordered.length, concept.island);
    ordered.forEach((landmark, index) => {
      const seat = seats[index];
      records.push({
        ...landmark,
        wx: concept.wx + Math.cos(seat.angle) * seat.reach,
        wy: concept.wy + Math.sin(seat.angle) * seat.reach * ISLAND_SQUASH,
      });
    });
  });

  // Boats ride the water just off each shore, one for each boundary recorded.
  const boundaries: WorldBoundary[] = [];
  worldConcepts.forEach((concept) => {
    const source = conceptById.get(concept.id);
    if (!source) return;
    conceptBoundaryMarks(source).slice(0, 7).forEach((boundary, index) => {
      const angle = Math.PI * 0.35 + index * 0.72;
      const reach = concept.island * 1.5;
      boundaries.push({
        id: `boundary:${concept.id}:${index}`, conceptId: concept.id, kind: boundary.kind, text: boundary.text, reason: boundary.reason,
        wx: concept.wx + Math.cos(angle) * reach, wy: concept.wy + Math.sin(angle) * reach * 0.8,
      });
    });
  });

  const notes = records.filter((record) => record.type === 'annotation').map((record) => ({ text: record.label, kind: 'note', conceptId: record.conceptId }));
  return { regions: allRegions, regionCenters, regionPlans, regionMemberships, concepts: worldConcepts, records, boundaries, notes, involvement };
}

export function AtlasTerritoryCanvas({ regions, concepts, positions, inquiries, sources, practices, works, commitments, links, asOf, from, onOpen, onOpenRegion, focus, fullScreen, onToggleFullScreen }: {
  regions: AtlasRegionViewModel[]; concepts: Concept[]; positions: VaultEntry[]; inquiries: Question[]; sources: Media[]; practices: Practice[]; works?: Draft[]; commitments?: GoalItem[];
  links: PhilosophicalLink[]; asOf?: number | null; from?: number | null;
  focus?: { id: string } | null;
  fullScreen?: boolean;
  onToggleFullScreen?: () => void;
  onOpenRegion?: (id: string) => void;
  onOpen: (target: { type: 'concept' | RecordType; id: string }) => void;
}) {
  const world = useMemo(() => buildAtlasWorld({ regions, concepts, positions, inquiries, sources, practices, works, commitments, links }), [regions, concepts, positions, inquiries, sources, practices, works, commitments, links]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ x: 0, y: 0, k: LEVELS[0][1], tx: 0, ty: 0, tk: LEVELS[0][1] });
  /** Set by the drawing effect: redraws the whole map, fitted, at export size, and hands back the canvas. */
  const captureRef = useRef<((draw: (canvas: HTMLCanvasElement) => Promise<void>) => Promise<void>) | null>(null);
  const [level, setLevel] = useState(0);
  const [selection, setSelection] = useState<AtlasCanvasSelection | null>(null);
  /** The map's key, closed by default: one button instead of two legends. */
  const [key, setKey] = useState(false);
  /** Which of a concept's record counts has been opened into a list. */
  const [listed, setListed] = useState<RecordType | null>(null);
  /** Whether the phone-sized sheet is open. On a wide screen the panel is always there. */
  const [sheetOpen, setSheetOpen] = useState(false);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const timeRef = useRef({ asOf, from });
  timeRef.current = { asOf, from };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let width = 0; let height = 0; let raf = 0; let alive = true;
    const css = (name: string) => `hsl(${getComputedStyle(canvas).getPropertyValue(name).trim()})`;
    const alpha = (color: string, a: number) => color.replace(/^hsl\((.*)\)$/, `hsl($1 / ${a})`);
    let dark = document.documentElement.classList.contains('dark');
    let sea: CanvasPattern | null = null;
    /** The ground the whole map sits on, rebuilt whenever the canvas resizes. */
    let ground: CanvasGradient | null = null;
    const refreshSea = () => {
      dark = document.documentElement.classList.contains('dark');
      const tile = document.createElement('canvas'); tile.width = 256; tile.height = 256;
      const p = tile.getContext('2d'); if (!p) return;
      p.fillStyle = dark ? '#112c38' : '#d2e8ea'; p.fillRect(0, 0, 256, 256);
      p.strokeStyle = dark ? '#224451' : '#badadc'; p.lineWidth = 1;
      for (const [x, y] of [[32, 40], [148, 104], [62, 174], [198, 222]]) {
        p.beginPath(); p.moveTo(x, y);
        p.bezierCurveTo(x + 5, y - 3, x + 11, y + 3, x + 18, y); p.stroke();
      }
      sea = ctx.createPattern(tile, 'repeat');
    };
    // The first view holds the whole sky with room around it, so no region is
    // pinned in a corner and any of them can be zoomed toward straight away.
    let fitted = false;
    const fit = () => {
      if (fitted || !width || !height || !world.concepts.length) return;
      fitted = true;
      const bounds = world.regionCenters.flatMap(({ wx, wy }, index) =>
        world.regionMemberships[index].size ? [{ wx, wy, reach: world.regionPlans[index].reach }] : []);
      const pad = 85;
      const left = Math.min(...bounds.map(({ wx, reach }) => wx - reach * ISLAND_LAND_REACH)) - pad;
      const right = Math.max(...bounds.map(({ wx, reach }) => wx + reach * ISLAND_LAND_REACH)) + pad;
      const top = Math.min(...bounds.map(({ wy, reach }) => wy - reach * ISLAND_LAND_RISE)) - pad;
      const bottom = Math.max(...bounds.map(({ wy, reach }) => wy + reach * ISLAND_LAND_RISE)) + pad;
      // The side panel sits over the canvas, so the sky is fitted into what is
      // left of it: no region opens underneath the panel.
      const reserve = width >= 760 ? 330 : 0;
      const room = Math.max(240, width - reserve);
      const k = Math.max(0.05, Math.min(0.42, Math.min(room / Math.max(1, right - left), Math.max(240, height - 48) / Math.max(1, bottom - top))));
      const v = view.current;
      v.x = v.tx = (left + right) / 2 + reserve / (2 * k);
      v.y = v.ty = (top + bottom) / 2;
      v.k = v.tk = k;
    };
    /** Lit from the horizon up: the near tone at the bottom edge, falling away. */
    const refreshGround = () => {
      if (!width || !height) { ground = null; return; }
      const [near, mid, far] = CANVAS_GROUND();
      const reach = Math.hypot(width, height) * 1.05;
      const gradient = ctx.createRadialGradient(width / 2, height, 0, width / 2, height, reach);
      gradient.addColorStop(0, near); gradient.addColorStop(0.56, mid); gradient.addColorStop(1, far);
      ground = gradient;
    };
    const size = () => { const ratio = window.devicePixelRatio || 1; width = canvas.clientWidth; height = canvas.clientHeight; canvas.width = width * ratio; canvas.height = height * ratio; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); refreshGround(); fit(); };
    refreshSea();
    const themeWatch = new MutationObserver(() => { refreshSea(); refreshGround(); });
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    size();
    const observer = new ResizeObserver(size); observer.observe(canvas);
    const toScreen = (x: number, y: number) => { const v = view.current; return [(x - v.x) * v.k + width / 2, (y - v.y) * v.k + height / 2] as const; };
    const seen = (born: number) => !timeRef.current.asOf || !born || born <= timeRef.current.asOf + 86399999;
    const isNew = (born: number) => Boolean(timeRef.current.from && born && born >= (timeRef.current.from || 0) && seen(born));
    const blob = (x: number, y: number, r: number, seed: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 28; i += 1) {
        const a = (i / 28) * Math.PI * 2; const rr = r * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.07 * Math.cos(a * 5 + seed * 1.7));
        const px = x + Math.cos(a) * rr * 1.2; const py = y + Math.sin(a) * rr * 0.85;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
    };
    let placed: number[][] = [];
    const label = (text: string, x: number, y: number, font: string, color: string) => {
      ctx.font = font; const w = ctx.measureText(text).width; const box = [x - w / 2 - 4, y - 16, w + 8, 22];
      if (placed.some((p) => box[0] < p[0] + p[2] && box[0] + box[2] > p[0] && box[1] < p[1] + p[3] && box[1] + box[3] > p[1])) return;
      placed.push(box); ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.fillText(text, x, y);
    };
    const wrap = (text: string, x: number, y: number, max: number, lineHeight: number, align: CanvasTextAlign = 'center', maxLines = 3) => {
      ctx.textAlign = align; const words = text.split(' '); let line = ''; let n = 0;
      for (const word of words) { const test = line ? `${line} ${word}` : word; if (ctx.measureText(test).width > max && line) { ctx.fillText(line, x, y + n * lineHeight); line = word; n += 1; if (n >= maxLines) return; } else line = test; }
      ctx.fillText(line, x, y + n * lineHeight);
    };

    // ---------- the landmark alphabet ----------
    // Each one is a silhouette: they stay apart in a screenshot with the
    // colour removed, which is the only way a map legend ever really works.
    const star = (x: number, y: number, s: number) => {
      ctx.beginPath(); ctx.moveTo(x, y - s * 1.3);
      ctx.lineTo(x + s * .32, y - s * .32); ctx.lineTo(x + s, y);
      ctx.lineTo(x + s * .32, y + s * .32); ctx.lineTo(x, y + s * 1.3);
      ctx.lineTo(x - s * .32, y + s * .32); ctx.lineTo(x - s, y);
      ctx.lineTo(x - s * .32, y - s * .32); ctx.closePath();
    };
    /**
     * Landmarks are the navigation's own glyphs.
     *
     * A position on the map is the planted flag from the Positions tab; a
     * source is the book from the Library. The geometry comes from
     * NOESIS_GLYPH_PARTS rather than being redrawn here, so the map cannot
     * drift away from the navigation: change a glyph once and both follow.
     * Drawn on the glyph's own 14 x 14 grid under a transform, which keeps
     * stroke weights in the proportions the icon was designed with.
     */
    const glyphCache = new Map<string, Path2D>();
    const drawGlyph = (key: NoesisGlyphKey, x: number, y: number, size: number) => {
      const parts = NOESIS_GLYPH_PARTS[key];
      ctx.save();
      ctx.translate(x - size / 2, y - size / 2);
      ctx.scale(size / 14, size / 14);
      for (const [tag, attrs] of parts) {
        const a = attrs as Record<string, string | number>;
        const filled = a.fill === 'currentColor';
        ctx.globalAlpha = ctx.globalAlpha * (typeof a.opacity === 'number' ? a.opacity : 1);
        // The glyphs are drawn for a 14–24px tab icon, where a 1px hairline
        // reads. Shrunk onto the map that hairline disappears and the mark
        // becomes a smudge, so hold a floor of roughly a screen pixel while
        // keeping the proportions each glyph was designed with.
        const designed = typeof a.strokeWidth === 'number' ? a.strokeWidth : 1.2;
        ctx.lineWidth = Math.max(designed, (14 / size) * 1.05);
        let path: Path2D;
        if (tag === 'path') {
          const d = String(a.d);
          path = glyphCache.get(d) || new Path2D(d);
          glyphCache.set(d, path);
        } else if (tag === 'circle') {
          path = new Path2D();
          path.arc(Number(a.cx), Number(a.cy), Number(a.r), 0, Math.PI * 2);
        } else {
          path = new Path2D();
          path.rect(Number(a.x), Number(a.y), Number(a.width), Number(a.height));
        }
        if (filled) ctx.fill(path, a.fillRule === 'evenodd' ? 'evenodd' : 'nonzero'); else ctx.stroke(path);
        ctx.globalAlpha = ctx.globalAlpha / (typeof a.opacity === 'number' ? a.opacity : 1);
      }
      ctx.restore();
    };

    /**
     * An inquiry: fog lying on the ground.
     *
     * Real fog is not a glow. It is many thin banks of vapour, wider than they
     * are tall, drifting at different speeds and thickening where they
     * overlap — so this draws nine of them rather than one, each faint, and
     * lets the density come from the stacking. The banks drift slowly and
     * deterministically from the inquiry's own seed, so the weather over one
     * question is always its own and never jitters between frames.
     */
    const fogPatch = (x: number, y: number, r: number, density: number, seed: number, drift: number) => {
      ctx.save();
      for (let layer = 0; layer < 9; layer += 1) {
        const wobble = Math.sin(seed * 1.7 + layer * 2.3);
        const speed = 0.45 + ((layer * 37 + seed * 13) % 10) / 14;
        const bank = r * (0.42 + (layer % 4) * 0.19);
        const px = x + wobble * r * 0.46 + Math.sin(drift * speed + layer) * r * 0.2;
        const py = y + Math.cos(seed * 2.1 + layer * 1.9) * r * 0.26 + Math.sin(drift * speed * 0.6 + layer) * r * 0.06;
        const cloud = ctx.createRadialGradient(px, py, 0, px, py, bank);
        const weight = 0.17 * density * (1 - layer / 16);
        cloud.addColorStop(0, `rgba(232, 240, 248, ${weight})`);
        cloud.addColorStop(0.6, `rgba(220, 232, 243, ${weight * 0.55})`);
        cloud.addColorStop(1, 'rgba(220, 232, 243, 0)');
        ctx.fillStyle = cloud;
        // Banks are flat: fog settles along the ground rather than balling up.
        ctx.beginPath(); ctx.ellipse(px, py, bank * 1.65, bank * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };
    /** A boundary: a small boat holding station just off the shore. */
    const boat = (x: number, y: number, s: number) => {
      ctx.beginPath(); ctx.moveTo(x - s, y + s * 0.35); ctx.quadraticCurveTo(x, y + s * 1.05, x + s, y + s * 0.35); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, y + s * 0.3); ctx.lineTo(x, y - s * 1.25); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + s * 0.12, y - s * 1.2); ctx.lineTo(x + s * 0.95, y + s * 0.15); ctx.lineTo(x + s * 0.12, y + s * 0.15); ctx.closePath(); ctx.fill();
    };

    const conceptById = new Map(world.concepts.map((concept) => [concept.id, concept]));
    const conceptLinks = links.filter((link) => link.fromType === 'concept' && link.toType === 'concept' && conceptById.has(link.fromId) && conceptById.has(link.toId));
    // Worked out alongside the island sizes, so a concept's height and the
    // reach of its coast can never tell different stories.
    const involvement = world.involvement;

    const calm = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const started = performance.now();
    /* Motion follows the person's setting, read each frame so a change applies at once:
       Full and Calm play arrivals and glides, Full alone keeps the water moving. */
    const root = document.documentElement;
    const motionNow = () => calm || root.classList.contains('reduce-motion') ? 'off' : (root.dataset.motion || 'full');
    const arrives = motionNow() === 'full' || motionNow() === 'calm';
    const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
    const backOut = (t: number) => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
    const smooth = (t: number) => t * t * (3 - 2 * t);
    /** How far region number `order` has risen out of the sea, 0 to 1. Regions surface one after another. */
    const arrival = (order: number, now: number) => arrives ? clamp01((now - started - 120 - order * 110) / 650) : 1;
    /** How much of route number `order` has drawn in, once the land is up. */
    const drawIn = (order: number, now: number) => arrives ? smooth(clamp01((now - started - 900 - order * 55) / 800)) : 1;
    /* A curve drawn only up to `p` of its length, so routes can travel out from where they start. */
    const partialQuad = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, p: number) => {
      ctx.moveTo(x1, y1);
      const steps = Math.max(2, Math.ceil(22 * p));
      for (let i = 1; i <= steps; i += 1) {
        const t = (i / steps) * p; const u = 1 - t;
        ctx.lineTo(u * u * x1 + 2 * u * t * cx + t * t * x2, u * u * y1 + 2 * u * t * cy + t * t * y2);
      }
    };
    let lastFrame = performance.now();
    let selectedSince = 0; let lastSelectionKey = '';

    const frame = () => {
      if (!alive) return;
      const now = performance.now();
      const motion = motionNow();
      const drift = motion === 'off' ? 0 : (now - started) / 2600;
      const v = view.current;
      // The same glide at any frame rate: about a fifth of the way each 60th of a second.
      const ease = motion === 'off' || motion === 'hover' ? 1 : 1 - Math.exp(-Math.min(64, now - lastFrame) / 1000 * 12);
      lastFrame = now;
      v.x += (v.tx - v.x) * ease; v.y += (v.ty - v.y) * ease; v.k = Math.exp(Math.log(v.k) + (Math.log(v.tk) - Math.log(v.k)) * ease);
      const selectionNow = selectionRef.current;
      const selectionKey = selectionNow?.kind === 'concept' ? selectionNow.concept.id : selectionNow?.kind === 'link' ? selectionNow.link.id : '';
      if (selectionKey !== lastSelectionKey) { lastSelectionKey = selectionKey; selectedSince = now; }
      /* A selection's routes run outward from it, so you see what it reaches. */
      const selectionReach = arrives && motion !== 'hover' ? smooth(clamp01((now - selectedSince) / 650)) : 1;
      const k = v.k; placed = [];
      const accent = css('--stage-integrate'); const fg = css('--foreground');
      // The three distances, overlapping so nothing pops into being.
      const starA = fadeOut(k, 0.46, 0.55);
      const land = fadeIn(k, 0.2, 0.42);
      const islandA = fadeIn(k, 0.26, 0.5);
      const recordA = fadeIn(k, 1.15, 0.55);
      const deepA = fadeIn(k, 3.2, 0.5);
      ctx.fillStyle = ground || CANVAS_GROUND()[1];
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = land;
      ctx.fillStyle = sea || css('--background');
      const tide = motion === 'full' ? (now - started) / 1000 : 0;
      const driftX = -(v.x * k * .18 - tide * 5) % 256, driftY = -(v.y * k * .18 - Math.sin(tide * 0.35) * 6) % 256;
      ctx.translate(driftX, driftY); ctx.fillRect(-driftX, -driftY, width, height); ctx.restore();
      const ink = land < 0.6 ? 'hsl(211 51% 94%)' : fg;
      const visibleConcepts = world.concepts.filter((concept) => seen(concept.born));
      const visibleIds = new Set(visibleConcepts.map(concept => concept.id));
      const visibleRegionCounts = world.regionMemberships.map(ids => {
        let count = 0;
        for (const id of ids) if (visibleIds.has(id)) count += 1;
        return count;
      });
      const regionVisible = (index: number) => visibleRegionCounts[index] > 0;
      const selected = selectionRef.current;
      const selectedId = selected?.kind === 'concept' ? selected.concept.id : null;
      const selectedLinkId = selected?.kind === 'link' ? selected.link.id : null;

      // ---------- the land each region's islands sit on ----------
      // Far out this coastline IS the region — there is nothing else drawn at
      // that distance. Zoomed in it falls back to being the shelf the islands
      // rest on, which is why its weight is the stronger of the two fades.
      const coastA = Math.max(land * 0.55, starA * 0.95);
      ctx.globalAlpha = coastA;
      for (let index = 0; coastA > 0.01 && index < world.regions.length; index++) {
        if (!regionVisible(index)) continue;
        const risen = arrival(index, now);
        if (risen <= 0) continue;
        const lift = backOut(risen);
        const [x, baseY] = toScreen(world.regionCenters[index].wx, world.regionCenters[index].wy);
        const y = baseY + (1 - risen) * 22;
        const r = (world.regionPlans[index]?.reach || 300) * k * (0.6 + 0.4 * lift);
        if (x + r * 1.6 < 0 || x - r * 1.6 > width || y + r * 1.25 < 0 || y - r * 1.25 > height) continue;
        ctx.globalAlpha = coastA * risen;
        const focusedRegion = selected?.kind === 'region' && selected.index === index;
        blob(x, y, r, index * 1.3); ctx.fillStyle = dark ? '#18394544' : '#bfdfe055'; ctx.fill();
        // Solid at the water's edge, because a coast is a real line. The
        // dashed outline it replaced read as a selection box, not as land.
        ctx.strokeStyle = focusedRegion ? accent : dark ? '#4d7f80' : '#86b3b0';
        ctx.lineWidth = focusedRegion ? 2.5 : 1.3;
        ctx.stroke();
        // Two contours inside it, the same reading as a concept's own rings:
        // how far into this region the work has actually gone.
        if (starA > 0.02) {
          const worked = visibleRegionCounts[index];
          ctx.globalAlpha = coastA * 0.5;
          for (let ring = 1; ring <= Math.min(2, Math.max(1, Math.round(worked / 2))); ring += 1) {
            blob(x, y, r * (1 - ring * 0.26), index * 1.3 + ring * 0.6);
            ctx.strokeStyle = focusedRegion ? accent : dark ? '#4d7f80' : '#86b3b0';
            ctx.lineWidth = 1; ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;

      // ---------- far: roads between regions, and the region's name ----------
      if (starA > 0.01) {
        ctx.globalAlpha = starA;
        // A road is drawn only where a link already exists between two
        // concepts in different regions. Nothing is inferred: an empty map
        // stays empty rather than being joined up for the look of it.
        const drawn = new Set<string>();
        conceptLinks.forEach((link, order) => {
          const a = conceptById.get(link.fromId); const b = conceptById.get(link.toId);
          if (!a || !b || a.region === b.region || !seen(a.born) || !seen(b.born)) return;
          if (!regionVisible(a.region) || !regionVisible(b.region)) return;
          const pair = a.region < b.region ? `${a.region}-${b.region}` : `${b.region}-${a.region}`;
          if (drawn.has(pair)) return;
          drawn.add(pair);
          const [x1, y1] = toScreen(world.regionCenters[a.region].wx, world.regionCenters[a.region].wy);
          const [x2, y2] = toScreen(world.regionCenters[b.region].wx, world.regionCenters[b.region].wy);
          const p = drawIn(order, now); if (p <= 0) return;
          ctx.strokeStyle = alpha(ink, 0.3); ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
          ctx.beginPath(); partialQuad(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2 - 40 * k, x2, y2, p);
          ctx.stroke(); ctx.setLineDash([]);
        });
        world.regions.forEach((region, index) => {
          if (!regionVisible(index)) return;
          const risen = arrival(index, now); if (risen <= 0) return;
          ctx.globalAlpha = starA * smooth(risen);
          const count = visibleRegionCounts[index];
          const [cx, cy] = toScreen(world.regionCenters[index].wx, world.regionCenters[index].wy);
          const reach = (world.regionPlans[index]?.reach || 300) * k;
          // At phone width, place these labels on the region so they don't
          // run into nearby coasts when the whole archipelago is in view.
          const compact = width < 600;
          const titleY = compact ? cy + 2 : cy + reach * 0.86 + 26;
          ctx.textAlign = 'center';
          ctx.font = compact ? 'italic 600 11px "Playfair Display", Georgia, serif' : 'italic 600 15px "Playfair Display", Georgia, serif';
          ctx.fillStyle = ink;
          ctx.fillText(region.name, cx, titleY);
          ctx.font = compact ? '8px "JetBrains Mono", monospace' : '10px "JetBrains Mono", monospace';
          ctx.fillStyle = alpha(ink, 0.65);
          ctx.fillText(`${count} CONCEPT${count === 1 ? '' : 'S'}`, cx, titleY + (compact ? 11 : 15));
        });
        ctx.globalAlpha = 1;
      }

      // ---------- routes between concepts ----------
      if (islandA > 0.01) {
        conceptLinks.forEach((link, order) => {
          const a = conceptById.get(link.fromId)!; const b = conceptById.get(link.toId)!;
          if (!seen(a.born) || !seen(b.born)) return;
          const outward = selectedId && b.id === selectedId;
          const [x1, y1] = toScreen(outward ? b.wx : a.wx, outward ? b.wy : a.wy); const [x2, y2] = toScreen(outward ? a.wx : b.wx, outward ? a.wy : b.wy);
          let p = drawIn(order, now);
          const focused = (selectedLinkId && link.id === selectedLinkId)
            || Boolean(selectedId && (a.id === selectedId || b.id === selectedId));
          if (selectedId && !focused && recordA > 0.4) return;
          if (focused) p = Math.min(p, selectionReach);
          if (p <= 0) return;
          ctx.globalAlpha = islandA * (focused ? 1 : 0.75);
          ctx.strokeStyle = alpha(css(LINK_TONE(link.type)), focused ? 0.95 : selectedId ? 0.18 : 0.5);
          ctx.lineWidth = focused ? 2.6 : 1.3; ctx.beginPath();
          if (link.type === 'contradicts') {
            ctx.moveTo(x1, y1);
            for (let i = 1; i < 10 * p; i += 1) { const t = i / 10; const x = x1 + (x2 - x1) * t; const y = y1 + (y2 - y1) * t; const o = (i % 2 ? 1 : -1) * 7; const nx = -(y2 - y1); const ny = x2 - x1; const l = Math.hypot(nx, ny) || 1; ctx.lineTo(x + (nx / l) * o, y + (ny / l) * o); }
            if (p >= 1) ctx.lineTo(x2, y2);
          } else { ctx.setLineDash([7, 5]); partialQuad(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2 - (outward ? -1 : 1) * 26 * Math.min(k, 2), x2, y2, p); }
          ctx.stroke(); ctx.setLineDash([]);
          if (k > 0.7 && focused && p >= 1) { ctx.fillStyle = css(LINK_TONE(link.type)); ctx.font = '9px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(link.type.replace(/_/g, ' ').toUpperCase(), (x1 + x2) / 2, (y1 + y2) / 2 - 14 * Math.min(k, 2)); }
        });
        ctx.globalAlpha = 1;
      }

      // ---------- mid: one island per concept ----------
      if (islandA > 0.01) {
        visibleConcepts.forEach((concept, index) => {
          const risen = arrival(concept.region + 0.6, now); if (risen <= 0) return;
          const [x, baseY] = toScreen(concept.wx, concept.wy);
          const y = baseY + (1 - risen) * 14;
          const r = concept.island * k * (0.55 + 0.45 * backOut(risen));
          if (x + r * 2 < 0 || x - r * 2 > width || y + r * 1.6 < 0 || y - r * 1.6 > height) return;
          ctx.globalAlpha = islandA * risen;
          const fresh = isNew(concept.born);
          blob(x, y, r * 1.16, index * 1.7); ctx.fillStyle = dark ? '#24505a' : '#a9d3d4'; ctx.fill();
          blob(x, y, r, index * 1.7); ctx.fillStyle = dark ? '#28403b' : '#ecedda'; ctx.fill();
          const rings = elevationRings(involvement.get(concept.id) || 0);
          for (let ring = 0; ring < rings; ring += 1) {
            // Each line is a fixed step up, so the lines bunch near the top of
            // a high concept exactly as they do on a real topographic map.
            const step = Math.pow(1 - ring / (rings + 0.55), 1.25);
            blob(x, y, r * step, index * 1.7 + ring * 0.35);
            ctx.strokeStyle = ring === 0
              ? (concept.id === selectedId ? accent : dark ? '#7fa39c' : '#6f958f')
              : alpha(ink, Math.min(0.7, 0.26 + ring * 0.09));
            ctx.lineWidth = ring === 0 ? (concept.id === selectedId ? 2.6 : 1.4) : 0.75 + ring * 0.08;
            if (ring === 0 && concept.status === 'contested') ctx.setLineDash([6, 4]);
            ctx.stroke(); ctx.setLineDash([]);
          }
          // A summit on the concepts most of the thinking rests on.
          if (rings >= 4 && r > 34) {
            const peak = r * 0.07;
            ctx.beginPath();
            ctx.moveTo(x - peak, y + peak * 0.6); ctx.lineTo(x, y - peak); ctx.lineTo(x + peak, y + peak * 0.6);
            ctx.closePath();
            ctx.strokeStyle = alpha(ink, 0.55); ctx.lineWidth = 1; ctx.stroke();
          }
          if (fresh) { ctx.fillStyle = accent; ctx.font = '9px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('NEW', x, y - r * 1.25); }
          if (starA < 0.5) label(concept.name, x, y - r * 1.05 - 10, `italic 600 ${Math.max(13, Math.min(21, 15 * Math.max(k, 0.9)))}px "Playfair Display", Georgia, serif`, ink);
        });
        ctx.globalAlpha = 1;
      }

      // ---------- fog sits on the land, under the landmarks ----------
      if (islandA > 0.01) {
        world.records.forEach((record) => {
          if (record.type !== 'inquiry' || !record.fog) return;
          const owner = conceptById.get(record.conceptId); if (!owner || !seen(record.born) || !seen(owner.born)) return;
          const [x, y] = toScreen(record.wx, record.wy);
          const r = Math.max(15, Math.min(104, owner.island * 0.46 * k));
          if (x + r * 2 < 0 || x - r * 2 > width || y + r * 2 < 0 || y - r * 2 > height) return;
          ctx.globalAlpha = islandA * (0.55 + recordA * 0.45);
          const seed = [...record.id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 97;
          fogPatch(x, y, r, record.fog, seed, drift);
          ctx.globalAlpha = 1;
        });
      }

      // ---------- boats offshore, one for each recorded boundary ----------
      if (islandA > 0.01) {
        world.boundaries.forEach((boundary) => {
          const owner = conceptById.get(boundary.conceptId); if (!owner || !seen(owner.born)) return;
          const [x, y] = toScreen(boundary.wx, boundary.wy);
          const s = Math.max(4, Math.min(13, owner.island * 0.17 * k));
          if (x < -40 || x > width + 40 || y < -40 || y > height + 40) return;
          ctx.globalAlpha = islandA;
          const chosen = selected?.kind === 'boundary' && selected.boundary.id === boundary.id;
          ctx.fillStyle = chosen ? accent : dark ? '#e7ddc6' : '#4c4334';
          ctx.strokeStyle = ctx.fillStyle as string; ctx.lineWidth = Math.max(1, s * 0.16);
          boat(x, y, s);
          if (chosen) { ctx.beginPath(); ctx.arc(x, y, s * 2.1, 0, 7); ctx.strokeStyle = accent; ctx.lineWidth = 1.5; ctx.stroke(); }
          ctx.globalAlpha = 1;
        });
      }

      // At the closest distance the definition owns the middle of its island.
      // Claim that ground before any landmark is labelled, so a long title
      // steps aside for it instead of printing straight through it.
      if (deepA > 0.01) {
        visibleConcepts.forEach((concept) => {
          if (!concept.definition) return;
          const [x, y] = toScreen(concept.wx, concept.wy);
          const span = Math.min(190, 46 * k);
          ctx.font = `italic ${Math.min(17, 3.4 * k)}px "Playfair Display", Georgia, serif`;
          const lines = Math.max(1, Math.ceil(ctx.measureText(concept.definition).width / span));
          placed.push([x - span / 2 - 6, y - 26, span + 12, lines * 19 + 44]);
        });
      }

      // ---------- near: the landmarks on the island ----------
      if (recordA > 0.01) {
        world.records.forEach((record) => {
          const owner = conceptById.get(record.conceptId); if (!owner || !seen(record.born) || !seen(owner.born)) return;
          if (record.type === 'inquiry' && !record.fog) return;
          const [x, y] = toScreen(record.wx, record.wy);
          if (x < -60 || x > width + 60 || y < -60 || y > height + 60) return;
          const s = Math.max(5, Math.min(16, owner.island * 0.17 * k));
          const tone = css(RECORD_TONE[record.type]);
          ctx.globalAlpha = recordA;
          ctx.fillStyle = tone; ctx.strokeStyle = tone; ctx.lineWidth = Math.max(1.2, s * 0.18);
          drawGlyph(GLYPH_FOR[record.type], x, y, s * 2.6);
          if (selected?.kind === 'record' && selected.record.id === record.id) {
            ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, s * 2.2, 0, 7); ctx.stroke();
          }
          // A name grows with the zoom. Far out, where a screen holds many
          // islands, it is cut so the ground stays readable; once you are in
          // close on one island there is room, and the title is given whole.
          // Nothing collides: label() drops any name that would overlap one
          // already drawn.
          const room = k >= 3 ? Infinity : Math.round(18 + 9 * k);
          if (recordA > 0.45) label(record.label.length > room ? `${record.label.slice(0, room - 1)}…` : record.label, x, y + s * 2.4, '13px Spectral, Georgia, serif', alpha(ink, 0.92));
          ctx.globalAlpha = 1;
        });
      }

      // ---------- closest: the definition itself ----------
      if (deepA > 0.01) {
        ctx.globalAlpha = deepA;
        visibleConcepts.forEach((concept) => {
          const [x, y] = toScreen(concept.wx, concept.wy); if (x < -400 || x > width + 400 || y < -400 || y > height + 400) return;
          ctx.font = '10px "JetBrains Mono", monospace'; ctx.fillStyle = accent; ctx.textAlign = 'center'; ctx.fillText(concept.definition ? 'DEFINITION' : 'NO DEFINITION YET', x, y - 10);
          ctx.fillStyle = fg; ctx.font = `italic ${Math.min(17, 3.4 * k)}px "Playfair Display", Georgia, serif`;
          if (concept.definition) wrap(concept.definition, x, y + 12, Math.min(190, 46 * k), 19);
        });
        ctx.globalAlpha = 1;
      }

      const nextLevel = k < 0.42 ? 0 : k < 1.5 ? 1 : 2;
      setLevel((current) => current === nextLevel ? current : nextLevel);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const zoomAt = (factor: number, mx: number, my: number) => {
      const v = view.current; const nk = Math.max(0.04, Math.min(9, v.tk * factor));
      const wx = (mx - width / 2) / v.k + v.x; const wy = (my - height / 2) / v.k + v.y;
      v.tx = wx - (mx - width / 2) / nk; v.ty = wy - (my - height / 2) / nk; v.tk = nk;
    };
    const onWheel = (event: WheelEvent) => { event.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX - r.left, event.clientY - r.top); };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    const pointers = new Map<number, [number, number]>(); let lastDistance = 0; let moved = false;
    const hitConcept = (mx: number, my: number) => world.concepts.find((concept) => {
      if (!seen(concept.born)) return false;
      const [x, y] = toScreen(concept.wx, concept.wy);
      return Math.hypot(x - mx, y - my) < Math.max(22, concept.island * view.current.k * 0.9);
    });
    const hitRecord = (mx: number, my: number) => view.current.k > 1.1 ? world.records.find((record) => {
      if (record.type === 'inquiry' && !record.fog) return false;
      const [x, y] = toScreen(record.wx, record.wy);
      return Math.hypot(x - mx, y - my) < 16;
    }) : undefined;
    const hitBoundary = (mx: number, my: number) => view.current.k > 0.4 ? world.boundaries.find((boundary) => {
      const [x, y] = toScreen(boundary.wx, boundary.wy);
      return Math.hypot(x - mx, y - my) < 16;
    }) : undefined;
    /* A route between two islands is a curve, so it is hit by walking the same
       curve the painter draws and taking the nearest sample. Without this a
       link could be seen but never asked about. */
    const hitLink = (mx: number, my: number) => {
      const v = view.current;
      if (v.k < 0.3) return undefined;
      let nearest: PhilosophicalLink | undefined;
      let best = 14;
      for (const link of conceptLinks) {
        const a = conceptById.get(link.fromId); const b = conceptById.get(link.toId);
        if (!a || !b || !seen(a.born) || !seen(b.born)) continue;
        const [x1, y1] = toScreen(a.wx, a.wy); const [x2, y2] = toScreen(b.wx, b.wy);
        const bend = link.type === 'contradicts' ? 0 : -26 * Math.min(v.k, 2);
        const cx = (x1 + x2) / 2; const cy = (y1 + y2) / 2 + bend;
        for (let i = 0; i <= 24; i += 1) {
          const t = i / 24; const u = 1 - t;
          const x = u * u * x1 + 2 * u * t * cx + t * t * x2;
          const y = u * u * y1 + 2 * u * t * cy + t * t * y2;
          const gap = Math.hypot(x - mx, y - my);
          if (gap < best) { best = gap; nearest = link; }
        }
      }
      return nearest;
    };
    let fling = { x: 0, y: 0, at: 0 };
    const down = (event: PointerEvent) => { canvas.setPointerCapture(event.pointerId); pointers.set(event.pointerId, [event.clientX, event.clientY]); moved = false; fling = { x: 0, y: 0, at: performance.now() }; };
    /** Wide screens keep the side panel over the right of the map: centre what is picked in the space left of it. */
    const panelShift = (k: number) => (width >= 760 ? 330 / (2 * k) : 0);
    const hitRegion = (mx: number, my: number) => {
      const v = view.current;
      let nearest = -1;
      let distance = Infinity;
      world.regionCenters.forEach((center, index) => {
        const [x, y] = toScreen(center.wx, center.wy);
        const radius = Math.max(32, (world.regionPlans[index]?.reach || 300) * v.k);
        const gap = Math.hypot((x - mx) / 1.2, (y - my) / 0.85);
        if (gap >= radius || gap >= distance || !world.concepts.some(concept => world.regionMemberships[index].has(concept.id) && seen(concept.born))) return;
        nearest = index; distance = gap;
      });
      return nearest;
    };
    const move = (event: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (!pointers.has(event.pointerId)) {
        const mx = event.clientX - r.left; const my = event.clientY - r.top;
        canvas.style.cursor = hitRecord(mx, my) || hitBoundary(mx, my) || hitConcept(mx, my) || hitLink(mx, my) || hitRegion(mx, my) >= 0 ? 'pointer' : 'grab';
        return;
      }
      const previous = pointers.get(event.pointerId)!; pointers.set(event.pointerId, [event.clientX, event.clientY]);
      const v = view.current;
      if (pointers.size === 1) {
        const dx = event.clientX - previous[0]; const dy = event.clientY - previous[1]; if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
        v.tx -= dx / v.k; v.ty -= dy / v.k; v.x = v.tx; v.y = v.ty;
        const t = performance.now(); const dt = Math.max(8, t - fling.at);
        fling = { x: fling.x * 0.6 + (dx / dt) * 0.4, y: fling.y * 0.6 + (dy / dt) * 0.4, at: t };
      }
      else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (lastDistance) zoomAt(d / lastDistance, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); lastDistance = d; moved = true; }
    };
    const up = (event: PointerEvent) => {
      const r = canvas.getBoundingClientRect(); const mx = event.clientX - r.left; const my = event.clientY - r.top; const v = view.current;
      // Let go of a drag and the sea keeps sliding a little before it settles.
      const glides = motionNow() === 'full' || motionNow() === 'calm';
      if (moved && pointers.size === 1 && glides && performance.now() - fling.at < 90 && Math.hypot(fling.x, fling.y) > 0.25) {
        v.tx -= (fling.x * 240) / v.k; v.ty -= (fling.y * 240) / v.k;
      }
      if (!moved && pointers.size === 1) {
        const record = hitRecord(mx, my);
        const boundary = record ? undefined : hitBoundary(mx, my);
        if (record) setSelection({ kind: 'record', record, conceptName: world.concepts.find((concept) => concept.id === record.conceptId)?.name || '' });
        else if (boundary) setSelection({ kind: 'boundary', boundary, conceptName: world.concepts.find((concept) => concept.id === boundary.conceptId)?.name || '' });
        else {
          const concept = v.k >= 0.42 ? hitConcept(mx, my) : null;
          if (concept) {
            setSelection({ kind: 'concept', concept });
            // Bring the island close enough to read, but never further than the
            // records level: the map should not leap past what was asked for.
            if (v.k < 1.4) { v.tk = 1.8; v.tx = concept.wx + panelShift(1.8); v.ty = concept.wy; }
            else { v.tx = concept.wx + panelShift(v.tk); v.ty = concept.wy; }
          } else {
            const link = hitLink(mx, my);
            const from = link ? conceptById.get(link.fromId) : undefined;
            const to = link ? conceptById.get(link.toId) : undefined;
            if (link && from && to) setSelection({ kind: 'link', link, from, to });
            else {
              const index = hitRegion(mx, my);
              if (index >= 0) {
                setSelection({ kind: 'region', region: world.regions[index], index });
                // Glide to the region and frame it, never pulling back from a closer view.
                const regionReach = world.regionPlans[index]?.reach || 300;
                const fitK = Math.min(0.9, (Math.min(width - (width >= 760 ? 330 : 0), height) * 0.42) / regionReach);
                v.tk = Math.max(v.tk, fitK);
                v.tx = world.regionCenters[index].wx + panelShift(v.tk); v.ty = world.regionCenters[index].wy;
              }
            }
          }
        }
      }
      pointers.delete(event.pointerId); if (pointers.size < 2) lastDistance = 0;
    };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    /* Export: for two frames the canvas draws at 2400 x 1600 with every region
       fitted and no panel reserved, then everything goes back as it was. */
    captureRef.current = async (take) => {
      const saved = { width, height, cw: canvas.width, ch: canvas.height, v: { ...view.current } };
      const W = 2400, H = 1600;
      width = W; height = H; canvas.width = W; canvas.height = H; ctx.setTransform(1, 0, 0, 1, 0, 0); refreshGround();
      const bounds = world.regionCenters.flatMap(({ wx, wy }, index) => world.regionMemberships[index].size ? [{ wx, wy, reach: world.regionPlans[index].reach }] : []);
      if (bounds.length) {
        const pad = 85;
        const left = Math.min(...bounds.map(({ wx, reach }) => wx - reach * ISLAND_LAND_REACH)) - pad, right = Math.max(...bounds.map(({ wx, reach }) => wx + reach * ISLAND_LAND_REACH)) + pad;
        const top = Math.min(...bounds.map(({ wy, reach }) => wy - reach * ISLAND_LAND_RISE)) - pad, bottom = Math.max(...bounds.map(({ wy, reach }) => wy + reach * ISLAND_LAND_RISE)) + pad;
        const k = Math.min(W / Math.max(1, right - left), H / Math.max(1, bottom - top));
        Object.assign(view.current, { x: (left + right) / 2, tx: (left + right) / 2, y: (top + bottom) / 2, ty: (top + bottom) / 2, k, tk: k });
      }
      try {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        await take(canvas);
      } finally {
        Object.assign(view.current, saved.v);
        width = saved.width; height = saved.height; canvas.width = saved.cw; canvas.height = saved.ch;
        const ratio = window.devicePixelRatio || 1; ctx.setTransform(ratio, 0, 0, ratio, 0, 0); refreshGround();
      }
    };
    return () => {
      captureRef.current = null;
      alive = false; cancelAnimationFrame(raf); observer.disconnect(); themeWatch.disconnect();
      canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
    };
  }, [world, links]);

  // Choosing something else closes the list that was open on the last concept.
  const listedFor = useRef<string | null>(null);
  const conceptInHand = selection?.kind === 'concept' ? selection.concept.id : null;
  if (listedFor.current !== conceptInHand) { listedFor.current = conceptInHand; if (listed) setListed(null); }
  const hadSelection = useRef(false);
  if (Boolean(selection) !== hadSelection.current) { hadSelection.current = Boolean(selection); if (selection && !sheetOpen) setSheetOpen(true); }

  useEffect(() => {
    if (!focus) return;
    const concept = world.concepts.find(item => item.id === focus.id);
    if (!concept || (asOf && concept.born && concept.born > asOf + 86_399_999)) return;
    const v = view.current; v.tx = concept.wx; v.ty = concept.wy; v.tk = 1.6;
    setSelection({ kind: 'concept', concept });
  }, [focus, world, asOf]);

  const goLevel = (index: number) => {
    const v = view.current; v.tk = LEVELS[index][1];
    if (index === 0 && world.concepts.length) {
      const xs = world.concepts.map((concept) => concept.wx); const ys = world.concepts.map((concept) => concept.wy);
      v.tx = (Math.min(...xs) + Math.max(...xs)) / 2 + (canvasRef.current && canvasRef.current.clientWidth >= 760 ? 330 / (2 * LEVELS[0][1]) : 0);
      v.ty = (Math.min(...ys) + Math.max(...ys)) / 2;
    }
    if (index > 0) {
      // Closer in, a fixed zoom with no recentring lands on open water as
      // often as on land. Go to what is selected, and otherwise to the island
      // nearest where the person is already looking, so the jump keeps its
      // place instead of throwing them out to sea.
      const target = selection?.kind === 'concept' ? selection.concept
        : world.concepts.length
          ? world.concepts.reduce((nearest, concept) =>
              Math.hypot(concept.wx - v.tx, concept.wy - v.ty) < Math.hypot(nearest.wx - v.tx, nearest.wy - v.ty) ? concept : nearest)
          : undefined;
      if (target) { v.tx = target.wx; v.ty = target.wy; }
    }
  };
  const zoom = (factor: number) => { const v = view.current; v.tk = Math.max(0.04, Math.min(9, v.tk * factor)); };
  /* Recentre: the middle of everything you have, at the whole-world distance.
     Panning far enough out leaves open water in every direction with no way
     back; this is the way back. */
  const recentre = () => {
    const v = view.current;
    if (!world.concepts.length) { v.tx = 0; v.ty = 0; v.tk = LEVELS[0][1]; return; }
    const xs = world.concepts.map((concept) => concept.wx);
    const ys = world.concepts.map((concept) => concept.wy);
    v.tk = LEVELS[0][1];
    v.tx = (Math.min(...xs) + Math.max(...xs)) / 2
      + (canvasRef.current && canvasRef.current.clientWidth >= 760 ? 330 / (2 * LEVELS[0][1]) : 0);
    v.ty = (Math.min(...ys) + Math.max(...ys)) / 2;
  };
  const regionDetail = selection?.kind === 'region' ? regions.find(region => region.id === selection.region.id) : undefined;
  const regionConcepts = selection?.kind === 'region' ? world.concepts.filter((concept) => world.regionMemberships[selection.index]?.has(concept.id) && (!asOf || !concept.born || concept.born <= asOf + 86_399_999)) : [];
  const sharedRegionCount = regionConcepts.filter(concept =>
    world.regionMemberships.reduce((count, ids) => count + Number(ids.has(concept.id)), 0) > 1).length;
  const openConcept = (concept: WorldConcept) => { setSelection({ kind: 'concept', concept }); const v = view.current; v.tx = concept.wx; v.ty = concept.wy; v.tk = 1.8; };
  const selectedBoundaries = selection?.kind === 'concept' ? world.boundaries.filter((boundary) => boundary.conceptId === selection.concept.id) : [];
  /* The routes drawn out of the selected island, written out: what it is
     joined to and in what way. Reading a dashed line off the canvas told you
     a connection existed and nothing else. */
  const conceptIndex = new Map(world.concepts.map((concept) => [concept.id, concept]));
  const selectedLinks = selection?.kind === 'concept'
    ? (links || []).flatMap((link) => {
      if (link.fromType !== 'concept' || link.toType !== 'concept') return [];
      const outward = link.fromId === selection.concept.id;
      const otherId = outward ? link.toId : link.fromId;
      if (!outward && link.toId !== selection.concept.id) return [];
      const other = conceptIndex.get(otherId);
      const self = conceptIndex.get(selection.concept.id);
      if (!other || !self) return [];
      return [{ link, other, outward, from: outward ? self : other, to: outward ? other : self }];
    })
    : [];

  return (
    <div className={cn("noesis-territory", fullScreen && "noesis-territory--fullscreen")}>
      <canvas ref={canvasRef} className="noesis-territory__canvas" aria-label="Atlas map. Scroll or pinch to zoom anywhere, drag to pan, select a region, concept, landmark, or boundary." />
      <TerritoryMapControls names={LEVELS.map(([name]) => name)} level={level} goLevel={goLevel} zoom={zoom}
        recentre={recentre} recentreLabel="Recentre the map on your islands"
        onExport={async (format) => {
          if (!captureRef.current) throw new Error('The map is still drawing. Try again in a moment.');
          await captureRef.current((canvas) => exportCanvas({ canvas, title: 'My Atlas', subtitle: `${world.concepts.length} concepts in ${world.regionCenters.length} regions`, format }));
        }} exportLabel="Export the Atlas" fullScreen={fullScreen} onToggleFullScreen={onToggleFullScreen} />
      <aside className="noesis-territory__panel" aria-label="Selection" data-open={sheetOpen ? 'true' : 'false'}>
        {/* On a phone the panel is a sheet: it stays out of the map until it is
            asked for, and opens on its own when something is selected. */}
        <button type="button" className="noesis-territory__handle" aria-expanded={sheetOpen} onClick={() => setSheetOpen((open) => !open)}>
          <span>{selection?.kind === 'concept' ? selection.concept.name
            : selection?.kind === 'region' ? selection.region.name
              : selection?.kind === 'record' ? selection.record.label
                : selection?.kind === 'boundary' ? selection.boundary.text
                  : selection?.kind === 'link' ? `${selection.from.name} ${linkPhrase(selection.link.type, true)} ${selection.to.name}`
                    : 'Map key'}</span>
          <i aria-hidden="true">{sheetOpen ? '▾' : '▴'}</i>
        </button>
        {selection?.kind === 'region' && (
          <div className="noesis-territory__card">
            <div className="flex items-center justify-between gap-2">
              <span className="noesis-territory__eyebrow">Region</span>
              <Button variant="ghost" size="sm" onClick={() => setSelection(null)}>Close</Button>
            </div>
            <h2>{selection.region.name}</h2>
            {!asOf && (regionDetail?.description || regionDetail?.explanation) && <p className="break-words">{regionDetail.description || regionDetail.explanation}</p>}
            {!asOf && regionDetail && <dl className="my-3 grid grid-cols-2 gap-2 text-xs">
              <div><dt>Positions</dt><dd className="font-semibold">{regionDetail.positionIds.length}</dd></div>
              <div><dt>Inquiries</dt><dd className="font-semibold">{regionDetail.inquiryIds.length}</dd></div>
              <div><dt>Sources</dt><dd className="font-semibold">{regionDetail.sourceIds.length}</dd></div>
              <div><dt>Practices</dt><dd className="font-semibold">{regionDetail.practiceIds.length}</dd></div>
            </dl>}
            <p>{regionConcepts.length} concept{regionConcepts.length === 1 ? '' : 's'}
              {sharedRegionCount > 0 ? ' · ' + sharedRegionCount + ' shared with other regions' : ''}</p>
            <div className="flex flex-wrap gap-2 pb-2">
              <Button size="sm" variant="outline" onClick={() => {
                const center = world.regionCenters[selection.index]; if (!center) return;
                const v = view.current; v.tx = center.wx; v.ty = center.wy; v.tk = 0.75;
              }}>Zoom to region</Button>
              {regionDetail && <Button size="sm" variant="ghost" onClick={() => onOpenRegion?.(regionDetail.id)}>Region details</Button>}
            </div>
            <div className="flex flex-wrap gap-1.5">{regionConcepts.map((concept) => <Pill key={concept.id} tone="concept" onClick={() => openConcept(concept)}>{concept.name}</Pill>)}</div>
          </div>
        )}
        {selection?.kind === 'link' && (
          <div className="noesis-territory__card">
            <div className="flex items-center justify-between gap-2">
              <span className="noesis-territory__eyebrow" style={{ color: `hsl(var(${LINK_TONE(selection.link.type)}))` }}>Connection</span>
              <Button variant="ghost" size="sm" onClick={() => setSelection(null)}>Close</Button>
            </div>
            <h2>{selection.from.name}</h2>
            <p style={{ color: `hsl(var(${LINK_TONE(selection.link.type)}))` }}>{linkPhrase(selection.link.type, true)} <strong>{selection.to.name}</strong></p>
            {selection.link.note
              ? <p className="break-words italic">{selection.link.note}</p>
              : <p>No explanation was written for this connection.</p>}
            <p className="text-xs">
              {selection.link.createdFrom === 'manual' ? 'You made this connection.'
                : selection.link.createdFrom === 'suggestion' ? 'Suggested by Noesis, and kept.'
                  : 'Made by Noesis from your records.'}
            </p>
            <div className="flex flex-wrap gap-2 pb-2">
              <Button size="sm" variant="outline" onClick={() => setSelection({ kind: 'concept', concept: selection.from })}>Open {selection.from.name}</Button>
              <Button size="sm" variant="outline" onClick={() => setSelection({ kind: 'concept', concept: selection.to })}>Open {selection.to.name}</Button>
            </div>
          </div>
        )}
        {selection?.kind === 'concept' && (
          <div className="noesis-territory__card">
            <span className="noesis-territory__eyebrow">Concept{selection.concept.status ? ` · ${selection.concept.status}` : ''}</span>
            <h2>{selection.concept.name}</h2>
            {selection.concept.definition ? <p className="italic">{selection.concept.definition}</p> : <p>No definition yet.</p>}
            <div className="noesis-territory__stats">
              {(['position', 'inquiry', 'source', 'work', 'practice', 'annotation'] as RecordType[]).map((type) => {
                const held = world.records.filter((record) => record.conceptId === selection.concept.id && record.type === type);
                return (
                  <button key={type} type="button" disabled={!held.length} aria-pressed={listed === type}
                    onClick={() => setListed((current) => current === type ? null : type)}>
                    <b>{held.length}</b>
                    <span>{RECORD_NOUN[type]}</span>
                  </button>
                );
              })}
            </div>
            {listed && (() => {
              const held = world.records.filter((record) => record.conceptId === selection.concept.id && record.type === listed);
              if (!held.length) return null;
              return (
                <div className="noesis-scrollbox grid gap-1">
                  <span className="noesis-territory__eyebrow">{RECORD_NOUN[listed]} · {held.length}</span>
                  {held.map((record) => (
                    <button key={record.id} type="button" className="text-left text-xs leading-5 underline-offset-2 hover:underline"
                      onClick={() => setSelection({ kind: 'record', record, conceptName: selection.concept.name })}>
                      {record.label}
                      {record.type === 'inquiry' && !record.fog
                        ? <span className="text-muted-foreground"> · fog cleared</span>
                        : record.detail ? <span className="text-muted-foreground"> · {record.detail}</span> : null}
                    </button>
                  ))}
                </div>
              );
            })()}
            {selectedLinks.length > 0 && (
              <div className="grid gap-1.5">
                <span className="noesis-territory__eyebrow">Connections · {selectedLinks.length}</span>
                {selectedLinks.map(({ link, other, outward, from, to }) => (
                  <button key={link.id} type="button" className="text-left text-xs leading-5 underline-offset-2 hover:underline"
                    onClick={() => setSelection({ kind: 'link', link, from, to })}>
                    <i aria-hidden="true" className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                      style={{ background: `hsl(var(${LINK_TONE(link.type)}))` }} />
                    <span style={{ color: `hsl(var(${LINK_TONE(link.type)}))` }}>{linkPhrase(link.type, outward)}</span>
                    {' '}{other.name}
                  </button>
                ))}
              </div>
            )}
            {selectedBoundaries.length > 0 && (
              <div className="grid gap-1.5">
                <span className="noesis-territory__eyebrow">Boundaries · {selectedBoundaries.length}</span>
                {selectedBoundaries.map((boundary) => (
                  <button key={boundary.id} type="button" className="text-left text-xs leading-5 underline-offset-2 hover:underline"
                    onClick={() => setSelection({ kind: 'boundary', boundary, conceptName: selection.concept.name })}>
                    <b className="font-mono text-label uppercase tracking-wider">{boundary.kind}</b> · {boundary.text}
                  </button>
                ))}
              </div>
            )}
            <Button type="button" size="sm" onClick={() => onOpen({ type: 'concept', id: selection.concept.id })}>Open concept</Button>
          </div>
        )}
        {selection?.kind === 'boundary' && (
          <div className="noesis-territory__card">
            <span className="noesis-territory__eyebrow">Boundary of {selection.conceptName}</span>
            <h3>{selection.boundary.text}</h3>
            <p>This is what you recorded as <b>{selection.boundary.kind}</b> for {selection.conceptName}.</p>
            {selection.boundary.reason && <p className="italic">{selection.boundary.reason}</p>}
            <Button type="button" size="sm" onClick={() => onOpen({ type: 'concept', id: selection.boundary.conceptId })}>Open {selection.conceptName}</Button>
          </div>
        )}
        {selection?.kind === 'record' && (
          <div className="noesis-territory__card">
            <span className="noesis-territory__eyebrow">{selection.record.type === 'practice' ? 'praxis' : selection.record.type} · on {selection.conceptName}</span>
            <h3>{selection.record.label}</h3>
            {selection.record.type === 'position' && typeof selection.record.confidence === 'number' && (
              <p><b>{selection.record.confidence}%</b> stated confidence — what you say you hold, not a score for the evidence.</p>
            )}
            {selection.record.type === 'inquiry' && (
              <p>{selection.record.fog ? `Still under fog · ${selection.record.detail || 'open'}.` : 'The fog has cleared on this one.'}</p>
            )}
            {selection.record.type !== 'position' && selection.record.type !== 'inquiry' && selection.record.detail && <p>{selection.record.detail}</p>}
            {selection.record.type !== 'annotation' && (
              <Button type="button" size="sm" onClick={() => onOpen({ type: selection.record.type, id: selection.record.id.split(':').slice(1).join(':') })}>
                Open {selection.record.type === 'practice' ? 'praxis' : selection.record.type}
              </Button>
            )}
          </div>
        )}
        {!selection && (
          <div className="noesis-territory__card">
            <span className="noesis-territory__eyebrow">Nothing selected</span>
            <p>Scroll or pinch to zoom anywhere — no need to pick something first. Far out, each region is a coastline; closer in, every concept is an island; closer still, its records are landmarks on the ground.</p>
          </div>
        )}
        {/* One key, behind one button. Two open legends took more of the rail
            than the selection they were meant to explain. */}
        <div className="noesis-territory__key">
          <button type="button" className="noesis-territory__keybutton" aria-expanded={key} aria-controls="atlas-key"
            onClick={() => setKey((open) => !open)}>
            <Info className="size-4" aria-hidden="true" />
            <span>{key ? 'Hide the key' : 'What the map means'}</span>
          </button>
          {key && (
            <div id="atlas-key" className="noesis-territory__card mt-2">
              <span className="noesis-territory__eyebrow">What the landmarks mean</span>
              <div className="mt-2 grid gap-1.5 text-xs">
                <p className="mb-1 text-xs">Every landmark is the glyph its own tab uses, so a record looks the same on the map as it does in the navigation.</p>
                {[
                  ['Coast', 'a region, seen from above. The bigger the coastline, the more concepts have settled in it'],
                  ['Island', 'a concept up close. It grows with the records, notes and links resting on it, so a worked concept is a bigger island than an untouched one'],
                  ['Contours', 'one line per doubling of what rests on the concept — they crowd toward a summit on the ones carrying the most'],
                  ['Route', 'a dashed line between two islands, coloured by what the connection does. There is one only where you have linked two concepts, so a map with no links has none. Press one to read it.'],
                  ['Flag', 'a position — the same planted flag the Positions tab wears'],
                  ['Fog', 'an open inquiry lying over the ground; it thins with a working answer and clears when resolved'],
                  ['Book', 'a source, from the Library tab'],
                  ['Sheet', 'a work, from the Works tab'],
                  ['Target', 'praxis — a practice, experiment or commitment'],
                  ['Ink trail', 'an annotation, from the Annotations tab'],
                  ['Boat', 'a boundary: what this concept is not'],
                ].map(([name, text]) => (
                  <span key={name} className="flex items-start gap-2">
                    <KeyGlyph mark={name} />
                    <span><b className="font-mono text-label uppercase tracking-wider">{name}</b> — {text}</span>
                  </span>
                ))}
              </div>
              <span className="noesis-territory__eyebrow mt-4 block">Link colours</span>
              <div className="mt-2 grid gap-1.5 text-xs">
                {[['--stage-act', 'supports · strengthens · coheres'], ['--stage-claim', 'challenges · weakens · contradicts'], ['--stage-encounter', 'defines · refines · exemplifies'], ['--stage-examine', 'explains · depends on · derived from'], ['--stage-integrate', 'tested by · expressed in']].map(([tone, text]) => (
                  <span key={tone} className="flex items-center gap-2"><i className="inline-block h-[3px] w-5 rounded" style={{ background: `hsl(var(${tone}))` }} />{text}</span>
                ))}
              </div>
            </div>
          )}
        </div>
        {selection && <button type="button" className={cn('noesis-territory__clear')} onClick={() => setSelection(null)}>Clear selection</button>}
      </aside>
    </div>
  );
}
