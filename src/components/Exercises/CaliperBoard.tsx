'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, RotateCcw } from 'lucide-react';
import { CaliperJaws } from '@/components/shared/CaliperJaws';
import { Button } from '@/components/ui/button';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import {
  CALIPER_GAME, CALIPER_STEPS, LAST_STEP, caliperForConcept, caliperLine, countWords, furthestStep, isOver, isWritten, keepLengths, moveTo,
  newCaliper, packCaliper, readCaliper, stepName, whyNotCloser, write, writtenSteps, type CaliperWords,
} from '@/lib/caliper-steps';
import { noesisUserError } from '@/lib/user-facing-errors';
import type { RoomFinding } from '@/lib/room-findings';
import type { Concept } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

/**
 * The caliper. What you write sits between its jaws: close them and you have
 * half the words, open them and what you wrote before is still there.
 */
export function CaliperBoard({ concepts, findings, onKeep, onSaveConcept, startWith, storageKey }: {
  concepts: readonly Concept[];
  findings: readonly RoomFinding[];
  onKeep: (draft: RoomFindingDraft) => Promise<unknown>;
  onSaveConcept: (concept: Concept) => Promise<unknown>;
  /** Opens on this Concept, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
}) {
  const fresh = () => { const concept = concepts.find((item) => item.id === startWith); return concept ? caliperForConcept(concept) : newCaliper(); };
  const [words, setWords] = useState<CaliperWords>(() => readCaliper(storageKey && readBrowserPreference(storageKey, 'sessionStorage')) ?? fresh());
  const [said, setSaid] = useState('');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);
  const [kept, setKept] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (storageKey) writeBrowserPreference(storageKey, packCaliper(words), 'sessionStorage'); }, [storageKey, words]);

  const { at } = words, text = words.texts[at], count = countWords(text), over = isOver(words, at);
  const blocked = whyNotCloser(words), furthest = furthestStep(words);
  const concept = concepts.find((item) => item.id === words.conceptId);
  const finished = at === LAST_STEP && isWritten(words, at) && !over;
  const line = caliperLine(words);
  const earlier = startWith ? [] : findings.filter((item) => item.game === CALIPER_GAME && item.kind === 'boundary')
    .flatMap((item) => { const round = readCaliper(item.round); return round ? [{ id: item.id, round }] : []; }).slice(0, 6);

  const change = (next: CaliperWords) => { setWords(next); setProblem(''); };
  const slide = (step: number, focus = false) => {
    const next = moveTo(words, step);
    if (next.at === at) { if (step > at && blocked) setSaid(blocked); return at; }
    change(next);
    setSaid(`Jaws at ${stepName(next.at)}.`);
    if (focus) requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
    return next.at;
  };
  const run = async (task: () => Promise<unknown>, done: string, what: string) => {
    setSaving(true); setProblem('');
    try { await task(); setSaid(done); return true; } catch (error) { setProblem(noesisUserError(error, what)); return false; } finally { setSaving(false); }
  };
  const keep = async () => {
    if (await run(() => onKeep({ kind: 'boundary', text: line, prompt: `Word: ${words.word.trim()}.`.slice(0, 500), game: CALIPER_GAME, ...(words.conceptId && { source: { type: 'concept' as const, id: words.conceptId } }), round: packCaliper(words) }), 'Kept with your findings.', 'keep these words')) setKept(line);
  };

  return <div className="noesis-jaws">
    {startWith ? <p className="noesis-jaws__word">{words.word}</p> : <div className="noesis-jaws__pick">
      <label>The word or idea
        <input value={words.word} maxLength={80} placeholder="Freedom, courage, home…" onChange={(event) => change({ ...words, word: event.target.value, conceptId: undefined })} />
      </label>
      {concepts.length > 0 && <label>or one of your Concepts
        <select value={words.conceptId ?? ''} onChange={(event) => { const next = concepts.find((item) => item.id === event.target.value); if (next) change(caliperForConcept(next)); }}>
          <option value="" disabled>Choose…</option>
          {concepts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
    </div>}

    <CaliperJaws texts={words.texts} at={at} onSettle={(step) => slide(step)} count={count} over={over} reach={Math.max(at, furthest)}
      field={<textarea ref={field} value={text} maxLength={900} aria-label={`${words.word.trim() || 'The idea'} in ${stepName(at)}`} aria-describedby="caliper-help" aria-invalid={over || undefined}
        placeholder={at ? '' : 'Write what it means to you.'} onChange={(event) => { change(write(words, event.target.value)); setSaid(''); }} />} />

    <div className="noesis-jaws__bar">
      <Button type="button" variant="outline" disabled={at === 0} onClick={() => slide(at - 1, true)}><ArrowLeft className="size-4" aria-hidden="true" />{at ? `Open to ${CALIPER_STEPS[at - 1]}` : 'Fully open'}</Button>
      <p id="caliper-help" data-over={over || undefined}>{blocked ?? (finished ? 'That’s the one word left.' : `It fits in ${stepName(at)}.`)}</p>
      {at < LAST_STEP && <Button type="button" disabled={Boolean(blocked)} onClick={() => slide(at + 1, true)}>Close to {stepName(at + 1)}<ArrowRight className="size-4" aria-hidden="true" /></Button>}
    </div>

    {finished && <ol className="noesis-jaws__cuts" aria-label="Every version, from most words to one">
      {writtenSteps(words).reverse().map((step) => <li key={step} data-step={step}>{words.texts[step].trim()}</li>)}
    </ol>}

    <div className="noesis-jaws__save">
      {concept && <Button type="button" variant="outline" disabled={saving || !count || over || text.trim() === concept.description?.trim()}
        onClick={() => void run(() => onSaveConcept(keepLengths({ ...concept, description: text.trim() }, words)), `Saved as the definition of ${concept.name}.`, 'save this definition')}><Check className="size-4" aria-hidden="true" />Make this one the definition</Button>}
      {concept && <Button type="button" variant="outline" disabled={saving || !line} onClick={() => void run(() => onSaveConcept(keepLengths(concept, words)), `Every version is on ${concept.name}’s page.`, 'save these versions')}>Save every version to the Concept</Button>}
      <Button type="button" variant="outline" disabled={saving || !words.word.trim() || !line || kept === line} onClick={() => void keep()}>{kept === line && line ? 'Kept' : 'Keep it with my findings'}</Button>
      <Button type="button" variant="ghost" disabled={saving} onClick={() => { change(fresh()); setKept(''); setSaid('Started over.'); }}><RotateCcw className="size-4" aria-hidden="true" />Start over</Button>
      {concept?.description?.trim() && <p>On the page now: {concept.description.trim()}</p>}
    </div>
    <p role="status" className="text-sm text-muted-foreground">{said}</p>
    {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}

    {earlier.length > 0 && <section className="noesis-jaws__earlier" aria-labelledby="caliper-earlier">
      <h3 id="caliper-earlier">Kept before</h3>
      <ul>{earlier.map(({ id, round }) => <li key={id}><button type="button" onClick={() => { change(round); setSaid(`Opened ${round.word}.`); }}><b>{round.word}</b><span>{round.texts[writtenSteps(round)[0] ?? 0]}</span></button></li>)}</ul>
    </section>}
  </div>;
}
