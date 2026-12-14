import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const path = name => fileURLToPath(new URL('../' + name, import.meta.url));
const favicon = await readFile(path('public/noesis-favicon.svg'), 'utf8');
const mark = favicon.match(/<g>[\s\S]*?<\/g>/)?.[0];
const background = favicon.match(/<rect\b[^>]*\bfill="(#[\da-f]{6})"/i)?.[1];
if (!mark || !background) throw new Error('The favicon must contain a background rectangle and a foreground group.');

function png(destination, size, { scale = 1, shape = 'tile' } = {}) {
  const inset = 32 * (1 - scale);
  const fill = {
    tile: `<rect width="64" height="64" rx="14" fill="${background}"/>`,
    square: `<rect width="64" height="64" fill="${background}"/>`,
    circle: `<circle cx="32" cy="32" r="32" fill="${background}"/>`,
    foreground: '',
  }[shape];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${fill}<g transform="translate(${inset} ${inset}) scale(${scale})">${mark}</g></svg>`;
  return sharp(Buffer.from(svg)).png().toFile(path(destination));
}

await png('src/app/icon.png', 48);
await png('public/noesis-install-icon-192.png', 192);
await png('public/noesis-install-icon.png', 512);
await png('public/noesis-maskable-icon.png', 512, { scale: 0.88, shape: 'square' });
await png('public/noesis-apple-icon.png', 180, { scale: 0.93, shape: 'square' });

for (const [density, size] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  const folder = 'android/app/src/main/res/mipmap-' + density + '/';
  await png(folder + 'ic_launcher.png', size);
  await png(folder + 'ic_launcher_round.png', size, { scale: 0.88, shape: 'circle' });
  // Keep the entire mark within Android's centered 66dp adaptive icon safe zone.
  await png(folder + 'ic_launcher_foreground.png', size * 2.25, { scale: 0.7, shape: 'foreground' });
}
