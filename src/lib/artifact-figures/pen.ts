import type { ArtifactRecordType } from '../artifacts';
import type { ArtifactFigureShape, FigurePart } from '../artifact-figure';

/* What the figures are drawn with. Only + - * / and square roots are used, in
   the engine and here: those give the same answer in every browser and on the
   server, where Math.sin and Math.pow may differ in the last digit. */

export interface Point { x: number; y: number }

const BOX = 184;
export const PI = 3.141592653589793;
export const TAU = PI * 2;
export const DOWN = PI / 2;
export const UP = -PI / 2;

export function sin(angle: number) {
  let a = angle - Math.round(angle / TAU) * TAU;
  if (a > PI / 2) a = PI - a;
  if (a < -PI / 2) a = -PI - a;
  const s = a * a;
  return a * (1 - s / 6 * (1 - s / 20 * (1 - s / 42 * (1 - s / 72 * (1 - s / 110 * (1 - s / 156))))));
}
export const cos = (angle: number) => sin(angle + PI / 2);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: Point, b: Point, t: number): Point => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
export const ray = (x: number, y: number, angle: number, length: number): Point => ({ x: x + cos(angle) * length, y: y + sin(angle) * length });
export const range = (count: number) => Array.from({ length: Math.max(0, count) }, (_, index) => index);
const tenth = (value: number) => Math.round(value * 10) / 10 || 0;
const fine = (value: number) => Math.round(value * 1000) / 1000 || 0;
const xy = ({ x, y }: Point) => `${fine(x)} ${fine(y)}`;

/* A connected part grows up to 35% longer, and carries a band per connection. */
export const bandsOf = (part?: FigurePart) => part ? Math.min(4, Math.max(0, part.degree)) : 0;
export const grown = (part?: FigurePart) => 1 + 0.35 * bandsOf(part) / 4;

/** Which of `count` places `total` things take when they are spread evenly, starting early or late. */
export const spread = (total: number, count: number, start = 0.5) =>
  range(total).map((index) => Math.min(count - 1, Math.floor((index + start) / total * count)));

/** The places from 0 to count - 1, middle first, then outward in pairs. */
export const middleOut = (count: number) =>
  range(count).sort((a, b) => Math.abs(a - (count - 1) / 2) - Math.abs(b - (count - 1) / 2) || a - b);

/* Paths are written in the figure's own coordinates. Only M, L, C, Q and Z are
   used, so a path can be turned by turning its numbers. */
export const line = (...points: Point[]) => points.map((point, index) => `${index ? 'L' : 'M'}${xy(point)}`).join('');
export const closed = (...points: Point[]) => `${line(...points)}Z`;

/** A bow from one point to another and back again, so it adds a line to a part and takes nothing from its fill. */
export const arc = (from: Point, over: Point, to: Point) => `M${xy(from)}Q${xy(over)} ${xy(to)}Q${xy(over)} ${xy(from)}`;

/** A smooth line through every point. */
export function curve(points: readonly Point[], start = 'M') {
  let d = `${start}${xy(points[0])}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[Math.max(0, i - 1)];
    const b = points[i];
    const c = points[i + 1];
    const e = points[Math.min(points.length - 1, i + 2)];
    d += `C${xy({ x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 })} ${xy({ x: c.x - (e.x - b.x) / 6, y: c.y - (e.y - b.y) / 6 })} ${xy(c)}`;
  }
  return d;
}

export function circle(x: number, y: number, r: number) {
  const k = r * 0.5523;
  return `M${xy({ x: x - r, y })}C${xy({ x: x - r, y: y - k })} ${xy({ x: x - k, y: y - r })} ${xy({ x, y: y - r })}`
    + `C${xy({ x: x + k, y: y - r })} ${xy({ x: x + r, y: y - k })} ${xy({ x: x + r, y })}`
    + `C${xy({ x: x + r, y: y + k })} ${xy({ x: x + k, y: y + r })} ${xy({ x, y: y + r })}`
    + `C${xy({ x: x - k, y: y + r })} ${xy({ x: x - r, y: y + k })} ${xy({ x: x - r, y })}Z`;
}

/* A blade is any part with a spine: a feather, a petal, a leaf, a keyhole. Its
   outline is half a profile, mirrored: curves of [along, across] pairs from the
   root (0, 0), measured in lengths and half-widths. */
export type Profile = readonly (readonly [number, number, number, number, number, number])[];
export const PROFILES = {
  feather: [[0.25, 1, 0.8, 1.05, 1, 0]],
  round: [[0.22, 0.5, 0.46, 1.1, 0.78, 1], [0.92, 0.9, 1, 0.5, 1, 0]],
  leaf: [[0.24, 0.9, 0.6, 1.4, 1, 0]],
  ogee: [[0.22, 0.6, 0.48, 1.4, 0.72, 0.92], [0.84, 0.6, 0.92, 0.2, 1, 0]],
  heart: [[0.25, 0.4, 0.55, 1.4, 0.9, 1.1], [1.08, 0.85, 1.06, 0.25, 0.94, 0]],
  quill: [[0.3, 0.1, 0.5, 1.25, 0.8, 0.95], [0.93, 0.8, 1, 0.45, 1, 0]],
  spear: [[0.06, 0.6, 0.12, 0.6, 0.2, 0.26], [0.3, 1.5, 0.62, 1.15, 1, 0]],
  keyhole: [[0, 0.55, 0.12, 1, 0.26, 1], [0.38, 1, 0.47, 0.75, 0.5, 0.42], [0.66, 0.55, 0.84, 0.66, 1, 0.8], [1, 0.5, 1, 0.3, 1, 0]],
} satisfies Record<string, Profile>;

/** At a point along a profile: half its width, and how far a bend has carried it. */
interface Sample { along: number; half: number; bent: number }
const samples = new Map<Profile, Sample[]>();

function sampleProfile(profile: Profile, along: number): Sample {
  let table = samples.get(profile);
  if (!table) {
    table = profile.flatMap(([a, b, e, f, g, h], index) => {
      const [p, q] = index ? [profile[index - 1][4], profile[index - 1][5]] : [0, 0];
      return range(33).map((step) => {
        const t = step / 32;
        const u = 1 - t;
        const sum = (from: number, one: number, two: number, to: number) => u * u * u * from + 3 * u * u * t * one + 3 * u * t * t * two + t * t * t * to;
        return { along: sum(p, a, e, g), half: sum(q, b, f, h), bent: sum(p * p, a * a, e * e, g * g) };
      });
    });
    samples.set(profile, table);
  }
  return table.reduce((near, entry) => Math.abs(entry.along - along) < Math.abs(near.along - along) ? entry : near);
}

export function blade(x: number, y: number, angle: number, length: number, width: number, profile: Profile = PROFILES.feather, bend = 0) {
  const c = cos(angle);
  const s = sin(angle);
  const flat = (u: number, v: number): Point => ({ x: x + c * u - s * v, y: y + s * u + c * v });
  const from = (index: number) => index ? [profile[index - 1][4], profile[index - 1][5]] : [0, 0];
  // A bend carries the tip sideways, by that share of the length. It is put on
  // the control points, so `on` finds the same outline by the same sums.
  const control = (along: number, across: number) => flat(along * length, across * width + bend * length * along * along);
  const sample = (along: number) => sampleProfile(profile, along);
  const on = (along: number, across: number) => flat(along * length, across * width + bend * length * sample(along).bent);
  let d = `M${xy(control(0, 0))}`;
  for (const [a, b, e, f, g, h] of profile) d += `C${xy(control(a, b))} ${xy(control(e, f))} ${xy(control(g, h))}`;
  for (let index = profile.length - 1; index >= 0; index -= 1) {
    const [a, b, e, f] = profile[index];
    const [g, h] = from(index);
    d += `C${xy(control(e, -f))} ${xy(control(a, -b))} ${xy(control(g, -h))}`;
  }
  const across = (along: number, bow: number) => {
    const { half } = sample(along);
    return arc(on(along, -half), on(along + bow * width / length, 0), on(along, half));
  };
  return {
    d: `${d}Z`,
    on,
    tip: control(1, 0),
    spine: curve([0, 0.25, 0.5, 0.75, 0.94].map((along) => on(along, 0))),
    /** Fine lines either side of the spine, from one point along it to another. */
    barbs: (start = 0.2, end = 0.86, count = 6) => range(count).map((index) => {
      const along = lerp(start, end, index / Math.max(1, count - 1));
      const reach = Math.min(1, along + width * 0.75 / length);
      const w = sample(reach).half * 0.84;
      return line(on(reach, w), on(along, 0), on(reach, -w));
    }).join(''),
    /** One engraved line across the blade per connection. */
    bands: (part: FigurePart | undefined, start: number, step: number, bow = 0.5) =>
      range(bandsOf(part)).map((index) => across(start + index * step, bow)).join(''),
    /** Seats for a star along the spine, the best first. */
    seats: (first = 1, last = 0.35) => range(14).map((index) => on(lerp(first, last, index / 13), 0)),
  };
}

/** A small star, for the Annotations that stand over a figure. */
export function sparkle(x: number, y: number, part?: FigurePart, size = 7) {
  const r = size * grown(part);
  const points = range(16).map((index) => ray(x, y, UP + index * TAU / 16, index % 4 === 0 ? r : index % 4 === 2 ? r * 0.62 : r * 0.34));
  return closed(...points) + range(bandsOf(part)).map((index) => {
    // One band on each long arm in turn
    const angle = UP + index * TAU / 4;
    const at = ray(x, y, angle, r * 0.62);
    return line(ray(at.x, at.y, angle + PI / 2, 2.3), ray(at.x, at.y, angle - PI / 2, 2.3));
  }).join('');
}

/** Numbers from 0 to 1 that follow from the seed and nothing else. */
export function dice(seed: string) {
  let h = 2166136261;
  for (let index = 0; index < seed.length; index += 1) h = Math.imul(h ^ seed.charCodeAt(index), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

type Drawing = Pick<ArtifactFigureShape, 'faint' | 'lit' | 'bones' | 'joints'> & { seats: Map<FigurePart, Point> };
export const newDrawing = (): Drawing => ({ faint: [], lit: [], bones: [], joints: [], seats: new Map() });

/* Two stars closer than this would put one icon over another. */
const STAR_GAP = 10;

export interface Pen {
  /** A line of the figure that belongs to no record. */
  faint: (d: string, opacity?: number, fill?: number, width?: number) => void;
  /** The part a record builds. */
  lit: (part: FigurePart, d: string, fill?: number) => void;
  bone: (...points: Point[]) => void;
  joint: (...points: Point[]) => void;
  /** Sets a record's star on the first of its seats with room, or just beside one, and returns where. */
  star: (part: FigurePart, seats: readonly Point[], from?: Point) => Point;
  /** Joins each of these to the nearest that is already joined, starting from one point. */
  web: (from: Point, points: readonly Point[]) => void;
  /** The longest a part may be drawn from here so that it still fits once fully grown. */
  room: (x: number, y: number, angle: number, wanted: number) => number;
  /** The same drawing, with everything turned about a point and optionally mirrored. */
  turned: (angle: number, about?: Point, flip?: boolean) => Pen;
  /** Where a point of a turned pen falls on the untouched drawing. */
  place: (point: Point) => Point;
}

export function newPen(drawing: Drawing, place: (point: Point) => Point = (point) => point): Pen {
  const turn = (d: string) => d.replace(/(-?[\d.]+(?:e[-+]?\d+)?) (-?[\d.]+(?:e[-+]?\d+)?)/g, (_, x: string, y: string) => {
    const at = settle({ x: Number(x), y: Number(y) });
    return `${at.x} ${at.y}`;
  });
  const settle = (point: Point) => { const { x, y } = place(point); return { x: tenth(x), y: tenth(y) }; };
  const bone = (...points: Point[]) => points.slice(1).forEach((point, index) => {
    const a = settle(points[index]);
    const b = settle(point);
    drawing.bones.push([a.x, a.y, b.x, b.y]);
  });
  return {
    faint: (d, opacity = 0.5, fill = 0, width = 1) => { drawing.faint.push({ d: turn(d), opacity, fill, width }); },
    lit: (part, d, fill = 0.18) => { drawing.lit.push({ key: part.key, d: turn(d), fill }); },
    bone,
    joint: (...points) => { drawing.joints.push(...points.map(settle)); },
    star: (part, seats, from) => {
      const taken = [...drawing.seats.values()];
      let best = seats[0];
      let widest = -1;
      const settles = (seat: Point) => {
        const { x, y } = settle(seat);
        const inside = Math.max(Math.abs(x), Math.abs(y)) <= 189;
        const gap = inside ? taken.reduce((least, other) => Math.min(least, (other.x - x) * (other.x - x) + (other.y - y) * (other.y - y)), STAR_GAP * STAR_GAP) : -1;
        if (gap > widest) { widest = gap; best = seat; }
        return gap >= STAR_GAP * STAR_GAP;
      };
      // A crowded part may have no seat clear of the others: then a step to the side of one will do.
      if (!seats.some(settles)) {
        [1, 2, 3].some((step) => seats.some(({ x, y }) => range(8).some((turn) => settles(ray(x, y, turn * TAU / 8, step)))));
      }
      drawing.seats.set(part, settle(best));
      if (from) bone(from, best);
      return best;
    },
    web: (from, points) => {
      const joined: Point[] = [from];
      const apart = (a: Point, b: Point) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
      const left = [...points].sort((a, b) => apart(from, a) - apart(from, b));
      for (const point of left) {
        bone(joined.reduce((near, other) => apart(point, other) < apart(point, near) ? other : near), point);
        joined.push(point);
      }
    },
    room: (x, y, angle, wanted) => {
      const a = place({ x, y });
      const b = place(ray(x, y, angle, 1));
      const reach = (at: number, step: number) => Math.abs(step) < 0.001 ? Infinity : ((step > 0 ? BOX : -BOX) - at) / step;
      return Math.max(8, Math.min(wanted, reach(a.x, b.x - a.x) / 1.35, reach(a.y, b.y - a.y) / 1.35));
    },
    turned: (angle, about = { x: 0, y: 0 }, flip = false) => newPen(drawing, ({ x, y }) => {
      const dx = (x - about.x) * (flip ? -1 : 1);
      const dy = y - about.y;
      return place({ x: about.x + dx * cos(angle) - dy * sin(angle), y: about.y + dx * sin(angle) + dy * cos(angle) });
    }),
    place,
  };
}

/** The records of each kind, in the order they were added. */
export type PartsOf = Record<ArtifactRecordType, FigurePart[]>;
export interface FigureDrawing { by: PartsOf; pen: Pen; rand: () => number }
