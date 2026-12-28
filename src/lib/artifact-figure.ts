import { artifactInkHex, artifactRecordKey, type Artifact, type ArtifactRecordType } from './artifacts';
import { drawKey } from './artifact-figures/key';
import { drawOwl } from './artifact-figures/owl';
import { dice, newDrawing, newPen, type FigureDrawing, type PartsOf } from './artifact-figures/pen';
import { drawShip } from './artifact-figures/ship';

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
   must not lead back to it. It is the first 32 bits of a SHA-256, worked out
   here because the browser's own is asynchronous. */
const SHA_START = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const SHA_ROUNDS = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

export function figureSeed(artifactId: string): string {
  const text = new TextEncoder().encode(`noesis-figure:${artifactId}`);
  const bytes = new Uint8Array(Math.ceil((text.length + 9) / 64) * 64);
  bytes.set(text);
  bytes[text.length] = 0x80;
  const view = new DataView(bytes.buffer);
  view.setUint32(bytes.length - 4, text.length * 8);
  const state = [...SHA_START];
  const word = new Array<number>(64);
  const roll = (value: number, by: number) => (value >>> by) | (value << (32 - by));
  for (let block = 0; block < bytes.length; block += 64) {
    for (let i = 0; i < 64; i += 1) {
      if (i < 16) word[i] = view.getUint32(block + i * 4);
      else {
        const a = word[i - 15];
        const b = word[i - 2];
        word[i] = (word[i - 16] + word[i - 7] + (roll(a, 7) ^ roll(a, 18) ^ (a >>> 3)) + (roll(b, 17) ^ roll(b, 19) ^ (b >>> 10))) | 0;
      }
    }
    let [a, b, c, d, e, f, g, h] = state;
    for (let i = 0; i < 64; i += 1) {
      const one = (h + (roll(e, 6) ^ roll(e, 11) ^ roll(e, 25)) + ((e & f) ^ (~e & g)) + SHA_ROUNDS[i] + word[i]) | 0;
      const two = ((roll(a, 2) ^ roll(a, 13) ^ roll(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [h, g, f, e, d, c, b, a] = [g, f, e, (d + one) | 0, c, b, a, (one + two) | 0];
    }
    [a, b, c, d, e, f, g, h].forEach((value, i) => { state[i] = (state[i] + value) | 0; });
  }
  return (state[0] >>> 0).toString(16).padStart(8, '0');
}

export function growFigure({ figure, parts, seed, ink, bold, mainKey }: {
  figure: ArtifactFigureId; parts: readonly FigurePart[]; seed: string; ink: string; bold: boolean; mainKey?: string;
}): ArtifactFigureShape {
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

export function artifactFigure({ id, nodes, links, look }: Pick<Artifact, 'id' | 'nodes' | 'links' | 'look'>): ArtifactFigureShape {
  const degree = new Map(nodes.map(({ record }) => [artifactRecordKey(record), 0]));
  for (const { from, to } of links) {
    if (from === to || !degree.has(from) || !degree.has(to)) continue;
    degree.set(from, degree.get(from)! + 1);
    degree.set(to, degree.get(to)! + 1);
  }
  const kinds = nodes.map(({ record }) => record.type);
  const common = commonKind(kinds);
  return growFigure({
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
  });
}
