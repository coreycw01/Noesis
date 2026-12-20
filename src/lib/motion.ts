/**
 * What the app has to ask before it moves anything from JavaScript.
 *
 * CSS animations are already clamped under both `.reduce-motion` (the app's
 * own setting) and `prefers-reduced-motion` by the rules in theme.css. Motion
 * driven from code — a class toggled to replay an animation, an attribute set
 * for one pass — has to ask for itself, and this is the one place that asks.
 */
export function motionIsCalm(): boolean {
  if (typeof document === 'undefined') return true;
  if (document.documentElement.classList.contains('reduce-motion')) return true;
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

type ViewTransitionDocument = Document & { startViewTransition?: (update: () => Promise<void> | void) => unknown };

/**
 * Moves between pages with the browser's view transition: the page you leave
 * steps back and the next one rises into its place, while the top bar and the
 * dock stay still. The update waits for the address to change (capped, so a
 * slow page never holds the old screen) and then runs exactly as it would
 * without the transition. Calm motion, or a browser without the API, skips it.
 */
export function navigateWithTransition(update: () => void, capMs = 320) {
  const doc = typeof document === 'undefined' ? null : document as ViewTransitionDocument;
  if (!doc?.startViewTransition || motionIsCalm()) { update(); return; }
  const from = window.location.pathname;
  doc.startViewTransition(() => new Promise<void>((resolve) => {
    update();
    // Rendering is paused while the update runs, so animation frames never come: poll with timers.
    const started = performance.now();
    const check = () => {
      if (window.location.pathname !== from) { window.setTimeout(resolve, 60); return; }
      if (performance.now() - started > capMs) { resolve(); return; }
      window.setTimeout(check, 16);
    };
    check();
  }));
}
