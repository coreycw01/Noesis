"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Compass, Info, Link2, Sprout } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { useSectionDisclosure } from '@/components/shared/SectionDisclosure';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

/**
 * Two named places on every record page.
 *
 * ToolsBand holds the instruments you use on your own — a stress test, a
 * steelman, a comparison. Nothing in it is sent anywhere; each tool writes
 * into the record. WorkbenchMarker marks where the writing happens, and where
 * Noesis may be asked in. The split is the point: the page should never
 * leave you guessing which of the two you are in.
 *
 * MakeBand is the third: starting a new record from this one. Making an
 * experiment, a work, an inquiry or a position is not thinking about this
 * record, it is leaving it for another, so it sits with Link a record at the
 * foot of the page rather than among the thinking tools.
 */
/**
 * Kept for anything still mounting the create actions on their own. On a
 * record page they belong in the thinking tools, where `ToolsBand`'s `make`
 * slot puts them beside everything else you can do from here.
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

export interface ToolAbout { label: string; text: string }

/**
 * Thinking tools: everything you can do *from* this record, as pills.
 *
 * Three groups ride one band because they answer one question — what can I do
 * with this? `launch` takes you somewhere built for the job (the Crucible, the
 * Forge); the tools themselves open in place; `make` starts another record
 * from this one. They were three separate bands, which cost three headings and
 * three rows for one idea.
 *
 * `about` is what each tool is for, behind an information button, because a
 * pill has room for a name and nothing else.
 */
export function ToolsBand({ children, launch, make, about, note = 'For you, not for Noesis. What you write here is saved to this record.' }: {
  children: React.ReactNode;
  launch?: React.ReactNode;
  make?: React.ReactNode;
  about?: ToolAbout[];
  note?: string;
}) {
  const { toggle, body } = useSectionDisclosure('thinking tools');
  const [explaining, setExplaining] = useState(false);
  return (
    <section className="noesis-tools" aria-label="Thinking tools">
      <div className="noesis-tools__head">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <Eyebrow as="h2"><Compass className="size-3.5" aria-hidden="true" /> Thinking tools</Eyebrow>
            {about?.length ? (
              <IconButton label={explaining ? 'Hide what each tool is for' : 'What each tool is for'} variant="ghost" size="sm"
                aria-expanded={explaining} onClick={() => setExplaining(!explaining)}>
                <Info className="size-3.5" aria-hidden="true" />
              </IconButton>
            ) : null}
          </span>
          {toggle}
        </div>
        {note && <p>{note}</p>}
      </div>
      <div {...body}>
        {explaining && about?.length ? (
          <dl className="noesis-tools__about">
            {about.map((entry) => (
              <div key={entry.label}>
                <dt>{entry.label}</dt>
                <dd>{entry.text}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="noesis-tools__row" data-pills>
          {launch}
          {children}
          {make}
        </div>
      </div>
    </section>
  );
}

/** One tool: a button that opens in place, so the page never changes under you. */
export function Tool({ label, icon: Icon, disabled, tone, className, children }: { label: string; icon?: React.ComponentType<{ className?: string }>; disabled?: boolean; tone?: BadgeTone; className?: string; children: React.ReactNode }) {
  return (
    <details className={['noesis-tool', className].filter(Boolean).join(' ')}>
      <summary><Button asChild variant="secondary" size="sm" disabled={disabled} tone={tone}><span>{Icon && <Icon className="size-3.5" aria-hidden="true" />} {label}</span></Button></summary>
      <div className="noesis-fold__body">{children}</div>
    </details>
  );
}

export interface ConnectionItem { id: string; label: string; meta?: string; manuallyLinked?: boolean; onOpen?: () => void; href?: string }
export interface ConnectionGroup { type: string; tone: BadgeTone; items: ConnectionItem[]; empty?: string; action?: React.ReactNode }

/**
 * Connections, the same on every record: one disclosure per kind of record,
 * each carrying its count and its own colour, so the shape of what a record
 * is attached to reads the same everywhere.
 */
/**
 * Connections, the same on every record. The kinds are pills carrying their
 * counts, so what a record is attached to reads at a glance; opening one shows
 * that kind's records over the page rather than pushing the rest of the record
 * down, which is what an inline disclosure did at the bottom of a long page.
 */
export function Connections({ groups }: { groups: ConnectionGroup[] }) {
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  const [open, setOpen] = useState<string | null>(null);
  const shown = groups.find((group) => group.type === open);
  return (
    <div className="noesis-connections" aria-label={`Connections, ${total}`}>
      <div className="noesis-connections__pills">
        {groups.map((group) => (
          <button key={group.type} type="button" className="noesis-connections__pill"
            aria-haspopup="dialog" onClick={() => setOpen(group.type)}>
            <Badge tone={group.tone}>{group.type}</Badge>
            <span className="noesis-connections__count">{group.items.length}</span>
          </button>
        ))}
      </div>
      <Dialog open={Boolean(shown)} onOpenChange={(next) => { if (!next) setOpen(null); }}>
        <DialogContent className="max-h-[80dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{shown ? `${shown.type} · ${shown.items.length}` : 'Connections'}</DialogTitle>
          </DialogHeader>
          {shown && (
            <div className="noesis-connections__body">
              {shown.items.length ? (
                <ul>
                  {shown.items.map((item) => (
                    <li key={item.id}>
                      {item.href
                        ? <Button variant="link" size="sm" asChild><Link href={item.href} onClick={() => setOpen(null)}>{item.label}</Link></Button>
                        : item.onOpen
                        ? <Button variant="link" size="sm" onClick={() => { setOpen(null); item.onOpen!(); }}>{item.label}</Button>
                        : <span>{item.label}</span>}
                      {item.meta && <small>{item.meta}</small>}
                      {item.manuallyLinked && <Badge tone="neutral" icon={<Link2 className="size-3" />}>Linked</Badge>}
                    </li>
                  ))}
                </ul>
              ) : <p className="noesis-connections__empty">{shown.empty || `No ${shown.type.toLowerCase()} yet.`}</p>}
              {shown.action}
            </div>
          )}
        </DialogContent>
      </Dialog>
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
