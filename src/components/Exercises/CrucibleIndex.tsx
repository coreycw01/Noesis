"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Hammer, Plus, Search } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { PageEmptyState } from '@/components/shared/PageState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cruciblePath, viewToPath } from '@/lib/noesis-routes';
import type { VaultEntry } from '@/lib/types';

/**
 * The Crucible's own front door.
 *
 * It used to be reachable only from a position already written, which put the
 * order of the work the wrong way round: a claim worth testing is often the
 * reason to write a position at all, not the result of having written one.
 * Here a claim can be put through first, and the position it becomes is saved
 * as a draft on the way in.
 */
export function CrucibleIndex({
  entries,
  reviewMode,
  onStartClaim,
}: {
  entries: VaultEntry[];
  reviewMode: boolean;
  onStartClaim?: (statement: string) => Promise<VaultEntry | void> | void;
}) {
  const [search, setSearch] = useState('');
  const [claim, setClaim] = useState('');
  const [starting, setStarting] = useState(false);
  const router = useRouter();

  const testable = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entries
      .filter((entry) => (entry.statement || '').trim() && entry.status !== 'abandoned')
      .filter((entry) => !term
        || (entry.statement || '').toLowerCase().includes(term)
        || (entry.title || '').toLowerCase().includes(term))
      .sort((a, b) => (b.dateUpdated || '').localeCompare(a.dateUpdated || ''));
  }, [entries, search]);

  const startClaim = async () => {
    const statement = claim.trim();
    if (!statement || !onStartClaim || starting) return;
    setStarting(true);
    try {
      const created = await onStartClaim(statement);
      if (created) router.push(cruciblePath(created.id, reviewMode));
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="noesis-page noesis-page--still" data-noesis-scroll-region data-noesis-identity="argument">
      <PageHeader
        title="Positions"
        description="Put a claim under heat: five questions, one at a time, with your own answers kept."
        tabs={
          <div className="noesis-rail-tabs" role="group" aria-label="Positions views">
            <button type="button" aria-pressed={false} onClick={() => router.push(viewToPath('vault', { reviewMode }))}>All positions</button>
            <button type="button" aria-pressed>
              <Hammer className="size-4" aria-hidden="true" /> Crucible
            </button>
          </div>
        }
      />

      <section aria-labelledby="crucible-new" className="mb-8 rounded-[var(--card-radius)] border border-border/60 bg-card p-4 sm:p-5">
        <h2 id="crucible-new" className="noesis-eyebrow font-bold text-muted-foreground">Start with a claim</h2>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">
          Write what you want to test. Noesis saves it as a draft position and takes it straight into the heats.
        </p>
        <Textarea
          value={claim}
          onChange={(event) => setClaim(event.target.value)}
          aria-label="The claim to test"
          placeholder="For example: identity is built through repeated action, not narrated afterwards."
          className="mt-3 min-h-[88px]"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="button" onClick={startClaim} disabled={!claim.trim() || !onStartClaim || starting}>
            <Plus className="size-4" aria-hidden="true" /> {starting ? 'Starting…' : 'Take it to the Crucible'}
          </Button>
          {!onStartClaim && <span className="text-xs text-muted-foreground">Saving a new claim is not available here.</span>}
        </div>
      </section>

      <section aria-labelledby="crucible-choose">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 id="crucible-choose" className="noesis-eyebrow font-bold text-muted-foreground">Or choose a position</h2>
          <span className="h-px flex-1 bg-border/60" />
          <div className="relative min-w-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              aria-label="Search positions"
              placeholder="Search positions..."
              className="h-9 pl-9"
            />
          </div>
        </div>
        {testable.length ? (
          <ul className="grid gap-3 [&>*]:min-w-0 md:grid-cols-2 xl:grid-cols-3">
            {testable.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={cruciblePath(entry.id, reviewMode)}
                  className="group flex h-full flex-col gap-2 rounded-[var(--card-radius)] border border-border/60 bg-card p-4 transition-colors hover:border-accent/60 hover:bg-muted/20"
                >
                  <span className="flex items-center gap-2">
                    <Badge tone="position">{entry.status.replace(/_/g, ' ')}</Badge>
                    <span className="ml-auto font-code text-xs tabular-nums text-muted-foreground">{Math.round(entry.confidence)}%</span>
                  </span>
                  <span className="font-headline text-base font-semibold italic leading-snug group-hover:text-accent">
                    {entry.statement || entry.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <PageEmptyState
            icon={Hammer}
            title={search.trim() ? 'No position matches that search' : 'No position carries a claim yet'}
            description={search.trim()
              ? 'Try a different search, or write the claim above.'
              : 'The Crucible works on a written claim. Write one above, or state a position first.'}
          />
        )}
      </section>
    </div>
  );
}
