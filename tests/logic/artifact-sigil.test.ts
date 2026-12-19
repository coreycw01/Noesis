import assert from 'node:assert/strict';
import test from 'node:test';
import {
  artifactSigil, SIGIL_BASES, SIGIL_TONES, sigilBase, sigilSeed, sigilSuggestsOrganic,
} from '../../src/lib/artifact-sigil';
import { readArtifactLines, readArtifactPins, sortArtifactsByPin, toggleArtifactPin } from '../../src/lib/artifact-pins';
import type { ArtifactNode, ArtifactRecord } from '../../src/lib/artifacts';
import {
  ARTIFACT_INKS, ARTIFACT_NODE_LIMIT, ARTIFACT_RING_LIMIT, artifactRecordKey, balanceCrescentNodes, prepareArtifactSave,
} from '../../src/lib/artifacts';

const node = (type: ArtifactRecord['type'], id: string): ArtifactNode => ({
  record: { type, id }, position: { x: 50, y: 50 },
});
const link = (id: string, from: ArtifactNode, to: ArtifactNode) => ({
  id, from: artifactRecordKey(from.record), to: artifactRecordKey(to.record),
});

test('one star per record, each in its own kind mark and tone', () => {
  const nodes = [node('position', 'a'), node('concept', 'b'), node('practice', 'c')];
  const sigil = artifactSigil({ title: 'The Enacted Self', nodes });
  assert.equal(sigil.stars.length, 3);
  assert.deepEqual(sigil.stars.map(({ kind }) => kind), ['position', 'concept', 'practice']);
  assert.deepEqual(sigil.stars.map(({ key }) => key), nodes.map(({ record }) => artifactRecordKey(record)));
  // A Concept is a filled square, a Position an open triangle.
  assert.equal(sigil.stars[1].fill, SIGIL_TONES.concept);
  assert.equal(sigil.stars[1].stroke, 'none');
  assert.equal(sigil.stars[0].fill, 'none');
  assert.equal(sigil.stars[0].stroke, SIGIL_TONES.position);
  // No two stars share a place, so every record can be pressed.
  assert.equal(new Set(sigil.stars.map(({ x, y }) => `${x},${y}`)).size, 3);
});

test('the kind used most sets the ink, the core glyph and the ring count', () => {
  const sigil = artifactSigil({
    title: 'Attention',
    nodes: [node('practice', 'a'), node('practice', 'b'), node('concept', 'c')],
  });
  assert.equal(sigil.dominant, 'practice');
  assert.equal(sigil.tone, SIGIL_TONES.practice);
  assert.equal(sigil.secondTone, SIGIL_TONES.concept);
  assert.ok(sigil.core.length > 0);
  assert.equal(sigil.rings.filter(({ dash }) => !dash).length, 2);
  assert.equal(sigil.tally, '2 Praxis · 1 Concept');
});

test('an Inquiry inside breaks the inner ring, and nothing else does', () => {
  const without = artifactSigil({ title: 'How I Decide', nodes: [node('position', 'a'), node('concept', 'b')] });
  assert.equal(without.rings.some(({ dash }) => dash), false);
  const within = artifactSigil({ title: 'How I Decide', nodes: [node('position', 'a'), node('inquiry', 'b')] });
  assert.equal(within.rings.filter(({ dash }) => dash).length, 1);
});

test('sharing closes an outer ring and is off unless it is passed', () => {
  const nodes = [node('position', 'a'), node('concept', 'b')];
  const shared = artifactSigil({ title: 'Against Certainty', nodes }, { shared: true });
  const held = artifactSigil({ title: 'Against Certainty', nodes });
  assert.equal(shared.rings.length, held.rings.length + 1);
  assert.equal(shared.rings[0].r, 108);
});

test('argued records suggest a thin line, lived records a thick one, and the choice overrides it', () => {
  assert.equal(sigilSuggestsOrganic(['position', 'concept', 'inquiry']), false);
  assert.equal(sigilSuggestsOrganic(['practice', 'source', 'practice']), true);
  const nodes = [node('practice', 'a'), node('source', 'b'), node('practice', 'c')];
  const suggested = artifactSigil({ title: 'What the Body Knows', nodes });
  assert.equal(suggested.organic, true);
  assert.ok(suggested.strokeWidth > 4);
  assert.ok(suggested.figure.includes('Q'));
  const chosen = artifactSigil({ title: 'What the Body Knows', nodes }, { organic: false });
  assert.equal(chosen.organic, false);
  assert.equal(chosen.strokeWidth, 1);
  assert.equal(chosen.figure.includes('Q'), false);
  assert.equal(chosen.suggestsOrganic, true);
});

test('one kind alone crosses its own line; several kinds answer to the centre', () => {
  const alone = artifactSigil({
    title: 'The Long Argument',
    nodes: ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => node('inquiry', id)),
  }, { organic: false });
  assert.equal(alone.spokes, '');
  const mixed = artifactSigil({
    title: 'The Long Argument',
    nodes: [node('inquiry', 'a'), node('concept', 'b'), node('position', 'c')],
  });
  assert.ok(mixed.spokes.length > 0);
});

test('the name alone decides the turn and the base shape, and nothing else does', () => {
  assert.equal(sigilSeed('Attention'), sigilSeed('Attention'));
  assert.notEqual(sigilSeed('Attention'), sigilSeed('Nothing Owed'));
  assert.ok(SIGIL_BASES.includes(sigilBase('The Architecture of Agency')));
  const nodes = [node('concept', 'a'), node('concept', 'b'), node('concept', 'c')];
  const one = artifactSigil({ title: 'Attention', nodes });
  const two = artifactSigil({ title: 'Nothing Owed', nodes });
  assert.notDeepEqual(one.stars.map(({ x, y }) => [x, y]), two.stars.map(({ x, y }) => [x, y]));
  // The same Artifact is struck the same way every time.
  assert.deepEqual(artifactSigil({ title: 'Attention', nodes }), one);
});

test('a connection the person wrote bends through the middle; a broken one is left out', () => {
  const a = node('position', 'a');
  const b = node('concept', 'b');
  const sigil = artifactSigil({
    title: 'The Architecture of Agency',
    nodes: [a, b],
    links: [link('l1', a, b), { id: 'l2', from: 'missing', to: artifactRecordKey(b.record) }, link('l3', a, a)],
  });
  assert.deepEqual(sigil.chords.map(({ id }) => id), ['l1']);
  assert.ok(sigil.chords[0].d.includes('Q110 110'));
});

test('an empty Artifact draws nothing but says what would happen', () => {
  const sigil = artifactSigil({ title: '' });
  assert.deepEqual(sigil.stars, []);
  assert.equal(sigil.figure, '');
  assert.equal(sigil.core, '');
  assert.equal(sigil.dominant, null);
  assert.match(sigil.reading, /Nothing in it yet/);
  // One record sits at the centre rather than on the base shape.
  const alone = artifactSigil({ title: 'Nothing Owed', nodes: [node('position', 'a')] });
  assert.deepEqual([alone.stars[0].x, alone.stars[0].y], [110, 110]);
  assert.equal(alone.figure, '');
});

test('pins are kept per device, survive bad stored values, and sort pinned first', () => {
  assert.deepEqual(readArtifactPins(null), []);
  assert.deepEqual(readArtifactPins('not json'), []);
  assert.deepEqual(readArtifactPins('{"a":1}'), []);
  assert.deepEqual(readArtifactPins('["a","a","b",3,""]'), ['a', 'b']);
  assert.deepEqual(toggleArtifactPin(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleArtifactPin(['a', 'b'], 'a'), ['b']);
  const artifacts = [
    { id: 'old', dateUpdated: '2026-01-01' },
    { id: 'new', dateUpdated: '2026-12-01' },
    { id: 'pinned', dateUpdated: '2025-01-01' },
  ];
  assert.deepEqual(sortArtifactsByPin(artifacts, ['pinned']).map(({ id }) => id), ['pinned', 'new', 'old']);
  assert.deepEqual(sortArtifactsByPin(artifacts, []).map(({ id }) => id), ['new', 'old', 'pinned']);
  assert.deepEqual(readArtifactLines('{"a":true,"b":"yes"}'), { a: true });
  assert.deepEqual(readArtifactLines('[]'), {});
});

test('balanced crescents keep one point per record with even spacing through the record limit', () => {
  const kinds: ArtifactRecord['type'][] = ['concept', 'practice', 'inquiry'];
  for (let count = 1; count <= ARTIFACT_NODE_LIMIT; count += 1) {
    const nodes = Array.from({ length: count }, (_, index) => node(kinds[index % kinds.length], String(index)));
    const artifact = { id: 'crescent-a', title: 'Attention', crescentMode: 'balanced' as const, nodes };
    const sigil = artifactSigil(artifact);
    assert.equal(sigil.stars.length, count);
    assert.match(sigil.figure, /^M.+ A.+ Q.+ Z$/);
    assert.equal(new Set(sigil.stars.map(({ x, y }) => [x, y].join(','))).size, count);
    const gaps = sigil.stars.slice(1).map(({ x, y }, index) =>
      Math.hypot(x - sigil.stars[index].x, y - sigil.stars[index].y));
    if (gaps.length) assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.5);
    assert.deepEqual(artifactSigil({ ...artifact, title: 'Renamed' }).stars, sigil.stars);
    assert.notEqual(artifactSigil({ ...artifact, id: 'crescent-b' }).figure, sigil.figure);
  }
});

test('saving a crescent balances automatic placement and preserves freeform placement', () => {
  const nodes = [node('concept', 'a'), { ...node('position', 'b'), position: { x: 30, y: 47 } }];
  const artifact = { id: 'crescent-a', title: 'Attention', nodes, links: [], dateCreated: '', dateUpdated: '' };
  const balanced = prepareArtifactSave({ ...artifact, crescentMode: 'balanced' }, 'now');
  assert.deepEqual(balanced.nodes, balanceCrescentNodes(artifact.id, nodes));
  const freeform = prepareArtifactSave({ ...artifact, crescentMode: 'freeform' }, 'now');
  assert.deepEqual(freeform.nodes, nodes);
  assert.equal(artifactSigil(freeform).stars[1].x, 66);
  assert.equal(artifactSigil(artifact).crescent, false);
});

test("the person's look overrides the rules one setting at a time", () => {
  const nodes = [node('concept', 'a'), node('concept', 'b'), node('position', 'c')];
  const artifact = { id: 'look-a', title: 'What I hold', nodes, links: [], dateCreated: '', dateUpdated: '' };
  const byRules = artifactSigil(artifact);
  assert.equal(byRules.tone, SIGIL_TONES.concept);
  assert.equal(byRules.base, sigilBase(artifact.title));

  // An ink of their own replaces the kind's tone, and nothing else moves.
  const inked = artifactSigil({ ...artifact, look: { ink: 'wine' } });
  assert.equal(inked.tone, ARTIFACT_INKS.find(({ id }) => id === 'wine')?.hex);
  assert.equal(inked.base, byRules.base);
  assert.deepEqual(inked.stars.map(({ x, y }) => [x, y]), byRules.stars.map(({ x, y }) => [x, y]));

  // The base shape, the centre mark and the line are each theirs to choose.
  assert.equal(artifactSigil({ ...artifact, look: { base: 'shield' } }).base, 'shield');
  assert.equal(artifactSigil({ ...artifact, look: { core: 'position' } }).core, artifactSigil({
    ...artifact, nodes: [node('position', 'c')],
  }).core);
  assert.equal(artifactSigil({ ...artifact, look: { line: 'organic' } }).organic, true);
  assert.equal(artifactSigil({ ...artifact, look: { line: 'geometric' } }).organic, false);
});

test('rings the person adds are counted and still fit inside the plate', () => {
  const nodes = [node('concept', 'a'), node('position', 'b')];
  const artifact = { id: 'look-b', title: 'Rings', nodes, links: [], dateCreated: '', dateUpdated: '' };
  const plain = artifactSigil(artifact);
  assert.equal(plain.rings.length, 2);
  for (const count of [1, 3, 6]) {
    const sigil = artifactSigil({ ...artifact, look: { rings: count } });
    assert.equal(sigil.rings.length, 2 + count);
    assert.ok(Math.max(...sigil.rings.map(({ r }) => r)) <= plain.box / 2);
    assert.ok(Math.min(...sigil.rings.map(({ r }) => r)) > 0);
  }
  // Out of range values cannot push a ring off the plate.
  assert.equal(artifactSigil({ ...artifact, look: { rings: 99 } }).rings.length, 2 + ARTIFACT_RING_LIMIT);
  assert.equal(artifactSigil({ ...artifact, look: { rings: -4 } }).rings.length, 2);
});

test('a look with nothing chosen is not stored on the record', () => {
  const nodes = [node('concept', 'a')];
  const base = { id: 'look-c', title: 'Empty look', nodes, links: [], dateCreated: '', dateUpdated: '' };
  assert.equal(prepareArtifactSave({ ...base, look: {} }, 'now').look, undefined);
  assert.deepEqual(prepareArtifactSave({ ...base, look: { ink: 'moss' } }, 'now').look, { ink: 'moss' });
});
