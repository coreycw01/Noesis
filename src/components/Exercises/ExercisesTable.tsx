"use client";

import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CircleHelp, Flag, Lightbulb, Pencil, Puzzle, RotateCcw, Settings2, Shuffle, Sprout, type LucideIcon } from 'lucide-react';
import { deriveAtlasRegions } from '@/components/Atlas/atlas-diagnostics';
import { PageHeader } from '@/components/shared/PageHeader';
import { WorkspaceTabs } from '@/components/shared/WorkspaceTabs';
import { ExerciseGame, QUICK_EXERCISES, type QuickExerciseId } from '@/components/Exercises/ExerciseGames';
import { FieldGameRound } from '@/components/Exercises/FieldGameRound';
import { changeMindApproval, FIELD_GAMES, type FieldGame, type FieldGameApproval } from '@/lib/field-games';
import { CrucibleBoard } from '@/components/Exercises/CrucibleBoard';
import { CaliperSheet } from '@/components/Exercises/CaliperSheet';
import { ChairsSheet } from '@/components/Exercises/ChairsSheet';
import { LoopSheet } from '@/components/Exercises/LoopSheet';
import { FuseSheet } from '@/components/Exercises/FuseSheet';
import { SieveSheet } from '@/components/Exercises/SieveSheet';
import { BridgeSheet, type BridgePage } from '@/components/Exercises/BridgeSheet';
import { ScaleSheet } from '@/components/Exercises/ScaleSheet';
import { LadderSheet } from '@/components/Exercises/LadderSheet';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { pieceRecords } from '@/lib/record-pieces';
import { ANNOTATION_GAME_TITLE, AnnotationGame } from '@/components/Exercises/AnnotationGame';
import { ThinkingRoomFrame, type RoomLocalLine } from '@/components/Exercises/ThinkingRoomFrame';
import { RoomLinesToMove } from '@/components/Exercises/RoomLinesToMove';
import { KeepFinding } from '@/components/Exercises/KeepFinding';
import { KeptFindings } from '@/components/Exercises/KeptFindings';
import { useRoomFindings, type RoomFindingDraft } from '@/lib/use-room-findings';
import { thoughtGameFindingSource } from '@/lib/thought-games';
import type { AnnotationGameApproval } from '@/lib/annotation-game';
import { Button, IconButton } from '@/components/ui/button';
import { Panel } from '@/components/ui/panel';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { AiSettings, Concept, Draft, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '@/lib/types';
import { NOESIS_PAGE_BY_VIEW } from '@/lib/noesis-page-definitions';
import {
  buildThoughtGames,
  buildMixedRound,
  buildDefinitionRound,
  buildInquiryExercise,
  THOUGHT_GAME_KIND_LABELS,
  THOUGHT_GAME_TYPES,
  thoughtGameDayKey,
  thoughtGameFamily,
  type ThoughtGame,
  type ThoughtGameKind,
  type ThoughtGameType,
} from '@/lib/thought-games';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { readBrowserPreference, workspacePreferenceKey, writeBrowserPreference } from '@/lib/browser-preferences';

const GAME_ICONS = { inquiry: CircleHelp, definition: Lightbulb, position: Flag, source: BookOpen, reasoning: Puzzle, action: Sprout };

const FORGE_SUBJECTS = {
  works: { title: 'Works', hint: 'Find the ideas your work develops.', icon: Pencil, tone: 'work', quick: [], rounds: [] },
  mixed: { title: 'Mixed', hint: 'Play across collections.', icon: Shuffle, tone: 'exercise', quick: ['sort'], rounds: [] },
  beliefs: { title: 'Beliefs', hint: 'Test a claim or find its strongest objection.', icon: Flag, tone: 'position', quick: ['chain', 'odd'], rounds: ['position'] },
  actions: { title: 'Actions', hint: 'Make a choice and weigh what it costs.', icon: Sprout, tone: 'practice', quick: [], rounds: ['action'] },
  questions: { title: 'Questions', hint: 'Find hidden assumptions and ask a more open question.', icon: CircleHelp, tone: 'inquiry', quick: [], rounds: ['inquiry', 'reasoning'] },
  concepts: { title: 'Concepts', hint: 'Recall meanings and tell neighboring ideas apart.', icon: Lightbulb, tone: 'concept', quick: ['match', 'blanks'], rounds: ['definition'] },
  sources: { title: 'Sources', hint: 'Trace an idea back to where you found it.', icon: BookOpen, tone: 'source', quick: [], rounds: ['source'] },
} satisfies Record<string, { title: string; hint: string; icon: LucideIcon; tone: string; quick: QuickExerciseId[]; rounds: ThoughtGameType[] }>;

type ForgeSubject = keyof typeof FORGE_SUBJECTS;
const fieldGamesBySubject: Partial<Record<ForgeSubject, readonly FieldGame[]>> = {
  sources: ['savedReason', 'annotationTag'],
  beliefs: ['reconsider'],
  actions: ['alternative', 'practiceTag'],
  concepts: ['boundary'],
  works: ['workTag'],
};
const selectClass = 'min-h-11 w-full min-w-0 rounded-[var(--button-radius)] border border-border bg-background px-3 text-foreground';

function readRotation(key: string | null) {
  try {
    const stored = key ? readBrowserPreference(key) : null;
    const values: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : [];
  } catch { return []; }
}

function ExerciseShuffle({ id, label, options, selected, onChange, onDeal, disabled }: {
  id: string;
  label: string;
  options: readonly { id: string; title: string }[];
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  onDeal: () => void;
  disabled?: boolean;
}) {
  return <div className="flex items-center gap-1">
    <Button type="button" id={id} variant="outline" size="sm" onClick={onDeal} disabled={disabled}><Shuffle aria-hidden="true" /> Surprise me</Button>
    <Popover>
      <PopoverTrigger asChild><IconButton type="button" label={`Filter ${label.toLowerCase()}`}><Settings2 aria-hidden="true" /></IconButton></PopoverTrigger>
      <PopoverContent align="end" className="w-[min(19rem,calc(100vw-2rem))]">
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold">{label}</legend>
          {options.map(option => {
            const checked = selected.includes(option.id);
            return <label key={option.id} className="flex min-h-9 items-center gap-2 text-sm">
              <input type="checkbox" checked={checked} disabled={checked && selected.length === 1} onChange={() => {
                onChange(checked ? selected.filter(id => id !== option.id) : [...selected, option.id]);
              }} />
              {option.title}
            </label>;
          })}
        </fieldset>
      </PopoverContent>
    </Popover>
  </div>;
}

function ExerciseChoice({ id, title, hint, icon: Icon, onChoose }: { id: string; title: string; hint: string; icon: LucideIcon; onChoose: () => void }) {
  return (
    <button id={id} type="button" onClick={onChoose} className="group flex min-h-[72px] w-full min-w-0 items-center gap-3 rounded-[var(--radius-panel)] border border-border bg-card p-3 text-left hover:border-tone/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" data-tone="exercise">
      <span className="grid size-9 shrink-0 place-items-center rounded-[var(--radius-panel)] bg-tone/10 text-tone"><Icon className="size-4" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1">
        <span className="block break-words font-semibold leading-snug">{title}</span>
        <span className="mt-0.5 block break-words text-sm text-muted-foreground">{hint}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground group-hover:text-tone" aria-hidden="true" />
    </button>
  );
}

export function ExercisesTable({ uid, offline, concepts, inquiries, positions, media, practices, links, drafts, aiSettings, reviewMode, saveAnnotationGameApproval, saveFieldGameApproval, updateInquiry, updatePosition, updateConcept, updateWork, createLink, commitments }: {
  uid: string;
  offline: boolean;
  concepts: Concept[];
  inquiries: Question[];
  positions: VaultEntry[];
  media: Media[];
  practices: Practice[];
  links: PhilosophicalLink[];
  drafts: Draft[];
  aiSettings?: AiSettings;
  reviewMode: boolean;
  saveAnnotationGameApproval: (approval: AnnotationGameApproval) => Promise<void>;
  saveFieldGameApproval: (approval: FieldGameApproval) => Promise<void>;
  updateConcept: (concept: Concept) => void | Promise<void>;
  updatePosition: React.ComponentProps<typeof SieveSheet>['onUpdatePosition'];
  commitments?: React.ComponentProps<typeof ScaleSheet>['commitments'];
  updateInquiry: React.ComponentProps<typeof ChairsSheet>['onUpdateInquiry'];
  updateWork: BridgePage['onUpdateWork'];
  createLink: BridgePage['onCreateLink'];
}) {
  const dayKey = thoughtGameDayKey();
  const room = useRoomFindings(uid, offline);
  // Lines this browser kept in the room before kept lines were saved to the workspace.
  const [localLines, setLocalLines] = useState<RoomLocalLine[]>([]);
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const completionKey = workspacePreferenceKey(workspaceKey, `thought-games:${dayKey}`);
  const games = useMemo(() => buildThoughtGames({ concepts, inquiries, positions, media, practices, links, dayKey }), [concepts, dayKey, inquiries, links, media, positions, practices]);
  const [subjectId, setSubjectId] = useState<ForgeSubject | null>(null);
  const [quickId, setQuickId] = useState<QuickExerciseId | null>(null);
  const [annotationOpen, setAnnotationOpen] = useState(false);
  const [fieldGame, setFieldGame] = useState<FieldGame | null>(null);
  const [shelf, setShelf] = useState<'games' | 'rounds'>('games');
  // The room is the way in. Its desk drawers hold your records: the games made from what you saved.
  const [place, setPlace] = useState<'room' | 'records'>('room');
  const [ladderOpen, setLadderOpen] = useState(false);
  const [caliperOpen, setCaliperOpen] = useState(false);
  const [chairsOpen, setChairsOpen] = useState(false);
  const [sieveOpen, setSieveOpen] = useState(false);
  const [loopOpen, setLoopOpen] = useState(false);
  const [fuseOpen, setFuseOpen] = useState(false);
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [scaleOpen, setScaleOpen] = useState(false);
  const [crucibleOpen, setCrucibleOpen] = useState(false);
  const crucibleRecords = useMemo(() => pieceRecords({ positions, inquiries, media, concepts, practices, works: drafts }), [positions, inquiries, media, concepts, practices, drafts]);
  const backToRoom = <div><Button variant="outline" className="min-h-11" onClick={() => setPlace('room')}><ArrowLeft className="size-4" aria-hidden="true" /> Back to the room</Button></div>;
  const [gameType, setGameType] = useState<ThoughtGameType | null>(null);
  const [kind, setKind] = useState<ThoughtGameKind | null>(null);
  const [inquiryId, setInquiryId] = useState('');
  const [regionId, setRegionId] = useState('');
  const [round, setRound] = useState<ThoughtGame[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const rotationKey = workspacePreferenceKey(workspaceKey, 'exercises:rotation');
  const roundRotationKey = workspacePreferenceKey(workspaceKey, 'exercises:round-rotation');
  const [rotation, setRotation] = useState<string[]>([]);
  const [roundRotation, setRoundRotation] = useState<string[]>([]);
  const category = gameType && THOUGHT_GAME_TYPES[gameType];
  const quick = QUICK_EXERCISES.find(game => game.id === quickId);
  const subject = subjectId && FORGE_SUBJECTS[subjectId];
  const hasAnnotationGame = subjectId === 'sources';
  const fieldGames = subjectId ? fieldGamesBySubject[subjectId] || [] : [];
  const subjectQuickIds: readonly QuickExerciseId[] = subject ? subject.quick : [];
  const quickGames = QUICK_EXERCISES.filter(game => subjectQuickIds.includes(game.id));
  const roundTypes: readonly ThoughtGameType[] = subject ? subject.rounds : [];
  const matchingQuickGames = quickGames.filter(game => rotation.includes(game.id));
  const rotationPool = matchingQuickGames.length ? matchingQuickGames : quickGames;
  const matchingRoundTypes = roundTypes.filter(type => roundRotation.includes(type));
  const roundTypesInShuffle = matchingRoundTypes.length ? matchingRoundTypes : roundTypes;
  const open = round[roundIndex];
  const openedCardId = open?.id;
  const backButton = useRef<HTMLButtonElement>(null);
  const roundFocus = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<string | null>(null);
  const inquiryChoices = useMemo(() => inquiries.filter(item => !['resolved', 'archived', 'abandoned'].includes(item.status)), [inquiries]);

  const definitionRegions = useMemo(() => gameType === 'definition'
    ? deriveAtlasRegions({ concepts, media, vault: positions, questions: inquiries, links, drafts: [], practices, timeline: [], thinkingEvents: [] })
      .filter(region => region.status === 'active' && region.conceptIds.some(id => concepts.some(item => item.id === id && item.description.trim())))
    : [], [gameType, concepts, media, positions, inquiries, practices, links]);

  useEffect(() => {
    try {
      const stored = completionKey ? readBrowserPreference(completionKey) : null;
      const values: unknown = stored ? JSON.parse(stored) : [];
      setDone(Array.isArray(values) ? values.filter((value): value is string => typeof value === 'string') : []);
    } catch { setDone([]); }
  }, [completionKey]);

  useEffect(() => {
    setRotation(readRotation(rotationKey));
    setRoundRotation(readRotation(roundRotationKey));
  }, [rotationKey, roundRotationKey]);

  const changeRotation = (ids: string[]) => {
    const next = [...rotation.filter(id => !quickGames.some(game => game.id === id)), ...ids];
    setRotation(next);
    if (rotationKey) writeBrowserPreference(rotationKey, JSON.stringify(next));
  };
  const changeRoundRotation = (ids: string[]) => {
    const next = [...roundRotation.filter(id => !roundTypes.some(type => type === id)), ...ids];
    setRoundRotation(next);
    if (roundRotationKey) writeBrowserPreference(roundRotationKey, JSON.stringify(next));
  };

  useEffect(() => {
    if (openedCardId) roundFocus.current?.focus();
    else if (quick || category || annotationOpen || fieldGame) backButton.current?.focus();
    else {
      const opener = returnFocus.current && document.getElementById(returnFocus.current);
      if (opener) opener.focus();
      else if (subject) backButton.current?.focus();
      returnFocus.current = null;
    }
  }, [openedCardId, quick, category, annotationOpen, fieldGame, subject]);

  const chooseQuick = (id: QuickExerciseId, opener = `quick-exercise-${id}`) => {
    returnFocus.current = opener;
    setQuickId(id);
  };
  const dealQuick = () => {
    const pick = rotationPool[Math.floor(Math.random() * rotationPool.length)];
    if (pick) chooseQuick(pick.id, 'exercise-shuffle');
  };
  const chooseCategory = (type: ThoughtGameType) => {
    returnFocus.current = `exercise-round-${type}`;
    setGameType(type); setKind(null); setInquiryId(''); setRegionId('');
  };

  const markDone = (id: string) => {
    const next = Array.from(new Set([...done, id]));
    setDone(next);
    if (completionKey) writeBrowserPreference(completionKey, JSON.stringify(next));
  };

  const defaultCardsByKind = useMemo(() => {
    const byKind = new Map<ThoughtGameKind, ThoughtGame[]>();
    for (const game of games) {
      const cards = byKind.get(game.kind);
      if (cards) cards.push(game);
      else byKind.set(game.kind, [game]);
    }
    byKind.set('define_it', buildDefinitionRound(concepts, dayKey));
    return byKind;
  }, [concepts, dayKey, games]);
  const roundPool = roundTypesInShuffle.map(type => ({ type, kinds: THOUGHT_GAME_TYPES[type].kinds.filter(value => defaultCardsByKind.get(value)?.length) })).filter(item => item.kinds.length);
  const dealRound = () => {
    const pick = roundPool[Math.floor(Math.random() * roundPool.length)];
    if (!pick) return;
    const nextKind = pick.kinds[Math.floor(Math.random() * pick.kinds.length)];
    chooseCategory(pick.type);
    returnFocus.current = 'round-shuffle';
    setKind(nextKind);
    setRound(defaultCardsByKind.get(nextKind) ?? []);
    setRoundIndex(0);
  };

  const availableKinds = category ? category.kinds.filter(candidate => defaultCardsByKind.get(candidate)?.length) : [];
  const selectedKind = kind && availableKinds.includes(kind) ? kind : availableKinds[0];
  const region = definitionRegions.find(item => item.id === regionId);
  const chosenInquiry = inquiryChoices.find(item => item.id === inquiryId);
  // Freeze these cards when play starts, including the selected scope.
  const previewCards = useMemo(() => {
    if (!selectedKind) return [];
    if (gameType === 'inquiry' && chosenInquiry) return [buildInquiryExercise(chosenInquiry)];
    if (selectedKind === 'define_it' && region) return buildDefinitionRound(concepts, dayKey, new Set(region.conceptIds));
    return defaultCardsByKind.get(selectedKind) ?? [];
  }, [selectedKind, gameType, chosenInquiry, concepts, dayKey, region, defaultCardsByKind]);
  const start = () => { setRound(previewCards); setRoundIndex(0); };
  const backToSubject = () => { setGameType(null); setQuickId(null); setAnnotationOpen(false); setFieldGame(null); };
  const backToForge = () => {
    returnFocus.current = `forge-subject-${subjectId}`;
    setSubjectId(null);
  };
  const leaveRound = () => { setRound([]); setRoundIndex(0); };
  const next = () => { if (roundIndex + 1 < round.length) setRoundIndex(roundIndex + 1); else leaveRound(); };

  // In the room, the page title is the sign on the room's wall; the heading stays for screen readers.
  const inRoom = !fieldGame && !annotationOpen && !quick && !open && !category && !subject && place === 'room';
  return (
    <div className="noesis-page noesis-exercises-page" data-noesis-identity="exercises">
      {subject && <Button ref={backButton} type="button" variant="ghost" className="mb-2 min-h-11" onClick={open ? leaveRound : (quick || category || annotationOpen || fieldGame) ? backToSubject : backToForge}>
        <ArrowLeft className="size-4" aria-hidden="true" />{open ? category ? 'Round setup' : 'Back to Mixed' : (quick || category || annotationOpen || fieldGame) ? subject.title : 'All subjects'}
      </Button>}
      <div className={inRoom ? 'sr-only' : undefined}><PageHeader mobileDescription={Boolean(subject)} title={fieldGame ? FIELD_GAMES[fieldGame].title : annotationOpen ? ANNOTATION_GAME_TITLE : open && !category ? 'Mixed round' : quick?.title || category?.label || (subject && subject.title) || NOESIS_PAGE_BY_VIEW.exercises.title} description={fieldGame ? FIELD_GAMES[fieldGame].hint : annotationOpen ? 'Find one useful connection for an annotation you saved.' : open && !category ? 'One card from each available subject.' : quick?.hint || category?.hint || (subject && subject.hint) || 'Short games about what you believe, ask, and do.'} /></div>
      {fieldGame ? <div className="max-w-2xl"><FieldGameRound key={fieldGame} game={fieldGame} workspace={{ concepts, positions, media, drafts, practices }} onApprove={saveFieldGameApproval} /></div>
      : annotationOpen ? <div className="max-w-2xl"><AnnotationGame media={media} concepts={concepts} positions={positions} links={links} onApprove={saveAnnotationGameApproval} /></div>
      : quick ? <ExerciseGame key={quick.id} game={quick.id} concepts={concepts} inquiries={inquiries} positions={positions} practices={practices} media={media} drafts={drafts} seed={dayKey} />
      : open ? <div ref={roundFocus} tabIndex={-1} className="noesis-gtable">
        <p className="mb-2 text-sm text-muted-foreground">Card {roundIndex + 1} of {round.length}</p>
        <ExerciseCard key={open.id} game={open} completed={done.includes(open.id)} onComplete={() => markDone(open.id)}
          onKeep={room.keep} onNext={next} nextLabel={roundIndex + 1 < round.length ? 'Next card' : 'Finish round'} />
      </div> : category ? <div className="max-w-2xl">
        <Panel size="lg" title="Round setup" headingLevel="h2">
          <div className="noesis-setup__grid">
            {availableKinds.length > 1 && <label className="grid gap-1.5 text-sm font-medium">Round
              <select className={selectClass} value={selectedKind} onChange={event => setKind(event.target.value as ThoughtGameKind)}>
                {availableKinds.map(value => <option key={value} value={value}>{THOUGHT_GAME_KIND_LABELS[value]}</option>)}
              </select>
            </label>}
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
          </div>
          {selectedKind ? (
            <div className="noesis-setup__go">
              <p className="noesis-setup__count" aria-live="polite"><b>{previewCards.length}</b> {previewCards.length === 1 ? 'card' : 'cards'} ready</p>
              <Button className="min-h-11" onClick={start} disabled={!previewCards.length}>Start round <ArrowRight className="size-4" aria-hidden="true" /></Button>
            </div>
          ) : <p className="text-sm text-muted-foreground">{gameType === 'definition' ? 'Save a concept definition to play.' : gameType === 'position' ? 'No cards are ready for this round.' : 'Add a source and its main idea to unlock source recall.'}</p>}
        </Panel>
      </div> : !subject && place === 'room' ? <div className="grid gap-3">
        <ThinkingRoomFrame onOpenRecords={() => setPlace('records')} onOpenCrucible={() => setCrucibleOpen(true)} onOpenLadder={() => setLadderOpen(true)} onOpenCaliper={() => setCaliperOpen(true)} onOpenChairs={() => setChairsOpen(true)} onOpenSieve={() => setSieveOpen(true)} onOpenLoop={() => setLoopOpen(true)} onOpenFuse={() => setFuseOpen(true)} onOpenBridge={() => setBridgeOpen(true)} onOpenScale={() => setScaleOpen(true)} findings={room.loading ? undefined : room.findings} onKeep={room.keep} onLocalLines={setLocalLines} />
        {bridgeOpen && <BridgeSheet room={room} workspace={{ positions, inquiries, media, concepts, practices, works: drafts }} links={links} aiSettings={aiSettings} reviewMode={reviewMode} onUpdateInquiry={updateInquiry} onUpdateWork={updateWork} onCreateLink={createLink}
          onClose={() => setBridgeOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        {loopOpen && <LoopSheet room={room} workspace={{ positions, inquiries, media, concepts, practices, works: drafts }} aiSettings={aiSettings} reviewMode={reviewMode}
          onClose={() => setLoopOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        {fuseOpen && <FuseSheet room={room} workspace={{ positions, inquiries, media, concepts, practices, works: drafts }} aiSettings={aiSettings} reviewMode={reviewMode}
          onClose={() => setFuseOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        {sieveOpen && <SieveSheet room={room} workspace={{ positions, inquiries, media, concepts, practices, works: drafts }} aiSettings={aiSettings} reviewMode={reviewMode} onUpdatePosition={updatePosition}
          onClose={() => setSieveOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        {scaleOpen && <ScaleSheet room={room} workspace={{ positions, inquiries, media, concepts, practices, works: drafts }} commitments={commitments} aiSettings={aiSettings} reviewMode={reviewMode} onUpdateInquiry={updateInquiry}
          onClose={() => setScaleOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        {chairsOpen && <ChairsSheet room={room} workspace={{ positions, inquiries, media, concepts, practices, works: drafts }} aiSettings={aiSettings} reviewMode={reviewMode} onUpdateInquiry={updateInquiry}
          onClose={() => setChairsOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        {caliperOpen && <CaliperSheet room={room} workspace={{ positions, inquiries, media, practices, works: drafts }} concepts={concepts} aiSettings={aiSettings} reviewMode={reviewMode} onUpdateConcept={updateConcept}
          onClose={() => setCaliperOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        {ladderOpen && <LadderSheet room={room} workspace={{ positions, inquiries, media, concepts, practices, works: drafts }} aiSettings={aiSettings} reviewMode={reviewMode} onApprove={saveFieldGameApproval}
          onClose={() => setLadderOpen(false)} returnTo={() => document.querySelector<HTMLElement>('.noesis-room-frame__view')} />}
        <Dialog open={crucibleOpen} onOpenChange={setCrucibleOpen}>
          <DialogContent className="noesis-forge-sheet max-w-5xl" onCloseAutoFocus={(event) => { event.preventDefault(); document.querySelector<HTMLElement>('.noesis-room-frame__view')?.focus(); }}>
            <DialogHeader>
              <DialogTitle className="font-headline text-2xl">The crucible</DialogTitle>
              <DialogDescription>What would make you revise this?</DialogDescription>
            </DialogHeader>
            <CrucibleBoard records={crucibleRecords} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep}
              onSavePosition={(id, text, blank) => saveFieldGameApproval(changeMindApproval(positions, id, text, blank))}
              criterionFor={id => positions.find(item => item.id === id)?.falsification} aiSettings={aiSettings} reviewMode={reviewMode}
              storageKey={workspacePreferenceKey(workspaceKey, 'crucible-round:room')} />
          </DialogContent>
        </Dialog>
      </div> : !subject ? <div className="grid gap-3">
        {backToRoom}
        <RoomLinesToMove lines={localLines} findings={room.findings} onKeep={room.keep} />
        <KeptFindings findings={room.findings} loading={room.loading} error={room.error} onLetGo={room.letGo} />
        {(
        /* The subjects were a grid of cards, which made choosing one feel like
           reading a list of settings. They are marks on a dial now: Mixed in
           the middle, everything else around it, each one its own circle. The
           Forge name and its card are gone — the Forge is the set of exercises
           a record or collection opens, not this whole room. */
        <ul className="noesis-dial" aria-label="Choose what you want to work on">
          {(Object.keys(FORGE_SUBJECTS) as ForgeSubject[]).map(id => {
            const { title, hint, icon: Icon, tone } = FORGE_SUBJECTS[id];
            const around = (Object.keys(FORGE_SUBJECTS) as ForgeSubject[]).filter((key): key is ForgeSubject => key !== 'mixed');
            const slot = around.indexOf(id);
            const angle = (slot / around.length) * Math.PI * 2 - Math.PI / 2;
            const style = id === 'mixed'
              ? undefined
              : { left: `${50 + Math.cos(angle) * 37}%`, top: `${50 + Math.sin(angle) * 37}%` };
            return <li key={id} className={id === 'mixed' ? 'noesis-dial__hub' : 'noesis-dial__mark'} style={style}>
              <button type="button" id={`forge-subject-${id}`} data-tone={tone} title={hint}
                className="noesis-dial__button focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                onClick={() => { setSubjectId(id); setShelf(FORGE_SUBJECTS[id].quick.length || fieldGamesBySubject[id]?.length || id === 'sources' ? 'games' : 'rounds'); }}>
                <span className="noesis-dial__ring"><Icon aria-hidden="true" /></span>
                <span className="noesis-dial__name">{title}</span>
              </button>
            </li>;
          })}
        </ul>
        )}
      </div> : <div className="grid gap-3">
        {roundTypes.length > 0 && (quickGames.length > 0 || hasAnnotationGame || fieldGames.length > 0) && <WorkspaceTabs value={shelf} onChange={value => setShelf(value === 'rounds' ? 'rounds' : 'games')} label="Exercise formats" variant="segmented"
          items={[{ id: 'games', label: 'Quick games' }, { id: 'rounds', label: 'Guided rounds' }]} />}
        {shelf === 'games' ? <section className="min-w-0" aria-labelledby="quick-exercises-heading">
          <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
            <h2 id="quick-exercises-heading" className="font-headline text-xl font-semibold">Quick games</h2>
            {quickGames.length > 1 && <ExerciseShuffle id="exercise-shuffle" label="Games in shuffle" options={quickGames} selected={rotationPool.map(game => game.id)} onChange={changeRotation} onDeal={dealQuick} />}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 [&>li>button]:h-full">
            {fieldGames.map(game => <li key={game}><ExerciseChoice id={'field-game-' + game} title={FIELD_GAMES[game].title} hint={FIELD_GAMES[game].hint} icon={subject.icon} onChoose={() => {
              returnFocus.current = 'field-game-' + game;
              setFieldGame(game);
            }} /></li>)}
            {hasAnnotationGame && <li><ExerciseChoice id="annotation-game" title={ANNOTATION_GAME_TITLE} hint="Link a saved annotation to a concept or claim." icon={BookOpen} onChoose={() => {
              returnFocus.current = 'annotation-game';
              setAnnotationOpen(true);
            }} /></li>}
            {subjectId === 'mixed' && <li><ExerciseChoice id="mixed-round" title="Play a mixed round" hint="Deal a card from each available subject." icon={Shuffle} onChoose={() => {
              returnFocus.current = 'mixed-round';
              setRound(buildMixedRound(games, dayKey));
              setRoundIndex(0);
            }} /></li>}
            {quickGames.map(game => <li key={game.id}><ExerciseChoice id={`quick-exercise-${game.id}`} title={game.title} hint={game.hint} icon={game.icon} onChoose={() => chooseQuick(game.id)} /></li>)}
          </ul>
        </section> :
        <section className="min-w-0" aria-labelledby="round-exercises-heading">
          <div className="mb-3 flex min-h-11 flex-wrap items-center justify-between gap-2">
            <h2 id="round-exercises-heading" className="font-headline text-xl font-semibold">Guided rounds</h2>
            <ExerciseShuffle id="round-shuffle" label="Rounds in shuffle" options={roundTypes.map(type => ({ id: type, title: THOUGHT_GAME_TYPES[type].label }))} selected={roundTypesInShuffle} onChange={changeRoundRotation} onDeal={dealRound} disabled={!roundPool.length} />
          </div>
          {!roundPool.length && <p className="mb-3 text-sm text-muted-foreground">No cards are ready in the selected round types.</p>}
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 [&>li>button]:h-full">
            {roundTypes.map(type => {
              const definition = THOUGHT_GAME_TYPES[type];
              return <li key={type}><ExerciseChoice id={`exercise-round-${type}`} title={definition.label} hint={definition.hint} icon={GAME_ICONS[type]} onChoose={() => chooseCategory(type)} /></li>;
            })}
          </ul>
        </section>}
      </div>}
    </div>
  );
}

function ExerciseCard({ game, completed, onComplete, onKeep, onNext, nextLabel }: {
  game: ThoughtGame;
  completed: boolean;
  onComplete: () => void;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  onNext: () => void;
  nextLabel: string;
}) {
  const [choice, setChoice] = useState('');
  const [text, setText] = useState('');
  const [bet, setBet] = useState(70);
  const [revealed, setRevealed] = useState(false);
  const family = game.target.targetId ? thoughtGameFamily(game.kind) : 'general';
  const isBet = game.kind === 'confidence_calibration' && !game.options?.length;
  const isInquiryRewrite = game.kind === 'question_assumption';
  const canTurn = isBet || Boolean(choice || text.trim());
  const turn = () => { setRevealed(true); onComplete(); };
  const maskSource = ['define_it', 'whose_words'].includes(game.kind) && !revealed;

  return (
    <article className="noesis-gcard noesis-gcard--big" data-family={family}>
      <span className="noesis-gcard__suit" aria-hidden="true">{family === 'records' ? '◆' : '♣'}</span>
      <div className="noesis-eyebrow text-[hsl(var(--deck))]">{game.label}{!maskSource && !isInquiryRewrite && ` · ${game.sourceLabel}`}</div>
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
        <Textarea value={text} disabled={revealed} onChange={(event) => setText(event.target.value)} placeholder={isInquiryRewrite ? 'Rewrite the question or say what makes it open.' : 'Write before you turn the card.'} aria-label="Your answer" className="min-h-24" />
      )}

      {!revealed ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" onClick={turn} disabled={!canTurn}>{isInquiryRewrite ? 'See an example' : 'Turn the card'}</Button>
          <Button type="button" variant="ghost" onClick={onNext}>Skip</Button>
        </div>
      ) : (
        <div className="noesis-gcard__reveal" role="status">
          {game.answer && <p className="font-medium">{choice === game.answer ? 'Right.' : 'Not quite.'} <span className="text-muted-foreground">Answer: {game.answer}</span></p>}
          <p className="whitespace-pre-line">{game.reveal}</p>
          {!!game.savedNotes?.length && (
            <div>
              <p className="font-medium">Assumptions you previously recorded</p>
              <ul className="list-disc space-y-1 pl-5">{game.savedNotes.map(note => <li key={note}>{note}</li>)}</ul>
            </div>
          )}
          {/* An answer used to stop here. Keeping it comes before moving on,
              because the next card is where it used to be lost. */}
          {text.trim() && <KeepFinding text={text} prompt={game.prompt} game={game.label}
            source={thoughtGameFindingSource(game)} onKeep={onKeep} />}
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={onNext}>{nextLabel}</Button>
            <Button type="button" variant="ghost" size="icon" aria-label="Play this card again" title="Play again" onClick={() => { setRevealed(false); setChoice(''); setText(''); }}><RotateCcw className="size-4" /></Button>
          </div>
          {completed && !text.trim() && <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">Your answer stays in this round.</p>}
        </div>
      )}
    </article>
  );
}
