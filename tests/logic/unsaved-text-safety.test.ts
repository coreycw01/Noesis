import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? files(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : []);

// Route pages have the workspace loading screen as their boundary, and nothing typed can be lost yet.
const routeLoaders = new Set(['src/components/pages/NoesisRouteContent.tsx']);

test('parts loaded on demand never replace the page the person is typing in', () => {
  const unsafe: string[] = [];
  for (const file of files('src')) {
    if (routeLoaders.has(file)) continue;
    const source = readFileSync(file, 'utf8');
    if (!source.includes('next/dynamic')) continue;
    for (const match of source.matchAll(/const (\w+) = dynamic(?:<[^(]*>)?\(/g)) {
      let end = match.index! + match[0].length;
      for (let depth = 1; depth && end < source.length; end += 1) depth += source[end] === '(' ? 1 : source[end] === ')' ? -1 : 0;
      const call = source.slice(match.index, end);
      // Next only adds a Suspense boundary of its own with `loading` or `ssr: false`.
      if (!/\bloading:|ssr:\s*false/.test(call)) unsafe.push(`${file}: ${match[1]}`);
    }
  }
  assert.deepEqual(unsafe, []);
});

test('sign-in keeps the session store chosen at startup, so a second tab cannot sign the first one out', () => {
  const movers = files('src').filter((file) => /\bsetPersistence\b/.test(readFileSync(file, 'utf8')));
  assert.deepEqual(movers, []);
});

test('the report controls never submit a form they sit inside', () => {
  const source = readFileSync('src/components/shared/ReportContent.tsx', 'utf8');
  assert.doesNotMatch(source, /<form|type="submit"/);
});
