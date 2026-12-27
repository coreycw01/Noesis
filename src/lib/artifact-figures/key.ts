import type { FigurePart } from '../artifact-figure';
import {
  arc, bandsOf, blade, circle, closed, cos, curve, DOWN, grown, lerp, line, middleOut, PI, PROFILES, range, ray, sin, sparkle, spread, TAU, UP,
  type FigureDrawing, type Pen, type Point,
} from './pen';

/* The key, bow up and bit down.
     Concepts    petals of the bow
     Positions   teeth
     Inquiries   the keyhole, then a rosette of them
     Praxis      collars on the shaft
     Sources     ribbons
     Works       crown finials
     Annotations stars overhead */
const BOW = { x: 0, y: -62 };

export function drawKey({ by, pen: page, rand }: FigureDrawing) {
  // Posture. Every roll is made here, so no record or connection can shift the next one.
  const lean = lerp(-0.12, 0.12, rand());
  const reachRoll = rand();
  const fewest = 4 + Math.floor(rand() * 4);
  const petal = Math.floor(rand() * 4);
  const firstPetal = rand();
  const cut = Math.floor(rand() * 3);
  const hand = rand() > 0.5 ? 1 : -1;
  const ward = range(24).map(() => rand());
  const shaftStyle = Math.floor(rand() * 3);
  const end = Math.floor(rand() * 3);
  const swell = rand();
  const footRoll = rand();
  const sway = lerp(-0.12, 0.12, rand());

  const pen = page.turned(lean);
  const crowned = by.work.length > 0;
  const many = by.practice.length > 12;
  const reach = lerp(61, crowned || many ? 65 : 82, reachRoll);
  const w = 6;

  // The rosette sets how wide the hub is.
  const asked = by.inquiry.length;
  const inner = asked > 8 ? Math.round(asked / 3) : asked;
  const ringOf = (count: number) => count < 2 ? 0 : Math.max(10, 5.4 / sin(PI / count));
  const innerRing = ringOf(inner);
  const outerRing = asked > inner ? Math.max(innerRing + 12, ringOf(asked - inner)) : 0;
  const hub = Math.max(reach * 0.29, asked > 1 ? Math.max(innerRing, outerRing) + 10 : 0);

  const collar = BOW.y + reach + 16;
  const rowsOfTeeth = by.position.length > 3 ? Math.ceil(by.position.length / 2) : by.position.length;
  const foot = Math.max(lerp(150, 167, footRoll), many ? 172 : by.practice.length + by.position.length > 9 ? 168 : 0);
  const top = collar + (many ? 8 : 11);
  const shaft = foot - 6 - top;
  const toothPitch = Math.max(10.5, Math.min(many ? 13 : 21, (shaft - by.practice.length * 6) / Math.max(2, rowsOfTeeth)));
  const collarRoom = shaft - toothPitch * Math.max(2, rowsOfTeeth);

  // What cannot move takes its place first; stars at the end of a blade can slide along it.
  drawOverhead(pen, by.annotation, reach, crowned);
  drawRibbons(pen, by.source, { collar, rows: rowsOfTeeth, sway, hand, w });
  drawShaft(pen, hub, collar, foot, shaftStyle, end, w);
  drawBow(pen, by.concept, { reach, hub, fewest, petal, firstPetal, crowned });

  // Hub and keyhole
  pen.faint(circle(BOW.x, BOW.y, hub), 0.9, 0.12, 1.3);
  pen.faint(circle(BOW.x, BOW.y, hub - 3), 0.45);
  pen.faint(range(36).map((index) => line(ray(BOW.x, BOW.y, index * TAU / 36, hub - 3), ray(BOW.x, BOW.y, index * TAU / 36, hub))).join(''), 0.4);
  pen.bone(...range(9).map((index) => ray(BOW.x, BOW.y, (index + 0.5) * TAU / 8, hub)));
  if (!asked || innerRing > 13) pen.faint(blade(0, BOW.y - 5, DOWN, asked ? 13 : 26, asked ? 3.6 : 7, PROFILES.keyhole).d, 0.8, 0.35);
  if (asked === 1) {
    const part = by.inquiry[0];
    const hole = blade(0, BOW.y - 10, DOWN, 28 * grown(part), 7.8, PROFILES.keyhole);
    pen.lit(part, hole.d + hole.bands(part, 0.56, 0.1, 0.2), 0.5);
    pen.star(part, [{ x: 0, y: BOW.y - 2 }], { x: 0, y: BOW.y + hub });
  }
  const holes = asked < 2 ? [] : by.inquiry.map((part, index) => {
    const ring = index < inner ? { r: innerRing, at: index, of: inner } : { r: outerRing, at: index - inner, of: asked - inner };
    const angle = UP + ring.at * TAU / ring.of;
    const root = ray(BOW.x, BOW.y, angle, ring.r - 4);
    const hole = blade(root.x, root.y, angle, 12 * grown(part), 3.8, PROFILES.keyhole);
    pen.lit(part, hole.d + hole.bands(part, 0.55, 0.11, 0.2), 0.45);
    return pen.star(part, [ray(BOW.x, BOW.y, angle, ring.r)]);
  });
  for (const ring of [holes.slice(0, inner), holes.slice(inner)]) if (ring.length) pen.bone(...ring, ring[0]);

  // Collar
  pen.faint(`M-15 ${collar}Q0 ${collar - 10} 15 ${collar}Q0 ${collar + 10} -15 ${collar}Z`, 0.9, 0.2, 1.2);
  pen.faint(`M-11 ${collar - 5}Q0 ${collar - 11} 11 ${collar - 5}M-11 ${collar + 5}Q0 ${collar + 11} 11 ${collar + 5}`, 0.6);
  const pitch = Math.min(15, collarRoom / Math.max(1, by.practice.length - (many ? 1 : 0)));
  by.practice.forEach((part, index) => {
    const y = top + 3 + index * pitch;
    const side = index % 2 ? -hand : hand;
    // Turned like a baluster: the collars swell and narrow down the shaft.
    const wide = (15 + 3.5 * sin(swell * TAU + index * (by.practice.length > 8 ? 0.42 : 1.1))) * grown(part);
    const h = Math.min(8.5, pitch * 0.72);
    const bands = range(bandsOf(part)).map((band) => {
      const x = (band - (bandsOf(part) - 1) / 2) * wide * 0.3;
      return arc({ x, y: y - h * 0.45 }, { x: x + 2, y }, { x, y: y + h * 0.45 });
    }).join('');
    pen.lit(part, `M${-wide} ${y}Q0 ${y - h} ${wide} ${y}Q0 ${y + h} ${-wide} ${y}Z${bands}`, 0.36);
    pen.star(part, [1, 0.85, 0.7, -1, -0.85, -0.7, 0.92, 0.78, 0.6, 0.45, -0.92, -0.78, -0.6].map((u) => ({ x: side * wide * u, y })), { x: 0, y });
  });

  drawTeeth(pen, by.position, { foot, pitch: toothPitch, hand, ward, cut, w });
  drawCrown(pen, by.work, reach);
}

function drawShaft(pen: Pen, hub: number, collar: number, foot: number, style: number, end: number, w: number) {
  const top = BOW.y + hub;
  const tip = [
    `Q0 ${foot + 13} ${-w} ${foot + 3}`,
    `L0 ${foot + 16}L${-w} ${foot + 3}`,
    `L${w * 1.7} ${foot + 6}Q0 ${foot + 17} ${-w * 1.7} ${foot + 6}L${-w} ${foot + 3}`,
  ][end];
  pen.faint(`M${-w} ${top}L${w} ${top}L${w} ${foot + 3}${tip}Z`, 0.9, 0.14, 1.3);
  const from = collar + 10;
  if (style === 0) pen.faint(line({ x: -2, y: from }, { x: -2, y: foot }) + line({ x: 2, y: from }, { x: 2, y: foot }), 0.4);
  if (style === 1) pen.faint(range(Math.floor((foot - from) / 9)).map((index) => `M${-w} ${from + index * 9 + 7}Q0 ${from + index * 9 + 5} ${w} ${from + index * 9}`).join(''), 0.42);
  if (style === 2) pen.faint(line({ x: 0, y: from }, { x: 0, y: foot }) + range(Math.floor((foot - from) / 12)).map((index) => closed(
    { x: 0, y: from + index * 12 }, { x: 2.4, y: from + index * 12 + 4 }, { x: 0, y: from + index * 12 + 8 }, { x: -2.4, y: from + index * 12 + 4 })).join(''), 0.42);
  // Two sides and a blunt end: a bar of metal, even far away
  pen.bone({ x: -w, y: top }, { x: -w, y: foot + 3 }, { x: 0, y: foot + 11 }, { x: w, y: foot + 3 }, { x: w, y: top });
  pen.joint({ x: 0, y: foot + 11 });
}

/* Up to ten petals make one whorl; more make two, the inner set between the outer. */
function drawBow(pen: Pen, parts: FigurePart[], { reach, hub, fewest, petal, firstPetal, crowned }: { reach: number; hub: number; fewest: number; petal: number; firstPetal: number; crowned: boolean }) {
  const outer = parts.length > 10 ? Math.ceil(parts.length / 2) : parts.length;
  const slots = Math.max(fewest, outer);
  const profile = [PROFILES.round, PROFILES.leaf, PROFILES.ogee, PROFILES.heart][petal];
  // Petals part at the shaft, or under the crown when there is one.
  const turn = crowned && slots % 2 ? 0 : 0.5;
  const whorls = [{ parts: parts.slice(0, outer), length: reach, turn }];
  if (outer < parts.length) whorls.push({ parts: parts.slice(outer), length: reach * 0.68, turn: 0.5 - turn });
  const tips: Point[] = [];
  const inside: Point[] = [];
  whorls.forEach((whorl, which) => {
    const offset = Math.floor(firstPetal * slots);
    const lit = new Map(spread(whorl.parts.length, slots).map((slot, index) => [(slot + offset) % slots, whorl.parts[index]]));
    range(slots).forEach((slot) => {
      const part = lit.get(slot);
      const angle = DOWN + (slot + whorl.turn) * TAU / slots;
      const root = ray(BOW.x, BOW.y, angle, hub * 0.88);
      const full = pen.room(root.x, root.y, angle, Math.max(16, whorl.length - hub * 0.88));
      const width = Math.min(30, full * 0.44, whorl.length * sin(PI / Math.max(4, slots)) * [0.8, 0.72, 0.68, 0.66][petal]);
      const shape = blade(root.x, root.y, angle, full * (part ? grown(part) : 0.92), width, profile);
      const heart = shape.on(0.14, 0);
      const core = blade(heart.x, heart.y, angle, full * 0.66 * (part ? grown(part) : 0.92), width * 0.58, profile);
      if (part) {
        pen.lit(part, shape.d + shape.bands(part, 0.3, 0.1), which ? 0.22 : 0.17);
        pen.faint(core.d + core.spine, 0.5, 0.05);
        const star = pen.star(part, shape.seats(petal === 3 ? 0.94 : 1, 0.5));
        (which ? inside : tips).push(star);
      } else {
        pen.faint(shape.d, 0.5, 0.05);
        pen.faint(core.d, 0.3);
        if (!which) { tips.push(shape.tip); pen.joint(shape.tip); }
      }
    });
  });
  // Between two petals the line keeps round, so the far view has a ring for a bow.
  const dip = reach * 0.92;
  const edge = slots > 9 ? tips : tips.flatMap((tip, slot) => [tip, ray(BOW.x, BOW.y, DOWN + (slot + turn + 0.5) * TAU / slots, dip)]);
  pen.bone(...edge, edge[0]);
  if (inside.length) pen.bone(...inside, inside[0]);
}

/* Three teeth or fewer are cut on one side of the bit; more are cut on both. */
function drawTeeth(pen: Pen, parts: FigurePart[], { foot, pitch, hand, ward, cut, w }: { foot: number; pitch: number; hand: number; ward: number[]; cut: number; w: number }) {
  const both = parts.length > 3;
  range(Math.max(2, parts.length)).forEach((index) => {
    const part = parts[index];
    const side = both && index % 2 ? -hand : hand;
    const y = foot - 5 - (both ? Math.floor(index / 2) : index) * pitch;
    const h = Math.min(15, pitch * 0.74) / 2;
    const long = (part ? lerp(25, 42, ward[index]) : lerp(18, 26, ward[index])) * grown(part);
    const at = (x: number, dy: number) => ({ x: side * (w + x), y: y + dy });
    const notch = Math.min(8, long * 0.3);
    const outline = [
      [at(0, -h), at(long, -h), at(long, -h * 0.35), at(long - notch, -h * 0.35), at(long - notch, h * 0.35), at(long, h * 0.35), at(long, h), at(0, h)],
      [at(0, -h * 0.6), at(long - notch * 1.6, -h * 0.6), at(long - notch * 1.6, -h), at(long, -h), at(long, h), at(long - notch * 1.6, h), at(long - notch * 1.6, h * 0.6), at(0, h * 0.6)],
      [at(0, -h), at(long - notch, -h), at(long, -h * 0.3), at(long, h * 0.3), at(long - notch, h), at(0, h)],
    ][cut];
    if (part) {
      const bands = range(bandsOf(part)).map((band) => line(at(5 + band * 3.6, -h * 0.6), at(5 + band * 3.6, h * 0.6))).join('');
      pen.lit(part, closed(...outline) + bands, 0.32);
      pen.star(part, [1, 0.88, 0.76, 0.64, 0.52].map((u) => at(long * u, 0)));
    } else {
      pen.faint(closed(...outline), 0.6, 0.1);
      pen.joint(at(long, 0));
    }
    // A tooth is a block, not a stroke.
    pen.bone(at(0, -h), at(long, -h), at(long, 0), at(long, h), at(0, h));
  });
}

function drawRibbons(pen: Pen, parts: FigurePart[], { collar, rows, sway, hand, w }: { collar: number; rows: number; sway: number; hand: number; w: number }) {
  // A few stream to one side, away from the teeth: one on each side would look like arms.
  const windy = parts.length < 6;
  const perSide = windy ? parts.length : Math.ceil(parts.length / 2);
  const low = rows > 3 ? 0.76 : rows > 2 ? 0.9 : rows > 1 && parts.length > 2 ? 0.96 : 1.1;
  const step = perSide > 1 ? Math.min(0.3, (low - 0.02) / (perSide - 1)) : 0;
  const middle = Math.min(low - (perSide - 1) / 2 * step, 0.95);
  const longest = perSide > 3 ? 128 : 108;
  // The bow they are tied in
  for (const side of [-1, 1]) pen.faint(`M0 ${collar}C${side * 10} ${collar - 13} ${side * 27} ${collar - 9} ${side * 24} ${collar + 1}C${side * 22} ${collar + 9} ${side * 9} ${collar + 6} 0 ${collar}Z`, 0.5, 0.06);
  pen.bone({ x: -w - 4, y: collar }, { x: w + 4, y: collar });
  const ribbon = (side: number, angle: number, length: number, part?: FigurePart) => {
    const heading = side > 0 ? angle : PI - angle;
    const root = ray(side * 3, collar, heading, perSide > 5 ? 11 : 4);
    const tip = ray(root.x, root.y, heading, length);
    // It leaves outward, then falls to its end.
    const bend = { x: lerp(root.x, tip.x, 0.62) + side * 5, y: lerp(root.y, tip.y, 0.28) - 9 };
    const wave = Math.min(8, 26 / Math.max(1, perSide)) * length / 128;
    const along = (t: number) => {
      const ripple = sin(t * TAU * 1.15) * wave * t;
      return {
        x: (1 - t) * (1 - t) * root.x + 2 * t * (1 - t) * bend.x + t * t * tip.x + side * sin(angle) * ripple,
        y: (1 - t) * (1 - t) * root.y + 2 * t * (1 - t) * bend.y + t * t * tip.y - cos(angle) * ripple,
      };
    };
    const across = (t: number) => {
      const a = along(Math.max(0, t - 0.02));
      const b = along(Math.min(1, t + 0.02));
      const size = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
      const half = lerp(1, perSide > 7 ? 3 : 5.4, t);
      return { x: -(b.y - a.y) / size * half, y: (b.x - a.x) / size * half };
    };
    const off = (t: number, sign: number) => { const p = along(t); const v = across(t); return { x: p.x + sign * v.x, y: p.y + sign * v.y }; };
    const steps = range(11).map((index) => index / 10);
    const d = `${curve(steps.map((t) => off(t, 1)))}${line(along(0.93)).replace('M', 'L')}${curve(steps.map((t) => off(1 - t, -1)), 'L')}Z`;
    if (!part) { pen.faint(d, 0.45, 0.05); return; }
    pen.lit(part, d + range(bandsOf(part)).map((index) => line(off(0.82 - index * 0.06, 1), off(0.82 - index * 0.06, -1))).join(''), 0.28);
    pen.faint(curve(steps.slice(1, 10).map(along)), 0.45);
    const star = pen.star(part, range(12).map((index) => along(0.95 - index * 0.045)));
    // Both edges and the cut end, so that far away it is a ribbon and not a limb. A full fan needs only one line each.
    if (!windy) pen.bone({ x: 0, y: collar }, along(0.36), along(0.7), star);
    else for (const sign of [1, -1]) pen.bone(...[0, 0.25, 0.5, 0.75, 1].map((t) => off(t, sign)), star);
  };
  parts.forEach((part, index) => {
    const side = !windy && index % 2 ? hand : -hand;
    const place = windy ? index : Math.floor(index / 2);
    const angle = middle + (place - (perSide - 1) / 2) * step + (perSide < 5 ? sway * side : 0);
    ribbon(side, angle, pen.room(side * 6, collar + 4, side > 0 ? angle : PI - angle, longest - (place % 2) * 9) * grown(part), part);
  });
  for (const angle of [1.1, 0.5].slice(parts.length)) ribbon(-hand, angle + sway * -hand, 58);
}

/* The finials stand on the rim of the bow, long and short in turn. */
function drawCrown(pen: Pen, parts: FigurePart[], reach: number) {
  if (!parts.length) return;
  const step = Math.min(0.24, 2.5 / Math.max(1, parts.length - 1));
  const r = reach * 0.8;
  pen.faint(circle(BOW.x, BOW.y, r) + circle(BOW.x, BOW.y, r - 3), 0.6);
  const foot = (index: number) => ray(BOW.x, BOW.y, UP + (index - (parts.length - 1) / 2) * step, r);
  parts.forEach((part, index) => {
    const angle = UP + (index - (parts.length - 1) / 2) * step;
    const { x, y } = foot(index);
    const tall = parts.length < 3 || index % 2 === (parts.length % 4 === 1 ? 0 : 1) || parts.length === 3 && index === 1;
    const finial = blade(x, y, angle, pen.room(x, y, angle, tall ? 46 : 33) * grown(part), 5.6, PROFILES.spear);
    pen.lit(part, finial.d + finial.bands(part, 0.34, 0.1), 0.32);
    pen.faint(finial.spine, 0.45);
    pen.star(part, finial.seats(1, 0.2), { x, y });
  });
  pen.bone(...parts.map((_, index) => foot(index)));
}

function drawOverhead(pen: Pen, parts: FigurePart[], reach: number, crowned: boolean) {
  if (!parts.length) return;
  const r = crowned ? 117 : reach + 34;
  const step = Math.min(0.2, 2.9 / Math.max(1, parts.length - 1));
  const span = Math.max(0.36, (parts.length - 1) / 2 * step + 0.12);
  pen.faint(curve(range(17).map((index) => ray(BOW.x, BOW.y, UP + (index / 8 - 1) * span, r))), 0.34);
  const stars = parts.map((part, index) => {
    const angle = UP + (index - (parts.length - 1) / 2) * step;
    const { x, y } = ray(BOW.x, BOW.y, angle, r);
    pen.lit(part, sparkle(x, y, part), 0.4);
    return pen.star(part, [{ x, y }, ...[-0.05, 0.05].map((off) => ray(BOW.x, BOW.y, angle + off, r))]);
  });
  pen.bone(...stars);
  pen.bone(stars[middleOut(stars.length)[0]], ray(BOW.x, BOW.y, UP, reach));
}
