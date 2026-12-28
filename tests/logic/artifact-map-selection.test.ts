import assert from 'node:assert/strict';
import test from 'node:test';
import { mapSelection, nothingPicked, type MapGround } from '../../src/lib/artifact-map-selection';

const ground: MapGround = [
  { id: 'owl', constellation: 'Ethics', keys: ['a', 'b'] },
  { id: 'key', constellation: 'Selfhood', keys: ['c'] },
];
const pick = (id?: string, key?: string, sky?: string) => mapSelection(nothingPicked, { type: 'pick', id, key, sky });

test('when the picked Artifact leaves the map, nothing stays picked and the camera goes to the overview', () => {
  for (const state of [pick('owl'), pick('owl', 'a'), { ...pick('owl'), aim: null }]) {
    const next = mapSelection(state, { type: 'drawn', ground: ground.slice(1) });
    assert.deepEqual({ id: next.id, key: next.key, sky: next.sky, aim: next.aim, waiting: next.waiting },
      { id: '', key: '', sky: '', aim: { at: 'home' }, waiting: false });
    assert.equal(next.lost, state.lost + 1);
  }
});

test('a picked record that leaves its Artifact falls back to the Artifact', () => {
  const next = mapSelection(pick('owl', 'gone'), { type: 'drawn', ground });
  assert.deepEqual([next.id, next.key, next.aim], ['owl', '', { at: 'artifact', id: 'owl' }]);
});

test('a refresh that still holds the selection changes nothing', () => {
  for (const state of [nothingPicked, pick('owl'), pick('owl', 'b'), pick(undefined, undefined, 'Ethics')]) {
    assert.equal(mapSelection(state, { type: 'drawn', ground }), state);
  }
});

test('a renamed sky stays picked and in frame', () => {
  const next = mapSelection(pick(undefined, undefined, 'Ethics'), { type: 'renamed', from: 'Ethics', to: 'How to live' });
  assert.deepEqual([next.sky, next.aim], ['How to live', { at: 'sky', name: 'How to live' }]);
  const loose = mapSelection({ ...next, aim: null }, { type: 'renamed', from: 'How to live', to: 'Ethics' });
  assert.deepEqual([loose.sky, loose.aim], ['Ethics', null]);
});

test('taking hold of the map gives up the aim and the focus that was waiting for it', () => {
  const picked = pick('owl');
  assert.equal(picked.waiting, true);
  const held = mapSelection(picked, { type: 'held' });
  assert.deepEqual([held.id, held.aim, held.waiting], ['owl', null, false]);
  assert.equal(mapSelection(held, { type: 'held' }), held);
  assert.equal(mapSelection(held, { type: 'passed', id: 'key' }).waiting, false);
});
