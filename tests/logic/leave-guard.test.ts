import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { askBeforeLeaving, installHistoryGuard, type LeaveRequest } from '../../src/lib/leave-guard';

/** A browser tab: real entries, asynchronous traversal, and a router listening behind the guard. */
function tab(paths: string[], at: number, { navigationApi = true } = {}) {
  const target = new EventTarget();
  const entries = paths.map((path, index) => ({ key: `k${index}`, url: `https://noesis.test${path}`, get index() { return entries.indexOf(this); } }));
  let current = at;
  const moves: number[] = [];
  const routed: string[] = [];
  const navigation = Object.assign(new EventTarget(), {});
  Object.defineProperty(navigation, 'currentEntry', { get: () => entries[current] });
  const changed = (navigationType: string) => navigation.dispatchEvent(Object.assign(new Event('currententrychange'), { navigationType }));
  const go = (delta: number) => {
    moves.push(delta);
    setTimeout(() => {
      if (!entries[current + delta]) return;
      current += delta;
      changed('traverse');
      target.dispatchEvent(new Event('popstate'));
    }, 0);
  };
  const win = Object.assign(target, { history: { go }, navigation: navigationApi ? navigation : undefined });
  const uninstall = installHistoryGuard(win as unknown as Window);
  target.addEventListener('popstate', () => routed.push(paths[current]));
  return {
    win: win as unknown as Window, moves, routed, uninstall,
    press: go,
    push(path: string) {
      entries.splice(current + 1);
      paths.splice(current + 1);
      paths.push(path);
      entries.push({ key: `new-${path}`, url: `https://noesis.test${path}`, get index() { return entries.indexOf(this); } });
      current += 1;
      changed('push');
    },
    path: () => paths[current],
    count: () => entries.length,
    settle: () => new Promise((resolve) => setTimeout(resolve, 40)),
  };
}

function editor(win: Window, answer: (request: LeaveRequest) => Promise<boolean>) {
  const requests: LeaveRequest[] = [];
  const listener = (event: Event) => {
    const request = (event as CustomEvent<LeaveRequest>).detail;
    requests.push(request);
    request.waitUntil(answer(request));
  };
  win.addEventListener('noesis:before-navigation', listener);
  return { requests, close: () => win.removeEventListener('noesis:before-navigation', listener) };
}

test('with nothing unsaved, Back reaches the router untouched', async () => {
  const page = tab(['/a', '/b', '/c'], 2);
  page.press(-1);
  await page.settle();
  assert.deepEqual([page.path(), page.routed, page.moves], ['/b', ['/b'], [-1]]);
});

test('staying keeps the address, tells the router nothing and adds no entry', async () => {
  const page = tab(['/a', '/b', '/c'], 1);
  let addressWhenAsked = '';
  editor(page.win, async ({ ready }) => { await ready; addressWhenAsked = page.path(); return false; });
  for (const press of [-1, 1, -1]) {
    page.press(press);
    await page.settle();
    assert.deepEqual([page.path(), addressWhenAsked, page.routed, page.count()], ['/b', '/b', [], 3]);
  }
});

test('leaving goes once, in the direction and distance that was pressed', async () => {
  for (const [press, destination] of [[-1, '/b'], [1, '/d'], [-2, '/a']] as const) {
    const page = tab(['/a', '/b', '/c', '/d'], 2);
    const open = editor(page.win, async () => true);
    page.press(press);
    await page.settle();
    assert.deepEqual([page.path(), page.routed, open.requests.length, page.count()], [destination, [destination], 1, 4]);
  }
});

test('the next Back after leaving is asked about again', async () => {
  const page = tab(['/a', '/b', '/c'], 2);
  const open = editor(page.win, async () => true);
  page.press(-1);
  await page.settle();
  page.press(-1);
  await page.settle();
  assert.deepEqual([page.path(), open.requests.length], ['/a', 2]);
});

test('pressing Back again while the question is open asks only once and still returns to the editor', async () => {
  const page = tab(['/a', '/b', '/c'], 2);
  let answer!: (leave: boolean) => void;
  const open = editor(page.win, () => new Promise((resolve) => { answer = resolve; }));
  page.press(-1);
  page.press(-1);
  await page.settle();
  page.press(-1);
  await page.settle();
  assert.deepEqual([page.path(), open.requests.length, page.routed], ['/c', 1, []]);
  answer(false);
  await page.settle();
  assert.equal(page.path(), '/c');
});

test('a late answer does not move someone who has already gone elsewhere', async () => {
  const page = tab(['/a', '/b'], 1);
  let answer!: (leave: boolean) => void;
  editor(page.win, () => new Promise((resolve) => { answer = resolve; }));
  page.press(-1);
  await page.settle();
  page.push('/elsewhere');
  answer(true);
  await page.settle();
  assert.equal(page.path(), '/elsewhere');
});

test('a guard follows pages opened after it was installed, and ignores moves within one page', async () => {
  const page = tab(['/a'], 0);
  page.push('/b');
  page.push('/b#part');
  const open = editor(page.win, async () => false);
  page.press(-1);
  await page.settle();
  assert.deepEqual([page.path(), open.requests.length], ['/b', 0]);
  page.press(-1);
  await page.settle();
  assert.deepEqual([page.path(), open.requests.length], ['/b', 1]);
});

test('a browser without the Navigation API, or a removed guard, keeps ordinary Back', async () => {
  const older = tab(['/a', '/b'], 1, { navigationApi: false });
  const removed = tab(['/a', '/b'], 1);
  removed.uninstall();
  for (const page of [older, removed]) {
    editor(page.win, async () => false);
    page.press(-1);
    await page.settle();
    assert.deepEqual([page.path(), page.routed], ['/a', ['/a']]);
  }
});

test('one refusal or failed save among several editors is enough to stay', async () => {
  const page = tab(['/a'], 0);
  assert.equal(askBeforeLeaving(page.win), null);
  editor(page.win, async () => true);
  assert.equal(await askBeforeLeaving(page.win), true);
  const failing = editor(page.win, async () => { throw new Error('offline'); });
  assert.equal(await askBeforeLeaving(page.win), false);
  failing.close();
  editor(page.win, async () => false);
  assert.equal(await askBeforeLeaving(page.win), false);
});

test('the guard is installed before Next adds its own popstate listener', () => {
  // Anywhere later, such as a component effect, Next has already changed the page when the guard runs.
  assert.match(readFileSync('src/instrumentation-client.ts', 'utf8'), /^installHistoryGuard\(window\);$/m);
});
