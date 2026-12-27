import type { FigurePart } from '../artifact-figure';
import {
  arc, bandsOf, blade, circle, cos, curve, DOWN, grown, lerp, line, middleOut, mix, PI, PROFILES, range, ray, sin, sparkle, spread, TAU, UP,
  type FigureDrawing, type Pen, type Point,
} from './pen';

/* The owl, wings open, on its branch.
     Concepts    wing feathers
     Positions   breast plates
     Inquiries   the eyes, then the ruff of the face
     Praxis      tail feathers
     Sources     leaves on the branch
     Works       crown plumes
     Annotations stars overhead */
export function drawOwl({ by, pen, rand }: FigureDrawing) {
  // Posture. Every roll is made here, so no record or connection can shift the next one.
  const lift = lerp(-0.3, 0.8, rand());
  const arm = lerp(54, 72, rand());
  const long = lerp(74, 104, rand());
  const plump = lerp(0.95, 1.28, rand());
  const nod = lerp(-0.13, 0.13, rand());
  const face = Math.floor(rand() * 3);
  const ear = lerp(0.65, 1.35, rand());
  const earOut = lerp(0, 1, rand());
  const plate = Math.floor(rand() * 3);
  const tailCut = Math.floor(rand() * 3);
  const slope = lerp(-0.06, 0.06, rand());
  const bend = lerp(-6, 9, rand());
  const lead = rand() > 0.5 ? 1 : 0;
  const first = lerp(0.1, 0.9, rand());
  const blunt = rand() > 0.5;

  const neck = { x: 0, y: -36 };
  const base = { x: 0, y: 90 };
  const head = pen.turned(nod, neck);
  const wide = 33 * plump;

  // What cannot move takes its place first; stars at the end of a blade can slide along it.
  drawOverhead(pen, by.annotation, head.place({ x: 0, y: -103 }));
  drawTail(pen, by.practice, tailCut, base);
  drawBranch(pen, by.source, slope, bend, base);

  // Wings
  const wings: [FigurePart[], FigurePart[]] = [[], []];
  by.concept.forEach((part, index) => wings[(index + lead) % 2].push(part));
  const most = Math.max(wings[0].length, wings[1].length);
  const slots = Math.max(7, most + (most < 6 ? 2 : 0));
  ([-1, 1] as const).forEach((side, which) => {
    const mine = wings[which];
    const shoulder = { x: side * 27, y: -27 };
    const raise = 0.12 + lift * 0.8;
    const wrist = { x: shoulder.x + side * cos(raise) * arm, y: shoulder.y - sin(raise) * arm };
    const lit = new Map(spread(mine.length, slots, first).map((slot, index) => [slot, mine[index]]));
    const heading = (angle: number) => side > 0 ? angle : PI - angle;
    const tips: Point[] = [];
    for (let slot = slots - 1; slot >= 0; slot -= 1) {
      const t = slot / (slots - 1);
      const part = lit.get(slot);
      const root = mix(wrist, shoulder, t * 0.84);
      const angle = heading(lerp(-lift - 0.36, 1.4, t * (1.25 - 0.25 * t)));
      const full = pen.room(root.x, root.y, angle, lerp(long, 50, t * t * 0.5 + t * 0.5));
      const width = Math.min(11, 90 / slots) * (blunt ? 1.12 : 0.95);
      const feather = blade(root.x, root.y, angle, full * (part ? grown(part) : 0.84), width * (part ? 1 : 0.86), blunt ? PROFILES.round : PROFILES.feather, side * 0.06);
      if (part) {
        const clear = 0.3 + bandsOf(part) * 0.06;
        pen.lit(part, feather.d + feather.bands(part, 0.24, 0.075), 0.2);
        pen.faint(feather.spine + feather.barbs(clear, 0.88, 6), 0.55);
        const star = pen.star(part, feather.seats());
        tips.push(star);
        if (mine.length <= 7) pen.bone(root, star);
      } else {
        pen.faint(feather.d, 0.42, 0.035);
        pen.faint(feather.spine, 0.26);
        if (slot === 0) tips.push(feather.tip);
      }
    }
    // The wing's edge: along the arm, out to the first feather, back through the lit ones.
    pen.bone(shoulder, wrist, ...tips.reverse(), { x: side * wide * 1.02, y: 14 });
    pen.joint(wrist);
    if (!lit.get(0)) pen.joint(tips[0]);
    // Coverts lie over the roots of the long feathers.
    for (const [count, length, opacity] of [[8, 27, 0.5], [7, 15, 0.6]] as const) {
      for (const index of range(count)) {
        const t = (index + 0.5) / count;
        const root = mix(wrist, shoulder, t * 0.94);
        pen.faint(blade(root.x, root.y, heading(lerp(-lift * 0.7 - 0.1, 1.42, t)), length, 5.2, PROFILES.round).d, opacity, 0.06);
      }
    }
    pen.faint(curve([{ x: shoulder.x, y: shoulder.y - 7 }, mix(shoulder, wrist, 0.5), wrist].map((point, index) => index === 1 ? { x: point.x, y: point.y - 6 } : point)), 0.8, 0, 1.2);
  });

  // Body
  const flank = [{ x: wide * 0.72, y: -40 }, { x: wide * 1.32, y: 0 }, { x: wide * 1.08, y: 60 }, base];
  const mirror = ({ x, y }: Point) => ({ x: -x, y });
  const pair = ({ x, y }: Point) => `${x} ${y}`;
  pen.faint(`M${pair(mirror(flank[0]))}C${pair(mirror(flank[1]))} ${pair(mirror(flank[2]))} ${pair(base)}C${pair(flank[2])} ${pair(flank[1])} ${pair(flank[0])}Q0 -31 ${pair(mirror(flank[0]))}Z`, 0.88, 0.09, 1.3);
  const side = (y: number) => {
    let width = 0;
    for (const step of range(41)) {
      const t = step / 40;
      const u = 1 - t;
      const at = (axis: 'x' | 'y') => u * u * u * flank[0][axis] + 3 * u * u * t * flank[1][axis] + 3 * u * t * t * flank[2][axis] + t * t * t * flank[3][axis];
      if (at('y') <= y) width = at('x');
    }
    return width;
  };
  drawPlates(pen, by.position, side, plate);
  const hip = { x: wide * 0.98, y: 34 };
  const jaw = { x: 20, y: -39 };
  const shoulder = { x: 27, y: -27 };
  pen.bone(head.place(jaw), shoulder, { x: wide * 1.02, y: 14 }, hip, base, mirror(hip), { x: -wide * 1.02, y: 14 }, mirror(shoulder), head.place(mirror(jaw)));

  drawHead(head, by.inquiry, face, ear, earOut);
  drawCrown(head, by.work, by.annotation.length > 0);
}

/* Up to eleven tail feathers make one fan; more make two, long under short. */
function drawTail(pen: Pen, parts: FigurePart[], cut: number, base: Point) {
  const two = parts.length > 11;
  const rows = two
    ? [{ parts: parts.slice(0, 14), length: 82, slots: 14, half: 0.8 }, { parts: parts.slice(14), length: 56, slots: Math.max(6, parts.length - 14), half: 0.78 }]
    : [{ parts, length: 80, slots: Math.max(3 + (parts.length > 1 && parts.length % 2 === 0 ? 1 : 0), parts.length), half: 0 }];
  if (two && parts.length < 20) {
    const outer = Math.ceil(parts.length * 0.58);
    rows[0] = { ...rows[0], parts: parts.slice(0, outer), slots: outer, half: 0.057 * outer };
    rows[1] = { ...rows[1], parts: parts.slice(outer), slots: parts.length - outer, half: 0.09 * (parts.length - outer - 1) };
  }
  for (const row of rows) {
    const order = middleOut(row.slots);
    const lit = new Map(row.parts.map((part, index) => [order[index], part]));
    const stars: Point[] = [];
    for (const slot of range(row.slots)) {
      const part = lit.get(slot);
      const u = row.slots === 1 ? 0 : slot / (row.slots - 1) * 2 - 1;
      const half = row.half || Math.min(0.8, 0.105 * (row.slots - 1));
      const angle = DOWN - u * half;
      // Wedge, round or forked.
      const shape = [1 - u * u * 0.2, 1 - u * u * 0.05, 0.86 + u * u * 0.14][cut];
      const root = { x: u * Math.min(two ? 17 : 11, 3 * row.slots), y: 74 };
      const feather = blade(root.x, root.y, angle, pen.room(root.x, root.y, angle, row.length * shape) * (part ? grown(part) : 0.72), Math.min(8.5, 3.4 + 26 / row.slots), two ? PROFILES.quill : PROFILES.round, -u * 0.05);
      if (part) {
        pen.lit(part, feather.d + feather.bands(part, 0.36, 0.085), 0.2);
        pen.faint(two ? feather.spine : feather.spine + feather.barbs(0.4 + bandsOf(part) * 0.06, 0.88, 5), two ? 0.35 : 0.5);
        const star = pen.star(part, feather.seats());
        if (row === rows[0]) pen.bone(base, star);
        else stars.push(star);
      } else {
        pen.faint(feather.d, 0.42, 0.04);
        pen.faint(feather.spine, 0.28);
      }
    }
    pen.bone(...stars);
  }
}

function drawBranch(pen: Pen, parts: FigurePart[], slope: number, bend: number, base: Point) {
  const perSide = Math.ceil(parts.length / 2);
  const step = perSide > 5 ? 96 / (perSide - 1) : 20;
  const half = Math.max(74, Math.min(160, 62 + (perSide - 1) * step));
  const height = (x: number) => 104 + slope * x + bend * (x * x) / 12000;
  const at = (x: number, drop = 0) => ({ x, y: height(x) + drop });
  const upper = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => at(u * half, -3.4 + Math.abs(u) * 2.6));
  const lower = [1, 0.55, 0.1, -0.35, -0.7, -1].map((u) => at(u * half, 3.6 - Math.abs(u) * 2.8));
  pen.faint(`${curve(upper)}${curve(lower, 'L')}Z`, 0.85, 0.18, 1.1);
  pen.faint(curve([-0.8, -0.3, 0.25, 0.75].map((u) => at(u * half, 0.4))), 0.3);
  // Legs and claws
  for (const side of [-1, 1]) {
    pen.faint(blade(side * 11, 70, DOWN - side * 0.17, 30, 6.5, PROFILES.leaf).d, 0.7, 0.1);
    for (const toe of [-1, 0, 1]) {
      const x = side * 17 + toe * 5;
      pen.faint(`M${side * 16} ${height(side * 16) - 7}Q${x + toe * 2} ${height(x) - 6} ${x} ${height(x) + 5}`, 0.85, 0, 1.7);
    }
  }
  const ends = [at(-half), at(half)];
  pen.bone(ends[0], { x: 0, y: height(0) }, ends[1]);
  pen.bone(base, { x: 0, y: height(0) });
  if (parts.length < 2) pen.joint(...ends.slice(0, 2 - parts.length));
  parts.forEach((part, index) => {
    const side = index % 2 ? -1 : 1;
    const place = Math.floor(index / 2);
    const x = side * (half - place * step);
    const up = place % 2 ? 1 : -1;
    const angle = side > 0 ? up * 0.72 : PI - up * 0.72;
    const root = at(x);
    const leaf = blade(root.x, root.y, angle, pen.room(root.x, root.y, angle, 31) * grown(part), 8, PROFILES.leaf);
    pen.lit(part, leaf.d + leaf.bands(part, 0.3, 0.13), 0.26);
    pen.faint(leaf.spine, 0.6);
    pen.star(part, leaf.seats(), root);
  });
  for (const side of [1, -1].slice(parts.length)) {
    const root = at(side * half);
    const leaf = blade(root.x, root.y, side > 0 ? -0.72 : PI + 0.72, 24, 6.5, PROFILES.leaf);
    pen.faint(leaf.d, 0.42, 0.04);
    pen.faint(leaf.spine, 0.3);
  }
}

/* Plates lie in rows like scales, closer together the more there are. */
function drawPlates(pen: Pen, parts: FigurePart[], side: (y: number) => number, style: number) {
  let size = 17;
  let cells: Point[] = [];
  for (; size > 10.6; size -= 0.4) {
    cells = [];
    range(12).forEach((row) => {
      const y = -20 + row * size * 0.98;
      if (y > 70) return;
      const room = side(y + size * 0.5) - size * 0.36;
      for (let x = row % 2 ? size * 0.55 : 0; x <= room; x += size * 1.1) cells.push({ x, y }, ...(x ? [{ x: -x, y }] : []));
    });
    if (cells.length >= Math.max(13, parts.length)) break;
  }
  const order = [...cells].sort((a, b) => (a.x * a.x * 1.3 + (a.y - 12) * (a.y - 12)) - (b.x * b.x * 1.3 + (b.y - 12) * (b.y - 12)) || a.y - b.y || a.x - b.x);
  // Whole pairs are taken together, so the plates stay even on both sides.
  const taken: Point[] = [];
  const odd: Point[] = [];
  for (const cell of order) {
    if (taken.length === parts.length) break;
    if (!cell.x) taken.push(cell);
    else if (parts.length - taken.length > 1 || odd.length) {
      const twin = odd.findIndex(({ x, y }) => x === -cell.x && y === cell.y);
      if (twin < 0) odd.push(cell);
      else if (parts.length - taken.length > 1) taken.push(...odd.splice(twin, 1), cell);
    }
  }
  taken.push(...order.filter((cell) => !taken.includes(cell)).slice(0, parts.length - taken.length));
  const lit = new Map(parts.map((part, index) => [taken[index], part]));
  const stars: Point[] = [];
  for (const cell of cells) {
    const part = lit.get(cell);
    const w = size * (part ? 0.5 : 0.4);
    const h = size * 0.92 * grown(part) * (part ? 1 : 0.8);
    const { x, y } = cell;
    const edge = [
      `Q${x - w} ${y + h * 0.78} ${x} ${y + h}Q${x + w} ${y + h * 0.78} ${x + w} ${y}`,
      `L${x - w} ${y + h * 0.42}L${x} ${y + h}L${x + w} ${y + h * 0.42}L${x + w} ${y}`,
      `C${x - w * 1.1} ${y + h * 0.7} ${x - w * 0.5} ${y + h * 0.7} ${x} ${y + h}C${x + w * 0.5} ${y + h * 0.7} ${x + w * 1.1} ${y + h * 0.7} ${x + w} ${y}`,
    ][style];
    if (part) {
      const bands = range(bandsOf(part)).map((index) => {
        const at = y + h * (0.5 + index * 0.1);
        const reach = w * (0.66 - index * 0.13);
        return arc({ x: x - reach, y: at }, { x, y: at + 2 }, { x: x + reach, y: at });
      }).join('');
      pen.lit(part, `M${x - w} ${y}${edge}Q${x} ${y - size * 0.14} ${x - w} ${y}Z${bands}`, 0.36);
      stars.push(pen.star(part, [{ x, y: y + size * 0.3 }]));
    } else pen.faint(`M${x - w} ${y}${edge}`, 0.4);
  }
  pen.web({ x: 0, y: -34 }, stars);
}

function drawHead(pen: Pen, parts: FigurePart[], face: number, ear: number, earOut: number) {
  const tip = { x: 27 + earOut * 11, y: -101 - 25 * ear };
  for (const side of [-1, 1]) {
    pen.faint(`M${side * 11} -100C${side * 17} -107 ${side * (tip.x - 9)} ${tip.y + 14} ${side * tip.x} ${tip.y}C${side * (tip.x + 4)} ${tip.y + 16} ${side * 40} -98 ${side * 36} -84`, 0.85, 0.1, 1.2);
    pen.faint(`M${side * 19} -99Q${side * (tip.x - 5)} ${tip.y + 17} ${side * (tip.x - 1)} ${tip.y + 7}`, 0.4);
  }
  pen.faint('M0 -104C24 -104 40 -88 39 -68C38 -48 20 -36 0 -33C-20 -36 -38 -48 -39 -68C-40 -88 -24 -104 0 -104Z', 0.9, 0.1, 1.3);
  pen.faint([
    'M0 -92C8 -98 32 -92 32 -70C32 -52 14 -46 0 -56C-14 -46 -32 -52 -32 -70C-32 -92 -8 -98 0 -92Z',
    'M0 -86C6 -100 36 -98 34 -72C32 -54 14 -46 0 -39C-14 -46 -32 -54 -34 -72C-36 -98 -6 -100 0 -86Z',
    circle(-16, -71, 16.5) + circle(16, -71, 16.5),
  ][face], 0.6, 0.05);
  if (face !== 1) for (const side of [-1, 1]) {
    pen.faint(range(18).map((index) => line(ray(side * 16, -71, index / 18 * TAU, 13.4), ray(side * 16, -71, index / 18 * TAU, 16))).join(''), 0.35);
  } else pen.faint(range(9).map((index) => line(ray(0, -66, UP + (index - 4) * 0.21, 25), ray(0, -66, UP + (index - 4) * 0.21, 31))).join(''), 0.4);
  pen.faint('M0 -67L5 -59L0 -47L-5 -59Z', 0.95, 0.5);
  // Brows
  pen.faint('M-3 -80Q-16 -92 -32 -86M3 -80Q16 -92 32 -86', 0.75, 0, 1.3);

  // The far view: ears, a round face, wide eyes and a beak.
  const half = [{ x: 0, y: -103 }, { x: 14, y: -101 }, tip, { x: 39, y: -76 }, { x: 35, y: -54 }, { x: 20, y: -39 }];
  const flip = ({ x, y }: Point) => ({ x: -x, y });
  pen.bone(...half, ...[...half].reverse().map(flip));
  pen.bone({ x: 0, y: -65 }, { x: 5, y: -58 }, { x: 0, y: -47 }, { x: -5, y: -58 }, { x: 0, y: -65 });
  pen.joint(tip, flip(tip));
  [-1, 1].forEach((side, index) => {
    const part = parts[index];
    const eye = { x: side * 16, y: -71 };
    const ring = range(9).map((corner) => ray(eye.x, eye.y, (corner + 0.5) * TAU / 8, 12.5));
    pen.bone(...ring);
    if (part) {
      const r = 10.6 * grown(part);
      pen.lit(part, circle(eye.x, eye.y, r) + range(bandsOf(part)).map((band) => circle(eye.x, eye.y, r - 2.2 - band * 2.4)).join(''), 0.42);
      pen.star(part, [eye]);
    } else {
      pen.faint(circle(eye.x, eye.y, 10.6), 0.75, 0.06);
      pen.faint(circle(eye.x, eye.y, 4.4), 0.7, 0.32);
      pen.joint(eye);
    }
  });
  // Every Inquiry after the second is an eye-spot in the ruff around the face.
  const ruff = parts.slice(2);
  const step = Math.min(0.34, TAU / Math.max(1, ruff.length));
  const ring = ruff.map((part, index) => {
    const angle = UP + (index - (ruff.length - 1) / 2) * step;
    const root = ray(0, -69, angle, ruff.length > 3 ? 30 : 17);
    const spot = blade(root.x, root.y, angle, 14 * grown(part), 4.7, PROFILES.leaf);
    pen.lit(part, spot.d + spot.bands(part, 0.62, 0.1), 0.34);
    return pen.star(part, [spot.on(0.5 / grown(part), 0), ...spot.seats()]);
  });
  pen.bone(...ring);
  if (ring.length) pen.bone({ x: 0, y: -103 }, ring[Math.floor((ring.length - 1) / 2)]);
}

/* Up to nine plumes make one crest; more make two, short before long. */
function drawCrown(pen: Pen, parts: FigurePart[], covered: boolean) {
  const outer = parts.length > 9 ? Math.ceil(parts.length * 0.54) : parts.length;
  const dense = outer < parts.length;
  const rows = [{ parts: parts.slice(0, outer), length: outer < parts.length ? 64 : covered ? 50 : 56 }, { parts: parts.slice(outer), length: 43 }];
  for (const row of rows) {
    const count = row.parts.length;
    const step = count > 1 ? Math.min(0.27, 2.36 / (count - 1)) : 0;
    const stars = row.parts.map((part, index) => {
      const u = index - (count - 1) / 2;
      const angle = UP + u * step;
      const root = { x: u * Math.min(5, 34 / count), y: -103 + Math.abs(u) * Math.min(0.8, 5 / count) };
      const plume = blade(root.x, root.y, angle, pen.room(root.x, root.y, angle, row.length - Math.abs(u * step) * 5) * grown(part), 6, dense ? PROFILES.quill : PROFILES.feather, Math.sign(u) * 0.07);
      pen.lit(part, plume.d + plume.bands(part, dense ? 0.56 : 0.3, 0.08), 0.3);
      pen.faint(dense ? plume.spine : plume.spine + plume.barbs(0.3 + bandsOf(part) * 0.06, 0.86, 5), 0.5);
      return pen.star(part, plume.seats(), row === rows[1] ? undefined : { x: 0, y: -102 });
    });
    if (row === rows[1]) pen.bone(...stars);
  }
}

function drawOverhead(pen: Pen, parts: FigurePart[], crown: Point) {
  if (!parts.length) return;
  const outer = parts.length > 12 ? Math.ceil(parts.length / 2) : parts.length;
  const rows = [{ parts: parts.slice(0, outer), r: 170 }, { parts: parts.slice(outer), r: 151 }];
  const middles: Point[] = [];
  rows.forEach(({ parts: row, r }) => {
    if (!row.length) return;
    const step = outer < parts.length ? 0.088 : 0.13;
    const at = (index: number) => UP + (index - (row.length - 1) / 2) * step;
    const reach = Math.max(0.3, (row.length - 1) / 2 * step + 0.1);
    pen.faint(curve(range(13).map((index) => ray(0, -6, UP + (index / 6 - 1) * reach, r))), 0.34);
    const stars = row.map((part, index) => {
      const { x, y } = ray(0, -6, at(index), r);
      pen.lit(part, sparkle(x, y, part), 0.4);
      return pen.star(part, [{ x, y }, ...[-0.03, 0.03, -0.05, 0.05].map((off) => ray(0, -6, at(index) + off, r))]);
    });
    pen.bone(...stars);
    middles.push(stars[Math.floor((stars.length - 1) / 2)]);
  });
  pen.bone(...middles, crown);
}
