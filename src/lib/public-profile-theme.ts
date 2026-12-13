/**
 * A visitor should be able to tell whose profile they are standing in before
 * they read a word of it. The owner picks from the same accents and heading
 * faces the workspace already uses, so a profile looks like the room its
 * author works in, and nothing arbitrary ever reaches the page: both values
 * are checked against these lists on the way in and on the way out.
 */
export const PUBLIC_PROFILE_ACCENTS = [
  { id: 'violet', label: 'Violet' },
  { id: 'sage', label: 'Sage' },
  { id: 'blue', label: 'Blue' },
  { id: 'amber', label: 'Amber' },
  { id: 'rose', label: 'Rose' },
  { id: 'mono', label: 'Mono' },
] as const;

export const PUBLIC_PROFILE_HEADINGS = [
  { id: 'editorial', label: 'Editorial' },
  { id: 'literary', label: 'Literary' },
  { id: 'classic', label: 'Classic' },
  { id: 'modern', label: 'Modern' },
  { id: 'mono', label: 'Mono' },
] as const;

export type PublicProfileAccent = (typeof PUBLIC_PROFILE_ACCENTS)[number]['id'];
export type PublicProfileHeading = (typeof PUBLIC_PROFILE_HEADINGS)[number]['id'];

export const DEFAULT_PUBLIC_PROFILE_ACCENT: PublicProfileAccent = 'violet';
export const DEFAULT_PUBLIC_PROFILE_HEADING: PublicProfileHeading = 'editorial';

export function publicProfileAccent(value?: string): PublicProfileAccent {
  return PUBLIC_PROFILE_ACCENTS.some((entry) => entry.id === value)
    ? (value as PublicProfileAccent)
    : DEFAULT_PUBLIC_PROFILE_ACCENT;
}

export function publicProfileHeading(value?: string): PublicProfileHeading {
  return PUBLIC_PROFILE_HEADINGS.some((entry) => entry.id === value)
    ? (value as PublicProfileHeading)
    : DEFAULT_PUBLIC_PROFILE_HEADING;
}
