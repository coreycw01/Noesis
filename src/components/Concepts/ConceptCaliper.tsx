'use client';

import { useMemo, useState } from 'react';
import { Caliper } from '@/components/shared/Caliper';
import { CALIPER_SPAN } from '@/lib/broader-definition';
import { Button } from '@/components/ui/button';

/**
 * The caliper, from the Thinking Room: trim a definition word by word and
 * watch the jaws close on what is left. Tap a word to strike it; tap again to
 * keep it. Saving writes the trimmed text as the concept's definition through
 * the normal save, so it becomes the next version like any other edit.
 */
export function ConceptCaliper({ definition, onSave }: { definition: string; onSave: (text: string) => void | Promise<void> }) {
  const words = useMemo(() => definition.trim().split(/\s+/).filter(Boolean), [definition]);
  const [struck, setStruck] = useState<ReadonlySet<number>>(new Set());
  const [saving, setSaving] = useState(false);
  const kept = words.filter((_, i) => !struck.has(i));
  const total = words.length, left = kept.length;
  const text = kept.join(' ').replace(/[,;:]+$/, '');
  const toggle = (i: number) => setStruck(current => { const next = new Set(current); if (next.has(i)) next.delete(i); else next.add(i); return next; });

  if (!total) return null;
  return (
    <section className="noesis-caliper" aria-labelledby="caliper-heading">
      <div className="noesis-caliper__top">
        <h3 id="caliper-heading" className="noesis-instrument__label">The caliper</h3>
        <span className="noesis-caliper__count" aria-live="polite"><b>{left}</b> of {total} {total === 1 ? 'word' : 'words'}</span>
      </div>
      <Caliper jaw={190} at={left} load={{ kind: 'blocks', count: left, total: Math.max(CALIPER_SPAN, total) }} />
      <p className="noesis-caliper__words">
        {words.map((word, i) => (
          <button key={i} type="button" aria-pressed={struck.has(i)} aria-label={`${struck.has(i) ? 'Keep' : 'Cut'} "${word}"`} onClick={() => toggle(i)}>{word}</button>
        ))}
      </p>
      <p className="noesis-caliper__hint">Tap a word to cut it. Keep cutting until every word left is doing work.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!struck.size || !left || saving} onClick={async () => { setSaving(true); try { await onSave(text); setStruck(new Set()); } finally { setSaving(false); } }}>{saving ? 'Saving…' : 'Save as the definition'}</Button>
        <Button size="sm" variant="ghost" disabled={!struck.size} onClick={() => setStruck(new Set())}>Put every word back</Button>
      </div>
    </section>
  );
}
