"use client";

import { CreateButton } from '@/components/shared/CreateButton';
import type { ReactNode } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import type { CollectionDef } from '@/lib/collection-pages';
import { Badge } from '@/components/ui/badge';
import { PraxisMethodTabs, type PraxisMethod } from './PraxisMethodPicker';

export function PraxisIndexHeader({ method, description, createLabel, onPick, onCreate, tabs, secondary, collection, menu }: {
  method: PraxisMethod;
  collection?: CollectionDef;
  menu?: ReactNode;
  description: string;
  createLabel: string;
  onPick: (method: PraxisMethod) => void;
  onCreate: () => void;
  tabs?: ReactNode;
  secondary?: ReactNode;
}) {
  // On phones the create action moves to the list (a round + by search or sort), as on every index page.
  return <PageHeader title="Practices" mobileActionsInToolbar description={description} collection={collection} menu={menu} tabs={
    <div className="flex w-full min-w-0 flex-col items-center gap-2">
      <PraxisMethodTabs method={method} onChange={onPick} />
      {tabs}
    </div>
  } actions={
    <div className="flex flex-wrap items-center justify-end gap-2">
      {secondary}
      <CreateButton label={createLabel} onClick={onCreate} />
    </div>
  } />;
}

export function PraxisCardGroup({ title, count, actions, children }: { title: string; count: number; actions?: ReactNode; children: ReactNode }) {
  return <section aria-label={title}>
    <div className="mb-2 flex items-center gap-2">
      <h2 className="noesis-eyebrow noesis-eyebrow--sm font-bold text-muted-foreground">{title}</h2>
      <span className="h-px flex-1 bg-border/60" />
      <Badge variant="outline" className="rounded-full bg-card noesis-eyebrow noesis-eyebrow--sm">{count}</Badge>
      {actions}
    </div>
    {/* A grid item defaults to min-width:auto, so a long untruncated line
        inside a card widens its whole track and pushes the phone sideways.
        The cards may shrink; their own text handles the wrapping. */}
    <div className="grid gap-3 [&>*]:min-w-0 md:grid-cols-2 xl:grid-cols-3">{children}</div>
  </section>;
}
