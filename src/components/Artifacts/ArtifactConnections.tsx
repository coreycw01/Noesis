'use client';

/* Every connection written across the Artifacts. A connection whose record is
   no longer among the person's records comes first, so it can be put right. */

import { Button } from '@/components/ui/button';
import { artifactRecordKey, type Artifact, type ArtifactSource } from '@/lib/artifacts';

type Connected = Pick<Artifact, 'id' | 'title'> & Partial<Pick<Artifact, 'links'>>;

export function ArtifactConnections({ artifacts, records, disabled, failed, more, onOpen }: {
  artifacts: readonly Connected[];
  /** Keyed by record key; the page renders only once these lists have loaded. */
  records: ReadonlyMap<string, ArtifactSource>;
  disabled?: boolean;
  /** The list did not load, so an empty one says nothing about the person's connections. */
  failed?: boolean;
  /** Some Artifacts are not loaded yet. */
  more?: boolean;
  onOpen: (id: string) => void;
}) {
  const connections = artifacts.flatMap((artifact) => (artifact.links ?? []).map((link) => ({
    artifact, link, broken: !records.has(link.from) || !records.has(link.to),
  }))).sort((a, b) => Number(b.broken) - Number(a.broken));
  if (!connections.length) {
    if (failed) return null;
    if (more) return <p className="text-sm text-muted-foreground">No connections in the Artifacts loaded so far. Load more to see the rest.</p>;
    return <p className="text-sm text-muted-foreground">No connections yet. Open an Artifact, connect two records and say why.</p>;
  }
  const title = (key: string) => records.get(key)?.title || 'Missing record';
  return (
    <ul aria-label="Connections" className="grid max-w-3xl gap-3">
      {connections.map(({ artifact, link, broken }) => (
        <li key={`${artifact.id}:${link.id}`} className="grid min-w-0 gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
          {broken && <p className="noesis-eyebrow text-destructive">Missing record</p>}
          <h2 className="font-medium [overflow-wrap:anywhere]">{title(link.from)} <span aria-hidden="true" className="text-muted-foreground">↔</span><span className="sr-only">and</span> {title(link.to)}</h2>
          <p className="text-muted-foreground [overflow-wrap:anywhere]">{link.explanation}</p>
          <Button variant="outline" size="sm" disabled={disabled} className="max-w-full justify-self-start" onClick={() => onOpen(artifact.id)}>
            <span className="truncate">Open {artifact.title || 'Untitled Artifact'}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
}
