'use client';

import { useMemo } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { ExerciseCard } from '@/components/Exercises/ExerciseCard';
import { Button } from '@/components/ui/button';
import { useThoughtGameCompletion } from '@/hooks/use-thought-game-completion';
import { buildDailyThoughtGame } from '@/lib/thought-games';
import { NOESIS_ICONS } from '@/lib/noesis-icons';
import type { HomeHistoryTarget } from '@/lib/home-history';

export function DailyThoughtGame({ day, onNavigate }: { day: string; onNavigate: (target: HomeHistoryTarget) => void }) {
  const game = useMemo(() => buildDailyThoughtGame(day), [day]);
  const { done, markDone } = useThoughtGameCompletion(day);
  if (!game) return null;
  const completed = done.includes(game.id);

  return (
    <section className="noesis-today__panel noesis-today__daily min-w-0" aria-labelledby="today-game-heading">
      <div className="noesis-today__panel-header">
        <h2 id="today-game-heading" className="flex items-center gap-2 text-sm font-semibold">
          <NOESIS_ICONS.exercise className="size-[18px] shrink-0 text-[hsl(var(--stage-integrate))]" aria-hidden="true" />
          Daily game
          {completed && <span className="inline-flex items-center gap-1 text-xs font-normal text-muted-foreground">
            <Check className="size-3.5" aria-hidden="true" /> Done today
          </span>}
        </h2>
        <Button type="button" variant="ghost" size="sm" onClick={() => onNavigate({ view: 'exercises' })} className="min-h-11 text-xs">
          All exercises <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Button>
      </div>
      <ExerciseCard key={`${day}:${game.id}`} game={game} completed={completed} onComplete={() => markDone(game.id)} onFollow={() => onNavigate(game.target)} />
    </section>
  );
}
