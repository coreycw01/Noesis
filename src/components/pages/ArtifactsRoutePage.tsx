'use client';

import Link from 'next/link';
import { useId, useState, useSyncExternalStore } from 'react';
import { ConceptFilterPicker } from '@/components/shared/ConceptFilterPicker';
import { FilterToolbar, SortPill } from '@/components/shared/FilterToolbar';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  ARTIFACT_EXPLANATION_LIMIT, ARTIFACT_LINK_LIMIT, ARTIFACT_NODE_LIMIT, ARTIFACT_TITLE_LIMIT,
  artifactLinkKey, artifactRecordKey, artifactRecordKind, moveArtifactNode, newArtifactNode,
  prepareArtifactSave, removeArtifactNode, type Artifact, type ArtifactSource,
} from '@/lib/artifacts';
import { commitDemoChanges, demoSessionVersion, readDemoSession, subscribeDemoSession } from '@/lib/demo-session';
import { mergeSourceAnnotationRecords } from '@/lib/collection-integrity';
import { COLLECTION_SORT_OPTIONS, sortCollection, type CollectionOrder } from '@/lib/collection-sort';
import { pathForNoesisRouteTarget } from '@/lib/noesis-routes';
import { allQuestions } from '@/lib/readex';
import { normalizeSearchText, searchMatches } from '@/lib/search';
import type { AnnotationRecord, Concept, Draft, Media, Practice, Question, VaultEntry } from '@/lib/types';

const selectClass = 'min-h-11 w-full rounded-md border border-input bg-background px-2 text-sm';
const movement = [
  { label: 'Left', dx: -4, dy: 0 }, { label: 'Up', dx: 0, dy: -4 },
  { label: 'Down', dx: 0, dy: 4 }, { label: 'Right', dx: 4, dy: 0 },
];

type PickerRecord = ArtifactSource & { concepts: readonly string[]; date?: string; searchText?: readonly (string | undefined)[] };

function artifactSources({ concepts, questions, vault, drafts, practices, media }: {
  concepts: Concept[]; questions: Question[]; vault: VaultEntry[]; drafts: Draft[]; practices: Practice[]; media: Media[];
}): PickerRecord[] {
  const conceptById = new Map(concepts.map(({ id, name }) => [id, name]));
  const labels = (ids: string[] = [], tags: string[] = []) => [
    ...ids.flatMap((id) => conceptById.get(id) || []),
    ...tags,
  ];
  return [
    ...concepts.map(({ id, name, description, aliases, dateUpdated, dateCreated }) => ({ id, title: name, type: 'concept', view: 'concepts', concepts: [name], searchText: [description, ...aliases ?? []], date: dateUpdated || dateCreated } as const)),
    ...allQuestions(media, questions).map(({ id, text, answer, conceptIds, dateUpdated, dateCreated }) => ({ id, title: text, type: 'inquiry', view: 'questions', concepts: labels(conceptIds), searchText: [answer], date: dateUpdated || dateCreated } as const)),
    ...vault.map(({ id, title, statement, conceptIds, tags, dateUpdated }) => ({ id, title, type: 'position', view: 'vault', concepts: labels(conceptIds, tags), searchText: [statement], date: dateUpdated } as const)),
    ...drafts.map(({ id, title, conceptIds, conceptTags, dateUpdated }) => ({ id, title, type: 'work', view: 'writing', concepts: labels(conceptIds, conceptTags), date: dateUpdated } as const)),
    ...practices.map(({ id, title, description, conceptIds, conceptTags, dateUpdated }) => ({ id, title, type: 'practice', view: 'labs', concepts: labels(conceptIds, conceptTags), searchText: [description], date: dateUpdated } as const)),
    ...media.map(({ id, title, creator, conceptIds, tags, dateUpdated, dateAdded }) => ({ id, title, type: 'source', view: 'library', concepts: labels(conceptIds, tags), searchText: [creator], date: dateUpdated || dateAdded } as const)),
    ...media.flatMap(({ id: annotationSourceId, title: sourceTitle, annotations }) => (annotations ?? []).map(({ id, text, date, conceptTags }) => ({
      id, annotationSourceId, title: text?.slice(0, 100) || 'Annotation', type: 'annotation', view: 'annotations', concepts: labels(undefined, conceptTags), searchText: [text, sourceTitle], date,
    } as const))),
  ];
}

function ArtifactRecordPicker({ available, onAdd }: {
  available: PickerRecord[];
  onAdd: (record: PickerRecord) => void;
}) {
  const group = useId();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<PickerRecord['type'] | 'all'>('all');
  const [concept, setConcept] = useState('all');
  const [order, setOrder] = useState<CollectionOrder>('name');
  const [candidate, setCandidate] = useState('');
  const concepts = [...new Map(available.flatMap((record) => record.concepts.map((name) => [normalizeSearchText(name), name] as const))).values()]
    .filter(Boolean).sort((a, b) => a.localeCompare(b));
  const matches = available.filter((record) => (kind === 'all' || record.type === kind)
    && (concept === 'all' || record.concepts.some((name) => normalizeSearchText(name) === normalizeSearchText(concept)))
    && searchMatches(query, [record.title, artifactRecordKind[record.type], ...record.concepts, ...record.searchText ?? []].map((value) => ({ value }))));
  const sorted = sortCollection(matches, order, ({ title }) => title, ({ date }) => date);
  const choice = matches.find((record) => artifactRecordKey(record) === candidate);

  return (
    <section className="max-w-3xl space-y-2" aria-labelledby={`${group}-heading`}>
      <h2 id={`${group}-heading`} className="text-sm font-semibold">Collection records</h2>
      <FilterToolbar search={query} onSearchChange={setQuery} searchLabel="Search Collection records" searchPlaceholder="Search Collection records…"
        resultCount={matches.length} resultLabel={matches.length === 1 ? 'record' : 'records'}
        sortControl={<SortPill label="Sort Collection records" value={order} options={COLLECTION_SORT_OPTIONS} onChange={setOrder} />}
        activeFilters={[
          ...(kind === 'all' ? [] : [{ id: 'kind', label: artifactRecordKind[kind], onRemove: () => setKind('all') }]),
          ...(concept === 'all' ? [] : [{ id: 'concept', label: `Concept: ${concept}`, onRemove: () => setConcept('all') }]),
        ]}
        clearDisabled={kind === 'all' && concept === 'all'}
        onClear={() => { setQuery(''); setKind('all'); setConcept('all'); setCandidate(''); }}>
        <Select value={kind} onValueChange={(value) => setKind(value as typeof kind)}>
          <SelectTrigger aria-label="Record type" className="h-9 rounded-full bg-card"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All record types</SelectItem>
            {Object.entries(artifactRecordKind).map(([type, label]) => <SelectItem key={type} value={type}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
        <ConceptFilterPicker value={concept} options={concepts} onChange={setConcept} label="Filter records by concept" />
      </FilterToolbar>
      <fieldset className="min-w-0">
        <legend className="sr-only">Matching Collection records</legend>
        {sorted.length ? (
          <div className="max-h-52 overflow-y-auto overscroll-contain rounded-lg border border-border px-1 py-1">
            {sorted.map((record) => {
              const key = artifactRecordKey(record);
              return (
                <label key={key} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 hover:bg-muted has-[:checked]:bg-muted">
                  <input type="radio" name={group} className="shrink-0 accent-primary" checked={choice === record} onChange={() => setCandidate(key)} />
                  <span className="min-w-0 flex-1 break-words text-sm">{record.title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{artifactRecordKind[record.type]}</span>
                </label>
              );
            })}
          </div>
        ) : <p role="status" className="py-2 text-sm text-muted-foreground">{available.length ? 'No records match this search.' : 'There are no more Collection records to add.'}</p>}
      </fieldset>
      <Button type="button" variant="secondary" disabled={!choice} onClick={() => {
        if (!choice) return;
        onAdd(choice);
        setCandidate('');
      }}>Add record</Button>
    </section>
  );
}

export function ArtifactsRoutePage({ uid, demo }: { uid: string; demo: boolean }) {
  return demo ? <DemoArtifacts uid={uid} /> : (
    <div className="noesis-page noesis-gutter">
      <PageHeader title="Artifacts" description="Open the local demo to try the Artifact builder." />
    </div>
  );
}

function DemoArtifacts({ uid }: { uid: string }) {
  useSyncExternalStore(subscribeDemoSession, demoSessionVersion, () => 0);
  const workspace = readDemoSession(uid);
  const media = mergeSourceAnnotationRecords(workspace.media, (workspace.annotations ?? []) as AnnotationRecord[]);
  const records = new Map(artifactSources({ ...workspace, media }).map((record) => [artifactRecordKey(record), record]));
  const [draft, setDraft] = useState<Artifact | null>(null);

  return (
    <div className="noesis-page noesis-gutter">
      <PageHeader title="Artifacts" keepMobileTitle description="Compose a private constellation from your demo records." />
      {draft ? <ArtifactEditor key={draft.id} initial={draft} records={records} onBack={() => setDraft(null)} onSave={(artifact) => {
        const path = `users/${uid}/artifacts/${artifact.id}`;
        const updated = prepareArtifactSave(artifact, new Date().toISOString());
        commitDemoChanges(uid, [{ path, operation: artifact.dateCreated ? 'update' : 'create', data: updated }]);
        return updated;
      }} /> : (
        <div className="space-y-4 pb-8">
          <Button onClick={() => setDraft({ id: crypto.randomUUID(), title: '', nodes: [], links: [], dateCreated: '', dateUpdated: '' })}>New Artifact</Button>
          {workspace.artifacts.length ? (
            <ul aria-label="Saved Artifacts" className="grid gap-3 sm:grid-cols-2">
              {[...workspace.artifacts].sort((a, b) => b.dateUpdated.localeCompare(a.dateUpdated)).map((artifact) => (
                <li key={artifact.id} className="min-w-0 rounded-lg border border-border bg-card p-3">
                  <Button variant="ghost" className="h-auto min-h-11 max-w-full whitespace-normal break-words text-left" onClick={() => setDraft(artifact)}>{artifact.title}</Button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Your saved drafts will appear here.</p>}
        </div>
      )}
    </div>
  );
}

function ArtifactEditor({ initial, records, onBack, onSave }: {
  initial: Artifact;
  records: ReadonlyMap<string, PickerRecord>;
  onBack: () => void;
  onSave: (artifact: Artifact) => Artifact;
}) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [selected, setSelected] = useState('');
  const [linkTarget, setLinkTarget] = useState('');
  const [explanation, setExplanation] = useState('');
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();
  const nodes = new Map(draft.nodes.map((node) => [artifactRecordKey(node.record), node]));
  const available = [...records].filter(([key]) => !nodes.has(key)).map(([, record]) => record);
  const selectedNode = nodes.get(selected);
  const selectedRecord = records.get(selected);
  const existingLinks = new Set(draft.links.map(artifactLinkKey));
  const targetChoices = [...nodes.keys()].filter((key) => key !== selected && records.has(key)
    && !existingLinks.has(artifactLinkKey({ from: selected, to: key })));
  const labelFor = (key: string) => records.get(key)?.title || `Unavailable ${artifactRecordKind[nodes.get(key)!.record.type]}`;
  const edit = (next: Artifact) => { setDraft(next); setStatus(undefined); };
  const selectNode = (key: string) => { setSelected(key); setLinkTarget(''); setExplanation(''); };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => {
          if (draft === saved || window.confirm('Close this Artifact and discard unsaved changes?')) onBack();
        }}>Back to Artifacts</Button>
        <Button onClick={() => {
          try {
            const artifact = onSave(draft);
            setDraft(artifact);
            setSaved(artifact);
            setStatus({ text: 'Artifact saved.' });
          } catch (error) {
            setStatus({ text: error instanceof Error ? error.message : 'Unable to save this Artifact.', error: true });
          }
        }}>Save Artifact</Button>
      </div>
      {status && <p role={status.error ? 'alert' : 'status'} className="text-sm">{status.text}</p>}
      <label className="grid max-w-lg gap-1.5 text-sm font-medium">Artifact name
        <Input value={draft.title} maxLength={ARTIFACT_TITLE_LIMIT} onChange={(event) => edit({ ...draft, title: event.target.value })} />
      </label>
      {nodes.size < ARTIFACT_NODE_LIMIT ? (
        <ArtifactRecordPicker available={available} onAdd={(record) => {
          edit({ ...draft, nodes: [...draft.nodes, newArtifactNode(record, draft.nodes)] });
          selectNode(artifactRecordKey(record));
        }} />
      ) : <p className="text-sm text-muted-foreground">This Artifact has reached its {ARTIFACT_NODE_LIMIT}-record limit.</p>}

      {nodes.size > 0 && <>
        <section className="min-w-0 space-y-2" aria-labelledby="artifact-constellation-heading">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="artifact-constellation-heading" className="mr-auto text-lg font-semibold">Constellation</h2>
            <Button variant="outline" size="sm" disabled={zoom === 1} onClick={() => setZoom(zoom - 0.25)}>Zoom out</Button>
            <Button variant="outline" size="sm" disabled={zoom === 2} onClick={() => setZoom(zoom + 0.25)}>Zoom in</Button>
          </div>
          <div className="h-72 overflow-auto rounded-lg border border-border bg-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:h-96" role="region" aria-label="Scrollable constellation" tabIndex={0}>
            <div className="relative" style={{ width: `max(${zoom * 100}%, ${36 * zoom}rem)`, height: `${zoom * 100}%` }}>
              <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full text-muted-foreground" viewBox="0 0 100 100" preserveAspectRatio="none">
                {draft.links.map(({ id, from, to }) => {
                  if (!records.has(from) || !records.has(to)) return null;
                  const a = nodes.get(from)?.position;
                  const b = nodes.get(to)?.position;
                  return a && b && <line key={id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />;
                })}
              </svg>
              {[...nodes].map(([key, { position }]) => records.has(key) && (
                <Button key={key} title={labelFor(key)} variant={key === selected ? 'default' : 'outline'} aria-pressed={key === selected}
                  className="absolute h-10 max-w-[19%] -translate-x-1/2 -translate-y-1/2 px-2"
                  style={{ left: `${position.x}%`, top: `${position.y}%` }} onClick={() => selectNode(key)}>
                  <span className="truncate">{labelFor(key)}</span>
                </Button>
              ))}
            </div>
          </div>
        </section>
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="min-w-0 space-y-3 rounded-lg border border-border p-4" aria-labelledby="artifact-records-heading">
            <h2 id="artifact-records-heading" className="font-semibold">Selected records</h2>
            <ul className="space-y-1">
              {[...nodes].map(([key, node]) => (
                <li key={key}>
                  <Button variant="ghost" className="h-auto min-h-11 max-w-full whitespace-normal text-left [overflow-wrap:anywhere]" aria-pressed={key === selected} onClick={() => selectNode(key)}>
                    {records.has(key) ? `${artifactRecordKind[node.record.type]} · ${labelFor(key)}` : labelFor(key)}
                  </Button>
                </li>
              ))}
            </ul>
            {selectedNode && <>
              {selectedRecord ? <>
                <Link href={pathForNoesisRouteTarget(selectedRecord, { reviewMode: true })} className="text-sm underline" onClick={(event) => {
                  if (draft !== saved && !window.confirm('Open this record and discard unsaved changes?')) event.preventDefault();
                }}>Open {selectedRecord.title}</Link>
                <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`Move ${selectedRecord.title}`}>
                  {movement.map(({ label, dx, dy }) => (
                    <Button key={label} variant="outline" onClick={() => edit({ ...draft, nodes: draft.nodes.map((node) => node === selectedNode ? moveArtifactNode(node, dx, dy) : node) })}>{label}</Button>
                  ))}
                </div>
                <output className="sr-only">{selectedRecord.title} is {Math.round(selectedNode.position.x)}% from the left and {Math.round(selectedNode.position.y)}% from the top.</output>
              </> : <p className="text-sm text-muted-foreground">This record is no longer available. Remove it from the draft to remove its connections.</p>}
              <Button variant="ghost" onClick={() => { edit(removeArtifactNode(draft, selected)); selectNode(''); }}>Remove selected record</Button>
            </>}
          </section>
          <section className="min-w-0 space-y-3 rounded-lg border border-border p-4" aria-labelledby="artifact-links-heading">
            <h2 id="artifact-links-heading" className="font-semibold">Connections</h2>
            {selectedRecord && targetChoices.length > 0 && draft.links.length < ARTIFACT_LINK_LIMIT && <>
              <label className="grid gap-1.5 text-sm font-medium">Connect {selectedRecord.title} to
                <select className={selectClass} value={linkTarget} onChange={(event) => setLinkTarget(event.target.value)}>
                  <option value="">Choose a record</option>
                  {targetChoices.map((key) => <option key={key} value={key}>{labelFor(key)}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Connection explanation
                <Textarea value={explanation} maxLength={ARTIFACT_EXPLANATION_LIMIT} onChange={(event) => setExplanation(event.target.value)} />
              </label>
              <Button variant="secondary" disabled={!linkTarget || !explanation.trim()} onClick={() => {
                edit({ ...draft, links: [...draft.links, { id: crypto.randomUUID(), from: selected, to: linkTarget, explanation: explanation.trim() }] });
                setLinkTarget('');
                setExplanation('');
              }}>Add connection</Button>
            </>}
            {draft.links.length ? <ul className="divide-y divide-border">
              {draft.links.map(({ id, from, to, explanation }) => (
                <li key={id} className="space-y-1 break-words py-2 text-sm">
                  <p className="font-medium">{labelFor(from)} ↔ {labelFor(to)}</p>
                  <Textarea aria-label={`Explanation for ${labelFor(from)} and ${labelFor(to)}`} rows={2} value={explanation} maxLength={ARTIFACT_EXPLANATION_LIMIT}
                    onChange={(event) => edit({ ...draft, links: draft.links.map((link) => link.id === id ? { ...link, explanation: event.target.value } : link) })} />
                  <Button variant="ghost" size="sm" aria-label={`Remove connection between ${labelFor(from)} and ${labelFor(to)}`} onClick={() => edit({ ...draft, links: draft.links.filter((link) => link.id !== id) })}>Remove connection</Button>
                </li>
              ))}
            </ul> : <p className="text-sm text-muted-foreground">Select a record to connect it to another.</p>}
          </section>
        </div>
      </>}
    </div>
  );
}
