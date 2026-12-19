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
