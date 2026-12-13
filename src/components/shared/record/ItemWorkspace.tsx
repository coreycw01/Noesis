'use client';

import { useEffect, type ReactNode } from 'react';
import { History } from 'lucide-react';
import { TabsTrigger } from '@/components/ui/tabs';
import { useRecordChrome } from '@/components/shared/record/RecordChrome';

/**
 * The workbench, with nothing beside it. History used to be a tab here, which
 * put a two-tab switch above every record for a view opened rarely; it is now
 * handed to the record's own menu and opens over the page when asked for.
 */
export function ItemWorkspace({ history, label = 'History', children }: { history: ReactNode; label?: string; children: ReactNode }) {
  const chrome = useRecordChrome();
  const setHistory = chrome?.setHistory;
  const setLabel = chrome?.setHistoryLabel;
  useEffect(() => {
    setHistory?.(history);
    setLabel?.(label);
    return () => { setHistory?.(null); };
  }, [history, label, setHistory, setLabel]);
  return <div className="min-w-0 pt-3">{children}</div>;
}

/**
 * Kept for the Library, where History is genuinely one of the source's own
 * sections rather than a view bolted beside the workbench.
 */
export function ItemHistoryTrigger() {
  return <TabsTrigger value="history" className="min-h-10 gap-2"><History className="size-4" aria-hidden="true" /> History</TabsTrigger>;
}
