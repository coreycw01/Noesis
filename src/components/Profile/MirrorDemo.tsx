'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { LabeledField } from '@/components/shared/LabeledField';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { requestDemoProduct, type DemoReflection } from '@/lib/demo-product-client';
import { commitDemoChanges, demoSessionVersion, readDemoSession } from '@/lib/demo-session';
import { motionIsCalm } from '@/lib/motion';
import { viewToPath } from '@/lib/noesis-routes';
import { checkApproval, profileVersionHash, proposalHash, readProfileField, type ProfileProposal, type ProfileRevisionRecord } from '@/lib/notion/profile-proposal';
import { profileProposalInput, reflectionInput } from '@/lib/product-records';
import type { Concept, Practice, VaultEntry } from '@/lib/types';

type ReflectionList = { records: Array<Pick<DemoReflection, 'id' | 'title'>>; next: string | null };
const field = 'philosophyStatement';
/* The values exercise from Corey's design conversation: twelve cards, choose
   the five you most want your life to embody. It is a card sort, not an
   assessment, and it scores nothing. */
const MIRROR_VALUES = [
  'Freedom', 'Security', 'Truth', 'Compassion', 'Achievement', 'Peace',
  'Connection', 'Curiosity', 'Discipline', 'Authenticity', 'Justice', 'Creativity',
] as const;
const VALUE_LIMIT = 5;

const readings = [
  'This reflects how I want to act.',
  'This shows a gap between my belief and my actions.',
  'I need more evidence before drawing a conclusion.',
];

export function MirrorDemo({ uid, offline, reviewMode, concepts, practices, positions, statement }: {
  uid: string;
  offline: boolean;
  reviewMode: boolean;
  concepts: Concept[];
  practices: Practice[];
  positions: VaultEntry[];
  statement?: string;
}) {
  const [list, setList] = useState<ReflectionList>({ records: [], next: null });
  const [reflection, setReflection] = useState<DemoReflection | null>(null);
  const [proposedValue, setProposedValue] = useState('');
  const [rationale, setRationale] = useState('');
  const [proposal, setProposal] = useState<ProfileProposal | null>(null);
  const [editingProposal, setEditingProposal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [values, setValues] = useState<string[]>([]);
  /* The mirror arrives fogged, and you wipe it. Starting clear whenever
     motion is turned down, because a blur that never lifts is not a nice
     effect, it is an unreadable page. */
  const [cleared, setCleared] = useState(true);
  useEffect(() => { setCleared(motionIsCalm()); }, []);
  const positionsById = new Map(positions.map((position) => [position.id, position]));
  const observations = practices.flatMap((practice) => {
    const outcome = practice.observedOutcome?.trim() || practice.conclusion?.whatHappened?.trim();
    const logs = (practice.logs ?? []).slice().sort((a, b) => b.date.localeCompare(a.date));
    const latestLog = logs.find((log) => log.observations?.trim() || log.outcome?.trim());
    const observation = outcome || latestLog?.observations?.trim() || latestLog?.outcome?.trim();
    const checkIns = new Set([...(practice.logDates ?? []), ...logs.map((log) => log.date)]).size;
    if (!observation && !checkIns) return [];
    return (practice.positionIds ?? []).flatMap((id) => {
      const position = positionsById.get(id);
      return position ? [{ practice, position, observation, checkIns }] : [];
    });
  });

  useEffect(() => {
    const controller = new AbortController();
    async function loadReflections() {
      try {
        const page = offline
          ? { records: readDemoSession(uid).reflections.slice().reverse(), next: null }
          : await requestDemoProduct<ReflectionList>('mirror/', { signal: controller.signal });
        if (!controller.signal.aborted) setList(page);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'The reflections could not be opened.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadReflections();
    return () => controller.abort();
  }, [offline, uid]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The Mirror action could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  function selectReflection(saved: DemoReflection, pending: ProfileProposal | null) {
    setReflection(saved);
    setProposal(pending);
    setEditingProposal(false);
    setProposedValue(pending?.proposedValue ?? '');
    setRationale(pending?.rationale ?? '');
  }

  function openReflection(id: string) {
    void run(async () => {
      const local = offline ? readDemoSession(uid) : null;
      const [saved, proposals] = local
        ? [local.reflections.find((item) => item.id === id), local.profileProposals]
        : await Promise.all([
          requestDemoProduct<DemoReflection>(`mirror/?id=${encodeURIComponent(id)}`),
          requestDemoProduct<{ proposals: ProfileProposal[] }>('profile/').then((result) => result.proposals),
        ]);
      if (!saved) throw new Error('This reflection is unavailable.');
      const pending = proposals.findLast((item) => item.status === 'pending' && item.source.kind === 'comparison' && item.source.recordId === id);
      selectReflection(saved, pending ?? null);
    });
  }

  function saveReflection(practice: Practice, position: VaultEntry, reading: string) {
    void run(async () => {
      const parsed = reflectionInput.safeParse({
        id: crypto.randomUUID(), expectedRevision: null, title: practice.title.slice(0, 120), body: reading,
        references: [{ type: 'practice', id: practice.id }, { type: 'position', id: position.id }],
      });
      if (!parsed.success) throw new Error('This observation could not be saved.');
      const input = parsed.data;
      let saved: DemoReflection;
      if (offline) {
        const now = new Date().toISOString();
        saved = { id: input.id, title: input.title, body: input.body, references: input.references, dateCreated: now, dateUpdated: now, recordRevision: 1 };
        commitDemoChanges(uid, [{ path: `users/${uid}/reflections/${saved.id}`, operation: 'create', data: saved }]);
      } else {
        saved = await requestDemoProduct<DemoReflection>('mirror/', { method: 'PUT', body: input });
      }
      setList((previous) => ({ ...previous, records: [saved, ...previous.records] }));
      selectReflection(saved, null);
      setStatus('Private reflection saved.');
    });
  }

  function saveValues() {
    void run(async () => {
      const chosen = MIRROR_VALUES.filter((value) => values.includes(value));
      const parsed = reflectionInput.safeParse({
        id: crypto.randomUUID(), expectedRevision: null, title: 'What I want my life to embody',
        body: `${chosen.join(', ')}.`, references: [],
      });
      if (!parsed.success) throw new Error('Choose five values before saving them.');
      const input = parsed.data;
      let saved: DemoReflection;
      if (offline) {
        const now = new Date().toISOString();
        saved = { id: input.id, title: input.title, body: input.body, references: input.references, dateCreated: now, dateUpdated: now, recordRevision: 1 };
        commitDemoChanges(uid, [{ path: `users/${uid}/reflections/${saved.id}`, operation: 'create', data: saved }]);
      } else {
        saved = await requestDemoProduct<DemoReflection>('mirror/', { method: 'PUT', body: input });
      }
      setList((previous) => ({ ...previous, records: [saved, ...previous.records] }));
      selectReflection(saved, null);
      setStatus('Your five values are saved as a private reflection.');
    });
  }

  function previewChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reflection) return;
    void run(async () => {
      const parsed = profileProposalInput.safeParse({ reflectionId: reflection.id, field, proposedValue, rationale });
      if (!parsed.success) throw new Error('Enter the proposed statement and your reason for changing it.');
      const input = parsed.data;
      if (offline) {
        const live = readDemoSession(uid).profile;
        const currentValue = readProfileField(live, field);
        if (currentValue === input.proposedValue) throw new Error('Enter a statement that differs from your current one.');
        const versionHash = await profileVersionHash(live);
        const pending: ProfileProposal = {
          id: crypto.randomUUID(), workspaceId: uid, field, currentValue, proposedValue: input.proposedValue, rationale: input.rationale,
          source: { kind: 'comparison', reviewId: reflection.id, recordType: 'reflection', recordId: reflection.id },
          profileVersionHash: versionHash,
          proposalHash: await proposalHash({ field, currentValue, proposedValue: input.proposedValue, profileVersionHash: versionHash }),
          status: 'pending', createdAt: new Date().toISOString(),
        };
        commitDemoChanges(uid, [{ path: `users/${uid}/profileProposals/${pending.id}`, operation: 'create', data: pending }]);
        setProposal(pending);
      } else {
        setProposal(await requestDemoProduct<ProfileProposal>('profile/', { method: 'POST', body: input }));
      }
    });
  }

  function decide(decision: 'approved' | 'rejected') {
    if (!proposal) return;
    void run(async () => {
      if (offline) {
        const version = demoSessionVersion();
        const live = readDemoSession(uid);
        const pending = live.profileProposals.find(({ id }) => id === proposal.id);
        if (pending?.status !== 'pending') throw new Error('This proposal has already been decided.');
        const now = new Date().toISOString();
        const path = `users/${uid}`;
        const proposalChange = { path: `${path}/profileProposals/${pending.id}`, operation: 'update' as const, data: { status: decision, decidedAt: now } };
        if (decision === 'approved') {
          const check = await checkApproval({ proposal: pending, approvedProposalHash: proposal.proposalHash, currentProfile: live.profile });
          if (!check.ok) throw new Error(check.message);
          const revision: ProfileRevisionRecord = {
            id: crypto.randomUUID(), workspaceId: uid, proposalId: pending.id, field,
            previousValue: pending.currentValue, revisedValue: pending.proposedValue, rationale: pending.rationale, source: pending.source,
            approvedAt: now, appliedToProfileHash: pending.profileVersionHash,
            resultingProfileHash: await profileVersionHash({ ...live.profile, [field]: pending.proposedValue }),
          };
          if (version !== demoSessionVersion()) throw new Error('The demo workspace changed. Try approving again.');
          commitDemoChanges(uid, [
            proposalChange,
            { path: `${path}/profile/main`, operation: 'set', merge: true, data: { [field]: pending.proposedValue, dateUpdated: now } },
            { path: `${path}/profileRevisions/${revision.id}`, operation: 'create', data: revision },
          ]);
        } else {
          commitDemoChanges(uid, [proposalChange]);
        }
      } else {
        await requestDemoProduct('profile/', {
          method: 'PATCH', body: { proposalId: proposal.id, decision, ...(decision === 'approved' && { approvedProposalHash: proposal.proposalHash }) },
        });
      }
      setProposal(null);
      setEditingProposal(false);
      setProposedValue('');
      setRationale('');
      setStatus(decision === 'approved' ? 'Philosophy statement updated.' : 'Proposal declined. Your reflection is still saved.');
    });
  }

  function loadMore() {
    const cursor = list.next;
    if (!cursor) return;
    void run(async () => {
      const page = await requestDemoProduct<ReflectionList>(`mirror/?after=${encodeURIComponent(cursor)}`);
      setList((previous) => ({
        records: [...previous.records, ...page.records.filter((item) => !previous.records.some(({ id }) => id === item.id))],
        next: page.next,
      }));
    });
  }

  return (
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-headline text-2xl font-semibold italic">Mirror</h2>
        <Link href={viewToPath('worlds', { reviewMode })} className="inline-flex min-h-11 items-center text-sm underline">Try Worlds</Link>
      </div>
      <p className="max-w-[70ch] text-sm text-muted-foreground">Look at what you believe alongside what you do. Open a practice to examine the position it puts into action.</p>
      {statement?.trim() && (
        <details className="rounded-lg border border-border px-4 py-2">
          <summary className="cursor-pointer py-2 font-medium">Current philosophy statement</summary>
          <p className="pb-3 whitespace-pre-wrap break-words text-sm">{statement}</p>
        </details>
      )}
      <section className="space-y-3 rounded-2xl border border-border p-4" aria-labelledby="mirror-values-heading">
        <h3 id="mirror-values-heading" className="font-headline text-xl font-semibold italic">What I value</h3>
        <p className="text-sm text-muted-foreground">
          Choose the five values you most want your life to embody. {values.length} of {VALUE_LIMIT} chosen.
          This is a sort, not a test: nothing here is scored.
        </p>
        <ul className="flex flex-wrap gap-2">
          {MIRROR_VALUES.map((value) => {
            const held = values.includes(value);
            return (
              <li key={value}>
                <button type="button" aria-pressed={held} disabled={busy || (!held && values.length >= VALUE_LIMIT)}
                  onClick={() => setValues((current) => held ? current.filter((item) => item !== value) : [...current, value])}
                  className="min-h-11 rounded-full border border-border px-4 text-sm transition hover:border-foreground/40 disabled:opacity-45 aria-[pressed=true]:border-[hsl(var(--stage-integrate))] aria-[pressed=true]:bg-[hsl(var(--stage-integrate))]/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  {value}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy || values.length !== VALUE_LIMIT} onClick={saveValues}>Save these five</Button>
          <Button type="button" variant="ghost" disabled={busy || !values.length} onClick={() => setValues([])}>Start over</Button>
        </div>
      </section>
      <section className="noesis-mirror-surface relative space-y-3 rounded-2xl" aria-label="Practice observations"
        data-clear={cleared || !observations.length || undefined}>
        {Boolean(observations.length) && !cleared && (
          <div className="noesis-mirror-wipe absolute inset-0 z-[3] grid place-items-center">
            <Button type="button" variant="outline" onClick={() => setCleared(true)}>Wipe the mirror</Button>
          </div>
        )}
        {!observations.length && <p className="text-sm text-muted-foreground">A practice with a check-in or an observed outcome and a linked position will appear here.</p>}
        {observations.map(({ practice, position, observation, checkIns }) => (
          <details key={`${practice.id}:${position.id}`} className="rounded-lg border border-border px-4 py-2">
            <summary className="cursor-pointer space-x-2 py-2">
              <span className="font-medium">{practice.title}</span>
              <span className="text-sm text-muted-foreground">{position.title}</span>
            </summary>
            <div className="space-y-3 pb-3 pt-2">
              <div>
                <h3 className="font-medium">What you believe</h3>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm">{position.statement || position.title}</p>
                <Link href={viewToPath('vault', { reviewMode, positionId: position.id })} className="inline-flex min-h-11 items-center text-sm underline">Open position</Link>
              </div>
              <div>
                <h3 className="font-medium">What you did</h3>
                {observation && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{observation}</p>}
                {checkIns > 0 && <p className="mt-1 text-sm text-muted-foreground">{checkIns} recorded {checkIns === 1 ? 'check-in' : 'check-ins'}</p>}
                <Link href={viewToPath('labs', { reviewMode, practiceId: practice.id })} className="inline-flex min-h-11 items-center text-sm underline">Open practice</Link>
              </div>
              <fieldset disabled={busy || loading} className="space-y-2">
                <legend className="pb-2 text-sm font-medium">What does this show you?</legend>
                {readings.map((reading) => (
                  <Button key={reading} type="button" variant="outline" className="mr-2 h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={() => saveReflection(practice, position, reading)}>
                    {reading}
                  </Button>
                ))}
                <p className="text-xs text-muted-foreground">Choosing a response saves it as a private reflection.</p>
              </fieldset>
            </div>
          </details>
        ))}
      </section>
      {loading && <p role="status" className="text-sm">Opening saved reflections…</p>}
      {list.records.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Saved reflections</h3>
          <ul className="grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {list.records.map((item) => (
              <li key={item.id}>
                <button type="button" disabled={busy} aria-current={item.id === reflection?.id} onClick={() => openReflection(item.id)}
                  className="w-full rounded-xl border border-border bg-card p-3 text-left text-sm [overflow-wrap:anywhere] transition hover:border-foreground/30 aria-[current=true]:border-[hsl(var(--stage-integrate))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                  {item.title}
                </button>
              </li>
            ))}
          </ul>
          {list.next && <Button type="button" variant="outline" disabled={busy} onClick={loadMore}>Load more reflections</Button>}
        </section>
      )}
      {reflection && (
        <section className="space-y-4 rounded-2xl border border-border p-5">
          <h3 className="font-headline text-xl font-semibold italic [overflow-wrap:anywhere]">{reflection.title}</h3>
          <p className="max-w-[70ch] whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{reflection.body}</p>
          {reflection.references.length > 0 && (
            <ul className="space-y-1 text-sm text-muted-foreground" aria-label="Supporting records">
              {reflection.references.map((record, index) => {
                const practice = record.type === 'practice' ? practices.find(({ id }) => id === record.id) : undefined;
                const position = record.type === 'position' ? positionsById.get(record.id) : undefined;
                const concept = record.type === 'concept' ? concepts.find(({ id }) => id === record.id) : undefined;
                const title = practice?.title ?? position?.title ?? concept?.name;
                const route = practice ? 'labs' : position ? 'positions' : concept ? 'concepts' : null;
                return (
                  <li key={`${record.type}:${record.id}:${index}`}>
                    {route ? <Link href={`${reviewMode ? '/demo' : ''}/${route}/${encodeURIComponent(record.id)}`} className="underline">{title}</Link> : `Supporting ${record.type}`}
                  </li>
                );
              })}
            </ul>
          )}
          {proposal ? (
            <div className="space-y-4 border-t border-border pt-4">
              <h4 className="text-xs uppercase tracking-wide text-[hsl(var(--stage-integrate))]">Review philosophy statement change</h4>
              {/* The two statements sit side by side, as a revision does on the
                  timeline, so the change itself is what you approve. */}
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-border p-4">
                  <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Now</p>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{proposal.currentValue || 'No current statement.'}</p>
                </div>
                <div className="rounded-xl border border-[hsl(var(--stage-integrate))] p-4">
                  <p className="mb-2 text-xs uppercase tracking-wide text-[hsl(var(--stage-integrate))]">Proposed</p>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{proposal.proposedValue}</p>
                </div>
              </div>
              <p className="max-w-[70ch] whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]"><span className="font-medium text-foreground">Your reason: </span>{proposal.rationale}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={busy} onClick={() => decide('approved')}>Approve profile update</Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => decide('rejected')}>Decline proposal</Button>
              </div>
              <p className="text-xs text-muted-foreground">Nothing reaches the profile until you approve it here, and declining keeps the reflection.</p>
            </div>
          ) : editingProposal ? (
            <form onSubmit={previewChange}>
              <fieldset className="space-y-3" disabled={busy}>
                <LabeledField label="Proposed philosophy statement"><Textarea value={proposedValue} onChange={(event) => setProposedValue(event.target.value)} maxLength={10000} required /></LabeledField>
                <LabeledField label="Why change it?"><Textarea value={rationale} onChange={(event) => setRationale(event.target.value)} maxLength={5000} required /></LabeledField>
                <Button type="submit" variant="outline">Review profile update</Button>
              </fieldset>
            </form>
          ) : <Button type="button" variant="outline" disabled={busy} onClick={() => setEditingProposal(true)}>Propose a philosophy statement change</Button>}
        </section>
      )}
      {status && <p role="status" className="text-sm">{status}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </Card>
  );
}
