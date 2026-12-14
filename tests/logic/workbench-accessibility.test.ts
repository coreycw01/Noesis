import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RecordPath } from '../../src/components/shared/record/RecordPage';
import { InstrumentWorkbench } from '../../src/components/shared/record/InstrumentWorkbench';
import { FilterToolbar, ViewModeToggle } from '../../src/components/shared/FilterToolbar';
import { AlertDialogFooter } from '../../src/components/ui/alert-dialog';
import { DialogFooter } from '../../src/components/ui/dialog';
import { Sheet, SheetFooter, SheetTrigger } from '../../src/components/ui/sheet';
import { workbenchFocusIndex } from '../../src/lib/workbench-keyboard';
import { WorkbenchMarker } from '../../src/components/shared/record/WorkbenchMarker';
import { WORKBENCH_LABEL } from '../../src/components/shared/record/workbench-landmark';

test('the workbench landmark writes its word out and takes no focus of its own', () => {
  assert.equal(WORKBENCH_LABEL, 'Workbench');
  const html = renderToStaticMarkup(createElement(WorkbenchMarker, { note: 'Weigh what you have.' }));
  // The symbol is never the label: the word is in the markup, and the symbol
  // is hidden from assistive technology because the word already says it.
  assert.match(html, />\s*Workbench\s*</);
  assert.match(html, /aria-hidden="true"/);
  assert.match(html, /Weigh what you have\./);
  // No control of its own, so it cannot come before the instrument in the
  // tab order or take focus away from it.
  assert.doesNotMatch(html, /<button|<a |tabindex/);
});

test('a row workbench reads left to right before moving to the next row', () => {
  const ids = ['claim', 'tools', 'grounds', 'calibrate', 'trace', 'revise'];
  const html = renderToStaticMarkup(createElement(InstrumentWorkbench, {
    label: 'Position workbench', layout: 'rows', defaultValue: 'claim',
    stops: ids.map(id => ({ id, label: id })),
    primary: ['claim', 'grounds', 'trace'], secondary: ['tools', 'calibrate', 'revise'],
    panels: Object.fromEntries(ids.map(id => [id, createElement('div', { 'data-test-panel': id })])),
  }));
  assert.match(html, /data-layout="rows"/);
  // Primary panels first, in their own order, then the secondary ones.
  assert.deepEqual([...html.matchAll(/data-test-panel="([^"]+)"/g)].map(match => match[1]),
    ['claim', 'grounds', 'trace', 'tools', 'calibrate', 'revise']);
  assert.equal((html.match(/aria-selected="true"/g) || []).length, 1);
});

test('arrow keys and Home/End move focus without treating activation keys as navigation', () => {
  assert.equal(workbenchFocusIndex('ArrowRight', 3, 4), 0);
  assert.equal(workbenchFocusIndex('ArrowLeft', 0, 4), 3);
  assert.equal(workbenchFocusIndex('ArrowRight', 0, 4, true), 3);
  assert.equal(workbenchFocusIndex('Home', 2, 4), 0);
  assert.equal(workbenchFocusIndex('End', 0, 4), 3);
  for (const key of ['Enter', ' ', 'Tab', 'Escape']) assert.equal(workbenchFocusIndex(key, 0, 4), null);
  assert.equal(workbenchFocusIndex('End', 0, 0), null);
});

test('the record path marks exactly one stop as current and names where you are', () => {
  const html = renderToStaticMarkup(createElement(RecordPath, {
    label: 'Where you are in this inquiry',
    hereId: 'weigh',
    guide: 'Place your remaining evidence on an answer.',
    stops: [
      { id: 'frame', label: 'Frame' },
      { id: 'answers', label: 'Answers' },
      { id: 'weigh', label: 'Weigh' },
      { id: 'conclude', label: 'Conclude' },
    ],
  }));
  assert.equal((html.match(/aria-current="step"/g) || []).length, 1);
  assert.equal((html.match(/<button/g) || []).length, 4);
  assert.match(html, /aria-label="Where you are in this inquiry"/);
  assert.match(html, /You are here/);
  assert.match(html, /Place your remaining evidence on an answer\./);
  // Stops carry names, never numbers or a completion percentage.
  assert.doesNotMatch(html, /\d+%/);
  assert.equal((html.match(/data-state="seen"/g) || []).length, 2);
});

test('shared dialog footers keep cancel before confirmation in DOM and mobile layout', () => {
  for (const Footer of [AlertDialogFooter, DialogFooter, SheetFooter]) {
    const html = renderToStaticMarkup(createElement(Footer, null, createElement('button', null, 'Cancel'), createElement('button', null, 'Confirm')));
    assert.doesNotMatch(html, /flex-(col|row)-reverse/);
    assert.ok(html.indexOf('Cancel') < html.indexOf('Confirm'));
  }
});

test('shared search and view controls expose names and the selected view', () => {
  const html = renderToStaticMarkup(createElement(FilterToolbar, {
    search: 'attention',
    searchLabel: 'Search annotations',
    onSearchChange: () => undefined,
    viewControl: createElement(ViewModeToggle, { value: 'table', modes: ['grid', 'table'], onChange: () => undefined }),
  }));
  assert.match(html, /<label[^>]+for="([^"]+)"[^>]*>Search annotations<\/label>/);
  assert.match(html, /<input[^>]+role="searchbox"[^>]+aria-label="Search annotations"/);
  assert.match(html, /<button[^>]+aria-label="Clear search"/);
  assert.match(html, /role="group"[^>]+aria-label="View mode"/);
  assert.match(html, /aria-pressed="false" aria-label="grid view"/);
  assert.match(html, /aria-pressed="true" aria-label="table view"/);
});

test('a registered sheet opener exposes its dialog state to assistive technology', () => {
  const html = renderToStaticMarkup(createElement(Sheet, { open: false },
    createElement(SheetTrigger, { asChild: true }, createElement('button', { type: 'button' }, 'More pages')),
  ));
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-controls="[^"]+"/);
});

test('labeled concept modes render in Cards, Split, List order with one selected', () => {
  const html = renderToStaticMarkup(createElement(ViewModeToggle, {
    label: 'Concept layout', showLabels: true, value: 'split',
    modes: ['grid', 'split', 'list'], onChange: () => undefined,
  }));
  assert.match(html, /aria-label="Concept layout"/);
  const choices = [...html.matchAll(/aria-pressed="(true|false)" aria-label="([^"]+)"/g)].map(match => [match[2], match[1]]);
  assert.deepEqual(choices, [['Cards view', 'false'], ['Split view', 'true'], ['List view', 'false']]);
  assert.match(html, /<span>Cards<\/span>/);
  assert.match(html, /<span>Split<\/span>/);
  assert.match(html, /<span>List<\/span>/);
});
