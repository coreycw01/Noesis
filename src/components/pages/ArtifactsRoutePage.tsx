'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  ARTIFACT_EXPLANATION_LIMIT, ARTIFACT_LINK_LIMIT, ARTIFACT_NODE_LIMIT, ARTIFACT_TITLE_LIMIT,
  artifactLinkKey, artifactRecordKey, artifactRecordKind, moveArtifactNode, newArtifactNode,
  prepareArtifactSave, removeArtifactNode, type Artifact, type ArtifactSource,
} from '@/lib/artifacts';
import { commitDemoChanges, demoSessionVersion, readDemoSession, subscribeDemoSession } from '@/lib/demo-session';
import { mergeSourceAnnotationRecords } from '@/lib/collection-integrity';
import { pathForNoesisRouteTarget } from '@/lib/noesis-routes';
import { allQuestions } from '@/lib/readex';
import type { AnnotationRecord, Concept, Draft, Media, Practice, Question, VaultEntry } from '@/lib/types';

const selectClass = 'min-h-11 w-full rounded-md border border-input bg-background px-2 text-sm';
const movement = [
  { label: 'Left', dx: -4, dy: 0 }, { label: 'Up', dx: 0, dy: -4 },
  { label: 'Down', dx: 0, dy: 4 }, { label: 'Right', dx: 4, dy: 0 },
];

function artifactSources({ concepts, questions, vault, drafts, practices, media }: {
  concepts: Concept[]; questions: Question[]; vault: VaultEntry[]; drafts: Draft[]; practices: Practice[]; media: Media[];
}): ArtifactSource[] {
  const sources: ArtifactSource[] = [
    ...concepts.map(({ id, name }) => ({ id, title: name, type: 'concept', view: 'concepts' } as const)),
    ...allQuestions(media, questions).map(({ id, text }) => ({ id, title: text, type: 'inquiry', view: 'questions' } as const)),
    ...vault.map(({ id, title }) => ({ id, title, type: 'position', view: 'vault' } as const)),
    ...drafts.map(({ id, title }) => ({ id, title, type: 'work', view: 'writing' } as const)),
    ...practices.map(({ id, title }) => ({ id, title, type: 'practice', view: 'labs' } as const)),
    ...media.map(({ id, title }) => ({ id, title, type: 'source', view: 'library' } as const)),
    ...media.flatMap(({ id: annotationSourceId, annotations }) => (annotations ?? []).map(({ id, text }) => ({
      id, annotationSourceId, title: text?.slice(0, 100) || 'Annotation', type: 'annotation', view: 'annotations',
    } as const))),
  ];
  return sources.sort((a, b) => a.type.localeCompare(b.type) || a.title.localeCompare(b.title));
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
  records: ReadonlyMap<string, ArtifactSource>;
  onBack: () => void;
  onSave: (artifact: Artifact) => Artifact;
}) {
  const [draft, setDraft] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [candidate, setCandidate] = useState('');
  const [selected, setSelected] = useState('');
  const [linkTarget, setLinkTarget] = useState('');
  const [explanation, setExplanation] = useState('');
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();
  const nodes = new Map(draft.nodes.map((node) => [artifactRecordKey(node.record), node]));
  const available = [...records].filter(([key]) => !nodes.has(key));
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
      <div className="flex max-w-2xl flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 basis-48 gap-1.5 text-sm font-medium">Collection record
          <select className={selectClass} value={candidate} onChange={(event) => setCandidate(event.target.value)}>
            <option value="">Choose a record</option>
            {available.map(([key, record]) => <option key={key} value={key}>{artifactRecordKind[record.type]} · {record.title}</option>)}
          </select>
        </label>
        <Button variant="secondary" disabled={!candidate || nodes.size >= ARTIFACT_NODE_LIMIT} onClick={() => {
          const record = records.get(candidate);
          if (!record || nodes.has(candidate)) return;
          edit({ ...draft, nodes: [...draft.nodes, newArtifactNode(record, draft.nodes)] });
          selectNode(candidate);
          setCandidate('');
        }}>Add record</Button>
      </div>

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
