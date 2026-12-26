'use client';

import { motionIsCalm } from '@/lib/motion';
import Link from 'next/link';
import { collection } from 'firebase/firestore';
import { useEffect, useState, type ReactNode } from 'react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useFirestore } from '@/firebase/provider';
import { commitDemoChanges, readDemoSession, type DemoChange } from '@/lib/demo-session';
import { requestDemoProduct, type SavedRecord } from '@/lib/demo-product-client';
import { CRUCIBLE_INPUT_LIMIT, CRUCIBLE_PROMPTS, CRUCIBLE_STAGES, crucibleDestinations, crucibleMatchesPosition, crucibleProgress, prepareCrucibleRevision, startCrucible, type CrucibleSession } from '@/lib/crucible';
import { makeThinkingEventPayload } from '@/lib/thinkingEvents/writeThinkingEvent';
import { viewToPath } from '@/lib/noesis-routes';
import type { VaultEntry } from '@/lib/types';

const outcomeMessage = {
  applied: 'Revision applied to this Position.',
  retained: 'Reflection saved. The claim stays as written.',
  unresolved: 'Reflection saved as unresolved.',
};
type StoredSession = CrucibleSession & Partial<SavedRecord>;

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
  const back = <Link href={viewToPath('vault', { reviewMode, positionId: position ? positionId : null })}>{position ? 'Back to Claim' : 'Back to Positions'}</Link>;
  if (error || loading || !(prior || position?.statement?.trim())) {
    return (
      <div className="noesis-page noesis-gutter">
        <PageHeader title="Crucible" mobileDescription description="Test the assumptions and support behind a claim." />
        <div className="flex flex-wrap gap-2 pb-4"><Button variant="outline" asChild>{back}</Button></div>
        {error ? <p role="alert">{error}</p> : loading ? <p role="status">Opening Crucible…</p>
          : <p role="status" className="text-muted-foreground">This Position or its claim is unavailable.</p>}
      </div>
    );
  }
  return <CrucibleSessionEditor uid={uid} offline={offline} position={position} prior={prior} back={back} />;
}

function CrucibleSessionEditor({ uid, offline, position, prior, back }: { uid: string; offline: boolean; position?: VaultEntry; prior: StoredSession | null; back: ReactNode }) {
  const db = useFirestore();
  const [session, setSession] = useState<StoredSession>(() => prior ?? startCrucible(crypto.randomUUID(), position!));
  const [preview, setPreview] = useState(false);
  // Which heat is open. Starts at the first one still unwritten.
  /* The rung you have just reached takes the heat for a moment and lets it
     go. Held as the index rather than a boolean so that going back up the
     ladder and forward again lights the right one, and cleared after the
     glow so a re-render does not replay it. */
  const [justLit, setJustLit] = useState<number | null>(null);
  /* The hammer. It comes down on the claim when a heat is actually written
     and you move on — not when you merely click past an empty one. The
     Crucible is the one page allowed a hard, fast movement. */
  const [struck, setStruck] = useState(false);
  const [stage, setStage] = useState(() => {
    const next = CRUCIBLE_STAGES.findIndex(item => !(prior?.[item.field] ?? '').trim());
    return next === -1 ? CRUCIBLE_STAGES.length - 1 : next;
  });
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

  const stageIndex = Math.min(stage, CRUCIBLE_STAGES.length - 1);
  const current = CRUCIBLE_STAGES[stageIndex];
  const last = stageIndex === CRUCIBLE_STAGES.length - 1;
  const progress = crucibleProgress(session);
  const destinations = crucibleDestinations(session);
  // The figure is the Position's own stated confidence. The Crucible never
  // moves it: a session has no confidence of its own to save, and inventing
  // one would be a number the person never wrote.
  const confidence = typeof position?.confidence === 'number' ? Math.max(0, Math.min(100, Math.round(position.confidence))) : null;

  return (
    <section className="noesis-crucible" aria-label="Crucible session">
      <nav className="noesis-crucible__ladder" aria-label="The five heats">
        <div className="noesis-crucible__brand">
          <span className="noesis-crucible__eyebrow">Positions</span>
          <span className="noesis-crucible__name">The Crucible</span>
        </div>
        <ul>
          {CRUCIBLE_STAGES.map((item, index) => {
            const written = Boolean(session[item.field].trim());
            const here = index === stageIndex;
            return (
              <li key={item.field}>
                <button type="button" onClick={() => setStage(index)} aria-current={here ? 'step' : undefined}
                  className="noesis-crucible__step" data-here={here || undefined} data-done={written || undefined}
                  data-just={index === justLit || undefined}>
                  <span className="noesis-crucible__dot" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="noesis-crucible__ordinal">{here ? 'In the heat' : written ? 'Written' : `0${index + 1}`}</span>
                    <span className="noesis-crucible__label">{item.label}</span>
                  </span>
                  <span className="noesis-crucible__tick" aria-hidden="true">{`0${index + 1}`}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="noesis-crucible__motto">A belief that survives should come out smaller and better held, not louder.</p>
        <div className="noesis-crucible__back"><Button variant="ghost" size="sm" asChild>{back}</Button></div>
      </nav>

      <div className="noesis-crucible__stage">
        <span className="noesis-crucible__eyebrow">Under examination</span>
        <div className="noesis-crucible__anvil" data-struck={struck || undefined}>
          <h2 className="noesis-crucible__claim">{session.originalStatement}</h2>
          {struck && <svg className="noesis-crucible__hammer" viewBox="0 0 132 84" aria-hidden="true" focusable="false">
            {/* The hand is at the right end of the handle; the head comes
                down on the left, onto the claim. */}
            <rect x="52" y="48" width="74" height="9" rx="4.5" fill="currentColor" opacity=".5" />
            <path d="M18 24h30a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H18l-12-11a4 4 0 0 1 0-12Z" fill="currentColor" />
          </svg>}
        </div>
        <div className="noesis-crucible__rule">
          <span aria-hidden="true" />
          <span className="noesis-crucible__eyebrow">Step {['one', 'two', 'three', 'four', 'five'][stageIndex]} of five</span>
        </div>
        <h3 className="noesis-crucible__question">{current.title}</h3>
        <p className="noesis-crucible__guidance">{current.guidance}</p>
        <label className="noesis-crucible__eyebrow mt-5 block" htmlFor={`crucible-${current.field}`}>{CRUCIBLE_PROMPTS[current.field]}</label>
        <textarea id={`crucible-${current.field}`} className="noesis-crucible__answer" placeholder={current.placeholder}
          maxLength={CRUCIBLE_INPUT_LIMIT} readOnly={closed || busy} value={session[current.field]}
          onChange={(event) => { setSession({ ...session, [current.field]: event.target.value }); setPreview(false); setStatus(undefined); }}
          onBlur={() => { if (offline && !closed && session !== saved) void persist(session); }} />
        {changed && !closed && <p role="status" className="noesis-crucible__note">This Position changed or is unavailable. You can save your reflection. Applying a revision requires the original claim.</p>}
        {session.outcome !== 'draft' && <p role="status" className="noesis-crucible__note">{outcomeMessage[session.outcome]}</p>}
        {status && <p role={status.error ? 'alert' : 'status'} className="noesis-crucible__note">{status.text}</p>}
        <div className="noesis-crucible__foot">
          <span className="noesis-crucible__saved">{session[current.field].trim() ? `${progress.done} of ${progress.total} heats written.` : 'Nothing written in this heat yet.'}</span>
          {!last
            ? <Button type="button" onClick={async () => {
                if (offline && !closed && session !== saved) await persist(session);
                const written = Boolean(session[current.field].trim());
                setStage(stageIndex + 1);
                setJustLit(stageIndex + 1);
                window.setTimeout(() => setJustLit(null), 600);
                if (written && !motionIsCalm()) {
                  setStruck(true);
                  window.setTimeout(() => setStruck(false), 520);
                }
              }} disabled={busy}>Into the next heat</Button>
            : !closed && <Button type="button" disabled={busy || changed || !session.revision.trim() || session.revision.trim() === session.originalStatement.trim()}
                onClick={async () => { if (offline || await persist(session)) setPreview(true); }}>Choose where it goes</Button>}
        </div>
        {preview && !changed && <section aria-label="Review the proposed revision" className="noesis-crucible__preview">
          <h3>Review the proposed revision</h3>
          <dl>
            <div><dt>Original claim</dt><dd>{session.originalStatement}</dd></div>
            <div><dt>Revised claim</dt><dd>{session.revision.trim()}</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={applyRevision}>{offline ? 'Apply to demo Position' : 'Apply to Position'}</Button>
            <Button variant="outline" onClick={() => setPreview(false)}>Keep editing</Button>
          </div>
        </section>}
      </div>

      <aside className="noesis-crucible__rail" aria-label="Where this claim stands">
        <div className="noesis-crucible__heat">
          <div className="noesis-crucible__gauge" role="img"
            aria-label={confidence === null ? 'No confidence stated on this Position' : `Stated confidence ${confidence} per cent`}>
            <span style={{ ['--fill' as string]: `${confidence ?? 0}%` }} />
          </div>
          <div className="min-w-0 flex-1">
            <span className="noesis-crucible__eyebrow">Confidence</span>
            <p className="noesis-crucible__figure">{confidence === null ? '—' : `${confidence}%`}</p>
            <p className="noesis-crucible__heatnote">
              {confidence === null
                ? 'This Position states no confidence yet.'
                : 'The figure is the one you set on the Position. The Crucible does not move it for you.'}
            </p>
          </div>
        </div>
        <div className="noesis-crucible__destinations">
          <span className="noesis-crucible__eyebrow">Where this is headed</span>
          {destinations.map((destination) => (
            <div key={destination.kind} className="noesis-crucible__destination" data-kind={destination.kind.toLowerCase()} data-ready={destination.ready || undefined}>
              <span className="noesis-crucible__eyebrow">{destination.kind}</span>
              <span>{destination.text}</span>
            </div>
          ))}
        </div>
        <div className="noesis-crucible__close">
          <p>Nothing leaves the Crucible unless you send it.</p>
          {closed
            ? position?.statement?.trim() && <Button variant="outline" size="sm" disabled={busy} onClick={async () => {
                const next = startCrucible(crypto.randomUUID(), position);
                if (await persist(next)) { setPreview(false); setStatus(undefined); setStage(0); }
              }}>Start another session</Button>
            : <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={busy} onClick={async () => { if (await persist(session)) setStatus({ text: 'Progress saved.' }); }}>Save progress</Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={async () => { if (await persist({ ...session, outcome: 'retained' })) setStatus(undefined); }}>Keep original</Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={async () => { if (await persist({ ...session, outcome: 'unresolved' })) setStatus(undefined); }}>Finish unresolved</Button>
              </div>}
        </div>
      </aside>
    </section>
  );
}
