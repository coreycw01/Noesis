import assert from 'node:assert/strict';
import test from 'node:test';
import { describeFigure, oneFigurePart, suggestionReason } from '../../src/lib/artifact-editing';
import { ARTIFACT_FIGURES, FIGURE_PART_NAMES, suggestedFigure } from '../../src/lib/artifact-figure';
import type { ArtifactRecordType } from '../../src/lib/artifacts';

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
