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

/* The rows of the poster each typeface is on. */
function writtenRows(title: string): (readonly [number, number])[] {
  const { title: name, label, tally } = POSTER_BASELINES;
  return [
    ...(/[A-Za-z0-9\u00c0-\u017f]/.test(title) ? [[name - 190, name + 18] as const] : []),
    [label - 20, label + 6], [tally - 22, tally + 8],
  ];
}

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
    title: artifact.title, shape, tally: posterTally(shape), frame: artifact.look?.frame ?? 'plain', seed: figureSeed(artifact.id), fontCss,
  });
  let fontCss: string;
  try { fontCss = await loadPosterFonts(); } catch { throw new Error(FONTS_MISSING); }
  let canvas: HTMLCanvasElement;
  try {
    const bare = await svgToCanvas(draw(''), POSTER_WIDTH, POSTER_HEIGHT, SCALE);
    const lines = writtenRows(posterWords(artifact.title)).map((rows) => ({ rows, without: rowsOf(bare, rows) }));
    bare.width = 0;
    let unset = false;
    try {
      canvas = await svgToCanvas(draw(fontCss), POSTER_WIDTH, POSTER_HEIGHT, SCALE, (drawn) => {
        unset = lines.some(({ rows, without }) => {
          const pixels = rowsOf(drawn, rows);
          return without.every((pixel, index) => pixel === pixels[index]);
        });
        return !unset;
      });
    } catch (cause) {
      if (!unset) throw cause;
      forgetPosterFonts();
      throw new Error(FONTS_MISSING);
    }
    return await toBlob(canvas, 'image/png');
  } catch (cause) {
    if (cause instanceof Error && cause.message === FONTS_MISSING) throw cause;
    throw new Error('The poster could not be made. Try again.');
  }
}

/** What the saved file is called. */
export const posterFileName = (title: string) =>
  `${[...posterWords(title).replace(/^\.+/, '')].slice(0, 60).join('').trim() || 'Artifact'} poster.png`;
