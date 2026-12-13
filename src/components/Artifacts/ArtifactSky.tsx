'use client';

import { ArtifactSigilFigure, PLATE_INK } from '@/components/Artifacts/ArtifactSigil';
import type { ArtifactSigil as Sigil } from '@/lib/artifact-sigil';

export interface SkyArtifact {
  id: string;
  title: string;
  sigil: Sigil;
  pinned: boolean;
}

/** A stable number in [0,1) from a string, so nothing moves between renders. */
function seeded(text: string, salt: number) {
  let hash = 2166136261 ^ salt;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 10000) / 10000;
}

/**
 * Where each artifact hangs in the sky.
 *
 * Not a grid of cards and not a random scatter: a grid of cells, with each
 * artifact placed somewhere inside its own cell by its id. The cells keep them
 * from overlapping; the jitter keeps the field from reading as a table. A
 * pinned artifact is drawn larger, because pinning is the one thing that says
 * this one matters more than the rest.
 */
export function skyPlaces(artifacts: readonly SkyArtifact[]) {
  const count = artifacts.length;
  const columns = Math.max(1, Math.ceil(Math.sqrt(count * 1.5)));
  const rows = Math.ceil(count / columns);
  return artifacts.map((artifact, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const cellWidth = 100 / columns;
    const cellHeight = 100 / rows;
    return {
      artifact,
      left: (column + 0.22 + seeded(artifact.id, 1) * 0.56) * cellWidth,
      top: (row + 0.22 + seeded(artifact.id, 2) * 0.56) * cellHeight,
      size: artifact.pinned ? 136 : 104,
    };
  });
}

/**
 * The Artifacts sky: every artifact as its own struck figure, hanging in the
 * same night, pressable. The Atlas is the ground you stand on and this is what
 * you are reaching for, so the first thing you see here is the whole sky
 * rather than a list of rows.
 */
export function ArtifactSky({ artifacts, disabled, onOpen }: {
  artifacts: readonly SkyArtifact[];
  disabled?: boolean;
  onOpen: (id: string) => void;
}) {
  const places = skyPlaces(artifacts);
  return (
    <div className="noesis-sky__field" role="list" aria-label="Your Artifacts, placed in the sky">
      {places.map(({ artifact, left, top, size }) => (
        <button key={artifact.id} type="button" role="listitem" disabled={disabled}
          className="noesis-sky__star" style={{ left: `${left}%`, top: `${top}%`, width: size }}
          onClick={() => onOpen(artifact.id)}
          aria-label={`Open ${artifact.title || 'Untitled Artifact'}${artifact.pinned ? ', pinned' : ''}`}>
          <svg viewBox={`0 0 ${artifact.sigil.box} ${artifact.sigil.box}`} aria-hidden="true" style={{ width: size, height: size }}>
            <ArtifactSigilFigure sigil={artifact.sigil} />
          </svg>
          <span className="noesis-sky__name" style={{ color: artifact.pinned ? artifact.sigil.tone : PLATE_INK.title }}>
            {artifact.title || 'Untitled Artifact'}
          </span>
        </button>
      ))}
    </div>
  );
}
