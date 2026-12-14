/* Which Artifacts the person has pinned. An Artifact's saved shape has no room
   for this yet, so a pin is kept per device under one key and nothing is lost
   if it is not there. */
export const ARTIFACT_PIN_KEY = 'noesis:artifact-pins';

export function readArtifactPins(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((value): value is string => typeof value === 'string' && value.length > 0))].slice(0, 200);
  } catch {
    return [];
  }
}

export function toggleArtifactPin(pins: readonly string[], id: string): string[] {
  return pins.includes(id) ? pins.filter((pinned) => pinned !== id) : [...pins, id].slice(-200);
}

/* Pinned Artifacts come first, then the most recently changed. */
export function sortArtifactsByPin<T extends { id: string; dateUpdated: string }>(artifacts: readonly T[], pins: readonly string[]): T[] {
  const pinned = new Set(pins);
  return [...artifacts].sort((a, b) => {
    const held = Number(pinned.has(b.id)) - Number(pinned.has(a.id));
    return held || b.dateUpdated.localeCompare(a.dateUpdated);
  });
}

/* Whether the person chose a geometric or an organic line for an Artifact. The
   saved shape has no field for it either, so it is kept beside the pins. */
export const ARTIFACT_LINE_KEY = 'noesis:artifact-line';

export function readArtifactLines(raw: string | null): Record<string, boolean> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed as Record<string, unknown>)
      .filter(([id, value]) => id && typeof value === 'boolean')) as Record<string, boolean>;
  } catch {
    return {};
  }
}
