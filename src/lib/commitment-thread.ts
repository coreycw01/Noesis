/**
 * A commitment drawn as a thread.
 *
 * A bar fills; a thread is under tension. That is the better reading of a
 * commitment, because a commitment is not a quantity you accumulate, it is
 * something you are holding. Nothing is held at 0%, so the thread hangs
 * slack; at 100% it is straight and taut.
 *
 * The maths is deliberately plain: one quadratic curve, with the control
 * point pulled down by how far short of the target you are.
 */

/** How deep the thread hangs, in the same units as the drawing, 0 when taut. */
export function threadSag(percent: number, depth = 26): number {
  const held = Math.max(0, Math.min(100, percent)) / 100;
  return Number(((1 - held) * depth).toFixed(2));
}

/**
 * The thread itself: a quadratic from the left post to the right post. The
 * control point sits at twice the sag, because a quadratic passes half way
 * to its control point at the midpoint.
 */
export function threadPath(percent: number, width: number, y: number, depth = 26): string {
  const sag = threadSag(percent, depth);
  return `M0 ${y}Q${(width / 2).toFixed(2)} ${(y + sag * 2).toFixed(2)} ${width} ${y}`;
}

/** Taut enough to be worth saying so: the thread is straight within a hair. */
export function threadIsTaut(percent: number): boolean {
  return threadSag(percent) < 1;
}
