'use client';

/* Skies: the groups Artifacts hang in. The list here and the map's side panel
   share the same two controls for renaming a sky and moving an Artifact. */

import { useState } from 'react';
import { Button } from '@/components/ui/button';

const NEW_SKY = '\u0000new';
/* A sky's name is a word or a few. */
const NAME_LIMIT = 60;

function NameForm({ initial = '', label, action, onSubmit }: {
  initial?: string; label: string; action: string; onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); onSubmit(name.trim()); }}>
      <input autoFocus className="min-h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2" aria-label={label} maxLength={NAME_LIMIT}
        value={name} onChange={(event) => setName(event.target.value)} />
      <Button size="sm" type="submit">{action}</Button>
    </form>
  );
}

export function SkyRename({ name, onRename }: { name: string; onRename: (to: string) => void }) {
  const [naming, setNaming] = useState(false);
  return naming
    ? <NameForm initial={name} label={`New name for ${name}`} action="Rename" onSubmit={(to) => { setNaming(false); if (to) onRename(to); }} />
    : <Button variant="outline" size="sm" className="justify-self-start" aria-label={`Rename sky ${name}`} onClick={() => setNaming(true)}>Rename sky</Button>;
}

export function SkyMove({ sky, skies, label, onMove }: {
  sky: string; skies: readonly string[]; label?: string; onMove: (to: string) => void;
}) {
  const [naming, setNaming] = useState(false);
  if (naming) return <NameForm label="Name the new sky" action="Move" onSubmit={(to) => { setNaming(false); if (to) onMove(to); }} />;
  return (
    <label className="grid gap-1 text-sm">
      <span className="text-muted-foreground">Sky</span>
      <select className="min-h-9 max-w-full rounded-md border border-input bg-background px-2 text-foreground" aria-label={label} value={sky}
        onChange={(event) => { if (event.target.value === NEW_SKY) setNaming(true); else onMove(event.target.value); }}>
        {skies.map((name) => <option key={name} value={name}>{name}</option>)}
        <option value={NEW_SKY}>New sky…</option>
      </select>
    </label>
  );
}

export function ArtifactSkies({ artifacts, disabled, failed, onOpen, onMove, onRename }: {
  artifacts: readonly { id: string; title: string; sky: string }[];
  disabled?: boolean;
  /** The list did not load, so an empty one says nothing about the person's Artifacts. */
  failed?: boolean;
  onOpen: (id: string) => void;
  onMove: (id: string, sky: string) => void;
  onRename: (from: string, to: string) => void;
}) {
  const groups = new Map<string, typeof artifacts[number][]>();
  artifacts.forEach((artifact) => groups.set(artifact.sky, [...groups.get(artifact.sky) || [], artifact]));
  const skies = [...groups.keys()].sort((a, b) => a.localeCompare(b));
  if (!skies.length) return failed ? null : <p className="text-sm text-muted-foreground">No skies yet. They appear once you have an Artifact.</p>;
  return (
    <ul aria-label="Skies" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {skies.map((sky) => (
        <li key={sky} className="grid min-w-0 content-start gap-3 rounded-2xl border border-border bg-card p-4">
          <div>
            <h2 className="font-headline text-xl font-semibold italic [overflow-wrap:anywhere]">{sky}</h2>
            <p className="text-xs text-muted-foreground">{groups.get(sky)!.length} {groups.get(sky)!.length === 1 ? 'Artifact' : 'Artifacts'}</p>
          </div>
          <SkyRename name={sky} onRename={(to) => onRename(sky, to)} />
          <ul className="divide-y divide-border">
            {groups.get(sky)!.map(({ id, title }) => (
              <li key={id} className="grid gap-2 py-3">
                <button type="button" disabled={disabled} className="min-h-9 min-w-0 text-left text-sm font-medium underline-offset-2 [overflow-wrap:anywhere] hover:underline"
                  onClick={() => onOpen(id)}>{title || 'Untitled Artifact'}</button>
                <SkyMove sky={sky} skies={skies} label={`Sky for ${title || 'Untitled Artifact'}`} onMove={(to) => onMove(id, to)} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
