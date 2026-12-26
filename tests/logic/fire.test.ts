import { strict as assert } from 'node:assert';
import test from 'node:test';
import { fireCoals, fireGlow, fireHeat, fireSparks, fireTongues } from '../../src/lib/fire';

test('confidence reads as a heat from 0 to 5', () => {
  assert.equal(fireHeat(0), 0);
  assert.equal(fireHeat(100), 5);
  assert.equal(fireHeat(40), 2);
  assert.equal(fireHeat(-20), 0, 'clamped');
  assert.equal(fireHeat(140), 5, 'clamped');
});

test('the fire is taller with each heat, as the crucible draws it', () => {
  const low = fireTongues(0)[0].height;
  const high = fireTongues(5)[0].height;
  assert.equal(low, 26);
  assert.equal(high, 76);
});

test('alternating tongues are shorter, so five flames do not read as a comb', () => {
  const t = fireTongues(5);
  assert.equal(t.length, 5);
  assert.ok(t[1].height < t[0].height);
  assert.equal(t[1].height, t[0].height * .8);
});

test('no two tongues sway together', () => {
  const periods = fireTongues(3).map((t) => t.sway);
  assert.equal(new Set(periods).size, periods.length);
});

test('the bed of coals goes live above heat 2', () => {
  assert.equal(fireCoals(1)[0].colour, '#B54A1E');
  assert.equal(fireCoals(4)[0].colour, '#F4A445');
});

test('sparks only start at heat 2', () => {
  assert.equal(fireSparks(1).length, 0);
  assert.equal(fireSparks(2).length, 3);
});

test('the glow grows with the heat and never passes 1', () => {
  assert.ok(fireGlow(5).rx > fireGlow(0).rx);
  assert.ok(fireGlow(5).opacity <= 1);
  assert.equal(fireGlow(0).opacity, .35);
});

test('scale multiplies the drawing without changing its shape', () => {
  const full = fireTongues(3);
  const half = fireTongues(3, .5);
  assert.equal(half[0].height, full[0].height * .5);
  assert.equal(half[4].dx, full[4].dx * .5);
});
