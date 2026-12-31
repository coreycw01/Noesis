'use client';

import { useState } from 'react';
import { Caliper } from '@/components/shared/Caliper';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CALIPER_SPAN, countWords } from '@/lib/broader-definition';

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
          <Caliper jaw={190} at={count} load={{ kind: 'blocks', count, total: CALIPER_SPAN }} />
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
