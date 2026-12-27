'use client';

import { Search, SlidersHorizontal } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { WorkspaceTabs, type WorkspaceTabItem } from '@/components/shared/WorkspaceTabs';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * The frame the Atlas and Artifacts pages share, so the two are told apart only
 * by what is on the map: header and actions, section tabs, map search, Map tools
 * and the full-screen state. `map` is the section that carries the map controls.
 */
export function MapPageFrame<T extends string>({
  title, description, actions, section, onSectionChange, sectionsLabel, sections,
  search, tools, toolbarExtra, headerExtra, fullScreen, onKeyDown, children,
}: {
  title: string;
  description: string;
  actions: React.ReactNode;
  section: T;
  onSectionChange: (id: T) => void;
  sectionsLabel: string;
  sections: WorkspaceTabItem<T>[];
  /** `results: null` searches the map in place, with no list under the box. */
  search?: { label: string; value: string; onChange: (v: string) => void;
    results: { id: string; label: string }[] | null; onPick: (id: string) => void; empty: string };
  /** The contents of the Map tools menu. */
  tools?: React.ReactNode;
  toolbarExtra?: React.ReactNode;
  headerExtra?: React.ReactNode;
  fullScreen: boolean;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  children: React.ReactNode;
}) {
  return (
    <div data-noesis-identity="network" data-atlas-section={section} data-noesis-scroll-region onKeyDown={onKeyDown} className={cn(
      "relative flex w-full min-h-0 flex-col bg-background font-body",
      fullScreen ? "fixed inset-0 z-50 overflow-hidden" : "flex-1 overflow-y-auto md:h-full md:overflow-hidden"
    )}>
      {/* The shared page header, so these pages name themselves the way every
          other page does. The skin's compact [data-atlas-section="map"] rules
          keep the map its room. */}
      {!fullScreen && (
        <PageHeader title={title} className="noesis-gutter shrink-0" actions={actions} description={description}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <WorkspaceTabs value={section} onChange={onSectionChange} label={sectionsLabel} items={sections} />
            {search && <div className="relative min-w-28 flex-1 sm:max-w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input aria-label={search.label} placeholder={`${search.label}…`} value={search.value} onChange={event => search.onChange(event.target.value)}
                onKeyDown={event => { if (event.key === 'Enter' && search.results?.[0]) { event.preventDefault(); search.onPick(search.results[0].id); } }}
                className="min-h-10 w-full pl-9" />
              {search.results && search.value.trim() && <div className="absolute inset-x-0 top-full z-[55] mt-1 grid max-h-64 overflow-y-auto rounded-[var(--card-radius)] border border-border bg-card p-1 shadow-md">
                {search.results.length ? search.results.map(result => <button type="button" key={result.id} className="min-h-10 break-words px-2 text-left text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" onClick={() => search.onPick(result.id)}>{result.label}</button>) : <p className="p-2 text-sm text-muted-foreground">{search.empty}</p>}
              </div>}
            </div>}
            {tools && <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="outline" className="min-h-10 shrink-0"><SlidersHorizontal className="size-4" />Map tools</Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" collisionPadding={12} scrollable className="w-64">{tools}</DropdownMenuContent>
            </DropdownMenu>}
            {toolbarExtra}
          </div>
          {headerExtra}
        </PageHeader>
      )}
      {children}
    </div>
  );
}

/** Where the map stands under the header. */
export function MapPageMap({ fullScreen, children }: { fullScreen: boolean; children: React.ReactNode }) {
  return <div className={cn("flex min-h-0 flex-1 flex-col", !fullScreen && "noesis-gutter pb-3")}>{children}</div>;
}

/** The scrolling body of the sections that are lists rather than a map. */
export function MapPageScroll({ children }: { children: React.ReactNode }) {
  return <div className="flex-1 overflow-y-auto noesis-gutter pb-6 pt-2">{children}</div>;
}
