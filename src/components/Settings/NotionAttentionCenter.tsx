'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Inbox, RefreshCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { authenticatedFetch } from '@/lib/authenticated-fetch';
import { noesisUserError } from '@/lib/user-facing-errors';

/**
 * The Attention Center queue, and the control that runs a synchronization pass.
 *
 * This is the surface that makes inbound import usable. A row created in Notion
 * — by hand or by a connected assistant — becomes a Noesis record only when it
 * is approved here, because anything with write access to the Notion database
 * can create a row, so a row is a request rather than an instruction.
 *
 * Approving an "Import" item creates the record and claims the Notion row.
 * Approving a "Profile proposal" item records the reaction only: a profile
 * change goes through its own gateway, which checks the approval against the
 * exact wording and the profile it was written against.
 */

type ReviewKind =
  | 'Maturity' | 'Contradiction' | 'Extension' | 'Profile proposal' | 'Qualification' | 'Import';

interface ReviewItem {
  id: string;
  kind: ReviewKind;
  priority: 'Normal' | 'High';
  decision: 'Pending' | 'Discussing' | 'Approved' | 'Rejected' | 'Deferred';
  name: string;
  evidence: string;
  proposedChange: string;
  comparisonUrl: string;
  sourceUrl: string;
  notionPageId?: string;
  snoozedUntil?: string;
}

interface SyncOutcome {
  collection: string;
  created: number; pushed: number; adopted: number;
  conflicts: number; unchanged: number;
  failed: Array<{ noesisId: string; reason: string }>;
  orphanedPages: string[];
}

interface DiscoverOutcome {
  collection: string;
  found: number; raised: number; suppressed: number; notImportable: number;
}

interface ImportResult {
  status: 'imported' | 'already_imported' | 'row_gone' | 'not_importable' | 'write_back_failed';
  noesisId?: string;
  reason?: string;
}

const KIND_COPY: Record<ReviewKind, string> = {
  Import: 'Created in Notion',
  Maturity: 'Ready for review',
  Contradiction: 'Possible contradiction',
  Extension: 'Possible extension',
  Qualification: 'Needs qualification',
  'Profile proposal': 'Profile proposal',
};

const IMPORT_RESULT_COPY: Record<ImportResult['status'], string> = {
  imported: 'Imported. The Notion row now points at the new record.',
  already_imported: 'That row had already been imported, so nothing was created a second time.',
  row_gone: 'The Notion row could no longer be read, so nothing was imported.',
  not_importable: 'That row cannot be imported.',
  write_back_failed:
    'The record was created in Noesis, but the Notion row could not be updated. '
    + 'The two are still linked, so the next pass will not create a duplicate.',
};

function KindPill({ kind, priority }: { kind: ReviewKind; priority: 'Normal' | 'High' }) {
  const tone = kind === 'Import'
    ? 'border-accent/40 bg-accent/10 text-foreground'
    : priority === 'High'
      ? 'border-destructive/40 bg-destructive/10 text-foreground'
      : 'border-border bg-card text-muted-foreground';
  return (
    <span className={`rounded-full border px-2.5 py-1 noesis-eyebrow noesis-eyebrow--sm ${tone}`}>
      {KIND_COPY[kind] || kind}
    </span>
  );
}

export function NotionAttentionCenter() {
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [lastPass, setLastPass] = useState<{ outcomes: SyncOutcome[]; discovered: DiscoverOutcome[] } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await authenticatedFetch('/api/notion/review');
      const body = await response.json().catch(() => ({}));
      if (body?.result) setItems(body.result.items as ReviewItem[]);
      else setError(body?.error || 'The queue could not be read.');
    } catch (cause) {
      setError(noesisUserError(cause, 'The queue could not be read.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const runSync = useCallback(async () => {
    setSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const response = await authenticatedFetch('/api/notion/sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ discover: true }),
      });
      const body = await response.json().catch(() => ({}));
      if (!body?.result) {
        setError(body?.error || 'The synchronization pass could not be run.');
        return;
      }
      setLastPass({
        outcomes: body.result.outcomes as SyncOutcome[],
        discovered: (body.result.discovered || []) as DiscoverOutcome[],
      });
      await load();
    } catch (cause) {
      setError(noesisUserError(cause, 'The synchronization pass could not be run.'));
    } finally {
      setSyncing(false);
    }
  }, [load]);

  const decide = useCallback(async (
    item: ReviewItem,
    decision: 'Approved' | 'Rejected' | 'Deferred',
  ) => {
    setDeciding(item.id);
    setError(null);
    setNotice(null);
    try {
      const note = notes[item.id]?.trim();
      const response = await authenticatedFetch('/api/notion/review', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          itemId: item.id,
          decision,
          ...(note ? { note } : {}),
          ...(decision === 'Deferred' ? { deferDays: 30 } : {}),
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!body?.result?.item) {
        setError(body?.error || 'That decision could not be recorded.');
        return;
      }

      const imported = body.result.imported as ImportResult | undefined;
      if (imported) setNotice(imported.reason || IMPORT_RESULT_COPY[imported.status]);
      else if (decision === 'Deferred') setNotice('Deferred. It will come back in 30 days unless the content changes.');
      else if (decision === 'Rejected') setNotice('Dismissed. This will not be raised again.');

      setNotes((current) => { const next = { ...current }; delete next[item.id]; return next; });
      await load();
    } catch (cause) {
      setError(noesisUserError(cause, 'That decision could not be recorded.'));
    } finally {
      setDeciding(null);
    }
  }, [load, notes]);

  const pending = items ?? [];
  const imports = pending.filter((item) => item.kind === 'Import');

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-headline text-lg font-semibold italic text-foreground">
          <Inbox className="size-4 text-accent" />
          Attention Center
        </div>
        <span className="rounded-full border border-border bg-card px-2.5 py-1 noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">
          {/* Not keyed on `items === null`: a failed read leaves it null, and
              reporting "Loading…" for ever would describe the wrong state. */}
          {items !== null ? `${pending.length} open` : loading ? 'Loading…' : 'Unavailable'}
        </span>
      </div>

      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Items waiting on a decision from you. A record created in Notion appears here first and becomes
        part of Noesis only when you approve it — nothing writes itself in.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={runSync} disabled={syncing}>
          <RefreshCw className={`size-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Synchronizing…' : 'Run a sync pass'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={load} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh queue'}
        </Button>
      </div>

      {error ? (
        <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm leading-6 text-foreground">
          {error}
        </p>
      ) : null}

      {notice ? (
        <p className="mt-4 rounded-xl border border-accent/40 bg-accent/10 p-3 text-sm leading-6 text-foreground">
          {notice}
        </p>
      ) : null}

      {lastPass ? (
        <div className="mt-4 rounded-xl border border-border bg-card p-3">
          <div className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">Last pass</div>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-muted-foreground">
            {lastPass.outcomes.map((outcome) => {
              const found = lastPass.discovered.find((entry) => entry.collection === outcome.collection);
              return (
                <li key={outcome.collection}>
                  <span className="font-medium text-foreground">{outcome.collection}</span>
                  {' · '}
                  {outcome.created} created, {outcome.pushed} updated, {outcome.unchanged} unchanged
                  {outcome.adopted ? `, ${outcome.adopted} adopted` : ''}
                  {outcome.conflicts ? `, ${outcome.conflicts} conflicting` : ''}
                  {outcome.failed.length ? `, ${outcome.failed.length} failed` : ''}
                  {found?.found ? `, ${found.found} found in Notion` : ''}
                </li>
              );
            })}
          </ul>
          {lastPass.outcomes.some((outcome) => outcome.orphanedPages.length) ? (
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Some Notion pages no longer have a matching Noesis record. They were left untouched, never deleted.
            </p>
          ) : null}
        </div>
      ) : null}

      {items !== null && pending.length === 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-card p-3 text-sm leading-6 text-muted-foreground">
          Nothing is waiting. Run a sync pass to look for records created in Notion.
        </p>
      ) : null}

      {imports.length > 0 ? (
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          {imports.length === 1 ? 'One record was' : `${imports.length} records were`} created in Notion and
          {imports.length === 1 ? ' is' : ' are'} waiting to be brought in.
        </p>
      ) : null}

      <div className="mt-3 space-y-3">
        {pending.map((item) => (
          <div key={item.id} className="rounded-xl border border-border bg-card p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-foreground">{item.name}</div>
                {item.decision === 'Discussing' ? (
                  <div className="mt-1 text-xs leading-5 text-muted-foreground">Being discussed.</div>
                ) : null}
              </div>
              <KindPill kind={item.kind} priority={item.priority} />
            </div>

            {item.evidence ? (
              <pre className="mt-2 whitespace-pre-wrap break-words font-body text-xs leading-5 text-muted-foreground">
                {item.evidence}
              </pre>
            ) : null}

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs leading-5">
              {item.comparisonUrl ? (
                <a
                  href={item.comparisonUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-accent underline decoration-border underline-offset-4"
                >
                  Open in Notion
                </a>
              ) : null}
              {item.sourceUrl ? (
                <a href={item.sourceUrl} className="text-accent underline decoration-border underline-offset-4">
                  Open in Noesis
                </a>
              ) : null}
            </div>

            <Textarea
              value={notes[item.id] || ''}
              onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))}
              placeholder="Why you decided this (optional, kept with the item)"
              rows={2}
              className="mt-3 text-sm"
            />

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => decide(item, 'Approved')}
                disabled={deciding === item.id}
              >
                <Check className="size-4" />
                {item.kind === 'Import' ? 'Import it' : 'Approve'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => decide(item, 'Deferred')}
                disabled={deciding === item.id}
              >
                <Clock className="size-4" />
                Not now
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => decide(item, 'Rejected')}
                disabled={deciding === item.id}
              >
                <X className="size-4" />
                Dismiss
              </Button>
              {deciding === item.id ? (
                <span className="text-xs leading-5 text-muted-foreground">Recording…</span>
              ) : null}
            </div>

            {item.kind === 'Profile proposal' ? (
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Approving here records your reaction. The profile itself changes only through its own
                approval, which has to match the exact wording this proposal was written against.
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
