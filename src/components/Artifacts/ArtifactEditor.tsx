'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArtifactDraftConnections, ArtifactDraftRecords, EMPTY_CONNECTION, LimitNote } from '@/components/Artifacts/ArtifactDraftParts';
import { ArtifactLiveFigure, type FigureGrowth } from '@/components/Artifacts/ArtifactLiveFigure';
import { ArtifactFigureChoice, ArtifactLookChoices } from '@/components/Artifacts/ArtifactLookChoices';
import { ArtifactRecordPicker, type PickerRecord } from '@/components/Artifacts/ArtifactRecordPicker';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CLEARED_LOOK, changeArtifactLook, describeFigure, oneFigure, oneFigurePart, openArtifactDraft, savedNote, type ConnectionDraft } from '@/lib/artifact-editing';
import { countOf, figureOf, recordTitle } from '@/lib/artifact-map-records';
import {
  ARTIFACT_NODE_LIMIT, ARTIFACT_TITLE_LIMIT, artifactRecordKey, newArtifactNode, prepareArtifactSave, removeArtifactNode,
  type Artifact, type ArtifactLink, type ArtifactLook,
} from '@/lib/artifacts';

export type EditableArtifact = Artifact & { recordRevision?: number };

/** A question to answer before something is lost. */
type Question = { title: string; description: string; confirm: string; cancel: string; onYes: () => void; onNo?: () => void };

const LEAVE = { title: 'Leave without saving?', description: 'Your changes to this Artifact will be lost.', confirm: 'Leave', cancel: 'Keep editing' };
/* An Inquiry can be a long sentence, and what it became is the news. */
const quoted = (title: string) => `“${title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title}”`;

/* Making an Artifact: name it, choose its figure, add records, connect them and
   choose how it is drawn. The live figure answers every change. */
export function ArtifactEditor({ initial, records, reviewMode, onBack, onSave }: {
  initial: EditableArtifact;
  records: ReadonlyMap<string, PickerRecord>;
  reviewMode: boolean;
  onBack: () => void;
  onSave: (artifact: EditableArtifact) => Promise<EditableArtifact>;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => openArtifactDraft(initial));
  const [saved, setSaved] = useState(draft);
  const [saving, setSaving] = useState(false);
  const [writing, setWriting] = useState<ConnectionDraft>(EMPTY_CONNECTION);
  const [grown, setGrown] = useState<FigureGrowth>();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [question, setQuestion] = useState<Question>();
  const [asking, setAsking] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  /* A save can finish while a question is open, so an answer acts on the draft as it is then. */
  const latest = useRef({ draft, writing });
  useEffect(() => { latest.current = { draft, writing }; }, [draft, writing]);

  const shape = figureOf(draft);
  const inside = useMemo(() => new Set(draft.nodes.map(({ record }) => artifactRecordKey(record))), [draft.nodes]);
  const nameOf = (key: string) => recordTitle(records, key, draft.nodes.find(({ record }) => artifactRecordKey(record) === key)?.record.type);
  const main = shape.stars.find((star) => star.main);
  const unsaved = draft !== saved || Boolean(writing.explanation.trim());

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  const ask = useCallback((next: Question) => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuestion(next);
    setAsking(true);
  }, []);

  /* Closing the tab and moving to another page both ask first. */
  useEffect(() => {
    if (!unsaved) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    const beforeNavigation = (event: Event) => {
      const { waitUntil } = (event as CustomEvent<{ waitUntil: (answer: Promise<boolean>) => void }>).detail;
      waitUntil(new Promise((resolve) => ask({ ...LEAVE, onYes: () => resolve(true), onNo: () => resolve(false) })));
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('noesis:before-navigation', beforeNavigation);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('noesis:before-navigation', beforeNavigation);
    };
  }, [ask, unsaved]);

  /* Every change goes through here. `keys` are the records whose parts it grew;
     a change of figure draws the whole of the new one. */
  function edit(next: EditableArtifact, says = '', keys: readonly string[] = [], link = false) {
    const before = shape.figure;
    const after = figureOf(next);
    const redrawn = after.figure !== before;
    setDraft(next);
    setError('');
    setNote([says, redrawn && says ? `Your records now suggest ${oneFigure(after.figure)}.` : ''].filter(Boolean).join(' '));
    if (redrawn) setGrown({ keys: new Set(after.stars.map(({ key }) => key)) });
    else if (keys.length) setGrown({ keys: new Set(keys), link });
  }

  const changeLook = (change: Partial<ArtifactLook>) => {
    edit(changeArtifactLook(draft, change));
    if (change === CLEARED_LOOK) setNote('Your choices are cleared. Your records decide again.');
  };

  function add(record: PickerRecord) {
    if (draft.nodes.length >= ARTIFACT_NODE_LIMIT) return;
    const next = { ...draft, nodes: [...draft.nodes, newArtifactNode(record, draft.nodes)] };
    edit(next, `${quoted(record.title)} is now ${oneFigurePart(figureOf(next).figure, record.type)}.`, [artifactRecordKey(record)]);
  }

  function focusNext(heading: string, buttons: string, index: number) {
    requestAnimationFrame(() => {
      const left = page.current?.querySelectorAll<HTMLElement>(buttons);
      returnFocus.current = left?.[Math.min(index, left.length - 1)] ?? page.current?.querySelector<HTMLElement>(heading) ?? null;
      returnFocus.current?.focus();
    });
  }

  function removeLink({ id, from, to, explanation }: ArtifactLink, index: number) {
    const act = () => {
      const now = latest.current.draft;
      edit({ ...now, links: now.links.filter((link) => link.id !== id) }, 'Connection removed.');
      focusNext('[data-artifact-links] h3', '[data-remove-link]', index);
    };
    if (!explanation.trim()) act();
    else ask({
      title: 'Remove this connection?', description: `What you wrote about ${quoted(nameOf(from))} and ${quoted(nameOf(to))} will go too.`,
      confirm: 'Remove', cancel: 'Keep it', onYes: act,
    });
  }

  function remove(key: string, fromList: boolean) {
    const lost = draft.links.filter(({ from, to }) => from === key || to === key).length;
    const index = draft.nodes.findIndex(({ record }) => artifactRecordKey(record) === key);
    const act = () => {
      edit(removeArtifactNode(latest.current.draft, key), `Removed ${quoted(nameOf(key))}${lost ? ` and ${countOf(lost, 'connection')}` : ''}.`);
      if (!fromList) return;
      // The button that was pressed is gone, so focus moves to the next one.
      focusNext('[data-artifact-records]', '[data-artifact-records] ~ ul li > button', index);
    };
    if (!lost) act();
    else ask({
      title: 'Remove this record?', description: `${quoted(nameOf(key))} has ${countOf(lost, 'connection')} here. What you wrote about ${lost === 1 ? 'it' : 'them'} will go too.`,
      confirm: 'Remove', cancel: 'Keep it', onYes: act,
    });
  }

  async function save() {
    if (saving) return;
    setNote('');
    try {
      prepareArtifactSave(draft, new Date().toISOString());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Check this Artifact and try again.');
      (draft.title.trim() ? page.current?.querySelector<HTMLElement>('textarea[data-empty]') : nameField.current)?.focus();
      return;
    }
    setSaving(true);
    setError('');
    try {
      const artifact = await onSave(draft);
      setSaved(artifact);
      // Anything changed while it was saving is kept, and is still unsaved.
      setDraft((current) => current === draft ? artifact : { ...current, recordRevision: artifact.recordRevision, dateCreated: artifact.dateCreated });
      setNote(savedNote(latest.current.draft !== draft, latest.current.writing.explanation));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save this Artifact.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div ref={page} className="noesis-artifact-editor">
      <div className="noesis-artifact-editor__choices">
        <div className="noesis-artifact-editor__top">
          <Button type="button" variant="outline" onClick={() => unsaved ? ask({ ...LEAVE, onYes: onBack }) : onBack()}><ArrowLeft aria-hidden="true" />Back to Artifacts</Button>
          <h2 ref={heading} tabIndex={-1} className="outline-none">{saved.dateCreated ? 'Edit Artifact' : 'New Artifact'}</h2>
        </div>
        <div className="noesis-artifact-editor__section">
          <label className="grid gap-1.5"><span className="noesis-artifact-editor__label">Name</span>
            <Input ref={nameField} value={draft.title} maxLength={ARTIFACT_TITLE_LIMIT} autoComplete="off"
              aria-invalid={error && !draft.title.trim() ? true : undefined} onChange={(event) => edit({ ...draft, title: event.target.value })} />
          </label>
          <LimitNote value={draft.title} limit={ARTIFACT_TITLE_LIMIT} of="A name" />
        </div>
        <ArtifactFigureChoice draft={draft} onChange={changeLook} />
        <ArtifactRecordPicker records={records} inside={inside} figure={shape.figure}
          onToggle={(record, adding) => adding ? add(record) : remove(artifactRecordKey(record), false)} />
        <ArtifactDraftRecords nodes={draft.nodes} records={records} shape={shape} reviewMode={reviewMode} onRemove={(key) => remove(key, true)}
          onOpenRecord={(event, path) => {
            if (!unsaved || event.metaKey || event.ctrlKey || event.shiftKey) return;
            event.preventDefault();
            ask({ ...LEAVE, onYes: () => router.push(path) });
          }} />
        <ArtifactDraftConnections nodes={draft.nodes} links={draft.links} records={records} writing={writing} onWriting={setWriting}
          onAdd={(connection) => {
            edit({ ...draft, links: [...draft.links, { id: crypto.randomUUID(), ...connection }] },
              `${quoted(nameOf(connection.from))} and ${quoted(nameOf(connection.to))} are connected.`, [connection.from, connection.to], true);
            setWriting(EMPTY_CONNECTION);
          }}
          onClearWriting={(cleared) => ask({
            title: 'Clear what you wrote?', description: 'It is not part of a connection yet, so it will be lost.', confirm: 'Clear', cancel: 'Keep it',
            onYes: () => { setWriting(EMPTY_CONNECTION); requestAnimationFrame(() => { cleared(); returnFocus.current = document.activeElement as HTMLElement; }); },
          })}
          onRemove={removeLink} onChange={(links) => edit({ ...draft, links })} />
        <ArtifactLookChoices draft={draft} records={records} onChange={changeLook} />
      </div>
      <ArtifactLiveFigure draft={draft} shape={shape} grown={grown} note={note} error={error} saving={saving} onSave={() => void save()}
        description={describeFigure(shape.figure, draft.nodes.map(({ record }) => record.type), draft.links.length, main && nameOf(main.key))}
        hint={unsaved ? 'Not saved yet.' : draft.nodes.length ? 'All changes saved.' : 'Add a record and watch its part grow.'} />
      <ConfirmActionDialog open={asking} title={question?.title ?? ''} description={question?.description ?? ''}
        confirmLabel={question?.confirm} cancelLabel={question?.cancel} returnFocusRef={returnFocus}
        onConfirm={() => question?.onYes()} onOpenChange={(open) => { if (!open) { question?.onNo?.(); setAsking(false); } }} />
    </div>
  );
}
