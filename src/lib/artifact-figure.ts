import { artifactInkHex, artifactRecordKey, type Artifact, type ArtifactRecordType } from './artifacts';
import { drawKey } from './artifact-figures/key';
import { drawOwl } from './artifact-figures/owl';
import { dice, newDrawing, newPen, type FigureDrawing, type PartsOf } from './artifact-figures/pen';
import { drawShip } from './artifact-figures/ship';
import { sha256Hex } from './sha256';

/* An Artifact is a constellation: a figure grown from its own records.

   Each kind of record builds one part of the figure, and each record is one lit
   part with one star. A connected record's part is longer and carries a band per
   connection. The rest of the figure is drawn faintly, so it reads at any count.
   How it stands (the lift of a wing, the cut of a sail) follows from the
   Artifact's permanent ID, never its name. Nothing here is random: the same
   Artifact is the same figure on every machine. */

export const ARTIFACT_FIGURES = ['owl', 'key', 'ship'] as const;
export type ArtifactFigureId = typeof ARTIFACT_FIGURES[number];

export const FIGURE_NAMES: Record<ArtifactFigureId, string> = { owl: 'Owl', key: 'Key', ship: 'Ship' };

/* The ink when none is chosen: one tone for each kind of record, the kind used
   most setting it. Gold is for an Artifact with nothing in it yet. */
const FIGURE_TONES: Record<ArtifactRecordType, string> = {
  position: '#d2a24c', inquiry: '#9aa7d8', concept: '#8fb3c7', practice: '#c6a2c8',
  source: '#c9a227', work: '#cfae7a', annotation: '#b9b08f',
};
const FIGURE_GOLD = '#c4a66e';

export interface FigurePart { key: string; kind: ArtifactRecordType; degree: number }
/** Whether a shared figure's part stands for a record its visitors may not read. */
export const isPrivatePart = ({ key }: Pick<FigurePart, 'key'>) => key.startsWith('private-');
export interface FigureStar { key: string; kind: ArtifactRecordType; x: number; y: number; main: boolean; rank: number }

/** Drawn in a box from -190 to 190. */
export interface ArtifactFigureShape {
  figure: ArtifactFigureId;
  ink: string;
  bold: boolean;
  faint: { d: string; opacity: number; fill: number; width: number }[];
  lit: { key: string; d: string; fill: number }[];
  bones: [number, number, number, number][];
  joints: { x: number; y: number }[];
  /** In rank order. Rank 0 is the main star; ranks 0 to 8 are the bright stars of the far level. */
  stars: FigureStar[];
  /** The records whose parts are not earned yet: drawn as an outline, with an unlit star. */
  unlit?: ReadonlySet<string>;
}

/** What one record of each kind becomes. */
export const FIGURE_PART_NAMES: Record<ArtifactFigureId, Record<ArtifactRecordType, string>> = {
  owl: {
    concept: 'wing feather', position: 'breast plate', inquiry: 'eye', practice: 'tail feather',
    source: 'branch leaf', work: 'crown plume', annotation: 'star overhead',
  },
  key: {
    concept: 'bow petal', position: 'tooth', inquiry: 'keyhole', practice: 'shaft collar',
    source: 'ribbon', work: 'crown finial', annotation: 'star overhead',
  },
  ship: {
    concept: 'sail', position: 'hull shield', inquiry: 'pennant', practice: 'oar',
    source: 'wave', work: 'figurehead', annotation: 'gull',
  },
};

const DRAW: Record<ArtifactFigureId, (drawing: FigureDrawing) => void> = { owl: drawOwl, key: drawKey, ship: drawShip };

const SUGGESTED: Record<ArtifactRecordType, ArtifactFigureId> = {
  concept: 'owl', inquiry: 'owl', annotation: 'owl', position: 'key', work: 'key', practice: 'ship', source: 'ship',
};

/** The kind used most. A tie goes to the kind that was added first. */
export function commonKind(kinds: readonly ArtifactRecordType[]): ArtifactRecordType | undefined {
  const count = new Map<ArtifactRecordType, number>();
  for (const kind of kinds) count.set(kind, (count.get(kind) ?? 0) + 1);
  return [...count].reduce<[ArtifactRecordType, number] | undefined>((most, entry) => most && most[1] >= entry[1] ? most : entry, undefined)?.[0];
}

export function suggestedFigure(kinds: readonly ArtifactRecordType[]): ArtifactFigureId {
  const kind = commonKind(kinds);
  return kind ? SUGGESTED[kind] : 'owl';
}

/* The seed is published with a shared Artifact and the ID is not, so the seed
   must not lead back to it: it is the first 32 bits of a one-way hash. */
export const figureSeed = (artifactId: string) => sha256Hex(`noesis-figure:${artifactId}`).slice(0, 8);

/** Everything a figure is grown from. */
export interface FigureRecipe { figure: ArtifactFigureId; parts: readonly FigurePart[]; seed: string; ink: string; bold: boolean; mainKey?: string }

export function growFigure({ figure, parts, seed, ink, bold, mainKey }: FigureRecipe): ArtifactFigureShape {
  const by: PartsOf = { concept: [], position: [], inquiry: [], practice: [], source: [], work: [], annotation: [] };
  for (const part of parts) by[part.kind].push(part);
  const { seats, ...drawing } = newDrawing();
  DRAW[figure]({ by, pen: newPen({ ...drawing, seats }), rand: dice(figure + seed) });
  const ranked = [...parts].sort((a, b) => Number(b.key === mainKey) - Number(a.key === mainKey) || b.degree - a.degree);
  return {
    figure, ink, bold, ...drawing,
    stars: ranked.map((part, rank) => ({ key: part.key, kind: part.kind, ...seats.get(part)!, main: rank === 0, rank })),
  };
}

type Drawable = Pick<Artifact, 'id' | 'nodes' | 'links' | 'look'>;

export const artifactFigure = (artifact: Drawable): ArtifactFigureShape => growFigure(figureRecipe(artifact));

/** What an Artifact's figure is grown from. Its parts carry record keys, so it is never sent to a visitor. */
export function figureRecipe({ id, nodes, links, look }: Drawable): FigureRecipe {
  const degree = new Map(nodes.map(({ record }) => [artifactRecordKey(record), 0]));
  for (const { from, to } of links) {
    if (from === to || !degree.has(from) || !degree.has(to)) continue;
    degree.set(from, degree.get(from)! + 1);
    degree.set(to, degree.get(to)! + 1);
  }
  const kinds = nodes.map(({ record }) => record.type);
  const common = commonKind(kinds);
  return {
    // A later release may have stored a figure this one cannot draw.
    figure: ARTIFACT_FIGURES.find((figure) => figure === look?.figure) ?? suggestedFigure(kinds),
    parts: nodes.map(({ record }) => {
      const key = artifactRecordKey(record);
      return { key, kind: record.type, degree: degree.get(key)! };
    }),
    seed: figureSeed(id),
    ink: artifactInkHex(look?.ink) ?? (common ? FIGURE_TONES[common] : FIGURE_GOLD),
    bold: look?.line === 'organic',
    mainKey: look?.mainStar,
  };
}

/* Where the drawing really reaches. The box it is drawn in is seldom full, and
   on a poster or a visitor's page the figure should fill its room. Paths hold only M, L, C, Q and Z,
   so every pair of numbers is a point the line stays near. */
export function figureExtent({ faint, lit, stars }: ArtifactFigureShape) {
  const xs = stars.map(({ x }) => x), ys = stars.map(({ y }) => y);
  for (const { d } of [...faint, ...lit]) (d.match(/-?[\d.]+/g) ?? []).forEach((value, index) => (index % 2 ? ys : xs).push(Number(value)));
  return { left: Math.min(...xs) - 6, right: Math.max(...xs) + 6, top: Math.min(...ys) - 6, bottom: Math.max(...ys) + 6 };
}
