import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ArtifactFigure, ArtifactFigureLinks } from '@/components/Artifacts/ArtifactFigure';
import { spacedCapitals, wrapText } from '@/components/Artifacts/artifact-map-text';
import { groupSkies, layoutConstellations } from '@/lib/artifact-constellations';
import { FIGURE_REACH } from '@/lib/artifact-map-fit';
import { artifactTitle, countOf, type MapArtifact } from '@/lib/artifact-map-records';
import { escapeXml, exportMap, mapSheet, type MapExportFormat } from '@/lib/map-export';

/* Draw one figure to SVG markup, off screen, so the export holds the very figure the map shows. */
function figureMarkup({ shape, links }: MapArtifact, detail: 'stars' | 'full', weight: number) {
  const host = document.createElement('div');
  const root = createRoot(host);
  flushSync(() => root.render(<svg xmlns="http://www.w3.org/2000/svg">
    <ArtifactFigure shape={shape} detail={detail} weight={weight} />
    {detail === 'full' && <ArtifactFigureLinks shape={shape} links={links} />}
  </svg>));
  const inner = host.querySelector('svg')?.innerHTML || '';
  root.unmount();
  return inner;
}

const NAME_FONT = "italic 600 19px Georgia, 'Times New Roman', serif";

const SKY_FONT = "17px Georgia, 'Times New Roman', serif";

/** The whole map as one sheet, the Artifacts' twin of the Atlas export: every sky, every figure and its name. */
export async function exportArtifactMap(artifacts: readonly MapArtifact[], format: MapExportFormat) {
  const W = 2400, H = 1600, top = 130, pad = 60;
  const layout = layoutConstellations(groupSkies(artifacts), (W - pad * 2) / (H - top - pad));
  if (!layout.length) throw new Error('There are no Artifacts on the map.');
  const byId = new Map(artifacts.map((artifact) => [artifact.id, artifact]));
  const left = Math.min(...layout.map((sky) => sky.x - sky.width / 2)), right = Math.max(...layout.map((sky) => sky.x + sky.width / 2));
  const upper = Math.min(...layout.map((sky) => sky.y - sky.height / 2)), lower = Math.max(...layout.map((sky) => sky.y + sky.height / 2));
  const k = Math.min((W - pad * 2) / (right - left), (H - top - pad) / (lower - upper), 1.6);
  const px = (x: number) => W / 2 + (x - (left + right) / 2) * k;
  const py = (y: number) => (top + H - pad) / 2 + (y - (upper + lower) / 2) * k;
  const size = FIGURE_REACH * 2 * k;
  const detail = k > 0.45 ? 'full' : 'stars';
  const weight = detail === 'full' ? Math.min(1.5, 1.2 / k) : Math.min(4, 1 / k);
  const body = layout.map((sky) => {
    const figures = sky.members.map(({ id, x, y }) => {
      const artifact = byId.get(id)!;
      const { lines } = wrapText(artifactTitle(artifact), NAME_FONT, Math.max(90, 420 * k));
      const name = lines.map((line, index) => `<text x="${px(x)}" y="${py(y) + size / 2 + 20 + index * 21}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="600" font-size="19" fill="#efe9dd">${escapeXml(line)}</text>`).join('');
      return `<svg x="${px(x) - size / 2}" y="${py(y) - size / 2}" width="${size}" height="${size}" viewBox="${-FIGURE_REACH} ${-FIGURE_REACH} ${FIGURE_REACH * 2} ${FIGURE_REACH * 2}">${figureMarkup(artifact, detail, weight)}</svg>${name}`;
    }).join('');
    return `<g><text x="${px(sky.x)}" y="${py(sky.y - sky.height / 2) + 40 * Math.min(1, k)}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="17" letter-spacing="4" fill="#9aa3bd">${escapeXml(spacedCapitals(sky.name, SKY_FONT, 4, Math.max(120, sky.width * k)).text.toUpperCase())}</text>${figures}</g>`;
  }).join('');
  await exportMap({
    svg: mapSheet({ width: W, height: H, title: 'My Artifacts', subtitle: `${countOf(artifacts.length, 'Artifact')} in ${countOf(layout.length, 'sky', 'skies')}`, body }),
    width: W, height: H, title: 'My Artifacts', format,
  });
}
