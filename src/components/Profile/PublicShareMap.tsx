'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { PublicProjection } from '@/lib/product-sharing';

export function PublicShareMap({ projection, href }: { projection: PublicProjection; href: string }) {
  const [zoom, setZoom] = useState(1);
  const [selection, setSelection] = useState('');
  const { records, links } = projection;
  if (!records.length) return <p role="status" className="py-6 text-muted-foreground">There are no published records in this view.</p>;

  const bounds = projection.kind === 'region' ? projection.viewport : null;
  const position = (value: number, min: number, max: number) => min === max ? 50 : 10 + ((value - min) / (max - min)) * 80;
  const points = new Map(records.map((record) => [record.key, {
    x: position(record.x, bounds?.left ?? 0, bounds?.right ?? 100),
    y: position(record.y, bounds?.top ?? 0, bounds?.bottom ?? 100),
  }]));
  const selected = records.find(({ key }) => key === selection);
  return (
    <div className="space-y-4 pb-8">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={zoom <= 1} onClick={() => setZoom((value) => value - 0.25)}>Zoom out</Button>
        <Button type="button" variant="outline" disabled={zoom >= 2} onClick={() => setZoom((value) => value + 0.25)}>Zoom in</Button>
      </div>
      <div tabIndex={0} role="region" aria-label="Scrollable map of published records" className="h-[21rem] overflow-auto rounded-xl border border-border bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:h-96">
        <div className="relative" style={{ width: `max(${100 * zoom}%, ${32 * zoom}rem)`, height: `${100 * zoom}%` }}>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full text-muted-foreground">
            {links.map(({ id, from, to }) => {
              const a = points.get(from);
              const b = points.get(to);
              return a && b && <line key={id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          {records.map(({ key, title }) => {
            const point = points.get(key)!;
            return <Button key={key} type="button" title={title} variant={selection === key ? 'default' : 'outline'} aria-pressed={selection === key}
              className="absolute min-h-11 max-w-[22%] -translate-x-1/2 -translate-y-1/2 px-2"
              style={{ left: `${point.x}%`, top: `${point.y}%` }} onClick={() => setSelection(key)}><span className="truncate">{title}</span></Button>;
          })}
        </div>
      </div>
      {selected && <section aria-label="Selected record" className="space-y-2 rounded-xl border border-border bg-card p-4">
        <h2 className="break-words font-semibold">{selected.title}</h2>
        {selected.summary && <p className="text-sm text-muted-foreground">{selected.summary}</p>}
        <a href={detailHref(href, selected.key)} className="inline-flex min-h-11 items-center text-sm text-accent underline">Read {selected.title}</a>
      </section>}
      <details className="rounded-xl border border-border px-4">
        <summary className="cursor-pointer py-3 font-medium">Browse published records</summary>
        <ul className="divide-y divide-border">
          {records.map(({ key, title, type }) => <li key={key} className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2">
            <a href={detailHref(href, key)} className="break-words text-sm text-accent underline">{title}</a>
            <span className="text-xs capitalize text-muted-foreground">{type}</span>
          </li>)}
        </ul>
      </details>
      {links.some(({ label }) => label) && <details className="rounded-xl border border-border px-4">
        <summary className="cursor-pointer py-3 font-medium">Browse published connections</summary>
        <ul className="divide-y divide-border">
          {links.filter(({ label }) => label).map(({ id, from, to, label }) => <li key={id} className="space-y-1 py-2 text-sm">
            <p className="font-medium">{records.find(({ key }) => key === from)?.title} ↔ {records.find(({ key }) => key === to)?.title}</p>
            <p className="whitespace-pre-wrap break-words text-muted-foreground">{label}</p>
          </li>)}
        </ul>
      </details>}
    </div>
  );
}

function detailHref(href: string, key: string) {
  return `${href}${href.includes('?') ? '&' : '?'}record=${encodeURIComponent(key)}`;
}
