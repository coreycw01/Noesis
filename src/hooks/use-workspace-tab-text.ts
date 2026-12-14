'use client';

import { useCallback, useContext, useEffect, useRef, useState, type SetStateAction } from 'react';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { readBrowserPreference, workspacePreferenceKey } from '@/lib/browser-preferences';

/** Keep text in this tab, scoped to its workspace and the named page or record. */
export function useWorkspaceTabText(name: string | null) {
  const workspace = useContext(NoesisWorkspaceKeyContext);
  const key = name && workspacePreferenceKey(workspace, name);
  const [snapshot, setSnapshot] = useState({ key: null as string | null, value: '' });
  const latest = useRef(snapshot);
  useEffect(() => {
    const restored = { key, value: key ? readBrowserPreference(key, 'sessionStorage') ?? '' : '' };
    latest.current = restored;
    setSnapshot(restored);
  }, [key]);

  const setText = useCallback((next: SetStateAction<string>) => {
    if (latest.current.key !== key) return;
    const current = latest.current.value;
    const value = typeof next === 'function' ? next(current) : next;
    if (key) {
      try {
        if (value) window.sessionStorage.setItem(key, value);
        else window.sessionStorage.removeItem(key);
      } catch { /* Keep editing in memory when storage is unavailable. */ }
    }
    latest.current = { key, value };
    setSnapshot(latest.current);
  }, [key]);
  // A save can finish after the reader switches sources. Only clear the submitted draft.
  const clearIfUnchanged = useCallback((submitted: string) => {
    if (latest.current.key === key) {
      setText(value => value === submitted ? '' : value);
    } else if (key && readBrowserPreference(key, 'sessionStorage') === submitted) {
      try { window.sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
    }
  }, [key, setText]);
  return [snapshot.key === key ? snapshot.value : '', setText, clearIfUnchanged] as const;
}
