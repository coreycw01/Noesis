'use client';

import { useId, useMemo, useState } from 'react';
import { ArtifactRecordIcon } from '@/components/Artifacts/ArtifactRecordIcon';
import { ConceptFilterPicker } from '@/components/shared/ConceptFilterPicker';
import { FilterToolbar, SortPill } from '@/components/shared/FilterToolbar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { oneFigurePart } from '@/lib/artifact-editing';
import type { ArtifactFigureId } from '@/lib/artifact-figure';
import { toLight, type MapRecord } from '@/lib/artifact-map-records';
import { ARTIFACT_NODE_LIMIT, artifactRecordKey, artifactRecordKind } from '@/lib/artifacts';
import { COLLECTION_SORT_OPTIONS, sortCollection, type CollectionOrder } from '@/lib/collection-sort';
import { normalizeSearchText, searchMatches } from '@/lib/search';

export type PickerRecord = MapRecord & { concepts: readonly string[]; date?: string; searchText?: readonly (string | undefined)[] };

/* The collection, with a tick for each record in the Artifact. A row stays
   where it is when it is ticked, and says which part of the figure it grows. */
export function ArtifactRecordPicker({ records, inside, figure, onToggle }: {
  records: ReadonlyMap<string, PickerRecord>;
  /** The keys of the records in the Artifact. */
  inside: ReadonlySet<string>;
  figure: ArtifactFigureId;
  onToggle: (record: PickerRecord, add: boolean) => void;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<PickerRecord['type'] | 'all'>('all');
  const [concept, setConcept] = useState('all');
  const [order, setOrder] = useState<CollectionOrder>('name');
  const all = useMemo(() => [...records.values()], [records]);
  const concepts = useMemo(() => [...new Map(all.flatMap((record) => record.concepts.map((name) => [normalizeSearchText(name), name] as const))).values()]
    .filter(Boolean).sort((a, b) => a.localeCompare(b)), [all]);
  const matches = useMemo(() => sortCollection(all.filter((record) => (kind === 'all' || record.type === kind)
    && (concept === 'all' || record.concepts.some((name) => normalizeSearchText(name) === normalizeSearchText(concept)))
    && searchMatches(query, [record.title, artifactRecordKind[record.type], ...record.concepts, ...record.searchText ?? []].map((value) => ({ value })))),
  order, ({ title }) => title, ({ date }) => date), [all, kind, concept, query, order]);
  const full = inside.size >= ARTIFACT_NODE_LIMIT;
  /* A collection can hold hundreds of records, so the list is one Tab stop and
     the arrow keys move inside it. */
  const [current, setCurrent] = useState('');
  const open = matches.map(artifactRecordKey).filter((key) => !full || inside.has(key));
  const stop = open.includes(current) ? current : open[0];
  const move = (event: React.KeyboardEvent<HTMLUListElement>) => {
    const boxes = [...event.currentTarget.querySelectorAll<HTMLInputElement>('input:enabled')];
    const at = boxes.indexOf(event.target as HTMLInputElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: boxes.length - 1 }[event.key];
    if (next === undefined || at < 0) return;
    event.preventDefault();
    boxes[Math.max(0, Math.min(boxes.length - 1, next))].focus();
  };

  return (
    <section className="noesis-artifact-editor__section" aria-labelledby={`${id}-heading`}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={`${id}-heading`}>Add records</h3>
        <span className="text-xs tabular-nums text-muted-foreground">{inside.size} of {ARTIFACT_NODE_LIMIT}</span>
      </div>
      <FilterToolbar className="static mb-0 !border-0 !bg-transparent !p-0 !shadow-none backdrop-blur-none md:mb-0" search={query} onSearchChange={setQuery}
        searchLabel="Search your collection" searchPlaceholder="Search your collection…"
        sortControl={<SortPill label="Sort records" value={order} options={COLLECTION_SORT_OPTIONS} onChange={setOrder} />}
        activeFilters={[
          ...(kind === 'all' ? [] : [{ id: 'kind', label: artifactRecordKind[kind], onRemove: () => setKind('all') }]),
          ...(concept === 'all' ? [] : [{ id: 'concept', label: `Concept: ${concept}`, onRemove: () => setConcept('all') }]),
        ]}>
        <Select value={kind} onValueChange={(value) => setKind(value as typeof kind)}>
          <SelectTrigger aria-label="Record type" className="h-9 rounded-full bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All record types</SelectItem>
            {Object.entries(artifactRecordKind).map(([type, label]) => <SelectItem key={type} value={type}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <ConceptFilterPicker value={concept} options={concepts} onChange={setConcept} label="Filter records by concept" />
      </FilterToolbar>
      <p id={`${id}-limit`} role="status" className="text-sm text-muted-foreground empty:sr-only">
        {full ? `This Artifact is full at ${ARTIFACT_NODE_LIMIT} records. Remove one to add another.` : ''}
      </p>
      <p role="status" className="text-sm text-muted-foreground empty:sr-only">
        {matches.length ? '' : all.length ? 'No records match this search.' : 'Your collection has no records yet.'}
      </p>
      {matches.length > 0 && (
        <ul aria-label="Records in your collection. Use the arrow keys to move." className="noesis-artifact-editor__picker" onKeyDown={move}>
          {matches.map((record) => {
            const key = artifactRecordKey(record);
            const added = inside.has(key);
            return (
              <li key={key}>
                <label>
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={added} disabled={full && !added}
                    tabIndex={key === stop ? 0 : -1} onFocus={() => setCurrent(key)}
                    aria-describedby={full && !added ? `${id}-limit` : undefined} onChange={(event) => onToggle(record, event.target.checked)} />
                  <span className="shrink-0 text-muted-foreground"><ArtifactRecordIcon kind={record.type} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block [overflow-wrap:anywhere]">{record.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {artifactRecordKind[record.type]} · {added ? 'Is' : 'Adds'} {oneFigurePart(figure, record.type)}
                    </span>
                    {toLight(record) && <span className="noesis-artifact-unlit">To light it, {toLight(record)}</span>}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
