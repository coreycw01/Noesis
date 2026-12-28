import { memo, useLayoutEffect, useRef } from 'react';
import { ArtifactRecordIcon } from '@/components/Artifacts/ArtifactRecordIcon';
import { cardKey, type MapMarks } from '@/components/Artifacts/use-map-labels';
import type { FigureStar } from '@/lib/artifact-figure';
import { linksFrom, recordTitle, type MapArtifact, type MapRecord } from '@/lib/artifact-map-records';
import { artifactRecordKind } from '@/lib/artifacts';

const spaced = (lines: readonly string[]) => lines.map((line, index) => <span key={index}>{line}</span>);

function RecordCard({ artifact, star, records, selected }: { artifact: MapArtifact; star: FigureStar; records: ReadonlyMap<string, MapRecord>; selected: boolean }) {
  const record = records.get(star.key);
  const links = linksFrom(artifact, star.key);
  const shown = links.slice(0, 1);
  return (
    <>
      <span className="noesis-artifact-map__kind"><ArtifactRecordIcon kind={star.kind} size={12} />{artifactRecordKind[star.kind]}</span>
      <strong>{recordTitle(records, star.key, star.kind)}</strong>
      {record ? record.text && <p>{record.text}</p> : <p>This record is no longer in your collection.</p>}
      {shown.map(({ id, other, kind, explanation }) => (
        <div key={id}><b>↔ {recordTitle(records, other, kind)}</b><p>{explanation}</p></div>
      ))}
      {links.length > shown.length && <small>+{links.length - shown.length} more</small>}
    </>
  );
}

/* Everything written on the map: icons, names and record cards. Clicks are read
   from the data attributes by the map itself. The side panel lists the same
   records for the keyboard and screen readers, so none of these take focus. */
export const ArtifactMapMarks = memo(function ArtifactMapMarks({ marks, artifacts, records, detail, cardFade, focusedSky, onMeasure }: {
  marks: MapMarks;
  artifacts: ReadonlyMap<string, MapArtifact>;
  records: ReadonlyMap<string, MapRecord>;
  detail: number;
  cardFade: number;
  focusedSky: string;
  onMeasure: (heights: [string, number][]) => void;
}) {
  const bench = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!marks.unmeasured.length || !bench.current) return;
    onMeasure([...bench.current.children].map((card) => [(card as HTMLElement).dataset.key!, (card as HTMLElement).offsetHeight]));
  }, [marks.unmeasured, onMeasure]);
  const ink = (id: string) => ({ ['--ink' as string]: artifacts.get(id)?.shape.ink });
  const named = Math.max(0, Math.min(1, (detail - 0.55) * 2.5));

  return (
    <>
      {marks.skies.map(({ name, text, count, short, left, top, width }) => (
        <button key={name} type="button" className="noesis-artifact-map__sky" data-sky={name} aria-pressed={focusedSky === name}
          aria-label={`${name} sky, ${count} ${count === 1 ? 'Artifact' : 'Artifacts'}`} style={{ left, top, width, opacity: 1 - detail }}>
          {text}{!short && <small>{count}</small>}
        </button>
      ))}
      {marks.titles.map(({ id, lines, count, left, top, width }) => (
        <span key={id} className="noesis-artifact-map__title" aria-hidden="true" data-artifact={id} style={{ left, top, width }}>{spaced(lines)}{count && <small>{count}</small>}</span>
      ))}
      {marks.icons.map(({ id, star, left, top, size, selected, quiet, missing, label }) => (
        <span key={`${id}|${star.key}`} className="noesis-artifact-map__icon" aria-hidden="true" title={label}
          data-artifact={id} data-star={star.key} data-main={star.main ? 'true' : undefined} data-selected={selected ? 'true' : undefined}
          data-quiet={quiet ? 'true' : undefined} data-missing={missing ? 'true' : undefined} data-dot={size < 13 ? 'true' : undefined}
          style={{ left, top, width: size, height: size, opacity: quiet ? detail * 0.45 : detail, ...ink(id) }}>
          {size >= 13 && <ArtifactRecordIcon kind={star.kind} size={Math.round(size * 0.54)} />}
        </span>
      ))}
      {marks.names.map(({ id, star, lines, left, top, width, selected }) => (
        <span key={`${id}|${star}`} className="noesis-artifact-map__name" aria-hidden="true" data-artifact={id} data-star={star} data-selected={selected ? 'true' : undefined}
          style={{ left, top, width: width + 1, opacity: named }}>{spaced(lines)}</span>
      ))}
      {marks.cards.map(({ id, star, left, top, selected }) => {
        const artifact = artifacts.get(id);
        return artifact && (
          <div key={`${id}|${star.key}`} className="noesis-artifact-map__card" aria-hidden="true" data-artifact={id} data-star={star.key} data-selected={selected ? 'true' : undefined}
            style={{ left, top, opacity: cardFade, ...ink(id) }}>
            <RecordCard artifact={artifact} star={star} records={records} selected={selected} />
          </div>
        );
      })}
      {marks.unmeasured.length > 0 && (
        <div ref={bench} className="noesis-artifact-map__bench" aria-hidden="true">
          {marks.unmeasured.map(({ id, star, selected }) => {
            const artifact = artifacts.get(id);
            return artifact && (
              <div key={`${id}|${star.key}`} data-key={cardKey(id, star.key, selected)} className="noesis-artifact-map__card" data-selected={selected ? 'true' : undefined}>
                <RecordCard artifact={artifact} star={star} records={records} selected={selected} />
              </div>
            );
          })}
        </div>
      )}
    </>
  );
});
