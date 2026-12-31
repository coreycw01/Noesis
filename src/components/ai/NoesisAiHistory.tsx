"use client";

import { useMemo, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { ReportAiResponse } from '@/components/ai/ReportAiResponse';
import { ContextualAiDocument } from '@/components/ai/ContextualAiPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { AiAssistedHistoryEntry, Concept, Draft, Media, Practice, Question, VaultEntry } from '@/lib/types';
import { itemAiHistory } from '@/lib/item-ai-history';
import { AssistanceHistory } from './AssistanceHistory';
import { cn } from '@/lib/utils';

export type AiHistoryRecordType = 'source' | 'annotation' | 'concept' | 'inquiry' | 'position' | 'work' | 'practice';

export interface AiHistoryItem {
  key: string;
  entry: AiAssistedHistoryEntry;
  type: AiHistoryRecordType;
  recordId: string;
  recordLabel: string;
  sourceId?: string;
}

const TYPE_LABELS: Record<AiHistoryRecordType, string> = {
  source: 'Library',
  annotation: 'Annotations',
  concept: 'Concepts',
  inquiry: 'Inquiries',
  position: 'Positions',
  work: 'Works',
  practice: 'Practices',
};

const TYPE_VIEWS: Record<AiHistoryRecordType, string> = {
  source: 'library',
  annotation: 'annotations',
  concept: 'concepts',
  inquiry: 'questions',
  position: 'vault',
  work: 'writing',
  practice: 'labs',
};

/* The colour of a row, badge or tab here is the record's KIND colour, read
   from the --kind-* tokens by data-kind-tone. This used to be a second map
   from type to stage, which had drifted: a Concept was coloured like an
   Inquiry and an Annotation like a Source, the two pairs most often seen
   together. */

/** Every reviewed AI result saved anywhere in the workspace, newest first. */
export function collectAiHistory({ media, concepts, questions, positions, works, practices }: {
  media: Media[];
  concepts: Concept[];
  questions: Question[];
  positions: VaultEntry[];
  works: Draft[];
  practices: Practice[];
}): AiHistoryItem[] {
  const items: AiHistoryItem[] = [];
  const add = (type: AiHistoryRecordType, recordId: string, recordLabel: string, entries: AiAssistedHistoryEntry[] | undefined, sourceId?: string) => {
    for (const entry of entries || []) {
      items.push({ key: `${type}:${recordId}:${entry.id}`, entry, type, recordId, recordLabel: recordLabel || 'Untitled', sourceId });
    }
  };
  for (const source of media) {
    add('source', source.id, source.title, source.aiReviewHistory);
    for (const annotation of source.annotations || []) {
      add('annotation', annotation.id, (annotation.text || '').slice(0, 90) || source.title, annotation.aiReviewHistory, source.id);
    }
  }
  for (const concept of concepts) add('concept', concept.id, concept.name, concept.aiReviewHistory);
  for (const question of questions) {
    add('inquiry', question.id, question.text, itemAiHistory(question));
  }
  for (const position of positions) {
    add('position', position.id, position.title, itemAiHistory(position));
  }
  for (const work of works) add('work', work.id, work.title, work.aiReviewHistory);
  for (const practice of practices) {
    add('practice', practice.id, practice.title, itemAiHistory(practice));
  }
  const time = (value: string) => {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  return items.sort((a, b) => time(b.entry.date) - time(a.entry.date));
}

function formatDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

export function NoesisAiHistory({ items, onNavigate }: {
  items: AiHistoryItem[];
  onNavigate: (view: string, targetId?: string | null, sourceId?: string) => void;
}) {
  const [query, setQuery] = useState('');
  /**
   * The shelf holds three stacks of the same runs. Everything is the plain
   * list, newest first: "what was I just doing". A page threads its runs under
   * the record they were about, and its count says where the assistant has
   * never been. Exchanges are the answers as they came, kept or not.
   */
  const [view, setView] = useState<'recent' | 'pages' | 'exchanges'>('recent');
  const [page, setPage] = useState<AiHistoryRecordType | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) => [item.entry.action, item.entry.title, item.entry.content, item.recordLabel]
      .some((text) => text?.toLowerCase().includes(needle)));
  }, [items, query]);

  const byPage = useMemo(() => {
    const map = new Map<AiHistoryRecordType, AiHistoryItem[]>();
    for (const key of Object.keys(TYPE_LABELS) as AiHistoryRecordType[]) map.set(key, []);
    for (const item of matches) map.get(item.type)?.push(item);
    return map;
  }, [matches]);

  /** Within one page, runs gathered under the record they were about. */
  const threads = useMemo(() => {
    if (!page) return [];
    const map = new Map<string, AiHistoryItem[]>();
    for (const item of byPage.get(page) || []) {
      const list = map.get(item.recordId) || [];
      list.push(item);
      map.set(item.recordId, list);
    }
    return [...map.values()].sort((left, right) => right.length - left.length);
  }, [byPage, page]);

  const run = (item: AiHistoryItem, showRecord: boolean) => {
    const expanded = open === item.key;
    return (
      <li key={item.key} data-kind-tone={item.type}>
        <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : item.key)}
          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
          {showRecord && <Badge variant="outline" className="noesis-stage-badge shrink-0 rounded-full noesis-eyebrow noesis-eyebrow--sm" style={{ borderColor: 'hsl(var(--stage) / .5)' }}>{TYPE_LABELS[item.type]}</Badge>}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{item.entry.action}</span>
            {showRecord && <span className="block truncate text-xs text-muted-foreground">{item.recordLabel}</span>}
          </span>
          <span className="shrink-0 noesis-eyebrow text-muted-foreground">{formatDate(item.entry.date)}</span>
          <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
        </button>
        {expanded && (
          <div className="space-y-3 border-t border-border/60 bg-muted/40 px-4 py-4">
            {item.entry.title && item.entry.title !== item.entry.action && <p className="text-sm font-medium">{item.entry.title}</p>}
            <ContextualAiDocument content={item.entry.content} />
            <ReportAiResponse content={item.entry.content} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => onNavigate(TYPE_VIEWS[item.type], item.recordId, item.sourceId)}>
                Open {item.type === 'source' ? 'source' : 'item'}
              </Button>
            </div>
          </div>
        )}
      </li>
    );
  };

  const show = (next: typeof view, nextPage: AiHistoryRecordType | null = null) => { setView(next); setPage(nextPage); setOpen(null); };
  const chip = (label: string, note: string, on: boolean, onClick: () => void, kind?: AiHistoryRecordType, empty = false) => (
    <button key={label} type="button" aria-pressed={on} disabled={empty} className={cn('noesis-table__chip', on && 'noesis-table__chip--on')}
      style={{ ['--k' as string]: kind ? `hsl(var(--kind-${kind}))` : '#e7b75f' }} onClick={onClick}>
      <i aria-hidden="true" /><span>{label}<small>{note}</small></span>
    </button>
  );
  const countLabel = (count: number) => `${count} ${count === 1 ? 'result' : 'results'}`;

  return (
    <div className="noesis-table noesis-table--shelf-first my-6">
      <section className="noesis-table__shelf" aria-labelledby="ai-history-shelf">
        <h2 id="ai-history-shelf">Past answers</h2>
        <div className="noesis-table__search">
          <Search className="size-4" aria-hidden="true" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a past answer" aria-label="Search past AI results" />
        </div>
        <div className="noesis-table__row noesis-table__row--pairs" role="group" aria-label="What to show">
          {chip('Everything kept', countLabel(matches.length), view === 'recent', () => show('recent'))}
          {chip('Every exchange', 'Kept or not, latest 100', view === 'exchanges', () => show('exchanges'))}
        </div>
        <div className="noesis-table__row noesis-table__row--pairs" role="group" aria-label="By page">
          <h3>By page</h3>
          {(Object.keys(TYPE_LABELS) as AiHistoryRecordType[]).map((key) => {
            const count = byPage.get(key)?.length ?? 0;
            return chip(TYPE_LABELS[key], count ? countLabel(count) : query.trim() ? 'No match' : 'Never reviewed', view === 'pages' && page === key, () => show('pages', key), key, !count && page !== key);
          })}
        </div>
      </section>

      <section className="noesis-table__arena" data-top aria-labelledby="ai-history-heading">
        <div className="noesis-table__lamp" aria-hidden="true" />
        <div className="noesis-table__heading">
          <h2 id="ai-history-heading">{view === 'exchanges' ? 'Every exchange' : view === 'recent' ? 'Everything kept' : page ? TYPE_LABELS[page] : ''}</h2>
          <p>{view === 'exchanges' ? 'Your latest 100 exchanges about a record, including answers you did not use.'
            : view === 'recent' ? 'Every answer you kept, newest first. Read it again here instead of asking again.'
              : 'Answers gathered under the record they were about.'}</p>
        </div>

        {view === 'exchanges' && <div className="noesis-table__paper px-5 py-4"><AssistanceHistory search={query} /></div>}

        {view === 'pages' && page && (threads.length ? threads.map((thread) => (
          <div key={thread[0].recordId} data-kind-tone={page} className="noesis-table__paper" style={{ ['--k' as string]: `hsl(var(--kind-${page}))` }}>
            <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
              <p className="min-w-0 flex-1 font-headline font-semibold [overflow-wrap:anywhere]">{thread[0].recordLabel}</p>
              <span className="text-sm text-muted-foreground">{countLabel(thread.length)}</span>
            </div>
            <ul className="divide-y divide-border/60">{thread.map((item) => run(item, false))}</ul>
          </div>
        )) : <div className="noesis-table__paper p-6 text-center text-muted-foreground">Nothing on this page matches that search.</div>)}

        {view === 'recent' && (matches.length
          ? <ul className="noesis-table__paper divide-y divide-border">{matches.map((item) => run(item, true))}</ul>
          : <div className="noesis-table__paper noesis-table__paper--ruled p-6 text-center">
              <b className="block font-headline text-xl italic">{items.length ? 'Nothing matches that search' : 'No answers kept yet'}</b>
              <span className="text-muted-foreground">{items.length ? 'Try fewer words.' : 'When you keep an answer on any page, it is filed here with what it read.'}</span>
            </div>)}
      </section>
    </div>
  );
}
