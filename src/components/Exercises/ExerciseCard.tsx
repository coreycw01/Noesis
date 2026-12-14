'use client';

import { useState } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { NOESIS_PAGE_BY_VIEW } from '@/lib/noesis-page-definitions';
import { thoughtGameFamily, type ThoughtGame } from '@/lib/thought-games';
import { cn } from '@/lib/utils';

export function ExerciseCard({ game, completed, onComplete, onFollow, onNext, nextLabel }: {
  game: ThoughtGame;
  completed: boolean;
  onComplete: () => void;
  onFollow: () => void;
  onNext?: () => void;
  nextLabel?: string;
}) {
  const [choice, setChoice] = useState('');
  const [text, setText] = useState('');
  const [bet, setBet] = useState(70);
  const [revealed, setRevealed] = useState(false);
  const family = thoughtGameFamily(game.kind);
  const isBet = game.kind === 'confidence_calibration' && !game.options?.length;
  const canTurn = isBet || Boolean(choice || text.trim());
  const turn = () => { setRevealed(true); onComplete(); };
  const maskSource = ['define_it', 'whose_words'].includes(game.kind) && !revealed;
  const followLabel = game.target.targetId ? 'Open the record' : NOESIS_PAGE_BY_VIEW[game.target.view]?.title || 'Open';

  return (
    <article className="noesis-gcard noesis-gcard--big min-w-0 break-words" data-family={family}>
      <span className="noesis-gcard__suit" aria-hidden="true">{family === 'records' ? '◆' : '♣'}</span>
      <div className="font-code text-[10px] uppercase tracking-[0.14em] text-[hsl(var(--deck))] pr-4">{game.label}{!maskSource && ` · ${game.sourceLabel}`}</div>
      <h2 className="mt-2 font-headline text-2xl font-semibold italic leading-tight">{game.title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{game.instruction}</p>
      <blockquote className="noesis-gcard__prompt">{game.prompt}</blockquote>

      {game.options?.length ? (
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Answer choices">
          {game.options.map((option) => {
            const right = revealed && option === game.answer;
            const wrong = Boolean(game.answer && revealed && option === choice && option !== game.answer);
            return (
              <button key={option} type="button" disabled={revealed} aria-pressed={choice === option} onClick={() => setChoice(option)} className={cn('noesis-gopt', right && 'noesis-gopt--right', wrong && 'noesis-gopt--wrong')}>
                {option}
              </button>
            );
          })}
        </div>
      ) : isBet ? (
        <label className="flex items-center gap-3 text-sm">Your bet
          <input type="range" min={0} max={100} value={bet} disabled={revealed} onChange={(event) => setBet(Number(event.target.value))} className="flex-1 accent-[hsl(var(--deck))]" />
          <span className="w-10 font-code">{bet}%</span>
        </label>
      ) : (
        <Textarea value={text} disabled={revealed} onChange={(event) => setText(event.target.value)} placeholder="Write before you turn the card." aria-label="Your answer" className="min-h-24" />
      )}

      {!revealed ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" onClick={turn} disabled={!canTurn} className="rounded-full">Turn the card</Button>
          {onNext && <Button type="button" variant="ghost" onClick={onNext}>Skip</Button>}
        </div>
      ) : (
        <div className="noesis-gcard__reveal">
          <div className="grid gap-2" role="status">
            {game.answer && <p className="font-medium">{choice === game.answer ? 'Right.' : 'Not quite.'} <span className="text-muted-foreground">Answer: {game.answer}</span></p>}
            <p>{game.reveal}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={onFollow} className="h-auto min-h-10 whitespace-normal rounded-full text-left">{followLabel}<ArrowRight className="ml-1 size-4" aria-hidden="true" /></Button>
            {onNext && <Button type="button" onClick={onNext} className="rounded-full">{nextLabel}</Button>}
            <Button type="button" variant="ghost" size="icon" aria-label="Play this card again" title="Play again" onClick={() => { setRevealed(false); setChoice(''); setText(''); setBet(70); }}><RotateCcw className="size-4" /></Button>
          </div>
          {completed && <p className="font-code text-[9px] uppercase tracking-[0.14em] text-muted-foreground">Private practice: nothing was saved to your records.</p>}
        </div>
      )}
    </article>
  );
}
