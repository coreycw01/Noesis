// Draws one Artifact figure at every count it is judged at, on one sheet.
// Usage: node scripts/figure-sheet.mjs <owl|key|ship> --out sheet.png
// Playwright is not a dependency of this project: it has to be on the machine.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('tsx/cjs/api').register();
const { chromium } = require('playwright');
const { createElement } = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { ARTIFACT_FIGURES, FIGURE_PART_NAMES, figureSeed, growFigure } = require('../src/lib/artifact-figure.ts');
const { ArtifactFigure } = require('../src/components/Artifacts/ArtifactFigure.tsx');

const args = process.argv.slice(2);
const flag = args.indexOf('--out');
const out = flag >= 0 ? args[flag + 1] : undefined;
const figure = args.find((arg) => ARTIFACT_FIGURES.includes(arg));
if (!figure || !out) {
  console.error(`Usage: node scripts/figure-sheet.mjs <${ARTIFACT_FIGURES.join('|')}> --out sheet.png`);
  process.exit(1);
}

const KINDS = { concept: 'Concepts', position: 'Positions', inquiry: 'Inquiries', practice: 'Praxis', source: 'Sources', work: 'Works', annotation: 'Annotations' };
const INK = { owl: '#c4a66e', key: '#9fc3d6', ship: '#d2a24c' }[figure];
/* Records in the order a person might add them, so each count holds a fair mix. */
const ORDER = ['concept', 'position', 'inquiry', 'concept', 'practice', 'source', 'concept', 'work', 'annotation',
  'concept', 'position', 'practice', 'source', 'concept', 'inquiry', 'concept', 'position', 'source', 'practice', 'work', 'concept', 'position', 'concept', 'inquiry'];
const parts = (kinds, degrees = []) => kinds.map((kind, index) => ({ key: `r${index}`, kind, degree: degrees[index] ?? 0 }));
const grow = (kinds, id, { degrees, ink = INK, bold = false } = {}) =>
  growFigure({ figure, parts: parts(kinds, degrees), seed: figureSeed(id), ink, bold });
const LINKS = [2, 1, 0, 0, 1, 0, 3, 0, 0, 1, 0, 0, 1, 4, 0, 0, 0, 1, 0, 0, 0, 2, 0, 1];

const cell = (shape, label, detail = 'full') => {
  const svg = renderToStaticMarkup(createElement('svg', { viewBox: '-196 -196 392 392' }, createElement(ArtifactFigure, { shape, detail })));
  return `<figure>${svg}<figcaption>${label}</figcaption></figure>`;
};
const section = (title, cells) => `<h2>${title}</h2><div>${cells.join('')}</div>`;
const counts = [0, 1, 3, 9, 15, 24];
const words = (count) => `${count} ${count === 1 ? 'record' : 'records'}`;
const twins = ['First', 'Second', 'Third', 'Fourth'];

const html = `<!doctype html><meta charset="utf-8"><style>
  body { margin: 0; padding: 26px 22px 30px; width: 1156px; background: #070e14; color: #e9ddc5; font: 15px system-ui, sans-serif; }
  h1 { font-size: 26px; margin: 0; } h2 { font-size: 18px; margin: 26px 0 8px; font-weight: 600; }
  div { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  div:has(figure:nth-child(4):last-child) { grid-template-columns: repeat(2, 1fr); }
  figure { margin: 0; background: radial-gradient(110% 100% at 50% 100%, #10242a, #0b1720 56%, #070e14); border: 1px solid #ffffff14; border-radius: 10px; padding: 4px 0 10px; text-align: center; }
  svg { display: block; width: 100%; } figcaption { color: #b9c2cb; }
</style><h1>The ${figure}</h1>
${section('Far away: stars only', counts.map((count) => cell(grow(ORDER.slice(0, count), 'mixed'), words(count), 'stars')))}
${section('Close up: the whole figure', counts.map((count) => cell(grow(ORDER.slice(0, count), 'mixed'), words(count))))}
${section('Same 12 records, different Artifacts', twins.map((name) => cell(grow(ORDER.slice(0, 12), `twin-${name}`), `${name} Artifact`)))}
${section('The same four, far away', twins.map((name) => cell(grow(ORDER.slice(0, 12), `twin-${name}`), `${name} Artifact`, 'stars')))}
${section('Connections make parts longer, with a band for each', [
    cell(grow(ORDER.slice(0, 15), 'mixed'), '15 records, no connections'),
    cell(grow(ORDER.slice(0, 15), 'mixed', { degrees: LINKS }), '15 records, some connected'),
    cell(grow(ORDER, 'mixed', { degrees: ORDER.map(() => 4) }), '24 records, all well connected'),
    cell(grow(ORDER.slice(0, 15), 'mixed', { degrees: LINKS, bold: true }), '15 records, bold line'),
  ])}
${section('24 records of one kind', Object.entries(KINDS).map(([kind, name]) => cell(grow(Array(24).fill(kind), `only-${kind}`), `24 ${name} (${FIGURE_PART_NAMES[figure][kind]})`)))}
${section('24 of one kind, far away', Object.entries(KINDS).map(([kind, name]) => cell(grow(Array(24).fill(kind), `only-${kind}`), `24 ${name}`, 'stars')))}`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.screenshot({ path: out, fullPage: true });
} finally {
  await browser.close();
}
console.log(`Wrote ${out}`);
