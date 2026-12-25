import { NOESIS_THEME_STORAGE_KEY } from './appearance';

/** Whose records this browser or phone holds. */
const OWNER_KEY = 'noesis:device-owner';
const WORKSPACE_KEY = /^(noesis|readex|firestore)[:._-]/;
const CLOSE_TIMEOUT_MS = 5_000;

type KeyStore = Pick<Storage, 'length' | 'key' | 'removeItem'>;
type DatabaseFactory = Pick<IDBFactory, 'deleteDatabase'> & Partial<Pick<IDBFactory, 'databases'>>;

let closeDatabase: (() => Promise<void>) | null = null;
/** Whose workspace this tab has open. Another tab can clear the shared record first. */
let openFor: string | null = null;

/** The database registers how to close itself, so the sign-in page need not load it. */
export function onDeviceClear(close: () => Promise<void>) {
  closeDatabase = close;
}

export function deviceNeedsClearing({ owner, uid, cached }: { owner: string | null; uid: string | null; cached: boolean }) {
  return uid ? Boolean(owner) && owner !== uid : Boolean(owner) || cached;
}

export function clearStoredWorkspace(store: KeyStore) {
  const keys = Array.from({ length: store.length }, (_, index) => store.key(index));
  for (const key of keys) if (key && key !== NOESIS_THEME_STORAGE_KEY && WORKSPACE_KEY.test(key)) store.removeItem(key);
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

export async function clearDeviceRecords({ factory, projectId, stores }: { factory: DatabaseFactory; projectId: string; stores: KeyStore[] }) {
  const close = closeDatabase;
  closeDatabase = null;
  await close?.().catch(() => undefined);
  // Always include this app's own database: closing it can write one last time.
  const names = new Set([`firestore/[DEFAULT]/${projectId}/main`, ...await cachedDatabases(factory) ?? []]);
  const removed = await Promise.all([...names].map((name) => removeDatabase(factory, name)));
  if (removed.includes(false)) return false;
  stores.forEach(clearStoredWorkspace);
  return true;
}

/** Makes sure nobody opens a workspace, or the sign-in page, over another person's saved copy. */
export async function prepareDeviceFor(uid: string | null, projectId: string) {
  try {
    const owner = openFor ?? window.localStorage.getItem(OWNER_KEY);
    const cached = !uid && !owner && Boolean((await cachedDatabases(window.indexedDB))?.length);
    if (deviceNeedsClearing({ owner, uid, cached })) {
      const cleared = await clearDeviceRecords({ factory: window.indexedDB, projectId, stores: [window.localStorage, window.sessionStorage] });
      // Keep the old owner on record, so the next start tries again.
      if (!cleared) return false;
      openFor = null;
    }
    openFor = uid;
    if (uid) window.localStorage.setItem(OWNER_KEY, uid);
    return true;
  } catch {
    // Browsers that block storage also have nothing saved to clear.
    return true;
  }
}
