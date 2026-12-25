'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useHistoryRecords, echoes, capsules, type CapsuleSummary, type EchoSummary, type DemoWorkspace } from './use-history-records';
import { localDateKey } from '@/lib/calendar';
import type { DemoCapsule, DemoEcho } from '@/lib/demo-product-client';
import { recordStageTone, thinkingHistoryDate } from '@/lib/evolution-history';
import { capsuleInput, capsuleReady, echoInput } from '@/lib/product-records';
import type { ThinkingEvent } from '@/lib/types';
import { motionResponds } from '@/lib/motion';

const day = 86_400_000;
const localTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
};
const onDate = (value: string) => {
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
};

/* "Nine months ago" is the part that makes an Echo land, so it is said in
   words rather than left as a date the reader has to subtract. */
function howLongAgo(value: string, now: number) {
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return '';
  const days = Math.max(0, Math.round((now - time) / day));
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 31) return `${days} days ago`;
  const months = Math.round(days / 30.4);
  if (months < 18) return `${months} ${months === 1 ? 'month' : 'months'} ago`;
  const years = Math.round(days / 365.25);
  return `${years} ${years === 1 ? 'year' : 'years'} ago`;
}

/* A sound coming back: two rings go out from where you touched, and one
   returns from the edge and closes on that point. Drawn as DOM rings so the
   hairline stays thin while it grows. Nothing is drawn in calm motion. */
function ripple(host: HTMLElement | null, x: number, y: number, withReturn = false) {
  if (!host || !motionResponds()) return;
  const kinds = withReturn ? ['', 'r2', 'back'] : ['', 'r2'];
  for (const kind of kinds) {
    const ring = document.createElement('span');
    ring.className = `noesis-echo-ring ${kind}`.trim();
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    host.appendChild(ring);
    window.setTimeout(() => ring.remove(), 2000);
  }
}

export function EchoesPanel({ uid, offline, events }: DemoWorkspace & { events: readonly ThinkingEvent[] }) {
  const history = useHistoryRecords<EchoSummary, DemoEcho>({ uid, offline }, echoes);
  const now = Date.now();
  const candidates = events
    .filter((event) => typeof event.summary === 'string' && event.summary.trim())
    .map((event) => ({ id: event.id, summary: event.summary, time: thinkingHistoryDate(event.createdAt), type: event.entityType }))
    .filter(({ id, time }) => id && time > 0 && Number.isFinite(time))
    .sort((a, b) => a.time - b.time)
    .map((event) => ({ ...event, at: new Date(event.time).toISOString() }));
  const [chosen, setChosen] = useState('');
  const [reflection, setReflection] = useState('');
  const [existing, setExisting] = useState<DemoEcho | null>(null);
  const panel = useRef<HTMLElement>(null);
  const quote = useRef<HTMLQuoteElement>(null);
  const chosenCandidate = candidates.find(({ id }) => id === chosen);
  const event = existing
    ? { id: existing.eventId, summary: existing.summary, at: existing.occurredAt, type: chosenCandidate?.type || 'evolution' }
    : chosenCandidate;
  /* The raised echo takes the colour of the kind of record it came from, and
     so does the item you pressed, so one kind is one colour across the page. */
  const tone = recordStageTone(event?.type || '');

  function openEcho(id: string) {
    void history.run(async () => {
      const saved = await history.open(id);
      setChosen(saved.eventId);
      setExisting(saved);
      setReflection(saved.reflection);
    });
  }

  function saveEcho() {
    if (!event) return;
    void history.run(async () => {
      const input = echoInput.parse({
        id: existing?.id ?? crypto.randomUUID(), expectedRevision: existing?.recordRevision ?? null, eventId: event.id, reflection: reflection.trim(),
      });
      const source = candidates.find(({ id }) => id === input.eventId);
      if (!source) throw new Error('The original Evolution event is unavailable.');
      const saved = await history.save(input, (record) => ({
        ...record, eventId: source.id, occurredAt: source.at, summary: source.summary.slice(0, 2000), reflection: input.reflection,
      }));
      setExisting(saved);
      history.setStatus('Private Echo saved.');
    });
  }

  return (
    <div className="grid gap-5 pb-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
      <section className="min-w-0 space-y-3" aria-labelledby="echo-choose-heading">
        <div>
          <h2 id="echo-choose-heading" className="text-sm font-semibold">Choose something to hear again</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">Nothing is chosen for you and nothing arrives on its own. Pick one recorded event and read it as it was written.</p>
        </div>
        {candidates.length ? (
          <ul className="max-h-[32rem] space-y-1.5 overflow-y-auto overscroll-contain pr-1">
            {candidates.map(({ id, summary, at, type }) => (
              <li key={id}>
                <button type="button" aria-pressed={id === chosen}
                  disabled={history.busy || history.loading}
                  onClick={(press) => {
                    // It sounds where you pressed first, in this record's own
                    // colour, and then again across the panel.
                    const item = press.currentTarget.getBoundingClientRect();
                    ripple(press.currentTarget, press.clientX - item.left, press.clientY - item.top);
                    // The chosen event comes back across the panel, so the ring
                    // closes on the words rather than on the list.
                    window.requestAnimationFrame(() => {
                      const host = panel.current, words = quote.current;
                      if (!host || !words) return;
                      const box = host.getBoundingClientRect(), at = words.getBoundingClientRect();
                      ripple(host, at.left - box.left + Math.min(at.width / 2, 160), at.top - box.top + at.height / 2, true);
                    });
                    const saved = history.records.find((item) => item.eventId === id);
                    if (saved) openEcho(saved.id);
                    else { setChosen(id); setExisting(null); setReflection(''); history.setStatus(''); }
                  }}
                  data-stage-tone={recordStageTone(type)}
                  className="noesis-echo-kind relative w-full overflow-hidden rounded-xl border border-l-[3px] border-border border-l-[hsl(var(--stage))] bg-card p-3 text-left transition hover:border-foreground/30 hover:border-l-[hsl(var(--stage))] aria-pressed:border-[hsl(var(--stage))] aria-pressed:bg-[hsl(var(--stage)/.08)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="relative z-10 block text-xs uppercase tracking-wide text-[hsl(var(--stage))]">{onDate(at)} · {type}</span>
                  <span className="mt-1.5 block text-sm [overflow-wrap:anywhere]">{summary}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">There are no recorded events to echo yet.</p>}
      </section>

      <section ref={panel} className="noesis-echo-panel noesis-echo-kind min-w-0 space-y-4 rounded-2xl border-l-[3px] bg-card p-6" aria-labelledby="echo-heading"
        data-stage-tone={event ? tone : undefined}
        onPointerDown={(pointer) => {
          if ((pointer.target as HTMLElement).closest('textarea,button,input,a,label')) return;
          const box = pointer.currentTarget.getBoundingClientRect();
          ripple(pointer.currentTarget, pointer.clientX - box.left, pointer.clientY - box.top);
        }}>
        {event ? <>
          {/* It does not sound once and stop. While the moment is raised the
              rings keep going out from it, in this record kind's colour. */}
          <div className="noesis-echo-rings" aria-hidden="true"><i /><i /><i /></div>
          <p className="noesis-echo-label text-xs uppercase tracking-wide">An Echo · {onDate(event.at)}, {howLongAgo(event.at, now)} · {String(event.type || 'record').replace(/_/g, ' ')}</p>
          <blockquote ref={quote} key={event.id} id="echo-heading" className="noesis-echo-heard font-serif text-xl italic leading-snug [overflow-wrap:anywhere]">{event.summary}</blockquote>
          <p className="text-sm text-muted-foreground">It comes back with its own date and its own words. Your response is saved separately as a private Echo.</p>
          {existing && <p className="text-xs uppercase tracking-wide text-muted-foreground">Last saved {onDate(existing.dateUpdated)}</p>}
            <label className="grid gap-1.5 text-sm font-medium">How does it read today?
              <Textarea rows={5} disabled={history.busy} value={reflection} maxLength={16_000} onChange={(e) => setReflection(e.target.value)} placeholder="Write what you think now." />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!reflection.trim() || history.busy} onClick={saveEcho}>Save Echo</Button>
              <Button variant="ghost" disabled={history.busy} onClick={() => { setChosen(''); setExisting(null); setReflection(''); history.setStatus(''); }}>Put it back</Button>
            </div>
        </> : (
          <p id="echo-heading" className="py-10 text-center text-sm text-muted-foreground">Choose an event on the left to raise it as an Echo.</p>
        )}
        {history.records.length > 0 && (
          <div className="space-y-2 border-t border-border pt-4">
            <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Answered Echoes</h3>
            <ul className="space-y-1 text-sm text-muted-foreground">
              {history.records.map((echo) => (
                <li key={echo.id}><Button variant="ghost" disabled={history.busy} className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={() => openEcho(echo.id)}>{onDate(echo.occurredAt)} · {echo.summary.slice(0, 90)}</Button></li>
              ))}
            </ul>
          </div>
        )}
        {history.next && <Button variant="outline" disabled={history.busy} onClick={history.loadMore}>Load more Echoes</Button>}
        <HistoryStatus {...history} />
      </section>
    </div>
  );
}

export function CapsulesPanel({ uid, offline }: DemoWorkspace) {
  const history = useHistoryRecords<CapsuleSummary, DemoCapsule>({ uid, offline }, capsules);
  const now = new Date();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [revisitDate, setRevisitDate] = useState(() => localDateKey());
  const [editing, setEditing] = useState<DemoCapsule | null>(null);
  const [open, setOpen] = useState<DemoCapsule | null>(null);
  const [sealing, setSealing] = useState<{ key: string; title: string; body: string; opens: string } | null>(null);
  const timeZone = editing?.timeZone ?? localTimeZone();
  const ready = history.records.filter((capsule) => capsuleReady(capsule.revisitDate, capsule.timeZone, now));
  const waiting = history.records.filter((capsule) => !capsuleReady(capsule.revisitDate, capsule.timeZone, now))
    .sort((a, b) => a.revisitDate.localeCompare(b.revisitDate));

  function resetForm() {
    setEditing(null);
    setTitle('');
    setBody('');
    setRevisitDate(localDateKey());
  }

  function editCapsule(id: string) {
    void history.run(async () => {
      const capsule = await history.open(id);
      setEditing(capsule);
      setTitle(capsule.title);
      setBody(capsule.body);
      setRevisitDate(capsule.revisitDate);
    });
  }

  function saveCapsule() {
    void history.run(async () => {
      const parsed = capsuleInput.safeParse({ id: editing?.id ?? crypto.randomUUID(), expectedRevision: editing?.recordRevision ?? null, title, body, revisitDate, timeZone });
      if (!parsed.success) throw new Error('Enter a title, a message, and a valid revisit date.');
      const input = parsed.data;
      if (editing && !capsuleReady(editing.revisitDate, editing.timeZone, new Date())) throw new Error('This capsule is sealed until its date.');
      const saved = await history.save(input, (record) => ({
        ...record, title: input.title, body: input.body, revisitDate: input.revisitDate, timeZone: input.timeZone,
      }));
      setOpen(open?.id === saved.id ? saved : null);
      if (!editing && !capsuleReady(saved.revisitDate, saved.timeZone, new Date()) && motionResponds()) {
        setSealing({ key: saved.id, title: saved.title, body: saved.body, opens: saved.revisitDate });
      }
      resetForm();
      history.setStatus('Private capsule saved.');
    });
  }

  return (
    <div className="grid gap-5 pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
      <div className="min-w-0 space-y-3">
        {sealing && <CapsuleSeal key={sealing.key} title={sealing.title} body={sealing.body} opens={sealing.opens} onDone={() => setSealing(null)} />}
        {!history.loading && !history.records.length && <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No capsules yet. Write a message and choose when to revisit it.</p>}
        {ready.map((capsule) => (
          <article key={capsule.id} className="space-y-3 rounded-2xl border border-[hsl(var(--stage-examine))] bg-card p-5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-xs uppercase tracking-wide text-[hsl(var(--stage-examine))]">Ready · opened at midnight</span>
              <span className="ml-auto text-xs text-muted-foreground">Written {onDate(capsule.dateCreated)}</span>
            </div>
            <h3 className="font-serif text-xl italic">{capsule.title}</h3>
            {open && open.id === capsule.id ? (
              <blockquote className="whitespace-pre-wrap rounded-xl border border-border p-4 text-sm leading-relaxed [overflow-wrap:anywhere]">{open.body}</blockquote>
            ) : <p className="text-sm text-muted-foreground">Ready to revisit in {capsule.timeZone}.</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={history.busy} variant={open?.id === capsule.id ? 'ghost' : 'default'} onClick={() => {
                if (open?.id === capsule.id) setOpen(null);
                else void history.run(async () => setOpen(await history.open(capsule.id)));
              }}>{open?.id === capsule.id ? 'Close it' : 'Read it'}</Button>
              <Button type="button" disabled={history.busy} variant="outline" onClick={() => editCapsule(capsule.id)}>Edit capsule</Button>
            </div>
          </article>
        ))}
        {waiting.filter((capsule) => capsule.id !== sealing?.key).map((capsule) => (
          <article key={capsule.id} className="noesis-capsule-sealed flex items-center gap-4 rounded-2xl border border-border bg-card p-4">
            <svg width="44" height="22" viewBox="0 0 44 22" aria-hidden="true" className="flex-none">
              <rect x="1" y="1" width="42" height="20" rx="10" fill="hsl(var(--page-tone, var(--accent)) / .22)" stroke="hsl(var(--page-tone, var(--accent)))" strokeWidth="2" />
              <rect x="19" y="0" width="6" height="22" fill="hsl(var(--page-tone, var(--accent)))" />
              <circle cx="22" cy="11" r="4.5" fill="hsl(var(--accent))" stroke="hsl(var(--card))" strokeWidth="1.5" />
            </svg>
            <div className="min-w-0">
              <h3 className="font-serif text-lg italic leading-snug [overflow-wrap:anywhere]">{capsule.title}</h3>
              <p className="text-xs text-muted-foreground">Sealed · opens {onDate(`${capsule.revisitDate}T12:00:00`)} ({capsule.timeZone}). It can&apos;t be opened or changed before then.</p>
            </div>
          </article>
        ))}
        {history.next && <Button variant="outline" disabled={history.busy} onClick={history.loadMore}>Load more capsules</Button>}
      </div>

      <section className="min-w-0 space-y-3 rounded-2xl border border-border p-5 lg:sticky lg:top-4" aria-labelledby="capsule-write-heading">
        <h2 id="capsule-write-heading" className="text-sm font-semibold">{editing ? 'Edit capsule' : 'Write a capsule'}</h2>
        <label className="grid gap-1.5 text-sm font-medium">Title
          <Input disabled={history.busy} value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} placeholder="To myself, next June" />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">What you want to say
          <Textarea disabled={history.busy} rows={5} value={body} maxLength={16_000} onChange={(event) => setBody(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">Opens on
          <Input disabled={history.busy} type="date" value={revisitDate} onChange={(event) => setRevisitDate(event.target.value)} />
        </label>
        <p className="text-xs text-muted-foreground">It becomes ready at midnight on that date in {timeZone}, and waits here. Nothing is emailed or pushed.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={history.busy || history.loading || !title.trim() || !body.trim() || !revisitDate} onClick={saveCapsule}>Save capsule</Button>
          {editing && <Button type="button" variant="outline" disabled={history.busy} onClick={resetForm}>Cancel edit</Button>}
        </div>
        <HistoryStatus {...history} />
      </section>
    </div>
  );
}

/* Save folds the note in, the two halves close, the band and seal go on, and
   it sinks below the line. Four short steps, each under the app's 620ms. */
function CapsuleSeal({ title, body, opens, onDone }: { title: string; body: string; opens: string; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => {
    const timers = [
      window.setTimeout(() => setStep(1), 60),
      window.setTimeout(() => setStep(2), 520),
      window.setTimeout(() => setStep(3), 1120),
      window.setTimeout(() => done.current(), 2100),
    ];
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);
  return (
    <div className="noesis-cap-stage" data-step={step} role="status" aria-label={`Capsule sealed. Opens ${onDate(`${opens}T12:00:00`)}.`}>
      <div className="noesis-cap-note" aria-hidden="true"><b>{title}</b><span>{body.slice(0, 70)}</span></div>
      <div className="noesis-cap-shell" aria-hidden="true"><span className="half l" /><span className="half r" /><span className="band" /><span className="seal" /></div>
      <div className="noesis-cap-ground" aria-hidden="true" />
      <div className="noesis-cap-until" aria-hidden="true">Sealed · opens {onDate(`${opens}T12:00:00`)}</div>
    </div>
  );
}

function HistoryStatus({ loading, status, error }: { loading: boolean; status: string; error: string }) {
  return (
    <>
      {loading && <p role="status" className="text-sm">Opening saved items…</p>}
      {status && <p role="status" className="text-sm">{status}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </>
  );
}
