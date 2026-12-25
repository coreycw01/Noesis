'use client';

import { useCallback, useMemo, useState } from 'react';
import { readPersistedAppearanceSettings } from '@/lib/appearance';
import {
  cleanSettings, COLLECTION_SETTINGS_KEY, COLLECTIONS, initialView, readCollectionSettings,
  resolveDefaultView, visibleViews, type CollectionId, type CollectionSettings,
} from '@/lib/collection-pages';

/* The view a collection page shows now, and the settings behind its ⋯ menu.

   The page opens on its default view. Switching views changes what this tab
   shows until it is closed, not the default: a person who glances at the
   table once should not find every later visit opening on the table. Asking
   to "open on the view I used last" in the menu restores the old behaviour.
   Everything is stored on this device; a storage failure only means the page
   falls back to its defaults. */

const sessionKey = (id: CollectionId) => `noesis:${id}-view-now`;
const lastKey = (id: CollectionId) => `noesis:${id}-view-last`;

function readStorage(store: 'local' | 'session', key: string) {
  if (typeof window === 'undefined') return null;
  try { return (store === 'local' ? window.localStorage : window.sessionStorage).getItem(key); } catch { return null; }
}

function writeStorage(store: 'local' | 'session', key: string, value: string | null) {
  if (typeof window === 'undefined') return;
  try {
    const target = store === 'local' ? window.localStorage : window.sessionStorage;
    if (value === null) target.removeItem(key); else target.setItem(key, value);
  } catch { /* A view preference is optional and never blocks the page. */ }
}

export function useCollectionView(id: CollectionId) {
  const def = COLLECTIONS[id];
  const [accountDefault] = useState(() => readPersistedAppearanceSettings().defaultCollectionView);
  const [settings, setSettings] = useState<CollectionSettings>(() => readCollectionSettings(readStorage('local', COLLECTION_SETTINGS_KEY))[id] ?? {});
  const [view, setViewState] = useState<string>(() => initialView(def, settings, accountDefault, {
    session: readStorage('session', sessionKey(id)),
    last: readStorage('local', lastKey(id)),
  }));

  const views = useMemo(() => visibleViews(def, settings), [def, settings]);
  const defaultView = resolveDefaultView(def, settings, accountDefault);
  // A view hidden from another tab, or by the menu, is never left showing.
  const current = views.some((entry) => entry.id === view) ? view : defaultView;

  const setView = useCallback((next: string) => {
    setViewState(next);
    writeStorage('session', sessionKey(id), next);
    writeStorage('local', lastKey(id), next);
  }, [id]);

  const update = useCallback((next: CollectionSettings) => {
    const clean = cleanSettings(def, next);
    setSettings(clean);
    const all = readCollectionSettings(readStorage('local', COLLECTION_SETTINGS_KEY));
    if (Object.keys(clean).length) all[id] = clean; else delete all[id];
    writeStorage('local', COLLECTION_SETTINGS_KEY, Object.keys(all).length ? JSON.stringify(all) : null);
    // A changed default should be visible at once, so the tab's own choice
    // gives way to it.
    if (next.defaultView !== settings.defaultView) {
      writeStorage('session', sessionKey(id), null);
      setViewState(resolveDefaultView(def, clean, accountDefault));
    }
  }, [accountDefault, def, id, settings.defaultView]);

  const reset = useCallback(() => {
    writeStorage('session', sessionKey(id), null);
    update({});
    setViewState(resolveDefaultView(def, {}, accountDefault));
  }, [accountDefault, def, id, update]);

  return { def, view: current, setView, views, settings, update, reset, defaultView, showRecent: settings.showRecent !== false };
}

export type CollectionViewState = ReturnType<typeof useCollectionView>;
