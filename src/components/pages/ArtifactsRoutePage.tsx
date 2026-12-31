'use client';

import { History, Plus, Share2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArtifactConnections } from '@/components/Artifacts/ArtifactConnections';
import { ArtifactEditor } from '@/components/Artifacts/ArtifactEditor';
import type { PickerRecord } from '@/components/Artifacts/ArtifactRecordPicker';
import { ArtifactSharePanel } from '@/components/Artifacts/ArtifactSharePanel';
import { ArtifactShelf } from '@/components/Artifacts/ArtifactShelf';
import { ArtifactSkies } from '@/components/Artifacts/ArtifactSkies';
import { ArtifactSky } from '@/components/Artifacts/ArtifactSky';
import { MapPageFrame, MapPageMap, MapPageScroll } from '@/components/shared/MapPageFrame';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { artifactRecordKey, demoArtifactData, type Artifact } from '@/lib/artifacts';
import { earnedFigure, type MapArtifact } from '@/lib/artifact-map-records';
import { ARTIFACT_PIN_KEY, readArtifactPins, toggleArtifactPin } from '@/lib/artifact-pins';
import { saveDemoArtifact, type StoredArtifact } from '@/lib/artifact-saving';
import { plainTextFromHtml } from '@/lib/html-entities';
import { commitDemoChanges, readDemoSession } from '@/lib/demo-session';
import { requestDemoProduct } from '@/lib/demo-product-client';
import { COLLECTION_SORT_OPTIONS, sortCollection, type CollectionOrder } from '@/lib/collection-sort';
import type { NoesisView } from '@/lib/noesis-routes';
import { allQuestions, conceptKey } from '@/lib/readex';
import { conceptRegionNames, regionNamesForText } from '@/components/Atlas/atlas-diagnostics';
import { constellationOf, emptyConstellationChoices, moveToConstellation, parseConstellationChoices, renameConstellation, suggestConstellation, type ConstellationChoices } from '@/lib/artifact-constellations';
import { annotationEarned, conceptEarned, inquiryEarned, positionEarned, practiceEarned, sourceEarned, workEarned } from '@/lib/artifact-earning';
import { searchMatches } from '@/lib/search';
import type { Concept, Draft, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '@/lib/types';

function artifactSources({ concepts, questions, vault, drafts, practices, media, links }: {
  concepts: Concept[]; questions: Question[]; vault: VaultEntry[]; drafts: Draft[]; practices: Practice[]; media: Media[]; links: PhilosophicalLink[];
}): PickerRecord[] {
  const conceptById = new Map(concepts.map(({ id, name }) => [id, name]));
  const labels = (ids: string[] = [], tags: string[] = []) => [
    ...ids.flatMap((id) => conceptById.get(id) || []),
    ...tags,
  ];
  return [
    ...concepts.map((concept) => ({ earned: conceptEarned(concept), ...concept })).map(({ id, earned, name, description, aliases, dateUpdated, dateCreated }) => ({ id, earned, title: name, text: description, type: 'concept', view: 'concepts', concepts: [name], searchText: [description, ...aliases ?? []], date: dateUpdated || dateCreated } as const)),
    ...allQuestions(media, questions).map((question) => ({ earned: inquiryEarned(question), ...question })).map(({ id, earned, text, answer, conceptIds, dateUpdated, dateCreated }) => ({ id, earned, title: text, text: answer, type: 'inquiry', view: 'questions', concepts: labels(conceptIds), searchText: [answer], date: dateUpdated || dateCreated } as const)),
    ...vault.map((position) => ({ earned: positionEarned(position, links), ...position })).map(({ id, earned, title, statement, conceptIds, tags, dateUpdated }) => ({ id, earned, title, text: statement, type: 'position', view: 'vault', concepts: labels(conceptIds, tags), searchText: [statement], date: dateUpdated } as const)),
    // A Work may hold formatted writing; the map shows its words.
    ...drafts.map((work) => ({ earned: workEarned(work), ...work })).map(({ id, earned, title, body, status, conceptIds, conceptTags, dateUpdated }) => ({ id, earned, title, text: plainTextFromHtml(body), published: status === 'published', type: 'work', view: 'writing', concepts: labels(conceptIds, conceptTags), date: dateUpdated } as const)),
    ...practices.map((practice) => ({ earned: practiceEarned(practice), ...practice })).map(({ id, earned, title, description, conceptIds, conceptTags, dateUpdated }) => ({ id, earned, title, text: description, type: 'practice', view: 'labs', concepts: labels(conceptIds, conceptTags), searchText: [description], date: dateUpdated } as const)),
    ...media.map((source) => ({ earned: sourceEarned(source), ...source })).map(({ id, earned, title, creator, description, catalogSummary, conceptIds, tags, dateUpdated, dateAdded }) => ({ id, earned, title, text: catalogSummary || description || creator, type: 'source', view: 'library', concepts: labels(conceptIds, tags), searchText: [creator], date: dateUpdated || dateAdded } as const)),
    ...media.flatMap(({ id: annotationSourceId, title: sourceTitle, annotations }) => (annotations ?? []).map((annotation) => ({ earned: annotationEarned(annotation), ...annotation })).map(({ id, earned, text, date, conceptTags }) => ({
      id, earned, annotationSourceId, title: text?.slice(0, 100) || 'Annotation', text: (text?.length ?? 0) > 100 ? text : `From ${sourceTitle}`, type: 'annotation', view: 'annotations', concepts: labels(undefined, conceptTags), searchText: [text, sourceTitle], date,
    } as const))),
  ];
}

type ArtifactSummary = Pick<Artifact, 'id' | 'title' | 'dateUpdated'> & Partial<Pick<Artifact, 'nodes' | 'links' | 'look' | 'dateCreated'>>;
type ArtifactPage = { records: ArtifactSummary[]; next: string | null };

/* The last list seen, so a return visit shows the sky at once and refreshes it
   quietly behind (Atlas feels instant because its data is already loaded).
   Held in memory for this tab and in session storage for a reload; it is
   per account and goes when the tab closes. */
const artifactListCache = new Map<string, ArtifactPage>();
const CONSTELLATION_KEY = 'noesis:artifact-constellations';
const DESCRIPTION = 'Private figures grown from your records. A part lights up when you work on its record.';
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

export function ArtifactsRoutePage({ uid, offline, reviewMode, canPublish = false, onNavigate, ...collection }: {
  uid: string; offline: boolean; reviewMode: boolean; canPublish?: boolean; onNavigate: (view: NoesisView) => void;
} & Parameters<typeof artifactSources>[0]) {
  const { concepts, vault, practices, questions, drafts, media, links } = collection;
  const sources = useMemo(() => artifactSources({ concepts, vault, practices, questions, drafts, media, links }), [concepts, vault, practices, questions, drafts, media, links]);
  const records = useMemo(() => new Map(sources.map((record) => [artifactRecordKey(record), record])), [sources]);
  /* Each record's Atlas regions, through its concepts, with its own words as a weaker hint. */
  const regionsByConcept = useMemo(() => conceptRegionNames({ concepts, vault, practices, questions }), [concepts, vault, practices, questions]);
  const recordRegions = useMemo(() => new Map(sources.map((record) => [artifactRecordKey(record), {
    regions: [...new Set(record.concepts.flatMap((name) => regionsByConcept.get(conceptKey(name)) || []))],
    textRegions: regionNamesForText(record.title),
  }])), [sources, regionsByConcept]);
  const [constellations, setConstellations] = useState<ConstellationChoices>(emptyConstellationChoices);
  const [opened, setOpened] = useState<StoredArtifact | null>(null);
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
  /* What is being shared: an Artifact, or none yet, when the person is asked which. */
  const [sharing, setSharing] = useState<{ id?: string; opener: HTMLElement } | null>(null);
  const selected = useRef<string | undefined>(undefined);
  const noteSelected = useCallback((id: string | undefined) => { selected.current = id; }, []);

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
    shape: earnedFigure(artifact, records), links: artifact.links ?? [],
  })), [page.records, records, order, pins, constellations, suggestedFor]);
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

  /** The Artifact as it is stored now, or null when there is none. */
  async function readStored(id: string): Promise<StoredArtifact | null> {
    if (offline) return readDemoSession(uid).artifacts.find((item) => item.id === id) ?? null;
    const stored = await requestDemoProduct<(StoredArtifact & { sources?: unknown }) | null>(`artifacts/?id=${encodeURIComponent(id)}`, { missing: 'return-null' });
    if (!stored) return null;
    const { sources: _sources, ...artifact } = stored;
    return artifact;
  }

  const keepInList = (artifact: StoredArtifact) =>
    setPage((current) => ({ ...current, records: [artifact, ...current.records.filter(({ id }) => id !== artifact.id)] }));

  /** Reads an Artifact again while it is being edited. The map behind the editor follows. */
  async function reopen(id: string) {
    const stored = await readStored(id);
    if (stored) keepInList(stored);
    else setPage((current) => ({ ...current, records: current.records.filter((item) => item.id !== id) }));
    return stored;
  }

  async function edit(id: string) {
    setBusy(true);
    setError('');
    try {
      const artifact = await readStored(id);
      if (!artifact) throw new Error('This Artifact is unavailable.');
      setFullScreen(false);
      setOpened(artifact);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open this Artifact.');
    } finally {
      setBusy(false);
    }
  }

  /** Gives back what went wrong, or nothing. */
  async function loadMore(): Promise<string> {
    if (!page.next) return '';
    setBusy(true);
    setError('');
    try {
      const result = await requestDemoProduct<ArtifactPage>(`artifacts/?after=${encodeURIComponent(page.next)}`);
      setPage((current) => ({ records: [...current.records, ...result.records.filter(({ id }) => !current.records.some((item) => item.id === id))], next: result.next }));
      return '';
    } catch (cause) {
      const problem = cause instanceof Error ? cause.message : 'Unable to load more Artifacts.';
      setError(problem);
      return problem;
    } finally {
      setBusy(false);
    }
  }

  async function save(artifact: StoredArtifact) {
    let updated: StoredArtifact;
    if (offline) {
      const stored = await readStored(artifact.id) ?? undefined;
      updated = saveDemoArtifact(stored, artifact, new Date().toISOString());
      const path = `users/${uid}/artifacts/${artifact.id}`;
      commitDemoChanges(uid, [{ path, operation: stored ? 'update' : 'create', data: demoArtifactData(artifact, updated) }]);
    } else {
      const { id, title, nodes, links, crescentMode, look, recordRevision } = artifact;
      updated = await requestDemoProduct<StoredArtifact>('artifacts/', {
        method: 'PUT',
        body: {
          id, title, nodes, links,
          ...(crescentMode ? { crescentMode } : {}),
          ...(look ? { look } : {}),
          expectedRevision: recordRevision ?? null,
        },
      });
    }
    keepInList(updated);
    return updated;
  }

  function create() {
    setError('');
    setFullScreen(false);
    setOpened({ id: crypto.randomUUID(), title: '', nodes: [], links: [], dateCreated: '', dateUpdated: '' });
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
        <ArtifactEditor key={opened.id} initial={opened} records={records} names={page.records.map(({ title }) => title)} reviewMode={reviewMode} onSave={save} onReopen={reopen}
          onBack={(id) => {
            setOpened(null);
            // A new one that was never saved leaves the map with nothing picked.
            if (page.records.some((item) => item.id === id)) showOnMap({ id }); else setMapFocus(null);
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
    <>
    <MapPageFrame title="Artifacts" description={DESCRIPTION}
      actions={<>
        <Button type="button" variant="outline" size="sm" onClick={() => onNavigate('evolution')}>
          <History className="size-4" aria-hidden="true" /> Evolution
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={!page.records.length}
          onClick={(event) => setSharing({ id: selected.current, opener: event.currentTarget })}><Share2 className="size-4" aria-hidden="true" /> Share</Button>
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
            onEdit={(id) => void edit(id)} onShare={(id, opener) => setSharing({ id, opener })} onSelected={noteSelected} onTogglePin={pin} onMove={moveToSky} onRename={renameSky} artifacts={onMap} />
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
    {sharing && (
      <ArtifactSharePanel artifact={page.records.find(({ id }) => id === sharing.id)} records={records} canPublish={canPublish}
        choices={drawn} onChoose={(id) => setSharing({ ...sharing, id })} onLoadMore={page.next ? loadMore : undefined} busy={busy}
        opener={sharing.opener} onClose={() => setSharing(null)} />
    )}
    </>
  );
}
