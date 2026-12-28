import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARTIFACT_FIGURES, artifactFigure, FIGURE_PART_NAMES, figureSeed, growFigure, suggestedFigure,
  type ArtifactFigureShape, type FigurePart,
} from '../../src/lib/artifact-figure';
import {
  ARTIFACT_NODE_LIMIT, artifactInkHex, artifactRecordKey, type Artifact, type ArtifactNode, type ArtifactRecordType,
} from '../../src/lib/artifacts';

const KINDS: ArtifactRecordType[] = ['concept', 'position', 'inquiry', 'practice', 'source', 'work', 'annotation'];
const IDS = Array.from({ length: 12 }, (_, index) => `1f0c9a52-7d1e-4b6e-9f3a-${String(index * 7919).padStart(12, '0')}`);

const parts = (kinds: readonly ArtifactRecordType[], degree: (index: number) => number = () => 0): FigurePart[] =>
  kinds.map((kind, index) => ({ key: `record-${index}`, kind, degree: degree(index) }));
const mixed = (count: number) => Array.from({ length: count }, (_, index) => KINDS[index % KINDS.length]);
const only = (kind: ArtifactRecordType, count = ARTIFACT_NODE_LIMIT) => Array.from({ length: count }, () => kind);

/* The counts every figure is judged at: 0 to 24 mixed, and 24 of each kind. */
const CASES = [
  ...Array.from({ length: ARTIFACT_NODE_LIMIT + 1 }, (_, count) => mixed(count)),
  ...KINDS.map((kind) => only(kind)),
];
const DEGREES: ((index: number) => number)[] = [() => 0, (index) => index % 5, () => 4];

const SHAPES = ARTIFACT_FIGURES.flatMap((figure) => IDS.flatMap((id) => CASES.flatMap((kinds) => DEGREES.map((degree, linked) => ({
  shape: growFigure({ figure, parts: parts(kinds, degree), seed: figureSeed(id), ink: '#c4a66e', bold: false }),
  kinds, label: `${figure}, ${kinds.length} records (${kinds[0]} first), links ${linked}, ${id}`,
})))));

function everyShape(check: (shape: ArtifactFigureShape, kinds: readonly ArtifactRecordType[], label: string) => void) {
  for (const { shape, kinds, label } of SHAPES) check(shape, kinds, label);
}

const nearest = ({ stars }: ArtifactFigureShape) => {
  let least = Infinity;
  stars.forEach((a, index) => stars.slice(index + 1).forEach((b) => {
    least = Math.min(least, Math.hypot(a.x - b.x, a.y - b.y));
  }));
  return least;
};

const node = (type: ArtifactRecordType, id: string): ArtifactNode => ({ record: { type, id }, position: { x: 50, y: 50 } });
const nodes = mixed(9).map((kind, index) => node(kind, `r${index}`));
const link = (a: number, b: number) => ({
  id: `${a}-${b}`, from: artifactRecordKey(nodes[a].record), to: artifactRecordKey(nodes[b].record), explanation: 'Because.',
});
const artifact = (change: Partial<Artifact> = {}): Artifact => ({
  id: IDS[0], title: 'What I owe myself', nodes, links: [], dateCreated: '', dateUpdated: '', ...change,
});

test('every record has one star at any count', () => {
  everyShape((shape, kinds, label) => {
    assert.equal(shape.stars.length, kinds.length, label);
    assert.equal(new Set(shape.stars.map(({ key }) => key)).size, kinds.length, label);
    assert.deepEqual(shape.lit.map(({ key }) => key).sort(), shape.stars.map(({ key }) => key).sort(), label);
    assert.deepEqual(shape.stars.map(({ rank }) => rank), kinds.map((_, index) => index), label);
  });
});

test('every star is inside the box', () => {
  everyShape(({ stars }, _kinds, label) => {
    for (const { x, y } of stars) assert.ok(Math.abs(x) <= 190 && Math.abs(y) <= 190, `${label}: ${x},${y}`);
  });
});

test('every line of the drawing is inside the box', () => {
  everyShape(({ faint, lit, bones }, _kinds, label) => {
    for (const { d } of [...faint, ...lit]) {
      assert.match(d, /^[MLCQZ\d .-]+$/, `${label}: ${d}`);
      for (const value of d.match(/-?[\d.]+/g) ?? []) assert.ok(Math.abs(Number(value)) <= 196, `${label}: ${d}`);
    }
    for (const value of bones.flat()) assert.ok(Math.abs(value) <= 190, label);
  });
});

test('stars do not sit on each other', () => {
  everyShape((shape, _kinds, label) => {
    const least = nearest(shape);
    assert.ok(least >= 9, `${label}: ${least.toFixed(2)}`);
  });
});

test('lopsided mixes keep their stars apart too', () => {
  let state = 7;
  const next = (below: number) => { state = (state * 48271) % 2147483647; return state % below; };
  for (const figure of ARTIFACT_FIGURES) for (let round = 0; round < 1500; round += 1) {
    const few = Array.from({ length: 1 + next(4) }, () => KINDS[next(KINDS.length)]);
    const kinds = Array.from({ length: 1 + next(ARTIFACT_NODE_LIMIT) }, () => few[next(few.length)]);
    const shape = growFigure({
      figure, parts: parts(kinds, () => next(6)), seed: figureSeed(String(round)), ink: '#c4a66e', bold: false,
    });
    assert.ok(nearest(shape) >= 9, `${figure} ${round} ${kinds.join(',')}: ${nearest(shape).toFixed(2)}`);
    for (const { x, y } of shape.stars) assert.ok(Math.abs(x) <= 190 && Math.abs(y) <= 190, `${figure} ${round}: ${x},${y}`);
  }
});

/* Found by a sweep of 100,000 random mixes a figure: too rare for the rounds above to
   meet. Each is a figure, a seed, the kinds by their place in KINDS, and links. */
const TIGHT = [
  ['ship', '11-16402', '2200022000020200020220'], // flags against sails, once 7.38 apart
  ['ship', '11-2821', '2202020233202000220200'],
  ['ship', '11-19625', '26262060220606260266022'],
  ['ship', '11-9458', '122122552211152522522121'], // flags against flags, once 8.07
  ['ship', '11-4436', '22222222222222222'],
  ['ship', '11-16205', '22244224242222422'],
  ['ship', '987-19289', '333333333333333333333333', '441545445311034351052321'], // oar against oar, once 8.98
  ['ship', '24680-12663', '45420002450225200'], // once 8.99
  ['key', '5551-20544', '13311131311133131113111'],
  ['key', '11-7927', '131333111133111133111311', '011402534132112150235444'],
] as const;

test('the tightest mixes found keep their stars apart', () => {
  for (const [figure, seed, kinds, links = ''] of TIGHT) {
    const shape = growFigure({
      figure, parts: parts([...kinds].map((place) => KINDS[Number(place)]), (index) => Number(links[index] ?? 0)),
      seed: figureSeed(seed), ink: '#c4a66e', bold: false,
    });
    assert.ok(nearest(shape) >= 9, `${figure} ${kinds}: ${nearest(shape).toFixed(2)}`);
  }
});

test('any number of one kind keeps its stars apart', () => {
  for (const figure of ARTIFACT_FIGURES) for (const id of IDS.slice(0, 6)) for (const kind of KINDS) for (const degree of [0, 4]) {
    for (let count = 2; count <= ARTIFACT_NODE_LIMIT; count += 1) {
      const shape = growFigure({ figure, parts: parts(only(kind, count), () => degree), seed: figureSeed(id), ink: '#c4a66e', bold: false });
      assert.ok(nearest(shape) >= 9, `${figure} ${count} ${kind}, ${degree} links, ${id}: ${nearest(shape).toFixed(2)}`);
    }
  }
});

/* The outline of a part, without its bands: the points of its first closed path. */
const outline = (d: string) => d.slice(0, d.indexOf('Z')).split(/[ML]/).filter(Boolean).map((pair) => pair.trim().split(' ').map(Number));
const between = (a: number[][], b: number[][]) => {
  const edges = (points: number[][]) => points.map((point, index) => [point, points[(index + 1) % points.length]]);
  const turn = ([ax, ay]: number[], [bx, by]: number[], [cx, cy]: number[]) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  const off = ([x, y]: number[], [[ax, ay], [bx, by]]: number[][]) => {
    const size = (bx - ax) ** 2 + (by - ay) ** 2;
    const t = size ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / size)) : 0;
    return Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y);
  };
  let least = Infinity;
  for (const one of edges(a)) for (const two of edges(b)) {
    if (turn(one[0], one[1], two[0]) * turn(one[0], one[1], two[1]) < 0 && turn(two[0], two[1], one[0]) * turn(two[0], two[1], one[1]) < 0) return 0;
    least = Math.min(least, off(one[0], two), off(one[1], two), off(two[0], one), off(two[1], one));
  }
  return least;
};

test('oars never touch each other', () => {
  for (const id of IDS) for (const degree of DEGREES) for (const count of [2, 5, 9, 15, 20, 24]) {
    const oars = growFigure({ figure: 'ship', parts: parts(only('practice', count), degree), seed: figureSeed(id), ink: '#c4a66e', bold: false })
      .lit.map(({ d }) => outline(d));
    oars.slice(1).forEach((oar, index) => {
      const gap = between(oars[index], oar);
      assert.ok(gap >= 0.4, `${id}, ${count} oars: ${index} and ${index + 1} are ${gap.toFixed(2)} apart`);
    });
  }
});

test('oars stay clear of the waves', () => {
  const mixes = [mixed(15), mixed(24), [...only('practice', 12), ...only('source', 12)], [...only('practice', 4), ...only('source', 20)], [...only('practice', 20), ...only('source', 4)]];
  for (const id of IDS) for (const kinds of mixes) for (const degree of DEGREES) {
    const { lit } = growFigure({ figure: 'ship', parts: parts(kinds, degree), seed: figureSeed(id), ink: '#c4a66e', bold: false });
    const drawn = new Map(lit.map(({ key, d }) => [key, d]));
    const of = (kind: ArtifactRecordType) => kinds.flatMap((each, index) => each === kind ? [drawn.get(`record-${index}`)!] : []);
    // A wave's own outline is curved, so its line is followed through the points it is drawn with.
    const waves = of('source').map((d) => (d.slice(0, d.indexOf('Z')).match(/-?[\d.]+ -?[\d.]+/g) ?? []).map((pair) => pair.split(' ').map(Number)));
    for (const oar of of('practice').map(outline)) for (const wave of waves) {
      assert.ok(between(oar, wave) > 0, `${id}, ${kinds.length} records (${kinds[0]} first)`);
    }
  }
});

test('the same Artifact draws the same way', () => {
  for (const figure of ARTIFACT_FIGURES) {
    const drawn = artifact({ look: { figure }, links: [link(0, 1)] });
    assert.deepEqual(artifactFigure(drawn), artifactFigure(structuredClone(drawn)));
  }
});

test('renaming changes nothing', () => {
  for (const figure of ARTIFACT_FIGURES) {
    assert.deepEqual(artifactFigure(artifact({ look: { figure } })), artifactFigure(artifact({ look: { figure }, title: 'Another name' })));
  }
});

test('a new ID changes posture', () => {
  for (const figure of ARTIFACT_FIGURES) {
    const drawings = IDS.map((id) => JSON.stringify(artifactFigure(artifact({ id, look: { figure } })).bones));
    assert.equal(new Set(drawings).size, IDS.length, figure);
  }
});

test('keys are only labels', () => {
  for (const figure of ARTIFACT_FIGURES) for (const kinds of CASES) {
    const named = parts(kinds, (index) => index % 3);
    const hidden = named.map((part, index) => ({ ...part, key: `private-${index + 1}` }));
    const grow = (from: FigurePart[]) => {
      const shape = growFigure({ figure, parts: from, seed: 'a1b2c3d4', ink: '#c4a66e', bold: false });
      const place = new Map(from.map(({ key }, index) => [key, index]));
      return {
        ...shape,
        lit: shape.lit.map((part) => ({ ...part, key: place.get(part.key) })),
        stars: shape.stars.map((star) => ({ ...star, key: place.get(star.key) })),
      };
    };
    assert.deepEqual(grow(named), grow(hidden));
  }
});

test('a connection changes the figure', () => {
  for (const figure of ARTIFACT_FIGURES) for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 7]]) {
    const before = new Map(artifactFigure(artifact({ look: { figure } })).lit.map(({ key, d }) => [key, d]));
    const joined = link(a, b);
    const after = artifactFigure(artifact({ look: { figure }, links: [joined] })).lit;
    const changed = after.filter(({ key, d }) => before.get(key) !== d).map(({ key }) => key);
    assert.deepEqual(changed.sort(), [joined.from, joined.to].sort(), figure);
  }
});

test('a part gains one band per connection, up to four', () => {
  const strokes = (figure: typeof ARTIFACT_FIGURES[number], kind: ArtifactRecordType, degree: number) =>
    growFigure({ figure, parts: [{ key: 'a', kind, degree }], seed: 'a1b2c3d4', ink: '#c4a66e', bold: false }).lit[0].d;
  for (const figure of ARTIFACT_FIGURES) for (const kind of KINDS) {
    const lines = [0, 1, 2, 3, 4, 5].map((degree) => strokes(figure, kind, degree));
    const counts = lines.map((d) => (d.match(/M/g) ?? []).length);
    const step = counts[1] - counts[0];
    assert.ok(step > 0, `${figure} ${kind}`);
    assert.deepEqual(counts.map((count) => count - counts[0]), [0, step, step * 2, step * 3, step * 4, step * 4], `${figure} ${kind}`);
    assert.equal(lines[5], lines[4]);
  }
});

test('the main star is the most connected, or the chosen one', () => {
  const keys = nodes.map(({ record }) => artifactRecordKey(record));
  const main = (change: Partial<Artifact>) => {
    const { stars } = artifactFigure(artifact(change));
    assert.deepEqual(stars.filter((star) => star.main).map(({ rank }) => rank), [0]);
    return stars.find(({ rank }) => rank === 0)!.key;
  };
  assert.equal(main({}), keys[0]);
  assert.equal(main({ links: [link(4, 2), link(4, 5)] }), keys[4]);
  assert.equal(main({ links: [link(5, 3)] }), keys[3], 'a tie goes to the record added first');
  assert.equal(main({ links: [link(4, 2), link(4, 5)], look: { mainStar: keys[7] } }), keys[7]);
  assert.equal(main({ links: [link(4, 2), link(4, 5)], look: { mainStar: 'gone' } }), keys[4]);
  const ranked = artifactFigure(artifact({ links: [link(4, 2), link(4, 5)] })).stars.map(({ key }) => key);
  assert.deepEqual(ranked, [4, 2, 5, 0, 1, 3, 6, 7, 8].map((index) => keys[index]));
});

test('a connection to a record that is not here counts for nothing', () => {
  const stray = { id: 'stray', from: artifactRecordKey(nodes[3].record), to: 'missing', explanation: 'Because.' };
  assert.deepEqual(artifactFigure(artifact({ links: [stray] })), artifactFigure(artifact()));
});

test('an empty Artifact is a faint figure', () => {
  for (const figure of ARTIFACT_FIGURES) {
    const shape = artifactFigure(artifact({ nodes: [], look: { figure } }));
    assert.deepEqual([shape.lit, shape.stars], [[], []]);
    assert.ok(shape.faint.length > 0 && shape.bones.length > 0);
  }
});

test('the look and the records choose the figure, ink and line', () => {
  const plain = artifactFigure(artifact({ nodes: only('practice', 3).map((kind, index) => node(kind, `p${index}`)) }));
  assert.equal(plain.figure, 'ship');
  assert.equal(plain.bold, false);
  assert.match(plain.ink, /^#[\da-f]{6}$/);
  const chosen = artifactFigure(artifact({ look: { figure: 'key', ink: 'ice', line: 'organic' } }));
  assert.deepEqual([chosen.figure, chosen.ink, chosen.bold], ['key', artifactInkHex('ice'), true]);
  assert.equal(artifactFigure(artifact({ look: { line: 'geometric' } })).bold, false);
});

test('a stored figure this version does not know falls back to the suggested one', () => {
  const stored = artifact({ look: { figure: 'tree' as never } });
  assert.deepEqual(artifactFigure(stored), artifactFigure(artifact()));
});

test('a figure is suggested by the most common kind', () => {
  const suggested = { concept: 'owl', inquiry: 'owl', annotation: 'owl', position: 'key', work: 'key', practice: 'ship', source: 'ship' };
  for (const kind of KINDS) assert.equal(suggestedFigure([kind]), suggested[kind]);
  assert.equal(suggestedFigure([]), 'owl');
  assert.equal(suggestedFigure(['concept', 'source', 'source']), 'ship');
  assert.equal(suggestedFigure(['work', 'concept', 'concept', 'work']), 'key', 'a tie goes to the kind added first');
  assert.equal(suggestedFigure(['concept', 'work', 'concept', 'work']), 'owl');
});

test('the seed is a one-way 8-hex hash', () => {
  // SHA-256 of "noesis-figure:abc" and of a longer, non-ASCII ID, cut to 8 hex digits.
  assert.equal(figureSeed('abc'), '23be0551');
  assert.equal(figureSeed('é'.repeat(80)), '7ea90b38');
  assert.equal(new Set(Array.from({ length: 2000 }, (_, index) => figureSeed(`id-${index}`))).size, 2000);
});

test('every part has a plain name', () => {
  for (const figure of ARTIFACT_FIGURES) for (const kind of KINDS) assert.match(FIGURE_PART_NAMES[figure][kind], /^[a-z][a-z ]+$/);
  assert.equal(FIGURE_PART_NAMES.owl.concept, 'wing feather');
});
