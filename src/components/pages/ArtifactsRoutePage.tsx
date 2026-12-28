'use client';

import Link from 'next/link';
import { History, Plus, Share2 } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArtifactConnections } from '@/components/Artifacts/ArtifactConnections';
import { ArtifactShelf } from '@/components/Artifacts/ArtifactShelf';
import { ArtifactSkies } from '@/components/Artifacts/ArtifactSkies';
import { ArtifactSky } from '@/components/Artifacts/ArtifactSky';
import { MapPageFrame, MapPageMap, MapPageScroll } from '@/components/shared/MapPageFrame';
import { ArtifactSigilFigure, PLATE_INK } from '@/components/Artifacts/ArtifactSigil';
import { ConceptFilterPicker } from '@/components/shared/ConceptFilterPicker';
import { FilterToolbar, SortPill } from '@/components/shared/FilterToolbar';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  ARTIFACT_BASE_SHAPES, ARTIFACT_EXPLANATION_LIMIT, ARTIFACT_FIELD, ARTIFACT_INKS, ARTIFACT_LAYOUTS,
  ARTIFACT_LINK_LIMIT, ARTIFACT_NODE_LIMIT, ARTIFACT_RING_LIMIT, ARTIFACT_TITLE_LIMIT, ARTIFACT_ZOOM_MAX,
  ARTIFACT_ZOOM_MIN, clampArtifactZoom,
  artifactLinkKey, artifactRecordKey, artifactRecordKind, balanceCrescentNodes, clampArtifactPosition, layoutArtifactNodes,
  demoArtifactData, moveArtifactNode, newArtifactNode, prepareArtifactSave, removeArtifactNode,
  type Artifact, type ArtifactCrescentMode, type ArtifactLayout, type ArtifactLook, type ArtifactSource,
} from '@/lib/artifacts';
import { figureOf, type MapArtifact, type MapRecord } from '@/lib/artifact-map-records';
import { artifactSigil } from '@/lib/artifact-sigil';
import { ARTIFACT_PIN_KEY, readArtifactPins, toggleArtifactPin } from '@/lib/artifact-pins';
import { commitDemoChanges, readDemoSession } from '@/lib/demo-session';
import { requestDemoProduct } from '@/lib/demo-product-client';
import { COLLECTION_SORT_OPTIONS, sortCollection, type CollectionOrder } from '@/lib/collection-sort';
import { pathForNoesisRouteTarget, type NoesisView } from '@/lib/noesis-routes';
import { allQuestions, conceptKey } from '@/lib/readex';
import { conceptRegionNames, regionNamesForText } from '@/components/Atlas/atlas-diagnostics';
import { constellationOf, emptyConstellationChoices, moveToConstellation, parseConstellationChoices, renameConstellation, suggestConstellation, type ConstellationChoices } from '@/lib/artifact-constellations';
import { normalizeSearchText, searchMatches } from '@/lib/search';
import { BEFORE_LEAVING_EVENT, type LeaveRequest } from '@/lib/leave-guard';
import type { Concept, Draft, Media, Practice, Question, VaultEntry } from '@/lib/types';

const selectClass = 'min-h-11 w-full rounded-md border border-input bg-background px-2 text-sm';

/* A record keeps the stage colour of the page it lives on, so a Position is the
   same rust in a constellation as it is in the Vault. */
const artifactTone: Record<string, string> = {
  concept: 'hsl(var(--stage-outline))',
  inquiry: 'hsl(var(--stage-examine))',
  position: 'hsl(var(--stage-claim))',
  practice: 'hsl(var(--stage-act))',
  work: 'hsl(var(--stage-more))',
  source: 'hsl(var(--stage-encounter))',
  annotation: 'hsl(var(--stage-encounter))',
};
const toneFor = (type?: string) => artifactTone[type ?? ''] ?? 'hsl(var(--stage-more))';

/* A constellation is drawn in one warm light, the way Corey's design
   conversation draws it: gold on near-black. Record colour stays in the lists
   beside the canvas, where it tells one kind of record from another. */
const starlight = '#d2ba86';

/* A fixed sky. Deterministic so the stars do not jump between renders, and
   drawn behind the records rather than generated per node. */
const sky = Array.from({ length: 54 }, (_, index) => {
  const across = Math.sin((index + 1) * 12.9898) * 43758.5453;
  const down = Math.sin((index + 1) * 78.233) * 12543.123;
  return {
    x: (across - Math.floor(across)) * 100,
    y: (down - Math.floor(down)) * 100,
    r: 0.08 + (index % 5) * 0.05,
    o: 0.2 + (index % 7) * 0.05,
  };
});
const movement = [
  { label: 'Left', dx: -4, dy: 0 }, { label: 'Up', dx: 0, dy: -4 },
  { label: 'Down', dx: 0, dy: 4 }, { label: 'Right', dx: 4, dy: 0 },
];

type PickerRecord = MapRecord & { concepts: readonly string[]; date?: string; searchText?: readonly (string | undefined)[] };

/* A Work may hold formatted writing; the map shows its words. */
const plainText = (value = '') => value.replace(/<\/(p|div|h\d|li|blockquote)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

function artifactSources({ concepts, questions, vault, drafts, practices, media }: {
  concepts: Concept[]; questions: Question[]; vault: VaultEntry[]; drafts: Draft[]; practices: Practice[]; media: Media[];
}): PickerRecord[] {
  const conceptById = new Map(concepts.map(({ id, name }) => [id, name]));
  const labels = (ids: string[] = [], tags: string[] = []) => [
    ...ids.flatMap((id) => conceptById.get(id) || []),
    ...tags,
  ];
  return [
    ...concepts.map(({ id, name, description, aliases, dateUpdated, dateCreated }) => ({ id, title: name, text: description, type: 'concept', view: 'concepts', concepts: [name], searchText: [description, ...aliases ?? []], date: dateUpdated || dateCreated } as const)),
    ...allQuestions(media, questions).map(({ id, text, answer, conceptIds, dateUpdated, dateCreated }) => ({ id, title: text, text: answer, type: 'inquiry', view: 'questions', concepts: labels(conceptIds), searchText: [answer], date: dateUpdated || dateCreated } as const)),
    ...vault.map(({ id, title, statement, conceptIds, tags, dateUpdated }) => ({ id, title, text: statement, type: 'position', view: 'vault', concepts: labels(conceptIds, tags), searchText: [statement], date: dateUpdated } as const)),
    ...drafts.map(({ id, title, body, conceptIds, conceptTags, dateUpdated }) => ({ id, title, text: plainText(body), type: 'work', view: 'writing', concepts: labels(conceptIds, conceptTags), date: dateUpdated } as const)),
    ...practices.map(({ id, title, description, conceptIds, conceptTags, dateUpdated }) => ({ id, title, text: description, type: 'practice', view: 'labs', concepts: labels(conceptIds, conceptTags), searchText: [description], date: dateUpdated } as const)),
    ...media.map(({ id, title, creator, description, catalogSummary, conceptIds, tags, dateUpdated, dateAdded }) => ({ id, title, text: catalogSummary || description || creator, type: 'source', view: 'library', concepts: labels(conceptIds, tags), searchText: [creator], date: dateUpdated || dateAdded } as const)),
    ...media.flatMap(({ id: annotationSourceId, title: sourceTitle, annotations }) => (annotations ?? []).map(({ id, text, date, conceptTags }) => ({
      id, annotationSourceId, title: text?.slice(0, 100) || 'Annotation', text: (text?.length ?? 0) > 100 ? text : `From ${sourceTitle}`, type: 'annotation', view: 'annotations', concepts: labels(undefined, conceptTags), searchText: [text, sourceTitle], date,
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

type EditableArtifact = Artifact & { recordRevision?: number };
type ArtifactSummary = Pick<Artifact, 'id' | 'title' | 'dateUpdated'> & Partial<Pick<Artifact, 'nodes' | 'links' | 'look' | 'dateCreated'>>;
type ArtifactPage = { records: ArtifactSummary[]; next: string | null };

/* The last list seen, so a return visit shows the sky at once and refreshes it
   quietly behind (Atlas feels instant because its data is already loaded).
   Held in memory for this tab and in session storage for a reload; it is
   per account and goes when the tab closes. */
const artifactListCache = new Map<string, ArtifactPage>();
const CONSTELLATION_KEY = 'noesis:artifact-constellations';
const DESCRIPTION = 'Explore and create private sigils from your Collection records.';
type Section = 'map' | 'skies' | 'connections' | 'shelf';
const artifactCacheKey = (uid: string) => `noesis:artifacts-list:${uid}`;
function readStoredArtifactCache(uid: string): ArtifactPage | null {
  try {
    const stored = window.sessionStorage.getItem(artifactCacheKey(uid));
    const value: unknown = stored ? JSON.parse(stored) : null;
    if (value && typeof value === 'object' && Array.isArray((value as ArtifactPage).records)) return value as ArtifactPage;
  } catch { /* A missing cache only means the first paint waits for the list. */ }
  return null;
}
function writeArtifactCache(uid: string, page: ArtifactPage) {
  artifactListCache.set(uid, page);
  try { window.sessionStorage.setItem(artifactCacheKey(uid), JSON.stringify(page)); } catch { /* Storage full or blocked: memory still holds it. */ }
}

export function ArtifactsRoutePage({ uid, offline, reviewMode, onNavigate, ...collection }: {
  uid: string; offline: boolean; reviewMode: boolean; onNavigate: (view: NoesisView) => void;
} & Parameters<typeof artifactSources>[0]) {
  const { concepts, vault, practices, questions, drafts, media } = collection;
  const sources = useMemo(() => artifactSources({ concepts, vault, practices, questions, drafts, media }), [concepts, vault, practices, questions, drafts, media]);
  const records = useMemo(() => new Map(sources.map((record) => [artifactRecordKey(record), record])), [sources]);
  /* Each record's Atlas regions, through its concepts, with its own words as a weaker hint. */
  const regionsByConcept = useMemo(() => conceptRegionNames({ concepts, vault, practices, questions }), [concepts, vault, practices, questions]);
  const recordRegions = useMemo(() => new Map(sources.map((record) => [artifactRecordKey(record), {
    regions: [...new Set(record.concepts.flatMap((name) => regionsByConcept.get(conceptKey(name)) || []))],
    textRegions: regionNamesForText(record.title),
  }])), [sources, regionsByConcept]);
  const [constellations, setConstellations] = useState<ConstellationChoices>(emptyConstellationChoices);
  const [opened, setOpened] = useState<EditableArtifact | null>(null);
  const [pins, setPins] = useState<readonly string[]>([]);
  /* Artifacts opens on the map: every Artifact at once, each its own figure.
     The other sections read the same Artifacts as lists. */
  const [section, setSection] = useState<Section>('map');
  const [search, setSearch] = useState('');
  const [mapFocus, setMapFocus] = useState<{ id: string; key?: string } | null>(null);
  const [order, setOrder] = useState<CollectionOrder>('newest');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [page, setPage] = useState<ArtifactPage>(() => offline ? { records: readDemoSession(uid).artifacts, next: null } : artifactListCache.get(uid) || { records: [], next: null });
  const [loading, setLoading] = useState(() => !offline && !artifactListCache.has(uid));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      setPins(readArtifactPins(window.localStorage.getItem(ARTIFACT_PIN_KEY)));
      setConstellations(parseConstellationChoices(window.localStorage.getItem(CONSTELLATION_KEY)));
    } catch { /* Optional per-device preferences. */ }
  }, []);

  function pin(id: string) {
    setPins((current) => {
      const next = toggleArtifactPin(current, id);
      try { window.localStorage.setItem(ARTIFACT_PIN_KEY, JSON.stringify(next)); } catch { /* Optional per-device preference. */ }
      return next;
    });
  }

  function chooseConstellations(update: (current: ConstellationChoices) => ConstellationChoices) {
    setConstellations((current) => {
      const next = update(current);
      try { window.localStorage.setItem(CONSTELLATION_KEY, JSON.stringify(next)); } catch { /* Optional per-device preference. */ }
      return next;
    });
  }
  const suggestedFor = useCallback((artifact: { nodes?: { record: Parameters<typeof artifactRecordKey>[0] }[] }) =>
    suggestConstellation((artifact.nodes || []).map(({ record }) => recordRegions.get(artifactRecordKey(record)) || { regions: [], textRegions: [] })), [recordRegions]);

  /* Every loaded Artifact as the map draws it, in the chosen order. */
  const drawn = useMemo(() => sortCollection(page.records, order, ({ title }) => title, ({ dateUpdated }) => dateUpdated).map((artifact): MapArtifact => ({
    id: artifact.id, title: artifact.title, created: artifact.dateCreated, pinned: pins.includes(artifact.id),
    constellation: constellationOf(artifact.id, suggestedFor(artifact), constellations),
    shape: figureOf(artifact), links: artifact.links ?? [],
  })), [page.records, order, pins, constellations, suggestedFor]);
  const onMap = useMemo(() => pinnedOnly ? drawn.filter(({ pinned }) => pinned) : drawn, [drawn, pinnedOnly]);

  useEffect(() => {
    if (offline) return;
    // After a reload, the list kept in session storage paints first (read here, not during render, so the server and first paint match).
    const stored = artifactListCache.has(uid) ? null : readStoredArtifactCache(uid);
    if (stored) { setPage(stored); setLoading(false); }
    const controller = new AbortController();
    void requestDemoProduct<ArtifactPage>('artifacts/', { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setPage(result);
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to load Artifacts.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [offline, uid]);

  useEffect(() => {
    if (!offline && !loading) writeArtifactCache(uid, page);
  }, [loading, offline, page, uid]);

  async function edit(id: string) {
    setBusy(true);
    setError('');
    try {
      const artifact = offline ? readDemoSession(uid).artifacts.find((item) => item.id === id)
        : await requestDemoProduct<EditableArtifact>(`artifacts/?id=${encodeURIComponent(id)}`);
      if (!artifact) throw new Error('This Artifact is unavailable.');
      setFullScreen(false);
      setOpened(artifact);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open this Artifact.');
    } finally {
      setBusy(false);
    }
  }

  async function loadMore() {
    if (!page.next) return;
    setBusy(true);
    setError('');
    try {
      const result = await requestDemoProduct<ArtifactPage>(`artifacts/?after=${encodeURIComponent(page.next)}`);
      setPage((current) => ({ records: [...current.records, ...result.records.filter(({ id }) => !current.records.some((item) => item.id === id))], next: result.next }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load more Artifacts.');
    } finally {
      setBusy(false);
    }
  }

  async function save(artifact: EditableArtifact) {
    let updated: EditableArtifact;
    if (offline) {
      updated = prepareArtifactSave(artifact, new Date().toISOString());
      const path = `users/${uid}/artifacts/${artifact.id}`;
      commitDemoChanges(uid, [{ path, operation: artifact.dateCreated ? 'update' : 'create', data: demoArtifactData(artifact, updated) }]);
    } else {
      const { id, title, nodes, links, crescentMode, look, recordRevision } = artifact;
      updated = await requestDemoProduct<EditableArtifact>('artifacts/', {
        method: 'PUT',
        body: {
          id, title, nodes, links,
          ...(crescentMode ? { crescentMode } : {}),
          ...(look ? { look } : {}),
          expectedRevision: recordRevision ?? null,
        },
      });
    }
    setPage((current) => ({ ...current, records: [updated, ...current.records.filter(({ id }) => id !== updated.id)] }));
    return updated;
  }

  function create() {
    setError('');
    setFullScreen(false);
    setOpened({ id: crypto.randomUUID(), title: '', crescentMode: 'balanced', nodes: [], links: [], dateCreated: '', dateUpdated: '' });
  }

  /* Wherever an Artifact is picked, it opens on the map. */
  function showOnMap(focus: { id: string; key?: string }) {
    if (pinnedOnly && !pins.includes(focus.id)) setPinnedOnly(false);
    setSection('map');
    setMapFocus(focus);
  }

  if (opened) {
    return (
      <div className="noesis-page noesis-gutter">
        <PageHeader title="Artifacts" description={DESCRIPTION} />
        <ArtifactEditor key={opened.id} initial={opened} records={records} reviewMode={reviewMode} onSave={save}
          onBack={() => {
            setOpened(null);
            // A new one that was never saved leaves the map with nothing picked.
            if (page.records.some(({ id }) => id === opened.id)) showOnMap({ id: opened.id }); else setMapFocus(null);
          }} />
      </div>
    );
  }

  const moveToSky = (id: string, name: string) => {
    const artifact = page.records.find((item) => item.id === id);
    if (artifact) chooseConstellations((current) => moveToConstellation(current, id, name, suggestedFor(artifact)));
  };
  const renameSky = (from: string, to: string) =>
    chooseConstellations((current) => renameConstellation(current, from, to, [...new Set(page.records.map(suggestedFor))]));
  /* Artifact names first, then the records inside them. */
  const matches = (value: string) => searchMatches(search, [{ value }]);
  const hits = section === 'map' && search.trim() ? [
    ...onMap.filter(({ title }) => matches(title || 'Untitled Artifact'))
      .map(({ id, title }) => ({ id, label: title || 'Untitled Artifact', focus: { id } })),
    ...onMap.flatMap(({ id, title, shape }) => shape.stars.flatMap(({ key }) => {
      const name = records.get(key)?.title;
      return name && matches(name) ? [{ id: `${id}:${key}`, label: `${name} · ${title || 'Untitled Artifact'}`, focus: { id, key } }] : [];
    })),
  ].slice(0, 8) : [];

  const emptyText = error ? '' : pinnedOnly && page.records.length
    ? 'No pinned Artifacts. Turn off Pinned only in Map tools.'
    : 'No Artifacts yet. Start one, pull in the records that belong together, and say why they connect.';

  return (
    <MapPageFrame title="Artifacts" description={DESCRIPTION}
      actions={<>
        <Button type="button" variant="outline" size="sm" onClick={() => onNavigate('evolution')}>
          <History className="size-4" aria-hidden="true" /> Evolution
        </Button>
        {/* Sharing is not connected yet; the button holds its place beside Evolution, as on the Atlas. */}
        <Button type="button" variant="outline" size="sm" disabled><Share2 className="size-4" aria-hidden="true" /> Share</Button>
      </>}
      section={section} onSectionChange={(next) => { setMapFocus(null); setSection(next); }} sectionsLabel="Artifact views" sections={[
        { id: 'map', label: 'Map' },
        { id: 'skies', label: 'Skies' },
        { id: 'connections', label: 'Connections' },
        { id: 'shelf', label: 'Shelf' },
      ]}
      search={section === 'map' ? {
        label: 'Search map', value: search, onChange: setSearch, results: hits, empty: 'No Artifacts or records found.',
        onPick: (picked) => {
          const hit = hits.find(({ id }) => id === picked);
          if (hit) { setMapFocus(hit.focus); setSearch(''); }
        },
      } : undefined}
      tools={section === 'map' ? <>
        <DropdownMenuItem disabled={busy || loading} onSelect={create}><Plus className="size-4" /> New artifact</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Sort</DropdownMenuLabel>
        {COLLECTION_SORT_OPTIONS.map(({ value, label }) => (
          <DropdownMenuCheckboxItem key={value} checked={order === value} onCheckedChange={() => setOrder(value)}>{label}</DropdownMenuCheckboxItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={pinnedOnly} onCheckedChange={() => setPinnedOnly((current) => !current)}>Pinned only</DropdownMenuCheckboxItem>
      </> : undefined}
      fullScreen={fullScreen && section === 'map'}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.defaultPrevented || !fullScreen || !event.currentTarget.contains(event.target as Node)) return;
        setFullScreen(false);
        event.preventDefault();
        event.stopPropagation();
      }}>
      {section === 'map' ? (
        <MapPageMap fullScreen={fullScreen}>
          <ArtifactSky records={records} reviewMode={reviewMode} disabled={busy} loading={loading} error={error} emptyText={emptyText}
            focus={mapFocus} fullScreen={fullScreen} onToggleFullScreen={() => setFullScreen((current) => !current)}
            onNew={create} onLoadMore={page.next ? () => void loadMore() : undefined}
            onEdit={(id) => void edit(id)} onTogglePin={pin} onMove={moveToSky} onRename={renameSky} artifacts={onMap} />
        </MapPageMap>
      ) : (
        <MapPageScroll>
          <div className="space-y-4">
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            {loading ? <p role="status" className="text-sm text-muted-foreground">Loading Artifacts…</p>
              : section === 'skies' ? (
                <ArtifactSkies disabled={busy} failed={Boolean(error)} onOpen={(id) => showOnMap({ id })} onMove={moveToSky} onRename={renameSky}
                  artifacts={drawn.map(({ id, title, constellation }) => ({ id, title, sky: constellation }))} />
              ) : section === 'connections' ? (
                <ArtifactConnections artifacts={page.records} records={records} disabled={busy} failed={Boolean(error)} more={Boolean(page.next)} onOpen={(id) => showOnMap({ id })} />
              ) : (
                <ArtifactShelf disabled={busy} failed={Boolean(error)} onNew={create} onOpen={(id) => showOnMap({ id })} onTogglePin={pin}
                  artifacts={[...drawn].sort((a, b) => Number(b.pinned) - Number(a.pinned))} />
              )}
            {page.next && <Button variant="outline" disabled={busy} onClick={() => void loadMore()}>Load more Artifacts</Button>}
          </div>
        </MapPageScroll>
      )}
    </MapPageFrame>
  );
}

function ArtifactEditor({ initial, records, reviewMode, onBack, onSave }: {
  initial: EditableArtifact;
  records: ReadonlyMap<string, PickerRecord>;
  reviewMode: boolean;
  onBack: () => void;
  onSave: (artifact: EditableArtifact) => Promise<EditableArtifact>;
}) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState('');
  const [linkTarget, setLinkTarget] = useState('');
  const [explanation, setExplanation] = useState('');
  /* Zoom is a multiplier on the scale that fits the field to its viewport, so
     1 always means "the whole thing, whatever size the panel is". The field
     is scaled with a transform rather than resized, which is what makes it
     move smoothly and lets a wheel or a trackpad pinch work on it. */
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<ArtifactLayout | ''>('');
  const [dragging, setDragging] = useState('');
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();
  const canvas = useRef<HTMLDivElement>(null);
  const scale = fit * zoom;
  const unsaved = draft !== saved;
  useEffect(() => {
    if (!unsaved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const beforeLeaving = (event: Event) => {
      const { waitUntil, ready } = (event as CustomEvent<LeaveRequest>).detail;
      waitUntil(ready.then(() => window.confirm('Leave this Artifact and discard unsaved changes?')));
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener(BEFORE_LEAVING_EVENT, beforeLeaving);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener(BEFORE_LEAVING_EVENT, beforeLeaving);
    };
  }, [unsaved]);
  useEffect(() => {
    const element = viewport.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      if (width && height) setFit(Math.min(width, height) / ARTIFACT_FIELD);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  /* Zoom around the pointer: the point under the cursor stays under it. A
     plain wheel still scrolls the panel; ctrl or ⌘ with the wheel zooms, and
     a trackpad pinch arrives as exactly that. */
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const bounds = element.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      setZoom((current) => {
        const next = clampArtifactZoom(current * Math.exp(-event.deltaY / 320));
        const ratio = next / current;
        element.scrollLeft = (element.scrollLeft + x) * ratio - x;
        element.scrollTop = (element.scrollTop + y) * ratio - y;
        return next;
      });
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);
  /* The buttons zoom about the middle of what is on screen, so the thing you
     were looking at is still the thing you are looking at. */
  const zoomBy = (factor: number) => setZoom((current) => {
    const next = clampArtifactZoom(current * factor);
    const element = viewport.current;
    if (element) {
      const ratio = next / current;
      const x = element.clientWidth / 2;
      const y = element.clientHeight / 2;
      element.scrollLeft = (element.scrollLeft + x) * ratio - x;
      element.scrollTop = (element.scrollTop + y) * ratio - y;
    }
    return next;
  });
  const look = draft.look ?? {};
  const lookChosen = Object.values(look).some((value) => value !== undefined);
  /* Only the kinds actually in this Artifact can be its centre mark: a crest
     cannot stand for a kind of record it does not hold. */
  const coreChoices = [...new Set(draft.nodes.map(({ record }) => record.type))];
  const setLook = (change: Partial<ArtifactLook>) => {
    const next = { ...look, ...change };
    const kept = Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined)) as ArtifactLook;
    edit({ ...draft, look: Object.keys(kept).length ? kept : undefined });
  };
  const sigil = artifactSigil(draft);
  const nodes = new Map(draft.nodes.map((node) => [artifactRecordKey(node.record), node]));
  const available = [...records].filter(([key]) => !nodes.has(key)).map(([, record]) => record);
  const selectedNode = nodes.get(selected);
  const selectedRecord = records.get(selected);
  const existingLinks = new Set(draft.links.map(artifactLinkKey));
  const targetChoices = [...nodes.keys()].filter((key) => key !== selected && records.has(key)
    && !existingLinks.has(artifactLinkKey({ from: selected, to: key })));
  const labelFor = (key: string) => records.get(key)?.title || `Unavailable ${artifactRecordKind[nodes.get(key)!.record.type]}`;
  const edit = (next: EditableArtifact) => {
    if (saving) return;
    setDraft(next.crescentMode === 'balanced' ? { ...next, nodes: balanceCrescentNodes(next.id, next.nodes) } : next);
    setStatus(undefined);
  };
  const chooseCrescent = (crescentMode: ArtifactCrescentMode) => {
    const nextNodes = draft.crescentMode ? draft.nodes : balanceCrescentNodes(draft.id, draft.nodes);
    edit({ ...draft, crescentMode, nodes: nextNodes });
  };
  const selectNode = (key: string) => { setSelected(key); setLinkTarget(''); setExplanation(''); };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={saving} onClick={() => {
          if (!unsaved || window.confirm('Close this Artifact and discard unsaved changes?')) onBack();
        }}>Back to Artifacts</Button>
        <Button disabled={saving} onClick={async () => {
          setSaving(true);
          try {
            const artifact = await onSave(draft);
            setDraft(artifact);
            setSaved(artifact);
            setStatus({ text: 'Artifact saved.' });
          } catch (error) {
            setStatus({ text: error instanceof Error ? error.message : 'Unable to save this Artifact.', error: true });
          } finally {
            setSaving(false);
          }
        }}>{saving ? 'Saving…' : 'Save Artifact'}</Button>
      </div>
      {status && <p role={status.error ? 'alert' : 'status'} className="text-sm">{status.text}</p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0 space-y-5">
          <label className="grid gap-1.5 text-sm font-medium">Artifact name
            <Input value={draft.title} maxLength={ARTIFACT_TITLE_LIMIT} onChange={(event) => edit({ ...draft, title: event.target.value })} />
          </label>
          {nodes.size < ARTIFACT_NODE_LIMIT ? (
            <ArtifactRecordPicker available={available} onAdd={(record) => {
              edit({ ...draft, nodes: [...draft.nodes, newArtifactNode(record, draft.nodes)] });
              selectNode(artifactRecordKey(record));
            }} />
          ) : <p className="text-sm text-muted-foreground">This Artifact has reached its {ARTIFACT_NODE_LIMIT}-record limit.</p>}

          {nodes.size > 0 && <>
            <section className="min-w-0 space-y-3 rounded-2xl border border-border p-4" aria-labelledby="artifact-records-heading">
              <h2 id="artifact-records-heading" className="text-sm font-semibold">In this Artifact</h2>
              <ul className="space-y-1">
                {[...nodes].map(([key, node]) => (
                  <li key={key}>
                    <button type="button" aria-pressed={key === selected} onClick={() => selectNode(key)}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted aria-pressed:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: toneFor(node.record.type) }} />
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{labelFor(key)}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{artifactRecordKind[node.record.type]}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {selectedNode && <>
                {selectedRecord ? <>
                  <Link href={pathForNoesisRouteTarget(selectedRecord, { reviewMode })} className="inline-block text-sm underline" onClick={(event) => {
                    if (unsaved && !window.confirm('Open this record and discard unsaved changes?')) event.preventDefault();
                  }}>Open {selectedRecord.title}</Link>
                  {draft.crescentMode !== 'balanced' && <div className="flex flex-wrap items-center gap-1" role="group" aria-label={`Move ${selectedRecord.title}`}>
                    {movement.map(({ label, dx, dy }) => (
                      <Button key={label} variant="outline" size="sm" onClick={() => edit({ ...draft, nodes: draft.nodes.map((node) => node === selectedNode ? moveArtifactNode(node, dx, dy) : node) })}>{label}</Button>
                    ))}
                  </div>}
                  <output className="sr-only">{selectedRecord.title} is {Math.round(selectedNode.position.x)}% from the left and {Math.round(selectedNode.position.y)}% from the top.</output>
                </> : <p className="text-sm text-muted-foreground">This record is no longer available. Remove it from the draft to remove its connections.</p>}
                <Button variant="ghost" size="sm" onClick={() => { edit(removeArtifactNode(draft, selected)); selectNode(''); }}>Remove selected record</Button>
              </>}
            </section>

            <section className="min-w-0 space-y-3 rounded-2xl border border-border p-4" aria-labelledby="artifact-links-heading">
              <h2 id="artifact-links-heading" className="text-sm font-semibold">Connections</h2>
              {selectedRecord && targetChoices.length > 0 && draft.links.length < ARTIFACT_LINK_LIMIT && <>
                <label className="grid gap-1.5 text-sm font-medium">Connect {selectedRecord.title} to
                  <select className={selectClass} value={linkTarget} onChange={(event) => setLinkTarget(event.target.value)}>
                    <option value="">Choose a record</option>
                    {targetChoices.map((key) => <option key={key} value={key}>{labelFor(key)}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">Why they connect
                  <Textarea value={explanation} rows={3} maxLength={ARTIFACT_EXPLANATION_LIMIT} onChange={(event) => setExplanation(event.target.value)} />
                </label>
                <Button variant="secondary" disabled={!linkTarget || !explanation.trim()} onClick={() => {
                  edit({ ...draft, links: [...draft.links, { id: crypto.randomUUID(), from: selected, to: linkTarget, explanation: explanation.trim() }] });
                  setLinkTarget('');
                  setExplanation('');
                }}>Add connection</Button>
              </>}
              {draft.links.length ? <ul className="divide-y divide-border">
                {draft.links.map(({ id, from, to, explanation }) => (
                  <li key={id} className="space-y-1.5 break-words py-3 text-sm">
                    <p className="flex items-center gap-2 font-medium">
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: toneFor(nodes.get(from)?.record.type) }} />
                      <span className="min-w-0">{labelFor(from)}</span>
                      <span aria-hidden="true" className="text-muted-foreground">↔</span>
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: toneFor(nodes.get(to)?.record.type) }} />
                      <span className="min-w-0">{labelFor(to)}</span>
                    </p>
                    <Textarea aria-label={`Explanation for ${labelFor(from)} and ${labelFor(to)}`} rows={2} value={explanation} maxLength={ARTIFACT_EXPLANATION_LIMIT}
                      onChange={(event) => edit({ ...draft, links: draft.links.map((link) => link.id === id ? { ...link, explanation: event.target.value } : link) })} />
                    <Button variant="ghost" size="sm" aria-label={`Remove connection between ${labelFor(from)} and ${labelFor(to)}`} onClick={() => edit({ ...draft, links: draft.links.filter((link) => link.id !== id) })}>Remove connection</Button>
                  </li>
                ))}
              </ul> : <p className="text-sm text-muted-foreground">Select a record above, then say what holds it to another one.</p>}
            </section>
          </>}
        </div>

        <section className="min-w-0 space-y-2 lg:sticky lg:top-4" aria-labelledby="artifact-constellation-heading">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="artifact-constellation-heading" className="mr-auto text-sm font-semibold">Constellation</h2>
            <Button variant="outline" size="sm" disabled={zoom <= ARTIFACT_ZOOM_MIN + 0.001} onClick={() => zoomBy(1 / 1.3)}>Zoom out</Button>
            <span className="tabular-nums text-xs text-muted-foreground" aria-live="polite">{Math.round(zoom * 100)}%</span>
            <Button variant="outline" size="sm" disabled={zoom >= ARTIFACT_ZOOM_MAX - 0.001} onClick={() => zoomBy(1.3)}>Zoom in</Button>
            <Button variant="outline" size="sm" disabled={zoom === 1} onClick={() => {
              setZoom(1);
              viewport.current?.scrollTo({ left: 0, top: 0, behavior: 'smooth' });
            }}>Fit</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Crescent layout">
            <Button size="sm" variant={draft.crescentMode === 'balanced' ? 'secondary' : 'outline'}
              disabled={saving} aria-pressed={draft.crescentMode === 'balanced'} onClick={() => chooseCrescent('balanced')}>Balanced crescent</Button>
            <Button size="sm" variant={draft.crescentMode === 'freeform' ? 'secondary' : 'outline'}
              disabled={saving} aria-pressed={draft.crescentMode === 'freeform'} onClick={() => chooseCrescent('freeform')}>Freeform crescent</Button>
            {!draft.crescentMode && <span className="text-xs text-muted-foreground">Using the original sigil.</span>}
          </div>
          {!draft.crescentMode && nodes.size > 1 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Arrange this Artifact">
              {ARTIFACT_LAYOUTS.map(({ id, label, hint }) => (
                <Button key={id} size="sm" title={hint} aria-pressed={layout === id}
                  variant={layout === id ? 'secondary' : 'outline'}
                  onClick={() => { setLayout(id); edit({ ...draft, nodes: layoutArtifactNodes(draft.nodes, id) }); }}>{label}</Button>
              ))}
              <span className="text-xs text-muted-foreground">Arranging moves records, never what they are.</span>
            </div>
          )}
          {/* What the person chose about how this one is drawn. The rules still
              draw everything they leave alone, so an Artifact is theirs without
              ceasing to be read off its own records. */}
          <details className="rounded-2xl border border-border bg-card" open={lookChosen}>
            <summary className="cursor-pointer list-none px-3 py-2 text-sm font-semibold">
              Make it yours
              <span className="ml-2 font-normal text-muted-foreground">{lookChosen ? 'Your settings are on' : 'Drawn from your records'}</span>
            </summary>
            <div className="space-y-3 border-t border-border p-3">
              <div role="group" aria-labelledby="artifact-ink-label" className="space-y-1.5">
                <p id="artifact-ink-label" className="text-xs font-medium text-muted-foreground">Ink</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button size="sm" variant={look.ink ? 'outline' : 'secondary'} aria-pressed={!look.ink}
                    onClick={() => setLook({ ink: undefined })}>From the records</Button>
                  {ARTIFACT_INKS.map(({ id, label, hex }) => (
                    <button key={id} type="button" aria-label={label} title={label} aria-pressed={look.ink === id}
                      onClick={() => setLook({ ink: id })}
                      className={`size-7 rounded-full border transition-transform hover:scale-110 ${look.ink === id ? 'ring-2 ring-ring ring-offset-2 ring-offset-background' : ''}`}
                      style={{ background: hex, borderColor: PLATE_INK.rule }} />
                  ))}
                </div>
              </div>
              <div role="group" aria-labelledby="artifact-base-label" className="space-y-1.5">
                <p id="artifact-base-label" className="text-xs font-medium text-muted-foreground">Base shape</p>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant={look.base ? 'outline' : 'secondary'} aria-pressed={!look.base}
                    onClick={() => setLook({ base: undefined })}>From the name</Button>
                  {ARTIFACT_BASE_SHAPES.map((shape) => (
                    <Button key={shape} size="sm" className="capitalize" aria-pressed={look.base === shape}
                      variant={look.base === shape ? 'secondary' : 'outline'}
                      onClick={() => setLook({ base: shape })}>{shape}</Button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="artifact-rings" className="text-xs font-medium text-muted-foreground">
                  Rings you add: {look.rings ?? 0}
                </label>
                <input id="artifact-rings" type="range" min={0} max={ARTIFACT_RING_LIMIT} step={1}
                  value={look.rings ?? 0} className="w-full accent-[hsl(var(--stage,var(--accent)))]"
                  onChange={(event) => setLook({ rings: Number(event.target.value) || undefined })} />
                <p className="text-xs text-muted-foreground">On top of the one ring per kind of record inside.</p>
              </div>
              <div role="group" aria-labelledby="artifact-core-label" className="space-y-1.5">
                <p id="artifact-core-label" className="text-xs font-medium text-muted-foreground">Mark at the centre</p>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant={look.core ? 'outline' : 'secondary'} aria-pressed={!look.core}
                    onClick={() => setLook({ core: undefined })}>The kind you used most</Button>
                  {coreChoices.map((kind) => (
                    <Button key={kind} size="sm" aria-pressed={look.core === kind}
                      variant={look.core === kind ? 'secondary' : 'outline'}
                      onClick={() => setLook({ core: kind })}>{artifactRecordKind[kind]}</Button>
                  ))}
                </div>
              </div>
              <div role="group" aria-labelledby="artifact-line-label" className="space-y-1.5">
                <p id="artifact-line-label" className="text-xs font-medium text-muted-foreground">Line</p>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant={look.line ? 'outline' : 'secondary'} aria-pressed={!look.line}
                    onClick={() => setLook({ line: undefined })}>What the records suggest</Button>
                  <Button size="sm" variant={look.line === 'geometric' ? 'secondary' : 'outline'}
                    aria-pressed={look.line === 'geometric'} onClick={() => setLook({ line: 'geometric' })}>Geometric</Button>
                  <Button size="sm" variant={look.line === 'organic' ? 'secondary' : 'outline'}
                    aria-pressed={look.line === 'organic'} onClick={() => setLook({ line: 'organic' })}>Organic</Button>
                </div>
              </div>
              {lookChosen && (
                <Button size="sm" variant="ghost" onClick={() => edit({ ...draft, look: undefined })}>
                  Put everything back to the rules
                </Button>
              )}
            </div>
          </details>
          {/* The object the workbench is making. It gains a star, a ring and a
              turn of the line with every record, so the sigil is visibly
              struck rather than generated at the end. */}
          <div className="flex items-center gap-4 rounded-2xl p-3" style={{ background: PLATE_INK.card, border: `1px solid ${PLATE_INK.rule}` }}>
            <svg viewBox={`0 0 ${sigil.box} ${sigil.box}`} aria-hidden="true" className="size-24 shrink-0">
              <ArtifactSigilFigure sigil={sigil} />
            </svg>
            <div className="min-w-0 space-y-1">
              <p className="noesis-eyebrow" style={{ color: PLATE_INK.eyebrow }}>The sigil so far</p>
              <p className="text-xs" style={{ color: PLATE_INK.body }}>{sigil.reading}</p>
            </div>
          </div>
          <div ref={viewport} className="h-[22rem] overflow-auto overscroll-contain rounded-2xl border border-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:h-[32rem]"
            style={{ background: 'radial-gradient(120% 90% at 30% 10%, #15162a 0%, #0c0d18 55%, #08080f 100%)' }}
            role="region" aria-label="Scrollable constellation. Hold ctrl or command and use the wheel to zoom." tabIndex={0}>
            {/* The field is square; when it is narrower than the panel it sits
                in the middle of it rather than against the left edge. */}
            <div className="mx-auto" style={{ width: ARTIFACT_FIELD * scale, height: ARTIFACT_FIELD * scale }}>
            <div ref={canvas} className="relative"
              style={{
                width: ARTIFACT_FIELD, height: ARTIFACT_FIELD,
                transform: `scale(${scale})`, transformOrigin: '0 0',
                transition: dragging ? 'none' : 'transform 140ms cubic-bezier(.4,0,.2,1)',
              }}>
              <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
                {sky.map(({ x, y, r, o }, index) => <circle key={index} cx={x} cy={y} r={r} fill="#dfe3f2" opacity={o} />)}
              </svg>
              {draft.crescentMode ? (
                <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" viewBox={`0 0 ${sigil.box} ${sigil.box}`}>
                  <ArtifactSigilFigure sigil={sigil} selected={selected} />
                </svg>
              ) : <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                {draft.links.map(({ id, from, to }) => {
                  if (!records.has(from) || !records.has(to)) return null;
                  const a = nodes.get(from)?.position;
                  const b = nodes.get(to)?.position;
                  return a && b && <line key={id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={starlight} strokeOpacity="0.6" strokeWidth="1" vectorEffect="non-scaling-stroke" />;
                })}
              </svg>}
              {nodes.size === 0 && <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-[#9d9aa8]">Records you add appear here.</p>}
              {[...nodes].map(([key, { position, record }]) => records.has(key) && (
                <button key={key} type="button" title={labelFor(key)} aria-pressed={key === selected} onClick={() => selectNode(key)}
                  onPointerDown={(event) => {
                    if (event.button !== 0 || saving || draft.crescentMode === 'balanced') return;
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setDragging(key);
                    selectNode(key);
                  }}
                  onPointerMove={(event) => {
                    if (dragging !== key || !canvas.current || saving || draft.crescentMode === 'balanced') return;
                    const bounds = canvas.current.getBoundingClientRect();
                    if (!bounds.width || !bounds.height) return;
                    const next = clampArtifactPosition(
                      ((event.clientX - bounds.left) / bounds.width) * 100,
                      ((event.clientY - bounds.top) / bounds.height) * 100,
                    );
                    setLayout('');
                    setStatus(undefined);
                    setDraft((current) => ({
                      ...current,
                      nodes: current.nodes.map((node) => artifactRecordKey(node.record) === key ? { ...node, position: next } : node),
                    }));
                  }}
                  onPointerUp={() => setDragging('')}
                  onPointerCancel={() => setDragging('')}
                  className={`group absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring ${draft.crescentMode ? 'size-6' : 'size-9'} ${draft.crescentMode === 'balanced' ? 'cursor-pointer' : 'touch-none select-none cursor-grab'} ${dragging === key || key === selected ? 'z-10' : ''}`}
                  style={{ left: `${position.x}%`, top: `${position.y}%` }}>
                  {!draft.crescentMode && <span aria-hidden="true" className="size-2.5 rounded-full" style={{
                    background: starlight,
                    boxShadow: `0 0 0 ${key === selected ? 5 : 3}px color-mix(in srgb, ${starlight} 26%, transparent)`,
                  }} />}
                  <span className={`pointer-events-none absolute top-full w-max max-w-[10rem] truncate rounded-md border px-2 py-0.5 text-xs text-[#ece9e2] ${draft.crescentMode && key !== selected ? 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100' : ''}`} style={{
                    borderColor: key === selected ? starlight : 'transparent',
                    background: 'rgba(8,8,15,0.74)',
                  }}>{labelFor(key)}</span>
                </button>
              ))}
            </div>
            </div>
          </div>
          <div className="min-h-[4.5rem] rounded-xl border border-border bg-card p-3" aria-live="polite">
            {selectedRecord && selectedNode ? (
              <div className="space-y-1">
                <p className="noesis-eyebrow text-muted-foreground">{artifactRecordKind[selectedNode.record.type]}</p>
                <p className="font-headline text-lg italic [overflow-wrap:anywhere]">{selectedRecord.title}</p>
                <p className="text-xs text-muted-foreground">
                  {(() => {
                    const held = draft.links.filter(({ from, to }) => from === selected || to === selected);
                    if (!held.length) return 'No connections yet. Connect it to another record to say what holds them together.';
                    return `Connected to ${held.map(({ from, to }) => labelFor(from === selected ? to : from)).join(', ')}.`;
                  })()}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Select a record to read its details, or drag one to arrange the composition.</p>
            )}
          </div>
          <p className="text-xs text-muted-foreground">Every record is drawn in the same light here. The lists beside the canvas keep each record&rsquo;s own colour.</p>
        </section>
      </div>
    </div>
  );
}
