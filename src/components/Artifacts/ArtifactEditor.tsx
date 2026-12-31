'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArtifactConflictDialogs, type ConflictStep } from '@/components/Artifacts/ArtifactConflictDialogs';
import { ArtifactDraftConnections, ArtifactDraftRecords, EMPTY_CONNECTION, LimitNote } from '@/components/Artifacts/ArtifactDraftParts';
import { ArtifactLiveFigure, type FigureGrowth } from '@/components/Artifacts/ArtifactLiveFigure';
import { ArtifactFigureChoice, ArtifactLookChoices } from '@/components/Artifacts/ArtifactLookChoices';
import { ArtifactRecordPicker, type PickerRecord } from '@/components/Artifacts/ArtifactRecordPicker';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { BEFORE_LEAVING_EVENT, type LeaveRequest } from '@/lib/leave-guard';
import { CLEARED_LOOK, changeArtifactLook, describeFigure, oneFigure, oneFigurePart, openArtifactDraft, savedNote, type ConnectionDraft } from '@/lib/artifact-editing';
import { earnedFigure, toLight, countOf, figureOf, recordTitle } from '@/lib/artifact-map-records';
import {
  ARTIFACT_NODE_LIMIT, ARTIFACT_TITLE_LIMIT, artifactRecordKey, newArtifactNode, prepareArtifactSave, removeArtifactNode,
  type ArtifactLink, type ArtifactLook,
} from '@/lib/artifacts';
import { artifactCopy, hasCode, saveArtifact, saveProblem, type StoredArtifact } from '@/lib/artifact-saving';

/** A question to answer before something is lost. */
type Question = { title: string; description: string; confirm: string; cancel: string; onYes: () => void; onNo?: () => void };

const LEAVE = { title: 'Leave without saving?', description: 'Your changes to this Artifact will be lost.', confirm: 'Leave', cancel: 'Keep editing' };
/* An Inquiry can be a long sentence, and what it became is the news. */
const quoted = (title: string) => `“${title.length > 60 ? `${title.slice(0, 57).trimEnd()}…` : title}”`;

/* Making an Artifact: name it, choose its figure, add records, connect them and
   choose how it is drawn. The live figure answers every change. */
export function ArtifactEditor({ initial, records, names, reviewMode, onBack, onSave, onReopen }: {
  initial: StoredArtifact;
  records: ReadonlyMap<string, PickerRecord>;
  /** The names of the person's Artifacts, so a copy can have its own. */
  names: readonly string[];
  reviewMode: boolean;
  /** `id` is the Artifact last saved here: a copy has its own. */
  onBack: (id: string) => void;
  onSave: (artifact: StoredArtifact) => Promise<StoredArtifact>;
  /** The Artifact as it is stored now, or null when it was deleted. */
  onReopen: (id: string) => Promise<StoredArtifact | null>;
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
  /* The version a save met. Null when the Artifact was deleted. */
  const [conflict, setConflict] = useState<{ latest: StoredArtifact | null }>();
  const [step, setStep] = useState<ConflictStep>();
  const stepNow = useRef<ConflictStep>(undefined);
  /* Sent and not yet answered, so a save whose reply was lost is known as the person's own. */
  const sent = useRef<StoredArtifact[]>([]);
  /* A copy keeps its ID until it is saved, so trying again never makes two. */
  const copyId = useRef('');
  const page = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  /* A save can finish while a question is open, so an answer acts on the draft as it is then. */
  const latest = useRef({ draft, writing });
  useEffect(() => { latest.current = { draft, writing }; }, [draft, writing]);

  const shape = useMemo(() => earnedFigure(draft, records), [draft, records]);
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
      const { waitUntil, ready } = (event as CustomEvent<LeaveRequest>).detail;
      // After Back or Forward, the address must be the editor's again before the question shows.
      waitUntil(ready.then(() => new Promise((resolve) => ask({ ...LEAVE, onYes: () => resolve(true), onNo: () => resolve(false) }))));
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener(BEFORE_LEAVING_EVENT, beforeNavigation);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener(BEFORE_LEAVING_EVENT, beforeNavigation);
    };
  }, [ask, unsaved]);

  /* Every change goes through here. `keys` are the records whose parts it grew;
     a change of figure draws the whole of the new one. */
  function edit(next: StoredArtifact, says = '', keys: readonly string[] = [], link = false) {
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
    edit(next, `${quoted(record.title)} is now ${oneFigurePart(figureOf(next).figure, record.type)}${toLight(record) ? `, not lit yet. To light it, ${toLight(record)}` : ''}.`, [artifactRecordKey(record)]);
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
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    try { await send(draft, draft); } catch (cause) { setError(saveProblem(cause)); }
  }

  /** Saves `artifact`, which is `from` itself or a copy of it. */
  async function send(from: StoredArtifact, artifact: StoredArtifact) {
    setSaving(true);
    setError('');
    try {
      const result = await saveArtifact({ draft: artifact, sent: sent.current, save: onSave, reopen: onReopen });
      if ('latest' in result) {
        if (artifact !== from) { copyId.current = ''; throw new Error('The copy could not be saved. Try again.'); }
        setConflict(result);
        // Even with nothing changed since the last save, what is on screen is no longer what is stored.
        setDraft((current) => ({ ...current }));
        goTo('choose');
        return;
      }
      const { saved: stored } = result;
      setSaved(stored);
      // Anything changed while it was saving is kept, and is still unsaved.
      setDraft((current) => current === from ? stored : { ...current, id: stored.id, recordRevision: stored.recordRevision, dateCreated: stored.dateCreated });
      const says = savedNote(latest.current.draft !== from, latest.current.writing.explanation);
      setNote(artifact === from ? says : says.replace('Saved.', `Saved as ${quoted(stored.title)}.`));
    } finally {
      setSaving(false);
    }
  }

  function goTo(next: ConflictStep) {
    stepNow.current = next;
    setStep(next);
  }

  async function saveCopy() {
    const from = latest.current.draft;
    copyId.current ||= crypto.randomUUID();
    try {
      await send(from, artifactCopy(from, copyId.current, conflict?.latest ? [...names, conflict.latest.title] : names));
    } catch (cause) {
      throw new Error(hasCode(cause, 'record_unavailable')
        ? 'A record in this Artifact is no longer in your collection. Keep editing, remove it, then save again.' : saveProblem(cause));
    }
    copyId.current = '';
    goTo(undefined);
  }

  async function openLatest() {
    let stored: StoredArtifact | null;
    try { stored = await onReopen(draft.id); } catch { throw new Error('The latest version could not be opened. Your changes are still here. Try again.'); }
    if (!stored) {
      setConflict({ latest: null });
      goTo('choose');
      return;
    }
    const opened = openArtifactDraft(stored);
    sent.current = [];
    setDraft(opened);
    setSaved(opened);
    setWriting(EMPTY_CONNECTION);
    setNote('This is the latest version.');
    returnFocus.current = heading.current;
    goTo(undefined);
  }

  /* Closed without an answer: the draft is still here, and saving asks again. */
  function leaveConflict(from: ConflictStep) {
    if (stepNow.current !== from) return;
    goTo(undefined);
    setError(conflict?.latest ? 'Not saved: there is a newer version. Save again to choose.' : 'Not saved: this Artifact was deleted. Save again to choose.');
  }

  return (
    <div ref={page} className="noesis-artifact-editor">
      <div className="noesis-artifact-editor__choices">
        <div className="noesis-artifact-editor__top">
          <Button type="button" variant="outline" onClick={() => unsaved ? ask({ ...LEAVE, onYes: () => onBack(saved.id) }) : onBack(saved.id)}><ArrowLeft aria-hidden="true" />Back to Artifacts</Button>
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
      <ArtifactConflictDialogs step={step} deleted={!conflict?.latest} returnFocusRef={returnFocus}
        onCopy={saveCopy} onReplace={() => goTo('replace')} onLatest={openLatest} onLeave={leaveConflict} />
    </div>
  );
}
