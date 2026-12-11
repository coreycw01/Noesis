"use client";

import React from 'react';
import { Compass, Hammer, Link2, Sprout } from 'lucide-react';
import { Compass, Link2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { useSectionDisclosure } from '@/components/shared/SectionDisclosure';

/**
 * Two named places on every record page.
 *
 * ToolsBand holds the instruments you use on your own — a stress test, a
 * steelman, a comparison. Nothing in it is sent anywhere; each tool writes
 * into the record. BenchBand marks where the writing happens, and where
 * Noesis may be asked in. The split is the point: the page should never
 * leave you guessing which of the two you are in.
 *
 * MakeBand is the third: starting a new record from this one. Making an
 * experiment, a work, an inquiry or a position is not thinking about this
 * record, it is leaving it for another, so it sits with Link a record at the
 * foot of the page rather than among the thinking tools.
 * into the record. The workbench next to it — marked by WorkbenchMarker — is
 * where the writing happens, and where Noesis may be asked in. The split is
 * the point: the page should never leave you guessing which of the two you
 * are in.
 */
export function MakeBand({ children, note = 'Start another record from this one. The new record stays linked to it.' }: { children: React.ReactNode; note?: string }) {
  const { toggle, body } = useSectionDisclosure('make from this record');
  return (
    <section className="noesis-tools" aria-label="Make from this record">
      <div className="noesis-tools__head">
        <div className="flex items-center justify-between gap-2">
          <Eyebrow as="h2"><Sprout className="size-3.5" aria-hidden="true" /> Make from this record</Eyebrow>
          {toggle}
        </div>
        <p>{note}</p>
      </div>
      <div {...body}><div className="noesis-tools__row">{children}</div></div>
    </section>
  );
}

export function ToolsBand({ children, note = 'For you, not for Noesis. What you write here is saved to this record.' }: { children: React.ReactNode; note?: string }) {
  const { toggle, body } = useSectionDisclosure('thinking tools');
  return (
    <section className="noesis-tools" aria-label="Thinking tools">
      <div className="noesis-tools__head">
        <div className="flex items-center justify-between gap-2">
          <Eyebrow as="h2"><Compass className="size-3.5" aria-hidden="true" /> Thinking tools</Eyebrow>
          {toggle}
        </div>
        <p>{note}</p>
      </div>
      <div {...body}><div className="noesis-tools__row">{children}</div></div>
    </section>
  );
}

/** One tool: a button that opens in place, so the page never changes under you. */
export function Tool({ label, icon: Icon, disabled, tone, children }: { label: string; icon?: React.ComponentType<{ className?: string }>; disabled?: boolean; tone?: BadgeTone; children: React.ReactNode }) {
  return (
    <details className="noesis-tool">
      <summary><Button asChild variant="secondary" size="sm" disabled={disabled} tone={tone}><span>{Icon && <Icon className="size-3.5" aria-hidden="true" />} {label}</span></Button></summary>
      <div className="noesis-fold__body">{children}</div>
    </details>
  );
}

export interface ConnectionItem { id: string; label: string; meta?: string; manuallyLinked?: boolean; onOpen?: () => void }
export interface ConnectionGroup { type: string; tone: BadgeTone; items: ConnectionItem[]; empty?: string; action?: React.ReactNode }

/**
 * Connections, the same on every record: one disclosure per kind of record,
 * each carrying its count and its own colour, so the shape of what a record
 * is attached to reads the same everywhere.
 */
export function Connections({ groups }: { groups: ConnectionGroup[] }) {
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <div className="noesis-connections" aria-label={`Connections, ${total}`}>
      {groups.map((group) => (
        <details key={group.type} className="noesis-connections__group">
          <summary>
            <Badge tone={group.tone}>{group.type}</Badge>
            <span className="noesis-connections__count">{group.items.length}</span>
          </summary>
          <div className="noesis-connections__body noesis-scrollbox">
            {group.items.length ? (
              <ul>
                {group.items.map((item) => (
                  <li key={item.id}>
                    {item.onOpen
                      ? <Button variant="link" size="sm" onClick={item.onOpen}>{item.label}</Button>
                      : <span>{item.label}</span>}
                    {item.meta && <small>{item.meta}</small>}
                    {item.manuallyLinked && <Badge tone="neutral" icon={<Link2 className="size-3" />}>Linked</Badge>}
                  </li>
                ))}
              </ul>
            ) : <p className="noesis-connections__empty">{group.empty || `No ${group.type.toLowerCase()} yet.`}</p>}
            {group.action}
          </div>
        </details>
      ))}
    </div>
  );
}

export interface HistoryEntry { id: string; date?: string; title?: string; text?: React.ReactNode }

/** History: what happened to this record, newest first, in one shape. */
export function History({ entries, empty = 'Nothing recorded yet.' }: { entries: HistoryEntry[]; empty?: string }) {
  if (!entries.length) return <p className="noesis-connections__empty">{empty}</p>;
  return (
    <ol className="noesis-history-list noesis-scrollbox">
      {entries.map((entry) => (
        <li key={entry.id}>
          {entry.date && <time dateTime={entry.date}>{entry.date.slice(0, 10)}</time>}
          <div>
            {entry.title && <b>{entry.title}</b>}
            {entry.text && <span>{entry.text}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}
