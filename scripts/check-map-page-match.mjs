// Atlas and Artifacts must be twins: the same frame, controls and map in the same places.
// Usage, with a dev server running: node scripts/check-map-page-match.mjs [baseUrl]
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const base = process.argv[2] || 'http://localhost:9002';
const sizes = [[1360, 850], [390, 844]];
const themes = ['light', 'dark'];
const pages = [['atlas', 'Atlas'], ['artifacts', 'Artifacts']];
const ALL = ['top', 'left', 'width', 'height'];

/* The page title and zoom level names differ between the pages, so their widths may.
   The tab words differ too: the tab list's width is free, and the search box and Map
   tools are placed from its right edge (or the left, when they wrap below it). */
async function measure(browser, [path, title], [width, height], theme) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  try {
    await context.addInitScript((mode) => localStorage.setItem('noesis:theme', JSON.stringify({ themeMode: mode })), theme);
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(`${base}/demo/${path}/`, { waitUntil: 'networkidle' });
    const header = page.locator('.noesis-app header.noesis-page-header').filter({ has: page.getByRole('heading', { name: title, level: 1 }) });
    await header.waitFor();
    await page.waitForTimeout(1500);
    const targets = {
      title: header.locator('.noesis-page-title'),
      tabs: header.getByRole('tablist').first(),
      search: header.locator('input'),
      tools: header.getByRole('button', { name: 'Map tools' }),
      evolution: header.getByRole('button', { name: 'Evolution' }).or(header.getByRole('link', { name: 'Evolution' })),
      share: header.getByRole('button', { name: 'Share' }),
      map: page.locator('.noesis-territory'),
      levels: page.locator('.noesis-territory__levels'),
      zoom: page.locator('.noesis-territory__zoom'),
      panel: page.locator('.noesis-territory__panel'),
    };
    const rects = {};
    for (const [name, locator] of Object.entries(targets)) {
      rects[name] = await locator.count() === 1 ? await locator.boundingBox() : null;
    }
    return rects;
  } finally {
    await context.close();
  }
}

function compare(atlas, artifacts) {
  const failures = [];
  const where = (rect) => ({ top: rect.y, left: rect.x, width: rect.width, height: rect.height });
  for (const name of Object.keys(atlas)) {
    if (!atlas[name] || !artifacts[name]) {
      failures.push(`${name}: missing on ${[!atlas[name] && 'Atlas', !artifacts[name] && 'Artifacts'].filter(Boolean).join(' and ')}`);
      continue;
    }
    const a = where(atlas[name]), b = where(artifacts[name]);
    let keys = ALL;
    if (name === 'title' || name === 'levels' || name === 'tabs') keys = ['top', 'left', 'height'];
    if (name === 'search' || name === 'tools') {
      const beside = ({ tabs }, rect) => !!tabs && rect.top < tabs.y + tabs.height - 1;
      if (beside(atlas, a) && beside(artifacts, b)) {
        a['gap after tabs'] = a.left - (atlas.tabs.x + atlas.tabs.width);
        b['gap after tabs'] = b.left - (artifacts.tabs.x + artifacts.tabs.width);
        keys = ['top', 'gap after tabs', 'width', 'height'];
      }
    }
    for (const key of keys) {
      if (Math.abs(a[key] - b[key]) > 1) failures.push(`${name} ${key}: Atlas ${Math.round(a[key])}, Artifacts ${Math.round(b[key])}`);
    }
  }
  return failures;
}

const browser = await chromium.launch();
let failed = false;
try {
  const results = await Promise.all(sizes.flatMap((size) => themes.map(async (theme) => {
    const [atlas, artifacts] = await Promise.all(pages.map((entry) => measure(browser, entry, size, theme)));
    return { label: `${size.join('×')} ${theme}`, failures: compare(atlas, artifacts) };
  })));
  for (const { label, failures } of results) {
    console.log(`${label}: ${failures.length ? `${failures.length} mismatches` : 'match'}`);
    failures.forEach((failure) => console.log(`  ${failure}`));
    failed ||= failures.length > 0;
  }
} finally {
  await browser.close();
}
console.log(failed ? 'FAIL: Artifacts does not match Atlas.' : 'PASS: Artifacts matches Atlas.');
process.exit(failed ? 1 : 0);
