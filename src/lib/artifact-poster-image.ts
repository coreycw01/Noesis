import { figureSeed } from './artifact-figure';
import { figureOf } from './artifact-map-records';
import { artifactPoster, forgetPosterFonts, loadPosterFonts, posterTally, POSTER_BASELINES, POSTER_HEIGHT, POSTER_WIDTH } from './artifact-poster';
import { posterWords } from './artifact-poster-text';
import type { Artifact } from './artifacts';
import { svgToCanvas, toBlob } from './map-export';

/** An Artifact as the list holds it. */
export type ShareableArtifact = Pick<Artifact, 'id' | 'title' | 'look'> & Partial<Pick<Artifact, 'nodes' | 'links'>>;

const SCALE = 2;
const FONTS_MISSING = 'The poster could not be made because its fonts did not load. Check your connection, then try again.';

/** The rows of the poster each typeface is on. The name counts only when its font can draw some of it. */
export function writtenRows(title: string): (readonly [number, number])[] {
  const { title: name, label, tally } = POSTER_BASELINES;
  return [
    ...(/[A-Za-z0-9\u00c0-\u017f]/.test(title) ? [[name - 190, name + 18] as const] : []),
    [label - 20, label + 6], [tally - 22, tally + 8],
  ];
}

type Pixels = Uint32Array;

/** Whether any line came out the same with the fonts as without them: then it was set in whatever the viewer's machine had. */
export const onlyFallbackFonts = (lines: readonly { bare: Pixels; drawn: Pixels }[]) =>
  lines.some(({ bare, drawn }) => bare.every((pixel, index) => pixel === drawn[index]));

const rowsOf = (canvas: HTMLCanvasElement, [from, to]: readonly [number, number]) =>
  new Uint32Array(canvas.getContext('2d')!.getImageData(0, from * SCALE, canvas.width, (to - from) * SCALE).data.buffer);

/**
 * The poster as a PNG, 2160 by 2700. It is compared with the same poster made
 * without its fonts: a line that looks the same in both was set in whatever the
 * viewer's machine had, and such a poster is an error and never an image.
 */
export async function posterImage(artifact: ShareableArtifact): Promise<Blob> {
  const shape = figureOf(artifact);
  const draw = (fontCss: string) => artifactPoster({
    title: artifact.title, shape, links: artifact.links ?? [], tally: posterTally(shape), frame: artifact.look?.frame ?? 'plain', seed: figureSeed(artifact.id), fontCss,
  });
  let fontCss: string;
  try { fontCss = await loadPosterFonts(); } catch { throw new Error(FONTS_MISSING); }
  let canvas: HTMLCanvasElement;
  try {
    const bare = await svgToCanvas(draw(''), POSTER_WIDTH, POSTER_HEIGHT, SCALE);
    const lines = writtenRows(posterWords(artifact.title)).map((rows) => ({ rows, bare: rowsOf(bare, rows) }));
    bare.width = 0;
    let unset = false;
    try {
      canvas = await svgToCanvas(draw(fontCss), POSTER_WIDTH, POSTER_HEIGHT, SCALE, (drawn) => {
        unset = onlyFallbackFonts(lines.map(({ rows, bare: without }) => ({ bare: without, drawn: rowsOf(drawn, rows) })));
        return !unset;
      });
    } catch (cause) {
      if (!unset) throw cause;
      forgetPosterFonts();
      throw new Error(FONTS_MISSING);
    }
    try { return await toBlob(canvas, 'image/png'); } finally { canvas.width = 0; }
  } catch (cause) {
    if (cause instanceof Error && cause.message === FONTS_MISSING) throw cause;
    throw new Error('The poster could not be made. Try again.');
  }
}

/** What the saved file is called. Saving cuts a name at 120, so this one stays short enough to keep its ending. */
export function posterFileName(title: string) {
  let name = '';
  for (const character of posterWords(title).replace(/^\.+/, '')) {
    if (name.length + character.length > 80) break;
    name += character;
  }
  return `${name.trim() || 'Artifact'} poster.png`;
}
