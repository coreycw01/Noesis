"use client";

import React from 'react';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { iconForNoesisView } from '@/lib/noesis-icons';
import { NOESIS_NAV_SECTION_TONE, NOESIS_PAGE_BY_VIEW, noesisLoopSection } from '@/lib/noesis-page-definitions';
import { parseNoesisRoute, type NoesisRouteTargetType, type NoesisView } from '@/lib/noesis-routes';
import { RecentlyOpenedStrip } from '@/components/shared/RecentlyOpenedStrip';

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: React.ReactNode;
  actionsInMobileToolbar?: boolean;
  keepMobileTitle?: boolean;
  meta?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
  /** Sub-view navigation shown next to the title when there is room. */
  tabs?: React.ReactNode;
}

export function PageHeader({ title, description, actions, actionsInMobileToolbar = false, keepMobileTitle = false, meta, className, children, tabs }: PageHeaderProps) {
  const pathname = usePathname();
  const { view } = parseNoesisRoute(pathname);
  const pageSection = NOESIS_PAGE_BY_VIEW[view].section;
  // Index pages for records get a strip of the ones last opened on this device.
  const recentType = ({ concepts: 'concept', questions: 'inquiry', vault: 'position', library: 'source', 'source-index': 'source', annotations: 'annotation', writing: 'work', labs: 'practice' } as Partial<Record<NoesisView, NoesisRouteTargetType>>)[view];
  const reviewMode = /^\/(demo|review)(\/|$)/.test(pathname || '');
  const stage = noesisLoopSection(view);

  return (
    <header data-noesis-route={view} data-stage-tone={NOESIS_NAV_SECTION_TONE[pageSection]} className={cn('noesis-page-header', !keepMobileTitle && 'noesis-page-header--mobile-compact', tabs && 'noesis-page-header--with-tabs', className)}>
      <div className="noesis-page-header__intro">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="noesis-page-title min-w-0 break-words">{title}</h1>
          {stage && stage !== 'More' && stage !== 'Today' && <span className="noesis-route-label">{stage}</span>}
          {meta && <div className="noesis-page-header__meta">{meta}</div>}
        </div>
        {description && <p className="noesis-page-description">{description}</p>}
      </div>
      {tabs && <div className="noesis-page-header__tabs">{tabs}</div>}
      {actions && <div className={cn("noesis-page-header-actions", actionsInMobileToolbar && "noesis-page-header-actions--desktop")}>{actions}</div>}
      {recentType && <RecentlyOpenedStrip type={recentType} reviewMode={reviewMode} />}
      {children && <div className="noesis-page-header__extra">{children}</div>}
    </header>
  );
}

/**
 * The opening of every record page (a concept, inquiry, position, or source):
 * the same accent rule, margin marker, and label line as an index page header,
 * naming the kind of record and its current state.
 */
export function DetailLabel({ view, kind, status, extra }: { view: string; kind: string; status?: React.ReactNode; extra?: React.ReactNode }) {
  const Icon = iconForNoesisView(view);
  const pageSection = NOESIS_PAGE_BY_VIEW[view as NoesisView]?.section;
  return (
    <div className="noesis-detail-label" data-stage-tone={pageSection ? NOESIS_NAV_SECTION_TONE[pageSection] : undefined}>
      <div className="noesis-page-header__rule" aria-hidden="true" />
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
