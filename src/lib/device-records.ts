import { NOESIS_THEME_STORAGE_KEY } from './appearance';

/** Whose records this browser or phone holds. */
const OWNER_KEY = 'noesis:device-owner';
/** Set when someone chooses to sign out, so a session that ends on its own never deletes unsent work. */
const LEAVING_KEY = 'noesis:signed-out';
const DRAFT_KEY = 'noesis:work-recovery:';
const WORKSPACE_KEY = /^(noesis|readex|firestore)[:._-]/;
const CLOSE_TIMEOUT_MS = 5_000;

type KeyStore = Pick<Storage, 'length' | 'key' | 'removeItem'>;
type DatabaseFactory = Pick<IDBFactory, 'deleteDatabase'> & Partial<Pick<IDBFactory, 'databases'>>;

let closeDatabase: (() => Promise<void>) | null = null;
/** Whose workspace this tab has open. Another tab can clear the shared record first. */
let openFor: string | null = null;
/** This tab is the one where the person agreed to sign out. */
let leaving = false;

/** The database registers how to close itself, so the sign-in page need not load it. */
export function onDeviceClear(close: () => Promise<void>) {
  closeDatabase = close;
}

export function deviceNeedsClearing({ owner, uid, cached }: { owner: string | null; uid: string | null; cached: boolean }) {
  return uid ? Boolean(owner) && owner !== uid : Boolean(owner) || cached;
}

function keysOf(store: Pick<Storage, 'length' | 'key'>) {
  return Array.from({ length: store.length }, (_, index) => store.key(index)).filter((key) => key !== null);
}

export function clearStoredWorkspace(store: KeyStore, { keepDrafts = false } = {}) {
  for (const key of keysOf(store)) {
    if (key === NOESIS_THEME_STORAGE_KEY || key === LEAVING_KEY || (keepDrafts && key.startsWith(DRAFT_KEY))) continue;
    if (WORKSPACE_KEY.test(key)) store.removeItem(key);
  }
}

/** Work text this tab could not save to the account. */
export function hasUnsavedDrafts(store: Pick<Storage, 'length' | 'key'>) {
  return keysOf(store).some((key) => key.startsWith(DRAFT_KEY));
}

/** Call just before a sign-out the person chose. Returns a way to take it back if signing out fails. */
export function beginSignOut() {
  try { window.localStorage.setItem(LEAVING_KEY, 'yes'); } catch { /* Nothing is saved when storage is blocked. */ }
  leaving = true;
  return () => {
    leaving = false;
    try { window.localStorage.removeItem(LEAVING_KEY); } catch { /* As above. */ }
  };
}

function openDeviceFor(uid: string | null) {
  openFor = uid;
  if (!uid) return;
  leaving = false;
  window.localStorage.removeItem(LEAVING_KEY);
  window.localStorage.setItem(OWNER_KEY, uid);
  for (const key of keysOf(window.sessionStorage)) {
    if (key.startsWith(DRAFT_KEY) && !key.startsWith(`${DRAFT_KEY}v1:${encodeURIComponent(uid)}:`)) window.sessionStorage.removeItem(key);
  }
}

/** For a browser that refuses to delete its copy: nobody should be locked out of their account by it. */
export function continueWithoutClearing(uid: string | null) {
  try { openDeviceFor(uid); } catch { /* As above. */ }
}

async function cachedDatabases(factory: DatabaseFactory) {
  const found = await factory.databases?.().catch(() => undefined);
  return found?.flatMap(({ name }) => name?.startsWith('firestore/') ? [name] : []);
}

function removeDatabase(factory: DatabaseFactory, name: string) {
  return new Promise<boolean>((resolve) => {
    // A second tab can hold the copy open for a moment; it closes when it signs out too.
    const timer = setTimeout(() => resolve(false), CLOSE_TIMEOUT_MS);
    const finish = (removed: boolean) => { clearTimeout(timer); resolve(removed); };
    const request = factory.deleteDatabase(name);
    request.onsuccess = () => finish(true);
    request.onerror = () => finish(false);
  });
}

async function closeOpenDatabase() {
  const close = closeDatabase;
  closeDatabase = null;
  await close?.().catch(() => undefined);
}

export async function clearDeviceRecords({ factory, projectId, stores, keepDrafts = false }: { factory: DatabaseFactory; projectId: string; stores: KeyStore[]; keepDrafts?: boolean }) {
  await closeOpenDatabase();
  // Always include this app's own database: closing it can write one last time.
  const names = new Set([`firestore/[DEFAULT]/${projectId}/main`, ...await cachedDatabases(factory) ?? []]);
  const removed = await Promise.all([...names].map((name) => removeDatabase(factory, name)));
  if (removed.includes(false)) return false;
  stores.forEach((store) => clearStoredWorkspace(store, { keepDrafts }));
  return true;
}

/** Makes sure nobody opens a workspace, or the sign-in page, over another person's saved copy. */
export async function prepareDeviceFor(uid: string | null, projectId: string) {
  try {
    const recorded = window.localStorage.getItem(OWNER_KEY);
    const owner = openFor ?? recorded;
    const chosen = leaving || window.localStorage.getItem(LEAVING_KEY) !== null;
    // The session ended on its own, such as after a password change. Keep unsent work until
    // the same person returns; anyone else signing in clears it.
    if (!uid && owner && !chosen) return true;
    // Another tab already opened this device for someone else, so only this tab's own copies go.
    if (openFor && openFor !== uid && recorded && recorded !== openFor) {
      await closeOpenDatabase();
      clearStoredWorkspace(window.sessionStorage);
      openFor = uid;
      return true;
    }
    const cached = !uid && !owner && Boolean((await cachedDatabases(window.indexedDB))?.length);
    if (deviceNeedsClearing({ owner, uid, cached })) {
      const cleared = await clearDeviceRecords({
        factory: window.indexedDB, projectId, stores: [window.localStorage, window.sessionStorage],
        // Signing out in another tab must not throw away a draft only this tab holds. It goes when the tab closes or someone else signs in.
        keepDrafts: !uid && !leaving,
      });
      // Keep the old owner on record, so the next start tries again.
      if (!cleared) return false;
    }
    openDeviceFor(uid);
    return true;
  } catch {
    // Browsers that block storage also have nothing saved to clear.
    return true;
  }
}
