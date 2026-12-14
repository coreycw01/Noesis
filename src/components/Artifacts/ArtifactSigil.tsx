'use client';

import { SIGIL_GOLD, type ArtifactSigil as Sigil } from '@/lib/artifact-sigil';

/* The figure itself. It is drawn the same way wherever it appears — on a pin
   the size of a thumbnail, on an opened plate, or zoomed in far enough to walk
   through — because a sigil is one object, not a preview and a detail view. */
export function ArtifactSigilFigure({ sigil, selected, dimUnselected = false }: {
  sigil: Sigil;
  /* The record key of the star being read, when one is. */
  selected?: string;
  dimUnselected?: boolean;
}) {
  const held = selected
    ? new Set(sigil.chords.filter(({ from, to }) => from === selected || to === selected).flatMap(({ from, to }) => [from, to]))
    : null;
  const lit = (key: string) => !held || held.has(key) || key === selected;

  return (
    <>
      {sigil.rings.map(({ r, opacity, width, dash }, index) => (
        <circle key={`ring-${index}`} cx={sigil.box / 2} cy={sigil.box / 2} r={r} fill="none"
          stroke={sigil.tone} strokeOpacity={opacity} strokeWidth={width} strokeDasharray={dash} />
      ))}
      {sigil.spokes && <path d={sigil.spokes} fill="none" stroke={sigil.tone} strokeOpacity={0.3} strokeWidth={1} />}
      {sigil.figure && <path d={sigil.figure} fill={sigil.crescent ? sigil.tone : 'none'} fillOpacity={0.16} stroke={sigil.tone} strokeOpacity={0.85}
        strokeWidth={sigil.strokeWidth} strokeLinejoin="round" strokeLinecap="round" />}
      {sigil.chords.map(({ id, from, to, d }) => (
        <path key={id} d={d} fill="none" stroke={sigil.secondTone}
          strokeOpacity={!selected || from === selected || to === selected ? 0.7 : 0.16} strokeWidth={1.2} />
      ))}
      {sigil.core && <path d={sigil.core} transform={sigil.coreTransform} fill="none"
        stroke={sigil.tone} strokeOpacity={0.92} strokeWidth={2.4} vectorEffect="non-scaling-stroke" />}
      {sigil.stars.map((star) => (
        <path key={star.key} d={star.d} fill={star.fill} stroke={star.stroke} strokeWidth={1.3}
          opacity={dimUnselected && !lit(star.key) ? 0.3 : 1} />
      ))}
    </>
  );
}

/* The sigil as a finished object, at whatever size it is given. */
export function ArtifactSigilMark({ sigil, title, className }: { sigil: Sigil; title?: string; className?: string }) {
  return (
    <svg viewBox={`0 0 ${sigil.box} ${sigil.box}`} className={className} role="img"
      aria-label={title ? `Sigil for ${title}` : 'Artifact sigil'}>
      <ArtifactSigilFigure sigil={sigil} />
    </svg>
  );
}

/* Struck-plate chrome, from the design conversation: a double rule, a tracked
   eyebrow, the figure, the name, and a line of what is inside. A pin and an
   opened Artifact are the same plate at two sizes. */
export const PLATE_INK = {
  card: '#131a28',
  rule: '#554b3a',
  inner: '#2e2a22',
  title: '#e9ddc5',
  body: '#d0c9ba',
  eyebrow: SIGIL_GOLD,
} as const;
