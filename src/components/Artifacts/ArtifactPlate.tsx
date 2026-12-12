'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArtifactSigilFigure, PLATE_INK } from '@/components/Artifacts/ArtifactSigil';
import { Button } from '@/components/ui/button';
import { artifactSigil, SIGIL_TONES, type ArtifactSigil as Sigil } from '@/lib/artifact-sigil';
import { artifactRecordKey, artifactRecordKind, type Artifact, type ArtifactSource } from '@/lib/artifacts';
import { pathForNoesisRouteTarget } from '@/lib/noesis-routes';

export type ArtifactRecordLookup = ReadonlyMap<string, ArtifactSource>;

type PlateArtifact = Pick<Artifact, 'id' | 'title' | 'dateUpdated'> & Partial<Pick<Artifact, 'nodes' | 'links'>>;

const eyebrow = (sigil: Sigil) =>
  `Noesis · ${sigil.dominant ? artifactRecordKind[sigil.dominant] : 'Artifact'} · ${sigil.stamp}`;

const editionLine = (dateUpdated: string) => {
  const when = new Date(dateUpdated);
  if (Number.isNaN(when.getTime())) return 'Unstruck';
  return `Struck ${when.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`;
};

/* A pin: the whole Artifact as one struck object, small enough to sit in a
   shelf of them. Pressing it opens the Artifact, and what opens is this same
   plate at full size — never a form. */
export function ArtifactPin({ artifact, sigil, pinned, disabled, onOpen, onTogglePin }: {
  artifact: PlateArtifact;
  sigil: Sigil;
  pinned: boolean;
  disabled?: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
}) {
  const title = artifact.title || 'Untitled Artifact';
  return (
    <div className="relative">
      <button type="button" disabled={disabled} onClick={onOpen}
        className="flex w-full flex-col items-center gap-3 overflow-hidden rounded-xl p-5 text-center transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
        style={{
          background: PLATE_INK.card,
          border: `1px solid ${pinned ? sigil.tone : PLATE_INK.rule}`,
          boxShadow: pinned ? `0 0 44px -18px ${sigil.tone}` : 'none',
        }}>
        <span className="noesis-eyebrow" style={{ color: PLATE_INK.eyebrow }}>{eyebrow(sigil)}</span>
        <svg viewBox={`0 0 ${sigil.box} ${sigil.box}`} aria-hidden="true" className="h-28 w-28">
          <ArtifactSigilFigure sigil={sigil} />
        </svg>
        <span className="font-headline text-base italic [overflow-wrap:anywhere]" style={{ color: PLATE_INK.title }}>{title}</span>
        {sigil.tally && <span className="text-xs" style={{ color: PLATE_INK.body }}>{sigil.tally}</span>}
      </button>
      <Button type="button" variant="ghost" size="sm" className="absolute right-1 top-1 h-9 px-2 text-xs"
        style={{ color: pinned ? sigil.tone : PLATE_INK.body }}
        aria-pressed={pinned} onClick={onTogglePin}>{pinned ? 'Pinned' : 'Pin'}</Button>
    </div>
  );
}

/* An opened Artifact. It stays the object: the same plate, larger. Zoom in and
   every star becomes something to press, so the figure can be walked through
   and each point named. */
export function ArtifactPlateView({ artifact, records, reviewMode, pinned, organic, onOrganicChange, onTogglePin, onBack, onEdit }: {
  artifact: Artifact;
  records: ArtifactRecordLookup;
  reviewMode: boolean;
  pinned: boolean;
  organic?: boolean;
  onOrganicChange: (organic: boolean | undefined) => void;
  onTogglePin: () => void;
  onBack: () => void;
  onEdit: () => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState('');
  const frame = useRef<HTMLDivElement>(null);

  /* Zooming holds the middle of the sigil still, so the figure grows around
     the centre instead of sliding off the top corner. */
  useEffect(() => {
    const held = frame.current;
    if (!held) return;
    held.scrollLeft = (held.scrollWidth - held.clientWidth) / 2;
    held.scrollTop = (held.scrollHeight - held.clientHeight) / 2;
  }, [zoom]);
  const sigil = artifactSigil(artifact, { organic });
  const title = artifact.title || 'Untitled Artifact';
  const walkable = zoom >= 1.75;
  const star = sigil.stars.find(({ key }) => key === selected);
  const record = star && records.get(star.key);
  const held = star ? artifact.links.filter(({ from, to }) => from === star.key || to === star.key) : [];
  const labelFor = (key: string) => records.get(key)?.title
    || `Unavailable ${artifactRecordKind[artifact.nodes.find((node) => artifactRecordKey(node.record) === key)?.record.type ?? 'concept']}`;

  return (
    <div className="space-y-4 pb-10">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={onBack}>Back to Artifacts</Button>
        <Button variant="outline" aria-pressed={pinned} onClick={onTogglePin}>{pinned ? 'Unpin this Artifact' : 'Pin this Artifact'}</Button>
        <Button variant="secondary" onClick={onEdit}>Edit this Artifact</Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)] lg:items-start">
        {/* The plate. */}
        <div className="min-w-0 rounded-xl p-3 sm:p-6" style={{ background: PLATE_INK.card, border: `1px solid ${PLATE_INK.rule}` }}>
          <div className="rounded-lg p-4 sm:p-6" style={{ border: `1px solid ${PLATE_INK.inner}` }}>
            <p className="noesis-eyebrow text-center" style={{ color: PLATE_INK.eyebrow }}>{eyebrow(sigil)}</p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={zoom <= 1} onClick={() => setZoom(Math.max(1, zoom - 0.75))}>Zoom out</Button>
              <Button variant="outline" size="sm" disabled={zoom >= 3.25} onClick={() => setZoom(Math.min(3.25, zoom + 0.75))}>Zoom in</Button>
              <Button variant="outline" size="sm" disabled={zoom === 1} onClick={() => { setZoom(1); }}>Whole sigil</Button>
              <span className="text-xs" style={{ color: PLATE_INK.body }}>
                {walkable ? 'Press any star to read it.' : 'Zoom in to walk through the stars.'}
              </span>
            </div>

            <div ref={frame} className="mt-3 h-[20rem] overflow-auto rounded-md sm:h-[28rem]"
              role="region" aria-label="Zoomable sigil" tabIndex={0}>
              <div className="relative mx-auto aspect-square" style={{ height: `${zoom * 100}%` }}>
                <svg viewBox={`0 0 ${sigil.box} ${sigil.box}`} aria-hidden="true" className="absolute inset-0 size-full">
                  <ArtifactSigilFigure sigil={sigil} selected={selected} dimUnselected={walkable} />
                </svg>
                {sigil.stars.map((point) => (
                  <button key={point.key} type="button" aria-pressed={point.key === selected}
                    title={labelFor(point.key)}
                    onClick={() => setSelected(point.key === selected ? '' : point.key)}
                    className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 rounded-md p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                    style={{ left: `${(point.x / sigil.box) * 100}%`, top: `${(point.y / sigil.box) * 100}%` }}>
                    <span className="sr-only">{artifactRecordKind[point.kind]}: {labelFor(point.key)}</span>
                    <span aria-hidden="true" className="block size-5 rounded-full" style={{
                      boxShadow: point.key === selected ? `0 0 0 3px ${SIGIL_TONES[point.kind]}` : 'none',
                    }} />
                    {walkable && <span aria-hidden="true" className="max-w-[9rem] truncate rounded px-1.5 py-0.5 text-[11px]"
                      style={{ background: 'rgba(8,10,18,0.82)', color: PLATE_INK.title, border: `1px solid ${point.key === selected ? SIGIL_TONES[point.kind] : 'transparent'}` }}>
                      {labelFor(point.key)}
                    </span>}
                  </button>
                ))}
              </div>
            </div>

            <h2 className="mt-4 text-center font-headline text-2xl italic [overflow-wrap:anywhere]" style={{ color: PLATE_INK.title }}>{title}</h2>
            <p className="mt-2 text-center text-xs" style={{ color: PLATE_INK.body }}>
              {[sigil.tally, editionLine(artifact.dateUpdated)].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        {/* What the figure is, and what the person pressed. */}
        <div className="min-w-0 space-y-4 lg:sticky lg:top-4">
          <section className="space-y-2 rounded-2xl border border-border bg-card p-4" aria-live="polite" aria-labelledby="artifact-point-heading">
            <h2 id="artifact-point-heading" className="text-sm font-semibold">This point</h2>
            {star ? <>
              <p className="noesis-eyebrow text-muted-foreground">{artifactRecordKind[star.kind]}</p>
              <p className="font-headline text-lg italic [overflow-wrap:anywhere]">{labelFor(star.key)}</p>
              {record ? <Link href={pathForNoesisRouteTarget(record, { reviewMode })} className="inline-block text-sm underline">Open {record.title}</Link>
                : <p className="text-sm text-muted-foreground">This record is no longer available.</p>}
              {held.length ? <ul className="space-y-2 text-sm">
                {held.map(({ id, from, to, explanation }) => (
                  <li key={id} className="space-y-1 border-t border-border pt-2">
                    <p className="font-medium [overflow-wrap:anywhere]">Held to {labelFor(from === star.key ? to : from)}</p>
                    <p className="text-muted-foreground [overflow-wrap:anywhere]">{explanation}</p>
                  </li>
                ))}
              </ul> : <p className="text-sm text-muted-foreground">Nothing is held to this one yet.</p>}
            </> : <p className="text-sm text-muted-foreground">Press a star to read the record it stands for.</p>}
          </section>

          <section className="space-y-2 rounded-2xl border border-border bg-card p-4" aria-labelledby="artifact-reading-heading">
            <h2 id="artifact-reading-heading" className="text-sm font-semibold">Why it looks like this</h2>
            <p className="text-sm text-muted-foreground">{sigil.reading}</p>
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Line">
              {[false, true].map((wantOrganic) => (
                <Button key={String(wantOrganic)} size="sm" aria-pressed={sigil.organic === wantOrganic}
                  variant={sigil.organic === wantOrganic ? 'secondary' : 'outline'}
                  onClick={() => onOrganicChange(wantOrganic === sigil.suggestsOrganic ? undefined : wantOrganic)}>
                  {wantOrganic ? 'Organic' : 'Geometric'}
                </Button>
              ))}
              <span className="text-xs text-muted-foreground">
                What is in it suggests {sigil.suggestsOrganic ? 'organic' : 'geometric'}. The choice stays yours, on this device.
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
