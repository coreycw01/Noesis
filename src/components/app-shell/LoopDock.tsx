"use client";

import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { MoveHorizontal, ChevronDown, ChevronUp, MessageCircleQuestionMark, MoreHorizontal, Search } from 'lucide-react';
import { NoesisAiMark } from '@/components/ai/NoesisAiMark';
import { cn } from '@/lib/utils';
import { NOESIS_LOOP_STAGES, NOESIS_PAGE_BY_VIEW, noesisLoopSection, type NoesisLoopSection } from '@/lib/noesis-page-definitions';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';

export const NOESIS_NAV_STYLE_KEY = 'noesis:nav-style';
export const NOESIS_NAV_STYLE_EVENT = 'noesis:nav-style';
export type NoesisNavStyle = 'sidebar' | 'loop';

/** The Loop is the default, as in the prototype; the sidebar is opt-in from Settings. */
export function readNavStyle(): NoesisNavStyle {
  return readBrowserPreference(NOESIS_NAV_STYLE_KEY) === 'sidebar' ? 'sidebar' : 'loop';
}

export function writeNavStyle(style: NoesisNavStyle) {
  writeBrowserPreference(NOESIS_NAV_STYLE_KEY, style);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(NOESIS_NAV_STYLE_EVENT, { detail: style }));
}

/** Follows the saved navigation style, including changes made in Settings. */
export function useNavStyle() {
  const [style, setStyle] = useState<NoesisNavStyle>('loop');
  useEffect(() => {
    setStyle(readNavStyle());
    const update = () => setStyle(readNavStyle());
    window.addEventListener(NOESIS_NAV_STYLE_EVENT, update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener(NOESIS_NAV_STYLE_EVENT, update);
      window.removeEventListener('storage', update);
    };
  }, []);
  return style;
}

interface LoopItem { id: string; icon: LucideIcon; count?: number }

/**
 * The Loop: a floating dock that lays navigation out as the thinking cycle.
 * Each stage is a ring; opening one shows its pages. Today sits on the left,
 * Noesis AI, quick Ask, and More on the right, and the
 * whole dock folds down to a single pill when it is in the way.
 */
export function LoopDock({ items, activeView, onNavigate, onFind, onAsk }: {
  items: LoopItem[];
  activeView: string;
  onNavigate: (view: string) => void;
  onFind: (opener: HTMLElement) => void;
  onAsk: (opener: HTMLElement) => void;
}) {
  const [open, setOpen] = useState<NoesisLoopSection | null>(null);
  const [folded, setFolded] = useState(false);
  const [anchor, setAnchor] = useState('center');
  const dock = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAnchor(readBrowserPreference('noesis:loop-anchor') || 'center');
    setFolded(readBrowserPreference('noesis:loop-folded') === '1');
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const trigger = dock.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
      if (dock.current?.contains(document.activeElement)) trigger?.focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const fold = (next: boolean) => {
    setFolded(next);
    setOpen(null);
    writeBrowserPreference('noesis:loop-folded', next ? '1' : '0');
  };

  const activeSection = activeView === 'context-desk' || activeView === 'profile' ? undefined : noesisLoopSection(activeView);
  const itemsIn = (section: NoesisLoopSection) => items.filter((item) => noesisLoopSection(item.id) === section && item.id !== 'context-desk');
  const aiItem = items.find((item) => item.id === 'context-desk');
  const go = (view: string) => { setOpen(null); onNavigate(view); };
  const today = items.find((item) => item.id === 'home');

  if (folded) {
    const ActiveIcon = items.find((item) => item.id === activeView)?.icon;
    return (
      <div className="noesis-loop noesis-loop--folded" style={anchor === 'left' ? { left: '1rem', transform: 'none' } : anchor === 'right' ? { right: '1rem', left: 'auto', transform: 'none' } : undefined}>
        <button type="button" className="noesis-loop__pill" onClick={() => fold(false)} aria-label="Show the Loop navigation">
          {ActiveIcon && <ActiveIcon className="size-4" aria-hidden="true" />}
          <span>{NOESIS_PAGE_BY_VIEW[activeView as keyof typeof NOESIS_PAGE_BY_VIEW]?.title || 'Noesis'}</span>
          <ChevronUp className="size-3.5 opacity-70" aria-hidden="true" />
        </button>
        <button type="button" className="grid size-11 place-items-center" aria-label={`Move navigation to ${anchor === 'center' ? 'right' : anchor === 'right' ? 'left' : 'center'}`} title="Move navigation" onClick={() => { const next = anchor === 'center' ? 'right' : anchor === 'right' ? 'left' : 'center'; setAnchor(next); writeBrowserPreference('noesis:loop-anchor', next); }}><MoveHorizontal className="size-4" /></button>
      </div>
    );
  }

  const stageButton = (section: NoesisLoopSection, description?: string) => {
    const group = itemsIn(section);
    const isActive = activeSection === section;
    const total = group.reduce((sum, item) => sum + (item.count || 0), 0);
    return (
      <div key={section} className={cn('noesis-loop__stage', section === 'More' && 'noesis-loop__stage--more')}>
        <button
          type="button"
          aria-expanded={open === section}
          aria-current={isActive ? 'true' : undefined}
          onClick={() => setOpen(open === section ? null : section)}
          className="noesis-loop__stage-button"
        >
          {section === 'More'
            ? <><MoreHorizontal className="size-4" aria-hidden="true" /><span className="sr-only">More</span></>
            : <><span className="noesis-loop__ring" aria-hidden="true" /><span className="noesis-loop__stage-name">{section}</span></>}
          {section !== 'More' && total > 0 && <span className="sr-only">{total} records</span>}
        </button>
        {open === section && (
          <div className="noesis-loop__pop">
            <div className="noesis-loop__pop-label">{section}</div>
            {description && <p className="noesis-loop__pop-description" id={`noesis-loop-${section.toLowerCase()}-description`}>{description}</p>}
            <div role="group" aria-label={`${section} pages`} aria-describedby={description ? `noesis-loop-${section.toLowerCase()}-description` : undefined}>
              {group.map((item) => {
                const page = NOESIS_PAGE_BY_VIEW[item.id as keyof typeof NOESIS_PAGE_BY_VIEW];
                const Icon = item.icon;
                return (
                  <button key={item.id} type="button" className="noesis-loop__pop-item" aria-current={activeView === item.id ? 'page' : undefined} onClick={() => go(item.id)}>
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className="flex-1 text-left">{page.title}</span>
                    {typeof item.count === 'number' && <span className="font-code text-[10px] opacity-60">{item.count}</span>}
                  </button>
                );
              })}
              {section === 'More' && (
                  <button type="button" className="noesis-loop__pop-item" onClick={(event) => { setOpen(null); onFind(event.currentTarget); }}>
                    <Search className="size-4 shrink-0" aria-hidden="true" /><span className="flex-1 text-left">Find in Noesis</span>
                    <span className="font-code text-[9px] opacity-60">Ctrl K</span>
                  </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <nav ref={dock} className="noesis-loop" aria-label="The Loop navigation">
      {today && (
        <button type="button" className="noesis-loop__today" data-stage="encounter" aria-current={activeView === 'home' ? 'page' : undefined} onClick={() => go('home')}>
          <today.icon className="size-4" aria-hidden="true" />
          <span>Today</span>
        </button>
      )}
      <span className="noesis-loop__divider" aria-hidden="true" />
      <div className="noesis-loop__cycle">
        {NOESIS_LOOP_STAGES.map(({ label, description }, index) => (
          <div key={label} className="contents">
            {stageButton(label, description)}
            {index < NOESIS_LOOP_STAGES.length - 1 && <span className="noesis-loop__link" aria-hidden="true" />}
          </div>
        ))}
      </div>
      <span className="noesis-loop__divider" aria-hidden="true" />
      {aiItem && (
        <>
          <button type="button" className="noesis-loop__ai" aria-current={activeView === 'context-desk' ? 'page' : undefined} onClick={() => go('context-desk')}>
            <NoesisAiMark className="size-[18px]" />
            <span>Noesis AI</span>
          </button>
          <button type="button" className="noesis-loop__ask" aria-label="Ask Noesis" aria-haspopup="dialog" title="Ask Noesis" onClick={(event) => { setOpen(null); onAsk(event.currentTarget); }}>
            <MessageCircleQuestionMark className="size-[18px]" aria-hidden="true" />
          </button>
        </>
      )}
      {stageButton('More')}
      <button type="button" className="noesis-loop__fold" onClick={() => fold(true)} aria-label="Fold the Loop navigation">
        <ChevronDown className="size-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
