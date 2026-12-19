"use client";

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link2, ListFilter, ListOrdered, ShieldAlert, TextCursorInput } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/ui/eyebrow';
import { Panel } from '@/components/ui/panel';
import { SectionEmpty } from '@/components/shared/SectionEmpty';
import { cn } from '@/lib/utils';
import type { Concept, Draft, Media, Practice, Question, VaultEntry } from '@/lib/types';
import {
  buildBlanks, buildChain, buildCollectionGuess, buildMatch, buildOdd, seededShuffle,
  GUESS_COLLECTIONS, type GuessCollection,
} from '@/lib/exercise-games';

/** One verdict line, in the voice every game uses. */
function Verdict({ state, right, wrong }: { state: 'none' | 'right' | 'wrong'; right: string; wrong: string }) {
  if (state === 'none') return <p className="noesis-game__verdict" aria-live="polite" />;
  return (
    <p className={cn('noesis-game__verdict', state === 'right' ? 'is-right' : 'is-wrong')} aria-live="polite" data-tone={state === 'right' ? 'ok' : 'problem'}>
      {state === 'right' ? right : wrong}
    </p>
  );
}

/** Match the term: tap a term, then its definition. A line joins the pair. */
function MatchGame({ concepts, seed }: { concepts: Concept[]; seed: string }) {
  const pairs = useMemo(() => buildMatch(concepts, seed), [concepts, seed]);
  const definitions = useMemo(() => seededShuffle(pairs, `defs:${seed}`), [pairs, seed]);
  const [picked, setPicked] = useState<string | null>(null);
  const [joined, setJoined] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Array<{ id: string; color: number; path: string }>>([]);
  const labelOf = (id: string) => String.fromCharCode(65 + pairs.findIndex(pair => pair.id === id));
  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const buttons = Array.from(board.querySelectorAll<HTMLButtonElement>('[data-match-side]'));
    const measure = () => {
      const rect = board.getBoundingClientRect();
      setLines(Object.entries(joined).flatMap(([term, definition]) => {
        const start = buttons.find(b => b.dataset.matchSide === 'term' && b.dataset.matchId === term)?.getBoundingClientRect();
        const end = buttons.find(b => b.dataset.matchSide === 'definition' && b.dataset.matchId === definition)?.getBoundingClientRect();
        if (!start || !end) return [];
        const x1 = start.right - rect.left, x2 = end.left - rect.left;
        const y1 = start.top + start.height / 2 - rect.top, y2 = end.top + end.height / 2 - rect.top;
        const mid = (x1 + x2) / 2;
        return [{ id: term, color: pairs.findIndex(pair => pair.id === term), path: `M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}` }];
      }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    buttons.forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, [joined, pairs]);
  if (pairs.length < 3) return <SectionEmpty title="Not enough defined concepts yet." hint="Define three concepts and this game opens." />;
  const pairMark = (id: string) => <span className="noesis-match__mark" data-pair={labelOf(id)}><span className="sr-only">Pair </span>{labelOf(id)}</span>;
  const right = Object.entries(joined).filter(([term, definition]) => term === definition).length;
  const join = (definitionId: string) => {
    if (!picked) return;
    setJoined((current) => ({ ...Object.fromEntries(Object.entries(current).filter(([, value]) => value !== definitionId)), [picked]: definitionId }));
    setPicked(null); setChecked(false);
  };
  return (
    <div className="noesis-game">
      <div className="noesis-game__cols noesis-match" ref={boardRef}>
        <svg className="noesis-match__lines" aria-hidden="true">
          {lines.map(line => <path key={line.id} data-pair={String.fromCharCode(65 + line.color)} d={line.path} />)}
        </svg>
        <div className="min-w-0"><h2 className="mb-2 text-sm font-semibold">Terms</h2>
        <ul className="grid gap-2" aria-label="Terms">
          {pairs.map((pair) => (
            <li key={pair.id}>
              <button type="button" data-match-side="term" data-match-id={pair.id} aria-pressed={picked === pair.id}
                className={cn('noesis-game__card noesis-game__card--term', joined[pair.id] && 'is-joined', checked && joined[pair.id] && (joined[pair.id] === pair.id ? 'is-right' : 'is-wrong'))}
                onClick={() => { if (joined[pair.id]) { setJoined((c) => { const next = { ...c }; delete next[pair.id]; return next; }); setChecked(false); setPicked(pair.id); return; } setPicked(picked === pair.id ? null : pair.id); }}>
                {joined[pair.id] && pairMark(pair.id)}<span>{pair.term}</span>
              </button>
            </li>
          ))}
        </ul></div>
        <div className="min-w-0"><h2 className="mb-2 text-sm font-semibold">Definitions</h2>
        <ul className="grid gap-2" aria-label="Definitions">
          {definitions.map((pair) => {
            const joinedTo = Object.entries(joined).find(([, value]) => value === pair.id)?.[0];
            return (
              <li key={pair.id}>
                <button type="button" data-match-side="definition" data-match-id={pair.id} disabled={!picked && !joinedTo}
                  className={cn('noesis-game__card', joinedTo && 'is-joined', checked && joinedTo && (joinedTo === pair.id ? 'is-right' : 'is-wrong'))}
                  onClick={() => {
                    if (picked) join(pair.id);
                    else if (joinedTo) { setJoined(current => Object.fromEntries(Object.entries(current).filter(([id]) => id !== joinedTo))); setPicked(joinedTo); setChecked(false); }
                  }}>
                  {joinedTo && pairMark(joinedTo)}<span>{pair.definition}</span>
                </button>
              </li>
            );
          })}
        </ul></div>
      </div>
      <div className="noesis-game__bar">
        <Button variant="primary" size="sm" disabled={Object.keys(joined).length < pairs.length} onClick={() => setChecked(true)}>Check my matches</Button>
        <Button variant="ghost" size="sm" onClick={() => { setJoined({}); setPicked(null); setChecked(false); }}>Start over</Button>
      </div>
      <Verdict state={!checked ? 'none' : right === pairs.length ? 'right' : 'wrong'} right={`All ${pairs.length} match.`} wrong={`${right} of ${pairs.length} right. The wrong ones are marked.`} />
    </div>
  );
}

/** Fill the blanks in one of your own definitions, from a short word bank. */
function BlanksGame({ concepts, seed }: { concepts: Concept[]; seed: string }) {
  const spec = useMemo(() => buildBlanks(concepts, seed), [concepts, seed]);
  const [filled, setFilled] = useState<Record<number, string>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  if (!spec) return <SectionEmpty title="Not enough written definitions yet." hint="Write a definition of eight words or more and this game opens." />;
  const words = spec.text.split(/\s+/);
  const blankAt = new Map(spec.blanks.map((blank) => [blank.index, blank.word]));
  const rightCount = spec.blanks.filter((blank) => (filled[blank.index] || '').toLowerCase() === blank.word.toLowerCase()).length;
  return (
    <div className="noesis-game">
      <Eyebrow size="sm">From your definition of {spec.source}</Eyebrow>
      <p className="noesis-game__passage">
        {words.map((word, index) => blankAt.has(index) ? (
          <button key={index} type="button"
            className={cn('noesis-game__blank', filled[index] && 'is-filled', checked && filled[index] && ((filled[index] || '').toLowerCase() === blankAt.get(index)!.toLowerCase() ? 'is-right' : 'is-wrong'))}
            onClick={() => { if (picked) { setFilled((current) => ({ ...current, [index]: picked })); setPicked(null); setChecked(false); } else if (filled[index]) { setFilled((current) => { const next = { ...current }; delete next[index]; return next; }); setChecked(false); } }}>
            {filled[index] || ' '.repeat(8)}
          </button>
        ) : <span key={index}>{word} </span>)}
      </p>
      <div className="noesis-game__bank" role="group" aria-label="Word bank">
        {spec.bank.map((word) => (
          <button key={word} type="button" aria-pressed={picked === word}
            className={cn('noesis-game__word', picked === word && 'is-picked', Object.values(filled).includes(word) && 'is-used')}
            onClick={() => setPicked(picked === word ? null : word)}>{word}</button>
        ))}
      </div>
      <div className="noesis-game__bar">
        <Button variant="primary" size="sm" disabled={Object.keys(filled).length < spec.blanks.length} onClick={() => setChecked(true)}>Check</Button>
        <Button variant="ghost" size="sm" onClick={() => { setFilled({}); setPicked(null); setChecked(false); }}>Start over</Button>
      </div>
      <Verdict state={!checked ? 'none' : rightCount === spec.blanks.length ? 'right' : 'wrong'} right="Both right: that is how you wrote it." wrong={`${rightCount} of ${spec.blanks.length} right.`} />
    </div>
  );
}

function GuessCollectionGame({ concepts, inquiries, positions, practices, media, drafts, seed }: {
  concepts: Concept[]; inquiries: Question[]; positions: VaultEntry[]; practices: Practice[]; media: Media[]; drafts: Draft[]; seed: string;
}) {
  const [dayRound, setDayRound] = useState(0);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<GuessCollection | null>(null);
  const [checked, setChecked] = useState(false);
  const [score, setScore] = useState(0);
  const cards = useMemo(() => buildCollectionGuess({ concepts, inquiries, positions, practices, media, drafts }, seed + ':' + dayRound),
    [concepts, inquiries, positions, practices, media, drafts, seed, dayRound]);
  const card = cards[index];
  const nextButton = useRef<HTMLButtonElement>(null);
  const prompt = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    if (checked && card) nextButton.current?.focus();
    else prompt.current?.focus();
  }, [index, checked, card]);

  function next() {
    moveFocus.current = true;
    setChoice(null);
    setChecked(false);
    setIndex(index + 1);
  }

  if (!card) return (
    <div className="grid gap-3">
      <h2 className="font-semibold" tabIndex={-1} ref={prompt}>Round complete</h2>
      <p>You matched {score} of {cards.length} to their collections.</p>
      <Button type="button" className="w-fit" onClick={() => { setDayRound(dayRound + 1); setIndex(0); setScore(0); }}>Play again</Button>
    </div>
  );

  return (
    <div className="grid gap-4">
      <h2 className="font-semibold" tabIndex={-1} ref={prompt}>Where does this belong? · {index + 1} of {cards.length}</h2>
      <blockquote className="whitespace-pre-wrap break-words border-l-2 border-border pl-3">{card.text}</blockquote>
      <div role="group" aria-label="Collections" className="flex flex-wrap gap-2">
        {(Object.keys(GUESS_COLLECTIONS) as GuessCollection[]).map(collection => (
          <Button key={collection} type="button" aria-pressed={choice === collection} disabled={checked}
            variant={choice === collection ? 'default' : 'outline'} onClick={() => setChoice(collection)}>{collection}</Button>
        ))}
      </div>
      {checked && (
        <p role="status">
          <strong>{choice === card.collection ? 'Right.' : 'It belongs in ' + card.collection + '.'}</strong>{' '}
          {choice === card.collection && <>{card.collection}. </>}{GUESS_COLLECTIONS[card.collection]}
          {card.example && <span className="block text-sm text-muted-foreground">Example card</span>}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {checked ? <Button ref={nextButton} type="button" onClick={next}>{index + 1 === cards.length ? 'See score' : 'Next card'}</Button> :
          <>
            <Button type="button" disabled={!choice} onClick={() => {
              moveFocus.current = true;
              setChecked(true);
              if (choice === card.collection) setScore(score + 1);
            }}>Check answer</Button>
            <Button type="button" variant="ghost" onClick={next}>Skip</Button>
          </>}
      </div>
    </div>
  );
}

/** Put a position's grounds in order, ending at the claim they support. */
function ChainGame({ positions, seed }: { positions: VaultEntry[]; seed: string }) {
  const spec = useMemo(() => buildChain(positions, seed), [positions, seed]);
  const shuffled = useMemo(() => spec ? seededShuffle(spec.steps, `order:${seed}`) : [], [spec, seed]);
  const [order, setOrder] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  React.useEffect(() => { setOrder(shuffled.map((step) => step.id)); setChecked(false); }, [shuffled]);
  if (!spec) return <SectionEmpty title="No position with two recorded grounds yet." hint="Add support to a position and this game opens." />;
  const byId = new Map(spec.steps.map((step) => [step.id, step]));
  const correct = spec.steps.map((step) => step.id);
  const isRight = order.join() === correct.join();
  const move = (index: number, delta: number) => {
    const next = [...order];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next); setChecked(false);
  };
  return (
    <div className="noesis-game">
      <Eyebrow size="sm">Grounds first, then what they support · from “{spec.title}”</Eyebrow>
      <ol className="grid gap-2">
        {order.map((id, index) => {
          const step = byId.get(id)!;
          const place = checked && (correct[index] === id ? 'is-right' : 'is-wrong');
          return (
            <li key={id} className={cn('noesis-game__step', place)}>
              <span className="min-w-0 flex-1">{step.text}</span>
              <span className="flex gap-1">
                <Button variant="ghost" size="icon-sm" aria-label={`Move “${step.text.slice(0, 30)}” up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Move “${step.text.slice(0, 30)}” down`} disabled={index === order.length - 1} onClick={() => move(index, 1)}>↓</Button>
              </span>
            </li>
          );
        })}
      </ol>
      <div className="noesis-game__bar">
        <Button variant="primary" size="sm" onClick={() => setChecked(true)}>Check the order</Button>
        <Button variant="ghost" size="sm" onClick={() => { setOrder(shuffled.map((step) => step.id)); setChecked(false); }}>Start over</Button>
      </div>
      <Verdict state={!checked ? 'none' : isRight ? 'right' : 'wrong'} right="That is the order you recorded: grounds, then the claim." wrong="Not yet. The claim comes last; everything above it should be what holds it up." />
    </div>
  );
}

/** Spot the statement that counts against the claim, among its supports. */
function OddGame({ positions, seed }: { positions: VaultEntry[]; seed: string }) {
  const spec = useMemo(() => buildOdd(positions, seed), [positions, seed]);
  const [choice, setChoice] = useState<string | null>(null);
  if (!spec) return <SectionEmpty title="No position with both support and a challenge yet." hint="Record a challenge on a position and this game opens." />;
  return (
    <div className="noesis-game">
      <p className="noesis-game__claim">“{spec.claim}”</p>
      <Eyebrow size="sm">One of these you filed as a challenge. Which one?</Eyebrow>
      <ol className="grid gap-2">
        {spec.cards.map((card) => (
          <li key={card.id}>
            <button type="button" aria-pressed={choice === card.id}
              className={cn('noesis-game__step w-full text-left', choice && (card.against ? 'is-right' : choice === card.id && 'is-wrong'))}
              onClick={() => setChoice(card.id)}>
              {card.text}
            </button>
          </li>
        ))}
      </ol>
      <div className="noesis-game__bar"><Button variant="ghost" size="sm" onClick={() => setChoice(null)}>Start over</Button></div>
      <Verdict state={!choice ? 'none' : choice === spec.againstId ? 'right' : 'wrong'}
        right="Yes: that is the one you recorded as a challenge to this claim."
        wrong="No: that one supports the claim. The challenge is marked in green." />
    </div>
  );
}

export const QUICK_EXERCISES = [
  { id: 'match', title: 'Match the term', hint: 'Pair each concept with its definition.', icon: Link2 },
  { id: 'blanks', title: 'Fill the blanks', hint: 'Recall the missing words in a definition.', icon: TextCursorInput },
  { id: 'sort', title: 'Guess the Collection', hint: 'Decide where a saved record or example belongs.', icon: ListFilter },
  { id: 'chain', title: 'Build the argument', hint: 'Order the grounds that lead to a claim.', icon: ListOrdered },
  { id: 'odd', title: 'Spot the objection', hint: 'Find the challenge hidden among a claim’s grounds.', icon: ShieldAlert },
] as const;

export type QuickExerciseId = (typeof QUICK_EXERCISES)[number]['id'];

export function ExerciseGame({ game, concepts, inquiries, positions, practices, media, drafts, seed }: {
  game: QuickExerciseId;
  concepts: Concept[];
  inquiries: Question[];
  positions: VaultEntry[];
  practices: Practice[];
  media: Media[];
  drafts: Draft[];
  seed: string;
}) {
  return (
    <Panel size="lg">
      {game === 'match' && <MatchGame concepts={concepts} seed={seed} />}
      {game === 'blanks' && <BlanksGame concepts={concepts} seed={seed} />}
      {game === 'sort' && <GuessCollectionGame concepts={concepts} inquiries={inquiries} positions={positions} practices={practices} media={media} drafts={drafts} seed={seed} />}
      {game === 'chain' && <ChainGame positions={positions} seed={seed} />}
      {game === 'odd' && <OddGame positions={positions} seed={seed} />}
    </Panel>
  );
}
