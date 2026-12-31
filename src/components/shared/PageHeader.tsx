"use client";

import React from 'react';
import { Info, type LucideIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { iconForNoesisView } from '@/lib/noesis-icons';
import { NOESIS_LOOP_LABELS, NOESIS_NAV_SECTION_TONE, NOESIS_PAGE_BY_VIEW, noesisPageTone } from '@/lib/noesis-page-definitions';
import { parseNoesisRoute, type NoesisRouteTargetType, type NoesisView } from '@/lib/noesis-routes';
import { RecentlyOpenedStrip } from '@/components/shared/RecentlyOpenedStrip';
import { IconButton } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { CollectionDef } from '@/lib/collection-pages';
import type { RecentlyOpenedItem } from '@/lib/recently-opened';

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
  mobileActionsInToolbar?: boolean;
  /** Task pages (a game, the Crucible) keep their one-line instruction on phones; index pages leave it to the ⓘ. */
  mobileDescription?: boolean;
  meta?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
  /** Sub-view navigation. Sits on the header's closing rule on every page. */
  tabs?: React.ReactNode;
  /** A collection page: its information panel says what lives here, how a record moves, and what each view is for. */
  collection?: CollectionDef;
  /** The page's own settings (⋯), beside the information button. */
  menu?: React.ReactNode;
  /** The "Recently opened" strip, where the page has one. Off when the page's settings say so. */
  showRecent?: boolean;
  /** The records last edited, newest first (`lastEdited`): the strip's other side. */
  edited?: readonly Pick<RecentlyOpenedItem, 'type' | 'id' | 'label'>[];
}

export function PageHeader({ title, description, actions, mobileActionsInToolbar = false, mobileDescription = false, meta, className, children, tabs, collection, menu, showRecent = true, edited }: PageHeaderProps) {
  const pathname = usePathname();
  const { view } = parseNoesisRoute(pathname);
  const PageIcon = iconForNoesisView(view);
  const section = ({
    home: '', atlas: 'Map', artifacts: 'Composition', worlds: 'Scenario', concepts: 'Vocabulary', questions: 'Investigation', library: 'Source collection',
    'source-index': 'Research index', annotations: 'Marginalia', vault: 'Argument', writing: 'Studio',
    'context-desk': 'Synthesis', labs: 'Ideas in practice', evolution: 'History', profile: 'Portrait',
    goals: 'Commitment', exercises: 'Thinking practice', settings: 'System',
  } satisfies Record<NoesisView, string>)[view];
  const pageSection = NOESIS_PAGE_BY_VIEW[view].section;
  // Index pages for records get a strip of the ones last opened on this device.
  const recentType = showRecent ? ({ concepts: 'concept', questions: 'inquiry', vault: 'position', library: 'source', writing: 'work' } as Partial<Record<NoesisView, NoesisRouteTargetType>>)[view] : undefined;
  const reviewMode = /^\/(demo|review)(\/|$)/.test(pathname || '');
  // Name where the page sits in the thinking flow, matching the sidebar groups
  // and the dock. The section keys are internal — Notice, Outline, Examine,
  // Stand, Implement, Survey — and naming them here meant every page called
  // its own stage something the navigation under it never said: a header
  // reading NOTICE above a dock reading Encounter, OUTLINE above Define,
  // SURVEY above Perspective. NOESIS_LOOP_LABELS is the one vocabulary.
  // Don't repeat the stage when it already matches the page label.
  const stageLabel = pageSection ? NOESIS_LOOP_LABELS[pageSection] : null;
  const stage = stageLabel && pageSection !== 'More' && stageLabel !== section ? stageLabel : null;

  return (
    <header data-noesis-route={view} data-stage-tone={noesisPageTone(view, pageSection)} className={cn('noesis-page-header', /* One phone header for every page: the title row, then the instruction only on task pages. */ 'noesis-page-header--mobile-compact', mobileDescription && 'noesis-page-header--mobile-describe', tabs && 'noesis-page-header--with-tabs', className)}>
      <div className="noesis-page-header__rule" aria-hidden="true" />
      {/* The title line: where the page sits in the flow reads beside the name
          rather than above it, so the header costs one row instead of two. */}
      <div className="noesis-page-header__title-row">
        <span className="noesis-margin-marker"><PageIcon className="size-3.5" strokeWidth={2.2} aria-hidden="true" /></span>
        <h1 className="noesis-page-title min-w-0">{title}</h1>
        {section && <span className="noesis-route-label">
          {stage && <><span className="noesis-route-label__section">{stage}</span><span className="noesis-route-label__divider" aria-hidden="true" /></>}
          {section}
        </span>}
        {/* What this page is for, in one place on every page. Each page used
            to explain itself in its own way or not at all — a legend here, a
            paragraph there — so the same question had a different answer
            depending on where you asked it. */}
        <Popover>
          <PopoverTrigger asChild>
            <IconButton label={`What ${NOESIS_PAGE_BY_VIEW[view].title} is for`} variant="ghost" className="size-7 shrink-0 text-muted-foreground">
              <Info className="size-4" />
            </IconButton>
          </PopoverTrigger>
          {collection ? <CollectionAbout collection={collection} title={NOESIS_PAGE_BY_VIEW[view].title} purpose={NOESIS_PAGE_BY_VIEW[view].purpose} hasMenu={Boolean(menu)} /> : (
          <PopoverContent align="start" className="w-80 space-y-2 text-sm leading-6">
            <p className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">{NOESIS_PAGE_BY_VIEW[view].title}</p>
            <p>{NOESIS_PAGE_BY_VIEW[view].purpose}</p>
            <p className="text-muted-foreground">{NOESIS_PAGE_BY_VIEW[view].signatureExperience}</p>
          </PopoverContent>
          )}
        </Popover>
        {menu}
      </div>
      <p className="noesis-page-description mt-2 max-w-3xl text-sm leading-6 md:text-base md:leading-7">{description}</p>
      {meta && <div className="noesis-page-header__meta">{meta}</div>}
      {/* One shape on every index page: what you had open on the left, the
          one action that starts something new on the right. */}
      {(recentType || actions) && (
        <div className={cn("noesis-page-header__bar", (!actions || mobileActionsInToolbar) && "noesis-page-header__bar--desktop")}>
          <div className="noesis-page-header__recent min-w-0 flex-1">{recentType && <RecentlyOpenedStrip type={recentType} reviewMode={reviewMode} limit={3} edited={edited} />}</div>
          {actions && <div className={cn("noesis-page-header-actions", mobileActionsInToolbar && "noesis-page-header-actions--desktop")}>{actions}</div>}
        </div>
      )}
      {children && <div className="mt-4 md:mt-5">{children}</div>}
      {tabs && <div className="noesis-page-header__tabs">{tabs}</div>}
    </header>
  );
}

/* The longer answer to "what is this page?": the one line under the title
   says what to do here; this says what a record is, how one moves from a
   first note to something finished, what each view shows, and where the
   records go next. */
function CollectionAbout({ collection, title, purpose, hasMenu }: { collection: CollectionDef; title: string; purpose: string; hasMenu: boolean }) {
  return (
    <PopoverContent align="start" className="noesis-collection-about max-h-[min(34rem,calc(100dvh-8rem))] w-[min(26rem,calc(100vw-2rem))] overflow-y-auto text-sm leading-6">
      <p className="font-headline text-lg font-semibold italic leading-tight">{title}</p>
      <p className="mt-1 text-muted-foreground">{purpose}</p>
      <h3 className="mt-3 font-semibold">What one is</h3>
      <p>{collection.about.record}</p>
      <h3 className="mt-3 font-semibold">How one moves</h3>
      <ol className="list-decimal space-y-0.5 pl-5">{collection.about.moves.map((move) => <li key={move}>{move}</li>)}</ol>
      <h3 className="mt-3 font-semibold">The views</h3>
      <dl className="grid gap-1.5">
        {collection.views.map((entry) => (
          <div key={entry.id}>
            <dt className="inline font-medium">{entry.label}{entry.id === collection.defaultView ? ' (suggested default)' : ''}: </dt>
            <dd className="inline text-muted-foreground">{entry.purpose}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-muted-foreground">Why it opens on {collection.views.find((entry) => entry.id === collection.defaultView)?.label}: {collection.defaultReason}</p>
      <h3 className="mt-3 font-semibold">Where it leads</h3>
      <p>{collection.about.leads}</p>
      {hasMenu && <p className="mt-3 border-t border-border pt-2 text-xs text-muted-foreground">Change the view this page opens on, or hide a view you don&apos;t use, from ⋯ beside the title.</p>}
    </PopoverContent>
  );
}

/**
 * The opening of every record page (a concept, inquiry, position, or source):
 * the same accent rule, margin marker, and label line as an index page header,
 * naming the kind of record and its current state.
 */
export function DetailLabel({ view, kind, icon, status, extra, inline }: {
  view: string;
  kind: string;
  icon?: LucideIcon;
  status?: React.ReactNode;
  extra?: React.ReactNode;
  /** Riding another row: drop the rule and the block spacing. */
  inline?: boolean;
}) {
  const Icon = icon || iconForNoesisView(view);
  const pageSection = NOESIS_PAGE_BY_VIEW[view as NoesisView]?.section;
  return (
    <div className={cn('noesis-detail-label', inline && 'noesis-detail-label--inline')}
      data-stage-tone={pageSection ? NOESIS_NAV_SECTION_TONE[pageSection] : undefined}>
      {!inline && <div className="noesis-page-header__rule" aria-hidden="true" />}
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <span className="noesis-margin-marker"><Icon className="size-3.5" strokeWidth={2.2} aria-hidden="true" /></span>
        <span className="noesis-route-label">
          <span className="noesis-route-label__section">{kind}</span>
          {status && <><span className="noesis-route-label__divider" aria-hidden="true" />{status}</>}
        </span>
        {extra && <span className="min-w-0 truncate text-xs text-muted-foreground">{extra}</span>}
      </div>
    </div>
  );
}
