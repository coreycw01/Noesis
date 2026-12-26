/**
 * Constellations: the Artifacts' twin of the Atlas regions. Each Artifact is
 * suggested a constellation named after the Atlas region its records mostly
 * belong to; the person can move an Artifact or rename a constellation, and
 * those choices win over the suggestion.
 */
export const UNSORTED_CONSTELLATION = 'Wandering stars';

export interface ConstellationChoices {
  /** Artifact id to the constellation the person put it in. */
  assign: Record<string, string>;
  /** Suggested name to the name the person gave it. */
  renames: Record<string, string>;
}

export const emptyConstellationChoices = (): ConstellationChoices => ({ assign: {}, renames: {} });

export function parseConstellationChoices(raw: string | null): ConstellationChoices {
  try {
    const value = raw ? JSON.parse(raw) as Partial<ConstellationChoices> : {};
    const clean = (record: unknown) => Object.fromEntries(Object.entries(record && typeof record === 'object' ? record : {})
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim().length > 0));
    return { assign: clean(value.assign), renames: clean(value.renames) };
  } catch { return emptyConstellationChoices(); }
}

/** The region most of an Artifact's records point to: votes from concepts first, record text second. */
export function suggestConstellation(records: readonly { regions: readonly string[]; textRegions: readonly string[] }[]) {
  const votes = new Map<string, number>();
  records.forEach(({ regions, textRegions }) => {
    regions.forEach((name) => votes.set(name, (votes.get(name) || 0) + 2 / regions.length));
    textRegions.forEach((name) => votes.set(name, (votes.get(name) || 0) + 0.5 / textRegions.length));
  });
  const [best] = [...votes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return best ? best[0] : UNSORTED_CONSTELLATION;
}

export function constellationOf(id: string, suggested: string, choices: ConstellationChoices) {
  return choices.assign[id] || choices.renames[suggested] || suggested;
}

export function moveToConstellation(choices: ConstellationChoices, id: string, name: string, suggested: string): ConstellationChoices {
  const assign = { ...choices.assign };
  const target = name.trim();
  if (!target || target === (choices.renames[suggested] || suggested)) delete assign[id]; else assign[id] = target;
  return { ...choices, assign };
}

/** Rename everywhere a constellation shows: suggested groups that display the old name, and Artifacts moved into it. */
export function renameConstellation(choices: ConstellationChoices, from: string, to: string, suggestedNames: readonly string[]): ConstellationChoices {
  const target = to.trim();
  if (!target || target === from) return choices;
  const renames = { ...choices.renames };
  suggestedNames.forEach((suggested) => { if ((renames[suggested] || suggested) === from) { if (suggested === target) delete renames[suggested]; else renames[suggested] = target; } });
  const assign = Object.fromEntries(Object.entries(choices.assign).map(([id, name]) => [id, name === from ? target : name]));
  return { assign, renames };
}

const seeded = (text: string, salt = 0) => { let h = 2166136261 ^ salt; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };

export interface ConstellationPlace { id: string; x: number; y: number }
export interface ConstellationLayout {
  name: string;
  x: number;
  y: number;
  radius: number;
  members: ConstellationPlace[];
  /** Pairs of member ids: each star joined to its nearest earlier star, so every constellation is one figure. */
  lines: [string, string][];
}

/**
 * World positions for every constellation and its stars. Constellations sit
 * on a loose grid, largest first; inside one, stars follow a seeded sunflower
 * spiral, spaced so each Artifact's figure has room once you zoom in.
 */
export function layoutConstellations(groups: readonly { name: string; ids: readonly string[] }[], spacing = 320): ConstellationLayout[] {
  const sorted = [...groups].sort((a, b) => b.ids.length - a.ids.length || a.name.localeCompare(b.name));
  const shaped = sorted.map(({ name, ids }) => {
    const members = ids.map((id, index) => {
      if (index === 0) return { id, x: (seeded(id, 1) - 0.5) * spacing * 0.2, y: (seeded(id, 2) - 0.5) * spacing * 0.2 };
      const angle = index * 2.39996 + seeded(name) * Math.PI * 2;
      const r = spacing * Math.sqrt(index) * (0.9 + seeded(id, 3) * 0.25);
      return { id, x: Math.cos(angle) * r, y: Math.sin(angle) * r * 0.82 };
    });
    const radius = Math.max(spacing * 0.6, ...members.map(({ x, y }) => Math.hypot(x, y) + spacing * 0.55));
    const lines = members.slice(1).map((member, index) => {
      const nearest = members.slice(0, index + 1).reduce((best, other) =>
        Math.hypot(other.x - member.x, other.y - member.y) < Math.hypot(best.x - member.x, best.y - member.y) ? other : best);
      return [nearest.id, member.id] as [string, string];
    });
    return { name, members, radius, lines };
  });
  const columns = Math.max(1, Math.ceil(Math.sqrt(shaped.length * 1.6)));
  const cell = Math.max(...shaped.map(({ radius }) => radius), spacing) * 2.15;
  const rows = Math.ceil(shaped.length / columns);
  return shaped.map((group, index) => {
    const column = index % columns, row = Math.floor(index / columns);
    const x = (column - (Math.min(columns, shaped.length) - 1) / 2) * cell + (seeded(group.name, 4) - 0.5) * cell * 0.18;
    const y = (row - (rows - 1) / 2) * cell * 0.86 + (seeded(group.name, 5) - 0.5) * cell * 0.18 + (column % 2 ? cell * 0.12 : 0);
    return { ...group, x, y, members: group.members.map((member) => ({ ...member, x: member.x + x, y: member.y + y })) };
  });
}
