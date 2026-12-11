'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { PublicProjection } from '@/lib/product-sharing';

/* A visitor should recognise the Atlas they are walking, so the shared map
   wears the Atlas's own night: gold landmarks over dark ground, each one
   named where it stands. */
const starlight = '#d2ba86';
const ground = 'radial-gradient(120% 90% at 30% 10%, #15162a 0%, #0c0d18 55%, #08080f 100%)';
const sky = Array.from({ length: 48 }, (_, index) => {
  const across = Math.sin((index + 1) * 12.9898) * 43758.5453;
  const down = Math.sin((index + 1) * 78.233) * 12543.123;
  return { x: (across - Math.floor(across)) * 100, y: (down - Math.floor(down)) * 100, r: 0.08 + (index % 5) * 0.05, o: 0.2 + (index % 7) * 0.05 };
});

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
      <div tabIndex={0} role="region" aria-label="Scrollable map of published records"
        className="h-[21rem] overflow-auto rounded-xl border border-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:h-[28rem]"
        style={{ background: ground }}>
        <div className="relative" style={{ width: `max(${100 * zoom}%, ${32 * zoom}rem)`, height: `${100 * zoom}%` }}>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full">
            {sky.map(({ x, y, r, o }, index) => <circle key={index} cx={x} cy={y} r={r} fill="#dfe3f2" opacity={o} />)}
          </svg>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full">
            {links.map(({ id, from, to }) => {
              const a = points.get(from);
              const b = points.get(to);
              return a && b && <line key={id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={starlight} strokeOpacity="0.55" strokeWidth="1" vectorEffect="non-scaling-stroke" />;
            })}
          </svg>
          {records.map(({ key, title }) => {
            const point = points.get(key)!;
            const here = selection === key;
            return (
              <button key={key} type="button" title={title} aria-pressed={here} onClick={() => setSelection(key)}
                className="absolute flex min-h-11 w-max max-w-[11rem] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-lg px-1 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}>
                <span aria-hidden="true" className="size-2.5 rounded-full" style={{
                  background: starlight,
                  boxShadow: `0 0 0 ${here ? 5 : 3}px color-mix(in srgb, ${starlight} 26%, transparent)`,
                }} />
                <span className="max-w-[11rem] truncate rounded-md border px-2 py-0.5 text-xs text-[#ece9e2]"
                  style={{ borderColor: here ? starlight : 'transparent', background: 'rgba(8,8,15,0.74)' }}>{title}</span>
              </button>
            );
          })}
        </div>
      </div>
      {selected ? <section aria-label="Selected record" aria-live="polite" className="space-y-2 rounded-xl border border-border bg-card p-4">
        <p className="noesis-eyebrow text-muted-foreground">Exploring · {selected.type}</p>
        <h2 className="break-words font-headline text-xl font-semibold italic">{selected.title}</h2>
        {selected.summary && <p className="text-sm text-muted-foreground">{selected.summary}</p>}
        <a href={detailHref(href, selected.key)} className="inline-flex min-h-11 items-center text-sm text-accent underline">Read {selected.title}</a>
      </section> : (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          {records.length} shared {records.length === 1 ? 'record' : 'records'}. Choose a landmark to read what it says.
        </p>
      )}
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
