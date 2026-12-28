import assert from 'node:assert/strict';
import test from 'node:test';
import { connectionForm, describeFigure, oneFigurePart, savedNote, suggestionReason } from '../../src/lib/artifact-editing';
import { ARTIFACT_FIGURES, FIGURE_PART_NAMES, suggestedFigure } from '../../src/lib/artifact-figure';
import { ARTIFACT_LINK_LIMIT, type ArtifactRecordType } from '../../src/lib/artifacts';

test('the suggested figure is explained in words that are true of the records', () => {
  const says = (...kinds: ArtifactRecordType[]) => suggestionReason(kinds);
  assert.equal(says(), 'Owl to begin with. Your records may suggest another.');
  assert.equal(says('position'), 'Key, because your first record is a Position.');
  assert.equal(says('inquiry'), 'Owl, because your first record is an Inquiry.');
  assert.equal(says('concept', 'concept', 'source'), 'Owl, because most of your records are Concepts.');
  assert.equal(says('practice', 'practice', 'source', 'concept', 'work'), 'Ship, because Praxis is the kind you used most.');
  assert.equal(says('concept', 'concept', 'position', 'source', 'work'), 'Owl, because Concepts are the kind you used most.');
  assert.equal(says('position', 'concept'), 'Key, because Positions came first among the kinds you used most.');
  assert.equal(says('position', 'position'), 'Key, because all your records are Positions.');
  for (const kinds of [['work', 'source', 'source'], ['annotation', 'practice']] as ArtifactRecordType[][]) {
    assert.ok(suggestionReason(kinds).toLowerCase().startsWith(suggestedFigure(kinds)), 'it names the figure that is drawn');
  }
});

test('each part is named with the right article', () => {
  assert.equal(oneFigurePart('owl', 'concept'), 'a wing feather');
  assert.equal(oneFigurePart('owl', 'inquiry'), 'an eye');
  assert.equal(oneFigurePart('ship', 'practice'), 'an oar');
  for (const figure of ARTIFACT_FIGURES) {
    for (const [kind, name] of Object.entries(FIGURE_PART_NAMES[figure])) {
      assert.match(oneFigurePart(figure, kind as ArtifactRecordType), new RegExp(`^an? ${name}$`));
    }
  }
});

test('the live figure is described in one short sentence or two', () => {
  assert.equal(describeFigure('owl', [], 0), 'Owl, waiting for its first record.');
  assert.equal(describeFigure('key', ['position'], 0, 'Care'), 'Key made of 1 Position. Main star: Care.');
  assert.equal(describeFigure('ship', ['practice', 'inquiry', 'inquiry', 'practice', 'concept'], 2, 'Rest'),
    'Ship made of 2 Praxis, 2 Inquiries and 1 Concept, with 2 connections. Main star: Rest.');
  assert.equal(describeFigure('owl', ['concept', 'source'], 1, 'Care'), 'Owl made of 1 Concept and 1 Source, with 1 connection. Main star: Care.');
});

test('what a save says is true of the changes and writing left over', () => {
  assert.equal(savedNote(false, ''), 'Saved.');
  assert.equal(savedNote(false, '  '), 'Saved.');
  assert.equal(savedNote(false, 'Because'), 'Saved. The connection you are writing is not added yet.');
  assert.equal(savedNote(true, ''), 'Saved. Your latest changes are not saved yet.');
  assert.equal(savedNote(true, 'Because'), 'Saved. Your latest changes are not saved yet.');
});

test('a half-written connection stays in sight when no more can be added', () => {
  const written = { from: 'a', to: 'b', explanation: 'Because' };
  const none = { from: '', to: '', explanation: '' };
  const link = (from: string, to: string) => ({ from, to });
  const threads = Array.from({ length: ARTIFACT_LINK_LIMIT }, (_, index) => link(`x${index}`, `y${index}`));

  const ready = connectionForm(['a', 'b', 'c'], [], written);
  assert.deepEqual([ready.from, ready.to, ready.open, ready.stranded], ['a', 'b', true, false]);
  // One record left, every pair joined, or the limit reached: the form is closed, and only writing is kept.
  for (const [present, links] of [[['a'], []], [['a', 'b'], [link('b', 'a')]], [['a', 'b'], threads]] as const) {
    const kept = connectionForm(present, links, written);
    assert.deepEqual([kept.open, kept.stranded], [false, true]);
    const empty = connectionForm(present, links, none);
    assert.deepEqual([empty.open, empty.stranded], [false, false]);
  }
  assert.equal(connectionForm(['a', 'b'], threads, none).full, true);
});

test('a connection offers only pairs that are not joined yet', () => {
  const form = connectionForm(['a', 'b', 'c'], [{ from: 'b', to: 'a' }], { from: 'a', to: 'b', explanation: '' });
  assert.deepEqual([form.starts, form.ends, form.from, form.to], [['a', 'b', 'c'], ['c'], 'a', '']);
  assert.equal(connectionForm(['b', 'c'], [], { from: 'a', to: 'b', explanation: '' }).from, '', 'a record that left is no longer chosen');
});
