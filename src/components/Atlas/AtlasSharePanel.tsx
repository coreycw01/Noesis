'use client';

import { useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { requestDemoProduct } from '@/lib/demo-product-client';
import type { PublicProjection, Publication } from '@/lib/product-sharing';
import type {
  Concept, Draft, Media, PhilosophicalLink, Practice, Question, ThinkingEvent, TimelineEvent, VaultEntry,
} from '@/lib/types';
import { deriveAtlasRegions } from './atlas-diagnostics';

/* Codex's publication schema carries two kinds of record: a Concept and a
   published Work. Positions, inquiries, sources and practices cannot appear on
   a shared map, so they are not offered here rather than offered and dropped. */
const kinds = [
  { id: 'concept' as const, label: 'Concepts' },
  { id: 'work' as const, label: 'Published works' },
];

type Shareable = { key: string; type: 'concept' | 'work'; id: string; title: string };
type Group = { id: string; label: string; items: Shareable[] };
type Region = { id: string; name: string; groups: Group[] };

const itemKey = (type: string, id: string) => `${type}:${id}`;

export function AtlasSharePanel({ concepts, media, vault, practices, questions, drafts, links, timeline, thinkingEvents, canPublish }: {
  concepts: Concept[];
  media: Media[];
  vault: VaultEntry[];
  practices: Practice[];
  questions: Question[];
  drafts: Draft[];
  links: PhilosophicalLink[];
  timeline: TimelineEvent[];
  thinkingEvents: ThinkingEvent[];
  canPublish: boolean;
}) {
  const regions = useMemo(
    () => deriveAtlasRegions({ concepts, media, vault, practices, questions, drafts, links, timeline, thinkingEvents }),
    [concepts, media, vault, practices, questions, drafts, links, timeline, thinkingEvents],
  );
  const tree = useMemo<Region[]>(() => {
    const works = drafts.filter(({ status }) => status === 'published');
    const conceptById = new Map(concepts.map((concept) => [concept.id, concept]));
    const workById = new Map(works.map((work) => [work.id, work]));
    const placed = new Set<string>();
    const group = (id: 'concept' | 'work', label: string, items: Shareable[]): Group[] => items.length ? [{ id, label, items }] : [];
    const regionRows = regions.map((region) => {
      const regionConcepts = region.conceptIds.flatMap((id) => {
        const concept = conceptById.get(id);
        if (!concept) return [];
        placed.add(itemKey('concept', id));
        return [{ key: itemKey('concept', id), type: 'concept' as const, id, title: concept.name }];
      });
      const regionWorks = region.workIds.flatMap((id) => {
        const work = workById.get(id);
        if (!work) return [];
        placed.add(itemKey('work', id));
        return [{ key: itemKey('work', id), type: 'work' as const, id, title: work.title }];
      });
      return {
        id: region.id,
        name: region.name,
        groups: [...group('concept', 'Concepts', regionConcepts), ...group('work', 'Published works', regionWorks)],
      };
    }).filter(({ groups }) => groups.length);
    const looseConcepts = concepts.filter(({ id }) => !placed.has(itemKey('concept', id)))
      .map(({ id, name }) => ({ key: itemKey('concept', id), type: 'concept' as const, id, title: name }));
    const looseWorks = works.filter(({ id }) => !placed.has(itemKey('work', id)))
      .map(({ id, title }) => ({ key: itemKey('work', id), type: 'work' as const, id, title }));
    const loose = [...group('concept', 'Concepts', looseConcepts), ...group('work', 'Published works', looseWorks)];
    return loose.length ? [...regionRows, { id: 'unmapped', name: 'Unmapped', groups: loose }] : regionRows;
  }, [concepts, drafts, regions]);

  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [open, setOpen] = useState<Record<string, true>>({});
  const [title, setTitle] = useState('My Atlas');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [share, setShare] = useState<{ token?: string; records: number } | null>(null);
  function toggleSelection(items: readonly Shareable[]) {
    setShare(null);
    setSelected((current) => {
      const next = new Set(current);
      const remove = items.every(({ key }) => current.has(key));
      for (const { key } of items) {
        if (remove) next.delete(key);
        else next.add(key);
      }
      return next;
    });
  }
  const toggleOpen = (key: string) => setOpen((current) => {
    const next = { ...current };
    if (next[key]) delete next[key]; else next[key] = true;
    return next;
  });

  const eligible = new Map<string, Shareable & { regionId: string | null }>();
  for (const region of tree) {
    for (const group of region.groups) {
      for (const item of group.items) {
        if (!eligible.has(item.key)) eligible.set(item.key, { ...item, regionId: region.id === 'unmapped' ? null : region.id });
      }
    }
  }
  const included = [...eligible.values()].filter(({ key }) => selected.has(key));
  const total = eligible.size;
  const liveRegions = new Set(included.map(({ regionId }) => regionId ?? 'unmapped')).size;

  const publication = (): Publication => ({
    kind: 'atlas',
    title: title.trim() || 'My Atlas',
    profileSlug: null,
    linkIds: [],
    /* A point needs a place on the map. Published records are laid out the way
       the Atlas lays out a map with no saved positions. */
    points: included.map(({ type, id, regionId }, index) => {
      const angle = (index / Math.max(1, included.length)) * Math.PI * 2;
      return {
        type, id, regionId,
        x: Math.round(50 + Math.cos(angle) * 34),
        y: Math.round(50 + Math.sin(angle) * 34),
      };
    }),
  });

  async function publish() {
    if (!canPublish || busy || !included.length) return;
    setBusy(true);
    setError('');
    try {
      const body = publication();
      const grants = await requestDemoProduct<Array<{ id: string; revision: number }>>('sharing/?id=atlas-main');
      const current = grants.find(({ id }) => id === 'atlas-main');
      const preview = await requestDemoProduct<{ projection: PublicProjection; confirmation: string }>('sharing/', {
        method: 'POST', body: { action: 'preview', publication: body },
      });
      const grant = await requestDemoProduct<{ token: string }>('sharing/', {
        method: 'POST',
        body: { action: 'publish', id: 'atlas-main', publication: body, confirmation: preview.confirmation, expectedRevision: current?.revision ?? null },
      });
      setShare({ token: grant.token, records: preview.projection.records.length });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This Atlas could not be shared.');
    } finally {
      setBusy(false);
    }
  }

  const box = (state: 'on' | 'part' | 'off') => [
    'flex size-5 shrink-0 items-center justify-center rounded border text-[11px] leading-none',
    state === 'on' ? 'border-accent bg-accent text-accent-foreground'
      : state === 'part' ? 'border-accent bg-accent/40 text-accent-foreground' : 'border-border text-transparent',
  ].join(' ');
  const mark = (state: 'on' | 'part' | 'off') => state === 'on' ? '✓' : state === 'part' ? '–' : '';

  /* Sharing is something you do occasionally, so it is a button by the Atlas's
     own controls and a dialog when pressed — not a card the width of the page
     parked under the map, which is what it was. */
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm"><Share2 className="size-4" aria-hidden="true" /> Share</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] max-w-4xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Share this Atlas</DialogTitle>
          <DialogDescription>{included.length} of {total} records chosen.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <p className="mr-auto text-sm text-muted-foreground">Choose the records visitors can see.</p>
              <Button type="button" variant="outline" size="sm" disabled={busy || !included.length} onClick={() => { setSelected(new Set()); setShare(null); }}>Clear selection</Button>
            </div>
            {tree.length === 0 && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">There are no concepts or published works to share yet.</p>}
            {tree.map((region) => {
              const items = region.groups.flatMap((group) => group.items);
              const regionIn = items.filter(({ key }) => selected.has(key)).length;
              const regionState = regionIn === 0 ? 'off' : regionIn === items.length ? 'on' : 'part';
              const isOpen = region.id in open;
              return (
                <div key={region.id} className="space-y-1.5">
                  <div className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
                    <button type="button" disabled={busy} onClick={() => toggleSelection(items)} aria-label={`${regionState === 'on' ? 'Exclude' : 'Include'} the ${region.name} region`} className={box(regionState)}>{mark(regionState)}</button>
                    <button type="button" onClick={() => toggleOpen(region.id)} aria-expanded={isOpen} className="flex min-h-11 flex-1 items-center gap-2 text-left">
                      <span aria-hidden="true" className="text-xs text-muted-foreground">{isOpen ? '▾' : '▸'}</span>
                      <span className="font-headline text-lg italic">{region.name}</span>
                    </button>
                    <span className="shrink-0 text-xs text-muted-foreground">{regionIn} of {items.length}</span>
                  </div>
                  {isOpen && region.groups.map((group) => {
                    const groupKey = `${region.id}>${group.id}`;
                    const groupIn = group.items.filter(({ key }) => selected.has(key)).length;
                    const groupState = groupIn === 0 ? 'off' : groupIn === group.items.length ? 'on' : 'part';
                    const groupOpen = groupKey in open;
                    return (
                      <div key={groupKey} className="ml-7 space-y-1.5">
                        <div className="flex items-center gap-3 rounded-lg border border-border/70 px-3 py-2">
                          <button type="button" disabled={busy} onClick={() => toggleSelection(group.items)} aria-label={`${groupState === 'on' ? 'Exclude' : 'Include'} ${group.label} in ${region.name}`} className={box(groupState)}>{mark(groupState)}</button>
                          <button type="button" onClick={() => toggleOpen(groupKey)} aria-expanded={groupOpen} className="flex min-h-11 flex-1 items-center gap-2 text-left text-sm">
                            <span aria-hidden="true" className="text-xs text-muted-foreground">{groupOpen ? '▾' : '▸'}</span>
                            {group.label}
                          </button>
                          <span className="shrink-0 text-xs text-muted-foreground">{groupIn} of {group.items.length}</span>
                        </div>
                        {groupOpen && group.items.map((item) => {
                          const key = `${groupKey}>${item.key}`;
                          const itemOn = selected.has(item.key);
                          return (
                            <div key={key} className="ml-7 flex items-center gap-3 rounded-lg px-3 py-1.5">
                              <button type="button" disabled={busy} onClick={() => toggleSelection([item])} aria-label={`${itemOn ? 'Exclude' : 'Include'} ${item.title}`} className={box(itemOn ? 'on' : 'off')}>{mark(itemOn ? 'on' : 'off')}</button>
                              <span className={`min-w-0 flex-1 text-sm [overflow-wrap:anywhere] ${itemOn ? '' : 'text-muted-foreground line-through'}`}>{item.title}</span>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          <div className="min-w-0 space-y-3 rounded-xl border border-border p-4 lg:sticky lg:top-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">What a visitor can walk</p>
            <p className="font-headline text-2xl font-semibold italic">{included.length} of {total} records</p>
            <p className="text-sm text-muted-foreground">Across {liveRegions} {liveRegions === 1 ? 'region' : 'regions'}. A visitor is never told that an excluded record exists.</p>
            <label className="grid gap-1.5 text-sm font-medium">Name this share
              <Input value={title} maxLength={120} disabled={busy} onChange={(event) => { setTitle(event.target.value); setShare(null); }} />
            </label>
            <p className="text-xs text-muted-foreground">Only concepts and published works can appear on a shared map. Positions, inquiries, sources and practices stay private.</p>
            {canPublish ? (
              <Button type="button" disabled={busy || !included.length} onClick={publish} className="w-full">{busy ? 'Publishing…' : 'Publish this Atlas'}</Button>
            ) : (
              <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">Preview only in this workspace. No public link is created here.</p>
            )}
            {share?.token && <p role="status" className="break-all text-xs text-muted-foreground">Public link: /share/{share.token}</p>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
