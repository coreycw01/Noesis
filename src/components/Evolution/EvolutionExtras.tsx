'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { commitDemoChanges, demoSessionVersion, readDemoSession, subscribeDemoSession } from '@/lib/demo-session';
import { capsuleReady } from '@/lib/product-records';
import type { ThinkingEvent } from '@/lib/types';

export interface EvolutionEcho {
  id: string;
  eventId: string;
  occurredAt: string;
  summary: string;
  reflection: string;
  dateUpdated: string;
}

export interface TimeCapsule {
  id: string;
  title: string;
  body: string;
  revisitDate: string;
  timeZone: string;
  dateCreated: string;
  dateUpdated: string;
}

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

function useDemoWorkspace(uid: string) {
  useSyncExternalStore(subscribeDemoSession, demoSessionVersion, () => 0);
  return readDemoSession(uid);
}

export function EchoesPanel({ uid, events }: { uid: string; events: readonly ThinkingEvent[] }) {
  const workspace = useDemoWorkspace(uid);
  const echoes = (workspace.echoes ?? []) as EvolutionEcho[];
  const now = Date.now();
  const candidates = events
    .filter((event) => typeof event.summary === 'string' && event.summary.trim())
    .map((event) => ({ id: event.eventId || event.id, summary: event.summary as string, at: event.createdAt as unknown as string, type: event.entityType }))
    .filter(({ id, at }) => id && Date.parse(at) > 0)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const [chosen, setChosen] = useState('');
  const [reflection, setReflection] = useState('');
  const event = candidates.find(({ id }) => id === chosen);
  const existing = echoes.find((echo) => echo.eventId === chosen);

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
                  onClick={() => { setChosen(id); setReflection(''); }}
                  className="w-full rounded-xl border border-border bg-card p-3 text-left transition hover:border-foreground/30 aria-pressed:border-[hsl(var(--stage-act))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="block text-xs uppercase tracking-wide text-muted-foreground">{onDate(at)} · {type}</span>
                  <span className="mt-1.5 block text-sm [overflow-wrap:anywhere]">{summary}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">There are no recorded events to echo yet.</p>}
      </section>

      <section className="min-w-0 space-y-4 rounded-2xl border-l-[3px] border-[hsl(var(--stage-act))] bg-card p-6" aria-labelledby="echo-heading">
        {event ? <>
          <p className="text-xs uppercase tracking-wide text-[hsl(var(--stage-act))]">An Echo · {onDate(event.at)}, {howLongAgo(event.at, now)}</p>
          <blockquote id="echo-heading" className="font-serif text-xl italic leading-snug [overflow-wrap:anywhere]">{event.summary}</blockquote>
          <p className="text-sm text-muted-foreground">It comes back with its own date and its own words. Answering writes a second event today; the original is never edited.</p>
          {existing ? (
            <div className="space-y-2 rounded-xl border border-border p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">You answered this on {onDate(existing.dateUpdated)}</p>
              <p className="text-sm leading-relaxed [overflow-wrap:anywhere]">{existing.reflection}</p>
            </div>
          ) : <>
            <label className="grid gap-1.5 text-sm font-medium">How does it read today?
              <Textarea rows={5} value={reflection} maxLength={16_000} onChange={(e) => setReflection(e.target.value)} placeholder="Write what you think now." />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={!reflection.trim()} onClick={() => {
                const id = crypto.randomUUID();
                const stamp = new Date().toISOString();
                commitDemoChanges(uid, [{
                  path: `users/${uid}/echoes/${id}`,
                  operation: 'create',
                  data: { id, eventId: event.id, occurredAt: event.at, summary: event.summary.slice(0, 2000), reflection: reflection.trim(), dateUpdated: stamp },
                }]);
                setReflection('');
              }}>Record this as an event</Button>
              <Button variant="ghost" onClick={() => { setChosen(''); setReflection(''); }}>Put it back</Button>
            </div>
          </>}
        </> : (
          <p id="echo-heading" className="py-10 text-center text-sm text-muted-foreground">Choose an event on the left to raise it as an Echo.</p>
        )}
        {echoes.length > 0 && (
          <div className="space-y-2 border-t border-border pt-4">
            <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Answered Echoes</h3>
            <ul className="space-y-1 text-sm text-muted-foreground">
              {echoes.map((echo) => (
                <li key={echo.id} className="[overflow-wrap:anywhere]">{onDate(echo.occurredAt)} · {echo.summary.slice(0, 90)}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

export function CapsulesPanel({ uid }: { uid: string }) {
  const workspace = useDemoWorkspace(uid);
  const capsules = ((workspace.timeCapsules ?? []) as TimeCapsule[]);
  const now = new Date();
  const timeZone = localTimeZone();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [revisitDate, setRevisitDate] = useState('');
  const [open, setOpen] = useState('');
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  const ready = capsules.filter((capsule) => capsuleReady(capsule.revisitDate, capsule.timeZone, now));
  const waiting = capsules.filter((capsule) => !capsuleReady(capsule.revisitDate, capsule.timeZone, now))
    .sort((a, b) => a.revisitDate.localeCompare(b.revisitDate));
  const daysTo = (date: string) => Math.max(0, Math.ceil((Date.parse(`${date}T00:00:00`) - now.getTime()) / day));
  const save = (capsule: TimeCapsule) => commitDemoChanges(uid, [{
    path: `users/${uid}/timeCapsules/${capsule.id}`,
    operation: capsules.some(({ id }) => id === capsule.id) ? 'update' : 'create',
    data: capsule,
  }]);

  return (
    <div className="grid gap-5 pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
      <div className="min-w-0 space-y-3">
        {capsules.length === 0 && <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No capsules yet. Write one to a date far enough away that you will have changed by the time it opens.</p>}
        {ready.map((capsule) => (
          <article key={capsule.id} className="space-y-3 rounded-2xl border border-[hsl(var(--stage-examine))] bg-card p-5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-xs uppercase tracking-wide text-[hsl(var(--stage-examine))]">Ready · opened at midnight</span>
              <span className="ml-auto text-xs text-muted-foreground">Written {onDate(capsule.dateCreated)}</span>
            </div>
            <h3 className="font-serif text-xl italic">{capsule.title}</h3>
            {open === capsule.id ? (
              <blockquote className="rounded-xl border border-border p-4 text-sm leading-relaxed [overflow-wrap:anywhere]">{capsule.body}</blockquote>
            ) : <p className="text-sm text-muted-foreground">It became ready at midnight in your own timezone and waited here rather than arriving as a notification.</p>}
            <Button variant={open === capsule.id ? 'ghost' : 'default'} onClick={() => setOpen(open === capsule.id ? '' : capsule.id)}>
              {open === capsule.id ? 'Close it' : 'Read it'}
            </Button>
          </article>
        ))}
        {waiting.map((capsule) => (
          <article key={capsule.id} className="space-y-3 rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-xs uppercase tracking-wide text-muted-foreground">Waiting · {daysTo(capsule.revisitDate)} days</span>
              <span className="ml-auto text-xs text-muted-foreground">Opens {onDate(capsule.revisitDate)}</span>
            </div>
            <h3 className="font-serif text-xl italic">{capsule.title}</h3>
            <label className="grid gap-1.5 text-sm font-medium">What it says
              <Textarea rows={4} value={capsule.body} maxLength={16_000}
                onChange={(event) => save({ ...capsule, body: event.target.value, dateUpdated: new Date().toISOString() })} />
            </label>
            <p className="text-xs text-muted-foreground">Yours to change until the day it opens.</p>
          </article>
        ))}
      </div>

      <section className="min-w-0 space-y-3 rounded-2xl border border-border p-5 lg:sticky lg:top-4" aria-labelledby="capsule-write-heading">
        <h2 id="capsule-write-heading" className="text-sm font-semibold">Write a capsule</h2>
        <label className="grid gap-1.5 text-sm font-medium">Title
          <Input value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} placeholder="To myself, next June" />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">What you want to say
          <Textarea rows={5} value={body} maxLength={16_000} onChange={(event) => setBody(event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">Opens on
          <Input type="date" min={today} value={revisitDate} onChange={(event) => setRevisitDate(event.target.value)} />
        </label>
        <p className="text-xs text-muted-foreground">It becomes ready at midnight on that date in {timeZone}, and waits here. Nothing is emailed or pushed.</p>
        <Button disabled={!title.trim() || !body.trim() || !revisitDate} onClick={() => {
          const stamp = new Date().toISOString();
          save({ id: crypto.randomUUID(), title: title.trim(), body: body.trim(), revisitDate, timeZone, dateCreated: stamp, dateUpdated: stamp });
          setTitle('');
          setBody('');
          setRevisitDate('');
        }}>Save it for that date</Button>
      </section>
    </div>
  );
}
