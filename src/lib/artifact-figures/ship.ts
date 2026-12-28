import type { FigurePart } from '../artifact-figure';
import {
  arc, bandsOf, blade, circle, closed, cos, curve, grown, lerp, line, mix, PI, PROFILES, range, ray, sin, spread,
  type FigureDrawing, type Pen, type Point,
} from './pen';

/* The ship under sail. It is drawn with the bow to the right and mirrored when
   the wind is the other way.
     Concepts    sails
     Positions   shields on the hull
     Inquiries   pennants, then flags along the stays
     Praxis      oars
     Sources     waves
     Works       the figurehead
     Annotations gulls */
const DECK = 62;

interface Hull { half: number; rail: (x: number) => number; at: (x: number, share: number) => Point }
interface Mast { x: number; top: Point; foot: Point; sails: FigurePart[] }

export function drawShip({ by, pen: page, rand }: FigureDrawing) {
  // Posture. Every roll is made here, so no record or connection can shift the next one.
  const west = rand() > 0.5;
  const heel = lerp(-0.05, 0.05, rand());
  const halfRoll = rand();
  const rise = lerp(11, 36, rand());
  const depth = lerp(36, 52, rand());
  const fewest = 1 + Math.floor(rand() * 3);
  const build = Math.floor(rand() * 3);
  const cut = Math.floor(rand() * 3);
  const tall = lerp(0.9, 1.06, rand());
  const belly = lerp(0.6, 1.15, rand());
  const kite = rand() > 0.5;
  const swell = rand();

  const pen = page.turned(heel, { x: 0, y: DECK + 40 }, west);
  const half = lerp(82, 104, halfRoll) - (by.work.length > 6 ? 10 : 0);
  const rail = (x: number) => { const u = x / half; return DECK + 4 - u * u * (rise + (u > 0 ? 16 : 6)); };
  const hull: Hull = {
    half, rail,
    at: (x, share) => { const u = x / half; return { x, y: lerp(rail(x), lerp(rail(x), DECK + depth, 1 - u * u * u * u), share) }; },
  };
  const bow = { x: half, y: rail(half) };
  const stern = { x: -half, y: rail(-half) };

  // What cannot move takes its place first; other stars can slide along their part.
  drawShields(pen, by.position, hull, kite);

  // Masts
  const jibs = by.concept.length >= 5 ? Math.min(4, Math.floor(by.concept.length / 5)) : 0;
  const square = by.concept.length - jibs;
  const count = Math.max(fewest, square > 13 ? 4 : square > 5 ? 3 : square > 2 ? 2 : 1, by.inquiry.length > 9 ? 3 : 1);
  const masts: Mast[] = range(count).map((index) => {
    const u = count === 1 ? 0 : index / (count - 1) * 2 - 1;
    const x = count === 1 ? -4 : lerp(-0.6, 0.5, (u + 1) / 2) * half;
    const height = (count === 1 ? 152 : 148 - (u - 0.1) * (u - 0.1) * 30) * tall;
    return { x, top: { x: x - 3, y: DECK - height }, foot: { x, y: rail(x) }, sails: [] };
  });
  const byHeight = [...masts].sort((a, b) => a.top.y - b.top.y || a.x - b.x);
  range(square).forEach((index) => byHeight[index % count].sails.push(by.concept[index]));

  drawGulls(pen, by.annotation, byHeight[0].top);
  const oars = placeOars(pen, by.practice.length, hull);
  drawWaves(pen, by.source, DECK + depth, swell, oarWater(oars));
  drawRigging(pen, masts, bow, stern);
  drawJibs(pen, by.concept.slice(square), masts[count - 1], bow);
  for (const mast of masts) drawSails(pen, mast, { width: count === 1 ? 54 : Math.min(47, 0.66 * half / (count - 1)), cut, belly });
  drawPennants(pen, by.inquiry, masts, bow, stern);
  drawHull(pen, hull, build);
  drawOars(pen, by.practice, oars);
  drawFigurehead(pen, by.work, bow);
}

function drawHull(pen: Pen, { half, rail, at }: Hull, build: number) {
  const across = (count: number) => range(count).map((index) => (index / (count - 1) * 2 - 1) * half);
  const top = across(9).map((x) => ({ x, y: rail(x) }));
  // The ends of the keel are drawn closer together, where it turns up.
  const keel = [1, 0.985, 0.94, 0.84, 0.62, 0.3, -0.05, -0.4, -0.7, -0.88, -0.96, -0.99, -1].map((u) => at(u * half, 1));
  pen.faint(`${curve(top)}${curve(keel, 'L')}Z`, 0.95, 0.15, 1.4);
  pen.faint(curve(across(9).map((x) => at(x * 0.985, 0.13))), 0.7);
  for (const share of [0.4, 0.62, 0.83]) pen.faint(curve(across(9).map((x) => at(x * lerp(0.98, 0.86, share), share))), 0.36);
  const bow = top[8];
  const stern = top[0];
  if (build === 0) {
    // A carved prow and a curling stern, as on a longship
    pen.faint(`M${bow.x - 3} ${bow.y + 6}C${bow.x + 9} ${bow.y - 6} ${bow.x + 13} ${bow.y - 22} ${bow.x + 6} ${bow.y - 32}C${bow.x + 1} ${bow.y - 39} ${bow.x - 8} ${bow.y - 33} ${bow.x - 3} ${bow.y - 26}`, 0.9, 0, 2);
    pen.faint(`M${stern.x + 2} ${stern.y + 6}C${stern.x - 9} ${stern.y - 6} ${stern.x - 12} ${stern.y - 20} ${stern.x - 4} ${stern.y - 27}C${stern.x + 2} ${stern.y - 31} ${stern.x + 7} ${stern.y - 24} ${stern.x + 2} ${stern.y - 21}`, 0.9, 0, 2);
  } else {
    // A raised stern deck, and on a bigger build a fore deck too
    const deck = (from: number, to: number, height: number) => {
      const a = { x: from * half, y: rail(from * half) };
      const b = { x: to * half, y: rail(to * half) };
      const posts = range(6).map((index) => mix(a, b, index / 5));
      pen.faint(closed(a, { x: a.x - 3, y: a.y - height }, { x: b.x, y: a.y - height + 4 }, b), 0.85, 0.12, 1.2);
      pen.faint(posts.slice(1, 5).map((post) => line(post, { x: post.x - 1, y: a.y - height + 2 })).join(''), 0.4);
      return [{ x: a.x - 3, y: a.y - height }, { x: b.x, y: a.y - height + 4 }, b];
    };
    const castle = deck(-1, -0.62, 17);
    pen.bone(stern, ...castle);
    if (build === 2) deck(0.94, 0.66, 10);
  }
  // The outline, so the far view reads as a ship from its lines alone
  pen.bone(stern, at(-0.93 * half, 0.86), at(-0.68 * half, 1), at(-0.3 * half, 1), at(0.3 * half, 1), at(0.7 * half, 1), at(0.93 * half, 0.86), bow);
  pen.bone(stern, { x: -0.45 * half, y: rail(-0.45 * half) }, { x: 0.35 * half, y: rail(0.35 * half) }, bow);
  pen.joint(stern, bow, at(-0.68 * half, 1), at(0.7 * half, 1));
}

function drawRigging(pen: Pen, masts: Mast[], bow: Point, stern: Point) {
  const sprit = { x: bow.x + 30, y: bow.y - 20 };
  pen.faint(closed({ x: bow.x - 12, y: bow.y + 3 }, { x: bow.x - 10, y: bow.y - 1 }, sprit, { x: sprit.x, y: sprit.y + 1.4 }), 0.85, 0.3);
  pen.bone(bow, sprit);
  for (const { x, top, foot } of masts) {
    pen.faint(closed({ x: x - 2.3, y: foot.y }, { x: top.x - 1, y: top.y }, { x: top.x + 1, y: top.y }, { x: x + 2.3, y: foot.y }), 0.9, 0.4);
    pen.bone(top, foot);
  }
  pen.joint(...masts.map(({ top }) => top));
  const last = masts[masts.length - 1];
  pen.faint(line(stern, ...masts.map(({ top }) => top), sprit) + line(last.top, bow), 0.34);
}

/* Jibs hang on the stay from the fore mast to the bowsprit. */
function drawJibs(pen: Pen, parts: FigurePart[], mast: Mast, bow: Point) {
  const tack = { x: bow.x + 27, y: bow.y - 18 };
  const head = mix(mast.top, mast.foot, 0.1);
  const count = Math.max(1, parts.length);
  range(count).forEach((index) => {
    const part = parts[index];
    // Each one sits lower and further out than the last.
    const a = mix(head, tack, 0.1 + index * 0.62 / count);
    const b = mix(head, tack, Math.min(0.98, 0.62 + (index + 1) * 0.36 / count));
    const drop = 26 / Math.sqrt(count) * grown(part) * (part ? 1 : 0.8);
    const clew = { x: lerp(a.x, b.x, 0.34) - drop * 0.16, y: b.y + drop * 0.34 };
    const d = `M${a.x} ${a.y}L${b.x} ${b.y}Q${lerp(b.x, clew.x, 0.5)} ${lerp(b.y, clew.y, 0.5) + 3} ${clew.x} ${clew.y}Q${lerp(a.x, clew.x, 0.5) + 5} ${lerp(a.y, clew.y, 0.5)} ${a.x} ${a.y}Z`;
    if (part) {
      const bands = range(bandsOf(part)).map((band) => line(mix(a, clew, 0.88 - band * 0.09), mix(a, b, 0.88 - band * 0.09))).join('');
      pen.lit(part, d + bands, 0.16);
      pen.star(part, range(8).map((step) => mix(clew, b, step / 10)));
    } else pen.faint(d, 0.42, 0.04);
    pen.bone(a, b, clew, a);
  });
}

function drawSails(pen: Pen, mast: Mast, { width, cut, belly }: { width: number; cut: number; belly: number }) {
  const { sails, foot, top } = mast;
  const rows = Math.max(1, sails.length);
  const from = top.y + 9;
  const each = (foot.y - 13 - from) / rows;
  let head: [Point, Point] | undefined;
  range(rows).forEach((row) => {
    const part = sails[row];
    const above = from + row * each;
    const below = above + each - Math.min(6, each * 0.22);
    // How the set narrows toward the masthead: nearly square, tapered, or like a fan.
    const taper = [0.9, 0.55, 0.7][cut];
    const spanAt = (y: number) => width * lerp(taper, 1, (y - from) / (each * rows)) * grown(part) * (part ? 1 : 0.92);
    const [wa, wb] = [spanAt(above) * (cut === 2 ? 0.86 : 1), spanAt(below) * (cut === 2 ? 1.06 : 1)];
    const x = lerp(top.x, foot.x, (above - top.y) / (foot.y - top.y));
    const fill = Math.min(22, 6 + each * 0.2) * belly;
    const p = (px: number, py: number) => `${px} ${py}`;
    const d = `M${p(x - wa, above)}Q${p(x, above - 4)} ${p(x + wa, above)}C${p(x + wa + fill, lerp(above, below, 0.35))} ${p(x + wb + fill, lerp(above, below, 0.75))} ${p(x + wb, below)}`
      + `Q${p(x + fill, below - each * 0.16)} ${p(x - wb, below)}C${p(x - wb + fill * 0.8, lerp(above, below, 0.75))} ${p(x - wa + fill * 0.8, lerp(above, below, 0.35))} ${p(x - wa, above)}Z`;
    const seam = (u: number) => `M${p(x + wa * u, above - 2 * (1 - u * u))}Q${p(x + (wa + wb) / 2 * u + fill * 0.95, (above + below) / 2)} ${p(x + wb * u + fill * 0.4 * (1 - u * u), below - each * 0.08 * (1 - u * u))}`;
    pen.faint([-0.6, -0.2, 0.2, 0.6].map(seam).join(''), part ? 0.34 : 0.2);
    // The yard the sail hangs from
    pen.faint(line({ x: x - wa - 3, y: above }, { x: x + wa + 3, y: above }), part ? 0.8 : 0.45, 0, 1.6);
    const corners = [{ x: x - wa, y: above }, { x: x + wa, y: above }, { x: x + wb, y: below }, { x: x - wb, y: below }];
    if (part) {
      // Reef bands, one per connection
      const reefs = range(bandsOf(part)).map((band) => {
        const t = 0.2 + band * 0.14;
        const y = lerp(above, below, t);
        const w = lerp(wa, wb, t);
        const push = fill * 0.85 * 4 * t * (1 - t) * 0.8;
        return arc({ x: x - w + push, y }, { x: x + push, y: y - 3 }, { x: x + w + push, y });
      }).join('');
      pen.lit(part, d + reefs, 0.17);
      const star = pen.star(part, [corners[2], ...range(13).map((step) => mix(corners[2], corners[3], (step + 1) * 0.07))]);
      corners[2] = star;
    } else pen.faint(d, 0.5, 0.05);
    // Far away, the sails of a mast are one set: each hangs from the foot of the last.
    if (!head) { head = [corners[0], corners[1]]; pen.bone(...head); }
    pen.bone(head[1], corners[2], corners[3], head[0]);
    head = [corners[3], corners[2]];
  });
}

/* One pennant flies from each masthead. The rest dress the ship: flags along
   the line from the stern over the mastheads to the bowsprit. */
function drawPennants(pen: Pen, parts: FigurePart[], masts: Mast[], bow: Point, stern: Point) {
  const tops = [...masts].sort((a, b) => a.top.y - b.top.y || a.x - b.x);
  tops.forEach(({ top }, index) => {
    const part = parts[index];
    const length = (part ? 33 : 20) * grown(part);
    const y = top.y - 5;
    const d = `M${top.x} ${y - 4.5}C${top.x + length * 0.3} ${y - 11} ${top.x + length * 0.55} ${y - 2} ${top.x + length} ${y - 5}C${top.x + length * 0.62} ${y + 1} ${top.x + length * 0.36} ${y - 2} ${top.x} ${y + 4.5}Z`;
    pen.faint(line({ x: top.x, y: top.y }, { x: top.x, y: y - 6 }), 0.9, 0, 1.4);
    if (!part) { pen.faint(d, 0.45, 0.08); return; }
    const bands = range(bandsOf(part)).map((band) => line({ x: top.x + 4 + band * 3.5, y: y - 6.5 + band * 0.3 }, { x: top.x + 4 + band * 3.5, y: y + 2 - band * 0.6 })).join('');
    pen.lit(part, d + bands, 0.42);
    pen.star(part, range(10).map((step) => ({ x: top.x + length * (1 - step * 0.09), y: y - 5 + step * 0.4 })), top);
  });
  const flags = parts.slice(masts.length);
  if (!flags.length) return;
  const path = [stern, ...masts.map(({ top }) => top), { x: bow.x + 30, y: bow.y - 20 }];
  const lengths = path.slice(1).map((point, index) => Math.sqrt((point.x - path[index].x) * (point.x - path[index].x) + (point.y - path[index].y) * (point.y - path[index].y)));
  const total = lengths.reduce((sum, value) => sum + value, 0);
  const hung = flags.map((part, index) => {
    let along = (index + 0.5) / flags.length * total;
    let leg = 0;
    while (leg < lengths.length - 1 && along > lengths[leg]) { along -= lengths[leg]; leg += 1; }
    const t = lerp(0.04, 0.96, along / lengths[leg]);
    const at = (shift: number) => mix(path[leg], path[leg + 1], t + shift / lengths[leg]);
    const [a, b, c] = [at(-4.6), at(4.6), at(0)];
    const drop = 14 * grown(part);
    const tip = { x: c.x + 2.5, y: c.y + drop };
    const bands = range(bandsOf(part)).map((band) => line(mix(a, tip, 0.18 + band * 0.15), mix(b, tip, 0.18 + band * 0.15))).join('');
    pen.lit(part, closed(a, b, tip) + bands, 0.42);
    // Up the middle of the flag, or its edges, or a corner where the line is steep
    const down = range(6).map((step) => (step + 1) / 6);
    return pen.star(part, [tip, ...[c, a, b].flatMap((end) => down.map((share) => mix(tip, end, share)))]);
  });
  pen.bone(stern, ...hung, path[path.length - 1]);
}

/* One row of shields along the rail; from twelve, a second row below it. */
function drawShields(pen: Pen, parts: FigurePart[], { half, at }: Hull, kite: boolean) {
  const upper = parts.length > 11 ? Math.ceil(parts.length * 0.54) : parts.length;
  const rows = [{ parts: parts.slice(0, upper), share: upper < parts.length ? 0.27 : 0.32, reach: 0.84 }, { parts: parts.slice(upper), share: 0.68, reach: 0.7 }];
  for (const row of rows) {
    const count = row.parts.length;
    const pitch = Math.min(25, count > 1 ? 2 * row.reach * half / (count - 1) : 25);
    const r = Math.min(8.6, pitch * 0.42);
    const stars = row.parts.map((part, index) => {
      const { x, y } = at((index - (count - 1) / 2) * pitch, row.share);
      const long = r * (kite ? 1.6 : 1) * grown(part);
      const d = kite
        ? `M${x - r} ${y - r * 0.7}Q${x} ${y - r * 1.25} ${x + r} ${y - r * 0.7}C${x + r} ${y + long * 0.35} ${x + r * 0.5} ${y + long * 0.75} ${x} ${y + long}C${x - r * 0.5} ${y + long * 0.75} ${x - r} ${y + long * 0.35} ${x - r} ${y - r * 0.7}Z`
        : circle(x, y, long);
      const bands = range(bandsOf(part)).map((band) => circle(x, y, long * (0.84 - band * 0.15))).join('');
      pen.lit(part, d + (kite ? range(bandsOf(part)).map((band) => {
        const w = r * (0.86 - band * 0.16);
        const level = y + long * (0.14 + band * 0.17);
        return line({ x: x - w, y: level }, { x: x + w, y: level });
      }).join('') : bands), 0.42);
      return pen.star(part, [{ x, y }]);
    });
    if (stars.length) pen.bone(at(-(count - 1) / 2 * pitch, 0), ...stars, at((count - 1) / 2 * pitch, 0));
  }
}

/* The oars leave the hull along its level middle and open like a fan, so no two
   meet however long they grow. */
interface Oar { root: Point; angle: number; long: number; blade: number }
function placeOars(pen: Pen, count: number, { half, at }: Hull): Oar[] {
  const pitch = count > 1 ? Math.min(25, 1.26 * half / (count - 1)) : 25;
  const lean = lerp(0.42, 0.18, Math.max(0, count - 1) / 23);
  const fan = Math.min(0.3, 0.013 * count);
  return range(count).map((index) => {
    const u = count > 1 ? index / (count - 1) * 2 - 1 : 0;
    const x = u * (count - 1) / 2 * pitch + 31 * sin(lean);
    const root = { x, y: at(0, 0.67).y - 5 * (x / half) * (x / half) };
    const angle = PI / 2 + lean - u * fan;
    // Two banks once they stand close, so the blades do not touch.
    const long = pen.room(root.x, root.y, angle, pitch < 15 && index % 2 ? 44 : 62);
    return { root, angle, long, blade: Math.min(3.6, (pitch * 0.9 - 0.4) / 2) };
  });
}

/** The stretch of water the oars reach at their longest. Waves leave it to them. */
function oarWater(oars: Oar[]): [number, number] | undefined {
  if (!oars.length) return undefined;
  const xs = oars.flatMap(({ root, angle, long }) => [root.x, ray(root.x, root.y, angle, long * 1.35).x]);
  return [Math.min(...xs) - 5, Math.max(...xs) + 5];
}

function drawOars(pen: Pen, parts: FigurePart[], oars: Oar[]) {
  parts.forEach((part, index) => {
    const { root, angle, long, blade: w } = oars[index];
    const length = long * grown(part);
    const along = (distance: number, side = 0) => ({ x: root.x + cos(angle) * distance - sin(angle) * side, y: root.y + sin(angle) * distance + cos(angle) * side });
    const neck = length - 17;
    const d = `${line(along(0, -0.8), along(neck, -0.9), along(neck + 5, -w), along(length, -w * 0.83), along(length + 1.5, 0), along(length, w * 0.83), along(neck + 5, w), along(neck, 0.9), along(0, 0.8))}Z`;
    const bands = range(bandsOf(part)).map((band) => line(along(neck - 3 - band * 3.2, -w * 0.67), along(neck - 3 - band * 3.2, w * 0.67))).join('');
    pen.lit(part, d + bands, 0.45);
    pen.star(part, range(30).map((step) => along(length - 1 - step * 1.3)), root);
    pen.faint(circle(root.x, root.y, Math.min(2.4, w * 0.8)), 0.8);
  });
}

/* Waves run under the whole ship, or on both sides of its oars; from ten, a
   second line of them in front. */
function drawWaves(pen: Pen, parts: FigurePart[], keel: number, swell: number, oars?: [number, number]) {
  const back = parts.length > 9 ? Math.ceil(parts.length / 2) : parts.length;
  const [from, to] = [-158, 158];
  // Each slot is where a wave may stand: its left edge, its width, and whether it is open water.
  let slots: { x: number; w: number; open: boolean }[];
  if (oars && parts.length) {
    const sides = [oars[0] - from, to - oars[1]];
    let w = 57;
    while (Math.floor(sides[0] / w) + Math.floor(sides[1] / w) < back) w -= 0.5;
    const fit = (room: number) => Math.max(Math.floor(room / w), Math.round(room / 57));
    const run = (x: number, room: number, count: number, open: boolean) => range(count).map((index) => ({ x: x + index * room / count, w: room / count, open }));
    slots = [
      ...run(from, sides[0], fit(sides[0]), true),
      ...run(oars[0], oars[1] - oars[0], Math.max(1, Math.round((oars[1] - oars[0]) / 57)), false),
      ...run(oars[1], sides[1], fit(sides[1]), true),
    ];
  } else {
    const count = Math.max(5, back);
    slots = range(count).map((index) => ({ x: from + index * 316 / (count + 0.5), w: 316 / (count + 0.5), open: true }));
  }
  const rows = [{ parts: parts.slice(0, back), y: keel + 14, shift: 0 }];
  if (back < parts.length) rows.push({ parts: parts.slice(back), y: keel + 33, shift: 0.5 });
  for (const { parts: row, y, shift } of rows) {
    const open = slots.filter((slot) => slot.open);
    const lit = new Map(spread(row.length, open.length, swell > 0.5 ? 0.85 : 0.15).map((place, index) => [open[place], row[index]]));
    const crests: Point[] = [];
    slots.forEach((slot, place) => {
      const part = lit.get(slot);
      const { w } = slot;
      // The front line stands half a wave along, and never nearer to the oars.
      const x = slot.x + w * (oars && slot.x < oars[0] ? -shift : slot.open ? shift : 0) * (oars ? 0.7 : 1);
      const base = y + sin(swell * 6 + place * 1.1) * 2;
      const h = (part ? Math.min(23, 11 + w * 0.22) : 11) * grown(part);
      const p = (u: number, v: number) => `${x + w * u} ${base + 5 - h * v}`;
      // Up the long back, over the crest, and down inside the curl
      const roll = `M${p(0, 0)}C${p(0.3, 0)} ${p(0.36, 1)} ${p(0.64, 1)}C${p(0.82, 1)} ${p(0.92, 0.78)} ${p(0.85, 0.5)}C${p(0.82, 0.72)} ${p(0.72, 0.76)} ${p(0.67, 0.58)}C${p(0.6, 0.3)} ${p(0.76, 0.02)} ${p(1, 0)}`;
      crests.push({ x, y: base + 5 });
      if (part) {
        const crest = { x: x + w * 0.64, y: base + 5 - h };
        const ribs = range(bandsOf(part)).map((band) => {
          const t = 0.8 - band * 0.17;
          return arc({ x: x + w * (0.5 - t * 0.36), y: base + 5 - h * 0.1 }, { x: x + w * (0.56 - t * 0.2), y: base + 5 - h * t * 0.9 }, { x: x + w * (0.68 - t * 0.1), y: base + 5 - h * (0.34 + t * 0.6) });
        }).join('');
        pen.lit(part, `${roll}Q${p(0.5, -0.32)} ${p(0, 0)}Z${ribs}`, 0.24);
        crests.push(pen.star(part, [crest, ...range(10).map((step) => ({ x: crest.x - (step + 1) * w * 0.035, y: crest.y + (step + 1) * (step + 1) * h * 0.007 }))]));
      } else pen.faint(roll, 0.42);
    });
    const last = slots[slots.length - 1];
    pen.bone(...crests, { x: last.x + last.w * (1 + shift * (oars ? 0.7 : 1)), y: y + 5 });
  }
}

/* The figurehead is one plume, then a fan of them, then rank on rank. */
function drawFigurehead(pen: Pen, parts: FigurePart[], bow: Point) {
  const first = parts.length > 8 ? Math.ceil(parts.length * 0.42) : parts.length;
  const second = parts.length > 8 ? Math.ceil((parts.length - first) * 0.58) : 0;
  const rows = [
    { parts: parts.slice(0, first), length: parts.length > 8 ? 60 : 44 },
    { parts: parts.slice(first, first + second), length: 45 },
    { parts: parts.slice(first + second), length: 30 },
  ];
  const dense = parts.length > 8;
  const root = { x: bow.x - 5, y: bow.y + 9 };
  for (const row of rows) {
    const count = row.parts.length;
    const step = count > 1 ? Math.min(0.36, 2.2 / (count - 1)) : 0;
    const stars = row.parts.map((part, index) => {
      const angle = (dense ? -0.12 : 0.16) + (index - (count - 1) / 2) * step;
      const start = dense ? ray(root.x, root.y, angle, 7) : root;
      const plume = blade(start.x, start.y, angle, pen.room(root.x, root.y, angle, row.length) * grown(part), dense ? 6 : 7.5, dense ? PROFILES.quill : PROFILES.feather, dense ? 0 : -0.3);
      pen.lit(part, plume.d + plume.bands(part, dense ? 0.52 : 0.3, 0.09), 0.34);
      pen.faint(dense ? plume.spine : plume.spine + plume.barbs(0.24 + bandsOf(part) * 0.07, 0.8, 5), 0.5);
      return pen.star(part, plume.seats(), row === rows[0] ? bow : undefined);
    });
    if (row !== rows[0]) pen.bone(...stars);
  }
}

/* Gulls fly in a V, the leader highest; from thirteen, one V follows another. */
function drawGulls(pen: Pen, parts: FigurePart[], mast: Point) {
  if (!parts.length) return;
  const front = parts.length > 12 ? Math.ceil(parts.length / 2 + 0.5) : parts.length;
  const few = parts.length < 6;
  const flocks = [parts.slice(0, front), parts.slice(front)].filter((flock) => flock.length);
  const lead = few ? { x: mast.x - 44, y: Math.max(-172, mast.y - 42) } : { x: 0, y: -174 };
  const leaders = flocks.map((flock, which) => {
    const middle = Math.floor((flock.length - 1) / 2);
    const stars = flock.map((part, index) => {
      const u = index - middle;
      const x = lead.x + u * 24;
      const y = lead.y + which * 25 + Math.abs(u) * 9;
      const w = 11 * grown(part);
      const d = `M${x - w} ${y - 5}C${x - w * 0.6} ${y - 9} ${x - w * 0.2} ${y - 5} ${x} ${y}C${x + w * 0.2} ${y - 5} ${x + w * 0.6} ${y - 9} ${x + w} ${y - 5}C${x + w * 0.5} ${y - 5} ${x + w * 0.2} ${y - 1} ${x} ${y + 4}C${x - w * 0.2} ${y - 1} ${x - w * 0.5} ${y - 5} ${x - w} ${y - 5}Z`;
      const bands = range(bandsOf(part)).map((band) => {
        const at = w * (0.34 + band * 0.14);
        return line({ x: x - at, y: y - 7 }, { x: x - at, y: y - 3 }) + line({ x: x + at, y: y - 7 }, { x: x + at, y: y - 3 });
      }).join('');
      pen.lit(part, d + bands, 0.5);
      return pen.star(part, [{ x, y }, { x: x + 3, y: y - 4 }, { x: x - 3, y: y - 4 }]);
    });
    pen.bone(...stars);
    return stars[middle];
  });
  pen.bone(...leaders, mast);
}
