'use client';

import { Pin, Plus } from 'lucide-react';
import { ArtifactFigure } from '@/components/Artifacts/ArtifactFigure';
import { Button } from '@/components/ui/button';
import { FIGURE_REACH } from '@/lib/artifact-map-fit';
import { litCount, artifactTitle, countOf, type MapArtifact } from '@/lib/artifact-map-records';

/* One Artifact as an object on the shelf: its figure, its name, and a pin. */
function ShelfArtifact({ artifact, disabled, onOpen, onTogglePin }: {
  artifact: MapArtifact; disabled?: boolean; onOpen: () => void; onTogglePin: () => void;
}) {
  const title = artifactTitle(artifact);
  return (
    <div className="noesis-artifact-shelf" data-pinned={artifact.pinned ? 'true' : undefined} style={{ ['--ink' as string]: artifact.shape.ink }}>
      <button type="button" className="noesis-artifact-shelf__open" disabled={disabled} onClick={onOpen}>
        <svg viewBox={`${-FIGURE_REACH} ${-FIGURE_REACH} ${FIGURE_REACH * 2} ${FIGURE_REACH * 2}`} aria-hidden="true">
          <ArtifactFigure shape={{ ...artifact.shape, ink: 'currentColor' }} weight={1.3} />
        </svg>
        <strong>{title}</strong>
        <small>{litCount(artifact.shape) || countOf(artifact.shape.stars.length, 'record')}</small>
      </button>
      <Button type="button" variant="ghost" size="sm" className="absolute right-2 top-2" aria-pressed={artifact.pinned}
        aria-label={`Pin ${title}`} onClick={onTogglePin}><Pin aria-hidden="true" className={artifact.pinned ? 'fill-current' : undefined} />{artifact.pinned ? 'Pinned' : 'Pin'}</Button>
    </div>
  );
}

/* The shelf: the Artifacts as a list, where they can be pinned. */
export function ArtifactShelf({ artifacts, disabled, failed, onNew, onOpen, onTogglePin }: {
  artifacts: readonly MapArtifact[];
  disabled?: boolean;
  /** The list did not load, so an empty one says nothing about the person's Artifacts. */
  failed?: boolean;
  onNew: () => void;
  onOpen: (id: string) => void;
  onTogglePin: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <Button disabled={disabled} onClick={onNew}><Plus className="size-4" aria-hidden="true" />New artifact</Button>
      {artifacts.length ? (
        <ul aria-label="Saved Artifacts" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {artifacts.map((artifact) => (
            <li key={artifact.id} className="min-w-0">
              <ShelfArtifact artifact={artifact} disabled={disabled} onOpen={() => onOpen(artifact.id)} onTogglePin={() => onTogglePin(artifact.id)} />
            </li>
          ))}
        </ul>
      ) : !failed && <p className="text-sm text-muted-foreground">No Artifacts yet.</p>}
    </div>
  );
}
