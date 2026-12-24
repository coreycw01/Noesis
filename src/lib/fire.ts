/**
 * The fire, one alphabet for the whole app.
 *
 * The Thinking Room's crucible already draws a fire that climbs with each
 * heat, and it is the best drawing in Noesis. Rather than invent a second
 * fire for the Position ember, this is that fire's own rules lifted out of
 * `prototypes/thinking-room/crucible-layer.html` and made shared, so the
 * Crucible and a Position's confidence are burning the same fire at two
 * sizes. The constants below are the prototype's, not new ones:
 *
 *   - five tongues at dx -44, -22, 0, 22, 44, alternating colour and height
 *   - height `26 + k * 10`, so the fire is taller with each heat
 *   - the bed of coals goes from dull to bright above heat 2
 *   - sparks only from heat 2
 *   - the glow ellipse grows `130 + k * 22` by `70 + k * 12`
 *
 * `k` there is the heat, 0 to 5. Here it is whatever the caller is measuring
 * — a Crucible heat, or a confidence read as fifths — because the point of
 * the drawing is that more of the thing means more fire.
 */

/** The fire's five colours, from the crucible drawing. */
export const FIRE = {
  tongueHot: '#F4A445',
  tongueDeep: '#E06D28',
  coalLive: '#F4A445',
  coalDull: '#B54A1E',
  spark: '#FFD98A',
} as const;

/** Confidence (0–100) as a heat, 0 to 5, the scale the crucible drawing uses. */
export function fireHeat(confidence: number): number {
  const c = Math.max(0, Math.min(100, confidence));
  return (c / 100) * 5;
}

export type FireTongue = { dx: number; height: number; colour: string; sway: number };

/**
 * The five tongues at a given heat and scale. `scale` is 1 at the crucible's
 * own size; the Position ember draws the same fire at .4.
 *
 * Alternating tongues are shorter (the prototype's `i % 2 ? .8 : 1`), which
 * is what stops five identical flames reading as a comb.
 */
export function fireTongues(heat: number, scale = 1): FireTongue[] {
  const full = 26 + heat * 10;
  return [-44, -22, 0, 22, 44].map((dx, i) => ({
    dx: dx * scale,
    height: full * (i % 2 ? .8 : 1) * scale,
    colour: i % 2 ? FIRE.tongueHot : FIRE.tongueDeep,
    // Periods 1.4s to 2.6s: no two tongues sway together, so it never pulses.
    sway: 1.4 + i * .3,
  }));
}

/**
 * One tongue's path. Kept as the prototype wrote it — a quadratic up to the
 * tip and a quadratic back down — so the silhouette is the same curve.
 * `halfWidth` is 14 at scale 1.
 */
export function fireTonguePath(baseX: number, baseY: number, tongue: FireTongue, scale = 1): string {
  const half = 14 * scale;
  const x = baseX + tongue.dx;
  const h = tongue.height;
  return `M${(x - half).toFixed(2)} ${baseY.toFixed(2)}`
    + `q${(-half * .29).toFixed(2)} ${(-h * .6).toFixed(2)} ${half.toFixed(2)} ${(-h).toFixed(2)}`
    + `q${(half * .29).toFixed(2)} ${(h * .5).toFixed(2)} ${half.toFixed(2)} ${h.toFixed(2)}z`;
}

/** The bed of coals: dull below heat 2, live above it. */
export function fireCoals(heat: number, scale = 1) {
  return [-50, -22, 8, 34, 58].map((dx, i) => ({
    dx: dx * scale,
    r: (4 + (i % 2) * 2) * scale,
    colour: heat > 2 ? FIRE.coalLive : FIRE.coalDull,
  }));
}

/** Sparks start at heat 2, as in the crucible. Below that the fire is too low. */
export function fireSparks(heat: number, scale = 1) {
  if (heat < 2) return [];
  return [0, 1, 2].map((i) => ({
    dx: (-30 + i * 30) * scale,
    delay: i * .4,
    period: 1.6 + i * .5,
  }));
}

/** The glow under everything: how far the heat is felt. */
export function fireGlow(heat: number, scale = 1) {
  return {
    rx: (130 + heat * 22) * scale,
    ry: (70 + heat * 12) * scale,
    opacity: Math.min(1, .35 + heat * .12),
  };
}
