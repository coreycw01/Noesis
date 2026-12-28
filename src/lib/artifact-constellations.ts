/**
 * Skies: the Artifacts' twin of the Atlas regions. Each Artifact is
 * suggested a sky named after the Atlas region its records mostly
 * belong to; the person can move an Artifact or rename a sky, and
 * those choices win over the suggestion. (The code and saved choices still say
 * constellation, which on the page now means one Artifact.)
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

/** Artifacts by sky. The order given decides the order of the skies; inside one,
 * the oldest Artifact keeps its place, so sorting or saving never reshuffles a sky. */
export function groupSkies(artifacts: readonly { id: string; constellation: string; created?: string }[]) {
  const skies = new Map<string, { id: string; created?: string }[]>();
  for (const artifact of artifacts) skies.set(artifact.constellation, [...skies.get(artifact.constellation) || [], artifact]);
  return [...skies].map(([name, members]) => ({
    name,
    ids: members.sort((a, b) => (a.created || '').localeCompare(b.created || '') || a.id.localeCompare(b.id)).map(({ id }) => id),
  }));
}

export interface ConstellationPlace { id: string; x: number; y: number }
/** One sky: the middle of the ground it covers, and its Artifacts, all in map units. */
export interface ConstellationLayout {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  members: ConstellationPlace[];
}

/* The ground one Artifact stands on: a figure of 380 units with its name below. */
const CELL = { width: 430, height: 490 };
/* Kept free around the figures of a sky, with room above for its name. */
const EDGE = { side: 4, top: 70 };
const GAP = 30;
const chunk = <T,>(items: readonly T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, row) => items.slice(row * size, (row + 1) * size));

/**
 * Where every sky and Artifact stands. The Artifacts of a sky stand in short
 * centred rows, each a little off its mark so they read as stars and not as a
 * table. The skies follow in rows, in the order given, in about the
 * proportions of the map they are shown on (`aspect`, width over height). On a
 * phone figures are small and names are not, so its rows stand further apart.
 */
export function layoutConstellations(groups: readonly { name: string; ids: readonly string[] }[], aspect = 1.6, phone = false): ConstellationLayout[] {
  if (!groups.length) return [];
  const cell = phone ? { width: 466, height: 615 } : CELL;
  const gap = phone ? GAP : GAP * 5;
  const skies = groups.map(({ name, ids }) => {
    const columns = Math.min(ids.length, Math.ceil(Math.sqrt(ids.length * aspect * cell.height / cell.width)));
    const rows = chunk(ids, columns);
    const width = columns * cell.width + EDGE.side * 2;
    const height = rows.length * cell.height + EDGE.top;
    return {
      name, width, height,
      members: rows.flatMap((row, down) => row.map((id, across) => ({
        id,
        x: (across - (row.length - 1) / 2) * cell.width + (seeded(id, 1) - 0.5) * 20,
        y: EDGE.top - height / 2 + (down + 0.5) * cell.height - 40 + (seeded(id, 2) - 0.5) * 24,
      }))),
    };
  });
  /* Every width a row could stop at is tried; the one closest to the map's own proportions is kept. */
  const pack = (limit: number) => {
    const rows: { width: number; height: number; skies: typeof skies }[] = [];
    for (const sky of skies) {
      const row = rows.at(-1);
      if (row && row.width + gap + sky.width <= limit) {
        row.width += gap + sky.width; row.height = Math.max(row.height, sky.height); row.skies.push(sky);
      } else rows.push({ width: sky.width, height: sky.height, skies: [sky] });
    }
    const width = Math.max(...rows.map((row) => row.width));
    const height = rows.reduce((sum, row) => sum + row.height, GAP * (rows.length - 1));
    return { rows, height, size: Math.max(width / aspect, height) };
  };
  const limits = skies.map((_, index) => skies.slice(0, index + 1).reduce((sum, { width }) => sum + width + gap, -gap));
  const best = [...limits, ...skies.map(({ width }) => width)].map(pack).reduce((a, b) => b.size < a.size ? b : a);
  let top = -best.height / 2;
  return best.rows.flatMap((row) => {
    let left = -row.width / 2;
    const middle = top + row.height / 2;
    top += row.height + GAP;
    return row.skies.map((sky) => {
      const x = left + sky.width / 2;
      left += sky.width + gap;
      return { ...sky, x, y: middle, members: sky.members.map((member) => ({ id: member.id, x: member.x + x, y: member.y + middle })) };
    });
  });
}
