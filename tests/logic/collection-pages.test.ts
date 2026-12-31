import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanSettings, COLLECTIONS, initialView, readCollectionSettings, resolveDefaultView, setViewHidden, visibleViews,
} from '../../src/lib/collection-pages';

const concepts = COLLECTIONS.concepts;
const routines = COLLECTIONS.routines;

test('every collection offers its named views and opens on one of them', () => {
  for (const def of Object.values(COLLECTIONS)) {
    assert.equal(def.views.length, def.id === 'works' ? 2 : 3, def.id);
    assert.ok(def.views.some((view) => view.id === def.defaultView), def.id);
    assert.ok(def.views.every((view) => view.label && view.purpose), def.id);
    assert.ok(def.about.moves.length >= 3, def.id);
  }
});

test('the page default applies until the person chooses another', () => {
  assert.equal(resolveDefaultView(concepts, {}), 'split');
  assert.equal(resolveDefaultView(routines, {}), 'fortnight');
  assert.equal(resolveDefaultView(concepts, { defaultView: 'list' }), 'list');
});

test('the account-wide Table preference applies only where the page has not been set', () => {
  assert.equal(resolveDefaultView(COLLECTIONS.inquiries, {}, 'table'), 'table');
  assert.equal(resolveDefaultView(concepts, {}, 'table'), 'list');
  assert.equal(resolveDefaultView(COLLECTIONS.inquiries, { defaultView: 'board' }, 'table'), 'board');
  assert.equal(resolveDefaultView(COLLECTIONS.inquiries, {}, 'cards'), 'cards');
});

test('a hidden view is never opened, and the last view cannot be hidden', () => {
  let settings = setViewHidden(concepts, {}, 'split', true);
  assert.deepEqual(visibleViews(concepts, settings).map((view) => view.id), ['cards', 'list']);
  assert.equal(resolveDefaultView(concepts, settings), 'cards');
  settings = setViewHidden(concepts, settings, 'cards', true);
  assert.deepEqual(visibleViews(concepts, settings).map((view) => view.id), ['list']);
  assert.equal(resolveDefaultView(concepts, settings), 'list');
  const refused = setViewHidden(concepts, settings, 'list', true);
  assert.deepEqual(visibleViews(concepts, refused).map((view) => view.id), ['list']);
  const shown = setViewHidden(concepts, refused, 'split', false);
  assert.deepEqual(visibleViews(concepts, shown).map((view) => view.id), ['split', 'list']);
});

test('hiding the chosen default moves the default to a view still showing', () => {
  const settings = setViewHidden(COLLECTIONS.positions, { defaultView: 'calibration' }, 'calibration', true);
  assert.equal(settings.defaultView, undefined);
  assert.equal(resolveDefaultView(COLLECTIONS.positions, settings), 'cards');
});

test('the tab keeps its own view; the last view is used only when asked for', () => {
  assert.equal(initialView(concepts, {}, undefined, { session: 'cards', last: 'list' }), 'cards');
  assert.equal(initialView(concepts, {}, undefined, { last: 'list' }), 'split');
  assert.equal(initialView(concepts, { rememberLast: true }, undefined, { last: 'list' }), 'list');
  assert.equal(initialView(concepts, { hidden: ['cards'] }, undefined, { session: 'cards' }), 'split');
});

test('saved settings are cleaned: unknown pages and views dropped, hiding everything ignored', () => {
  const read = readCollectionSettings(JSON.stringify({
    concepts: { defaultView: 'nope', hidden: ['cards', 'ghost'], rememberLast: true, showRecent: false },
    nowhere: { defaultView: 'cards' },
    annotations: { hidden: ['cards', 'source', 'table'] },
  }));
  assert.deepEqual(read, { concepts: { hidden: ['cards'], rememberLast: true, showRecent: false }, annotations: {} });
  assert.deepEqual(readCollectionSettings('not json'), {});
  assert.deepEqual(cleanSettings(concepts, { rememberLast: false, showRecent: true }), {});
});
