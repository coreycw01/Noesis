'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArtifactFigure, ArtifactFigureLinks } from '@/components/Artifacts/ArtifactFigure';
import { Button } from '@/components/ui/button';
import { litCount, artifactTitle, countOf } from '@/lib/artifact-map-records';
import { FIGURE_NAMES, type ArtifactFigureShape } from '@/lib/artifact-figure';
import type { Artifact } from '@/lib/artifacts';
import { motionResponds } from '@/lib/motion';

/** What the last change grew: these records' parts, and perhaps a connection. */
export interface FigureGrowth { keys: ReadonlySet<string>; link?: boolean }

const REACH = 212;
/* Beside the choices, as in look.css. Below this width it is a strip. */
const WIDE = '(min-width: 1024px)';
const watchWide = (changed: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
};

/* The Artifact as it stands. It stays in sight while the person works: beside
   the choices on a wide screen, and as a strip over the navigation on a small
   one, where a tap opens it up. */
export function ArtifactLiveFigure({ draft, shape, description, grown, note, error, hint, saving, onSave }: {
  draft: Artifact;
  shape: ArtifactFigureShape;
  description: string;
  grown?: FigureGrowth;
  /** What the last change did. Read out by screen readers. */
  note: string;
  error: string;
  /** Shown when there is nothing to report. */
  hint: string;
  saving: boolean;
  onSave: () => void;
}) {
  const [open, setOpen] = useState(false);
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => true);
  const figure = useRef<SVGSVGElement>(null);

  /* A new part draws its own outline, fills, and then its star comes out. With
     motion off nothing runs, so it is simply there. */
  useLayoutEffect(() => {
    if (!grown || !figure.current || !motionResponds()) return;
    const ease = 'cubic-bezier(.3, .1, .2, 1)';
    const running: Animation[] = [];
    figure.current.querySelectorAll<SVGPathElement>('[data-part]').forEach((part) => {
      if (!grown.keys.has(part.dataset.part!)) return;
      const length = part.getTotalLength();
      const dash = `${length} ${length}`;
      running.push(part.animate([
        { strokeDasharray: dash, strokeDashoffset: length, fillOpacity: 0 },
        { strokeDasharray: dash, strokeDashoffset: length * 0.2, fillOpacity: 0, offset: 0.7 },
        { strokeDasharray: dash, strokeDashoffset: 0 },
      ], { duration: 1000, easing: ease }));
    });
    figure.current.querySelectorAll<SVGGElement>('[data-star]').forEach((star) => {
      if (grown.keys.has(star.dataset.star!)) running.push(star.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, delay: 550, fill: 'backwards', easing: ease }));
    });
    const newest = grown.link && [...figure.current.querySelectorAll('.noesis-figure-link')].at(-1);
    if (newest) running.push(newest.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 300, fill: 'backwards', easing: ease }));
    return () => running.forEach((animation) => animation.cancel());
  }, [grown]);

  const title = artifactTitle(draft);
  return (
    <section className="noesis-artifact-stage noesis-artifact-ink" aria-label="Live figure" data-open={open ? 'true' : undefined}
      data-frame={draft.look?.frame} style={{ ['--ink' as string]: shape.ink }}>
      <div className="noesis-artifact-stage__plate">
        <svg ref={figure} viewBox={`${-REACH} ${-REACH} ${REACH * 2} ${REACH * 2}`} role="img" aria-label={description}>
          {draft.look?.frame === 'ring' && <g fill="none" stroke="currentColor"><circle r={208} strokeWidth={1.6} /><circle r={202} strokeWidth={0.8} strokeOpacity={0.6} /></g>}
          <ArtifactFigure shape={{ ...shape, ink: 'currentColor' }} weight={wide || open ? 1 : 2} marked />
          <ArtifactFigureLinks shape={shape} links={draft.links} />
        </svg>
        <button type="button" className="noesis-artifact-stage__toggle" aria-expanded={open} aria-label={open ? 'Make the figure smaller' : 'Make the figure larger'}
          onClick={() => setOpen(!open)}>{open ? <ChevronDown aria-hidden="true" /> : <ChevronUp aria-hidden="true" />}</button>
        <div className="noesis-artifact-stage__name" aria-hidden="true">
          <strong>{title}</strong>
          <small>{FIGURE_NAMES[shape.figure]} · {litCount(shape) || countOf(shape.stars.length, 'record')} · {countOf(draft.links.length, 'connection')}</small>
        </div>
      </div>
      <div className="noesis-artifact-stage__foot">
        <div className="min-w-0 flex-1">
          {error && <p role="alert" className="text-destructive">{error}</p>}
          {/* The region stays when it is empty: one that arrives with its words is often not read out. */}
          <p role="status" className="empty:sr-only">{error ? '' : note}</p>
          {!error && !note && <p className="text-muted-foreground">{hint}</p>}
        </div>
        <Button type="button" aria-disabled={saving} onClick={onSave}>{saving ? 'Saving…' : 'Save'}<span className="sr-only"> Artifact</span></Button>
      </div>
    </section>
  );
}
