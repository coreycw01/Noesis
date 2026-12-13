'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { History, MoreHorizontal, SlidersHorizontal } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { IconButton } from '@/components/ui/button';

/**
 * The chrome a record page carries whatever it holds: its history, and the
 * layout of its workbench. Both used to sit in the page itself — history as a
 * tab beside the workbench, layout as a button above it — and both cost a row
 * on every record for something opened rarely. They live in the record's own
 * menu now, and the page body is left to the record.
 *
 * A page registers what it has; the menu shows only that.
 */
interface RecordChromeValue {
  history: ReactNode;
  setHistory: (history: ReactNode) => void;
  historyLabel: string;
  setHistoryLabel: (label: string) => void;
  openHistory: () => void;
  /** Whether the workbench is in layout-editing mode. */
  editingLayout: boolean;
  setEditingLayout: (editing: boolean) => void;
  hasLayout: boolean;
  setHasLayout: (has: boolean) => void;
}

const RecordChromeContext = createContext<RecordChromeValue | null>(null);

export function useRecordChrome() {
  return useContext(RecordChromeContext);
}

export function RecordChrome({ children }: { children: ReactNode }) {
  const [history, setHistory] = useState<ReactNode>(null);
  const [historyLabel, setHistoryLabel] = useState('History');
  const [open, setOpen] = useState(false);
  const [editingLayout, setEditingLayout] = useState(false);
  const [hasLayout, setHasLayout] = useState(false);
  const openHistory = useCallback(() => setOpen(true), []);
  const value = useMemo(() => ({
    history, setHistory, historyLabel, setHistoryLabel, openHistory,
    editingLayout, setEditingLayout, hasLayout, setHasLayout,
  }), [history, historyLabel, openHistory, editingLayout, hasLayout]);
  return (
    <RecordChromeContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto">
          <DialogHeader><DialogTitle>{historyLabel}</DialogTitle></DialogHeader>
          {history}
        </DialogContent>
      </Dialog>
    </RecordChromeContext.Provider>
  );
}

/**
 * The record's menu. The page passes its own actions; history and layout are
 * added below them when the page has them, so every record's menu reads the
 * same way whatever else is in it.
 */
export function RecordMenu({ label, children }: { label: string; children?: ReactNode }) {
  const chrome = useRecordChrome();
  const extras = Boolean(chrome?.history) || Boolean(chrome?.hasLayout);
  if (!children && !extras) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><IconButton label={label} variant="outline"><MoreHorizontal className="size-4" /></IconButton></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {children}
        {children && extras && <DropdownMenuSeparator />}
        {chrome?.history && (
          <DropdownMenuItem onSelect={() => chrome.openHistory()}>
            <History className="mr-2 size-4" /> {chrome.historyLabel}
          </DropdownMenuItem>
        )}
        {chrome?.hasLayout && (
          <DropdownMenuItem onSelect={() => chrome.setEditingLayout(!chrome.editingLayout)}>
            <SlidersHorizontal className="mr-2 size-4" /> {chrome.editingLayout ? 'Done editing layout' : 'Edit layout'}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
