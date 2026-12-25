import assert from 'node:assert/strict';
import test from 'node:test';
import { clearStoredWorkspace, deviceNeedsClearing, onDeviceClear, clearDeviceRecords, prepareDeviceFor } from '../../src/lib/device-records';

function store(entries: Record<string, string>) {
  const map = new Map(Object.entries(entries));
  return { get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null, removeItem: (k: string) => { map.delete(k); }, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, keys: () => [...map.keys()] };
}

test('signing out removes workspace content but keeps the look and other apps\' keys', () => {
  const kept = store({ 'noesis:theme': '{}', 'noesis:recent:u1': 'x', 'noesis.atlas.zoom.v2': '1', readex_db_v1: '{}', 'firestore_clients_firestore/x_u1': 'u1', 'firebase:authUser:k': 'a', 'noesis:workspace:u1%3Aaccount:shape-my-philosophy': 'secret' });
  clearStoredWorkspace(kept);
  assert.deepEqual(kept.keys(), ['noesis:theme', 'firebase:authUser:k']);
});

test('records are cleared on sign-out and account change, never for the same person', () => {
  assert.equal(deviceNeedsClearing({ owner: 'u1', uid: null, cached: true }), true);
  assert.equal(deviceNeedsClearing({ owner: 'u1', uid: 'u2', cached: true }), true);
  assert.equal(deviceNeedsClearing({ owner: 'u1', uid: 'u1', cached: true }), false);
  // Copies left by versions that did not record an owner.
  assert.equal(deviceNeedsClearing({ owner: null, uid: null, cached: true }), true);
  // An update must not wipe the signed-in person's offline copy.
  assert.equal(deviceNeedsClearing({ owner: null, uid: 'u1', cached: true }), false);
  // A demo visitor who never signed in keeps their demo.
  assert.equal(deviceNeedsClearing({ owner: null, uid: null, cached: false }), false);
});

test('the open database is closed before its copy is deleted', async () => {
  const order: string[] = [];
  onDeviceClear(async () => { order.push('closed'); });
  const request: Record<string, any> = {};
  const factory = {
    databases: async () => [{ name: 'firestore/[DEFAULT]/p/main' }, { name: 'firebaseLocalStorageDb' }],
    deleteDatabase: (name: string) => { order.push(`deleted ${name}`); queueMicrotask(() => request.onsuccess()); return request; },
  };
  assert.equal(await clearDeviceRecords({ factory: factory as any, projectId: 'p', stores: [] }), true);
  assert.deepEqual(order, ['closed', 'deleted firestore/[DEFAULT]/p/main']);
});

test('a second tab closes its own connection even when the first tab already removed the copy', async () => {
  const storage = store({});
  const before = Object.getOwnPropertyDescriptor(globalThis, 'window');
  let deleted = 0;
  const request: Record<string, any> = {};
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    localStorage: storage, sessionStorage: store({}),
    indexedDB: { databases: async () => [], deleteDatabase: () => { deleted += 1; queueMicrotask(() => request.onsuccess()); return request; } },
  } });
  try {
    let closed = 0;
    await prepareDeviceFor('u1', 'p');
    onDeviceClear(async () => { closed += 1; });
    // The other tab signed out first: no owner on record and no database left.
    storage.removeItem('noesis:device-owner');
    assert.equal(await prepareDeviceFor(null, 'p'), true);
    assert.equal(closed, 1);
    // Closing can write once more, so the copy is removed again after it.
    assert.equal(deleted, 1);
  } finally {
    if (before) Object.defineProperty(globalThis, 'window', before); else delete (globalThis as any).window;
  }
});
