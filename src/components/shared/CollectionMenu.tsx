'use client';

import { BookA, BookCopy, CalendarRange, ChartScatter, Columns3, LayoutGrid, LayoutPanelLeft, MoreHorizontal, RotateCcw, TableProperties, type LucideIcon } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { isDefaultSettings, setViewHidden } from '@/lib/collection-pages';
import type { CollectionViewState } from '@/hooks/use-collection-view';

const VIEW_ICONS: Record<string, LucideIcon> = {
  cards: LayoutGrid, split: LayoutPanelLeft, list: BookA, table: TableProperties,
  source: BookCopy, board: Columns3, calibration: ChartScatter, fortnight: CalendarRange,
};

/** The page's views, always named: an icon alone made the switch a guessing game on four pages of five. */
export function CollectionViewSwitch({ state, className }: { state: CollectionViewState; className?: string }) {
  if (state.views.length < 2) return null;
  return (
    <div role="group" aria-label={`${state.def.title.replace(/ page$/, '')} view`}
      className={cn('noesis-view-switch inline-flex max-w-full shrink-0 items-center rounded-full border border-border bg-muted/30 p-0.5', className)}>
      {state.views.map((view) => {
        const Icon = VIEW_ICONS[view.id] ?? LayoutGrid;
        const on = state.view === view.id;
        return (
          <Button key={view.id} type="button" variant="ghost" onClick={() => state.setView(view.id)} aria-pressed={on} title={view.purpose}
            className={cn('relative min-h-11 min-w-11 shrink-0 gap-1.5 rounded-full border border-transparent px-2.5 font-body text-sm normal-case tracking-normal focus-visible:z-10 sm:px-3',
              on && 'border-border bg-foreground font-semibold text-background hover:bg-foreground hover:text-background')}>
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{view.label}</span>
          </Button>
        );
      })}
    </div>
  );
}

/**
 * The page's own settings, behind ⋯ beside its name: which view it opens on,
 * which views it offers, and the smaller things a person may want differently
 * on their own screen. Each choice applies as it is made.
 */
export function CollectionMenu({ state }: { state: CollectionViewState }) {
  const { def, settings, views, update, reset, defaultView } = state;
  const keepOpen = (event: Event) => event.preventDefault();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={`${def.title} settings`} variant="ghost" className="size-7 shrink-0 text-muted-foreground">
          <MoreHorizontal className="size-4" />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="font-headline text-base italic">{def.title}</DropdownMenuLabel>
        <DropdownMenuLabel className="pt-0 text-xs font-normal text-muted-foreground">Opens on</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={defaultView} onValueChange={(value) => update({ ...settings, defaultView: value })}>
          {views.map((view) => (
            <DropdownMenuRadioItem key={view.id} value={view.id} onSelect={keepOpen}>
              {view.label}
              {view.id === def.defaultView && <span className="ml-auto pl-3 text-xs text-muted-foreground">suggested</span>}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Views to show</DropdownMenuLabel>
        {def.views.map((view) => {
          const shown = views.some((entry) => entry.id === view.id);
          const last = shown && views.length === 1;
          return (
            <DropdownMenuCheckboxItem key={view.id} checked={shown} disabled={last} onSelect={keepOpen}
              onCheckedChange={(checked) => update(setViewHidden(def, settings, view.id, !checked))}>
              {view.label}
              {last && <span className="ml-auto pl-3 text-xs text-muted-foreground">one must show</span>}
            </DropdownMenuCheckboxItem>
          );
        })}
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={Boolean(settings.rememberLast)} onSelect={keepOpen}
          onCheckedChange={(checked) => update({ ...settings, rememberLast: checked === true })}>
          Open on the view I used last
        </DropdownMenuCheckboxItem>
        {def.recent && (
          <DropdownMenuCheckboxItem checked={settings.showRecent !== false} onSelect={keepOpen}
            onCheckedChange={(checked) => update({ ...settings, showRecent: checked === true })}>
            Show recently opened
          </DropdownMenuCheckboxItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={isDefaultSettings(settings)} onSelect={reset}>
          <RotateCcw className="mr-2 size-4" /> Reset this page
        </DropdownMenuItem>
        <p className="px-2 pb-1.5 pt-1 text-xs text-muted-foreground">Saved on this device.</p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
