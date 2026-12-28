import type { ReactElement, ReactNode } from 'react';
import { ArtifactFigure, ArtifactFigureLinks } from '@/components/Artifacts/ArtifactFigure';
import { artifactKindPlural } from './artifact-editing';
import { FIGURE_NAMES, type ArtifactFigureShape } from './artifact-figure';
import { cos, dice, PI, sin } from './artifact-figures/pen';
import { artifactTitle, countOf } from './artifact-map-records';
import { fitText, posterWords, readsLeft, type PosterFont } from './artifact-poster-text';
import { ARTIFACT_FRAMES, artifactRecordKind, type ArtifactLink, type ArtifactRecordType } from './artifacts';
import { escapeXml } from './map-export';

/* An Artifact as a plate from an engraved star atlas, to keep or to send. It is
   always night on the poster, whatever theme the app is in. It says the name,
   the figure and how many records of each kind there are, and nothing else: no
   record's title, text or ID is ever written into it. Connections are drawn as
   lines from star to star, without what was written about them. */

export type ArtifactFrame = typeof ARTIFACT_FRAMES[number];

export const POSTER_WIDTH = 1080;
export const POSTER_HEIGHT = 1350;
const MIDDLE = POSTER_WIDTH / 2;
const CREAM = '#f3ead6';

/** Where the last line of the name, the figure's name and the tally stand. */
export const POSTER_BASELINES = { title: 1096, label: 1152, tally: 1200 };

/* The app's own typefaces under names no computer has installed, so a poster
   can never pass off a different version of one as the embedded font. */
export const POSTER_FONTS = [
  { family: 'Noesis Poster Display', style: 'italic', weight: 600, file: 'playfair-display-latin-600-italic.woff2', range: 'U+0-FF, U+131, U+152-153, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-309, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2009, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212' },
  { family: 'Noesis Poster Display', style: 'italic', weight: 600, file: 'playfair-display-latin-ext-600-italic.woff2', range: 'U+100-130, U+132-151, U+154-17F, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1B7, U+1CD-1CE, U+1D3-1D4, U+1E4-1E9, U+1EE-1EF, U+1F4-1F5, U+1FE-1FF, U+218-21B, U+21E-21F, U+237, U+259, U+292, U+2C7, U+2DD, U+1E80-1E85, U+1E9E, U+1EF2-1EF9, U+2020, U+20B9' },
  { family: 'Noesis Poster Serif', style: 'normal', weight: 400, file: 'spectral-latin-400-normal.woff2', range: 'U+20-7E, U+B7' },
  { family: 'Noesis Poster Mono', style: 'normal', weight: 500, file: 'jetbrains-mono-latin-500-normal.woff2', range: 'U+20-7E, U+B7' },
] as const;
const face = (family: string) => `font-family="'${family}', Georgia, 'Times New Roman', serif"`;
const DISPLAY = `${face('Noesis Poster Display')} font-style="italic" font-weight="600"`;
const SERIF = face('Noesis Poster Serif');
const MONO = `${face('Noesis Poster Mono')} font-weight="500"`;

/* After a failure the fonts are asked for afresh, past any bad copy the browser kept. */
let reading: RequestCache = 'default';
let fonts: Promise<string> | undefined;
export function forgetPosterFonts() {
  fonts = undefined;
  reading = 'reload';
}

async function posterFont({ family, style, weight, file, range }: typeof POSTER_FONTS[number]) {
  const response = await fetch(`/fonts/${file}`, { cache: reading, signal: AbortSignal.timeout(20000) });
  const bytes = new Uint8Array(await response.arrayBuffer());
  // A page saying "not found" can arrive in a font's place, so look for the font's own first letters.
  if (!response.ok || String.fromCharCode(...bytes.subarray(0, 4)) !== 'wOF2') throw new Error('A poster font did not load.');
  let text = '';
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};src:url(data:font/woff2;base64,${btoa(text)}) format('woff2');unicode-range:${range}}`;
}

/** The poster's fonts as rules with the fonts inside them: an image cannot load anything itself. */
export function loadPosterFonts(): Promise<string> {
  fonts ??= Promise.all(POSTER_FONTS.map(posterFont)).then((rules) => rules.join('')).catch((cause: unknown) => {
    forgetPosterFonts();
    throw cause;
  });
  return fonts;
}

/** "9 Concepts · 4 Positions", in the order the figures' parts are always listed. */
export function posterTally({ stars }: Pick<ArtifactFigureShape, 'stars'>): string {
  const kinds: ArtifactRecordType[] = ['concept', 'position', 'inquiry', 'practice', 'source', 'work', 'annotation'];
  return kinds.flatMap((kind) => {
    const count = stars.filter((star) => star.kind === kind).length;
    return count ? [countOf(count, artifactRecordKind[kind], artifactKindPlural[kind])] : [];
  }).join(' · ') || 'No records yet';
}

/* ArtifactFigure as markup, so the poster holds the very figure the app shows.
   It only ever draws plain SVG elements, and a React key is not an attribute,
   so the records' keys stay behind. */
function markup(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(markup).join('');
  if (!node || typeof node !== 'object') return '';
  const { type, props } = node as ReactElement<Record<string, unknown> & { children?: ReactNode }>;
  if (typeof type !== 'string') return markup(props.children);
  const attributes = Object.entries(props).flatMap(([name, value]) => name === 'children' || name === 'className' || value === undefined ? []
    : [` ${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}="${escapeXml(String(value))}"`]);
  return `<${type}${attributes.join('')}>${markup(props.children)}</${type}>`;
}

const at = (value: number) => Math.round(value * 100) / 100 || 0;
const range = (count: number) => Array.from({ length: count }, (_, index) => index);
const SPARK = 'M0 -1L.09 -.09L1 0L.09 .09L0 1L-.09 .09L-1 0L-.09 -.09Z';

/* The lines of an old star chart: hours fanning from a pole above the plate,
   crossed by rings of declination, with the path of the sun drawn through. */
function chartLines(roll: () => number) {
  const x = MIDDLE + (roll() - 0.5) * 520, y = -330 - roll() * 160;
  const turn = roll() * 0.12;
  const hours = range(25).map((index) => {
    const angle = PI / 2 + (index - 12) * 0.13 + turn;
    return `M${at(x + cos(angle) * 330)} ${at(y + sin(angle) * 330)}L${at(x + cos(angle) * 1900)} ${at(y + sin(angle) * 1900)}`;
  }).join('');
  const rings = range(8).map((index) => `<circle cx="${at(x)}" cy="${at(y)}" r="${470 + index * 185}"/>`).join('');
  const lean = roll() < 0.5 ? -1 : 1, rise = 150 + roll() * 170;
  const sun = `M-40 ${at(560 + lean * rise)}Q${MIDDLE} ${at(470 + roll() * 180)} 1120 ${at(560 - lean * rise)}`;
  return `<path d="${hours}"/>${rings}<path d="${sun}" stroke-dasharray="14 7" stroke-opacity=".28"/>`;
}

/* The field behind the figure. No star stands so near one of the figure's own
   that it could be taken for a record. */
function fieldStars(roll: () => number, taken: readonly { x: number; y: number }[], words: number) {
  const free = (x: number, y: number, room: number) =>
    !(y > words - 24 && y < 1226 && x > 90 && x < 990) && !(y > 1210 && y < 1320 && (x < 210 || x > 800))
    && taken.every((star) => Math.hypot(star.x - x, star.y - y) > room);
  return range(230).map((index) => {
    const x = at(roll() * POSTER_WIDTH), y = at(roll() * POSTER_HEIGHT), size = roll(), light = roll();
    if (index < 9) {
      return free(x, y, 70) ? `<path d="${SPARK}" transform="translate(${x} ${y}) scale(${at(6 + size * 6)})" fill="${CREAM}" fill-opacity="${at(0.35 + light * 0.25)}"/>` : '';
    }
    return free(x, y, 34) ? `<circle cx="${x}" cy="${y}" r="${at(0.6 + size * size * 1.3)}" fill="#dfe9ee" fill-opacity="${at(0.16 + light * 0.44)}"/>` : '';
  }).join('');
}

/* The two circles the editor shows, divided into degrees like the limb of an instrument. */
function ringMarkup() {
  const ticks = (every: number, from: number, to: number, skip = 0) => range(360 / every).map((index) => index * every).filter((degree) => !skip || degree % skip)
    .map((degree) => {
      const x = sin(degree * PI / 180), y = cos(degree * PI / 180);
      return `M${at(x * from)} ${at(y * from)}L${at(x * to)} ${at(y * to)}`;
    }).join('');
  return `<circle data-ring="" r="208" stroke-width="1"/><circle data-ring="" r="202" stroke-width=".55" stroke-opacity=".6"/>`
    + `<path d="${ticks(1, 202, 204, 5)}" stroke-width=".3" stroke-opacity=".6"/><path d="${ticks(5, 202, 206, 15)}" stroke-width=".45" stroke-opacity=".8"/><path d="${ticks(15, 202, 208)}" stroke-width=".7"/>`;
}

/* Where the drawing really reaches. The box it is drawn in is seldom full, and
   on a poster the figure should fill its room. Paths hold only M, L, C, Q and Z,
   so every pair of numbers is a point the line stays near. */
function extent({ faint, lit, stars }: ArtifactFigureShape) {
  const xs = stars.map(({ x }) => x), ys = stars.map(({ y }) => y);
  for (const { d } of [...faint, ...lit]) (d.match(/-?[\d.]+/g) ?? []).forEach((value, index) => (index % 2 ? ys : xs).push(Number(value)));
  return { left: Math.min(...xs) - 6, right: Math.max(...xs) + 6, top: Math.min(...ys) - 6, bottom: Math.max(...ys) + 6 };
}

export function artifactPoster({ title, shape, links, tally, frame, seed, fontCss }: {
  title: string; shape: ArtifactFigureShape; links: readonly Pick<ArtifactLink, 'id' | 'from' | 'to'>[]; tally: string; frame: ArtifactFrame; seed: string; fontCss: string;
}): string {
  const roll = dice(`poster${seed}`);
  const { ink, faint, lit, stars, bones } = shape;
  const joined = links.filter(({ from, to }) => from !== to);
  const name = posterWords(title) || artifactTitle({ title: '' });

  const { lines, size } = fitText(name, 'display', { room: 880, sizes: [84, 62, 50] });
  const leading = at(size * 1.16);
  const top = POSTER_BASELINES.title - (lines.length - 1) * leading - size * 0.78;
  const counts = fitText(posterWords(tally), 'serif', { room: 890, sizes: [24, 22], by: ' · ' });

  /* The figure takes the room above the words. In a ring it stands as the
     editor shows it; otherwise it is as large as the room allows. */
  const ring = frame === 'ring';
  const ceiling = frame === 'double' ? 84 : 58, floor = top - 34;
  const box = ring ? { left: -210, right: 210, top: -210, bottom: 210 } : extent(shape);
  const scale = at(Math.min((floor - ceiling) / (box.bottom - box.top), 900 / (box.right - box.left), 2.7));
  const centre = at((ceiling + floor) / 2);
  const x0 = at(MIDDLE - (box.left + box.right) / 2 * scale), y0 = at(centre - (box.top + box.bottom) / 2 * scale);
  const placed = stars.map(({ x, y }) => ({ x: x0 + x * scale, y: y0 + y * scale }));
  const [main] = placed;

  const write = (part: string, text: string, y: number, style: string, font?: PosterFont) =>
    `<text data-line="${part}" x="${MIDDLE}" y="${at(y)}" text-anchor="middle" ${style}${font === 'display' && readsLeft(text) ? ' direction="rtl"' : ''}>${escapeXml(text)}</text>`;
  const label = `The ${FIGURE_NAMES[shape.figure]} · ${countOf(stars.length, 'record')}`.toUpperCase();

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}" viewBox="0 0 ${POSTER_WIDTH} ${POSTER_HEIGHT}">
<defs>${fontCss ? `<style>${fontCss}</style>` : ''}
<radialGradient id="night" gradientUnits="userSpaceOnUse" cx="${MIDDLE}" cy="${centre}" r="960"><stop offset="0" stop-color="#17303a"/><stop offset=".42" stop-color="#0f1f28"/><stop offset="1" stop-color="#070c13"/></radialGradient>
<radialGradient id="lamp" gradientUnits="userSpaceOnUse" cx="${MIDDLE}" cy="${centre}" r="520"><stop offset="0" stop-color="${ink}" stop-opacity=".15"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></radialGradient>
<linearGradient id="dusk" gradientUnits="userSpaceOnUse" x1="0" y1="${at(top - 190)}" x2="0" y2="${at(top - 20)}"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
<mask id="chart" maskUnits="userSpaceOnUse" x="0" y="0" width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}">${ring ? `<circle cx="${MIDDLE}" cy="${centre}" r="${at(202 * scale)}" fill="#fff"/>` : `<rect width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}" fill="url(#dusk)"/>`}</mask>
<clipPath id="plate"><rect x="48" y="48" width="984" height="1254"/></clipPath>
<pattern id="hatch" width="2.1" height="2.1" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><path d="M0 1.05H2.1" stroke="${ink}" stroke-width=".42" stroke-opacity=".62"/></pattern>
<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter></defs>
<rect width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}" fill="url(#night)"/><rect width="${POSTER_WIDTH}" height="${POSTER_HEIGHT}" fill="url(#lamp)"/>
<g${frame === 'double' ? ' clip-path="url(#plate)"' : ''}><g mask="url(#chart)" fill="none" stroke="${ink}" stroke-width="1" stroke-opacity=".15">${chartLines(roll)}</g>
${fieldStars(roll, placed, top)}</g>
${frame === 'double' ? `<g fill="none" stroke="${ink}"><rect data-rule="" x="36" y="36" width="1008" height="1278" stroke-width="2"/><rect data-rule="" x="48" y="48" width="984" height="1254" stroke-opacity=".55"/></g>` : ''}
<g transform="translate(${x0} ${y0}) scale(${scale})">
${ring ? `<g fill="none" stroke="${ink}">${ringMarkup()}</g>` : ''}
<g fill="#12262f" fill-opacity=".6">${[...faint, ...lit].map(({ d, fill }) => fill ? `<path d="${d}"/>` : '').join('')}</g>
<g filter="url(#glow)" opacity=".4">${lit.map(({ d }) => `<path d="${d}" fill="${ink}" fill-opacity=".45"/>`).join('')}</g>
${markup(ArtifactFigure({ shape: { ...shape, stars: [] }, weight: 0.8 }))}
${lit.map(({ d }) => `<path d="${d}" fill="url(#hatch)"/>`).join('')}
<g opacity="${at(joined.length > 12 ? Math.max(0.42, 0.8 - joined.length * 0.0065) : 0.8)}">${markup(ArtifactFigureLinks({ shape, links: joined, weight: 0.45 }))}</g>
${markup(ArtifactFigure({ shape: { ...shape, faint: [], lit: [] } }))}
</g>
${main ? `<path d="${SPARK}" transform="translate(${at(main.x)} ${at(main.y)}) scale(34)" fill="${CREAM}" fill-opacity=".92"/>` : ''}
${lines.map((line, index) => write('title', line, POSTER_BASELINES.title - (lines.length - 1 - index) * leading, `${DISPLAY} font-size="${size}" fill="${CREAM}"`, 'display')).join('')}
${write('label', label, POSTER_BASELINES.label, `${MONO} font-size="21" letter-spacing="4.5" fill="${ink}"`)}
${counts.lines.map((line, index) => write('tally', line, POSTER_BASELINES.tally + index * 32, `${SERIF} font-size="${counts.size}" fill="#c6c9c4"`)).join('')}
${bones.length ? `<g transform="translate(122 1256) scale(.2)"><path d="${bones.map(([a, b, c, d]) => `M${a} ${b}L${c} ${d}`).join('')}" stroke="${ink}" stroke-opacity=".75" stroke-width="5" stroke-linecap="round"/>${stars.map(({ x, y }) => `<circle cx="${x}" cy="${y}" r="7.5" fill="#fffaf0"/>`).join('')}</g>` : ''}
<g transform="translate(842 1234) scale(.72)"><path fill="${ink}" d="M32 9c1.6 6.9 4.2 9.5 11 11-6.8 1.6-9.4 4.2-11 11-1.5-6.8-4.1-9.4-11-11 6.9-1.5 9.5-4.1 11-11Z"/><path fill="${CREAM}" d="M11 34c7.5-1.6 14.1.6 19 5.7V54c-5.8-4.4-12-5.9-19-4.5V34Zm42 0c-7.5-1.6-14.1.6-19 5.7V54c5.8-4.4 12-5.9 19-4.5V34Z"/></g>
<text x="988" y="1272" text-anchor="end" ${DISPLAY} font-size="31" fill="${CREAM}">Noesis</text>
</svg>`;
}
