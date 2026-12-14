"use client";

import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CircleHelp, Flag, Lightbulb, Puzzle } from 'lucide-react';
import { deriveAtlasRegions } from '@/components/Atlas/atlas-diagnostics';
import { ExerciseCard } from '@/components/Exercises/ExerciseCard';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { useLocalDay } from '@/hooks/use-local-day';
import { useThoughtGameCompletion } from '@/hooks/use-thought-game-completion';
import type { Concept, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '@/lib/types';
import type { NoesisView } from '@/lib/noesis-routes';
import {
  buildThoughtGames,
  buildDefinitionRound,
  buildInquiryExercise,
  THOUGHT_GAME_KIND_LABELS,
  THOUGHT_GAME_KIND_HINTS,
  thoughtGameFamily,
  THOUGHT_GAME_TYPES,
  type ThoughtGame,
  type ThoughtGameKind,
  type ThoughtGameType,
} from '@/lib/thought-games';

const GAME_ICONS = { inquiry: CircleHelp, definition: Lightbulb, position: Flag, source: BookOpen, reasoning: Puzzle };
const selectClass = 'min-h-11 w-full min-w-0 rounded-[var(--button-radius)] border border-border bg-background px-3 text-foreground';

export function ExercisesTable({ concepts, inquiries, positions, media, practices, links, onNavigate }: {
  concepts: Concept[];
  inquiries: Question[];
  positions: VaultEntry[];
  media: Media[];
  practices: Practice[];
  links: PhilosophicalLink[];
  onNavigate: (target: { view: NoesisView; targetId?: string | null }) => void;
}) {
  const dayKey = useLocalDay();
  const { done, markDone } = useThoughtGameCompletion(dayKey);
  const games = useMemo(() => buildThoughtGames({ concepts, inquiries, positions, media, links, dayKey }), [concepts, dayKey, inquiries, links, media, positions]);
  const [gameType, setGameType] = useState<ThoughtGameType | null>(null);
  const [kind, setKind] = useState<ThoughtGameKind | null>(null);
  const [inquiryId, setInquiryId] = useState('');
  const [regionId, setRegionId] = useState('');
  const [round, setRound] = useState<ThoughtGame[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const category = gameType && THOUGHT_GAME_TYPES[gameType];
  const open = round[roundIndex];
  const inquiryChoices = useMemo(() => inquiries.filter(item => !['resolved', 'archived', 'abandoned'].includes(item.status)), [inquiries]);

  const definitionRegions = useMemo(() => gameType === 'definition'
    ? deriveAtlasRegions({ concepts, media, vault: positions, questions: inquiries, links, drafts: [], practices, timeline: [], thinkingEvents: [] })
      .filter(region => region.status === 'active' && region.conceptIds.some(id => concepts.some(item => item.id === id && item.description.trim())))
    : [], [gameType, concepts, media, positions, inquiries, practices, links]);

  const availableKinds = category ? category.kinds.filter(candidate => candidate === 'question_assumption' ? inquiryChoices.length > 0 : games.some(game => game.kind === candidate)) : [];
  const selectedKind = kind && availableKinds.includes(kind) ? kind : availableKinds[0];
  const region = definitionRegions.find(item => item.id === regionId);
  const chosenInquiry = inquiryChoices.find(item => item.id === inquiryId);
  const start = () => {
    const cards = gameType === 'inquiry' && chosenInquiry ? [buildInquiryExercise(chosenInquiry)]
      : selectedKind === 'define_it' ? buildDefinitionRound(concepts, dayKey, region ? new Set(region.conceptIds) : undefined)
      : games.filter(game => game.kind === selectedKind && (gameType !== 'inquiry' || inquiryChoices.some(item => item.id === game.target.targetId)));
    setRound(cards); setRoundIndex(0);
  };
  const leaveRound = () => { setRound([]); setRoundIndex(0); };
  const next = () => { if (roundIndex + 1 < round.length) setRoundIndex(roundIndex + 1); else leaveRound(); };

  return (
    <div className="noesis-page noesis-exercises-page" data-noesis-identity="card-table">
      <PageHeader keepMobileTitle={Boolean(category)} title={selectedKind ? THOUGHT_GAME_KIND_LABELS[selectedKind] : 'Exercises'} description={selectedKind ? THOUGHT_GAME_KIND_HINTS[selectedKind] : 'Choose a short exercise from your records or try a general reasoning puzzle.'} />
      {category && <Button type="button" variant="ghost" className="mb-4 min-h-11" onClick={() => { if (open) leaveRound(); else setGameType(null); }}>
        <ArrowLeft className="size-4" aria-hidden="true" />{open ? 'Back to setup' : 'All exercises'}
      </Button>}
      {open ? <div className="noesis-gtable">
        {round.length > 1 && <p className="mb-2 text-sm text-muted-foreground">Card {roundIndex + 1} of {round.length}</p>}
        <ExerciseCard key={open.id} game={open} completed={done.includes(open.id)} onComplete={() => markDone(open.id)}
          onFollow={() => onNavigate({ view: open.target.view, targetId: open.target.targetId || null })}
          onNext={next} nextLabel={roundIndex + 1 < round.length ? 'Next card' : 'Back to setup'} />
      </div> : category ? <div className="max-w-xl space-y-4 border-y border-border py-4">
        {gameType === 'inquiry' && inquiryChoices.length > 0 && <label className="grid gap-1.5 text-sm font-medium">Inquiry
          <select className={selectClass} value={chosenInquiry?.id || ''} onChange={event => setInquiryId(event.target.value)}>
            <option value="">Suggested inquiries</option>
            {inquiryChoices.map(item => <option key={item.id} value={item.id}>{item.text}</option>)}
          </select>
        </label>}
        {selectedKind === 'define_it' && definitionRegions.length > 0 && <label className="grid gap-1.5 text-sm font-medium">Atlas region
          <select className={selectClass} value={region?.id || ''} onChange={event => setRegionId(event.target.value)}>
            <option value="">All regions and unmapped concepts</option>
            {definitionRegions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>}
        {selectedKind ? <Button className="min-h-11" onClick={start}>Start round <ArrowRight className="size-4" aria-hidden="true" /></Button> :
          <p className="text-sm text-muted-foreground">{gameType === 'inquiry' ? 'Add an open inquiry to play.' : gameType === 'definition' ? 'Save a concept definition to play.' : gameType === 'position' ? 'Add a position to play.' : 'Add a source and its main idea to unlock source recall.'}</p>}
      </div> : <div className="space-y-6">
        {(['records', 'general'] as const).map((family) => {
          const available = (Object.keys(THOUGHT_GAME_TYPES) as ThoughtGameType[]).flatMap((type) =>
            THOUGHT_GAME_TYPES[type].kinds
              .filter((candidate) => thoughtGameFamily(candidate) === family)
              .filter((candidate) => candidate === 'question_assumption' ? inquiryChoices.length > 0 : games.some(game => game.kind === candidate))
              .map((candidate) => ({ type, candidate }))
          );
          if (!available.length) return null;
          return <section key={family} aria-labelledby={`exercise-${family}`}>
            <h2 id={`exercise-${family}`} className="mb-2 font-headline text-xl font-semibold">
              {family === 'records' ? 'From your records' : 'General knowledge'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {available.map(({ type, candidate }) => {
                const Icon = GAME_ICONS[type];
                return <button key={candidate} type="button" onClick={() => {
                  setGameType(type); setKind(candidate); setInquiryId(''); setRegionId('');
                }} className="min-h-28 min-w-0 rounded-[var(--card-radius)] border border-border bg-card p-4 text-left hover:border-accent focus-visible:outline focus-visible:outline-ring">
                  <span className="flex items-center gap-2 text-base font-semibold">
                    <Icon className="size-5 shrink-0 text-accent" aria-hidden="true" />{THOUGHT_GAME_KIND_LABELS[candidate]}
                    <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </span>
                  <span className="mt-2 block text-sm text-muted-foreground">{THOUGHT_GAME_KIND_HINTS[candidate]}</span>
                  <span className="mt-2 block text-xs text-muted-foreground">About 1–2 min per card</span>
                </button>;
              })}
            </div>
          </section>;
        })}
      </div>}
    </div>
  );
}
