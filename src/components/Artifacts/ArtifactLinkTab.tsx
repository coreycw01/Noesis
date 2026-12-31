'use client';

import { Copy, ExternalLink, Link2 } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArtifactRecordIcon } from '@/components/Artifacts/ArtifactRecordIcon';
import { PublicArtifactMap } from '@/components/Profile/PublicArtifactMap';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { artifactRecordKey } from '@/lib/artifacts';
import { toLight, type MapRecord } from '@/lib/artifact-map-records';
import type { ShareableArtifact } from '@/lib/artifact-poster-image';
import {
  artifactPublication, artifactShareId, figureNote, previewWithoutServer, privateNote, samePublication, shareableRecords, sharedConnections, shareWithId, sharingChoices,
  type ArtifactPublication, type FigureSetting,
} from '@/lib/artifact-sharing';
import { requestDemoProduct } from '@/lib/demo-product-client';
import type { PublicProjection } from '@/lib/product-sharing';

type Grant = { id: string; token: string; revision: number; publication: ArtifactPublication };
type Preview = { sent: string; projection: PublicProjection; confirmation: string };
const reason = (cause: unknown, otherwise: string) => cause instanceof Error && cause.message ? cause.message : otherwise;

const FIGURES: { value: FigureSetting; label: string; text: string }[] = [
  { value: 'whole', label: 'Whole figure', text: 'Private records keep their star, without a name.' },
  { value: 'public', label: 'Public records only', text: 'The figure is drawn from the records you tick. Nothing shows that there are others.' },
];

function Tick({ checked, disabled, onChange, children }: { checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; children: React.ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-w-0 items-start gap-3 py-2 max-sm:min-h-11">
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(next) => onChange(next === true)} />
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer text-sm leading-5 [overflow-wrap:anywhere]">{children}</label>
    </div>
  );
}

/* A public link to one Artifact: choose, see exactly what a visitor will get,
   publish, and stop. What is previewed is what the server would send, and it
   publishes only what was previewed. */
export function ArtifactLinkTab({ artifact: shared, records, canPublish }: {
  artifact: ShareableArtifact; records: ReadonlyMap<string, MapRecord>; canPublish: boolean;
}) {
  const artifact = useMemo(() => ({ ...shared, nodes: shared.nodes ?? [], links: shared.links ?? [], dateCreated: '', dateUpdated: '' }), [shared]);
  const shareId = artifactShareId(artifact.id);
  const [grant, setGrant] = useState<Grant | null>();
  const [choices, setChoices] = useState(() => sharingChoices(undefined, artifact));
  const [preview, setPreview] = useState<Preview>();
  const [attempt, setAttempt] = useState(0);
  /** The attempt the link was last read on. After a conflict it is read again before anything else is sent. */
  const [readOn, setReadOn] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);
  /** Why the link or its preview could not be read, and why the last thing done did not work. */
  const [linkError, setLinkError] = useState('');
  const [previewError, setPreviewError] = useState('');
  const error = linkError || previewError;
  const [failed, setFailed] = useState('');
  const known = useRef(false);
  const [note, setNote] = useState('');
  const address = useRef<HTMLInputElement>(null);
  const publishButton = useRef<HTMLButtonElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const radios = useId();

  const { figure, ticked, explained } = choices;
  const offered = useMemo(() => shareableRecords(artifact, records), [artifact, records]);
  const publication = useMemo(() => artifactPublication({ artifact, records, ticked, explained, figure, profileSlug: grant?.publication.profileSlug ?? null }),
    [artifact, records, ticked, explained, figure, grant]);
  const connections = useMemo(() => sharedConnections(artifact, new Set(offered.filter(({ key }) => ticked.has(key)).map(({ key }) => key))), [artifact, offered, ticked]);
  const sent = JSON.stringify(publication);
  const ready = !canPublish || grant !== undefined;
  /* Until the saved link is known its choices would replace whatever was ticked. */
  const locked = busy || !ready;
  const waiting = busy || (canPublish && readOn !== attempt);
  const current = preview?.sent === sent;
  const projection = preview?.projection;
  /* A visitor's figure is drawn whole, so a new link waits until every part in it is lit. A link already out keeps working. */
  const waitingFor = grant ? [] : artifact.nodes.map(({ record }) => records.get(artifactRecordKey(record)))
    .filter((record): record is MapRecord => Boolean(record && toLight(record) && (figure === 'whole' || ticked.has(artifactRecordKey(record)))));
  const empty = figure === 'public' && !publication.records.length;

  /* An existing link opens with its own choices. */
  useEffect(() => {
    if (!canPublish) return;
    const controller = new AbortController();
    requestDemoProduct<Grant[]>(`sharing/?id=${encodeURIComponent(shareId)}`, { signal: controller.signal }).then((shares) => {
      if (controller.signal.aborted) return;
      const found = shareWithId(shares, shareId);
      setGrant(found ?? null);
      setReadOn(attempt);
      setLinkError('');
      // Looking again after a problem must not undo what the person has ticked since.
      if (found && !known.current) setChoices(sharingChoices(found.publication, artifact));
      known.current = true;
    }).catch((cause: unknown) => { if (!controller.signal.aborted) setLinkError(reason(cause, 'Your link could not be checked.')); });
    return () => controller.abort();
    // Only opening the tab, or trying again, reads the saved choices.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canPublish, shareId, attempt]);

  useEffect(() => {
    if (!ready) return;
    if (!canPublish) { setPreview({ sent, projection: previewWithoutServer(publication, artifact, records), confirmation: '' }); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      requestDemoProduct<Omit<Preview, 'sent'>>('sharing/', { method: 'POST', body: { action: 'preview', publication }, signal: controller.signal })
        .then((result) => { if (!controller.signal.aborted) { setPreview({ ...result, sent }); setPreviewError(''); } })
        .catch((cause: unknown) => { if (!controller.signal.aborted) setPreviewError(reason(cause, 'The preview could not be made.')); });
    }, preview ? 400 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
    // `sent` is the publication itself, written out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent, ready, canPublish, attempt]);

  const choose = (change: Partial<typeof choices>) => { setChoices((now) => ({ ...now, ...change })); setNote(''); setFailed(''); };
  const toggled = (set: ReadonlySet<string>, key: string, on: boolean) => { const next = new Set(set); if (on) next.add(key); else next.delete(key); return next; };
  const allTicked = offered.every(({ key }) => ticked.has(key));

  const published = Boolean(grant && samePublication(grant.publication, publication));
  const url = grant ? `${window.location.origin}/share/${grant.token}/` : '';

  async function act(work: () => Promise<void>, otherwise: string) {
    if (waiting) return;
    setBusy(true);
    setFailed('');
    setNote('');
    try { await work(); } catch (cause) {
      setFailed(reason(cause, otherwise));
      // It may have changed somewhere else, so the link and preview are read again before the next try.
      setPreview(undefined);
      setAttempt((count) => count + 1);
    } finally { setBusy(false); }
  }
  const publish = () => act(async () => {
    if (!current || empty || waitingFor.length || grant === undefined) return;
    const next = await requestDemoProduct<Grant>('sharing/', {
      method: 'POST', body: { action: 'publish', id: shareId, publication, confirmation: preview!.confirmation, expectedRevision: grant?.revision ?? null },
    });
    setGrant(next);
    setNote(grant ? 'Link updated.' : 'Link created. Anyone who has it can open it.');
  }, 'The link could not be published.');
  const stop = () => act(async () => {
    await requestDemoProduct('sharing/', { method: 'POST', body: { action: 'revoke', id: shareId, expectedRevision: grant!.revision } });
    setStopping(false);
    setGrant(null);
    setNote('Sharing stopped. The old link no longer works.');
    publishButton.current?.focus();
  }, 'Sharing could not be stopped.');
  async function copy() {
    try { await navigator.clipboard.writeText(url); setNote('Link copied.'); } catch { address.current?.select(); setNote('Press copy on your keyboard: the link is selected.'); }
  }
  useEffect(() => { if (stopping) keepButton.current?.focus(); }, [stopping]);

  const shownNote = projection?.figure ? privateNote(projection.figure.parts) : '';
  const drawnNote = useMemo(() => projection?.figure ? figureNote(artifact, projection.figure) : '', [artifact, projection]);
  const missing = current ? publication.records.length - projection!.records.length : 0;

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
      <div className="min-w-0 space-y-5">
        {grant && (
          <section aria-label="Your link" className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
            <label className="grid gap-1.5 text-sm font-medium">Your link
              <Input ref={address} readOnly value={url} onFocus={(event) => event.currentTarget.select()} className="font-normal" />
            </label>
            {stopping ? (
              <div role="group" aria-label="Stop sharing" className="space-y-3">
                <p className="text-sm">The link will stop working for everyone, for good. Sharing again makes a new one.</p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="destructive" className="aria-disabled:opacity-45" aria-disabled={waiting} onClick={() => void stop()}>Stop sharing</Button>
                  <Button ref={keepButton} type="button" variant="outline" onClick={() => { setStopping(false); window.setTimeout(() => stopButton.current?.focus()); }}>Keep the link</Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => void copy()}><Copy aria-hidden="true" />Copy</Button>
                <Button type="button" variant="outline" asChild><a href={url} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />Open</a></Button>
                <Button ref={stopButton} type="button" variant="ghost" onClick={() => setStopping(true)}>Stop sharing</Button>
              </div>
            )}
          </section>
        )}
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">What to draw</legend>
          <div className="mt-2 grid gap-2">
            {FIGURES.map(({ value, label, text }) => (
              <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-border p-3 text-sm has-[:checked]:border-accent has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring">
                <input type="radio" name={radios} className="mt-0.5 size-4 shrink-0 accent-[hsl(var(--accent))]" checked={figure === value} disabled={locked} onChange={() => choose({ figure: value })} />
                <span className="min-w-0"><span className="block font-medium">{label}</span><span className="block leading-5 text-muted-foreground">{text}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">What visitors can read</legend>
          {offered.length ? <>
            <div className="mt-1 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{publication.records.length} of {offered.length} ticked</p>
              <Button type="button" variant="ghost" size="sm" disabled={locked} onClick={() => choose({ ticked: new Set(allTicked ? [] : offered.map(({ key }) => key)) })}>{allTicked ? 'Clear all' : 'Tick all'}</Button>
            </div>
            <div className="divide-y divide-border/70">
              {offered.map(({ key, type, title }) => (
                <Tick key={key} checked={ticked.has(key)} disabled={locked} onChange={(on) => choose({ ticked: toggled(ticked, key, on) })}>
                  <span className="flex min-w-0 items-start gap-2"><span className="mt-0.5 shrink-0 text-muted-foreground"><ArtifactRecordIcon kind={type} /></span><span className="min-w-0">{title}</span></span>
                </Tick>
              ))}
            </div>
          </> : <p className="mt-1 text-sm text-muted-foreground">This Artifact has no Concepts or published Works.</p>}
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Only Concepts and published Works can be read by visitors. Everything else stays private.</p>
        </fieldset>
        {connections.length > 0 && (
          <fieldset className="min-w-0">
            <legend className="text-sm font-medium">Why they connect</legend>
            <p className="mt-1 text-sm text-muted-foreground">A line joins these records. Tick one to show what you wrote about it.</p>
            <div className="divide-y divide-border/70">
              {connections.map(({ id, from, to, explanation }) => (
                <Tick key={id} checked={explained.has(id)} disabled={locked} onChange={(on) => choose({ explained: toggled(explained, id, on) })}>
                  <span className="block">{records.get(from)?.title} ↔ {records.get(to)?.title}</span>
                  <span className="mt-0.5 block text-muted-foreground">{explanation}</span>
                </Tick>
              ))}
            </div>
          </fieldset>
        )}
      </div>

      <section aria-label="What a visitor sees" className="min-w-0 space-y-3 md:sticky md:top-0 md:self-start">
        <p className="text-sm font-medium">What a visitor sees</p>
        {projection?.figure ? (
          <div className="transition-opacity aria-busy:opacity-60" aria-busy={!current}><PublicArtifactMap projection={{ ...projection, figure: projection.figure }} /></div>
        ) : <div className="grid h-[23rem] place-items-center rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">{error ? 'No preview yet' : 'Making the preview…'}</div>}
        {/* What is given away is said before it can be published. */}
        {(shownNote || drawnNote) && <div className="space-y-1 rounded-xl border border-border bg-muted/40 p-3 text-sm leading-5">
          {shownNote && <p>{shownNote}</p>}{drawnNote && <p className="text-muted-foreground">{drawnNote}</p>}
        </div>}
        {missing > 0 && <p className="text-sm text-muted-foreground">{missing === 1 ? 'One ticked record is' : `${missing} ticked records are`} hidden from public pages or no longer available, so visitors cannot read {missing === 1 ? 'it' : 'them'}.</p>}
        {empty && <p className="text-sm text-muted-foreground">Tick at least one record, or choose Whole figure.</p>}
        {waitingFor.length > 0 && <div className="space-y-1 rounded-xl border border-border bg-muted/40 p-3 text-sm leading-5">
          <p>A link opens once every part in it is lit. {waitingFor.length} still to light:</p>
          <ul>{waitingFor.slice(0, 4).map((record) => <li key={artifactRecordKey(record)}><b className="font-medium">{record.title}</b>: <span className="text-muted-foreground">{toLight(record)}</span></li>)}</ul>
          {waitingFor.length > 4 && <p className="text-muted-foreground">And {waitingFor.length - 4} more.</p>}
        </div>}
        {canPublish ? (
          <Button ref={publishButton} type="button" className="w-full aria-disabled:opacity-45" aria-disabled={waiting || !current || empty || waitingFor.length > 0 || published} onClick={() => { if (!published) void publish(); }}>
            <Link2 aria-hidden="true" />{busy ? 'Working…' : grant ? published ? 'Link is up to date' : 'Update link' : 'Publish link'}
          </Button>
        ) : <>
          <Button type="button" className="w-full" disabled>Publish link</Button>
          <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">Preview only in this workspace. No public link is created here.</p>
        </>}
        {failed && <p role="alert" className="text-sm text-destructive [overflow-wrap:anywhere]">{failed}</p>}
        {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => { setLinkError(''); setPreviewError(''); setAttempt(attempt + 1); }}>Try again</Button></div>}
        <p role="status" className="text-sm text-muted-foreground empty:sr-only">{note}</p>
        <p className="text-xs leading-5 text-muted-foreground">
          The link follows this Artifact. Later changes to its name, look and ticked records show there too. {figure === 'whole'
            ? 'Records you add show as private ones until you tick them here.' : 'Records you add stay out until you tick them here.'} New connections between ticked records wait until you update the link.
        </p>
      </section>
    </div>
  );
}
