'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AddLine, AskNoesis, BoardNote, longDate, ORIGIN, PieceText, recordPath, RecordPicker, Reword, Tray, useDraft } from '@/components/Exercises/forge-parts';
import { SieveStage, WeeksRuler } from '@/components/Exercises/SieveStage';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import { fromRecord, ROUND_TEXT_LIMIT, roundRecords, whose, type BoardReply } from '@/lib/instrument-round';
import { clip } from '@/lib/instrument-round';
import { motionResponds } from '@/lib/motion';
import { PIECE_RECORD_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import type { RoomFinding } from '@/lib/room-findings';
import {
  CAME, CLUE_LIMIT, SIEVE_ASKS, SIEVE_GAME, SIEVE_LINE_LIMIT,
  addClue, againDraft, asideDraft, backTo, cameDraft, cameOf, claimReady, clampSure, countedBefore, dayFrom, dayPassed, dayWords, dropClue, emptySieve, giveFirst, inRange, isDay, jarSays, jarShelves, laterDraft, needsWhy, nextSieveShelf, numbersGiven, packSieve, pastCount, pastWrong, pourCount, putClueBack, putWordsBack,
  readSieve, readSieveReplies, reopenSealed, rewordClue, sealedFirst, setAside, settle, shelfBalls, shelfReady, shelfResult, shelfSieve, sieveAnswers, sieveAskWaits, sieveContext, sieveDue, sieveEnvelope, sieveFromRecord, sieveJar, sieveKind, sieveLine, sieveNudge, sieveShelfRound, sieveSource, sieveStep, sortClue, resultArrived, stayed, takeIdea, unsorted, waitingSieve, waitingSieveFor, wasCounted,
  type Came, type Clue, type ClueWay, type SieveAsk, type SieveFacts, type SieveRound,
} from '@/lib/sieve-round';
import { SIEVE_SHELF } from '@/lib/sieve-shelf';
import type { AiSettings } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

type Note = BoardReply & { id: string; ask: SieveAsk };
const ALREADY_IN = 'That one is already in the sieve.';
const clipWords = (text: string) => text.length > 60 ? `${text.slice(0, 59)}…` : text;
type Keep = (draft: RoomFindingDraft) => Promise<void>;
/** Giving a Position its new number. Only when the person asks for it. */
export type SavePosition = (round: SieveRound, text: string, withGrounds: boolean) => Promise<void>;

const DAYS = [{ label: 'Tomorrow', days: 1 }, { label: 'In a week', days: 7 }, { label: 'In a month', days: 30 }];
const ballWords = (value: number | null) => value === null ? 'A sieve of 100 balls. None is red yet.' : `A sieve of 100 balls. ${value} are red.`;

/**
 * The Sieve, played with your own forecast. Say how sure you are, let what you
 * would see either way fall through, set the number again and seal it.
 */
export function SieveBoard({ records, bare, facts, findings, findingsLoading, onKeep, onSavePosition, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[];
  /** Items with nothing written on them yet. A round can still be about one. */
  bare: PieceRecord[];
  /** What each item already says about its claim, its number, its day or its result. */
  facts: Record<string, SieveFacts>;
  findings: RoomFinding[]; findingsLoading?: boolean;
  onKeep: Keep; onSavePosition: SavePosition;
  aiSettings?: AiSettings; reviewMode: boolean;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
}) {
  const id = useId();
  const path = recordPath(reviewMode);
  const everything = [...records, ...bare];
  const fromItem = (record: PieceRecord) => sieveFromRecord(record, facts[record.key]);
  const home = startWith ? everything.find((record) => record.key === startWith) : undefined;
  const leftKey = storageKey && `${storageKey}:left`;
  const [round, setRound] = useState<SieveRound | null>(() => {
    const last = storageKey ? readSieve(readBrowserPreference(storageKey, 'sessionStorage')) : null;
    if (last && !last.saved) return last;
    return home ? fromItem(home) : null;
  });
  const [left, setLeft] = useState<SieveRound | null>(() => leftKey ? readSieve(readBrowserPreference(leftKey, 'sessionStorage')) : null);
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  const [rewording, setRewording] = useState('');
  const shown = useRef(new Set<string>());
  useEffect(() => { notes.forEach((note) => shown.current.add(note.id)); }, [notes]);
  const root = useRef<HTMLDivElement>(null);
  const [next, setNext] = useState<{ spot: string } | null>(null);
  const go = (spot: string) => setNext({ spot });
  useEffect(() => { root.current?.querySelector<HTMLElement>('[data-spot="head"]')?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const target = next && root.current?.querySelector<HTMLElement>(`[data-spot="${CSS.escape(next.spot)}"]`);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : next.spot.startsWith('clue:') ? 'nearest' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  useEffect(() => { if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage'); }, [round, storageKey]);
  useEffect(() => { if (leftKey) writeBrowserPreference(leftKey, left ? JSON.stringify(left) : '', 'sessionStorage'); }, [left, leftKey]);
  const shelfKey = storageKey && `${storageKey}:shelf`;
  const [played, setPlayed] = useState<string[]>(() => {
    try { const list: unknown = JSON.parse((shelfKey && readBrowserPreference(shelfKey)) || '[]'); return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []; } catch { return []; }
  });

  const [answered, setAnswered] = useState<string[]>([]);
  const [closed, setClosed] = useState<string[]>([]);
  const itemKey = round?.source ? `${round.source.type}:${round.source.id}` : '';
  const item = records.find((record) => record.key === itemKey);
  const tray = records.find((record) => record.key === trayKey) ?? item;
  const change = (now: SieveRound) => setRound(now);
  const markSaved = useCallback(() => setRound((now) => now && !now.saved ? { ...now, saved: true } : now), []);
  const markWrote = useCallback(() => setRound((now) => now && { ...now, wrote: true }), []);
  const worked = (one: SieveRound) => !one.saved && (one.use === 'shelf' ? one.now !== null : Boolean(one.now !== null || one.clues.length || one.watch.trim() || (one.claim.trim() && (!one.claimFrom || one.claimFrom === 'you'))));
  const begin = (now: SieveRound | null) => {
    if (round && worked(round)) setLeft(round);
    setRound(now); setNotes([]); setSaid(''); setTrayKey(''); setRewording('');
    if (now?.shelf && !played.includes(now.shelf)) { const list = [...played, now.shelf]; setPlayed(list); if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list)); }
    if (now) go('head');
  };
  const undo = () => { if (!left) return; const back = left; setLeft(round && worked(round) ? round : null); setRound(back); setNotes([]); setRewording(''); setSaid('Your round is back.'); go('head'); };
  const move = (now: SieveRound, words = '') => { change(now); setSaid(words); setRewording(''); go(sieveStep(now) === 'keep' ? 'keep' : 'head'); };

  const step = round ? sieveStep(round) : 'claim';
  const put = (entry: Pick<RecordPiece, 'role' | 'text'>, to: string) => {
    if (!round) return;
    const piece = fromRecord(entry, crypto.randomUUID());
    if (to === 'claim') { change({ ...round, claim: piece.text, claimFrom: 'record' }); go('claim'); return; }
    const now = addClue(round, piece);
    if (now !== round) { change(now); setSaid('Put in the sieve. Would you see it either way?'); go(`clue:${piece.id}`); }
  };
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    if (dragged.startsWith('clue:') && round) { const way = target === 'fell' ? 'either' : target === 'up' || target === 'down' ? target : null; if (way) change(sortClue(round, dragged.slice(5), way)); return; }
    const found = tray?.pieces.find((entry) => `tray:${entry.id}` === dragged);
    if (found) put(found, target);
  }, (dragged, target) => dragged.startsWith('clue:') ? ['fell', 'up', 'down'].includes(target) : target === (step === 'claim' ? 'claim' : 'clue'));

  if (!round) return <Door id={id} draftKey={storageKey && `${storageKey}:typing`} records={everything} played={played} findings={findingsLoading ? [] : findings} facts={facts} onKeep={onKeep} onBegin={begin} onRecord={(record) => begin(fromItem(record))} onUndo={left ? undo : undefined} />;

  const shelf = sieveShelfRound(round), isPosition = round.use === 'position';
  const source = sieveSource(round), fact = facts[itemKey];
  const top = <div className="noesis-forge__bar">
    <p className="noesis-eyebrow text-muted-foreground">{shelf ? `A made-up round: ${shelf.topic}` : round.source ? `${PIECE_RECORD_LABELS[round.source.type]}: ${round.source.title}` : 'Your own forecast'}</p>
    <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? fromItem(home) : null)}>{home ? 'Start again' : round.saved ? 'Back to the start' : 'Bring something else'}</Button></div>
  </div>;
  // The ones still sealed for this item, any answered just now, or else the last one opened.
  const mine = source && !findingsLoading && round.use === 'forecast' && !round.saved ? findings.filter((entry) => entry.game === SIEVE_GAME && entry.source?.type === source.type && entry.source.id === source.id && entry.id !== round.after && !closed.includes(entry.id) && readSieve(entry.round)) : [];
  const waitingIds = source ? waitingSieveFor(findings, source).map((entry) => entry.id) : [];
  const current = mine.filter((entry) => waitingIds.includes(entry.id) || answered.includes(entry.id));
  const sealedHere = current.length || closed.length ? current : mine.filter((entry) => cameOf(findings, entry)).slice(0, 1);
  const noteList = (ask: SieveAsk) => notes.filter((note) => note.ask === ask).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    // It can suggest what to count or what to look out for. It never fills in a count or a number.
    const field = ask === 'comparison' && !shelf && ['sift', 'move'].includes(step) ? 'like' as const : ask === 'evidence' && round.use === 'forecast' && ['sift', 'move', 'keep'].includes(step) && !round.saved ? 'watch' as const : null;
    const limit = field === 'like' ? 160 : ROUND_TEXT_LIMIT;
    return <BoardNote key={note.id} note={note} still={shown.current.has(note.id)} onDismiss={done} useLabel={field === 'like' ? 'Count these' : 'Watch for this'}
      onUse={field ? () => { const text = note.text.length <= limit ? note.text : `${note.text.slice(0, limit - 1).trimEnd()}…`; change(takeIdea(round, field, text)); done(); go(field === 'like' ? 'hits' : 'watch'); } : undefined} />;
  });
  const swapped = (field: 'like' | 'watch') => { const was = round.swapped?.[field]?.at(-1), words = was && (field === 'like' ? (was as { like: string }).like : (was as { watch: string }).watch).trim(); return was && <button type="button" className="noesis-sieve__small" onClick={() => { change(putWordsBack(round, field)); go(field); }}>{words ? `Put back “${clipWords(words)}”` : 'Put back my count'}</button>; };
  const askNoesis = aiSettings?.aiAssistanceEnabled && !round.saved && <AskNoesis key={`ask:${round.started}`} asks={SIEVE_ASKS} own="ask" waits={(ask, stuck) => sieveAskWaits(ask, round, stuck)}
    envelope={(ask, reading, question, depth) => sieveEnvelope(ask, round, reading, question, depth)} read={readSieveReplies}
    records={itemKey ? roundRecords(itemKey, records, path) : []} aiSettings={aiSettings}
    onReplies={(ask, replies) => {
      setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]);
      setSaid({ numbers: 'Noesis went through the numbers.', comparison: 'Noesis suggested something to count.', evidence: 'Noesis suggested what to look for.', ask: 'Noesis answered.' }[ask]);
    }} />;
  const shell = (body: ReactNode, after?: ReactNode, trayTargets?: { id: string; label: string }[]) => <div ref={root} className="noesis-forge noesis-sieve" data-dragging={dragging || undefined}>
    {top}<p className="sr-only" role="status">{said}</p>
    {sealedHere.map((kept) => <Sealed key={kept.id} draftKey={storageKey && `${storageKey}:came:${kept.id}`} kept={kept} findings={findings} fact={fact} onClose={waitingIds.includes(kept.id) ? undefined : () => { setClosed((list) => [...list, kept.id]); go('head'); }} onKeep={async (draft) => { await onKeep(draft); setAnswered((list) => [...list, kept.id]); }} onReopen={(now) => begin({ ...now, source: round.source })} />)}
    <div className="noesis-forge__cols"><div className="noesis-forge__main">
      <div className="noesis-forge__scene" data-step={step}>{body}{askNoesis}{noteList('numbers')}{(shelf || !['sift', 'move'].includes(step)) && noteList('comparison')}{(round.use !== 'forecast' || step !== 'move') && noteList('evidence')}{noteList('ask')}</div>{after}
    </div>{trayTargets && (tray ? <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.claim, ...round.clues.map((clue) => clue.text)]} targets={trayTargets} onAdd={put} />
      : records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>)}</div>
  </div>;
  const header = (title: string, hint?: ReactNode) => <header><h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{title}</h3>{hint && <p className="noesis-forge__hint">{hint}</p>}</header>;

  /* ---------- A made-up round ---------- */
  if (shelf) {
    const balls = shelfBalls(round), weeks = shelf.mode === 'weeks', last = round.poured - 1, count = pourCount(shelf, last), pour = shelf.pours[round.poured], finished = step === 'after';
    const span = shelf.mode !== 'one', inside = weeks && round.poured ? inRange(round, shelf).length : 0;
    return shell(<>
      {header(step === 'range' ? shelf.ask : finished ? 'Here’s what stayed' : round.poured ? 'Keep pouring' : 'Now pour, and count what stays', step === 'range' ? 'Your own number first. Nobody marks it.' : undefined)}
      <p className="noesis-sieve__paper">{shelf.setup}</p>
      <div className="noesis-sieve__pair">
        <figure>
          {weeks ? <WeeksRuler marks={shelf.marks!} low={round.now} high={round.high} open={round.poured > 0} />
            : <SieveStage key={`${shelf.id}:${shelf.mode === 'span' ? last : 0}`} all={balls.all} reds={balls.reds} stays={balls.stays} label={balls.stays ? `Left in the sieve: ${balls.stays[0]} red and ${balls.stays[1]} white.` : `${balls.all} balls in a sieve. ${balls.reds} are red.`} />}
          <figcaption>{weeks ? <><i data-red />one past project</> : <><span><i data-red />{shelf.red}</span>{shelf.white && <span><i />{shelf.white}</span>}</>}</figcaption>
        </figure>
        <div className="noesis-sieve__controls">
          {step === 'range' ? <>
            <Dial id={`${id}-low`} label={span ? weeks ? 'At least' : 'Lowest' : 'My number'} value={round.now} weeks={weeks} onChange={(now) => change({ ...round, now, ...(span && round.high !== null && round.high < now && { high: now }) })} />
            {span && <Dial id={`${id}-high`} label={weeks ? 'At most' : 'Highest'} value={round.high} weeks={weeks} onChange={(high) => change({ ...round, high, ...(round.now !== null && round.now > high && { now: high }) })} />}
            <button type="button" className="noesis-forge__next" disabled={!shelfReady(round)} onClick={() => move(settle(round, 'sure'))}>{span ? 'That’s my range' : 'That’s my number'}</button>
          </> : <>
            <p className="noesis-sieve__said">{span ? `You said ${round.now} to ${round.high}${weeks ? ' weeks' : '%'}` : `You said ${round.now}%`}</p>
            {round.poured > 0 && <div role="status" className="noesis-sieve__count"><p>{weeks ? inside === 5 ? 'Nothing fell through.' : `${5 - inside} fell outside your range.` : shelf.pours[last].fell}</p>
              <p><b>{weeks ? `Your range holds ${inside} of the 5` : `${count!.of}`}</b>{count && ` is ${count.percent.includes('.') || Number.isInteger(count.value) ? '' : 'about '}${count.percent}`}</p></div>}
            {pour && <button type="button" className="noesis-forge__next" data-spot="pour" onClick={() => { const now = { ...round, poured: round.poured + 1 }; change(now); setSaid(''); if (sieveStep(now) === 'after') go('head'); }}>{pour.press}</button>}
          </>}
        </div>
      </div>
      {finished && <aside className="noesis-sieve__after"><b>What we’d say</b><p>{shelf.after}</p>{!round.saved && <p>{shelfResult(round)}</p>}</aside>}
    </>, finished && <Seal key={round.started} round={round} findings={findings} onChange={change} onKeep={onKeep} onSaved={markSaved} onWrote={markWrote}
      more={<Button type="button" className="min-h-11 w-fit" onClick={() => begin(shelfSieve(nextSieveShelf(played)))}>Play another</Button>} />);
  }

  /* ---------- Something of their own ---------- */
  const today = dayFrom(0);
  const counted = findingsLoading ? [] : countedBefore(findings, source, round.started);
  const old = (round.before ?? []).map((entry) => entry.text);
  const already = (text: string) => wasCounted(text, [...counted, ...old]) ? 'You counted this one last time. It may already be in your number.' : wasCounted(text, fact?.grounds ?? []) ? 'This is already in this Position’s grounds, so it may already be in your number.' : '';
  const past = pastCount(round), loose = unsorted(round), leftIn = stayed(round), number = round.now ?? round.first, nudge = sieveNudge(round);
  const sentence = <div className="noesis-sieve__paper" data-claim><p>{round.claim}</p>{!isPosition && <small>It counts if: {round.counts} I’ll look on {dayWords(round.by)}.</small>}
    {!round.saved && !round.after && !isPosition && step !== 'claim' && <button type="button" className="noesis-sieve__small" onClick={() => move(backTo(round, 'claim'))}>Change this</button>}</div>;
  const stage = (value: number | null) => <figure><SieveStage all={100} reds={value ?? 0} blank={value === null} label={ballWords(value)} />
    <figcaption>{value === null ? 'Picture 100 times like this one.' : isPosition ? `${value} red out of 100. That’s how sure you are.` : `Picture 100 times like this one. You’d expect it in ${value} of them.`}</figcaption></figure>;

  if (step === 'claim') return shell(<>
    {header('What do you think will happen?', 'One thing you’ll be able to check, with a day to check it.')}
    {fact?.result && round.use === 'forecast' && <p className="noesis-sieve__ear">This Experiment already has a result. A number for that would be looking back, so forecast the next run instead.</p>}
    <form className="noesis-sieve__form" onSubmit={(event) => { event.preventDefault(); if (claimReady(round)) move(settle({ ...round, claim: round.claim.trim(), counts: round.counts.trim() }, 'claim')); }}>
      <label {...zone('claim')}>I think…{round.claimFrom && round.claimFrom !== 'you' && round.claim ? <small> {ORIGIN[round.claimFrom]}</small> : null}<Textarea rows={2} data-spot="claim" maxLength={ROUND_TEXT_LIMIT} value={round.claim} placeholder="The contractor will finish by Friday." onChange={(event) => change({ ...round, claim: event.target.value, claimFrom: round.claimFrom && event.target.value.trim() ? whose({ text: round.claim, from: round.claimFrom }, event.target.value) : 'you' })} /></label>
      <label>It counts if…<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.counts} placeholder="Every room is painted and the tools are gone." onChange={(event) => change({ ...round, counts: event.target.value })} /><small>Decide now, so you can’t argue with it later.</small></label>
      <DayPicker id={`${id}-by`} label="I’ll look on…" value={round.by} onChange={(by) => change({ ...round, by })} />
      {isDay(round.by) && round.by < today && <p role="status" className="noesis-sieve__ear">That day has already passed. Pick one still to come.</p>}
      <button type="submit" className="noesis-forge__next" disabled={!claimReady(round)}>That’s my forecast</button>
    </form>
  </>, undefined, [{ id: 'claim', label: 'What I think' }]);

  if (step === 'sure') return shell(<>
    {header('How sure are you?', 'Your gut number, before you look at anything. Slide until the red looks right.')}
    {sentence}
    <div className="noesis-sieve__pair">{stage(round.now)}<div className="noesis-sieve__controls"><Dial id={`${id}-first`} label="My number" value={round.now} position={isPosition} onChange={(now) => change({ ...round, now })} />
      <button type="button" className="noesis-forge__next" disabled={round.now === null} onClick={() => move(giveFirst(round), `Your first number is ${round.now}%.`)}>That’s my first number</button></div></div>
  </>);

  const moves = (clue: Clue) => <div className="noesis-forge__moves" role="group" aria-label={`Sort “${clue.text.slice(0, 80)}”`}>
        {([['either', clue.way ? 'Either way' : 'Yes, either way'], ['up', clue.way ? 'Points to it' : 'No, it points to it'], ['down', clue.way ? 'Points away' : 'No, it points away']] as [ClueWay, string][]).map(([way, label]) => <button key={way} type="button" aria-pressed={clue.way === way} onClick={() => { change(sortClue(round, clue.id, way)); setSaid(way === 'either' ? 'It fell through.' : 'It stayed in the sieve.'); go(`clue:${clue.id}`); }}>{label}</button>)}
        <button type="button" onClick={() => setRewording(clue.id)}>Reword</button><button type="button" onClick={() => { change(dropClue(round, clue.id)); setSaid('Taken out.'); go('clue'); }}>Take out</button>
      </div>;
  const clueCard = (clue: Clue) => <li key={clue.id} className="noesis-forge__piece noesis-sieve__clue" data-spot={`clue:${clue.id}`} tabIndex={-1} data-way={clue.way ?? undefined} data-from={clue.from} {...(rewording === clue.id ? {} : piece(`clue:${clue.id}`))}>
    {rewording === clue.id ? <Reword text={clue.text} label="Change this clue" onDone={(text) => { if (text) change(rewordClue(round, clue.id, text)); setRewording(''); go(`clue:${clue.id}`); }} /> : <>
      <PieceText piece={clue} />
      {already(clue.text) && <p className="noesis-sieve__ear">{already(clue.text)}</p>}
      {!clue.way && <p className="noesis-sieve__q">{isPosition ? 'Would you see this even if you were wrong?' : 'Would you see this even if it weren’t going to happen?'}</p>}
      {clue.way ? <details className="noesis-sieve__again"><summary>Change</summary>{moves(clue)}</details> : moves(clue)}</>}
  </li>;
  const heap = (way: 'up' | 'down' | 'fell', title: string, empty: string) => { const list = round.clues.filter((clue) => way === 'fell' ? clue.way === 'either' : clue.way === way); return <section className="noesis-sieve__heap" data-heap={way} aria-label={title} {...zone(way)}><h4>{title}</h4>{list.length ? <ul>{list.map(clueCard)}</ul> : <p className="noesis-forge__empty">{empty}</p>}</section>; };
  const pastBox = <fieldset className="noesis-sieve__past"><legend>Has something like this come up before?</legend>
    <label>What to count<Input data-spot="like" maxLength={160} value={round.like} placeholder={isPosition ? 'Times this held for someone I know' : 'Jobs with a promised finish day'} onChange={(event) => change({ ...round, like: event.target.value, likeFrom: whose(round.ideas?.like, event.target.value) })} />{round.likeFrom === 'noesis' && round.like.trim() && <small>From Noesis. The counting is yours.</small>}</label>{swapped('like')}
    <p className="noesis-sieve__tally">It went this way <Input data-spot="hits" inputMode="numeric" maxLength={4} aria-label="How many went this way" value={round.hits} onChange={(event) => change({ ...round, hits: event.target.value.replace(/\D/g, '') })} /> times out of <Input inputMode="numeric" maxLength={4} aria-label="Out of how many" value={round.tries} onChange={(event) => change({ ...round, tries: event.target.value.replace(/\D/g, '') })} /></p>
    {past ? <p role="status">That’s {past.percent}%.{past.tries < 10 ? ' A small count, so hold it loosely.' : ''}</p> : pastWrong(round) ? <p role="status">The first number can’t be bigger than the second, and the second can’t be zero.</p> : <p className="noesis-forge__empty">No idea? Leave it blank.</p>}
    {noteList('comparison')}
  </fieldset>;

  if (step === 'sift') return shell(<>
    {header(isPosition ? 'What’s new?' : 'What do you know about it?', isPosition ? 'Put in fresh evidence, one thing at a time. If you’d see it even if you were wrong, it falls through.' : 'Put in one thing at a time. If you’d see it either way, it falls through.')}
    {sentence}
    <p className="noesis-sieve__said">{isPosition ? 'This Position says' : round.after ? 'You sealed' : 'You started at'} {round.first}%{!round.after && !isPosition && <button type="button" className="noesis-sieve__small" onClick={() => move(backTo(round, 'sure'))}>Change it</button>}</p>
    {old.length > 0 && <p className="noesis-sieve__ear">Already counted: {old.join('; ')}. Put in only what’s new.</p>}
    <div className="noesis-sieve__bench" {...zone('clue')}>
      {round.clues.length < CLUE_LIMIT ? <AddLine spot="clue" draftKey={storageKey && `${storageKey}:clue:${round.started}`} label="Something you know" placeholder={isPosition ? 'A study found the opposite in teenagers' : 'The tiles don’t arrive until Thursday'} button="Put it in" onAdd={(text) => { const clue = { id: crypto.randomUUID(), text, from: 'you' as const }, now = addClue(round, clue); if (now === round) { setSaid(ALREADY_IN); return false; } change(now); setSaid('Put in the sieve. Would you see it either way?'); }} /> : <p>Eight is plenty. Take one out to add another.</p>}
      {said === ALREADY_IN && <p className="noesis-forge__hint">{ALREADY_IN}</p>}
      {loose.length > 0 && <ul className="noesis-sieve__loose">{loose.map(clueCard)}</ul>}
    </div>
    {round.out?.map((clue) => <button key={clue.id} type="button" className="noesis-sieve__small" onClick={() => change(putClueBack(round, clue.id))}>Put back “{clipWords(clue.text)}”</button>)}
    {round.clues.length > loose.length && <div className="noesis-sieve__heaps">{heap('up', isPosition ? 'Stayed: points to it' : 'Stayed: it’s more likely', 'Nothing yet.')}{heap('down', isPosition ? 'Stayed: points away' : 'Stayed: it’s less likely', 'Nothing yet.')}{heap('fell', 'Fell through', 'Nothing yet.')}</div>}
    {pastBox}
    <div className="grid gap-1"><button type="button" className="noesis-forge__next" disabled={loose.length > 0 || pastWrong(round) || Boolean(rewording)} onClick={() => {
      // Words typed but not put in go into the sieve, rather than being lost.
      const typed = root.current?.querySelector<HTMLInputElement>('[data-spot="clue"]');
      if (typed?.value.trim()) { typed.form?.requestSubmit(); return; }
      move(settle({ ...round, now: round.now ?? round.first }, 'sift'));
    }}>{round.clues.length || past ? 'That’s what I know' : 'I’ve nothing to go on'}</button>
      {loose.length > 0 && <p className="noesis-forge__hint">Sort {loose.length === 1 ? 'the last one' : `the ${loose.length} you haven’t yet`} first.</p>}</div>
  </>, undefined, [{ id: 'clue', label: 'Put it in' }]);

  const stays = round.now === round.first;
  if (step === 'move') return shell(<>
    {header('Does your number move?', leftIn.length ? 'Look at what stayed. A small thing should move it a little.' : 'Nothing stayed, so it’s fine to leave it where it is.')}
    {sentence}
    <div className="noesis-sieve__pair">{stage(number)}<div className="noesis-sieve__controls">
      <p className="noesis-sieve__said">{isPosition ? 'It said' : round.after ? 'You sealed' : 'You started at'} {round.first}%{past ? `. Before: ${past.hits} of ${past.tries}, ${past.percent}%` : ''}</p>
      <Dial id={`${id}-now`} label="My number now" value={number} position={isPosition} onChange={(now) => change({ ...round, now })} />
      {leftIn.length > 0 && <ul className="noesis-sieve__left" aria-label="What stayed">{leftIn.map((clue) => <li key={clue.id} data-way={clue.way}><span className="sr-only">{clue.way === 'up' ? 'Points to it: ' : 'Points away: '}</span>{clue.text}</li>)}</ul>}
      {nudge && <p role="status" className="noesis-sieve__ear">{nudge}</p>}
    </div></div>
    <div className="noesis-sieve__slip"><label>{stays ? 'Why does it stay? (if you like)' : 'What moved you?'}<Textarea rows={2} data-spot="why" maxLength={ROUND_TEXT_LIMIT} value={round.why} placeholder={stays ? 'I already knew most of this' : 'The tiles, mostly'} onChange={(event) => change({ ...round, why: event.target.value })} /></label>
      {!isPosition && <label>What will you watch for? (if you like)<Textarea rows={2} data-spot="watch" maxLength={ROUND_TEXT_LIMIT} value={round.watch} placeholder="Whether the tiles come on Thursday" onChange={(event) => change({ ...round, watch: event.target.value, watchFrom: whose(round.ideas?.watch, event.target.value) })} />{round.watchFrom === 'noesis' && round.watch.trim() && <small>From Noesis</small>}</label>}{!isPosition && swapped('watch')}
      {!isPosition && noteList('evidence')}
      {noteList('comparison')}</div>
    <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" disabled={needsWhy(round)} onClick={() => move(settle({ ...round, now: number }, 'move'))}>{stays ? `Stay at ${number}%` : `Move to ${number}%`}</button><button type="button" className="noesis-sieve__small" onClick={() => move(backTo(round, 'sift'))}>Back to the sieve</button></div>
    {needsWhy(round) && <p className="noesis-forge__hint">Your number moved, but nothing stayed in the sieve. Say what moved it.</p>}
  </>);

  return shell(<>
    {header(round.saved ? isPosition ? 'Kept' : `Sealed until ${dayWords(round.by)}` : isPosition ? 'Here’s where you are now' : dayPassed(round) ? 'That day has passed' : 'Ready to seal', round.saved ? isPosition ? undefined : 'You can’t change this number now. If you learn something new, sift that and seal another.' : isPosition ? undefined : dayPassed(round) ? 'Pick a new day before you seal it.' : 'Once it’s sealed, you can’t change it. That’s what makes it worth opening.')}
    {sentence}
    <div className="noesis-sieve__pair">{stage(round.now)}<div className="noesis-sieve__controls"><p className="noesis-sieve__big">{round.now}%</p>{!stays && <p className="noesis-sieve__said">{round.now! > round.first! ? 'Up' : 'Down'} from {round.first}%</p>}
      {!round.saved && <button type="button" className="noesis-sieve__small" onClick={() => move(backTo(round, 'move'))}>Change my number</button>}</div></div>
  </>, <Seal key={round.started} round={round} findings={findings} onChange={change} onKeep={onKeep} onSaved={markSaved} onWrote={markWrote} onSavePosition={isPosition ? onSavePosition : undefined} positionNow={fact?.confidence} oldReason={fact?.reason} result={fact?.result}
    more={<Button type="button" className="min-h-11 w-fit" onClick={() => { if (isPosition && home) { begin({ ...fromItem(home) }); return; } begin(null); }}>{isPosition && home ? 'Sift something else' : 'Back to the start'}</Button>} />);
}

/** A slider that starts with no number on it, so nothing is suggested. */
function Dial({ id, label, value, weeks, position, onChange }: { id: string; label: string; value: number | null; weeks?: boolean; position?: boolean; onChange: (value: number) => void }) {
  const [low, high, step, jump, start] = weeks ? [1, 12, .5, .5, 3] : [position ? 0 : 1, position ? 100 : 99, 1, 5, 50];
  const set = (now: number) => onChange(weeks ? Math.max(low, Math.min(high, now)) : clampSure(now, position ? 'position' : 'forecast'));
  const words = value === null ? 'No number yet' : weeks ? `${value} weeks` : `${value}%`;
  return <div className="noesis-sieve__dial" data-unset={value === null || undefined}>
    <label htmlFor={id}>{label}</label><output htmlFor={id}>{value === null ? '?' : weeks ? value : `${value}%`}</output>
    <div><button type="button" aria-label={`${label}: down ${weeks ? 'half a week' : 5}`} onClick={() => set((value ?? start) - jump)}><Minus className="size-4" aria-hidden="true" /></button>
      <input id={id} type="range" min={low} max={high} step={step} value={value ?? (low + high) / 2} aria-valuetext={words} onChange={(event) => set(Number(event.target.value))}
        // A press right where the thumb already sits changes nothing, so it is read as choosing that number.
        onPointerUp={(event) => { if (value === null) set(Number(event.currentTarget.value)); }} onKeyDown={(event) => { if (value === null && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); set(Number(event.currentTarget.value)); } }} />
      <button type="button" aria-label={`${label}: up ${weeks ? 'half a week' : 5}`} onClick={() => set((value ?? start) + jump)}><Plus className="size-4" aria-hidden="true" /></button></div>
    {!weeks && value === null && <div className="noesis-sieve__quick" role="group" aria-label={`${label}: start from`}>{[10, 30, 50, 70, 90].map((quick) => <button key={quick} type="button" onClick={() => set(quick)}>{quick}%</button>)}</div>}
  </div>;
}

function DayPicker({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (day: string) => void }) {
  return <div className="noesis-sieve__day"><label htmlFor={id}>{label}</label><Input id={id} type="date" min={dayFrom(0)} value={value} onChange={(event) => onChange(event.target.value)} />
    <div role="group" aria-label="Pick a day">{DAYS.map(({ label: words, days }) => { const day = dayFrom(days); return <button key={words} type="button" aria-pressed={value === day} onClick={() => onChange(day)}>{words}</button>; })}</div></div>;
}

function Door({ id, draftKey, records, played, findings, facts, onKeep, onBegin, onRecord, onUndo }: {
  id: string; draftKey: string | null; records: PieceRecord[]; played: string[]; findings: RoomFinding[]; facts: Record<string, SieveFacts>; onKeep: Keep;
  onBegin: (round: SieveRound) => void; onRecord: (record: PieceRecord) => void; onUndo?: () => void;
}) {
  const [claim, setClaim] = useDraft(draftKey);
  const [opened, setOpened] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const door = useRef<HTMLDivElement>(null);
  const today = dayFrom(0), open = waitingSieve(findings), due = open.filter((kept) => sieveDue(findings, kept) <= today);
  const waiting = all ? open : open.slice(0, Math.max(3, due.length));
  const kept = findings.find((finding) => finding.id === opened);
  const offer = nextSieveShelf([...played, ...skipped]);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; (door.current?.querySelector<HTMLElement>('.noesis-forge__medal[data-due]') ?? door.current?.querySelector<HTMLElement>('textarea'))?.focus({ preventScroll: true }); } }, []);
  const home = (one: RoomFinding) => one.source && records.find((record) => record.type === one.source!.type && record.id === one.source!.id);
  return <div ref={door} className="noesis-forge noesis-sieve noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    {open.length > 0 && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}>
      <h3 id={`${id}-waiting`} className="noesis-forge__ask">{due.length ? due.length === 1 ? 'One is ready to open' : `${due.length} are ready to open` : 'Sealed for now'}</h3>
      <ul>{waiting.map((entry) => { const day = sieveDue(findings, entry), ready = day <= today; return <li key={entry.id}><button type="button" className="noesis-forge__medal" data-due={ready || undefined} aria-expanded={opened === entry.id} onClick={() => setOpened(opened === entry.id ? null : entry.id)}><span>{ready ? 'Open it' : `Sealed until ${dayWords(day)}`}</span>{readSieve(entry.round)!.claim}</button></li>; })}</ul>
      {waiting.length < open.length && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setAll(true)}>Show all {open.length}</Button>}
    </section>}
    {kept && <div className="noesis-forge__wide"><Sealed key={kept.id} draftKey={draftKey && `${draftKey}:came:${kept.id}`} kept={kept} findings={findings} fact={home(kept) ? facts[home(kept)!.key] : undefined} onKeep={onKeep} onClose={() => setOpened(null)} onReopen={(now) => { const from = home(kept); onBegin({ ...now, ...(from && { source: { type: from.type, id: from.id, title: from.title } }) }); }} /></div>}
    <form className="noesis-forge__scene" onSubmit={(event) => { event.preventDefault(); if (claim.trim()) { setClaim(''); onBegin(emptySieve(claim)); } }}>
      <h3 className="noesis-forge__ask">What do you think will happen?</h3>
      <p className="noesis-forge__hint">Say how sure you are, see what holds up, and seal it until the day.</p>
      <SieveStage all={100} reds={0} blank label="A sieve of 100 balls, waiting for your number." />
      <div className="noesis-sieve__form"><label>I think…<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={claim} placeholder="The contractor will finish by Friday." onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} onChange={(event) => setClaim(event.target.value)} /></label></div>
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!claim.trim()}>Put it in the sieve</Button>
    </form>
    <div className="noesis-forge__shelfside">
      {records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or start from something you saved" records={records} value="" onPick={(key) => { const found = records.find((record) => record.key === key); if (found) onRecord(found); }} /><p className="noesis-forge__empty">On a Position, you sift fresh evidence and set how sure you are now.</p></div>}
      <button type="button" className="noesis-forge__example" onClick={() => onBegin({ ...emptySieve('I’ll be asleep by eleven tonight.'), counts: 'I’m not awake at 11:01.', by: dayFrom(1) })}><span>Or try one about tonight</span>I’ll be asleep by eleven.</button>
      <div className="grid gap-2"><button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfSieve(offer))}><span>Or play a made-up one</span>{offer.name}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= SIEVE_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button></div>
    </div>
    <Jar findings={findings} onOpen={(one) => { setOpened(one.id); }} />
  </div>;
}

/** Every forecast opened so far. It counts, and only names a pattern when luck would seldom make one. */
function Jar({ findings, onOpen }: { findings: readonly RoomFinding[]; onOpen: (kept: RoomFinding) => void }) {
  const { balls, unclear } = sieveJar(findings);
  if (!balls.length && !unclear) return null;
  return <section className="noesis-forge__wide noesis-sieve__jar" aria-label="Your jar">
    <h3 className="noesis-forge__ask">Your jar</h3>
    {balls.length > 0 && <><p className="noesis-forge__hint">{jarSays(balls)}</p>
      <ul className="noesis-sieve__rows">{jarShelves(balls).map((row) => <li key={row.label}><b>When you said {row.label}</b>
        <span aria-hidden="true">{[...row.balls].sort((a, b) => Number(b.happened) - Number(a.happened)).map((ball) => <i key={ball.kept.id} data-red={ball.happened || undefined} />)}</span>
        <p>It happened {row.happened} of {row.balls.length} times. Your numbers expected about {row.expected.toFixed(1).replace(/\.0$/, '')}.</p></li>)}</ul></>}
    {unclear > 0 && <p className="noesis-forge__hint">{unclear === 1 ? 'One you couldn’t tell is' : `${unclear} you couldn’t tell are`} left out.</p>}
    <details><summary>{balls.length === 1 ? 'See it' : 'See each one'}</summary><p className="noesis-forge__hint">A red ball is something that happened. The jar uses the number you sealed first.</p>
      <ul>{balls.map((ball) => <li key={ball.kept.id}><button type="button" className="noesis-sieve__small" onClick={() => onOpen(ball.kept)}>{ball.round.claim}</button><p>You said {sealedFirst(ball.round)}%. {CAME[ball.came]}.</p></li>)}</ul></details>
  </section>;
}

/** A sealed forecast. It asks what happened before it shows the number, because knowing the number bends the memory. */
export function Sealed({ draftKey, kept, findings, fact, onKeep, onReopen, onClose }: { kept: RoomFinding; findings: readonly RoomFinding[]; fact?: SieveFacts; draftKey?: string | null; onKeep: Keep; onReopen: (round: SieveRound) => void; onClose?: () => void }) {
  const id = useId();
  const round = readSieve(kept.round);
  // A result that was already there when this was sealed belongs to an earlier run.
  const result = fact?.result && clip(fact.result, 200) !== clip(round?.known ?? '', 200) ? fact.result : undefined;
  const came = cameOf(findings, kept), day = sieveDue(findings, kept), ready = day <= dayFrom(0);
  const [early, setEarly] = useState(false);
  const [pick, setPick] = useState<Came | null>(null);
  const [note, setNote] = useDraft(draftKey);
  const [later, setLater] = useState('');
  const [fixing, setFixing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [told, setTold] = useState('');
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: 'nearest', behavior: motionResponds() ? 'smooth' : 'auto' }); }, [came, told, early, fixing]);
  if (!round) return null;
  const save = async (draft: RoomFindingDraft, then: () => void) => {
    setBusy(true); setError('');
    try { await onKeep(draft); then(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'That could not be saved. Try again.'); } finally { setBusy(false); }
  };
  const close = onClose && <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={onClose}>Close</Button>;
  if (setAside(findings, kept)) return <section className="noesis-forge__earlier noesis-sieve__sealed"><h3 ref={head} tabIndex={-1} className="noesis-forge__ask">Set aside. It won’t wait any more.</h3><blockquote>{round.claim}</blockquote><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" disabled={busy} onClick={() => void save(laterDraft(kept, day), () => undefined)}>Put it back</Button>{close}</div>{error && <p role="alert">{error}</p>}</section>;
  if (came && !fixing) {
    const answer = sieveAnswers(findings, kept).find((entry) => entry.text.startsWith(CAME[came])), given = numbersGiven(round), left = [...round.before ?? [], ...stayed(round).map(({ text, way }) => ({ text, way }))], fell = round.clues.filter((clue) => clue.way === 'either');
    const words = answer?.text.split('. ').slice(1).join('. ').replace(/^I’d said \d+%(, and \d+% (before I looked at the evidence|the first time I sealed it))?\.\s*/, '').trim();
    return <section className="noesis-forge__earlier noesis-sieve__sealed" aria-labelledby={`${id}-head`}>
      <h3 id={`${id}-head`} ref={head} tabIndex={-1} className="noesis-forge__ask">{came === 'unclear' ? 'You couldn’t tell' : CAME[came]}. You’d said {round.now}%.</h3>
      <div className="noesis-sieve__reveal">
        <figure><SieveStage all={100} reds={round.now ?? 0} drawn={came === 'unclear' ? undefined : came === 'yes' ? 'red' : 'white'} label={`${round.now} red balls and ${100 - (round.now ?? 0)} white.${came === 'unclear' ? '' : ` A ${came === 'yes' ? 'red' : 'white'} one came out.`}`} />
          <figcaption>{came === 'unclear' ? `You put in ${round.now} red out of 100. Nothing came out this time.` : `You put in ${round.now} red out of 100. A ${came === 'yes' ? 'red' : 'white'} one came out.`}</figcaption></figure>
        <div className="noesis-sieve__beside"><div className="noesis-sieve__broken"><b>What you said</b><p>{round.claim}</p><p>It counts if: {round.counts}</p><p>{given.map((value) => `${value}%`).join(' → ')}{given.length > 1 && <small> Your first number, through to your last.</small>}</p></div>
          <div><b>What happened</b><p>{CAME[came]}.</p>{words && <p>{words}</p>}{result && <p>Your Experiment says: {result}</p>}</div></div></div>
      {(left.length > 0 || fell.length > 0) && <div className="noesis-sieve__beside">{left.length > 0 && <div><b>What stayed in the sieve</b><ul>{left.map((clue, index) => <li key={index}>{clue.way && (clue.way === 'up' ? '↑ ' : '↓ ')}{clue.way && <span className="sr-only">{clue.way === 'up' ? 'pointed to it: ' : 'pointed away: '}</span>}{clue.text}</li>)}</ul></div>}{fell.length > 0 && <div><b>What fell through</b><ul>{fell.map((clue) => <li key={clue.id}>{clue.text}</li>)}</ul></div>}</div>}
      <p>{came === 'unclear' ? 'Next time, what could you write under “it counts if” that you’d be able to check?' : `One result can’t show whether ${round.now}% was right.${left.length || fell.length ? ' Would you sort any of these differently now?' : ' What do you know now that you could have asked then?'}`}</p>
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={() => { setFixing(true); setPick(came); setNote(words ?? ''); }}>I need to correct this</Button>{close}</div>
    </section>;
  }
  const asking = ready || early || fixing;
  return <section className="noesis-forge__earlier noesis-sieve__sealed" aria-labelledby={`${id}-head`}>
    <h3 id={`${id}-head`} ref={head} tabIndex={-1} className="noesis-forge__ask">{asking ? 'What happened?' : `Sealed until ${dayWords(day)}`}</h3>
    {told && <p role="status">{told}</p>}
    <blockquote>{round.claim}</blockquote>
    <p className="text-sm">It counts if: {round.counts} You sealed this on {longDate(kept.dateCreated)}.</p>
    {asking ? <>
      {result && <p className="text-sm">Your Experiment says: {result}</p>}
      {!fixing && <p className="text-sm">Your number stays hidden until you answer, so it can’t bend what you remember.</p>}
      <fieldset className="noesis-sieve__came"><legend className="sr-only">What happened?</legend>{(Object.keys(CAME) as Came[]).map((one) => <button key={one} type="button" aria-pressed={pick === one} onClick={() => setPick(one)}>{CAME[one]}</button>)}</fieldset>
      {pick && <label className="grid gap-1.5 text-sm font-medium">What happened, in a line? (if you like)<Textarea rows={2} maxLength={400} value={note} onChange={(event) => setNote(event.target.value)} /></label>}
      <Button type="button" className="noesis-sieve__open min-h-11 w-fit" disabled={!pick || busy} onClick={() => pick && void save(cameDraft(kept, pick, note), () => setFixing(false))}>{busy ? 'Saving…' : fixing ? 'Save this instead' : 'Break the seal'}</Button>
      {fixing && <Button type="button" size="sm" variant="outline" className="min-h-11 w-fit" onClick={() => setFixing(false)}>Leave it as it was</Button>}
    </> : <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setEarly(true)}>It’s already settled</Button></div>}
    {!fixing && <details><summary>{ready ? 'It isn’t settled yet' : 'Something changed'}</summary><div className="grid gap-3 pt-2">
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => { const now = reopenSealed(kept, findings); if (now) onReopen(now); }}>Sift new evidence</Button><Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void save(asideDraft(kept), () => undefined)}>Set it aside</Button></div>
      <DayPicker id={`${id}-later`} label="Or look on another day" value={later} onChange={setLater} />
      <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" disabled={busy || !isDay(later) || later <= dayFrom(0)} onClick={() => void save(laterDraft(kept, later), () => { setTold(`You’ll look on ${dayWords(later)}.`); setEarly(false); setLater(''); })}>Change the day</Button>
    </div></details>}
    {error && <p role="alert">{error}</p>}
    {close}
  </section>;
}

function Seal({ round, findings, onChange, onKeep, onSaved, onWrote, onSavePosition, positionNow, oldReason, result, more }: {
  round: SieveRound; findings: readonly RoomFinding[]; onChange: (round: SieveRound) => void; onKeep: Keep; onSaved: () => void; onWrote: () => void; onSavePosition?: SavePosition; positionNow?: number; oldReason?: string; result?: string; more: ReactNode;
}) {
  const drafted = sieveLine(round), { edit } = round;
  const line = edit ? edit.text : drafted, outdated = edit && edit.from !== drafted;
  // The credit stays with the words, even when the line is rewritten.
  const credit = edit && ((round.likeFrom === 'noesis' && pastCount(round)) || (round.watchFrom === 'noesis' && round.watch.trim())) && !/Noesis/.test(line) ? 'With an idea from Noesis.' : '';
  const text = line.trim() && [line.trim(), credit].filter(Boolean).join(' ');
  const packed = packSieve(round);
  const [both, setBoth] = useState(false);
  const [grounds, setGrounds] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [error, setError] = useState('');
  const slip = useRef<HTMLTextAreaElement>(null), done = useRef<HTMLParagraphElement>(null);
  // What is on the shelf decides this, not a memory of having pressed the button.
  const copy = findings.find((finding) => finding.game === SIEVE_GAME && finding.round === packed);
  const closed = !round.after || findings.some((finding) => finding.answers === round.after && finding.text.startsWith('Kept again'));
  const saved = !busy && Boolean(copy) && closed, forecast = round.use === 'forecast', left = stayed(round).length;
  useEffect(() => { if (saved && !round.saved) onSaved(); }, [saved, round.saved, onSaved]);
  useEffect(() => { const box = slip.current; if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; } }, [line]);
  useEffect(() => { if (saved && pressed) done.current?.focus(); }, [saved, pressed]);
  const late = !saved && dayPassed(round), arrived = !saved && resultArrived(round, result);
  const [newDay, setNewDay] = useState('');
  const run = async (work: () => Promise<void>, words: string) => { setBusy(true); setError(''); setPressed(true); try { await work(); } catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : words); } finally { setBusy(false); } };
  const give = async () => { if (!onSavePosition) return; await onSavePosition(round, copy?.text ?? text, grounds); onWrote(); };
  const save = () => run(async () => {
    if (resultArrived(round, result)) throw new Error('This Experiment has a result now.');
    if (dayPassed(round)) throw new Error('That day has passed. Pick a new one first.');
    // Each part is skipped when it is already there, so a second press only finishes what failed.
    if (!copy) await onKeep({ kind: sieveKind(round), text, prompt: sieveContext(round), game: SIEVE_GAME, source: sieveSource(round), round: packed });
    if (!closed) await onKeep(againDraft({ id: round.after!, source: sieveSource(round) }));
    if (both && !round.wrote) await give();
  }, 'This could not be saved. Your round is still here.');
  return <section aria-label={forecast ? 'What you’ll seal' : 'What you’ll keep'} data-spot="keep" tabIndex={-1} className="noesis-forge__settle">
    {saved ? <>
      <blockquote className="noesis-sieve__paper" data-sealed={forecast || undefined}>{copy!.text}</blockquote>
      <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">{forecast ? `Sealed, and kept on your shelf. The sieve will have it ready on ${dayWords(round.by)}.` : 'Kept on your shelf.'}{round.wrote ? ` This Position now says ${round.now}%${grounds && left ? ', and what stayed is in its grounds' : ''}.` : ''}</p>
      {onSavePosition && !round.wrote && <div className="noesis-forge__recheck"><p>{positionNow === round.now ? 'The reason isn’t on this Position yet.' : `This Position still says ${positionNow}%.`}</p>{left > 0 && <Grounds checked={grounds} onChange={setGrounds} />}<Button type="button" size="sm" className="min-h-11" disabled={busy} onClick={() => void run(give, 'The Position could not be saved. Your round is still kept.')}>{positionNow === round.now ? 'Add it to the Position' : `Change it to ${round.now}%`}</Button></div>}
      {more}
    </> : <>
      <label className="noesis-sieve__slip" data-keep><b>{forecast ? 'What you’ll seal' : 'What you’ll keep'}</b><Textarea ref={slip} rows={2} maxLength={SIEVE_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />{credit && <small>{credit}</small>}</label>
      {(outdated || (edit && !line.trim())) && <div className="noesis-forge__recheck"><p>{line.trim() ? 'The round changed after you edited this.' : 'There’s nothing here to keep.'}</p><Button type="button" size="sm" className="min-h-11" onClick={() => onChange({ ...round, edit: undefined })}>Write a fresh one</Button></div>}
      {arrived && <div className="noesis-forge__recheck"><p>This Experiment has a result now: {result} A number for that would be looking back, so it can’t be sealed.</p><Button type="button" size="sm" className="min-h-11" onClick={() => onChange({ ...round, known: result })}>My forecast is about the next run</Button></div>}
      {late && <div className="noesis-forge__recheck"><div className="grid gap-3"><p>{dayWords(round.by)} has passed. If you already know how it went, don’t seal this one. If you don’t, pick a new day.</p><DayPicker id="sieve-new-day" label="I’ll look on…" value={newDay} onChange={(by) => { setNewDay(by); if (isDay(by) && by >= dayFrom(0)) onChange({ ...round, by }); }} /></div></div>}
      {onSavePosition && <><label className="noesis-forge__choice"><input type="checkbox" checked={both} onChange={(event) => setBoth(event.target.checked)} /><span>{positionNow === round.now ? 'Also put this reason on the Position' : `Also change this Position from ${positionNow}% to ${round.now}%, with this reason`}{oldReason ? '. The reason it has now moves into its history' : ''}</span></label>{both && left > 0 && <Grounds checked={grounds} onChange={setGrounds} />}</>}
      <Button type="button" className="min-h-11 w-fit" disabled={!text || busy || late || arrived} onClick={() => void save()}>{busy ? 'Saving…' : forecast ? 'Seal it' : 'Keep it on my shelf'}</Button>
      {round.use === 'shelf' && more}
    </>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
const Grounds = ({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) => <label className="noesis-forge__choice"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span>Add what stayed in the sieve to its grounds too</span></label>;
