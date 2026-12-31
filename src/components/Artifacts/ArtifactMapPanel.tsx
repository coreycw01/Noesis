'use client';

import Link from 'next/link';
import { ArrowLeft, Info, Pencil, Pin, PinOff, Plus, Share2 } from 'lucide-react';
import { useId, useState, type Ref } from 'react';
import { ArtifactRecordIcon } from '@/components/Artifacts/ArtifactRecordIcon';
import { SkyMove, SkyRename } from '@/components/Artifacts/ArtifactSkies';
import { Button } from '@/components/ui/button';
import type { ConstellationLayout } from '@/lib/artifact-constellations';
import { ARTIFACT_FIGURES, FIGURE_NAMES, FIGURE_PART_NAMES, type ArtifactFigureId } from '@/lib/artifact-figure';
import { litCount, toLight, artifactTitle, countOf, linksFrom, recordTitle, type MapArtifact, type MapRecord } from '@/lib/artifact-map-records';
import { artifactRecordKind, type ArtifactRecordType } from '@/lib/artifacts';
import { pathForNoesisRouteTarget } from '@/lib/noesis-routes';

const KINDS = Object.keys(FIGURE_PART_NAMES.owl) as ArtifactRecordType[];
const itemClass = 'flex min-h-9 w-full min-w-0 items-center gap-2 rounded-md px-1.5 py-1 text-left text-foreground [overflow-wrap:anywhere] hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring max-sm:min-h-11';

/* How to read a figure: the one in front of you, or all of them. */
function FigureKey({ figure }: { figure?: ArtifactFigureId }) {
  const figures = figure ? [figure] : ARTIFACT_FIGURES;
  return (
    <>
      <p>Each star is one record. The largest is the main one. A part that is connected grows longer and gains a band, and dotted lines join the two.</p>
      <table className="w-full table-fixed border-collapse text-xs">
        <caption className="sr-only">The part each kind of record becomes</caption>
        <thead><tr className="text-left text-foreground">
          <th scope="col" className="py-1 pr-1 font-medium">Record</th>
          {figures.map((id) => <th key={id} scope="col" className="py-1 pr-1 font-medium">{FIGURE_NAMES[id]}</th>)}
        </tr></thead>
        <tbody>{KINDS.map((kind) => (
          <tr key={kind} className="border-t border-border align-top">
            <th scope="row" className="py-1 pr-1 text-left font-normal text-foreground">{artifactRecordKind[kind]}</th>
            {figures.map((id) => <td key={id} className="py-1 pr-1">{FIGURE_PART_NAMES[id][kind]}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </>
  );
}

export type MapSelection =
  | { type: 'sky'; sky: ConstellationLayout }
  | { type: 'artifact'; artifact: MapArtifact }
  | { type: 'record'; artifact: MapArtifact; star: MapArtifact['shape']['stars'][number] };

/* The map's side panel, with the Atlas's classes and its phone sheet. */
export function ArtifactMapPanel({
  panel, heading, selection, artifacts, records, skies, reviewMode, disabled, loading, error, emptyText, open, onOpenChange,
  onArtifact, onRecord, onClear, onNew, onEdit, onShare, onTogglePin, onLoadMore, onMove, onRename,
}: {
  panel: Ref<HTMLElement>;
  /** The selection's heading, which takes focus when something is picked. */
  heading: Ref<HTMLHeadingElement>;
  selection?: MapSelection;
  artifacts: ReadonlyMap<string, MapArtifact>;
  records: ReadonlyMap<string, MapRecord>;
  skies: readonly string[];
  reviewMode: boolean;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  emptyText: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onArtifact: (id: string) => void;
  onRecord: (id: string, key: string) => void;
  onClear: () => void;
  onNew: () => void;
  onEdit: (id: string) => void;
  /** `opener` is the button that was pressed, which gets the keyboard back. */
  onShare: (id: string, opener: HTMLElement) => void;
  onTogglePin: (id: string) => void;
  onLoadMore?: () => void;
  onMove: (id: string, sky: string) => void;
  onRename: (from: string, to: string) => void;
}) {
  const [keyOpen, setKeyOpen] = useState(false);
  const keyId = useId();
  const name = !selection ? undefined : selection.type === 'sky' ? selection.sky.name
    : selection.type === 'artifact' ? artifactTitle(selection.artifact) : recordTitle(records, selection.star.key, selection.star.kind);
  const title = <h2 ref={heading} tabIndex={-1} className="noesis-artifact-map__heading outline-none [overflow-wrap:anywhere]">{name}</h2>;
  const top = (label: React.ReactNode) => (
    <div className="noesis-artifact-map__heading flex items-center justify-between gap-2">
      <span className="noesis-territory__eyebrow inline-flex items-center gap-1.5">{label}</span>
      <Button variant="ghost" size="sm" onClick={onClear}>Close</Button>
    </div>
  );

  return (
    <aside ref={panel} className="noesis-territory__panel" aria-label="Selection" data-open={open ? 'true' : 'false'} data-selection={selection?.type}>
      <button type="button" className="noesis-territory__handle" aria-expanded={open} onClick={() => onOpenChange(!open)}>
        <span>{name ?? 'Map key'}</span>
        <i aria-hidden="true">{open ? '▾' : '▴'}</i>
      </button>
      {error && <div className="noesis-territory__card"><p role="alert" className="text-destructive">{error}</p></div>}

      {!selection && (
        <div className="noesis-territory__card">
          <h2 ref={heading} tabIndex={-1} className="noesis-artifact-map__nothing noesis-territory__eyebrow outline-none">Nothing selected</h2>
          {loading ? <p role="status">Loading Artifacts…</p> : artifacts.size
            ? <p>Each constellation is an Artifact. Zoom in or pick one to see its figure, then closer to read its records. Nothing here is shared until you publish it.</p>
            : emptyText ? <p>{emptyText}</p> : null}
          <Button size="sm" className="justify-self-start" disabled={disabled || loading} onClick={onNew}><Plus className="size-4" aria-hidden="true" />New artifact</Button>
        </div>
      )}

      {selection?.type === 'sky' && (
        <div className="noesis-territory__card">
          {top('Sky')}
          {title}
          <p>{countOf(selection.sky.members.length, 'Artifact')} in this sky.</p>
          <ul>
            {selection.sky.members.map(({ id }) => {
              const artifact = artifacts.get(id);
              return artifact && <li key={id}><button type="button" className={itemClass} onClick={() => onArtifact(id)}>{artifactTitle(artifact)}</button></li>;
            })}
          </ul>
          <SkyRename key={selection.sky.name} name={selection.sky.name} onRename={(to) => onRename(selection.sky.name, to)} />
        </div>
      )}

      {selection?.type === 'artifact' && (() => {
        const { artifact } = selection;
        const { stars, figure } = artifact.shape;
        return (
          <div className="noesis-territory__card">
            {top('Artifact')}
            {title}
            <div className="noesis-artifact-map__about grid gap-2">
            <p>{FIGURE_NAMES[figure]} · {countOf(stars.length, 'record')} · {countOf(artifact.links.length, 'connection')}</p>
            {stars.length > 0 && <div className="noesis-artifact-lit"><i style={{ width: `${(1 - (artifact.shape.unlit?.size ?? 0) / stars.length) * 100}%` }} /><span>{litCount(artifact.shape) || 'Every part lit'}</span></div>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={disabled} onClick={() => onEdit(artifact.id)}><Pencil aria-hidden="true" />Edit</Button>
              <Button variant="outline" size="sm" aria-pressed={artifact.pinned} onClick={() => onTogglePin(artifact.id)}>
                {artifact.pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}{artifact.pinned ? 'Unpin' : 'Pin'}
              </Button>
              <Button variant="outline" size="sm" onClick={(event) => onShare(artifact.id, event.currentTarget)}><Share2 aria-hidden="true" />Share</Button>
            </div>
            </div>
            {stars.length ? (
              <ul aria-label="Records in this Artifact">
                {stars.map(({ key, kind }) => (
                  <li key={key}>
                    <button type="button" className={itemClass} onClick={() => onRecord(artifact.id, key)}>
                      <span className="shrink-0" style={{ color: 'var(--sky-ink)' }}><ArtifactRecordIcon kind={kind} /></span>
                      <span className="min-w-0 flex-1 leading-snug"><span className="noesis-artifact-map__record">{recordTitle(records, key, kind)}</span>
                        <span className="block text-xs text-muted-foreground"><span className="sr-only">{artifactRecordKind[kind]}, </span>{FIGURE_PART_NAMES[figure][kind]}</span>
                        {toLight(records.get(key)) && <span className="noesis-artifact-unlit">To light it, {toLight(records.get(key))}</span>}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p>No records yet. Edit it to add some.</p>}
            <SkyMove key={artifact.id} sky={artifact.constellation} skies={skies} onMove={(to) => onMove(artifact.id, to)} />
          </div>
        );
      })()}

      {selection?.type === 'record' && (() => {
        const { artifact, star } = selection;
        const record = records.get(star.key);
        const links = linksFrom(artifact, star.key);
        return (
          <div className="noesis-territory__card">
            {top(<><ArtifactRecordIcon kind={star.kind} />{artifactRecordKind[star.kind]}</>)}
            {title}
            {record ? record.text && <p className="whitespace-pre-line [overflow-wrap:anywhere]">{record.text}</p>
              : <p>This record is no longer in your collection. Edit the Artifact to remove it.</p>}
            {toLight(record) && <p className="noesis-artifact-unlit">Not lit yet. To light it, {toLight(record)}.</p>}
            <ul aria-label="Connections" className="grid gap-2">
              {links.map(({ id, other, kind, explanation }) => (
                <li key={id} className="border-t border-border pt-2">
                  <button type="button" className="text-left font-medium text-foreground underline-offset-2 [overflow-wrap:anywhere] hover:underline max-sm:min-h-11" onClick={() => onRecord(artifact.id, other)}>
                    <span aria-hidden="true">↔ </span><span className="sr-only">Connected to </span>{recordTitle(records, other, kind)}
                  </button>
                  <p className="[overflow-wrap:anywhere]">{explanation}</p>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              {record && <Button size="sm" asChild><Link href={pathForNoesisRouteTarget(record, { reviewMode })}>Open record</Link></Button>}
              <Button variant="outline" size="sm" onClick={() => onArtifact(artifact.id)}><ArrowLeft aria-hidden="true" />Back to Artifact</Button>
            </div>
          </div>
        );
      })()}

      {onLoadMore && <div className="noesis-territory__card"><Button variant="outline" size="sm" disabled={disabled} onClick={onLoadMore}>Load more Artifacts</Button></div>}
      <div>
        <button type="button" className="noesis-territory__keybutton" aria-expanded={keyOpen} aria-controls={keyId} onClick={() => setKeyOpen(!keyOpen)}>
          <Info className="size-4" aria-hidden="true" />
          <span>{keyOpen ? 'Hide the key' : 'What the figures mean'}</span>
        </button>
        {keyOpen && (
          <div id={keyId} className="noesis-territory__card mt-2">
            <span className="noesis-territory__eyebrow">What the figures mean</span>
            <FigureKey figure={selection && selection.type !== 'sky' ? selection.artifact.shape.figure : undefined} />
          </div>
        )}
      </div>
      {selection && <button type="button" className="noesis-territory__clear" onClick={onClear}>Clear selection</button>}
    </aside>
  );
}
