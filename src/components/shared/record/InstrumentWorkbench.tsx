'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Maximize2, Minimize2, Shuffle, Square } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRecordChrome } from '@/components/shared/record/RecordChrome';
import { WorkbenchMarker } from '@/components/shared/record/WorkbenchMarker';
import {
  defaultWorkbenchLayout, isDefaultWorkbenchLayout, moveWorkbenchPanel, readWorkbenchLayouts,
  reconcileWorkbenchLayout, resetWorkbenchLayout, setWorkbenchWidth, shuffleWorkbenchLayout,
  workbenchWidth, WORKBENCH_LAYOUT_KEY, type WorkbenchLayout, type WorkbenchWidth,
} from '@/lib/workbench-layout';

type WorkbenchStop = {
  id: string;
  label: string;
  /* A panel that gains nothing from the whole width — the thinking tools are
     a list of buttons — keeps the fold and skips the widening. */
  expandable?: boolean;
};

const WIDTHS: { id: WorkbenchWidth; label: string; icon: typeof Square }[] = [
  { id: 'narrow', label: 'Fold to a rail', icon: Minimize2 },
  { id: 'normal', label: 'Normal width', icon: Square },
  { id: 'wide', label: 'Give it the whole width', icon: Maximize2 },
];

export function InstrumentWorkbench({ label, note, stops, primary, secondary, panels, value, onValueChange, defaultValue, layout: boardLayout = 'columns', layoutId }: {
  label: string;
  /** One line about this instrument, shown on the workbench marker. */
  note?: ReactNode;
  stops: readonly WorkbenchStop[];
  primary: readonly string[];
  secondary: readonly string[];
  panels: Readonly<Record<string, ReactNode>>;
  value?: string;
  onValueChange?: (value: string) => void;
  defaultValue?: string;
  layout?: 'columns' | 'rows';
  /** Which workbench this is, so an arrangement is remembered per collection. */
  layoutId?: string;
}) {
  const base = defaultWorkbenchLayout(primary, secondary);
  const [arranged, setArranged] = useState<WorkbenchLayout | null>(null);
  // Layout editing is driven from the record's own menu, so it costs no row
  // above the workbench; the local state is only the fallback for a workbench
  // mounted outside a record page.
  const [localEditing, setLocalEditing] = useState(false);
  const chrome = useRecordChrome();
  const editing = chrome ? chrome.editingLayout : localEditing;
  const setEditing = chrome ? chrome.setEditingLayout : setLocalEditing;
  const registerLayout = chrome?.setHasLayout;
  useEffect(() => {
    if (!layoutId || !registerLayout) return;
    registerLayout(true);
    return () => registerLayout(false);
  }, [layoutId, registerLayout]);
  const held = arranged ?? base;
  const order = reconcileWorkbenchLayout(held, stops.map((stop) => stop.id)).order;
  const fixed = stops.filter((stop) => stop.expandable === false).map((stop) => stop.id);

  useEffect(() => {
    if (!layoutId) return;
    try {
      const saved = readWorkbenchLayouts(window.localStorage.getItem(WORKBENCH_LAYOUT_KEY))[layoutId];
      if (saved) setArranged(saved);
    } catch { /* Optional per-device arrangement. */ }
  }, [layoutId]);

  function arrange(next: WorkbenchLayout) {
    setArranged(next);
    if (!layoutId) return;
    try {
      const all = readWorkbenchLayouts(window.localStorage.getItem(WORKBENCH_LAYOUT_KEY));
      window.localStorage.setItem(WORKBENCH_LAYOUT_KEY, JSON.stringify({ ...all, [layoutId]: next }));
    } catch { /* Optional per-device arrangement. */ }
  }

  const stopFor = (id: string) => stops.find((stop) => stop.id === id);

  const panel = (id: string, index: number) => {
    const stop = stopFor(id);
    const width = stop?.expandable === false ? 'normal' : workbenchWidth(held, id);
    const folded = width === 'narrow';
    return (
      <TabsContent key={id} className="noesis-instrument-panel" value={id} data-stop={id} data-width={width} forceMount>
        {folded && (
          <button type="button" className="noesis-instrument-rail" onClick={() => arrange(setWorkbenchWidth(held, id, 'normal'))}
            aria-label={`Unfold ${stop?.label ?? id}`} aria-expanded={false}>
            <span>{stop?.label ?? id}</span>
          </button>
        )}
        <div hidden={folded} className="noesis-instrument-panel__body">{panels[id]}</div>
        {editing && (
          <div className="noesis-instrument-arrange" role="group" aria-label={`Arrange ${stop?.label ?? id}`}>
            <IconButton label={`Move ${stop?.label ?? id} earlier`} variant="outline" size="sm" disabled={index === 0}
              onClick={() => arrange(moveWorkbenchPanel(held, id, -1))}><ChevronUp className="size-4" /></IconButton>
            <IconButton label={`Move ${stop?.label ?? id} later`} variant="outline" size="sm" disabled={index === order.length - 1}
              onClick={() => arrange(moveWorkbenchPanel(held, id, 1))}><ChevronDown className="size-4" /></IconButton>
            {stop?.expandable === false
              ? <span className="text-xs text-muted-foreground">Folds, but keeps its width.</span>
              : WIDTHS.map(({ id: choice, label: name, icon: Icon }) => (
                <IconButton key={choice} label={`${name}: ${stop?.label ?? id}`} size="sm"
                  variant={width === choice ? 'secondary' : 'outline'} aria-pressed={width === choice}
                  onClick={() => arrange(setWorkbenchWidth(held, id, choice))}><Icon className="size-4" /></IconButton>
              ))}
          </div>
        )}
      </TabsContent>
    );
  };

  return (
    <Tabs value={value} onValueChange={onValueChange} defaultValue={defaultValue}
      className="noesis-instrument-board noesis-workbench-region" data-layout={boardLayout} data-editing={editing || undefined}>
      {/* The marker and the stop tabs stick as one block, so a phone never
          has two separate rows pinned to the top of the instrument. */}
      <div className="noesis-workbench-head">
        <WorkbenchMarker note={note} />
        {layoutId && (editing ? (
          <div className="noesis-workbench-arrange-bar">
            <Button type="button" variant="outline" size="sm"
              onClick={() => arrange(shuffleWorkbenchLayout(held, Math.random, { fixed }))}><Shuffle className="size-3.5" /> Rearrange</Button>
            <Button type="button" variant="ghost" size="sm" disabled={isDefaultWorkbenchLayout(held, primary, secondary)}
              onClick={() => arrange(resetWorkbenchLayout(primary, secondary))}>Reset</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>Done</Button>
            <span className="text-xs text-muted-foreground">Yours, on this device. Rearrange until you like it.</span>
          </div>
        ) : null)}
        <TabsList aria-label={label} className="noesis-instrument-tabs">
          {order.map((id) => <TabsTrigger key={id} value={id}>{stopFor(id)?.label ?? id}</TabsTrigger>)}
        </TabsList>
      </div>
      {order.map(panel)}
    </Tabs>
  );
}

/* Where the next move is asking you to go. The guide names a stop; this takes
   you to that panel on the same page rather than leaving you to find it. On a
   phone the board shows one panel at a time, so the stop is selected first. */
export function goToWorkbenchPanel(id: string, select?: (id: string) => void) {
  select?.(id);
  window.requestAnimationFrame(() => {
    const panel = document.querySelector<HTMLElement>(`.noesis-instrument-panel[data-stop="${CSS.escape(id)}"]`)
      ?? document.getElementById(id);
    panel?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
}
