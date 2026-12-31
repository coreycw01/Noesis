import { strict as assert } from 'node:assert';
import test from 'node:test';
import { FIRE, fireCoals, fireFlamePath, fireFlames, fireGlow, fireHeat, fireSparks } from '../../src/lib/fire';

const main = (heat: number, scale?: number) => fireFlames(heat, scale)[2];

test('confidence reads as a heat from 0 to 5', () => {
  assert.equal(fireHeat(0), 0);
  assert.equal(fireHeat(100), 5);
  assert.equal(fireHeat(40), 2);
  assert.equal(fireHeat(-20), 0, 'clamped');
  assert.equal(fireHeat(140), 5, 'clamped');
});

test('more heat is always a taller and wider fire', () => {
  for (let heat = 1; heat <= 5; heat += 1) {
    assert.ok(main(heat).height > main(heat - 1).height);
    assert.ok(main(heat).half > main(heat - 1).half);
  }
  assert.ok(main(5).height >= main(0).height * 2.5, 'a full fire is clearly bigger than a low one');
});

test('the layers sit inside each other, from deep to pale', () => {
  const [, , outer, middle, core] = fireFlames(4);
  assert.deepEqual([outer.colour, middle.colour, core.colour], [FIRE.deep, FIRE.hot, FIRE.core]);
  assert.ok(outer.height > middle.height && middle.height > core.height);
});

test('no two flames sway together', () => {
  const periods = fireFlames(3).map((flame) => flame.sway);
  assert.equal(new Set(periods).size, periods.length);
});

test('a flame stands on its base and is a closed shape without broken numbers', () => {
  const path = fireFlamePath(42, 70, main(3, .5));
  assert.match(path, /^M[\d.]+ 70\.00C.*Z$/);
  assert.doesNotMatch(path, /NaN|undefined/);
});

test('the bed of coals goes live above heat 2, and sparks start at 2', () => {
  assert.equal(fireCoals(1)[0].colour, FIRE.coalDull);
  assert.equal(fireCoals(4)[0].colour, FIRE.coalLive);
  assert.equal(fireSparks(1).length, 0);
  assert.equal(fireSparks(2).length, 3);
});

test('the glow grows with the heat and never passes 1', () => {
  assert.ok(fireGlow(5).rx > fireGlow(0).rx);
  assert.ok(fireGlow(5).opacity <= 1);
});

test('scale multiplies the drawing without changing its shape', () => {
  assert.equal(main(3, .5).height, main(3).height * .5);
  assert.equal(fireFlames(3, .5)[1].dx, fireFlames(3)[1].dx * .5);
});
