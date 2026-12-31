/**
 * The fire, one drawing for the whole app.
 *
 * These are the flames under the crucible in the Thinking Room's final tool
 * set (`prototypes/instruments/masters.js`): rounded, leaning a little, and
 * drawn in layers from a deep outside to a pale core. A Position's confidence
 * and the crucible burn the same fire at two sizes.
 *
 * `heat` runs from 0 to 5, whatever the caller is measuring: a crucible heat,
 * or a confidence read as fifths. More of the thing means more fire.
 */
export const FIRE = {
  deep: '#D9582A',
  hot: '#F4A445',
  core: '#FFE09A',
  flare: '#D63A2C',
  coalLive: '#F4A445',
  coalDull: '#B54A1E',
  spark: '#FFD98A',
  bark: '#6B4530',
  wood: '#A8703F',
} as const;

/** Confidence (0–100) as a heat, 0 to 5. */
export function fireHeat(confidence: number): number {
  return (Math.max(0, Math.min(100, confidence)) / 100) * 5;
}

export type FireFlame = { dx: number; half: number; height: number; colour: string; sway: number };

/** Two side flames, the main one, and its two inner layers, back to front. `spread` stands the side flames wider. */
export function fireFlames(heat: number, scale = 1, spread = 1): FireFlame[] {
  const tall = (30 + heat * 12) * scale, wide = (18 + heat * 2.4) * scale, side = (20 + heat * 2) * scale * spread;
  // No two flames share a period, so the fire never pulses.
  return [
    { dx: -side, half: wide * .56, height: tall * .56, colour: FIRE.deep, sway: 1.7 },
    { dx: side, half: wide * .6, height: tall * .68, colour: FIRE.deep, sway: 2.1 },
    { dx: 0, half: wide, height: tall, colour: FIRE.deep, sway: 2.5 },
    { dx: 1.5 * scale, half: wide * .66, height: tall * .66, colour: FIRE.hot, sway: 1.9 },
    { dx: 2 * scale, half: wide * .36, height: tall * .36, colour: FIRE.core, sway: 1.5 },
  ];
}

/** One flame standing on `baseY`: a full belly and a tip that leans. */
export function fireFlamePath(baseX: number, baseY: number, flame: Pick<FireFlame, 'dx' | 'half' | 'height'>): string {
  const x = baseX + flame.dx, w = flame.half, h = flame.height;
  const at = (dx: number, up: number) => `${(x + dx * w).toFixed(2)} ${(baseY - up * h).toFixed(2)}`;
  return `M${at(-1, 0)}C${at(-1.5, .5)} ${at(-.1, .55)} ${at(-.1, 1)}C${at(.9, .7)} ${at(1.5, .3)} ${at(1, 0)}Z`;
}

/** The bed of coals: dull below heat 2, live above it. */
export function fireCoals(heat: number, scale = 1) {
  return [-34, -17, 1, 18, 35].map((dx, i) => ({
    dx: dx * scale, r: (5 + (i % 2) * 2) * scale, colour: heat > 2 ? FIRE.coalLive : FIRE.coalDull,
  }));
}

/** Sparks start at heat 2. Below that the fire is too low. */
export function fireSparks(heat: number, scale = 1) {
  if (heat < 2) return [];
  return [0, 1, 2].map((i) => ({ dx: (-26 + i * 26) * scale, delay: i * .4, period: 1.6 + i * .5 }));
}

/** The glow under everything: how far the heat is felt. */
export function fireGlow(heat: number, scale = 1) {
  return { rx: (130 + heat * 22) * scale, ry: (70 + heat * 12) * scale, opacity: Math.min(1, .35 + heat * .12) };
}
