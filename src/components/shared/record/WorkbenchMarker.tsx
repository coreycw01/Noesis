'use client';

import type { ReactNode } from 'react';
import { Eyebrow } from '@/components/ui/eyebrow';
import { cn } from '@/lib/utils';
import { WORKBENCH_ICON, WORKBENCH_LABEL } from '@/components/shared/record/workbench-landmark';

/**
 * The compact workbench marker.
 *
 * One slim row: the shared symbol, the visible word Workbench, and a short
 * line about this instrument. It is `position: sticky` inside its region, so
 * it stays while you work in the instrument and releases of its own accord
 * where the region ends — above the footer. No scroll listener, nothing to
 * animate, and no control of its own, so it cannot take keyboard focus or
 * sit in the tab order in front of the instrument.
 */
export function WorkbenchMarker({ note, className }: { note?: ReactNode; className?: string }) {
  const Icon = WORKBENCH_ICON;
  return (
    <div className={cn('noesis-workbench-marker', className)}>
      <Eyebrow as="h2" className="noesis-workbench-marker__label">
        <Icon className="size-3.5" aria-hidden="true" /> {WORKBENCH_LABEL}
      </Eyebrow>
      {note && <p className="noesis-workbench-marker__note">{note}</p>}
    </div>
  );
}

/**
 * The region the marker belongs to: everything between the tools and the
 * footer. Sticky positioning is bounded by this box, which is what makes the
 * marker release before the footer a fact of the layout rather than something
 * a scroll handler has to get right.
 */
export function WorkbenchRegion({ note, marker = true, className, children }: {
  note?: ReactNode;
  marker?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('noesis-workbench-region', className)}>
      {marker && <WorkbenchMarker note={note} />}
      {children}
    </div>
  );
}
