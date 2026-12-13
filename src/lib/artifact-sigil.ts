import type { NoesisRouteTargetType } from './noesis-routes';
import { ARTIFACT_RING_LIMIT, artifactCrescent, artifactInkHex, balanceCrescentNodes, artifactRecordKey, artifactRecordKind, type Artifact, type ArtifactLook, type ArtifactNode, type ArtifactRecord } from './artifacts';

/* An Artifact, once it is finished, is a struck object: a pin, a sigil, a
   crest. This file is the whole of how one is drawn.

   Every Artifact has to look like itself and like no one else's, the way two
   snowflakes share their rules and not their shape. So nothing here is random
   and nothing here is decorative: each part of the figure is read off the
   records the person put in it, and the rules below are fixed. Two people with
   the same records in the same order would get the same sigil; nobody else
   will.

   The rules, in the order they are applied:
     01 Stars       one star per record, no more and no fewer.
     02 Base shape  where the stars sit: circle, shield, tablet, diamond, spiral.
     03 Node shape  each star wears the mark of its own kind.
     04 Line        geometric (thin, straight) or organic (thick, bowed).
     05 Colour      the kind used most sets the ink; the second kind tints the
                    connections the person wrote themselves.
     06 Rings       one ring per kind of record inside, a closed outer ring when
                    the Artifact is shared, a broken inner ring while an
                    Inquiry inside it is still open.
     07 Core        the glyph at the centre is the kind used most.
     08 Turn        the whole figure is rotated by the Artifact's own name. */

export type SigilKind = NoesisRouteTargetType;
export type SigilBase = 'circle' | 'shield' | 'tablet' | 'diamond' | 'spiral';

/* RULE 05 · the ink. One tone per kind, so a Position reads the same amber
   wherever it appears in a figure. */
export const SIGIL_TONES: Record<SigilKind, string> = {
  position: '#d2a24c',
  inquiry: '#9aa7d8',
  concept: '#8fb3c7',
  practice: '#c6a2c8',
  source: '#c9a227',
  work: '#cfae7a',
  annotation: '#b9b08f',
};

export const SIGIL_GOLD = '#c4a66e';

const SIGIL_BASE_READING: Record<SigilBase, string> = {
  circle: 'a circle',
  shield: 'a shield',
  tablet: 'a tablet',
  diamond: 'a diamond',
  spiral: 'a spiral',
};

const SIGIL_PLURALS: Record<SigilKind, string> = {
  concept: 'Concepts', inquiry: 'Inquiries', position: 'Positions', practice: 'Praxis',
  work: 'Works', source: 'Sources', annotation: 'Annotations',
};

export const SIGIL_BOX = 220;
const CENTRE = SIGIL_BOX / 2;

/* RULE 07 · the core glyph, one per kind, drawn in a 120 box and scaled into
   the middle of the figure. These are the marks from the design conversation:
   a hexagram for a Position, an eye for an Inquiry, a diamond in a circle for
   a Concept, a diamond over a circle for a Praxis, an arc for a Source. */
const ring = (r: number) => `M ${60 - r} 60 a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`;

const SIGIL_CORES: Record<SigilKind, string> = {
  position: 'M60 16 L98 82 L22 82 Z M60 104 L22 38 L98 38 Z',
  inquiry: 'M14 60 Q60 10 106 60 Q60 110 14 60 Z M60 38 a22 22 0 1 0 0.1 0',
  concept: 'M60 12 L108 60 L60 108 L12 60 Z M22 60 H98 M60 22 V98',
  practice: 'M60 10 L110 60 L60 110 L10 60 Z M60 26 a34 34 0 1 0 0.1 0 M26 60 H94 M60 26 V94',
  source: 'M18 44 Q60 20 102 44 M18 44 V82 Q60 58 102 82 V44 M60 32 V70',
  work: 'M32 16 H88 V104 H32 Z M44 38 H76 M44 56 H76 M44 74 H64',
  annotation: 'M46 20 V100 M46 20 H90 M46 100 H90 M21 60 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0',
};

/* RULE 03 · the mark each star wears, so a figure can be read without a
   legend: a triangle is a Position, a filled square a Concept, an open ring an
   Inquiry, a filled disc a Praxis, an arc a Source. */
function starMark(kind: SigilKind, x: number, y: number, r: number): { d: string; filled: boolean } {
  const f = (value: number) => Number(value.toFixed(1));
  const disc = `M${f(x - r)} ${f(y)} a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`;
  if (kind === 'position') return { d: `M${f(x)} ${f(y - r)} L${f(x + r)} ${f(y + r * 0.8)} L${f(x - r)} ${f(y + r * 0.8)} Z`, filled: false };
  if (kind === 'concept') return { d: `M${f(x - r)} ${f(y - r)} H${f(x + r)} V${f(y + r)} H${f(x - r)} Z`, filled: true };
  if (kind === 'inquiry') return { d: disc, filled: false };
  if (kind === 'practice') return { d: disc, filled: true };
  if (kind === 'work') return { d: `M${f(x)} ${f(y - r)} L${f(x + r)} ${f(y)} L${f(x)} ${f(y + r)} L${f(x - r)} ${f(y)} Z`, filled: true };
  if (kind === 'annotation') return { d: `M${f(x)} ${f(y - r)} L${f(x + r)} ${f(y)} L${f(x)} ${f(y + r)} L${f(x - r)} ${f(y)} Z`, filled: false };
  return { d: `M${f(x - r)} ${f(y + r * 0.5)} Q${f(x)} ${f(y - r * 1.1)} ${f(x + r)} ${f(y + r * 0.5)}`, filled: false };
}

/* RULE 08 · the turn. A small stable hash of the name, so the same Artifact
   always stands the same way up and two names almost never do. */
export function sigilSeed(text: string) {
  let hash = 0;
  for (let index = 0; index < text.length; index += 1) hash = (hash * 31 + text.charCodeAt(index)) % 100000;
  return hash;
}

/* RULE 02 · where a star sits on the base shape, for t between 0 and 1. */
function onBase(base: SigilBase, t: number, radius: number) {
  const corner = (sides: number, turn: number) => {
    const span = 1 / sides;
    const which = Math.floor(t / span);
    const into = (t - which * span) / span;
    const at = (k: number) => {
      const angle = ((360 / sides) * k + turn - 90) * Math.PI / 180;
      return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    };
    const a = at(which);
    const b = at(which + 1);
    return { x: a.x + (b.x - a.x) * into, y: a.y + (b.y - a.y) * into };
  };
  if (base === 'shield') return corner(3, 180);
  if (base === 'tablet') return corner(4, 45);
  if (base === 'diamond') return corner(4, 0);
  if (base === 'spiral') {
    const angle = (t * 540 - 90) * Math.PI / 180;
    const r = radius * (0.34 + t * 0.66);
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  }
  const angle = (t * 360 - 90) * Math.PI / 180;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

export const SIGIL_BASES: readonly SigilBase[] = ['circle', 'shield', 'tablet', 'diamond', 'spiral'];

/* A sigil has to be drawable from a saved Artifact and nothing else, so the
   base shape is read off the name rather than kept as a separate setting. The
   caller may still pass one, for the day an Artifact carries its own form. */
export function sigilBase(title: string): SigilBase {
  return SIGIL_BASES[sigilSeed(title) % SIGIL_BASES.length];
}

/* RULE 04 · what the records suggest. Positions, Concepts and Inquiries are
   argued, so they suggest a thin straight line; Praxis, Sources, Works and
   Annotations are lived, so they suggest a thick bowed one. It is only a
   suggestion: the person chooses. */
export function sigilSuggestsOrganic(kinds: readonly SigilKind[]) {
  const argued = kinds.filter((kind) => kind === 'position' || kind === 'concept' || kind === 'inquiry').length;
  return argued * 2 < kinds.length;
}

export interface ArtifactSigilStar {
  key: string;
  record: ArtifactRecord;
  kind: SigilKind;
  x: number;
  y: number;
  radius: number;
  d: string;
  fill: string;
  stroke: string;
}

export interface ArtifactSigilRing {
  r: number;
  opacity: number;
  width: number;
  dash?: string;
}

export interface ArtifactSigilChord {
  id: string;
  from: string;
  to: string;
  d: string;
}

export interface ArtifactSigil {
  box: number;
  tone: string;
  secondTone: string;
  base: SigilBase;
  organic: boolean;
  suggestsOrganic: boolean;
  strokeWidth: number;
  figure: string;
  crescent: boolean;
  spokes: string;
  chords: ArtifactSigilChord[];
  rings: ArtifactSigilRing[];
  stars: ArtifactSigilStar[];
  core: string;
  coreTransform: string;
  dominant: SigilKind | null;
  kinds: SigilKind[];
  stamp: string;
  tally: string;
  reading: string;
}

export interface ArtifactSigilOptions {
  /* The person's own choice of line, when they have made one. Left out, the
     records suggest it. */
  organic?: boolean;
  /* Closed outer ring: this Artifact has been shared. */
  shared?: boolean;
  base?: SigilBase;
}

/* The person's own settings beat the rules, one setting at a time: an ink they
   chose, a base they chose, rings they added, a core mark they chose, a line
   they chose. Everything they left alone is still read off the records. */
function lookOf(artifact: SigilSource): ArtifactLook {
  return artifact.look ?? {};
}

type SigilSource = Pick<Artifact, 'title'> & Partial<Pick<Artifact, 'id' | 'crescentMode' | 'look'>> & {
  nodes?: readonly ArtifactNode[];
  links?: readonly { id: string; from: string; to: string }[];
};

export function artifactSigil(artifact: SigilSource, options: ArtifactSigilOptions = {}): ArtifactSigil {
  const crescent = Boolean(artifact.crescentMode);
  const identity = artifact.id ?? artifact.title;
  const nodes = artifact.crescentMode === 'balanced'
    ? balanceCrescentNodes(identity, artifact.nodes ?? [])
    : artifact.nodes ?? [];
  const links = artifact.links ?? [];
  const title = artifact.title.trim() || 'Untitled Artifact';
  const seed = sigilSeed(title);
  const turn = seed % 360;
  const look = lookOf(artifact);
  const base = options.base ?? look.base ?? sigilBase(title);
  const kinds = nodes.map(({ record }) => record.type);

  const tally = new Map<SigilKind, number>();
  for (const kind of kinds) tally.set(kind, (tally.get(kind) ?? 0) + 1);
  const ranked = [...tally.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([kind]) => kind);
  const dominant = ranked[0] ?? null;
  const second = ranked[1] ?? dominant;
  const distinct = ranked.length;

  const suggestsOrganic = sigilSuggestsOrganic(kinds);
  const chosenLine = look.line ? look.line === 'organic' : undefined;
  const organic = options.organic ?? chosenLine ?? (!crescent && suggestsOrganic);
  const count = nodes.length;
  const strokeWidth = crescent ? (organic ? 2.8 : 1.7) : organic ? Number((4.4 + Math.min(count, 8) * 0.22).toFixed(2)) : 1;
  const radius = base === 'spiral' ? 76 : 72;

  /* RULE 01 · one star per record, set on the base shape and turned by the
     name. A single record sits at the centre; it has nothing to be placed
     against. */
  const stars: ArtifactSigilStar[] = nodes.map((node, index) => {
    const spot = count === 1
      ? { x: 0, y: 0 }
      : onBase(base, ((index / count) + (turn / 360)) % 1, radius);
    const kind = node.record.type;
    const starRadius = Number((3 + (tally.get(kind) ?? 1) * 0.45).toFixed(2));
    const scalePosition = (value: number) => value * SIGIL_BOX / 100;
    const x = crescent ? scalePosition(node.position.x) : Number((CENTRE + spot.x).toFixed(1));
    const y = crescent ? scalePosition(node.position.y) : Number((CENTRE + spot.y).toFixed(1));
    const mark = starMark(kind, x, y, crescent ? Math.min(4.8, starRadius) : starRadius);
    const tone = SIGIL_TONES[kind];
    return {
      key: artifactRecordKey(node.record),
      record: node.record,
      kind, x, y, radius: crescent ? Math.min(4.8, starRadius) : starRadius, d: mark.d,
      fill: mark.filled ? tone : 'none',
      stroke: mark.filled ? 'none' : tone,
    };
  });

  /* RULE 04 · the line through the stars. One kind only, and the line crosses
     itself into a star polygon; several kinds, and it walks them in order and
     every star also answers to the centre. */
  const step = distinct === 1 && count > 4 ? Math.max(2, Math.floor(count / 2)) : 1;
  const order: ArtifactSigilStar[] = [];
  const walked = new Set<number>();
  for (let index = 0, at = 0; index < stars.length; index += 1) {
    if (walked.has(at)) break;
    walked.add(at);
    order.push(stars[at]);
    at = (at + step) % stars.length;
  }

  const point = (star: ArtifactSigilStar) => `${star.x.toFixed(1)} ${star.y.toFixed(1)}`;
  const bowed = (a: ArtifactSigilStar, b: ArtifactSigilStar) => {
    const bow = 1.62;
    const mx = CENTRE + ((a.x + b.x) / 2 - CENTRE) * bow;
    const my = CENTRE + ((a.y + b.y) / 2 - CENTRE) * bow;
    return `Q${mx.toFixed(1)} ${my.toFixed(1)} ${point(b)}`;
  };

  let figure = '';
  if (crescent) {
    const { point, radius: shellRadius, sweep, inner } = artifactCrescent(identity);
    const coordinate = ({ x, y }: { x: number; y: number }) => `${(x * SIGIL_BOX / 100).toFixed(2)} ${(y * SIGIL_BOX / 100).toFixed(2)}`;
    const r = (shellRadius * SIGIL_BOX / 100).toFixed(2);
    const start = coordinate(point(0));
    figure = `M${start} A${r} ${r} 0 0 ${sweep} ${coordinate(point(1))} Q${coordinate(inner)} ${start} Z`;
  } else if (order.length > 1) {
    if (organic) {
      figure = order.map((star, index) => index === 0 ? `M${point(star)}` : bowed(order[index - 1], star)).join(' ');
      if (order.length > 2) figure += ` ${bowed(order[order.length - 1], order[0])}`;
    } else {
      figure = order.map((star, index) => `${index === 0 ? 'M' : 'L'}${point(star)}`).join(' ');
      if (order.length > 2) figure += ' Z';
    }
  }

  const spokes = !crescent && distinct > 1 && count > 1
    ? stars.map((star) => `M${CENTRE} ${CENTRE} L${point(star)}`).join(' ')
    : '';

  /* The connections the person wrote themselves bend through the middle, in
     the second kind's tone, so their own links are told apart from the figure
     the rules drew. */
  const byKey = new Map(stars.map((star) => [star.key, star]));
  const chords: ArtifactSigilChord[] = links.flatMap(({ id, from, to }) => {
    const a = byKey.get(from);
    const b = byKey.get(to);
    if (!a || !b || a === b) return [];
    return [{ id, from, to, d: `M${point(a)} Q${CENTRE} ${CENTRE} ${point(b)}` }];
  });

  /* RULE 06 · the rings. One per kind of record inside, plus any the person
     added. They are packed into the same band however many there are, so a
     figure with six added rings is still the same object and nothing falls off
     the edge of the plate. */
  const extra = Math.max(0, Math.min(ARTIFACT_RING_LIMIT, Math.trunc(look.rings ?? 0)));
  const drawn = crescent ? 1 : Math.max(distinct, 1);
  const total = drawn + extra;
  const spacing = Math.min(7, 46 / Math.max(total, 1));
  const rings: ArtifactSigilRing[] = [];
  for (let index = 0; index < total; index += 1) {
    const mine = index >= drawn;
    rings.push({
      r: Number((104 - index * spacing).toFixed(1)),
      opacity: Number(((mine ? 0.42 : 0.5) - index * 0.045).toFixed(2)),
      width: 1,
    });
  }
  if (options.shared) rings.unshift({ r: 108, opacity: 0.85, width: 1.4 });
  const open = tally.get('inquiry') ?? 0;
  if (open) rings.push({ r: Number(Math.max(44, 104 - total * spacing - 8).toFixed(1)), opacity: 0.55, width: 1, dash: `${3 + open * 3} 6` });

  const coreKind = look.core ?? dominant;
  const coreScale = 0.3 + Math.min(distinct, 4) * 0.045;
  const coreOffset = CENTRE - 60 * coreScale;

  const tallyText = ranked.map((kind) => {
    const total = tally.get(kind) ?? 0;
    return `${total} ${total === 1 ? artifactRecordKind[kind] : SIGIL_PLURALS[kind]}`;
  }).join(' · ');

  const reading = crescent
    ? count === 0 ? 'Add a Collection record to place the first point.'
      : artifact.crescentMode === 'balanced'
        ? 'Records are spaced evenly along the crescent. Each kind of record has its own mark.'
        : 'Move points freely to shape the constellation. Each kind of record keeps its own mark.'
    : count === 0
    ? 'Nothing in it yet. Add a record and its star appears; the figure grows with every one.'
    : [
      `${count} ${count === 1 ? 'star, for the one record' : 'stars, one per record'}${count > 1 ? `, set on ${SIGIL_BASE_READING[base]}` : ''}.`,
      organic
        ? 'The line is thick and bows outward.'
        : count > 1 ? 'The line is thin and straight.' : '',
      "Each star wears its own kind's mark.",
      distinct === 1
        ? count > 4 ? `One kind only, so the line crosses itself every ${step} stars.` : 'One kind only.'
        : `${distinct} kinds, so every star also answers to the centre.`,
      chords.length
        ? `${chords.length} ${chords.length === 1 ? 'connection' : 'connections'} of your own bend through the middle.`
        : 'No connections of your own yet, so the middle is clear.',
      `${distinct} ${distinct === 1 ? 'ring' : 'rings'}, one per kind of record inside.`,
      extra ? `${extra} more ${extra === 1 ? 'ring' : 'rings'} you added.` : '',
      look.ink ? 'The ink is the one you chose.' : '',
      look.core ? `The mark at the centre is the one you chose: ${artifactRecordKind[coreKind!]}.` : '',
      options.shared ? 'The outermost ring is closed: this one is shared.' : '',
      open ? `The inner ring is broken because ${open === 1 ? 'an Inquiry is' : `${open} Inquiries are`} still open inside it.` : '',
    ].filter(Boolean).join(' ');

  const chosenInk = artifactInkHex(look.ink);
  return {
    box: SIGIL_BOX,
    tone: chosenInk ?? (dominant ? SIGIL_TONES[dominant] : SIGIL_GOLD),
    secondTone: chosenInk ?? (second ? SIGIL_TONES[second] : SIGIL_GOLD),
    base, organic, suggestsOrganic, strokeWidth,
    crescent, figure, spokes, chords, rings, stars,
    core: coreKind && !crescent ? SIGIL_CORES[coreKind] : '',
    coreTransform: `translate(${coreOffset.toFixed(1)} ${coreOffset.toFixed(1)}) scale(${coreScale.toFixed(2)})`,
    dominant,
    kinds: ranked,
    stamp: String(seed % 900 + 100),
    tally: tallyText,
    reading,
  };
}
