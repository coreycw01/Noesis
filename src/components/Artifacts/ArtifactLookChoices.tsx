'use client';

import { useId, useMemo } from 'react';
import { ArtifactFigure } from '@/components/Artifacts/ArtifactFigure';
import { Button } from '@/components/ui/button';
import { CLEARED_LOOK, suggestionReason } from '@/lib/artifact-editing';
import { ARTIFACT_FIGURES, artifactFigure, FIGURE_NAMES } from '@/lib/artifact-figure';
import { FIGURE_REACH } from '@/lib/artifact-map-fit';
import { recordTitle, type MapRecord } from '@/lib/artifact-map-records';
import { ARTIFACT_INKS, artifactRecordKey, type Artifact, type ArtifactLook } from '@/lib/artifacts';

type Look = { draft: Artifact; onChange: (change: Partial<ArtifactLook>) => void };
const BOX = `${-FIGURE_REACH} ${-FIGURE_REACH} ${FIGURE_REACH * 2} ${FIGURE_REACH * 2}`;

/* One setting: a row of choices, the first of them what you get by leaving it alone. */
function Choices<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T | undefined;
  options: readonly { value: T | undefined; label: string; mark: React.ReactNode }[];
  onChange: (value: T | undefined) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value ?? ''} className="noesis-artifact-choice">
            <input type="radio" name={name} className="sr-only" checked={value === option.value} onChange={() => onChange(option.value)} />
            {option.mark}{option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/* Which figure: each one drawn small from this Artifact's own records. */
export function ArtifactFigureChoice({ draft: { id, nodes, links, look }, onChange }: Look) {
  const name = useId();
  const shapes = useMemo(() => ARTIFACT_FIGURES.map((figure) => artifactFigure({ id, nodes, links, look: { ...look, figure } })), [id, nodes, links, look]);
  const drawn = useMemo(() => artifactFigure({ id, nodes, links, look }).figure, [id, nodes, links, look]);
  return (
    <fieldset className="noesis-artifact-editor__section">
      <legend className="sr-only">Figure</legend>
      <h3 aria-hidden="true">Figure</h3>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {shapes.map((shape) => (
          <label key={shape.figure} className="noesis-artifact-choice noesis-artifact-choice--figure noesis-artifact-ink"
            data-suggested={!look?.figure && shape.figure === drawn ? 'true' : undefined} style={{ ['--ink' as string]: shape.ink }}>
            <input type="radio" name={name} className="sr-only" checked={look?.figure === shape.figure} onChange={() => onChange({ figure: shape.figure })} />
            <svg viewBox={BOX} aria-hidden="true"><ArtifactFigure shape={{ ...shape, ink: 'currentColor' }} weight={1.9} /></svg>
            <span>{FIGURE_NAMES[shape.figure]}</span>
          </label>
        ))}
      </div>
      <label className="noesis-artifact-choice noesis-artifact-choice--row">
        <input type="radio" name={name} className="sr-only" checked={!look?.figure} onChange={() => onChange({ figure: undefined })} />
        <span className="font-medium">Suggested by your records</span>
        <span className="text-xs text-muted-foreground">{suggestionReason(nodes.map(({ record }) => record.type))}</span>
      </label>
    </fieldset>
  );
}

const LINES = { fine: 1, bold: 2.6 };
const lineMark = (width: number) => <svg viewBox="0 0 20 12" className="h-3 w-5" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" aria-hidden="true"><path d="M2 9Q10 0 18 6" /></svg>;
const frameMark = (paths: React.ReactNode) => <svg viewBox="0 0 16 20" className="h-5 w-4" fill="none" stroke="currentColor" aria-hidden="true">{paths}</svg>;

/* Ink, main star, line and frame. */
export function ArtifactLookChoices({ draft, records, onChange }: Look & { records: ReadonlyMap<string, MapRecord> }) {
  const id = useId();
  const { nodes, links, look } = draft;
  /* What the records would choose by themselves. */
  const natural = useMemo(() => artifactFigure({ id: '', nodes, links, look: undefined }), [nodes, links]);
  const connected = natural.stars.find(({ main }) => main);
  const keys = nodes.map(({ record }) => ({ key: artifactRecordKey(record), kind: record.type }));
  const chosen = keys.some(({ key }) => key === look?.mainStar) ? look?.mainStar : undefined;
  const any = Object.keys(CLEARED_LOOK).some((choice) => look?.[choice as keyof ArtifactLook] !== undefined);
  const swatch = (hex: string) => <span aria-hidden="true" className="noesis-artifact-choice__ink noesis-artifact-ink" style={{ ['--ink' as string]: hex }} />;
  return (
    <section className="noesis-artifact-editor__section" aria-labelledby={`${id}-heading`}>
      <h3 id={`${id}-heading`} tabIndex={-1} className="outline-none">Make it yours</h3>
      <Choices label="Ink" value={look?.ink} onChange={(ink) => onChange({ ink })} options={[
        { value: undefined, label: 'From your records', mark: swatch(natural.ink) },
        ...ARTIFACT_INKS.map((ink) => ({ value: ink.id, label: ink.label, mark: swatch(ink.hex) })),
      ]} />
      <label className="grid gap-1.5 text-sm">Main star
        <select aria-label="Main star" className="min-h-11 w-full min-w-0 rounded-[var(--button-radius)] border border-border bg-surface px-3 text-sm" value={chosen ?? ''}
          onChange={(event) => onChange({ mainStar: event.target.value || undefined })}>
          <option value="">Most connected{connected ? ` (${recordTitle(records, connected.key, connected.kind)})` : ''}</option>
          {keys.map(({ key, kind }) => <option key={key} value={key}>{recordTitle(records, key, kind)}</option>)}
        </select>
      </label>
      <Choices label="Line" value={look?.line === 'organic' ? 'organic' : undefined} onChange={(line) => onChange({ line })} options={[
        { value: undefined, label: 'Fine', mark: lineMark(LINES.fine) },
        { value: 'organic', label: 'Bold', mark: lineMark(LINES.bold) },
      ]} />
      <Choices label="Frame" value={look?.frame === 'plain' ? undefined : look?.frame} onChange={(frame) => onChange({ frame })} options={[
        { value: undefined, label: 'Plain', mark: frameMark(<rect x=".5" y=".5" width="15" height="19" strokeOpacity=".35" strokeDasharray="2 2" />) },
        { value: 'double', label: 'Double rule', mark: frameMark(<><rect x=".5" y=".5" width="15" height="19" /><rect x="3" y="3" width="10" height="14" /></>) },
        { value: 'ring', label: 'Ring', mark: frameMark(<circle cx="8" cy="10" r="7" />) },
      ]} />
      {any && <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => {
        onChange(CLEARED_LOOK);
        document.getElementById(`${id}-heading`)?.focus({ preventScroll: true });
      }}>Clear all my choices</Button>}
    </section>
  );
}
