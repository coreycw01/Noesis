"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Concept } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { BOUNDARY_LABELS } from '@/components/Concepts/ConceptBoundaryMap';
import { BENCH_ANSWERS, benchPatch, benchProgress, benchQueue, definitionGaps, type BenchVerdict } from '@/lib/concept-test-bench';

/**
 * The bench, not the map. One case stands under the definition at a time and
 * the only question is whether the definition as written decides it. The
 * layout says so: the definition on top as the thing being tested, the case
 * alone beneath it, the three verdicts as a bar across the bottom. Nothing is
 * arranged in zones here, because sorting is the map's job.
 */
export function ConceptTestBench({ concept, onSave, disabled }: {
  concept: Concept;
  onSave: (next: Concept) => Promise<boolean>;
  disabled?: boolean;
}) {
  const queue = useMemo(() => benchQueue(concept), [concept]);
  const progress = benchProgress(concept);
  const gaps = definitionGaps(concept);
  const [at, setAt] = useState(0);
  const [sent, setSent] = useState<BenchVerdict | null>(null);
  const [asking, setAsking] = useState(false);
  const [clause, setClause] = useState('');
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const saving = useRef(false);
  const locked = disabled || pending;

  const current = queue[Math.min(at, Math.max(queue.length - 1, 0))];
  useEffect(() => { setAsking(false); setClause(''); }, [current?.text]);

  const write = async (patch: Partial<Concept> | null) => {
    if (!patch || disabled || saving.current) return false;
    saving.current = true;
    setPending(true);
    setMessage('');
    try {
      if (await onSave({ ...concept, ...patch, dateUpdated: new Date().toISOString() })) return true;
    } catch { /* Keep the answer on screen so it can be sent again. */ }
    finally { saving.current = false; setPending(false); }
    setMessage('That could not be saved. Try again.');
    return false;
  };

  const answer = async (verdict: BenchVerdict) => {
    if (!current) return;
    /* The case goes to the side you sent it before the next one comes up, so
       a verdict looks like a decision rather than a card being swapped. The
       undecided case sags where it stands instead: it is the one answer that
       leaves something unfinished behind. */
    setSent(verdict);
    window.setTimeout(() => setSent(null), 520);
    if (verdict === 'undecided') {
      setAsking(true);
      setClause(current.gap || '');
      return;
    }
    if (await write(benchPatch(concept, current.text, verdict))) {
      setMessage(`Recorded: the definition puts it ${verdict === 'inside' ? 'inside' : 'outside'}.`);
      setAt(value => Math.min(value + 1, Math.max(queue.length - 1, 0)));
    }
  };

  const saveClause = async () => {
    if (!current) return;
    if (await write(benchPatch(concept, current.text, 'undecided', clause))) {
      setAsking(false);
      setMessage(clause.trim() ? 'Recorded as a clause your definition is missing.' : 'Left on the line, with no clause recorded.');
      setAt(value => Math.min(value + 1, Math.max(queue.length - 1, 0)));
    }
  };

  const addCase = async () => {
    const text = draft.trim();
    if (!text) return;
    if (queue.some(item => item.text.toLowerCase() === text.toLowerCase())) {
      setMessage('That case is already on the bench.');
      return;
    }
    if (await write(benchPatch(concept, text, 'undecided'))) {
      setDraft('');
      setAt(benchQueue({ ...concept, edgeCases: [...(concept.edgeCases || []), text] }).findIndex(item => item.text === text));
      setMessage('Added. Answer it when you are ready.');
    }
  };

  const definition = (concept.description || '').trim();

  return (
    <section className="noesis-test-bench" aria-label={`Test bench for ${concept.name}`}>
      <header className="noesis-test-bench__head">
        <Eyebrow size="sm">The definition on trial</Eyebrow>
        <p className="noesis-test-bench__definition">{definition || 'No definition written yet. The bench has nothing to test until you write one.'}</p>
        <p className="noesis-test-bench__progress" role="status">
          {progress.total ? `${progress.tested} of ${progress.total} cases answered` : 'No cases yet'}
          {progress.gaps ? ` · ${progress.gaps} clause${progress.gaps === 1 ? '' : 's'} missing` : ''}
        </p>
      </header>

      {current ? (
        <div className="noesis-test-bench__stage">
          <div className="noesis-test-bench__case" data-verdict={sent ?? undefined}>
            <Eyebrow size="sm">Case #{current.number} · now filed under {BOUNDARY_LABELS[current.zone]}</Eyebrow>
            <p className="noesis-test-bench__text">{current.text}</p>
            <p className="noesis-test-bench__ask">Does your definition, as written, decide this?</p>
          </div>

          {asking ? (
            <div className="noesis-test-bench__clause" role="group" aria-label="The clause the definition is missing">
              <label className="text-sm" htmlFor={`clause-${concept.id}`}>What would your definition have to say to decide it?</label>
              <div className="flex flex-wrap gap-2">
                <input id={`clause-${concept.id}`} autoFocus value={clause} disabled={locked}
                  onChange={event => setClause(event.target.value)}
                  onKeyDown={event => { if (event.key === 'Enter') void saveClause(); if (event.key === 'Escape') setAsking(false); }}
                  placeholder="The clause it is missing, in a sentence"
                  className="min-w-0 flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm" />
                <Button variant="secondary" disabled={locked} onClick={saveClause}>Record the gap</Button>
                <Button variant="outline" disabled={locked} onClick={() => setAsking(false)}>Back</Button>
              </div>
            </div>
          ) : (
            <div className="noesis-test-bench__verdicts" role="group" aria-label="Your answer">
              {BENCH_ANSWERS.map(({ verdict, label, hint }) => (
                <button key={verdict} type="button" disabled={locked} onClick={() => void answer(verdict)}
                  className="noesis-test-bench__verdict" data-verdict={verdict}>
                  <span className="noesis-test-bench__verdict-label">{label}</span>
                  <span className="noesis-test-bench__verdict-hint">{hint}</span>
                </button>
              ))}
            </div>
          )}

          <nav className="noesis-test-bench__walk" aria-label="Move through the cases">
            <Button variant="ghost" size="sm" disabled={locked || at <= 0} onClick={() => setAt(value => value - 1)}>Previous</Button>
            <span className="text-xs text-muted-foreground">Case {Math.min(at, queue.length - 1) + 1} of {queue.length}</span>
            <Button variant="ghost" size="sm" disabled={locked || at >= queue.length - 1} onClick={() => setAt(value => value + 1)}>Skip for now</Button>
          </nav>
        </div>
      ) : (
        <p className="noesis-test-bench__empty">No cases on the bench yet. Write a situation below and the bench will put it to your definition.</p>
      )}

      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}

      <form className="noesis-test-bench__add" onSubmit={event => { event.preventDefault(); void addCase(); }}>
        <input value={draft} disabled={locked} onChange={event => setDraft(event.target.value)}
          placeholder="Describe a situation to put to the definition" aria-label="A case to test"
          className="min-w-0 flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm" />
        <Button type="submit" variant="secondary" disabled={locked || !draft.trim()}>Put it to the bench</Button>
      </form>

      {gaps.length > 0 && (
        <section className="noesis-test-bench__gaps" aria-label="What your definition is missing">
          <Eyebrow size="sm">What your definition is missing</Eyebrow>
          <ul>
            {gaps.map(gap => (
              <li key={gap.text}>
                <button type="button" disabled={locked} onClick={() => setAt(queue.findIndex(item => item.text === gap.text))}>
                  <span className="noesis-test-bench__gap-clause">{gap.gap}</span>
                  <span className="noesis-test-bench__gap-case">#{gap.number} · {gap.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
