"use client";

import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { Pill } from '@/components/ui/pill';
import { DetailLabel } from '@/components/shared/PageHeader';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useSectionDisclosure } from '@/components/shared/SectionDisclosure';
import { RecordChrome } from '@/components/shared/record/RecordChrome';

export { RecordFooter, FooterSection, NextMove } from '@/components/shared/RecordDetail';

type StageTone = 'encounter' | 'outline' | 'examine' | 'claim' | 'act' | 'integrate' | 'more';

/**
 * The one page every record uses. Sets the stage tone for everything inside,
 * so buttons, pills, the path and the sections all take the record's colour.
 */
export function RecordPage({ tone, identity, className, children }: { tone: StageTone; identity?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('noesis-record noesis-gutter flex-1 w-full overflow-y-auto pb-8 pt-[var(--page-top)] font-body', className)} data-noesis-scroll-region data-noesis-identity={identity} data-stage-tone={tone}>
      <RecordChrome>{children}</RecordChrome>
    </div>
  );
}

/** Back link, label (kind · status), title, optional subtitle and tags, and the trailing tools (AI, menu). */
export function RecordHeader({ backLabel, onBack, view, kind, icon, status, extra, title, subtitle, tags, onTag, tagAction, trailing, children }: {
  backLabel: string;
  onBack: () => void;
  view: string;
  kind: string;
  icon?: LucideIcon;
  status?: React.ReactNode;
  extra?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  tags?: string[];
  onTag?: (tag: string) => void;
  tagAction?: React.ReactNode;
  trailing?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [allTagsOpen, setAllTagsOpen] = useState(false);
  return (
    <header className="noesis-record__header">
      {/* The kind and its state used to take a row of their own under the
          back button, which cost a line on every record page for two words.
          They ride the back row now, with the accent rule standing between
          where you came from and what you are looking at. */}
      <div className="noesis-record__top">
        <div className="noesis-record__whence">
          <Button variant="link" onClick={onBack} className="text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" /> {backLabel}</Button>
          <DetailLabel view={view} kind={kind} icon={icon} status={status} extra={extra} inline />
        </div>
        {trailing && <div className="noesis-record__top-actions">{trailing}</div>}
      </div>
      <h1 className="noesis-record__title noesis-page-title">{title}</h1>
      {subtitle && <p className="noesis-record__subtitle">{subtitle}</p>}
      {/* The concepts a record sits in, under its title, newest first. Only
          three: a record that has collected a dozen would otherwise push its
          own content below the fold. The rest are one click away. */}
      {(Boolean(tags?.length) || tagAction) && (
        <div className="noesis-record__tags items-center">
          {(() => {
            const all = tags || [];
            const recent = [...all].reverse();
            const shown = allTagsOpen ? recent : recent.slice(0, 3);
            const hidden = recent.length - shown.length;
            return (
              <>
                {shown.map((tag) => onTag
                  ? <Pill key={tag} look="mono" tone="concept" onClick={() => onTag(tag)}>{tag}</Pill>
                  : <Badge key={tag} tone="concept">{tag}</Badge>)}
                {hidden > 0 && (
                  <Pill look="mono" tone="concept" onClick={() => setAllTagsOpen(true)}
                    aria-label={`Show all ${recent.length} connected concepts`}>+{hidden} more</Pill>
                )}
                {allTagsOpen && recent.length > 3 && (
                  <Pill look="mono" tone="neutral" onClick={() => setAllTagsOpen(false)}>Show fewer</Pill>
                )}
              </>
            );
          })()}
          {tagAction}
        </div>
      )}
      {children}
    </header>
  );
}

export interface PathStop { id: string; label: string }

/**
 * The sticky path: named stops, no numbers, no percentages. `hereId` is
 * derived from the record's state by the page; the guide says what to do
 * there. Pressing a stop scrolls to its section.
 */
export function RecordPath({ stops, hereId, guide, label }: { stops: PathStop[]; hereId: string; guide: React.ReactNode; label: string }) {
  const hereIndex = Math.max(0, stops.findIndex((stop) => stop.id === hereId));
  const list = useRef<HTMLOListElement>(null);
  const nav = useRef<HTMLElement>(null);
  // How much of the path is still on screen once it is stuck: its height plus
  // its negative sticky offset, both read as resolved pixels. The workbench
  // marker sticks below that, so the two never overlap and neither covers the
  // section you jumped to.
  useEffect(() => {
    const element = nav.current;
    const record = element?.closest<HTMLElement>('.noesis-record');
    if (!element || !record) return;
    const publish = () => {
      const stuck = element.offsetHeight + parseFloat(window.getComputedStyle(element).top || '0');
      record.style.setProperty('--noesis-path-h', `${Math.max(0, Math.round(stuck))}px`);
    };
    publish();
    const watcher = new ResizeObserver(publish);
    watcher.observe(element);
    return () => { watcher.disconnect(); record.style.removeProperty('--noesis-path-h'); };
  }, []);
  // Two different things are true at once: where the work stands (the dots,
  // from the record itself) and which part you are reading (the underline,
  // from the page). The underline slides to the section in view.
  const [reading, setReading] = useState(hereId);
  useEffect(() => {
    const sections = stops.map((stop) => document.getElementById(stop.id)).filter((node): node is HTMLElement => Boolean(node));
    if (!sections.length) return;
    const seen = new Map<string, number>();
    const watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
      const best = stops.map((stop) => [stop.id, seen.get(stop.id) || 0] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
      if (best[1] > 0) setReading(best[0]);
    }, { rootMargin: '-45% 0px -45% 0px', threshold: [0, 0.01, 0.5, 1] });
    for (const section of sections) watcher.observe(section);
    return () => watcher.disconnect();
  }, [stops]);
  useEffect(() => {
    const move = () => {
      const stop = list.current?.querySelector<HTMLElement>(`[data-stop="${reading}"]`);
      if (!stop || !list.current) return;
      list.current.style.setProperty('--path-x', `${stop.offsetLeft}px`);
      list.current.style.setProperty('--path-w', `${stop.offsetWidth}px`);
    };
    move();
    window.addEventListener('resize', move);
    return () => window.removeEventListener('resize', move);
  }, [reading, stops]);
  return (
    <nav ref={nav} className="noesis-path" aria-label={label}>
      <ol ref={list}>
        {stops.map((stop, index) => {
          const state = index < hereIndex ? 'seen' : index === hereIndex ? 'here' : 'ahead';
          return (
            <li key={stop.id} data-state={state} data-stop={stop.id}>
              <button type="button" className="noesis-path__stop" aria-current={state === 'here' ? 'step' : undefined} onClick={() => document.getElementById(stop.id)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
                <span className="noesis-path__dot" aria-hidden="true" />
                <span className="noesis-path__name">{stop.label}</span>
                <span className="noesis-path__tag" aria-hidden="true">{state === 'here' ? 'here' : state === 'seen' ? 'done' : ''}</span>
              </button>
            </li>
          );
        })}
        <span className="noesis-path__slide" aria-hidden="true" />
      </ol>
      <p className="noesis-path__guide"><Eyebrow>You are here</Eyebrow><span>{guide}</span></p>
    </nav>
  );
}

/** One stop's section: a sheet with a title, a line of description, and tools that belong to it. */
export function RecordSection({ id, title, description, aside, here, className, children, defaultOpen = true, headingLevel: Heading = 'h2' }: {
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  aside?: React.ReactNode;
  here?: boolean;
  className?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
  headingLevel?: 'h2' | 'h3';
}) {
  const { open, toggle, body } = useSectionDisclosure(typeof title === 'string' ? title : 'section', undefined, defaultOpen);
  return (
    <section id={id} className={cn('noesis-step', className)} data-here={here ? 'true' : undefined} aria-labelledby={`${id}-title`}>
      <div className="noesis-step__head">
        <Heading id={`${id}-title`} className="noesis-step__title">{title}</Heading>
        <div className="noesis-step__aside ml-auto flex items-center">
          {aside && <div hidden={!open}>{aside}</div>}
          {toggle}
        </div>
        {description && <p className="noesis-step__desc">{description}</p>}
      </div>
      <div {...body}>{children}</div>
    </section>
  );
}

export interface Suggestion {
  id: string;
  tone: BadgeTone;
  title: string;
  /** The specific proposal, quoted. */
  quote?: string;
  /** Where it comes from, in a sentence. */
  because: string;
  actionLabel: string;
  onAction: () => void;
  disabled?: boolean;
}

export function OptionalRecordActions({ label, children, disclosureRef }: { label: string; children: React.ReactNode; disclosureRef?: React.Ref<HTMLDetailsElement> }) {
  return (
    <details ref={disclosureRef} className="group/optional mt-3 border-t border-border pt-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-sm text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <ChevronDown className="size-4 shrink-0 transition-transform group-open/optional:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
        <span className="min-w-0 break-words">{label}</span><span className="shrink-0 text-xs font-normal">Optional</span>
      </summary>
      <div className="pb-2 pt-1">{children}</div>
    </details>
  );
}

/** Suggestions grounded in something the user already recorded. */
export function SuggestionCards({ suggestions, showLabel = true }: { suggestions: Suggestion[]; showLabel?: boolean }) {
  if (!suggestions.length) return null;
  return (
    <div className="noesis-suggest" aria-label="Suggested next steps">
      {showLabel && <Eyebrow size="sm">Suggested from what you&apos;ve recorded · optional</Eyebrow>}
      <div className="noesis-suggest__grid">
        {suggestions.map((item) => (
          <div key={item.id} className="noesis-suggest__card" data-tone={item.tone}>
            <h3>{item.title}</h3>
            {item.quote && <p className="noesis-suggest__quote">“{item.quote}”</p>}
            <p>{item.because}</p>
            <div><Button variant="secondary" tone={item.tone} size="sm" disabled={item.disabled} onClick={item.onAction}>{item.actionLabel}</Button></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** A row: text (with optional meta line), then its tools, then an optional remove ×. */
export function Row({ lead, meta, children, tools, onRemove, removeLabel = 'Remove', disabled, top, className }: {
  lead?: React.ReactNode;
  meta?: React.ReactNode;
  children: React.ReactNode;
  tools?: React.ReactNode;
  onRemove?: () => void;
  removeLabel?: string;
  disabled?: boolean;
  top?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('noesis-row', top && 'noesis-row--top', className)}>
      {lead}
      <span className="noesis-row__text">{children}{meta && <small className="noesis-row__meta">{meta}</small>}</span>
      {tools}
      {onRemove && <button type="button" className="noesis-row__x" disabled={disabled} onClick={onRemove} aria-label={removeLabel} title={removeLabel}>×</button>}
    </div>
  );
}

/** Scrolls to a section once when `when` becomes true (used for route-driven focus). */
export function useScrollOnce(id: string | null | undefined, when: boolean) {
  const done = useRef(false);
  useEffect(() => {
    if (!when || !id || done.current) return;
    done.current = true;
    window.requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
  }, [id, when]);
}
