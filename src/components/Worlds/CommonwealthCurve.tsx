'use client';

import { useState } from 'react';
import { COMMONWEALTH, type CommonwealthPoint } from '@/lib/worlds';

const round = (value: number) => (Math.round(value * 10) / 10).toFixed(1);

const FACETS = [
  { id: 'you' as const, title: 'What you end with', tone: 'hsl(var(--stage-act))', label: 'You' },
  { id: 'society' as const, title: 'What the four of you end with together', tone: 'hsl(var(--stage-more))', label: 'Everyone' },
];

/* The sliders say what happens now; this says what would happen instead. Your
   own line and the commonwealth's lean opposite ways for every multiplier
   below the number of citizens, which is the dilemma drawn rather than
   asserted. Two measures of different size, so two charts and never two
   y-axes on one. */
export function CommonwealthCurve({ curve, yours }: { curve: CommonwealthPoint[]; yours: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const width = 300;
  const height = 150;
  const pad = { top: 16, right: 58, bottom: 12, left: 34 };
  const inner = { w: width - pad.left - pad.right, h: height - pad.top - pad.bottom };
  const at = hover ?? yours;

  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        {FACETS.map(({ id, title, tone, label }) => {
          const values = curve.map((point) => point[id]);
          const low = Math.min(...values);
          const high = Math.max(...values);
          const span = high - low || 1;
          const x = (index: number) => pad.left + (index / (curve.length - 1)) * inner.w;
          const y = (value: number) => pad.top + inner.h - ((value - low) / span) * inner.h;
          const line = curve.map((point, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(point[id]).toFixed(1)}`).join(' ');

          return (
            <figure key={id} className="min-w-0 space-y-1">
              <figcaption className="mx-auto w-full max-w-[22rem] text-xs font-medium text-muted-foreground">{title}</figcaption>
              <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto w-full max-w-[22rem] touch-none" role="img"
                aria-label={`${title}, against your contribution from 0 to ${COMMONWEALTH.endowment}: ${round(values[0])} at 0, ${round(values[values.length - 1])} at ${COMMONWEALTH.endowment}.`}
                onPointerMove={(event) => {
                  const bounds = event.currentTarget.getBoundingClientRect();
                  if (!bounds.width) return;
                  const across = ((event.clientX - bounds.left) / bounds.width) * width;
                  const index = Math.round(((across - pad.left) / inner.w) * (curve.length - 1));
                  setHover(Math.max(0, Math.min(curve.length - 1, index)));
                }}
                onPointerLeave={() => setHover(null)}>
                {/* A recessive frame: the floor and the ceiling of this facet. */}
                {[low, high].map((value) => (
                  <line key={value} x1={pad.left} x2={pad.left + inner.w} y1={y(value)} y2={y(value)}
                    stroke="currentColor" strokeOpacity={0.12} strokeWidth={1} className="text-muted-foreground" />
                ))}
                <text x={pad.left - 6} y={y(high) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">{round(high)}</text>
                <text x={pad.left - 6} y={y(low) + 4} textAnchor="end" className="fill-muted-foreground text-[10px]">{round(low)}</text>

                <path d={line} fill="none" stroke={tone} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                <text x={pad.left + inner.w + 6} y={y(values[values.length - 1]) + 4} className="fill-muted-foreground text-[10px]">{label}</text>

                <line x1={x(at)} x2={x(at)} y1={pad.top} y2={pad.top + inner.h} stroke="currentColor"
                  strokeOpacity={0.2} strokeWidth={1} className="text-muted-foreground" />
                <circle cx={x(at)} cy={y(curve[at][id])} r={5} fill={tone} stroke="hsl(var(--card))" strokeWidth={2} />
              </svg>
              <p className="mx-auto w-full max-w-[22rem] text-xs text-foreground" aria-live="polite">
                {at === yours ? `You give ${at}` : `If you gave ${at}`} → {round(curve[at][id])}
              </p>
            </figure>
          );
        })}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Read it as a table</summary>
        <table className="mt-2 w-full max-w-md text-left text-sm">
          <caption className="sr-only">Your final resources and the four citizens&rsquo; total, for each contribution you could make.</caption>
          <thead><tr className="text-xs uppercase tracking-wide text-muted-foreground">
            <th scope="col" className="py-1 pr-3 font-medium">You give</th>
            <th scope="col" className="py-1 pr-3 font-medium">You end with</th>
            <th scope="col" className="py-1 font-medium">Everyone together</th>
          </tr></thead>
          <tbody>
            {curve.map((point) => (
              <tr key={point.yours} className={point.yours === yours ? 'font-semibold' : undefined}>
                <td className="py-0.5 pr-3">{point.yours}</td>
                <td className="py-0.5 pr-3">{round(point.you)}</td>
                <td className="py-0.5">{round(point.society)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
