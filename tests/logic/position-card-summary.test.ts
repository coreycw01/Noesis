import assert from 'node:assert/strict';
import test from 'node:test';
import { positionCardCue, positionCardStatement } from '../../src/lib/position-card-summary';

test('only repeats a position statement when it adds information', () => {
  assert.equal(positionCardStatement('Attention is a choice', ' attention  is a choice. '), '');
  assert.equal(positionCardStatement('Attention', 'Attention is a choice.'), 'Attention is a choice.');
});

test('flags confidence gaps in either direction without treating close scores as a warning', () => {
  assert.equal(positionCardCue(63, 78, 7, 2), 'Review confidence: 15 points below evidence balance');
  assert.equal(positionCardCue(80, 60, 3, 2), 'Review confidence: 20 points above evidence balance');
  assert.equal(positionCardCue(70, 60, 3, 2), '');
});

test('prioritizes gathering evidence when the record is empty or one-sided', () => {
  assert.equal(positionCardCue(80, null, 0, 0), 'Add evidence');
  assert.equal(positionCardCue(5, 0, 0, 2), 'Look for supporting evidence');
  assert.equal(positionCardCue(60, 100, 1, 0), 'Consider a counterargument');
});
