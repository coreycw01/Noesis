import assert from 'node:assert/strict';
import test from 'node:test';
import { ARTIFACT_FIGURES, artifactFigure } from '../../src/lib/artifact-figure';
import { artifactPoster, loadPosterFonts, posterTally, POSTER_FONTS } from '../../src/lib/artifact-poster';
import { onlyFallbackFonts, posterFileName, writtenRows } from '../../src/lib/artifact-poster-image';
import { fitText, textWidth } from '../../src/lib/artifact-poster-text';
import {
  ARTIFACT_FRAMES, ARTIFACT_INKS, artifactRecordKey, type Artifact, type ArtifactNode, type ArtifactRecordType,
} from '../../src/lib/artifacts';
import { readFileSync } from 'node:fs';

const KINDS: ArtifactRecordType[] = ['concept', 'position', 'inquiry', 'practice', 'source', 'work', 'annotation'];
const nodesOf = (count: number): ArtifactNode[] => Array.from({ length: count }, (_, index) => ({
  record: { type: KINDS[index % 7], id: `private-id-${index}`, ...(index % 7 === 6 ? { annotationSourceId: `private-source-${index}` } : {}) },
  position: { x: 50, y: 50 },
}));
const nodes = nodesOf(9);
const artifact: Artifact = {
  id: 'artifact-id-0001', title: 'What I owe myself', nodes,
  links: [{ id: 'link-1', from: artifactRecordKey(nodes[0].record), to: artifactRecordKey(nodes[6].record), explanation: 'Because of the winter.' }],
  dateCreated: '', dateUpdated: '',
};
const poster = (change: Partial<Parameters<typeof artifactPoster>[0]> = {}, of: Artifact = artifact) => {
  const shape = artifactFigure(of);
  return artifactPoster({ title: of.title, shape, links: of.links, tally: posterTally(shape), frame: 'plain', seed: 'abcd1234', fontCss: '', ...change });
};
const words = (svg: string, part: string) => [...svg.matchAll(new RegExp(`<text data-line="${part}"[^>]*>([^<]*)</text>`, 'g'))].map(([, text]) => text);
const dotted = (svg: string) => [...svg.matchAll(/<path d="([^"]+)"[^>]*stroke="#fff2cf"[^>]*>/g)].map(([, d]) => d);
const read = (text: string) => text.replace(/&(lt|gt|quot|apos|amp);/g, (_, name) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[name as string]!);

/* A strict enough reading of the markup: every tag closes, and no bare & or control character is left. */
function assertWellFormed(svg: string) {
  const open: string[] = [];
  let at = 0;
  for (const match of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>/g)) {
    assert.doesNotMatch(svg.slice(at, match.index), /[<>]/);
    at = match.index + match[0].length;
    if (match[1]) assert.equal(open.pop(), match[2]);
    else if (!match[4]) open.push(match[2]);
    const names = [...match[3].matchAll(/\s([\w:-]+)=/g)].map(([, name]) => name);
    assert.equal(new Set(names).size, names.length, match[0]);
  }
  assert.deepEqual(open, []);
  assert.equal(svg.slice(at).trim(), '');
  assert.doesNotMatch(svg, /&(?!(lt|gt|quot|apos|amp);)/);
  assert.doesNotMatch(svg, /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/);
  assert.doesNotMatch(svg, /\p{Cs}/u);
  // Embedded fonts are letters at random, so they are left out of this.
  assert.doesNotMatch(svg.replace(/base64,[^)]+/g, ''), /NaN|undefined|\[object/);
}

test('the poster is a 1080 by 1350 image', () => {
  assert.match(poster(), /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="1080" height="1350" viewBox="0 0 1080 1350">/);
});

test('the poster holds no record titles, connection text, keys or IDs', () => {
  for (const count of [1, 9, 24]) {
    const of = { ...artifact, nodes: nodesOf(count), links: count > 6 ? artifact.links : [] };
    for (const frame of ARTIFACT_FRAMES) {
      const svg = poster({ frame }, of);
      if (of.links.length) assert.equal(dotted(svg).length, 1);
      for (const secret of ['private-', 'Because of', 'artifact-id', 'link-1', 'data-part', 'data-star', '<!--', '["', '[&quot;']) assert.ok(!svg.includes(secret), secret);
      for (const { record } of of.nodes) assert.ok(!read(svg).includes(artifactRecordKey(record)));
    }
  }
});

test('the connections are dotted lines from star to star, and nothing else about them is there', () => {
  const key = (index: number) => artifactRecordKey(nodes[index].record);
  const links = [
    { id: 'link-secret-a', from: key(0), to: key(4), explanation: 'I wrote this at night.' },
    { id: 'link-secret-b', from: key(4), to: key(1), explanation: 'And this <in> the morning.' },
    { id: 'link-secret-c', from: key(2), to: '["concept","","gone-from-here"]', explanation: 'To a record that left.' },
    { id: 'link-secret-d', from: key(3), to: key(3), explanation: 'To itself.' },
  ];
  const of = { ...artifact, links };
  const svg = poster({}, of);
  assertWellFormed(svg);
  const stars = new Map(artifactFigure(of).stars.map((star) => [star.key, star]));
  const ends = dotted(svg).map((path) => {
    const [, from, to] = /^M(\S+ \S+)Q\S+ \S+ (\S+ \S+)$/.exec(path)!;
    return [from, to];
  });
  const place = (index: number) => `${stars.get(key(index))!.x} ${stars.get(key(index))!.y}`;
  assert.deepEqual(ends, [[place(0), place(4)], [place(4), place(1)]]);
  for (const secret of ['link-secret', 'at night', 'the morning', 'gone-from-here', 'that left', 'itself', 'private-']) assert.ok(!svg.includes(secret), secret);
  assert.equal(dotted(poster({}, { ...artifact, links: [] })).length, 0);
});

test('a 120-character name fits on at most three lines', () => {
  const names = [
    'What I owe myself, and what I have learned to stop owing to people who never asked me for anything at all in the first place'.slice(0, 120),
    'W'.repeat(120), 'i'.repeat(120), '\u{1f989}'.repeat(60), '\u4eba'.repeat(120), '\u0e01\u0e33'.repeat(60),
    'Supercalifragilisticexpialidocious '.repeat(4).slice(0, 120), '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}'.repeat(15),
  ];
  for (const title of names) {
    const svg = poster({ title });
    const lines = words(svg, 'title').map(read);
    assert.ok(lines.length >= 1 && lines.length <= 3, `${lines.length}: ${title}`);
    // Nothing of the name is lost.
    assert.equal(lines.join('').replace(/\s/g, ''), title.replace(/\s/g, ''));
    const sizes = [...svg.matchAll(/<text data-line="title"[^>]* font-size="([\d.]+)"/g)].map(([, size]) => Number(size));
    assert.equal(sizes.length, lines.length);
    // The poster is 1080 wide, and a name keeps 100 clear on each side.
    lines.forEach((line, index) => assert.ok(sizes[index] > 0 && textWidth(line, 'display') * sizes[index] <= 881, `${sizes[index]}: ${title}`));
  }
});

test('a short name is large and stays on one line', () => {
  assert.deepEqual(words(poster(), 'title'), ['What I owe myself']);
  assert.equal(fitText('Care', 'display', { room: 860, sizes: [84, 62, 50] }).size, 84);
});

test('lines break between words and balance', () => {
  const { lines } = fitText('Attention is the beginning of devotion and the end of hurry', 'display', { room: 860, sizes: [84, 62, 50] });
  assert.equal(lines.length, 2);
  assert.ok(Math.abs(textWidth(lines[0], 'display') - textWidth(lines[1], 'display')) < 5);
  assert.equal(lines.join(' '), 'Attention is the beginning of devotion and the end of hurry');
});

test('characters the poster fonts lack are given room enough', () => {
  for (const wide of ['\u{1f989}', '\u4eba', '\ufdfd', '\u{12031}', '\u{1f1ec}\u{1f1e7}']) assert.ok(textWidth(wide, 'display') >= 1, wide);
  assert.ok(textWidth('\ufdfd', 'display') > 5);
  assert.equal(textWidth('e\u0301', 'display'), textWidth('e', 'display'));
});

test('names with <, & and emoji give valid escaped text', () => {
  const title = 'Care < Love & "Duty" \u{1f989} it\'s > me';
  const svg = poster({ title });
  assertWellFormed(svg);
  assert.equal(words(svg, 'title').map(read).join(' '), title);
});

test('a name with half an emoji, control characters or nothing in it still makes an image', () => {
  for (const title of ['Cut short \ud83e', '\udd89 late', 'a\u0000b\u0008c\ufffe', 'one\ntwo\tthree', '   ', '', '</text><script>']) {
    const svg = poster({ title });
    assertWellFormed(svg);
    assert.ok(words(svg, 'title').join('').trim(), JSON.stringify(title));
    assert.ok(!svg.includes('<script'));
  }
  assert.deepEqual(words(poster({ title: 'one\ntwo\tthree' }), 'title'), ['one two three']);
  assert.deepEqual(words(poster({ title: ' ' }), 'title'), ['Untitled Artifact']);
});

test('each frame draws differently', () => {
  assert.equal(new Set(ARTIFACT_FRAMES.map((frame) => poster({ frame }))).size, 3);
  assert.equal([...poster({ frame: 'double' }).matchAll(/data-rule/g)].length, 2);
  assert.equal([...poster({ frame: 'ring' }).matchAll(/data-ring/g)].length, 2);
  assert.doesNotMatch(poster(), /data-rule|data-ring/);
});

test('the same Artifact gives the same poster, and another seed another sky', () => {
  assert.equal(poster(), poster({}, structuredClone(artifact)));
  assert.notEqual(poster(), poster({ seed: 'ffff0000' }));
});

test('every figure, ink and count makes a valid image', () => {
  for (const figure of ARTIFACT_FIGURES) for (const { id: ink } of ARTIFACT_INKS) for (const count of [0, 1, 3, 24]) {
    for (const line of ['geometric', 'organic'] as const) {
      const svg = poster({ frame: 'ring' }, { ...artifact, nodes: nodesOf(count), links: [], look: { figure, ink, line } });
      assertWellFormed(svg);
      assert.deepEqual(words(svg, 'label'), [`THE ${figure.toUpperCase()} · ${count} ${count === 1 ? 'RECORD' : 'RECORDS'}`]);
    }
  }
});

test('the tally counts records by kind in plain words', () => {
  const tally = (count: number) => posterTally(artifactFigure({ ...artifact, nodes: nodesOf(count), links: [] }));
  assert.equal(tally(3), '1 Concept · 1 Position · 1 Inquiry');
  assert.equal(tally(24), '4 Concepts · 4 Positions · 4 Inquiries · 3 Praxis · 3 Sources · 3 Works · 3 Annotations');
  assert.equal(tally(0), 'No records yet');
});

test('the tally always fits and is never cut', () => {
  const tally = '14 Concepts · 14 Positions · 13 Inquiries · 13 Praxis · 13 Sources · 12 Works · 11 Annotations';
  const lines = words(poster({ tally }), 'tally');
  assert.equal(lines.join(' · '), tally);
});

test('the fonts are embedded, and a font that cannot be read is an error that can be tried again', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('missing', { status: 404 });
    await assert.rejects(loadPosterFonts());
    globalThis.fetch = async () => new Response('<!DOCTYPE html>', { status: 200 });
    await assert.rejects(loadPosterFonts());
    globalThis.fetch = async (path) => new Response(readFileSync(`public${path}`));
    const css = await loadPosterFonts();
    assert.equal(css.match(/@font-face/g)?.length, POSTER_FONTS.length);
    assert.equal(css.match(/url\(data:font\/woff2;base64,[A-Za-z0-9+/=]+\)/g)?.length, POSTER_FONTS.length);
    assert.doesNotMatch(css, /https?:|url\(\//);
    assertWellFormed(poster({ fontCss: css }));
  } finally { globalThis.fetch = original; }
});

test('a poster with any line still in a fallback font is refused', () => {
  const pixels = (...values: number[]) => new Uint32Array(values);
  const set = { bare: pixels(1, 2, 3), drawn: pixels(1, 9, 3) }, unset = { bare: pixels(4, 5), drawn: pixels(4, 5) };
  assert.equal(onlyFallbackFonts([set, set]), false);
  assert.equal(onlyFallbackFonts([set, unset]), true);
  assert.equal(onlyFallbackFonts([unset]), true);
});

test('the name is checked for its font only when that font can draw some of it', () => {
  for (const title of ['Care', '\u00c9', '\u0141', '7', '\u4eba\u751f a']) assert.equal(writtenRows(title).length, 3, title);
  for (const title of ['\u4eba\u751f', '\u{1f989}', '\u0421\u0432\u043e\u0431\u043e\u0434\u0430']) assert.equal(writtenRows(title).length, 2, title);
  for (const [from, to] of writtenRows('Care')) assert.ok(from >= 0 && from < to && to <= 1350);
});

test('the file is named after the Artifact and always ends in .png', () => {
  assert.equal(posterFileName('What I owe myself'), 'What I owe myself poster.png');
  assert.equal(posterFileName(' \n '), 'Artifact poster.png');
  assert.equal(posterFileName('..hidden'), 'hidden poster.png');
  assert.equal(posterFileName('\u4eba\u751f'), '\u4eba\u751f poster.png');
  const long = posterFileName('\u{1f989}'.repeat(100));
  // saveFile cuts a name at 120, which must never take the ending.
  assert.ok(long.length <= 120 && long.endsWith(' poster.png') && long.isWellFormed());
});
