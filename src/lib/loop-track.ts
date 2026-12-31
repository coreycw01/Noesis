/**
 * The loop as a slot-car track: one closed line, cut into six equal lengths,
 * one for each stage. Everything drawn on it, from the kerbs to the car, is
 * placed by how far round the line it is.
 */
const BENDS: ReadonlyArray<readonly [number, number]> = [[84, 44], [166, 30], [252, 40], [312, 86], [324, 166], [288, 236], [224, 254], [170, 230], [114, 254], [50, 236], [14, 166], [26, 86]];
export interface TrackPoint { x: number; y: number; /** The way the track runs here, in radians. */ turn: number; at: number }

const curve = (() => {
  const n = BENDS.length, points: TrackPoint[] = [];
  for (let i = 0; i < n; i += 1) {
    const [a, b, c, d] = [BENDS[(i + n - 1) % n], BENDS[i], BENDS[(i + 1) % n], BENDS[(i + 2) % n]];
    for (let j = 0; j < 24; j += 1) {
      const t = j / 24, mix = (k: 0 | 1) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
      points.push({ x: mix(0), y: mix(1), turn: 0, at: 0 });
    }
  }
  points.push({ ...points[0] });
  for (let i = 1; i < points.length; i += 1) points[i].at = points[i - 1].at + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  const last = points.length - 1;
  points.forEach((point, i) => { const before = points[i ? i - 1 : last - 1], after = points[i < last ? i + 1 : 1]; point.turn = Math.atan2(after.y - before.y, after.x - before.x); });
  return points;
})();
export const TRACK_LENGTH = curve[curve.length - 1].at;
export const SECTION = TRACK_LENGTH / 6;

/** The place `far` along the track. Past the end it is round again. */
export function trackPoint(far: number, aside = 0): TrackPoint {
  const at = ((far % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  let low = 0, high = curve.length - 1;
  while (high - low > 1) { const middle = (low + high) >> 1; if (curve[middle].at <= at) low = middle; else high = middle; }
  const a = curve[low], b = curve[high], t = (at - a.at) / (b.at - a.at || 1), bend = Math.atan2(Math.sin(b.turn - a.turn), Math.cos(b.turn - a.turn)), turn = a.turn + bend * t;
  return { x: a.x + (b.x - a.x) * t + Math.sin(turn) * aside, y: a.y + (b.y - a.y) * t - Math.cos(turn) * aside, turn, at };
}
/** A line along the track between two places, `aside` of its middle: more is further out. */
export function trackLine(from: number, to: number, aside = 0): string {
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 5));
  return Array.from({ length: steps + 1 }, (_, i) => { const { x, y } = trackPoint(from + (to - from) * i / steps, aside); return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
}
/** The stage whose length of track this is, first to sixth. */
export const sectionAt = (far: number) => Math.floor((((far % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH) / SECTION) % 6;
/** The line a stage's name is written along, outside the track. Along the bottom it runs back, so no name is upside down. */
export function trackNameLine(index: number): string {
  const from = index * SECTION, back = Math.cos(trackPoint(from + SECTION / 2).turn) < -.2;
  const start = trackPoint(from, 33), end = trackPoint(from + SECTION, 33), middle = trackPoint(from + SECTION / 2, 33);
  // Where the track dips inward, a name following it would crowd, so it runs straight across the dip.
  if (back && middle.y < (start.y + end.y) / 2) return `M${end.x.toFixed(1)} ${end.y.toFixed(1)}L${start.x.toFixed(1)} ${start.y.toFixed(1)}`;
  return back ? trackLine(from + SECTION, from, 31) : trackLine(from, from + SECTION, 20);
}
/** The car's speed a moment later. Track that is lit carries power; on dark track the car mostly coasts. */
export function carSpeed(speed: number, seconds: number, { lit, held, cruise }: { lit: boolean; held: boolean; cruise: number }): number {
  const wanted = held ? (lit ? 330 : 130) : cruise * (lit ? 1 : .6);
  return wanted + (speed - wanted) * Math.exp(-seconds * (wanted > speed ? 2.2 : 3));
}
