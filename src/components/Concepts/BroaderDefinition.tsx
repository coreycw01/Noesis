'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CALIPER_SPAN, countWords } from '@/lib/broader-definition';
import { motionResponds } from '@/lib/motion';

type Draw = (left: number, count: number) => string;

/**
 * The room's caliper, drawn from the shared masters so the page and the room
 * can't drift apart. The markup is built from numbers only; nothing the person
 * writes goes into it. Loaded once someone opens the editor.
 */
async function loadCaliper(): Promise<Draw> {
  const loaded = await import('../../../prototypes/instruments/masters.js');
  const { svg } = (loaded.default ?? loaded) as unknown as { svg: (name: string, options: object) => string };
  return (left, count) => svg('caliper', { night: document.documentElement.classList.contains('dark'), way: 'up', jaw: 190, uid: 'broader', tally: { left, count, total: Math.max(CALIPER_SPAN, count) } })
    .replace(/viewBox="[^"]*"/, 'viewBox="60 355 910 380"');
}

function OpeningCaliper({ count }: { count: number }) {
  const holder = useRef<HTMLDivElement>(null);
  const shown = useRef<number | null>(null);
  const [draw, setDraw] = useState<Draw | null>(null);

  useEffect(() => {
    let live = true;
    // The drawing is decoration: if it can't load, writing and saving still work.
    loadCaliper().then(next => { if (live) setDraw(() => next); }, () => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const node = holder.current;
    if (!node || !draw) return;
    const from = shown.current;
    const paint = (left: number) => { shown.current = left; node.innerHTML = draw(left, count); };
    if (from === null || from === count || !motionResponds()) { paint(count); return; }
    let frame = 0;
    let start = 0;
    const step = (now: number) => {
      start ||= now;
      const t = Math.min(1, (now - start) / 380);
      paint(from + (count - from) * t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [count, draw]);

  return <div ref={holder} className="noesis-broader__tool" aria-hidden="true" />;
}

/**
 * The broader definition: the longer version, in the person's own words, kept
 * beside the working definition and never required. The working definition is
 * trimmed with ConceptCaliper; this one opens the jaws as it is written.
 */
export function BroaderDefinition({ value, onSave }: { value?: string; onSave: (text: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const saved = value?.trim() || '';
  const count = countWords(draft ?? saved);

  const save = async () => {
    if (draft === null) return;
    setSaving(true);
    try { if (await onSave(draft.trim())) setDraft(null); } finally { setSaving(false); }
  };

  return (
    <section className="noesis-caliper" aria-label="Broader definition">
      <div className="noesis-caliper__top">
        <h3 className="noesis-instrument__label">Broader definition</h3>
        {(draft !== null || saved) && <span className="noesis-caliper__count"><b>{count}</b> {count === 1 ? 'word' : 'words'}</span>}
      </div>
      {draft === null ? (
        <>
          {saved
            ? <p className="whitespace-pre-wrap break-words font-body leading-relaxed">{saved}</p>
            : <p className="noesis-caliper__hint">Optional. Room to say what this means in your own words, at any length.</p>}
          <div><Button type="button" size="sm" variant="ghost" onClick={() => setDraft(value || '')}>{saved ? 'Edit broader definition' : 'Write a broader definition'}</Button></div>
        </>
      ) : (
        <>
          <OpeningCaliper count={count} />
          <Textarea autoFocus value={draft} maxLength={20000} disabled={saving} onChange={event => setDraft(event.target.value)} className="min-h-28 text-base leading-7" aria-label="Broader definition" placeholder="What do you mean by this, with nothing left out?" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={saving || draft.trim() === saved} onClick={() => void save()}>{saving ? 'Saving…' : 'Save broader definition'}</Button>
            <Button type="button" size="sm" variant="ghost" disabled={saving} onClick={() => setDraft(null)}>Cancel</Button>
          </div>
        </>
      )}
    </section>
  );
}
