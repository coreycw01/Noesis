/**
 * How often the opening animation plays.
 *
 * Every launch would make it furniture you learn to sit through; once ever
 * would waste it. An hour is the gap that keeps it an opening: come back after
 * lunch and the book flips again, tab away and back and it does not.
 */
export const SPLASH_INTERVAL_MS = 60 * 60 * 1000;

const KEY = 'noesis:splash-shown';

/** True when enough time has passed since the last opening on this device. */
export function splashIsDue(now = Date.now()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.localStorage.getItem(KEY) || 0);
    if (!Number.isFinite(last) || last <= 0) return true;
    // A clock that has moved backwards (travel, a manual change) should not
    // lock the animation out until it catches up.
    if (last > now) return true;
    return now - last >= SPLASH_INTERVAL_MS;
  } catch {
    // Private windows and blocked storage: show it rather than never show it.
    return true;
  }
}

export function markSplashShown(now = Date.now()) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(KEY, String(now));
  } catch { /* Nothing to remember it with; it will simply play again. */ }
}
