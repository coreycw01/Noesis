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
