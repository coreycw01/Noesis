'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CaliperJaws } from '@/components/shared/CaliperJaws';
import { Button } from '@/components/ui/button';
import { CALIPER_STEPS, countWords, definitionAt, definitionStep, LAST_STEP, putDefinitionInUse, stepName, writeDefinitionAt } from '@/lib/caliper-steps';
import type { Concept } from '@/lib/types';

/**
 * A concept's definition, in the caliper. Drag the jaw to read it in 40, 20,
 * 10, 5 or one word. Each length is written by hand; one that isn't yet says
 * so. One of them is the definition the rest of the app reads.
 */
export function DefinitionCaliper({ concept, edits = 0, onSave, children }: { concept: Concept; /** Goes up each time the page asks for the definition to be opened for writing. */ edits?: number; onSave: (next: Concept) => Promise<boolean>; children?: ReactNode }) {
  const [at, setAt] = useState(() => definitionStep(concept));
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const texts = CALIPER_STEPS.map((_, step) => definitionAt(concept, step).text);
  const { text, from } = definitionAt(concept, at), home = definitionStep(concept), limit = CALIPER_STEPS[at];
  // The definition in use may run past forty words; every other length has to fit its stop.
  const count = countWords(draft ?? text), rewriting = !concept.description?.trim() || (from === 'definition' && at === home), over = count > limit && !(rewriting && at === 0);
  const dirty = draft !== null && draft.trim() !== text;

  const write = () => { setSaid(''); setDraft(text || [...texts.slice(0, at)].reverse().find(Boolean) || ''); requestAnimationFrame(() => field.current?.focus({ preventScroll: true })); };
  const asked = useRef(edits);
  useEffect(() => {
    if (asked.current === edits) return;
    asked.current = edits;
    field.current?.focus();
    if (dirty) return;
    setAt(home); setSaid(''); setDraft(concept.description ?? '');
    requestAnimationFrame(() => field.current?.focus());
  }, [concept.description, dirty, edits, home]);
  const settle = (step: number) => {
    if (dirty) { setSaid('Save or cancel these words first.'); return at; }
    setDraft(null); setSaid(''); setAt(step); return step;
  };
  const run = async (next: Concept, done: string) => { setSaving(true); try { if (await onSave(next)) { setDraft(null); setSaid(done); } } finally { setSaving(false); } };

  const status = said || (draft !== null ? over ? `Cut ${count - limit} more ${count - limit === 1 ? 'word' : 'words'} to fit.` : `${count} of ${limit} ${limit === 1 ? 'word' : 'words'}.`
    : from === 'definition' ? at === home ? count > limit ? `Your definition, in ${count} words. Cut ${count - limit} to fit ${limit}.` : 'This is your definition. Drag the jaw to open or close it.' : `Your definition fits in ${stepName(home)}, so it’s the same here.`
      : from === 'own' ? `Your ${limit}-word version.` : 'Drag the jaw to read the other lengths.');
  return (
    <section className="noesis-definition" aria-label="Definition in the caliper">
      <CaliperJaws texts={texts} at={at} onSettle={settle} over={draft !== null && over} count={draft === null ? undefined : count}
        field={draft !== null ? <textarea ref={field} value={draft} maxLength={4000} disabled={saving} aria-label={`${concept.name} in ${stepName(at)}`} aria-describedby="definition-says" aria-invalid={over || undefined}
          placeholder="Write what it means to you." onChange={(event) => { setDraft(event.target.value); setSaid(''); }} onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setDraft(null); } }} /> : undefined}
        missing={<><p>{concept.description?.trim() ? `Not written in ${stepName(at)} yet.` : 'No definition yet.'}</p><button type="button" id="write-definition" onClick={write}>Write it</button></>} />
      <div className="noesis-definition__bar">
        <p id="definition-says" role="status" data-over={(draft !== null && over) || undefined}>{status}</p>
        {draft !== null ? <>
          <Button type="button" variant="primary" size="sm" disabled={saving || !dirty || !count || over} onClick={() => void run(writeDefinitionAt(concept, at, draft), rewriting ? 'Definition saved.' : `Saved in ${stepName(at)}.`)}>{saving ? 'Saving…' : rewriting ? 'Save definition' : `Save the ${limit}-word version`}</Button>
          <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => setDraft(null)}>Cancel</Button>
        </> : <>
          {text && <Button type="button" id="edit-definition" variant="ghost" size="sm" onClick={write}>{from === 'definition' && at !== home ? `Write a fuller one` : from === 'definition' ? 'Edit definition' : 'Edit'}</Button>}
          {from === 'own' && <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void run(putDefinitionInUse(concept, at), 'This is your definition now. The one before kept its place.')}>Make this my definition</Button>}
          {at < LAST_STEP && text && !texts[at + 1] && <Button type="button" variant="ghost" size="sm" onClick={() => settle(at + 1)}>Cut it to {stepName(at + 1)}</Button>}
          {children}
        </>}
      </div>
    </section>
  );
}
