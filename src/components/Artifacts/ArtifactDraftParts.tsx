'use client';

import Link from 'next/link';
import { ArrowUpRight, X } from 'lucide-react';
import { useId, useRef } from 'react';
import { ArtifactRecordIcon } from '@/components/Artifacts/ArtifactRecordIcon';
import { Button, IconButton } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FIGURE_PART_NAMES, type ArtifactFigureShape } from '@/lib/artifact-figure';
import { recordTitle, type MapRecord } from '@/lib/artifact-map-records';
import {
  ARTIFACT_EXPLANATION_LIMIT, ARTIFACT_LINK_LIMIT, artifactLinkKey, artifactRecordKey, artifactRecordKind,
  type ArtifactLink, type ArtifactNode,
} from '@/lib/artifacts';
import { pathForNoesisRouteTarget } from '@/lib/noesis-routes';

const selectClass = 'min-h-11 w-full min-w-0 rounded-[var(--button-radius)] border border-border bg-surface px-3 text-sm';

/** Says so when a field will take no more. */
export function LimitNote({ value, limit, of }: { value: string; limit: number; of: string }) {
  return <span role="status" className="text-xs font-normal text-muted-foreground empty:hidden">{value.length >= limit ? `${of} can be up to ${limit.toLocaleString('en')} characters.` : ''}</span>;
}

/* The records in the Artifact, in the order they were added. */
export function ArtifactDraftRecords({ nodes, records, shape, reviewMode, onRemove, onOpenRecord }: {
  nodes: readonly ArtifactNode[];
  records: ReadonlyMap<string, MapRecord>;
  shape: ArtifactFigureShape;
  reviewMode: boolean;
  onRemove: (key: string) => void;
  /** Asks first when something is unsaved. */
  onOpenRecord: (event: React.MouseEvent<HTMLAnchorElement>, path: string) => void;
}) {
  const id = useId();
  const main = shape.stars.find((star) => star.main)?.key;
  return (
    <section className="noesis-artifact-editor__section" aria-labelledby={`${id}-heading`}>
      <h3 id={`${id}-heading`} data-artifact-records tabIndex={-1} className="outline-none">In this Artifact</h3>
      {nodes.length ? (
        <ul className="divide-y divide-border">
          {nodes.map(({ record }) => {
            const key = artifactRecordKey(record);
            const target = records.get(key);
            const title = recordTitle(records, key, record.type);
            const path = target && pathForNoesisRouteTarget(target, { reviewMode });
            return (
              <li key={key} className="flex min-h-11 items-center gap-2.5 py-1.5">
                <span className="shrink-0 text-muted-foreground"><ArtifactRecordIcon kind={record.type} /></span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block [overflow-wrap:anywhere]">{title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {target ? `${artifactRecordKind[record.type]} · ${FIGURE_PART_NAMES[shape.figure][record.type]}${key === main ? ' · main star' : ''}`
                      : 'No longer in your collection. You can keep its part or remove it.'}
                  </span>
                </span>
                {path && <Button asChild variant="ghost" size="icon-sm"><Link href={path} aria-label={`Open ${title}`} title="Open record" onClick={(event) => onOpenRecord(event, path)}><ArrowUpRight aria-hidden="true" /></Link></Button>}
                <IconButton type="button" size="sm" label={`Remove ${title}`} onClick={() => onRemove(key)}><X aria-hidden="true" /></IconButton>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">Nothing yet. Each record you add becomes one part of the figure.</p>}
    </section>
  );
}

/** A connection being written, before it is added. */
export interface ConnectionDraft { from: string; to: string; explanation: string }
export const EMPTY_CONNECTION: ConnectionDraft = { from: '', to: '', explanation: '' };

/* The connections the person wrote, and one more to write. */
export function ArtifactDraftConnections({ nodes, links, records, writing, onWriting, onAdd, onChange }: {
  nodes: readonly ArtifactNode[];
  links: readonly ArtifactLink[];
  records: ReadonlyMap<string, MapRecord>;
  writing: ConnectionDraft;
  onWriting: (next: ConnectionDraft) => void;
  onAdd: (connection: ConnectionDraft) => void;
  onChange: (links: ArtifactLink[]) => void;
}) {
  const id = useId();
  const list = useRef<HTMLElement>(null);
  const kinds = new Map(nodes.map(({ record }) => [artifactRecordKey(record), record.type]));
  const nameOf = (key: string) => recordTitle(records, key, kinds.get(key));
  const joined = new Set(links.map(artifactLinkKey));
  const present = [...kinds.keys()].filter((key) => records.has(key));
  const partners = (key: string) => present.filter((other) => other !== key && !joined.has(artifactLinkKey({ from: key, to: other })));
  const starts = present.filter((key) => partners(key).length);
  // A record can leave the Artifact while a connection to it is being written.
  const from = starts.includes(writing.from) ? writing.from : '';
  const ends = from ? partners(from) : [];
  const to = ends.includes(writing.to) ? writing.to : '';
  const full = links.length >= ARTIFACT_LINK_LIMIT;

  return (
    <section ref={list} className="noesis-artifact-editor__section" aria-labelledby={`${id}-heading`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`${id}-heading`} tabIndex={-1} className="outline-none">Connections</h3>
        <span className="text-xs tabular-nums text-muted-foreground">{links.length} of {ARTIFACT_LINK_LIMIT}</span>
      </div>
      {full ? <p role="status" className="text-sm text-muted-foreground">This Artifact is full at {ARTIFACT_LINK_LIMIT} connections. Remove one to add another.</p>
        : starts.length ? (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid min-w-0 gap-1.5 text-sm">Connect
                <select aria-label="Connect which record" className={selectClass} value={from} onChange={(event) => onWriting({ ...writing, from: event.target.value, to: '' })}>
                  <option value="">Choose a record</option>
                  {starts.map((key) => <option key={key} value={key}>{nameOf(key)}</option>)}
                </select>
              </label>
              <label className="grid min-w-0 gap-1.5 text-sm">To
                <select aria-label="To which record" className={selectClass} value={to} disabled={!from} onChange={(event) => onWriting({ ...writing, from, to: event.target.value })}>
                  <option value="">Choose a record</option>
                  {ends.map((key) => <option key={key} value={key}>{nameOf(key)}</option>)}
                </select>
              </label>
            </div>
            <label className="grid gap-1.5 text-sm">Why they connect
              <Textarea aria-label="Why they connect" value={writing.explanation} rows={2} maxLength={ARTIFACT_EXPLANATION_LIMIT}
                onChange={(event) => onWriting({ ...writing, explanation: event.target.value })} />
              <LimitNote value={writing.explanation} limit={ARTIFACT_EXPLANATION_LIMIT} of="An explanation" />
            </label>
            <Button type="button" variant="secondary" className="justify-self-start" disabled={!from || !to || !writing.explanation.trim()}
              onClick={() => { onAdd({ from, to, explanation: writing.explanation.trim() }); document.getElementById(`${id}-heading`)?.focus({ preventScroll: true }); }}>Add connection</Button>
          </div>
        ) : <p className="text-sm text-muted-foreground">{present.length < 2 ? 'Add two records, then say what holds them together.' : 'Every record here is already connected to every other.'}</p>}
      {links.length > 0 && (
        <ul className="divide-y divide-border">
          {links.map((link, index) => {
            const pair = `${nameOf(link.from)} and ${nameOf(link.to)}`;
            return (
              <li key={link.id} className="grid gap-2 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 font-medium [overflow-wrap:anywhere]">{nameOf(link.from)} <span aria-hidden="true" className="text-muted-foreground">↔</span><span className="sr-only">and</span> {nameOf(link.to)}</p>
                  <IconButton type="button" size="sm" label={`Remove the connection between ${pair}`} data-remove-link onClick={() => {
                    onChange(links.filter(({ id: other }) => other !== link.id));
                    requestAnimationFrame(() => {
                      const left = list.current?.querySelectorAll<HTMLElement>('[data-remove-link]');
                      (left?.[Math.min(index, left.length - 1)] ?? document.getElementById(`${id}-heading`))?.focus();
                    });
                  }}><X aria-hidden="true" /></IconButton>
                </div>
                <Textarea aria-label={`Why ${pair} connect`} rows={2} className="min-h-0" value={link.explanation} maxLength={ARTIFACT_EXPLANATION_LIMIT}
                  aria-invalid={!link.explanation.trim() || undefined} data-empty={!link.explanation.trim() || undefined}
                  onChange={(event) => onChange(links.map((other) => other.id === link.id ? { ...other, explanation: event.target.value } : other))} />
                <LimitNote value={link.explanation} limit={ARTIFACT_EXPLANATION_LIMIT} of="An explanation" />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
