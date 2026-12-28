'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AddLine, AskNoesis, BoardNote, longDate, ORIGIN, recordPath, RecordPicker, Reword, Tray, useDraft } from '@/components/Exercises/forge-parts';
import { Ring, Trace, type Stop } from '@/components/Exercises/LoopStage';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import { clip, ROUND_TEXT_LIMIT, roundRecords, whose, type BoardReply } from '@/lib/instrument-round';
import {
  KIND_WORDS, LOOP_ASKS, LOOP_DAY_LIMIT, LOOP_GAME, LOOP_LINE_LIMIT, LOOP_STEP_LIMIT, RIVAL, TURNED,
  addDay, addStep, asideDraft, backTo, beltsOff, beltsReady, chainWords, checked, dayLabel, dayPassed, daysReady, drawAgain, drawnKind, dropDay, dropStep, earlierLoops, emptyLoop, laterDraft, loopAskWaits, loopContext, loopDue, loopEnvelope, loopFindingKind, loopFromRecord, loopLine, loopMove, loopShelfRound, loopSource, loopTrace,
  isMissing, logDays, markDay, moveStep, nextLoopShelf, packLoop, putDayBack, putWordsBack, readLoop, readLoopReplies, reading, readingWords, ringReady, sameAnswers, setAside, setDay, setStep, settle, shelfLoop, storyKind, takeIdea, tally, turnedDraft, turnedNote, turnedOf, waitingLoops, writeIn,
  type LoopAsk, type LoopFacts, type LoopRound, type Turned,
} from '@/lib/loop-round';
import { LOOP_SHELF, type LoopBeltRound } from '@/lib/loop-shelf';
import { localDateKey } from '@/lib/calendar';
import { motionResponds } from '@/lib/motion';
import { practiceCalendarDate } from '@/lib/practice-state';
import { PIECE_RECORD_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import type { RoomFinding } from '@/lib/room-findings';
import type { RoomFindingDraft } from '@/lib/use-room-findings';
import { dayFrom, dayWords, isDay } from '@/lib/sieve-round';
import type { AiSettings } from '@/lib/types';

type Keep = (draft: RoomFindingDraft) => Promise<unknown>;
type Note = BoardReply & { ask: LoopAsk; id: string };
const DAYS = [{ label: 'In a week', days: 7 }, { label: 'In a month', days: 30 }, { label: 'In three months', days: 91 }];
const SAME_DAY = 'You already have that day. Reword it to add more.';
const short = (text: string) => text.length > 46 ? `${text.slice(0, 45).trimEnd()}…` : text;

/**
 * The Loop, played with something that keeps happening to you. Lay out the
 * days, join up what you think keeps it going, send each day round, and pick
 * one place to break it.
 */
export function LoopBoard({ records, bare, facts, findings, findingsLoading, onKeep, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[]; /** Items with nothing written on them yet. */ bare: PieceRecord[];
  /** The dated entries each saved item holds. */ facts: Record<string, LoopFacts>;
  findings: RoomFinding[]; findingsLoading?: boolean; onKeep: Keep;
  aiSettings?: AiSettings; reviewMode: boolean; /** Opens on this saved item. */ startWith?: string; storageKey: string | null;
}) {
  const id = useId(), path = recordPath(reviewMode), everything = [...records, ...bare];
  const fromItem = (record: PieceRecord) => loopFromRecord(record, facts[record.key]);
  const home = startWith ? everything.find((record) => record.key === startWith) : undefined;
  const leftKey = storageKey && `${storageKey}:left`, shelfKey = storageKey && `${storageKey}:shelf`;
  const [round, setRound] = useState<LoopRound | null>(() => { const last = storageKey ? readLoop(readBrowserPreference(storageKey, 'sessionStorage')) : null; return last && !last.saved ? last : home ? fromItem(home) : null; });
  const [left, setLeft] = useState<LoopRound | null>(() => leftKey ? readLoop(readBrowserPreference(leftKey, 'sessionStorage')) : null);
  const [played, setPlayed] = useState<string[]>(() => { try { const list: unknown = JSON.parse((shelfKey && readBrowserPreference(shelfKey)) || '[]'); return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []; } catch { return []; } });
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  const [rewording, setRewording] = useState('');
  const [day, setDayShown] = useState(0);
  const [turn, setTurn] = useState<number | null>(null);
  /** How far the crate has got towards the place they mean to break it. */
  const [ran, setRan] = useState(-1);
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
    target.scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : 'nearest', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  useEffect(() => { if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage'); }, [round, storageKey]);
  useEffect(() => { if (leftKey) writeBrowserPreference(leftKey, left ? JSON.stringify(left) : '', 'sessionStorage'); }, [left, leftKey]);
  const markSaved = useCallback(() => setRound((now) => now && !now.saved ? { ...now, saved: true } : now), []);
  // The crate goes round one stop at a time.
  const stops = round?.belts.length ?? 0, turning = turn !== null;
  useEffect(() => {
    if (turn === null) return;
    const timer = window.setTimeout(() => {
      if (turn < stops - 1) { setTurn(turn + 1); return; }
      setTurn(null); setRound((now) => now && { ...now, turned: true }); setNext({ spot: 'head' });
    }, motionResponds() ? 1100 : 0);
    return () => window.clearTimeout(timer);
  }, [turn, stops]);

  const breakAt = round?.use && loopMove(round) === 'keep' ? breakLink(round) : -1;
  useEffect(() => {
    if (ran >= breakAt) return;
    const timer = window.setTimeout(() => setRan(ran + 1), motionResponds() ? 950 : 0);
    return () => window.clearTimeout(timer);
  }, [ran, breakAt]);

  const itemKey = round?.source ? `${round.source.type}:${round.source.id}` : '';
  const item = records.find((record) => record.key === itemKey), tray = records.find((record) => record.key === trayKey) ?? item;
  const change = (now: LoopRound) => setRound(now);
  const worked = (one: LoopRound) => !one.saved && (one.use === 'shelf' ? Boolean(one.guess || one.steps.length || Object.keys(one.marks).length) : Boolean(one.steps.length || one.change.trim() || one.days.some((entry) => entry.from === 'you') || (one.pattern.trim() && one.patternFrom !== 'record')));
  const begin = (now: LoopRound | null) => {
    if (round && worked(round)) setLeft(round);
    setRound(now); setNotes([]); setSaid(''); setTrayKey(''); setRewording(''); setDayShown(0); setTurn(null); setRan(-1);
    if (now?.shelf && !played.includes(now.shelf)) { const list = [...played, now.shelf]; setPlayed(list); if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list)); }
    if (now) go('head');
  };
  const undo = () => { if (!left) return; const back = left; setLeft(round && worked(round) ? round : null); setRound(back); setNotes([]); setRewording(''); setSaid('Your round is back.'); go('head'); };
  const move = (now: LoopRound, words = '') => { change(now); setSaid(words); setRewording(''); setDayShown(0); setRan(-1); go('head'); };
  const step = round ? loopMove(round) : 'pattern';
  const join = (text: string, from: LoopRound['steps'][number]['from']) => {
    if (!round) return false;
    const now = addStep(round, text, from);
    if (now === round) { setSaid(round.steps.length >= LOOP_STEP_LIMIT ? 'Six stops is plenty.' : 'That one is already on the belt.'); return false; }
    change(now); setSaid(`Stop ${now.steps.length} is on the belt.`);
    return true;
  };
  const put = (entry: Pick<RecordPiece, 'role' | 'text'>, to: string) => {
    if (!round) return;
    if (to === 'pattern') { change({ ...round, pattern: clip(entry.text), patternFrom: 'record' }); go('pattern'); }
    else if (join(entry.text, 'record')) go('step');
  };
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    if (!round) return;
    if (dragged.startsWith('stop:')) { change(moveStep(round, dragged.slice(5), Number(target.slice(3)))); setSaid('Moved.'); return; }
    if (dragged.startsWith('loose:')) { const loose = round.stepsOut?.find((entry) => entry.id === dragged.slice(6)); if (loose) join(loose.text, loose.from); return; }
    const found = tray?.pieces.find((entry) => `tray:${entry.id}` === dragged);
    if (found) put(found, target.startsWith('at:') ? 'step' : target);
  }, (dragged, target) => dragged.startsWith('stop:') ? target.startsWith('at:') : step === 'pattern' ? target === 'pattern' : target === 'step' || target.startsWith('at:'));

  if (!round) return <Door id={id} draftKey={storageKey && `${storageKey}:typing`} records={everything} played={played} findings={findingsLoading ? [] : findings} facts={facts} onKeep={onKeep} onBegin={begin} onRecord={(record) => begin(fromItem(record))} onUndo={left ? undo : undefined} />;

  const shelf = loopShelfRound(round), source = loopSource(round);
  const earlier = findingsLoading || round.use === 'shelf' ? [] : earlierLoops(findings, round);
  const was = readLoop((findings.find((entry) => entry.id === round.after) ?? earlier.at(-1))?.round);
  const waiting = source && !findingsLoading && !round.saved && !round.after ? waitingLoops(findings).filter((entry) => earlier.some((one) => one.id === entry.id)) : [];
  const top = <div className="noesis-forge__bar">
    <p className="noesis-eyebrow text-muted-foreground">{shelf ? `A made-up round: ${shelf.topic}` : round.source ? `${PIECE_RECORD_LABELS[round.source.type]}: ${round.source.title}` : 'Something of yours'}</p>
    <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? fromItem(home) : null)}>{home ? 'Start again' : round.saved ? 'Back to the start' : 'Bring something else'}</Button></div>
  </div>;
  const noteList = (...asks: LoopAsk[]) => notes.filter((note) => asks.includes(note.ask)).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    const field = shelf?.mode === 'belts' || round.saved ? null : note.ask === 'cause' && step === 'check' ? 'rival' as const : note.ask === 'track' && step === 'change' ? 'track' as const : null;
    return <BoardNote key={note.id} note={note} still={shown.current.has(note.id)} onDismiss={() => { done(); go('head'); }} useLabel={field === 'rival' ? 'Check this against the days' : 'Look for this'} onUse={field ? () => { change(takeIdea(round, field, note.text)); done(); go(field); } : undefined} />;
  });
  const askNoesis = aiSettings?.aiAssistanceEnabled && !round.saved && !turning && <AskNoesis key={`ask:${round.started}`} asks={LOOP_ASKS} own="ask" waits={(ask, stuck) => loopAskWaits(ask, round, stuck)}
    envelope={(ask, sent, question, depth) => loopEnvelope(ask, round, sent, question, depth)} read={readLoopReplies} records={itemKey ? roundRecords(itemKey, records, path) : []} aiSettings={aiSettings}
    onReplies={(ask, replies) => { setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]); setSaid({ cause: 'Noesis suggested another cause.', delay: 'Noesis pointed to a delay.', track: 'Noesis suggested what to look for.', ask: 'Noesis answered.' }[ask]); }} />;
  const placed: LoopAsk[] = step === 'check' ? ['cause'] : step === 'change' ? ['track'] : [];
  const shell = (body: ReactNode, after?: ReactNode, trayTarget?: { id: string; label: string }) => <div ref={root} className="noesis-forge noesis-belt" data-dragging={dragging || undefined}>
    {top}<p className="sr-only" role="status">{said}</p>
    {waiting.map((kept) => <Kept key={kept.id} draftKey={storageKey && `${storageKey}:came:${kept.id}`} kept={kept} findings={findings} facts={facts[itemKey]} onKeep={onKeep} onAgain={(now) => begin({ ...now, source: round.source, days: logDays(facts[itemKey]?.logs ?? [], isMissing(now.pattern)) })} />)}
    <div className="noesis-forge__cols"><div className="noesis-forge__main"><div className="noesis-forge__scene" data-step={step}>{body}{askNoesis}{noteList(...(['cause', 'delay', 'track', 'ask'] as LoopAsk[]).filter((ask) => !placed.includes(ask)))}</div>{after}</div>
      {trayTarget && (tray ? <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.pattern, ...round.steps.map((entry) => entry.text)]} targets={[trayTarget]} onAdd={put} />
        : records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>)}</div>
  </div>;
  const header = (title: string, hint?: ReactNode) => <header><h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{title}</h3>{hint && <p className="noesis-forge__hint">{hint}</p>}</header>;
  const keep = <Shelve key={round.started} round={round} findings={findings} onChange={change} onKeep={onKeep} onSaved={markSaved}
    more={<Button type="button" className="min-h-11 w-fit" onClick={() => begin(shelf ? shelfLoop(nextLoopShelf(played)) : null)}>{shelf ? 'Play another' : 'Bring something else'}</Button>} />;

  /* ---------- A belt round ---------- */
  if (shelf?.mode === 'belts') {
    const last = shelf.belts.length - 1, open = round.closes === false, off = beltsOff(round, shelf), kind = drawnKind(round, shelf);
    const on = turn ?? (round.turned ? open ? last - 1 : last : null);
    // Which way each wheel went, counting the crossed links behind it.
    const ways = shelf.wheels.map((_, index) => round.belts.slice(0, index).filter(Boolean).length % 2 === (shelf.down ? 0 : 1) ? 'down' as const : 'up' as const);
    const sent = on === null ? undefined : { at: on, way: round.belts.slice(0, on + 1).filter(Boolean).length % 2 === (shelf.down ? 0 : 1) ? 'down' as const : 'up' as const, moving: turning };
    const guessing = step === 'guess';
    return shell(<>
      {header(guessing ? shelf.ask : step === 'belts' ? 'Set each belt from the story' : step === 'turn' ? turning ? `${shelf.wheels[Math.min(turn, last)]}…` : `Now send one round. What does a bit ${shelf.down ? 'less' : 'more'} of the first do?` : kind === 'chain' ? 'It doesn’t come back' : sent?.way === (shelf.down ? 'down' : 'up') ? kind === 'feeds' ? 'It comes back the same way' : 'It comes back' : 'It comes back flipped',
        guessing ? 'Your own answer first. Nobody marks it.' : step === 'belts' ? 'More of one brings more, or less, of the next?' : undefined)}
      <p className="noesis-belt__slip">{shelf.setup}</p>
      {guessing ? <div className="noesis-belt__choices" role="group" aria-label={shelf.ask}>{shelf.choices.map((choice) => <button key={choice} type="button" onClick={() => move(settle({ ...round, guess: choice }, 'guess'), `You said: ${choice}.`)}>{choice}</button>)}</div> : <>
        <Ring key={turning ? 'on' : 'off'} label="The stops, in order" gaps={open ? [last] : []} slow={shelf.belts.flatMap((belt, index) => belt.slow ? [index] : [])} crate={sent}
          centre={step === 'after' ? <figure className="noesis-belt__shape"><Trace line={loopTrace(kind, shelf.down, Boolean(shelf.starter))} label={`The first wheel over time. ${KIND_WORDS[kind]}`} /><figcaption>{shelf.wheels[0]}, over time. {kind === 'feeds' ? 'With nothing but these links, it would never level off. In life, something else stops it.' : kind === 'chain' ? shelf.starter ? 'Each push comes from outside, then passes.' : 'One push, and then it’s over.' : 'Only the shape, if these links were all there was.'}</figcaption></figure> : <p className="noesis-belt__said">You said: {round.guess}</p>}
          stops={shelf.wheels.map((wheel, index): Stop => { const belt = shelf.belts[index], went = sent && (index <= sent.at || round.turned); return { id: `${index}`, props: { 'data-went': went ? ways[index] : undefined }, body: <>
            <b>{wheel}{went && <span className="noesis-belt__went">{ways[index] === 'up' ? 'more ↑' : 'less ↓'}</span>}</b>
            {step === 'belts' ? <fieldset><legend>{belt.more}</legend>{([[false, belt.up], [true, belt.down]] as [boolean, string][]).map(([less, words]) => <button key={words} type="button" aria-pressed={round.belts[index] === less && !(index === last && open)} onClick={() => change({ ...round, belts: round.belts.map((now, at) => at === index ? less : now), ...(index === last && { closes: true }) })}>{words}</button>)}
              {index === last && <button type="button" aria-pressed={open} onClick={() => change({ ...round, closes: false, belts: round.belts.map((now, at) => at === last ? null : now) })}>Neither. It ends here</button>}</fieldset>
              : <small>{index === last && open ? 'It ends here.' : `${belt.more} ${round.belts[index] ? belt.down : belt.up}${belt.slow ? ', weeks later' : ''}.`}</small>}</> }; })} />
        {step === 'belts' && <div className="grid gap-2">{beltsReady(round) && off.length > 0 && <p role="status" className="noesis-belt__ear">Read the story again for {off.map((index) => `stop ${index + 1}`).join(' and ')}. You can leave it, if you see it differently.</p>}
          <button type="button" className="noesis-forge__next" disabled={!beltsReady(round)} onClick={() => move(settle(round, 'belts'))}>The belts are set</button></div>}
        {step === 'turn' && !turning && <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" onClick={() => { setTurn(0); setSaid('The crate is going round.'); }}>Send it round</button><button type="button" className="noesis-belt__small" onClick={() => move(backTo2(round))}>Change a belt</button></div>}
        {step === 'after' && <><p className="noesis-belt__verdict">{KIND_WORDS[kind]}</p>
          {kind === 'chain' && shelf.starter && <p className="noesis-belt__ear">What starts it again: {shelf.starter}.</p>}
          {off.length > 0 && <p className="noesis-belt__ear">You set {off.map((index) => `stop ${index + 1}`).join(' and ')} differently from the story. With the story’s own links: {KIND_WORDS[storyKind(shelf)].charAt(0).toLowerCase() + KIND_WORDS[storyKind(shelf)].slice(1)}</p>}
          <aside className="noesis-belt__after"><b>What we’d say</b><p>{shelf.after}</p></aside>
          {!round.saved && <button type="button" className="noesis-belt__small" onClick={() => move(backTo2(round))}>Try a belt the other way</button>}</>}
      </>}
    </>, step === 'after' && keep);
  }

  /* ---------- Something that keeps happening ---------- */
  const sentence = <p className="noesis-belt__slip" data-pattern><b>{round.pattern}</b>{!round.saved && round.use === 'own' && <button type="button" className="noesis-belt__small" onClick={() => move(backTo(round, 'pattern'))}>Change</button>}</p>;
  const said2 = (words: string) => said === words && <p className="noesis-forge__hint">{words}</p>;
  if (step === 'pattern') return shell(<>
    {header('What keeps happening?', 'One thing you could say yes or no to on any day.')}
    <form className="noesis-belt__form" onSubmit={(event) => { event.preventDefault(); if (round.pattern.trim()) move(settle({ ...round, pattern: clip(round.pattern) }, 'pattern')); }}>
      <label {...zone('pattern')}>{round.patternFrom && round.patternFrom !== 'you' && round.pattern ? <small>{ORIGIN[round.patternFrom]}</small> : null}<Textarea rows={2} data-spot="pattern" aria-label="What keeps happening" maxLength={ROUND_TEXT_LIMIT} value={round.pattern} placeholder="I skip my walk at lunch." onChange={(event) => change({ ...round, pattern: event.target.value, patternFrom: 'you' })} /></label>
      <button type="submit" className="noesis-forge__next" disabled={!round.pattern.trim()}>That’s the pattern</button>
    </form>
  </>, undefined, { id: 'pattern', label: 'This keeps happening' });

  const happened = round.days.filter((entry) => entry.happened).length, quiet = round.days.filter((entry) => entry.happened === false).length;
  if (step === 'days') return shell(<>
    {header('When did it happen, and when didn’t it?', 'Notes from the day beat memory. The days it didn’t happen are what you’ll compare with.')}
    {sentence}
    {round.days.length > 0 && <ul className="noesis-belt__days">{round.days.map((entry) => <li key={entry.id} data-happened={entry.happened ?? undefined} data-spot={`day:${entry.id}`} tabIndex={-1}>
      {rewording === entry.id ? <Reword draftKey={storageKey && `${storageKey}:reword:${entry.id}`} text={entry.text} label="Change this day" onDone={(text) => { if (text) change(setDay(round, entry.id, { text: clip(text), from: 'you' })); setRewording(''); go(`day:${entry.id}`); }} /> : <>
        <b>{dayLabel(entry)}</b><p>{entry.text}</p>
        <div role="group" aria-label={`${dayLabel(entry)}: did it happen?`}><button type="button" aria-pressed={entry.happened === true} onClick={() => change(setDay(round, entry.id, { happened: true }))}>It happened</button><button type="button" aria-pressed={entry.happened === false} onClick={() => change(setDay(round, entry.id, { happened: false }))}>It didn’t</button></div>
        <div className="noesis-belt__tools"><button type="button" onClick={() => setRewording(entry.id)}>Reword</button><button type="button" onClick={() => { change(dropDay(round, entry.id)); setSaid('Taken out.'); go('newday'); }}>Take out</button></div></>}
    </li>)}</ul>}
    {round.before && <div className="noesis-belt__ear"><p>You’ve changed what keeps happening, so each day is asked again.</p><button type="button" className="noesis-belt__small" onClick={() => { change(sameAnswers(round)); setSaid('Your answers are back.'); go('head'); }}>My answers are still the same</button></div>}
    {round.daysOut?.map((entry) => <button key={entry.id} type="button" className="noesis-belt__small" onClick={() => { const now = putDayBack(round, entry.id); if (now === round) { setSaid(SAME_DAY); return; } change(now); go(`day:${entry.id}`); }}>Put back {dayLabel(entry)}: “{short(entry.text)}”</button>)}
    {round.days.length < LOOP_DAY_LIMIT ? <NewDay key={round.started} id={`${id}-new`} draftKey={storageKey && `${storageKey}:day:${round.started}`} onAdd={(entry) => { const now = addDay(round, { ...entry, from: 'you' }); if (now === round) { setSaid(SAME_DAY); return false; } change(now); setSaid('Added.'); return true; }} /> : <p className="noesis-forge__hint">Ten days is plenty. Take one out to add another.</p>}
    {said2(SAME_DAY)}
    <div className="grid gap-1"><button type="button" className="noesis-forge__next" disabled={!daysReady(round) || Boolean(rewording)} onClick={() => {
      // Half a day typed in is finished or cleared, never dropped.
      const typed = root.current?.querySelector<HTMLTextAreaElement>('[data-spot="newday"]');
      if (typed?.value.trim()) { setSaid('You have a day half written. Add it or clear it first.'); go('newday'); return; }
      move(settle(round, 'days'));
    }}>{round.days.length ? 'Those are the days' : 'I’ve no days to go on yet'}</button>
      {said2('You have a day half written. Add it or clear it first.')}
      {!daysReady(round) ? <p className="noesis-forge__hint">Say which days it happened first.</p> : happened > 0 && !quiet ? <p className="noesis-forge__hint">Can you add a day it didn’t happen? Without one, there’s nothing to compare.</p> : null}</div>
  </>);

  const cards = (body: (entry: LoopRound['steps'][number], index: number) => ReactNode, props?: (entry: LoopRound['steps'][number], index: number) => Stop['props']) => round.steps.map((entry, index): Stop => ({ id: entry.id, props: props?.(entry, index), body: <><b>{entry.text}{entry.from !== 'you' && round.use === 'own' && <small> {ORIGIN[entry.from]}</small>}</b>{body(entry, index)}</> }));
  const gaps = round.closes === false || (round.closes === null && round.steps.length > 1) ? [round.steps.length - 1] : [], slow = round.steps.flatMap((entry, index) => entry.slow ? [index] : []);
  if (step === 'ring') {
    const last = round.steps.at(-1);
    return shell(<>
      {header('What do you think keeps it going?', 'Your guess, one thing leading to the next. Put the first one on the belt.')}
      {sentence}
      {was && !round.steps.length && <button type="button" className="noesis-belt__small" onClick={() => { change({ ...round, steps: was.steps, closes: was.closes, starter: was.starter }); go('step'); }}>Start from the one you drew last time</button>}
      <div {...zone('step')} className="noesis-belt__yard">
        {round.steps.length === 1 && <ol className="noesis-belt__single"><li className="noesis-belt__stop"><span className="noesis-belt__no" aria-hidden="true">1</span><b>{round.steps[0].text}</b><div className="noesis-belt__tools"><button type="button" onClick={() => { change(dropStep(round, round.steps[0].id)); go('step'); }}>Take out</button></div></li></ol>}
        {round.steps.length > 1 && <Ring label="Your loop, in order" gaps={gaps} slow={slow} stops={cards((entry, index) => rewording === entry.id ? <Reword draftKey={storageKey && `${storageKey}:reword:${entry.id}`} text={entry.text} label="Change this stop" onDone={(text) => { if (text) { const now = setStep(round, entry.id, { text, from: whose({ text: entry.text, from: entry.from }, text) }); if (now === round) setSaid('That one is already on the belt.'); change(now); } setRewording(''); go(`stop:${entry.id}`); }} />
          : <div className="noesis-belt__tools">
            <button type="button" disabled={index === 0} aria-label={`Move “${short(entry.text)}” earlier`} onClick={() => { change(moveStep(round, entry.id, index - 1)); setSaid(`Now stop ${index}.`); go(`stop:${entry.id}`); }}>Earlier</button>
            <button type="button" disabled={index === round.steps.length - 1} aria-label={`Move “${short(entry.text)}” later`} onClick={() => { change(moveStep(round, entry.id, index + 1)); setSaid(`Now stop ${index + 2}.`); go(`stop:${entry.id}`); }}>Later</button>
            <details><summary>More<span className="sr-only"> for “{short(entry.text)}”</span></summary><button type="button" aria-pressed={Boolean(entry.slow)} onClick={() => change(setStep(round, entry.id, { slow: !entry.slow }))}>Takes a while to lead on</button><button type="button" onClick={() => setRewording(entry.id)}>Reword</button><button type="button" onClick={() => { change(dropStep(round, entry.id)); setSaid('Taken off the belt.'); go('step'); }}>Take out</button></details></div>,
        (entry, index) => ({ ...(rewording === entry.id ? {} : piece(`stop:${entry.id}`)), ...zone(`at:${index}`), 'data-spot': `stop:${entry.id}`, tabIndex: -1 }))} />}
        {round.steps.length < LOOP_STEP_LIMIT ? <AddLine spot="step" draftKey={storageKey && `${storageKey}:step:${round.started}`} label={round.steps.length ? 'What that leads to' : 'What comes first'} placeholder={round.steps.length ? 'I open chat over lunch' : 'Unanswered messages'} button={round.steps.length ? 'It leads to this' : 'Start here'} onAdd={(text) => join(text, 'you')} /> : <p className="noesis-forge__hint">Six stops is plenty.</p>}
        {said2('That one is already on the belt.')}
      </div>
      {Boolean(round.stepsOut?.length) && round.steps.length < LOOP_STEP_LIMIT && (shelf ? <ul className="noesis-belt__loose" aria-label="Pieces for this round">{round.stepsOut!.map((entry) => <li key={entry.id} {...piece(`loose:${entry.id}`)}><button type="button" onClick={() => { if (join(entry.text, entry.from)) go('step'); }}>{entry.text}</button></li>)}</ul>
        : round.stepsOut!.map((entry) => <button key={entry.id} type="button" className="noesis-belt__small" onClick={() => { if (join(entry.text, entry.from)) go('step'); }}>Put back “{short(entry.text)}”</button>))}
      {round.steps.length > 1 && last && <fieldset className="noesis-belt__choices" data-closes><legend>Does “{short(last.text)}” lead back to “{short(round.steps[0].text)}”?</legend>
        <button type="button" aria-pressed={round.closes === true} onClick={() => change({ ...round, closes: true })}>Yes, and round again</button><button type="button" aria-pressed={round.closes === false} onClick={() => change({ ...round, closes: false })}>No, something else starts it</button>
        {round.closes === false && <label>What starts it? (if you know)<Input maxLength={200} value={round.starter} placeholder="A busy Monday" onChange={(event) => change({ ...round, starter: event.target.value })} /></label>}</fieldset>}
      <button type="button" className="noesis-forge__next" disabled={!ringReady(round) || Boolean(rewording)} onClick={() => {
        const typed = root.current?.querySelector<HTMLInputElement>('[data-spot="step"]');
        if (typed?.value.trim()) { typed.form?.requestSubmit(); return; }
        move(settle(round, 'ring'));
      }}>{round.days.length ? 'Now try it on the days' : 'That’s my guess'}</button>
    </>, undefined, shelf ? undefined : { id: 'step', label: 'Put it on the belt' });
  }

  const at = round.days[Math.min(day, round.days.length - 1)];
  const lit = (key: string, words: string) => { const there = round.marks[key]?.[at!.id]; return <div className="noesis-belt__there" role="group" aria-label={`${dayLabel(at!)}: was “${short(words)}” there?`}><button type="button" aria-pressed={there === true} onClick={() => change(markDay(round, key, at!.id, true))}>There</button><button type="button" aria-pressed={there === false} onClick={() => change(markDay(round, key, at!.id, false))}>Not there</button></div>; };
  const rivalField = <div className="noesis-belt__rival"><label>What else could explain it?<Textarea rows={2} data-spot="rival" maxLength={ROUND_TEXT_LIMIT} value={round.rival ?? ''} placeholder="Something outside your loop, like meetings running over" onChange={(event) => change(writeIn(round, 'rival', event.target.value))} />{round.rivalFrom === 'noesis' && round.rival?.trim() && <small>Noesis’s idea. Check it like any other.</small>}</label>
    {round.swapped?.rival?.at(-1)?.text && <button type="button" className="noesis-belt__small" onClick={() => { change(putWordsBack(round, 'rival')); go('rival'); }}>Put back “{short(round.swapped.rival.at(-1)!.text!)}”</button>}
    {at && round.rival?.trim() && lit(RIVAL, round.rival)}{noteList('cause')}</div>;
  if (step === 'check') {
    const keys = checked(round), blank = (index: number) => keys.filter((key) => round.marks[key]?.[round.days[index].id] === undefined).length, final = day >= round.days.length - 1;
    return shell(<>
      {header(at ? `Send ${dayLabel(at)} round` : 'What else could explain it?', at ? 'At each stop: was it there that day? Skip any you can’t tell.' : 'You have no days yet, so your loop is only a guess. Name one rival now, and you’ll know what to look for.')}
      {sentence}
      {at && <><div className="noesis-belt__crates" role="group" aria-label="Pick a day">{round.days.map((entry, index) => <button key={entry.id} type="button" aria-pressed={entry === at} data-happened={entry.happened ?? undefined} onClick={() => { setDayShown(index); go('head'); }}>{dayLabel(entry)}<small>{blank(index) ? `${blank(index)} to go` : 'done'}</small></button>)}</div>
        <Ring key={at.id} label="Your loop, in order" gaps={gaps} slow={slow} crate={{ at: Math.min(round.steps.filter((entry) => round.marks[entry.id]?.[at.id] !== undefined).length - 1, round.steps.length - (gaps.length ? 2 : 1)) }} stops={cards((entry) => lit(entry.id, entry.text), (entry) => { const there = round.marks[entry.id]?.[at.id]; return { 'data-lit': there === undefined ? undefined : there }; })}
          centre={<div className="noesis-belt__note" data-happened={at.happened ?? undefined}><span>{at.happened ? 'It happened' : 'It didn’t happen'}</span><p>{at.text}</p></div>} /></>}
      {rivalField}
      <div className="flex flex-wrap items-center gap-3">{at && !final ? <button type="button" className="noesis-forge__next" onClick={() => { setDayShown(day + 1); go('head'); }}>Next day</button>
        : <button type="button" className="noesis-forge__next" onClick={() => move(settle({ ...round, rival: round.rival?.trim() ? clip(round.rival) : null }, 'check'))}>{round.rival?.trim() ? at ? 'See what it adds up to' : 'On to one change' : 'I can’t think of another. Go on'}</button>}
        {at && !final && keys.length > 0 && round.days.every((_, index) => !blank(index)) && <button type="button" className="noesis-belt__small" onClick={() => move(settle({ ...round, rival: round.rival?.trim() ? clip(round.rival) : null }, 'check'))}>See what it adds up to</button>}
        <button type="button" className="noesis-belt__small" onClick={() => move(backTo(round, 'ring'))}>Move the stops</button></div>
    </>);
  }

  const dots = (key: string) => <span className="noesis-belt__dots" aria-hidden="true">{[true, false].map((side) => <span key={`${side}`} data-side={side}>{round.days.filter((entry) => entry.happened === side).map((entry) => <i key={entry.id} data-there={round.marks[key]?.[entry.id] ?? 'blank'} />)}</span>)}</span>;
  const picked = round.steps.findIndex((entry) => entry.id === round.cut), cutAt = breakLink(round);
  const results = <><Ring label="Your loop, and what the days say" gaps={gaps} slow={slow} cut={cutAt < 0 ? undefined : cutAt} crate={step === 'keep' && cutAt >= 0 ? { at: Math.min(ran, cutAt), moving: ran < cutAt, fell: ran >= cutAt } : undefined} stops={cards((entry) => <>{round.days.length > 0 && <>{dots(entry.id)}<small>{readingWords(tally(round, entry.id))}</small></>}
    {step === 'change' && <button type="button" className="noesis-belt__pick" aria-pressed={round.cut === entry.id} onClick={() => change({ ...round, cut: round.cut === entry.id ? null : entry.id })}>{round.cut === entry.id ? 'I’ll change this one' : 'Change this one'}</button>}</>, (entry) => ({ 'data-lit': round.days.length ? ({ missing: false, fits: true } as Record<string, boolean>)[reading(tally(round, entry.id))] : undefined }))} />
    {round.rival?.trim() && <div className="noesis-belt__other"><span>Or it could be{round.rivalFrom === 'noesis' ? ' (Noesis’s idea)' : ''}</span><b>{round.rival}</b>{round.days.length > 0 && <>{dots(RIVAL)}<small>{readingWords(tally(round, RIVAL))}</small></>}</div>}
    {round.days.length > 0 && <p className="noesis-belt__key"><span><i data-there="true" />there</span><span><i data-there="false" />not there</span><span><i data-there="blank" />can’t tell</span><span>Top row: days it happened. Bottom row: days it didn’t.</span></p>}</>;
  if (step === 'change') return shell(<>
    {header('Pick one place to break it', round.days.length ? 'Days can rule something out. They can’t prove what causes it, so try one small change and see.' : 'Try one small change and see.')}
    {sentence}{results}
    <div className="noesis-belt__paper">
      <label>One small change to try<Textarea rows={2} data-spot="change" maxLength={ROUND_TEXT_LIMIT} value={round.change} placeholder="Walk before I open chat" onChange={(event) => change({ ...round, change: event.target.value })} />{picked < 0 && round.rival?.trim() && <small>It can be about the other explanation too.</small>}</label>
      {shelf ? <p>In your own life, you’d now pick what to look for next time, and a day to look.</p> : <>
        <label>What will you look for next time?<Textarea rows={2} data-spot="track" maxLength={ROUND_TEXT_LIMIT} value={round.track} placeholder="Whether a meeting ran over, even on days I walk" onChange={(event) => change(writeIn(round, 'track', event.target.value))} />{round.trackFrom === 'noesis' && round.track.trim() && <small>From Noesis</small>}</label>
        {round.swapped?.track?.at(-1)?.text && <button type="button" className="noesis-belt__small" onClick={() => { change(putWordsBack(round, 'track')); go('track'); }}>Put back “{short(round.swapped.track.at(-1)!.text!)}”</button>}
        {noteList('track')}
        {(round.after || earlier.length > 0) && <label>What’s different in your life since last time? (if anything)<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.since} placeholder="New job, no Monday meeting" onChange={(event) => change({ ...round, since: event.target.value })} /></label>}
        <DayPicker id={`${id}-by`} value={round.by} onChange={(by) => change({ ...round, by })} /></>}
    </div>
    <div className="grid gap-1"><div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" disabled={!round.change.trim() || dayPassed(round, dayFrom(-1))} onClick={() => move(settle(round, 'change'))}>That’s what I’ll try</button>
      {round.days.length > 0 && <button type="button" className="noesis-belt__small" onClick={() => move(backTo(round, 'check'))}>Go over the days again</button>}<button type="button" className="noesis-belt__small" onClick={() => move(backTo(round, 'ring'))}>Move the stops</button></div>
      {dayPassed(round, dayFrom(-1)) && <p className="noesis-forge__hint">That day has passed. Pick one still to come.</p>}{!round.change.trim() && <p className="noesis-forge__hint">Write one small change first.</p>}</div>
  </>);

  return shell(<>
    {header(round.saved ? 'Kept' : shelf ? 'What this week can tell you' : 'Here’s your loop for now', round.saved ? undefined : cutAt >= 0 ? 'If your guess is right, this is where it would stop. You’ll find out by trying it.' : 'You’ll find out by trying it.')}
    {sentence}{results}
    {shelf && <aside className="noesis-belt__after"><b>What we’d say</b><p>{shelf.after}</p></aside>}
    {!shelf && was && <ThenNow then={was} now={round} on={findings.find((entry) => entry.id === round.after)?.dateCreated ?? earlier.at(-1)?.dateCreated} />}
    {cutAt >= 0 && motionResponds() && <button type="button" className="noesis-belt__small" disabled={ran < cutAt} onClick={() => setRan(-1)}>Send it round again</button>}
    {!round.saved && <button type="button" className="noesis-belt__small" onClick={() => move(backTo(round, 'change'))}>Change what I’ll try</button>}
  </>, keep);
}

/** Where the belt breaks: after the stop they'd change, or before it when it's the end of a chain and nothing follows. */
const breakLink = (round: LoopRound) => { const at = round.steps.findIndex((entry) => entry.id === round.cut); return round.closes === false && at === round.steps.length - 1 ? at - 1 : at; };
const backTo2 = (round: LoopRound): LoopRound => ({ ...round, turned: false, done: round.done.filter((entry) => entry !== 'belts') });

/** The old map beside the new one. It points out what moved, and leaves the meaning to them. */
function ThenNow({ then, now, on }: { then: LoopRound; now: LoopRound; on?: string }) {
  const count = (round: LoopRound) => round.days.length ? `It happened on ${round.days.filter((entry) => entry.happened).length} of the ${round.days.length} days you laid out.` : 'No days laid out.';
  return <section className="noesis-belt__then" aria-label="Last time and now"><div><b>{longDate(on)}</b><p>{chainWords(then)}</p>{then.rival?.trim() && <p>Or: {then.rival}</p>}<small>{count(then)}</small></div>
    <div><b>Now</b><p>{chainWords(now)}</p>{now.rival?.trim() && <p>Or: {now.rival}</p>}<small>{count(now)}</small>{now.since.trim() && <p>What’s different: {now.since}</p>}</div></section>;
}

function DayPicker({ id, value, onChange }: { id: string; value: string; onChange: (day: string) => void }) {
  return <div className="noesis-belt__date"><label htmlFor={id}>I’ll look again on… (if you like)</label><Input id={id} type="date" min={dayFrom(1)} value={value} onChange={(event) => onChange(event.target.value)} />
    <div role="group" aria-label="Pick a day">{DAYS.map(({ label, days }) => { const day = dayFrom(days); return <button key={label} type="button" aria-pressed={value === day} onClick={() => onChange(value === day ? '' : day)}>{label}</button>; })}</div></div>;
}

function NewDay({ id, draftKey, onAdd }: { id: string; draftKey: string | null; onAdd: (day: { label: string; text: string; happened: boolean }) => boolean }) {
  const [text, setText] = useDraft(draftKey);
  const [date, setDate] = useDraft(draftKey && `${draftKey}:date`);
  const field = useRef<HTMLTextAreaElement>(null);
  const add = (happened: boolean) => { if (text.trim() && isDay(date) && date <= dayFrom(0) && onAdd({ label: date, text, happened })) { setText(''); setDate(''); field.current?.focus(); } };
  const ready = Boolean(text.trim()) && isDay(date) && date <= dayFrom(0);
  return <form className="noesis-belt__newday" onSubmit={(event: FormEvent) => event.preventDefault()} aria-label="Add a day">
    <label>What was going on that day?<Textarea ref={field} rows={2} data-spot="newday" maxLength={ROUND_TEXT_LIMIT} value={text} placeholder="Meeting ran to 1:15, ate at my desk" onChange={(event) => setText(event.target.value)} /></label>
    <div className="noesis-belt__date"><label htmlFor={`${id}-date`}>Which day?</label><Input id={`${id}-date`} type="date" max={dayFrom(0)} value={date} onChange={(event) => setDate(event.target.value)} /><div role="group" aria-label="Pick a day">{[0, 1, 2, 3].map((back) => { const day = dayFrom(-back); return <button key={back} type="button" aria-pressed={date === day} onClick={() => setDate(day)}>{back === 0 ? 'Today' : back === 1 ? 'Yesterday' : dayLabel({ label: day })}</button>; })}</div></div>
    <div className="flex flex-wrap gap-2"><button type="button" className="noesis-belt__yes" disabled={!ready} onClick={() => add(true)}>Add: it happened</button><button type="button" className="noesis-belt__no-day" disabled={!ready} onClick={() => add(false)}>Add: it didn’t</button>{text.trim() && <button type="button" className="noesis-belt__small" onClick={() => { setText(''); field.current?.focus(); }}>Clear</button>}</div>
    {!ready && (text.trim() || date) && <p role="status" className="noesis-forge__hint">{!text.trim() ? 'Say what was going on.' : !isDay(date) ? 'Pick which day it was.' : 'That day hasn’t come yet. Pick one that has.'}</p>}
  </form>;
}

function Door({ id, draftKey, records, played, findings, facts, onKeep, onBegin, onRecord, onUndo }: {
  id: string; draftKey: string | null; records: PieceRecord[]; played: string[]; findings: RoomFinding[]; facts: Record<string, LoopFacts>; onKeep: Keep;
  onBegin: (round: LoopRound) => void; onRecord: (record: PieceRecord) => void; onUndo?: () => void;
}) {
  const [pattern, setPattern] = useDraft(draftKey);
  const [opened, setOpened] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const door = useRef<HTMLDivElement>(null);
  const today = dayFrom(0), open = waitingLoops(findings), due = open.filter((kept) => loopDue(findings, kept) <= today);
  const looked = findings.filter((entry) => entry.game === LOOP_GAME && !entry.answers && turnedOf(findings, entry));
  const kept = findings.find((finding) => finding.id === opened), offer = nextLoopShelf([...played, ...skipped]);
  const home = (one: RoomFinding) => one.source && records.find((record) => record.type === one.source!.type && record.id === one.source!.id);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; (door.current?.querySelector<HTMLElement>('.noesis-forge__medal[data-due]') ?? door.current?.querySelector<HTMLElement>('textarea'))?.focus({ preventScroll: true }); } }, []);
  const medal = (entry: RoomFinding, words: string, ready = false) => <li key={entry.id}><button type="button" className="noesis-forge__medal" data-due={ready || undefined} aria-expanded={opened === entry.id} onClick={() => setOpened(opened === entry.id ? null : entry.id)}><span>{words}</span>{readLoop(entry.round)!.pattern}</button></li>;
  return <div ref={door} className="noesis-forge noesis-belt noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    {open.length > 0 && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}><h3 id={`${id}-waiting`} className="noesis-forge__ask">{due.length ? 'Time to look again' : 'Still going round'}</h3>
      <ul>{open.map((entry) => { const day = loopDue(findings, entry), ready = day <= today; return medal(entry, ready ? 'Did it come back?' : `Look on ${dayWords(day)}`, ready); })}</ul></section>}
    {kept && <div className="noesis-forge__wide"><Kept key={kept.id} draftKey={draftKey && `${draftKey}:came:${kept.id}`} kept={kept} findings={findings} facts={home(kept) ? facts[home(kept)!.key] : undefined} onKeep={onKeep} onClose={() => setOpened(null)} onAgain={(now) => { const from = home(kept); onBegin({ ...now, ...(from && { source: { type: from.type, id: from.id, title: from.title }, days: logDays(facts[from.key]?.logs ?? [], isMissing(now.pattern)) }) }); }} /></div>}
    <form className="noesis-forge__scene" onSubmit={(event) => { event.preventDefault(); if (pattern.trim()) { setPattern(''); onBegin(emptyLoop(pattern)); } }}>
      <h3 className="noesis-forge__ask">What keeps happening?</h3>
      <p className="noesis-forge__hint">Draw what you think keeps it going, try it on real days, then pick one place to break it.</p>
      <Ring label="A loop" crate={{ at: 3 }} stops={['Unanswered messages', 'Chat over lunch', 'No break', 'A rushed afternoon'].map((text) => ({ id: text, body: <b>{text}</b> }))} />
      <div className="noesis-belt__form"><label><span className="sr-only">What keeps happening</span><Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={pattern} placeholder="I skip my walk at lunch." onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} onChange={(event) => setPattern(event.target.value)} /></label></div>
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!pattern.trim()}>Look into it</Button>
    </form>
    <div className="noesis-forge__shelfside">
      {records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or start from something you saved" records={records} value="" onPick={(key) => { const found = records.find((record) => record.key === key); if (found) onRecord(found); }} /><p className="noesis-forge__empty">A Practice brings its dated entries with it.</p></div>}
      <div className="grid gap-2"><button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfLoop(offer))}><span>Or play a made-up one</span>{offer.name}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= LOOP_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button></div>
    </div>
    {looked.length > 0 && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-looked`}><h3 id={`${id}-looked`} className="noesis-forge__ask">Ones you’ve looked at again</h3><ul>{looked.slice(0, 6).map((entry) => medal(entry, `${TURNED[turnedOf(findings, entry)!]} · ${longDate(entry.dateCreated)}`))}</ul></section>}
  </div>;
}

/** A loop kept earlier. It asks whether it came back, then offers to draw it again. */
export function Kept({ draftKey, kept, findings, facts, onKeep, onAgain, onClose }: { kept: RoomFinding; findings: readonly RoomFinding[]; facts?: LoopFacts; draftKey?: string | null; onKeep: Keep; onAgain: (round: LoopRound) => void; onClose?: () => void }) {
  const id = useId(), round = readLoop(kept.round), turned = turnedOf(findings, kept), day = loopDue(findings, kept), ready = Boolean(day) && day <= dayFrom(0), aside = setAside(findings, kept);
  const [pick, setPick] = useState<Turned | null>(null);
  const [note, setNote] = useDraft(draftKey);
  const [later, setLater] = useState('');
  const [fixing, setFixing] = useState(false);
  const [early, setEarly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [told, setTold] = useState('');
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => { head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: 'nearest', behavior: motionResponds() ? 'smooth' : 'auto' }); }, [turned, told, fixing, early, aside]);
  if (!round) return null;
  const save = async (draft: RoomFindingDraft, then: () => void) => { setBusy(true); setError(''); try { await onKeep(draft); then(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'That could not be saved. Try again.'); } finally { setBusy(false); } };
  // What the dated entries say since, when this came from a Practice.
  const drawn = localDateKey(new Date(kept.dateCreated || 0)), since = isMissing(round.pattern) ? (facts?.logs ?? []).filter((log) => practiceCalendarDate(log.date) > drawn) : [];
  const missed = since.filter((log) => !log.actionCompleted).length;
  const map = <><blockquote>{round.pattern}</blockquote><p>{chainWords(round)}</p>{round.rival?.trim() && <p>Or it could be: {round.rival}</p>}{round.change.trim() && <p>You meant to: {round.change}</p>}{round.track.trim() && <p>You meant to look for: {round.track}</p>}
    {since.length > 0 && <p>Since you drew this, you’ve logged {since.length === 1 ? 'one day' : `${since.length} days`} and missed {missed}.</p>}</>;
  const again = <Button type="button" size="sm" className="noesis-belt__open min-h-11 w-fit" onClick={() => { const now = drawAgain(kept); if (now) onAgain(now); }}>Draw it again with new days</Button>;
  const close = onClose && <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={onClose}>Close</Button>;
  if (aside) return <section className="noesis-forge__earlier noesis-belt__kept"><h3 ref={head} tabIndex={-1} className="noesis-forge__ask">Set aside. It won’t wait any more.</h3>{map}<div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" disabled={busy} onClick={() => void save(laterDraft(kept, day || dayFrom(7)), () => undefined)}>Put it back</Button>{close}</div>{error && <p role="alert">{error}</p>}</section>;
  if (turned && !fixing) return <section className="noesis-forge__earlier noesis-belt__kept" aria-labelledby={`${id}-head`}><h3 id={`${id}-head`} ref={head} tabIndex={-1} className="noesis-forge__ask">{TURNED[turned]}</h3><p className="text-sm">You drew this on {longDate(kept.dateCreated)}.</p>{map}{turnedNote(findings, kept) && <p>You said: {turnedNote(findings, kept)}</p>}
    <p>{{ back: 'So something in the drawing may be wrong, or the change didn’t reach it. Which stop would you move?', less: 'What was different on the days it stayed away?', gone: 'Worth asking what else changed. Your change is one possibility, not the only one.', untried: 'Then this can’t say anything about your guess yet. Would a smaller change be easier?' }[turned]}</p>
    <div className="flex flex-wrap gap-2">{again}<Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={() => { setFixing(true); setPick(turned); setNote(turnedNote(findings, kept)); }}>I need to correct this</Button>{close}</div></section>;
  const asking = ready || early || fixing;
  return <section className="noesis-forge__earlier noesis-belt__kept" aria-labelledby={`${id}-head`}><h3 id={`${id}-head`} ref={head} tabIndex={-1} className="noesis-forge__ask">{asking ? 'Did it come back?' : `You’ll look on ${dayWords(day)}`}</h3>{told && <p role="status">{told}</p>}
    <p className="text-sm">You drew this on {longDate(kept.dateCreated)}.</p>{map}
    {asking ? <><fieldset className="noesis-belt__choices"><legend className="sr-only">Did it come back?</legend>{(Object.keys(TURNED) as Turned[]).map((one) => <button key={one} type="button" aria-pressed={pick === one} onClick={() => setPick(one)}>{TURNED[one]}</button>)}</fieldset>
      {pick && <label className="grid gap-1.5 text-sm font-medium">What was different? (if you like)<Textarea rows={2} maxLength={400} value={note} onChange={(event) => setNote(event.target.value)} /></label>}
      <div className="flex flex-wrap gap-2"><Button type="button" className="noesis-belt__open min-h-11 w-fit" disabled={!pick || busy} onClick={() => pick && void save(turnedDraft(kept, pick, note), () => { setFixing(false); setNote(''); })}>{busy ? 'Saving…' : fixing ? 'Save this instead' : 'Keep this'}</Button>{fixing && <Button type="button" size="sm" variant="outline" className="min-h-11 w-fit" onClick={() => setFixing(false)}>Leave it as it was</Button>}</div></>
      : <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={() => setEarly(true)}>I can say already</Button>}
    {!fixing && <details><summary>{ready ? 'Too soon to say' : 'Something changed'}</summary><div className="grid gap-3 pt-2"><div className="flex flex-wrap gap-2">{again}<Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void save(asideDraft(kept), () => undefined)}>Set it aside</Button></div>
      <DayPicker id={`${id}-later`} value={later} onChange={setLater} /><Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" disabled={busy || !isDay(later) || later <= dayFrom(0)} onClick={() => void save(laterDraft(kept, later), () => { setTold(`You’ll look on ${dayWords(later)}.`); setEarly(false); setLater(''); })}>Change the day</Button></div></details>}
    {error && <p role="alert">{error}</p>}{close}
  </section>;
}

function Shelve({ round, findings, onChange, onKeep, onSaved, more }: { round: LoopRound; findings: readonly RoomFinding[]; onChange: (round: LoopRound) => void; onKeep: Keep; onSaved: () => void; more: ReactNode }) {
  const drafted = loopLine(round), { edit } = round, line = edit ? edit.text : drafted, outdated = edit && edit.from !== drafted;
  const credit = edit && ((round.rivalFrom === 'noesis' && round.rival?.trim()) || (round.trackFrom === 'noesis' && round.track.trim())) && !/Noesis/.test(line) ? 'With an idea from Noesis.' : '';
  const text = line.trim() && [line.trim(), credit].filter(Boolean).join(' '), packed = packLoop(round), late = dayPassed(round, dayFrom(-1));
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState(false);
  // A second press on Keep must not land on the button that takes its place.
  const [fresh, setFresh] = useState(false);
  useEffect(() => { if (!fresh) return; const timer = window.setTimeout(() => setFresh(false), 700); return () => window.clearTimeout(timer); }, [fresh]);
  const [error, setError] = useState('');
  const slip = useRef<HTMLTextAreaElement>(null), done = useRef<HTMLParagraphElement>(null);
  // What is on the shelf decides this, not a memory of having pressed the button.
  const copy = findings.find((finding) => finding.game === LOOP_GAME && finding.round === packed), saved = !busy && Boolean(copy);
  useEffect(() => { if (saved && !round.saved) onSaved(); }, [saved, round.saved, onSaved]);
  useEffect(() => { const box = slip.current; if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; } }, [line]);
  useEffect(() => { if (saved && pressed) done.current?.focus(); }, [saved, pressed]);
  const save = async () => { setBusy(true); setError(''); setPressed(true); setFresh(true); try { if (!copy) await onKeep({ kind: loopFindingKind(round), text, prompt: loopContext(round), game: LOOP_GAME, source: loopSource(round), round: packed }); } catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : 'This could not be saved. Your round is still here.'); } finally { setBusy(false); } };
  return <section aria-label="What you’ll keep" data-spot="keep" tabIndex={-1} className="noesis-forge__settle">{saved ? <>
    <blockquote className="noesis-belt__slip">{copy!.text}</blockquote><p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">Kept on your shelf.{round.use === 'own' && isDay(round.by) ? ` The loop will ask you about it on ${dayWords(round.by)}.` : ''}</p><fieldset disabled={fresh} className="contents">{more}</fieldset></> : <>
    <label className="noesis-belt__paper"><b>What you’ll keep</b><Textarea ref={slip} rows={2} maxLength={LOOP_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />{credit && <small>{credit}</small>}</label>
    {(outdated || (edit && !line.trim())) && <div className="noesis-forge__recheck"><p>{line.trim() ? 'The round changed after you edited this.' : 'There’s nothing here to keep.'}</p><Button type="button" size="sm" className="min-h-11" onClick={() => onChange({ ...round, edit: undefined })}>Write a fresh one</Button></div>}
    {late && <p>The day you picked has passed. Change what you’ll try, and pick a new one.</p>}
    <Button type="button" className="min-h-11 w-fit" disabled={!text || busy || late} onClick={() => void save()}>{busy ? 'Saving…' : 'Keep it on my shelf'}</Button>{round.use === 'shelf' && more}</>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
