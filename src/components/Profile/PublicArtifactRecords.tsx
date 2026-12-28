'use client';

import { ArrowRight } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { ArtifactRecordIcon } from '@/components/Artifacts/ArtifactRecordIcon';
import { Button } from '@/components/ui/button';
import { kindCounts } from '@/lib/artifact-editing';
import { isPrivatePart } from '@/lib/artifact-figure';
import { artifactRecordKind } from '@/lib/artifacts';
import type { PublicFigure, PublicProjection, VisiblePoint } from '@/lib/product-sharing';

const heading = 'font-headline text-lg font-semibold italic leading-snug outline-none';

/* Beside the figure: the record picked, or everything there is to read. The
   private records are spoken of once, together. */
export function PublicArtifactRecords({ projection: { figure, records, links }, selected, href, onSelect }: {
  projection: PublicProjection & { figure: PublicFigure };
  selected?: VisiblePoint;
  href?: string;
  onSelect: (key: string) => void;
}) {
  const name = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLHeadingElement>(null);
  /* What was pressed goes with its panel, so the keyboard follows to the next one. */
  const follow = useRef(false);
  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    const next = (selected ? name : list).current;
    next?.closest('details')?.setAttribute('open', '');
    next?.focus();
  }, [selected]);
  const select = (key: string) => { follow.current = true; onSelect(key); };

  const title = new Map(records.map((record) => [record.key, record.title]));
  const hidden = figure.parts.filter(isPrivatePart);
  const row = 'flex min-h-11 w-full min-w-0 items-center gap-3 py-2 text-left text-sm leading-snug hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring';

  if (selected) {
    const joined = links.flatMap(({ id, from, to, label }) => {
      const other = from === selected.key ? to : to === selected.key ? from : '';
      return other ? [{ id, other, label }] : [];
    });
    return (
      <section aria-label="Selected record" className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2"><ArtifactRecordIcon kind={selected.type} />{artifactRecordKind[selected.type]}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => select('')}>Close</Button>
        </div>
        <h2 ref={name} tabIndex={-1} className="font-headline text-2xl font-semibold italic leading-tight outline-none [overflow-wrap:anywhere]">{selected.title}</h2>
        {selected.summary && <p className="whitespace-pre-wrap text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">{selected.summary}</p>}
        {href && <a href={`${href}${href.includes('?') ? '&' : '?'}record=${encodeURIComponent(selected.key)}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm text-accent underline underline-offset-4">Read the whole {artifactRecordKind[selected.type]}<ArrowRight className="size-4" aria-hidden="true" /></a>}
        {joined.length > 0 && <ul aria-label="Connected records" className="space-y-1 border-t border-border pt-2">
          {joined.map(({ id, other, label }) => (
            <li key={id}>
              <button type="button" className={row} onClick={() => select(other)}><span aria-hidden="true" className="text-muted-foreground">↔</span><span className="min-w-0 [overflow-wrap:anywhere]">{title.get(other)}</span></button>
              {label && <p className="whitespace-pre-wrap pb-2 pl-7 text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">{label}</p>}
            </li>
          ))}
        </ul>}
      </section>
    );
  }

  const all = (
    <div className="min-w-0 space-y-5">
      {/* With nothing in it, the page has already said so. */}
      {figure.parts.length > 0 && <section aria-labelledby="shared-records">
        <h2 id="shared-records" ref={list} tabIndex={-1} className={heading}>To read</h2>
        {records.length ? <ul className="mt-1 divide-y divide-border/70">
          {records.map(({ key, title: text, type }) => (
            <li key={key}><button type="button" className={row} onClick={() => select(key)}>
              <span className="shrink-0 text-muted-foreground"><ArtifactRecordIcon kind={type} /></span>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{text}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{artifactRecordKind[type]}</span>
            </button></li>
          ))}
        </ul> : <p className="mt-1 text-sm leading-6 text-muted-foreground">No records are open to read here.</p>}
      </section>}
      {hidden.length > 0 && <section aria-labelledby="private-records">
        <h2 id="private-records" className={heading}>Private records</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{kindCounts(hidden)}. {hidden.length === 1 ? 'It is part of the figure, but what it says is' : 'They are part of the figure, but what they say is'} not shared.</p>
      </section>}
    </div>
  );
  /* Under the owner's preview it is folded away, so what it gives away and the button to publish stay in sight. */
  return href ? all : (
    <details className="rounded-xl border border-border px-3">
      <summary className="cursor-pointer py-2.5 text-sm">What is written beside it</summary>
      <div className="pb-3">{all}</div>
    </details>
  );
}
