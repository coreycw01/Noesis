'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { LabeledField } from '@/components/shared/LabeledField';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { requestDemoProduct, type DemoReflection } from '@/lib/demo-product-client';
import { commitDemoChanges, demoSessionVersion, readDemoSession } from '@/lib/demo-session';
import { checkApproval, profileVersionHash, proposalHash, readProfileField, type ProfileProposal, type ProfileRevisionRecord } from '@/lib/notion/profile-proposal';
import { profileProposalInput, reflectionInput } from '@/lib/product-records';
import type { Concept } from '@/lib/types';

type ReflectionList = { records: Array<Pick<DemoReflection, 'id' | 'title'>>; next: string | null };
const field = 'philosophyStatement';

export function MirrorDemo({ uid, offline, concepts }: { uid: string; offline: boolean; concepts: Concept[] }) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [conceptId, setConceptId] = useState('');
  const [list, setList] = useState<ReflectionList>({ records: [], next: null });
  const [reflection, setReflection] = useState<DemoReflection | null>(null);
  const [proposedValue, setProposedValue] = useState('');
  const [rationale, setRationale] = useState('');
  const [proposal, setProposal] = useState<ProfileProposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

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

  function saveReflection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const parsed = reflectionInput.safeParse({
        id: crypto.randomUUID(), expectedRevision: null, title, body,
        references: conceptId ? [{ type: 'concept', id: conceptId }] : [],
      });
      if (!parsed.success) throw new Error('Enter a title and a reflection.');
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
      setTitle('');
      setBody('');
      setConceptId('');
      setStatus('Private reflection saved.');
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
      setProposedValue('');
      setRationale('');
      setStatus(decision === 'approved' ? 'Philosophy statement updated.' : 'Proposal declined. Your reflection is still saved.');
    });
  }

  function loadMore() {
    if (!list.next) return;
    void run(async () => {
      const page = await requestDemoProduct<ReflectionList>(`mirror/?after=${encodeURIComponent(list.next!)}`);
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
        <Link href="/demo/worlds/" className="inline-flex min-h-11 items-center text-sm underline">Try Worlds</Link>
      </div>
      <p className="text-sm text-muted-foreground">Save a private reflection. If it changes how you think, you can propose a change to your philosophy statement.</p>
      <form onSubmit={saveReflection}>
        <fieldset className="space-y-3" disabled={busy || loading}>
          <LabeledField label="Reflection title"><Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required /></LabeledField>
          <LabeledField label="Reflection"><Textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={16000} required /></LabeledField>
          <LabeledField label="Supporting concept (optional)">
            <select className="min-h-11 w-full rounded-md border border-input bg-background px-3" value={conceptId} onChange={(event) => setConceptId(event.target.value)}>
              <option value="">Choose a concept</option>
              {concepts.map((concept) => <option key={concept.id} value={concept.id}>{concept.name}</option>)}
            </select>
          </LabeledField>
          <Button type="submit">Save reflection</Button>
        </fieldset>
      </form>
      {loading && <p role="status" className="text-sm">Opening saved reflections…</p>}
      {list.records.length > 0 && (
        <section className="space-y-2">
          <h3 className="font-medium">Saved reflections</h3>
          <ul className="flex flex-wrap gap-2">
            {list.records.map((item) => (
              <li key={item.id}><Button type="button" variant="outline" disabled={busy} aria-current={item.id === reflection?.id} onClick={() => openReflection(item.id)} className="h-auto min-h-11 whitespace-normal break-words text-left">{item.title}</Button></li>
            ))}
          </ul>
          {list.next && <Button type="button" variant="outline" disabled={busy} onClick={loadMore}>Load more reflections</Button>}
        </section>
      )}
      {reflection && (
        <section className="space-y-4 rounded-lg border border-border p-4">
          <h3 className="break-words font-medium">{reflection.title}</h3>
          <p className="whitespace-pre-wrap break-words">{reflection.body}</p>
          {reflection.references.length > 0 && (
            <ul className="space-y-1 text-sm text-muted-foreground" aria-label="Supporting records">
              {reflection.references.map((record, index) => <li key={`${record.type}:${record.id}:${index}`}>{record.type === 'concept' ? concepts.find(({ id }) => id === record.id)?.name ?? 'Unavailable concept' : `Supporting ${record.type}`}</li>)}
            </ul>
          )}
          {proposal ? (
            <div className="space-y-3">
              <h4 className="font-medium">Review philosophy statement change</h4>
              <p className="text-sm font-medium">Current statement</p>
              <p className="whitespace-pre-wrap break-words">{proposal.currentValue || 'No current statement.'}</p>
              <p className="text-sm font-medium">Proposed statement</p>
              <p className="whitespace-pre-wrap break-words">{proposal.proposedValue}</p>
              <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{proposal.rationale}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={busy} onClick={() => decide('approved')}>Approve profile update</Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => decide('rejected')}>Decline proposal</Button>
              </div>
            </div>
          ) : (
            <form onSubmit={previewChange}>
              <fieldset className="space-y-3" disabled={busy}>
                <LabeledField label="Proposed philosophy statement"><Textarea value={proposedValue} onChange={(event) => setProposedValue(event.target.value)} maxLength={10000} required /></LabeledField>
                <LabeledField label="Why change it?"><Textarea value={rationale} onChange={(event) => setRationale(event.target.value)} maxLength={5000} required /></LabeledField>
                <Button type="submit" variant="outline">Review profile update</Button>
              </fieldset>
            </form>
          )}
        </section>
      )}
      {status && <p role="status" className="text-sm">{status}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </Card>
  );
}
