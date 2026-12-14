'use client';

import { useContext, useEffect, useState } from 'react';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { readBrowserPreference, workspacePreferenceKey, writeBrowserPreference } from '@/lib/browser-preferences';

function readCompletion(key: string | null) {
  try {
    const values: unknown = key ? JSON.parse(readBrowserPreference(key) ?? '[]') : [];
    return Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : [];
  } catch { return []; }
}

export function useThoughtGameCompletion(day: string) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const key = workspacePreferenceKey(workspaceKey, `thought-games:${day}`);
  const [saved, setSaved] = useState<{ key: string | null; ids: string[] }>({ key: null, ids: [] });
  const done = saved.key === key ? saved.ids : [];

  useEffect(() => {
    const refresh = () => setSaved({ key, ids: readCompletion(key) });
    refresh();
    const sync = (event: StorageEvent) => { if (event.key === key || event.key === null) refresh(); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key]);

  const markDone = (id: string) => {
    const ids = [...new Set([...done, ...readCompletion(key), id])];
    if (key) writeBrowserPreference(key, JSON.stringify(ids));
    setSaved({ key, ids });
  };

  return { done, markDone };
}
