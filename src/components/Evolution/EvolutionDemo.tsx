'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { LabeledField } from '@/components/shared/LabeledField';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { localDateKey } from '@/lib/calendar';
import { requestDemoProduct, type DemoCapsule, type DemoEcho, type SavedRecord } from '@/lib/demo-product-client';
import { commitDemoChanges, readDemoSession } from '@/lib/demo-session';
import { thinkingHistoryDate } from '@/lib/evolution-history';
import { capsuleInput, capsuleReady, echoInput } from '@/lib/product-records';
import type { ThinkingEvent } from '@/lib/types';

type DemoWorkspace = { uid: string; offline: boolean };
type RecordPage<S> = { records: S[]; next: string | null };
type HistoryResource<T> = {
  area: 'echoes' | 'capsules';
  collection: 'echoes' | 'timeCapsules';
  readLocal: (uid: string) => T[];
};
type EchoSummary = Omit<DemoEcho, 'reflection'>;
type CapsuleSummary = Omit<DemoCapsule, 'body'>;
const echoes = { area: 'echoes', collection: 'echoes', readLocal: (uid: string) => readDemoSession(uid).echoes } as const;
const capsules = { area: 'capsules', collection: 'timeCapsules', readLocal: (uid: string) => readDemoSession(uid).timeCapsules } as const;

function useHistoryRecords<S extends SavedRecord, T extends S>({ uid, offline }: DemoWorkspace, resource: HistoryResource<T>) {
  const [page, setPage] = useState<RecordPage<S>>({ records: [], next: null });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = offline
          ? { records: resource.readLocal(uid).slice().reverse(), next: null }
          : await requestDemoProduct<RecordPage<S>>(`${resource.area}/`, { signal: controller.signal });
        if (!controller.signal.aborted) setPage(result);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Saved items could not be opened.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [offline, resource, uid]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This action could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  async function open(id: string) {
    const record = offline
      ? resource.readLocal(uid).find((item) => item.id === id)
      : await requestDemoProduct<T>(`${resource.area}/?id=${encodeURIComponent(id)}`);
    if (!record) throw new Error('This record is unavailable.');
    return record;
  }

  async function save(input: { id: string; expectedRevision: number | null }, makeLocal: (record: SavedRecord) => T) {
    let saved: T;
    if (offline) {
      const current = resource.readLocal(uid).find((item) => item.id === input.id);
      if ((current?.recordRevision ?? null) !== input.expectedRevision) throw new Error('This record changed. Reopen it before saving.');
      const now = new Date().toISOString();
      saved = makeLocal({
        id: input.id, recordRevision: (current?.recordRevision ?? 0) + 1,
        dateCreated: current?.dateCreated ?? now, dateUpdated: now,
      });
      commitDemoChanges(uid, [{ path: `users/${uid}/${resource.collection}/${input.id}`, operation: current ? 'set' : 'create', data: saved }]);
    } else {
      saved = await requestDemoProduct<T>(`${resource.area}/`, { method: 'PUT', body: input });
    }
    setPage((previous) => ({ ...previous, records: [saved, ...previous.records.filter((item) => item.id !== saved.id)] }));
    return saved;
  }

  function loadMore() {
    const cursor = page.next;
    if (!cursor) return;
    void run(async () => {
      const next = await requestDemoProduct<RecordPage<S>>(`${resource.area}/?after=${encodeURIComponent(cursor)}`);
      setPage((previous) => ({
        records: [...previous.records, ...next.records.filter(({ id }) => !previous.records.some((item) => item.id === id))],
        next: next.next,
      }));
    });
  }

  return { ...page, loading, busy, error, status, setStatus, run, open, save, loadMore };
}

export function EvolutionDemo({ uid, offline, thinkingEvents }: DemoWorkspace & { thinkingEvents: ThinkingEvent[] }) {
  const [tool, setTool] = useState<'echoes' | 'capsules' | null>(null);

  return (
    <section aria-label="Private Evolution tools" className="mb-5 space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={tool === 'echoes' ? 'default' : 'outline'} aria-expanded={tool === 'echoes'} onClick={() => setTool(tool === 'echoes' ? null : 'echoes')}>Echoes</Button>
        <Button type="button" variant={tool === 'capsules' ? 'default' : 'outline'} aria-expanded={tool === 'capsules'} onClick={() => setTool(tool === 'capsules' ? null : 'capsules')}>Time Capsules</Button>
      </div>
      {tool === 'echoes' && <EchoesDemo uid={uid} offline={offline} thinkingEvents={thinkingEvents} />}
      {tool === 'capsules' && <TimeCapsulesDemo uid={uid} offline={offline} />}
    </section>
  );
}

function EchoesDemo({ uid, offline, thinkingEvents }: DemoWorkspace & { thinkingEvents: ThinkingEvent[] }) {
  const history = useHistoryRecords<EchoSummary, DemoEcho>({ uid, offline }, echoes);
  const [eventId, setEventId] = useState('');
  const [reflection, setReflection] = useState('');
  const [selected, setSelected] = useState<DemoEcho | null>(null);
  const events = thinkingEvents.flatMap((event) => {
    const date = thinkingHistoryDate(event.createdAt);
    return Number.isFinite(date) && date > 0 && event.summary?.trim()
      ? [{ eventId: event.id, occurredAt: new Date(date).toISOString(), summary: event.summary.slice(0, 2000) }]
      : [];
  }).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const source = selected ?? events.find((event) => event.eventId === eventId);

  function saveEcho(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void history.run(async () => {
      const origin = events.find((item) => item.eventId === source?.eventId);
      if (!origin) throw new Error('Choose a recorded event from Evolution.');
      const input = echoInput.parse({ id: selected?.id ?? crypto.randomUUID(), expectedRevision: selected?.recordRevision ?? null, eventId: origin.eventId, reflection });
      const saved = await history.save(input, (record) => ({ ...record, ...origin, reflection: input.reflection }));
      setSelected(saved);
      history.setStatus('Private Echo saved.');
    });
  }

  function openEcho(id: string) {
    void history.run(async () => {
      const saved = await history.open(id);
      setSelected(saved);
      setReflection(saved.reflection);
    });
  }

  return (
    <Card className="max-w-3xl space-y-4 p-5">
      <h2 className="font-headline text-2xl">Echoes</h2>
      <p className="text-sm text-muted-foreground">Return to a dated moment in your thinking and reflect on how it reads today.</p>
      {selected && <Button type="button" variant="outline" disabled={history.busy} onClick={() => { setSelected(null); setEventId(''); setReflection(''); history.setStatus(''); }}>New Echo</Button>}
      <form onSubmit={saveEcho}>
        <fieldset disabled={history.busy || history.loading} className="space-y-3">
          {!selected && (
            <LabeledField label="Evolution event">
              <select className="w-full min-w-0 rounded-md border border-input bg-background px-2 py-2" value={eventId} onChange={(event) => setEventId(event.target.value)} required>
                <option value="">Choose a recorded event</option>
                {events.map((item) => <option key={item.eventId} value={item.eventId}>{displayDate(item.occurredAt)} · {item.summary.slice(0, 140)}</option>)}
              </select>
            </LabeledField>
          )}
          {!source && !events.length && <p className="text-sm text-muted-foreground">Dated Evolution events will appear here as they are recorded.</p>}
          {source && (
            <>
              <blockquote className="space-y-1 rounded-md border border-border p-3">
                <p className="text-sm text-muted-foreground">Originally recorded <time dateTime={source.occurredAt}>{displayDate(source.occurredAt)}</time></p>
                <p className="whitespace-pre-wrap break-words">{source.summary}</p>
              </blockquote>
              <LabeledField label="How does it read today?">
                <Textarea value={reflection} onChange={(event) => setReflection(event.target.value)} maxLength={16000} />
              </LabeledField>
              <Button type="submit">Save Echo</Button>
            </>
          )}
        </fieldset>
      </form>
      {history.records.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-medium">Saved Echoes</h3>
          <ul className="space-y-2">
            {history.records.map((item) => (
              <li key={item.id}>
                <Button type="button" variant="outline" disabled={history.busy} aria-current={selected?.id === item.id} className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={() => openEcho(item.id)}>
                  {displayDate(item.occurredAt)} · {item.summary.slice(0, 140)}
                </Button>
              </li>
            ))}
          </ul>
          {history.next && <Button type="button" variant="outline" disabled={history.busy} onClick={history.loadMore}>Load more Echoes</Button>}
        </section>
      )}
      <HistoryStatus {...history} />
    </Card>
  );
}

function newCapsule() {
  return { title: '', body: '', revisitDate: localDateKey(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
}

function TimeCapsulesDemo({ uid, offline }: DemoWorkspace) {
  const history = useHistoryRecords<CapsuleSummary, DemoCapsule>({ uid, offline }, capsules);
  const [draft, setDraft] = useState(newCapsule);
  const [selected, setSelected] = useState<DemoCapsule | null>(null);
  const [editing, setEditing] = useState(false);

  function saveCapsule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void history.run(async () => {
      const parsed = capsuleInput.safeParse({ ...draft, id: selected?.id ?? crypto.randomUUID(), expectedRevision: selected?.recordRevision ?? null });
      if (!parsed.success) throw new Error('Enter a title, a message, and a valid revisit date.');
      const { title, body, revisitDate, timeZone } = parsed.data;
      const saved = await history.save(parsed.data, (record) => ({ ...record, title, body, revisitDate, timeZone }));
      setSelected(saved);
      setEditing(false);
      history.setStatus('Private capsule saved.');
    });
  }

  function openCapsule(id: string) {
    void history.run(async () => {
      setSelected(await history.open(id));
      setEditing(false);
    });
  }

  return (
    <Card className="max-w-3xl space-y-4 p-5">
      <h2 className="font-headline text-2xl">Time Capsules</h2>
      <p className="text-sm text-muted-foreground">Leave a private message for your future self. The message opens on its revisit date in the saved time zone.</p>
      {selected && (
        <Button type="button" variant="outline" disabled={history.busy} onClick={() => { setSelected(null); setDraft(newCapsule()); setEditing(false); history.setStatus(''); }}>
          New capsule
        </Button>
      )}
      {!selected || editing ? (
        <form onSubmit={saveCapsule}>
          <fieldset disabled={history.busy || history.loading} className="space-y-3">
            <LabeledField label="Capsule title"><Input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required maxLength={120} /></LabeledField>
            <LabeledField label="Message to your future self"><Textarea value={draft.body} onChange={(event) => setDraft({ ...draft, body: event.target.value })} required maxLength={16000} /></LabeledField>
            <LabeledField label="Revisit date"><Input type="date" value={draft.revisitDate} onChange={(event) => setDraft({ ...draft, revisitDate: event.target.value })} required /></LabeledField>
            <p className="text-sm text-muted-foreground">Time zone · {draft.timeZone}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Save capsule</Button>
              {editing && <Button type="button" variant="outline" onClick={() => setEditing(false)}>Cancel edit</Button>}
            </div>
          </fieldset>
        </form>
      ) : (
        <section className="space-y-3 rounded-md border border-border p-3" aria-label="Selected capsule">
          <h3 className="break-words font-medium">{selected.title}</h3>
          <p className="text-sm text-muted-foreground">Written <time dateTime={selected.dateCreated}>{displayDate(selected.dateCreated)}</time> · Revisit <time dateTime={selected.revisitDate}>{selected.revisitDate}</time> ({selected.timeZone})</p>
          {capsuleReady(selected.revisitDate, selected.timeZone, new Date())
            ? <p className="whitespace-pre-wrap break-words">{selected.body}</p>
            : <p>This capsule is waiting for its revisit date.</p>}
          <Button type="button" variant="outline" disabled={history.busy} onClick={() => {
            const { title, body, revisitDate, timeZone } = selected;
            setDraft({ title, body, revisitDate, timeZone });
            setEditing(true);
          }}>Edit capsule</Button>
        </section>
      )}
      {history.records.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-medium">Saved capsules</h3>
          <ul className="space-y-2">
            {history.records.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" disabled={history.busy} aria-current={selected?.id === item.id} className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={() => openCapsule(item.id)}>
                  {item.title}
                </Button>
                <span className="text-sm text-muted-foreground">
                  {capsuleReady(item.revisitDate, item.timeZone, new Date()) ? 'Ready to revisit' : `Opens ${item.revisitDate}`}
                </span>
              </li>
            ))}
          </ul>
          {history.next && <Button type="button" variant="outline" disabled={history.busy} onClick={history.loadMore}>Load more capsules</Button>}
        </section>
      )}
      <HistoryStatus {...history} />
    </Card>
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

function displayDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}
