'use client';

import { Plus } from 'lucide-react';
import { ArtifactPin } from '@/components/Artifacts/ArtifactPlate';
import { Button } from '@/components/ui/button';
import type { ArtifactSigil as Sigil } from '@/lib/artifact-sigil';
import type { Artifact } from '@/lib/artifacts';

/* The shelf: the Artifacts as a list, where they can be pinned. */
export function ArtifactShelf({ artifacts, pins, disabled, onNew, onOpen, onTogglePin }: {
  artifacts: readonly (Pick<Artifact, 'id' | 'title' | 'dateUpdated'> & { sigil: Sigil })[];
  pins: readonly string[];
  disabled?: boolean;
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
              <ArtifactPin artifact={artifact} disabled={disabled} pinned={pins.includes(artifact.id)} sigil={artifact.sigil}
                onOpen={() => onOpen(artifact.id)} onTogglePin={() => onTogglePin(artifact.id)} />
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted-foreground">No Artifacts yet.</p>}
    </div>
  );
}
