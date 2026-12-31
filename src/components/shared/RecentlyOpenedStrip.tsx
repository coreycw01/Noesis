"use client";

import { useContext, useEffect, useState } from 'react';
import { ArrowLeftRight, History, PencilLine } from 'lucide-react';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { pathForNoesisRouteTarget, type NoesisRouteTargetType, type NoesisView } from '@/lib/noesis-routes';
import { readRecentlyOpened, RECENTLY_OPENED_EVENT, type RecentlyOpenedItem } from '@/lib/recently-opened';
import { RECENT_MODE_KEY, type RecentMode } from '@/lib/last-touched';
import { navigateWorkspace } from '@/lib/workspace-navigation';

const TYPE_VIEW: Record<NoesisRouteTargetType, NoesisView> = {
  concept: 'concepts', inquiry: 'questions', source: 'library', annotation: 'annotations', position: 'vault', work: 'writing', practice: 'labs',
};

/** Quick links back to records on this page, newest first. Its name is a switch between the last opened and the last edited. */
export function RecentlyOpenedStrip({ type, reviewMode, limit = 6, edited = [] }: { type: NoesisRouteTargetType; reviewMode: boolean; limit?: number; edited?: readonly Pick<RecentlyOpenedItem, 'type' | 'id' | 'label'>[] }) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const [items, setItems] = useState<RecentlyOpenedItem[]>([]);
  useEffect(() => {
    const load = () => setItems(readRecentlyOpened(workspaceKey).filter((item) => item.type === type).slice(0, limit));
    load();
    window.addEventListener(RECENTLY_OPENED_EVENT, load);
    return () => window.removeEventListener(RECENTLY_OPENED_EVENT, load);
  }, [limit, type, workspaceKey]);
  const [mode, setMode] = useState<RecentMode>('opened');
  useEffect(() => { try { if (window.localStorage.getItem(RECENT_MODE_KEY) === 'edited') setMode('edited'); } catch { /* Optional per-device preference. */ } }, []);
  if (!items.length && !edited.length) return null;
  const switchable = edited.length > 0, showing = switchable ? mode : 'opened';
  const swap = () => {
    const next = mode === 'opened' ? 'edited' : 'opened';
    setMode(next);
    try { window.localStorage.setItem(RECENT_MODE_KEY, next); } catch { /* Optional per-device preference. */ }
  };
  const listed: readonly (Pick<RecentlyOpenedItem, 'type' | 'id' | 'label'> & { annotationSourceId?: string })[] = showing === 'edited' ? edited.slice(0, limit) : items;
  return (
    <nav aria-label={showing === 'edited' ? 'Recently edited' : 'Recently opened'} className="noesis-recent-strip">
      {switchable
        ? <button type="button" className="noesis-recent-strip__label noesis-recent-strip__switch" onClick={swap} title={`Show the last ${showing === 'edited' ? 'opened' : 'edited'}`}>
            {showing === 'edited' ? <PencilLine className="size-3.5" aria-hidden="true" /> : <History className="size-3.5" aria-hidden="true" />} Last {showing}<ArrowLeftRight className="size-3" aria-hidden="true" />
          </button>
        : <span className="noesis-recent-strip__label"><History className="size-3.5" aria-hidden="true" /> Last opened</span>}
      {!listed.length && <span className="text-sm text-muted-foreground">Nothing opened on this device yet.</span>}
      {listed.map((item) => (
        <button
          key={`${item.type}:${item.id}`}
          type="button"
          className="noesis-recent-strip__item"
          title={item.label}
          onClick={() => navigateWorkspace(window.history, pathForNoesisRouteTarget({ type: item.type, id: item.id, view: TYPE_VIEW[item.type], annotationSourceId: item.annotationSourceId }, { reviewMode }))}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}
