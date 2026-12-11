'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { collection } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useFirestore } from '@/firebase/provider';
import { commitDemoChanges, readDemoSession, type DemoChange } from '@/lib/demo-session';
import { requestDemoProduct, type SavedRecord } from '@/lib/demo-product-client';
import { CRUCIBLE_INPUT_LIMIT, CRUCIBLE_PROMPTS, crucibleMatchesPosition, prepareCrucibleRevision, startCrucible, type CrucibleSession } from '@/lib/crucible';
import { makeThinkingEventPayload } from '@/lib/thinkingEvents/writeThinkingEvent';
import { cruciblePath, viewToPath } from '@/lib/noesis-routes';
import type { VaultEntry } from '@/lib/types';

const outcomeMessage = {
  applied: 'Revision applied to this Position.',
  retained: 'Reflection saved. The claim stays as written.',
  unresolved: 'Reflection saved as unresolved.',
};
type StoredSession = CrucibleSession & Partial<SavedRecord>;

export function CruciblePicker({ positions }: { positions: VaultEntry[] }) {
  const reviewMode = /^\/(demo|review)(\/|$)/.test(usePathname() ?? '');
  const eligible = positions.filter((position) => position.statement?.trim());
  const [positionId, setPositionId] = useState('');
  if (!eligible.length) return <p className="text-sm text-muted-foreground">Add a claim to a Position to start Crucible.</p>;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="grid min-w-0 flex-1 basis-56 gap-1.5 text-sm font-medium">Position to test
        <select className="min-h-11 w-full rounded-md border border-input bg-background px-2" value={positionId} onChange={(event) => setPositionId(event.target.value)}>
          <option value="">Choose a Position</option>
          {eligible.map(({ id, title }) => <option value={id} key={id}>{title}</option>)}
        </select>
      </label>
      {eligible.some(({ id }) => id === positionId)
        ? <Button asChild><Link href={cruciblePath(positionId, reviewMode)}>Open Crucible</Link></Button>
        : <Button disabled>Open Crucible</Button>}
    </div>
  );
}

export function Crucible({ uid, offline, reviewMode, positionId, position }: { uid: string; offline: boolean; reviewMode: boolean; positionId: string; position?: VaultEntry }) {
  const [prior, setPrior] = useState<StoredSession | null>(() => offline
    ? readDemoSession(uid).crucibleSessions.findLast((session) => session.positionId === positionId) ?? null
    : null);
  const [loading, setLoading] = useState(!offline);
  const [error, setError] = useState('');
  useEffect(() => {
    if (offline) return;
    const controller = new AbortController();
    async function load() {
      const signal = controller.signal;
      const query = new URLSearchParams({ positionId });
      let latest: SavedRecord | undefined;
      try {
        while (true) {
          const page = await requestDemoProduct<{ records: SavedRecord[]; next: string | null }>(`crucible/?${query}`, { signal });
          for (const record of page.records) {
            if (!latest || record.dateUpdated >= latest.dateUpdated) latest = record;
          }
          if (!page.next) break;
          query.set('after', page.next);
        }
        const saved = latest
          ? await requestDemoProduct<StoredSession>(`crucible/?id=${encodeURIComponent(latest.id)}`, { signal })
          : null;
        if (!signal.aborted) setPrior(saved);
      } catch (cause) {
        if (!signal.aborted) setError(cause instanceof Error ? cause.message : 'Unable to open Crucible.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [offline, positionId]);
  return (
    <div className="noesis-page noesis-gutter">
      <PageHeader title="Crucible" keepMobileTitle description="Test the assumptions and support behind a claim." />
      <div className="flex flex-wrap gap-2 pb-4">
        <Button variant="outline" asChild><Link href={viewToPath('exercises', { reviewMode })}>Back to The Forge</Link></Button>
        {position && <Button variant="outline" asChild><Link href={viewToPath('vault', { reviewMode, positionId })}>Back to Position</Link></Button>}
      </div>
      {error ? <p role="alert">{error}</p> : loading ? <p role="status">Opening Crucible…</p> : prior || position?.statement?.trim()
        ? <CrucibleSessionEditor uid={uid} offline={offline} position={position} prior={prior} />
        : <p role="status" className="text-muted-foreground">This Position or its claim is unavailable.</p>}
    </div>
  );
}

function CrucibleSessionEditor({ uid, offline, position, prior }: { uid: string; offline: boolean; position?: VaultEntry; prior: StoredSession | null }) {
  const db = useFirestore();
  const [session, setSession] = useState<StoredSession>(() => prior ?? startCrucible(crypto.randomUUID(), position!));
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();
  const [saved, setSaved] = useState(prior);
  const [busy, setBusy] = useState(false);
  const closed = session.outcome !== 'draft';
  const changed = !crucibleMatchesPosition(session, position);

  async function persist(next: StoredSession, extra: DemoChange[] = []) {
    setBusy(true);
    try {
      let result = next;
      if (offline) {
        const path = `users/${uid}/crucibleSessions/${next.id}`;
        commitDemoChanges(uid, [{ path, operation: 'set', data: next }, ...extra]);
      } else {
        const { id, positionId, assumptions, support, challenge, reconsideration, revision, outcome } = next;
        result = await requestDemoProduct<StoredSession>('crucible/', {
          method: 'PUT',
          body: {
            id, positionId, assumptions, support, challenge, reconsideration, revision, outcome,
            expectedRevision: next.recordRevision ?? null,
            ...(outcome === 'applied' && { previewedRevision: revision.trim() }),
          },
        });
      }
      setSaved(result);
      setSession(result);
      return true;
    } catch (error) {
      setStatus({ text: error instanceof Error ? error.message : 'Unable to save Crucible.', error: true });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function applyRevision() {
    try {
      if (!offline) {
        if (await persist({ ...session, outcome: 'applied' })) {
          setPreview(false);
          setStatus(undefined);
        }
        return;
      }
      const workspace = readDemoSession(uid);
      if (workspace.crucibleSessions.some(({ id, outcome }) => id === session.id && outcome !== 'draft')) {
        throw new Error('This session has already been completed. Reopen it to see the result.');
      }
      const latest = workspace.vault.find(({ id }) => id === session.positionId);
      const now = new Date().toISOString();
      const { patch, version } = prepareCrucibleRevision(session, latest, uid, now);
      const { eventRef, payload } = makeThinkingEventPayload({
        collection: collection(db, 'users', uid, 'thinkingEvents'),
        userId: uid, entityType: 'position', entityId: session.positionId, eventType: 'position_revised', origin: 'user',
        idempotencyKey: version.id, sourceActionId: session.id, summary: `Position revised in Crucible: ${latest!.title}`,
        before: { statement: session.originalStatement }, after: { statement: patch.statement },
      });
      if (await persist({ ...session, outcome: 'applied' }, [
        { path: `users/${uid}/vault/${session.positionId}`, operation: 'update', data: patch },
        { path: `users/${uid}/positionVersions/${version.id}`, operation: 'create', data: version },
        { path: eventRef.path, operation: 'create', data: { ...payload, createdAt: now } },
      ])) { setPreview(false); setStatus(undefined); }
    } catch (error) {
      setPreview(false);
      setStatus({ text: error instanceof Error ? error.message : 'Unable to apply this revision.', error: true });
    }
  }

  return (
    <section className="max-w-2xl space-y-4 pb-10" aria-label="Crucible session">
      <h2 className="text-lg font-semibold">{position?.title ?? 'Original Position unavailable'}</h2>
      <div className="rounded-lg border border-border bg-card p-4">
        <p className="text-sm font-medium">Original claim</p>
        <blockquote className="mt-2 whitespace-pre-wrap break-words">{session.originalStatement}</blockquote>
      </div>
      {changed && !closed && <p role="status" className="text-sm">This Position changed or is unavailable. You can save your reflection. Applying a revision requires the original claim.</p>}
      {session.outcome !== 'draft' && <p role="status">{outcomeMessage[session.outcome]}</p>}
      {Object.entries(CRUCIBLE_PROMPTS).map(([name, label]) => {
        const key = name as keyof typeof CRUCIBLE_PROMPTS;
        return <label key={key} className="grid gap-1.5 text-sm font-medium">{label}
          <Textarea rows={3} maxLength={CRUCIBLE_INPUT_LIMIT} readOnly={closed || busy} value={session[key]}
            onChange={(event) => { setSession({ ...session, [key]: event.target.value }); setPreview(false); setStatus(undefined); }}
            onBlur={() => { if (offline && !closed && session !== saved) void persist(session); }} />
        </label>;
      })}
      {status && <p role={status.error ? 'alert' : 'status'}>{status.text}</p>}
      {closed ? (position?.statement?.trim() && <Button variant="outline" disabled={busy} onClick={async () => {
        const next = startCrucible(crypto.randomUUID(), position);
        if (await persist(next)) { setPreview(false); setStatus(undefined); }
      }}>Start another session</Button>) : <>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={async () => { if (await persist(session)) setStatus({ text: 'Progress saved.' }); }}>Save progress</Button>
          <Button variant="outline" disabled={busy} onClick={async () => { if (await persist({ ...session, outcome: 'retained' })) setStatus(undefined); }}>Keep original claim</Button>
          <Button variant="outline" disabled={busy} onClick={async () => { if (await persist({ ...session, outcome: 'unresolved' })) setStatus(undefined); }}>Finish unresolved</Button>
          <Button disabled={busy || changed || !session.revision.trim() || session.revision.trim() === session.originalStatement.trim()} onClick={async () => {
            if (offline || await persist(session)) setPreview(true);
          }}>Preview revision</Button>
        </div>
        {preview && !changed && <section aria-label="Review the proposed revision" className="space-y-3 rounded-lg border border-border bg-card p-4">
          <h3 className="font-semibold">Review the proposed revision</h3>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-sm font-medium">Original claim</dt><dd className="whitespace-pre-wrap break-words">{session.originalStatement}</dd></div>
            <div><dt className="text-sm font-medium">Revised claim</dt><dd className="whitespace-pre-wrap break-words">{session.revision.trim()}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={applyRevision}>{offline ? 'Apply to demo Position' : 'Apply to Position'}</Button>
            <Button variant="outline" onClick={() => setPreview(false)}>Keep editing</Button>
          </div>
        </section>}
      </>}
    </section>
  );
}
