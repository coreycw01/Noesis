/**
 * Theme kit: an opt-in whole-palette swap, chosen per browser.
 *
 * "noesis-study" is one pair built from the video theme kit — Paper Study
 * (kit palette `noesis_paper`) in light, Thinking Room
 * (`noesis_thinking_room`) in dark. The colours live in src/app/theme-kit.css,
 * keyed off the data-theme-kit attribute this module sets.
 *
 * This is deliberately a browser preference rather than an AppearanceSettings
 * field: it does not sync, does not touch Firestore, and leaving it off is
 * byte-identical to the workspace as it ships. Turning it off restores the
 * current look with no migration.
 *
 * It composes with the existing appearance settings rather than replacing
 * them: light/dark, interface shape, font size and the per-stage colour
 * overrides in Settings all still apply on top.
 */
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';

export const NOESIS_THEME_KIT_KEY = 'noesis:theme-kit';
export const NOESIS_THEME_KIT_EVENT = 'noesis:theme-kit';

export const NOESIS_THEME_KITS = ['off', 'noesis-study'] as const;
export type NoesisThemeKit = (typeof NOESIS_THEME_KITS)[number];

export const NOESIS_THEME_KIT_LABELS: Record<NoesisThemeKit, string> = {
  off: 'Workspace default',
  'noesis-study': 'Noesis Study — Paper Study / Thinking Room',
};

export function readThemeKit(): NoesisThemeKit {
  const saved = readBrowserPreference(NOESIS_THEME_KIT_KEY);
  return (NOESIS_THEME_KITS as readonly string[]).includes(saved || '') ? (saved as NoesisThemeKit) : 'off';
}

/** Off removes the attribute entirely, so none of theme-kit.css can match. */
export function applyThemeKit(kit: NoesisThemeKit) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (kit === 'off') root.removeAttribute('data-theme-kit');
  else root.setAttribute('data-theme-kit', kit);
}

export function writeThemeKit(kit: NoesisThemeKit) {
  writeBrowserPreference(NOESIS_THEME_KIT_KEY, kit);
  applyThemeKit(kit);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(NOESIS_THEME_KIT_EVENT, { detail: kit }));
}
