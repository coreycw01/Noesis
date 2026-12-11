'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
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

  /* Everything is in until it is taken out, which is the model to hold: an
     exclusion at any level covers the levels under it. What is sent is still
     an explicit list of what a visitor may see. */
  const [off, setOff] = useState<Record<string, true>>({});
  const [open, setOpen] = useState<Record<string, true>>({});
  const [title, setTitle] = useState('My Atlas');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [share, setShare] = useState<{ token?: string; records: number } | null>(null);
  const excluded = (key: string) => key in off;
  const flip = (key: string) => setOff((current) => {
    const next = { ...current };
    if (next[key]) {
      delete next[key];
      const parts = key.split('>');
      for (let depth = 1; depth < parts.length; depth += 1) delete next[parts.slice(0, depth).join('>')];
    } else {
      next[key] = true;
      for (const other of Object.keys(next)) if (other !== key && other.startsWith(`${key}>`)) delete next[other];
    }
    setShare(null);
    return next;
  });
  const toggleOpen = (key: string) => setOpen((current) => {
    const next = { ...current };
    if (next[key]) delete next[key]; else next[key] = true;
    return next;
  });

  const included = tree.flatMap((region) => region.groups.flatMap((group) => {
    const groupKey = `${region.id}>${group.id}`;
    if (excluded(region.id) || excluded(groupKey)) return [];
    return group.items.filter((item) => !excluded(`${groupKey}>${item.key}`))
      .map((item) => ({ ...item, regionId: region.id === 'unmapped' ? null : region.id }));
  }));
  const total = tree.reduce((count, region) => count + region.groups.reduce((inner, group) => inner + group.items.length, 0), 0);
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
    setBusy(true);
    setError('');
    try {
      const body = publication();
      const preview = await requestDemoProduct<{ projection: PublicProjection; confirmation: string }>('sharing/', {
        method: 'POST', body: { action: 'preview', publication: body },
      });
      const grant = await requestDemoProduct<{ token: string }>('sharing/', {
        method: 'POST',
        body: { action: 'publish', id: 'atlas-main', publication: body, confirmation: preview.confirmation, expectedRevision: null },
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

  return (
    <section className="noesis-gutter pb-10" aria-labelledby="atlas-share-heading">
      <details className="rounded-2xl border border-border bg-card">
        <summary className="flex min-h-11 cursor-pointer items-center gap-3 px-5 py-4">
          <h2 id="atlas-share-heading" className="font-headline text-xl font-semibold italic">Share this Atlas</h2>
          <span className="text-sm text-muted-foreground">{included.length} of {total} records</span>
        </summary>

        <div className="grid gap-5 border-t border-border p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <p className="mr-auto text-xs uppercase tracking-wide text-muted-foreground">Everything is in unless you take it out</p>
              <Button type="button" variant="outline" size="sm" onClick={() => { setOff({}); setShare(null); }}>Select all</Button>
              <Button type="button" variant="outline" size="sm"
                onClick={() => { setOff(Object.fromEntries(tree.map(({ id }) => [id, true as const]))); setShare(null); }}>Exclude all</Button>
            </div>
            {tree.length === 0 && <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">There are no concepts or published works to share yet.</p>}
            {tree.map((region) => {
              const regionItems = region.groups.reduce((count, group) => count + group.items.length, 0);
              const regionIn = included.filter(({ regionId }) => (regionId ?? 'unmapped') === region.id).length;
              const regionState = regionIn === 0 ? 'off' : regionIn === regionItems ? 'on' : 'part';
              const isOpen = region.id in open;
              return (
                <div key={region.id} className="space-y-1.5">
                  <div className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
                    <button type="button" onClick={() => flip(region.id)} aria-label={`${regionState === 'off' ? 'Include' : 'Exclude'} the ${region.name} region`} className={box(regionState)}>{mark(regionState)}</button>
                    <button type="button" onClick={() => toggleOpen(region.id)} aria-expanded={isOpen} className="flex min-h-11 flex-1 items-center gap-2 text-left">
                      <span aria-hidden="true" className="text-xs text-muted-foreground">{isOpen ? '▾' : '▸'}</span>
                      <span className="font-headline text-lg italic">{region.name}</span>
                    </button>
                    <span className="shrink-0 text-xs text-muted-foreground">{regionIn} of {regionItems}</span>
                  </div>
                  {isOpen && region.groups.map((group) => {
                    const groupKey = `${region.id}>${group.id}`;
                    const groupIn = group.items.filter((item) => !excluded(region.id) && !excluded(groupKey) && !excluded(`${groupKey}>${item.key}`)).length;
                    const groupState = groupIn === 0 ? 'off' : groupIn === group.items.length ? 'on' : 'part';
                    const groupOpen = groupKey in open;
                    return (
                      <div key={groupKey} className="ml-7 space-y-1.5">
                        <div className="flex items-center gap-3 rounded-lg border border-border/70 px-3 py-2">
                          <button type="button" onClick={() => flip(groupKey)} aria-label={`${groupState === 'off' ? 'Include' : 'Exclude'} ${group.label} in ${region.name}`} className={box(groupState)}>{mark(groupState)}</button>
                          <button type="button" onClick={() => toggleOpen(groupKey)} aria-expanded={groupOpen} className="flex min-h-11 flex-1 items-center gap-2 text-left text-sm">
                            <span aria-hidden="true" className="text-xs text-muted-foreground">{groupOpen ? '▾' : '▸'}</span>
                            {group.label}
                          </button>
                          <span className="shrink-0 text-xs text-muted-foreground">{groupIn} of {group.items.length}</span>
                        </div>
                        {groupOpen && group.items.map((item) => {
                          const key = `${groupKey}>${item.key}`;
                          const itemOn = !excluded(region.id) && !excluded(groupKey) && !excluded(key);
                          return (
                            <div key={key} className="ml-7 flex items-center gap-3 rounded-lg px-3 py-1.5">
                              <button type="button" onClick={() => flip(key)} aria-label={`${itemOn ? 'Exclude' : 'Include'} ${item.title}`} className={box(itemOn ? 'on' : 'off')}>{mark(itemOn ? 'on' : 'off')}</button>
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
              <Input value={title} maxLength={120} onChange={(event) => { setTitle(event.target.value); setShare(null); }} />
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
      </details>
    </section>
  );
}
