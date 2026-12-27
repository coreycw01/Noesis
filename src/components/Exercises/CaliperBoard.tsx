'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AddLine, AskNoesis, BoardNote, LOOK_BY, longDate, ORIGIN, PieceText, recordPath, RecordPicker, Reword, Tray } from '@/components/Exercises/forge-parts';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import {
  CALIPER_ASKS, CALIPER_CASE_LIMIT, CALIPER_GAME, CALIPER_LINE_LIMIT, CONCEPT_CASE_LIMIT, WORD_RESULTS,
  allWordAnswers, asksOf, bare, besideClash, caliperAskWaits, caliperContext, caliperEnvelope, caliperFromConcept, caliperLine, caliperShelfRound, caliperSource, caliperStep, caliperVerdict, casesToFile, clashes, clashing, emptyCaliper, goWithWording,
  isMadeUpWord, isStale, judge, keepLooking, keepOverNewer, keptWord, keptWording, latestKept, lies, startsWithWord, sweep, takeNewer, toAsk, measure, measureAgain, moved, newCase, newerDefinition, nextCaliperShelf, packCaliper, readCaliper, readCaliperReplies, recase, restStay, reword, shelfCaliper, shelfReadings, waitingFor, waitingWords, wordingHistory,
  type CaliperAsk, type CaliperCase, type CaliperRound, type Side,
} from '@/lib/caliper-round';
import { CALIPER_SHELF } from '@/lib/caliper-shelf';
import { clip, fromRecord, lookByDay, lookByLine, ROUND_TEXT_LIMIT, roundRecords, whose, type BoardReply } from '@/lib/instrument-round';
import { motionResponds } from '@/lib/motion';
import type { PieceRecord } from '@/lib/record-pieces';
import { ROOM_FINDING_PROMPT_LIMIT, type RoomFinding } from '@/lib/room-findings';
import type { AiSettings, Concept } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

type Note = BoardReply & { id: string; ask: CaliperAsk };
const SIDES: readonly Side[] = ['in', 'out', 'edge'];
const MINE: Record<Side, string> = { in: 'It counts', out: 'It doesn’t', edge: 'I can’t tell' };
const SAYS: Record<Side, string> = { in: 'Lets it in', out: 'Keeps it out', edge: 'Doesn’t say' };
const YOU: Record<Side, string> = { in: 'You count it', out: 'You don’t count it', edge: 'You can’t tell' };
const WORDING: Record<Side, string> = { in: 'lets it in', out: 'keeps it out', edge: 'doesn’t say' };
const WAS: Record<Side, string> = { in: 'Was let in', out: 'Was kept out', edge: 'It didn’t say' };
const NOW: Record<Side, string> = { in: '. Now kept out', out: '. Now let in', edge: '. You’ll say where next' };
const LOOKS = [...LOOK_BY.slice(1), { label: 'In a year', days: 365 }];

/**
 * The Caliper, played with your own words. What you mean by a word goes on the
 * plate. Each case stands between the jaws or outside them: first where you
 * would put it, then where your wording puts it when it is read literally.
 */
export function CaliperBoard({ records, concepts, findings, findingsLoading, onKeep, onSaveConcept, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[];
  concepts: readonly Concept[];
  findings: RoomFinding[];
  findingsLoading?: boolean;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  /** Saves the wording, and the cases if asked, on the Concept the round came from. */
  onSaveConcept: (round: CaliperRound, withCases: boolean) => Promise<void>;
  aiSettings?: AiSettings;
  reviewMode: boolean;
  /** Opens on this Concept, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
}) {
  const id = useId();
  const home = startWith ? concepts.find((concept) => concept.id === startWith) : undefined;
  const [last] = useState(() => storageKey ? readCaliper(readBrowserPreference(storageKey, 'sessionStorage')) : null);
  const [round, setRound] = useState<CaliperRound | null>(() => last && !last.saved ? last : home ? caliperFromConcept(home) : null);
  const leftKey = storageKey && `${storageKey}:left`;
  const [left, setLeft] = useState<{ round: CaliperRound; notes: Note[] } | null>(() => {
    const before = last?.saved ? last : leftKey ? readCaliper(readBrowserPreference(leftKey, 'sessionStorage')) : null;
    return before && { round: before, notes: [] };
  });
  const [changing, setChanging] = useState('');
  const [editing, setEditing] = useState('');
  const [wordingOpen, setWordingOpen] = useState(false);
  const [gone, setGone] = useState<{ item: CaliperCase; at: number } | null>(null);
  const [skip, setSkip] = useState(0);
  const [asked, setAsked] = useState(false);
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  const due = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const box = plate.current; if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; } }, [round?.wording, round?.word]);
  const [next, setNext] = useState<{ spot: string; near?: boolean } | null>(null);
  const go = (spot: string, near = false) => setNext({ spot, near });
  useEffect(() => {
    const target = next && root.current?.querySelector<HTMLElement>(`[data-spot="${CSS.escape(next.spot)}"]`);
    if (!target) return;
    target.focus({ preventScroll: true });
    if (target instanceof HTMLTextAreaElement) target.setSelectionRange(target.value.length, target.value.length);
    ((next.near && target.closest('.noesis-forge__piece')) || target).scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : next.near ? 'nearest' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  useEffect(() => {
    if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage');
  }, [round, storageKey]);
  useEffect(() => {
    if (leftKey) writeBrowserPreference(leftKey, left ? JSON.stringify(left.round) : '', 'sessionStorage');
  }, [left, leftKey]);
  useEffect(() => {
    if (!changing || editing) return;
    // Caught before the sheet hears it and closes.
    const key = (event: KeyboardEvent) => { if (event.key !== 'Escape') return; event.preventDefault(); event.stopPropagation(); setChanging(''); go(`change:${changing}`, true); };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [changing, editing]);
  const shelfKey = storageKey && `${storageKey}:shelf`;
  const [played, setPlayed] = useState<string[]>(() => {
    try { const list: unknown = JSON.parse((shelfKey && readBrowserPreference(shelfKey)) || '[]'); return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []; } catch { return []; }
  });

  const itemKey = round?.source ? `concept:${round.source.id}` : '';
  const item = records.find((record) => record.key === itemKey);
  const concept = concepts.find((entry) => entry.id === round?.source?.id);
  const tray = records.find((record) => record.key === trayKey) ?? item;
  // Once every case has been read against new words, the old places are shown for a
  // moment and then the cases cross over together, so the change can be seen.
  const [replay, setReplay] = useState(false);
  const crossing = useRef<Map<string, DOMRect> | null>(null);
  const timers = useRef<number[]>([]);
  const cards = () => [...root.current?.querySelectorAll<HTMLElement>('.noesis-gauge__tool [data-case]') ?? []];
  const watching = useRef<AbortController | null>(null);
  const stopReplay = () => { watching.current?.abort(); timers.current.forEach((timer) => window.clearTimeout(timer)); timers.current = []; setReplay(false); };
  useEffect(() => () => { watching.current?.abort(); timers.current.forEach((timer) => window.clearTimeout(timer)); }, []);
  useLayoutEffect(() => {
    const from = crossing.current;
    if (replay || !from) return;
    crossing.current = null;
    for (const element of cards()) {
      const was = from.get(element.dataset.case!), now = element.getBoundingClientRect();
      if (was) element.animate([{ transform: `translate(${was.left - now.left}px, ${was.top - now.top}px)`, zIndex: 3 }, { transform: 'none', zIndex: 3 }], { duration: 750, easing: 'cubic-bezier(.35, 1.25, .5, 1)' });
    }
  }, [replay]);
  const showMoves = (now: CaliperRound) => {
    if (!motionResponds() || caliperStep(now) === 'measure' || !moved(now).length) return after(now);
    setReplay(true); go('tool');
    const later = (run: () => void, wait: number) => { const timer = window.setTimeout(run, wait); timers.current.push(timer); return timer; };
    later(() => { crossing.current = new Map(cards().map((element) => [element.dataset.case!, element.getBoundingClientRect()])); setReplay(false); }, 1100);
    // Only carry on for them if they have not already moved on themselves.
    const watch = new AbortController(), listen = { signal: watch.signal, capture: true, passive: true };
    watching.current = watch;
    for (const kind of ['wheel', 'touchmove', 'pointerdown']) window.addEventListener(kind, () => window.clearTimeout(carry), listen);
    window.addEventListener('keydown', stopReplay, listen);
    const carry = later(() => { watch.abort(); if (document.activeElement === root.current?.querySelector('[data-spot="tool"]')) after(now); }, 2700);
  };
  const change = (now: CaliperRound) => { stopReplay(); setRound({ ...now, saved: undefined }); };
  const worked = (one: CaliperRound) => { const from = concepts.find((entry) => entry.id === one.source?.id); return Boolean((from && packCaliper(one) !== packCaliper(caliperFromConcept(from))) || one.measuring || one.draft || one.cases.some((entry) => entry.from === 'you' || (entry.mine && entry.from !== 'record')) || (!one.source && one.wordingFrom !== 'example')); };
  const begin = (now: CaliperRound | null, toWaiting = false) => {
    stopReplay();
    if (round && worked(round)) setLeft({ round, notes });
    setAsked(!now && !toWaiting); setRound(now); setNotes([]); setGone(null); setChanging(''); setEditing(''); setWordingOpen(false); setSkip(0); setSaid(''); setTrayKey(''); due.current = null;
    if (now?.shelf && !played.includes(now.shelf)) {
      const list = [...played, now.shelf]; setPlayed(list);
      if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list));
    }
    if (now) go(now.wording ? 'head' : 'wording', true);
  };
  const undo = () => { if (!left) return; setRound(left.round); setNotes(left.notes); setLeft(round && worked(round) ? { round, notes } : null); setEditing(''); setChanging(''); setGone(null); setWordingOpen(false); setSaid('Your round is back.'); go('head', true); };

  /** Where the next move is, once this one is made. */
  const after = (now: CaliperRound) => {
    const loose = toAsk(now)[0];
    const step = caliperStep(now);
    if (loose) return go(`case:${loose.id}`, true);
    go(step === 'close' ? 'close' : step === 'keep' ? 'verdict' : step === 'fix' ? 'pair' : 'head', step === 'close');
  };
  const answer = (caseId: string, side: Side, which: 'mine' | 'says') => {
    if (!round) return;
    const now = which === 'mine' ? judge(round, caseId, side) : measure(round, caseId, side);
    const landed = now.cases.find((entry) => entry.id === caseId);
    change(now); setChanging(''); setSkip(0);
    setSaid(which === 'says' && landed && clashes(landed) ? `That doesn’t line up. ${YOU[landed.mine!]}, but your wording ${WORDING[side]}.` : '');
    if (which === 'says' && asksOf(round, round.cases.find((entry) => entry.id === caseId)!)) showMoves(now); else after(now);
  };
  const add = (text: string, from: CaliperCase['from']) => {
    if (!round) return false;
    if (round.cases.length >= CALIPER_CASE_LIMIT) { setSaid(`Keep it to ${CALIPER_CASE_LIMIT} cases. Take one away first.`); return false; }
    const entry = newCase(crypto.randomUUID(), text, from);
    if (round.cases.some((other) => other.text === entry.text)) { setSaid('That one is already here.'); return false; }
    const now = { ...round, left: undefined, cases: [...round.cases, entry] };
    change(now); setSaid(''); if (gone?.item.text === entry.text) setGone(null);
    if (now.cases.length > 2) after(now); else if (now.cases.length === 2) go(`case:${now.cases[0].id}`, true);
    return true;
  };
  const drop = (caseId: string) => {
    if (!round) return;
    const at = round.cases.findIndex((entry) => entry.id === caseId);
    const now = { ...round, left: undefined, cases: round.cases.filter((entry) => entry.id !== caseId) };
    setGone({ item: round.cases[at], at }); setChanging(''); setSaid('Taken away.'); change(now);
    if (now.cases.length > 1) after(now); else go('add', true);
  };
  const remeasure = () => {
    if (!round) return;
    const text = round.draft ?? round.wording;
    const now = reword(round, text, whose(round.ideas?.wording, text));
    change(now); setWordingOpen(false); setSkip(0);
    setSaid(now.wording === round.wording ? 'Those are the same words.' : 'New wording on the caliper.');
    after(now);
  };
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    const [kind, key] = [dragged.slice(0, dragged.indexOf(':')), dragged.slice(dragged.indexOf(':') + 1)];
    if (kind === 'case') { const entry = round?.cases.find((one) => one.id === key); return entry && answer(key, target as Side, round?.measuring && entry.mine ? 'says' : 'mine'); }
    const found = tray?.pieces.find((entry) => entry.id === key);
    if (found) add(fromRecord(found, '').text, 'record');
  }, (dragged, target) => target === 'hand' ? dragged.startsWith('tray:') : dragged.startsWith('case:') && SIDES.some((side) => side === target));

  if (!round) return <Bring id={id} records={records} concepts={concepts} asked={asked} played={played} onBegin={begin} onUndo={left ? undo : undefined} findings={findingsLoading ? [] : findings} onKeep={onKeep} />;

  const step = caliperStep(round);
  const source = caliperSource(round);
  // Looked up once a round, so a wording kept just now does not come straight back.
  if (source && !findingsLoading && due.current === null) due.current = waitingFor(findings, source)[0]?.id ?? '';
  const earlier = findings.find((finding) => finding.id === due.current);
  const past = findingsLoading ? [] : wordingHistory(findings, round);
  const waiting = home || findingsLoading ? 0 : waitingWords(findings).length;
  const shelf = caliperShelfRound(round);
  const loose = toAsk(round);
  const picked = round.picked ?? [];
  const asking = loose[0] && asksOf(round, loose[0]);
  const stale = round.cases.filter((entry) => isStale(round, entry));
  // New words are read against every case together, so what they move is seen together.
  const all = !round.swept && stale.length > 1 && stale.length === loose.length && stale.every((entry) => asksOf(round, entry) === 'says');
  const lift = all ? undefined : loose[0];
  const chosen = stale.filter((entry) => picked.includes(entry.id)).length;
  const settled = round.measuring && !loose.length;
  const reread = settled && round.cases.some((entry) => entry.before);
  const shifted = settled ? moved(round) : [];
  const clash = clashing(round);
  // Two clashes that are each other's opposite make one pair, not two.
  const pairs = clash.map((entry) => ({ facing: entry, beside: besideClash(round, entry) }))
    .filter(({ facing, beside }, index, all) => all.findIndex((other) => other.facing === facing || (other.facing === beside && other.beside === facing)) === index);
  const { facing, beside } = pairs[skip % Math.max(1, pairs.length)] ?? {};
  const newer = newerDefinition(concept, round);
  const placeable = round.cases.some((entry) => entry.mine !== 'edge');
  const held = new Set([...concept?.examples ?? [], ...concept?.counterexamples ?? [], ...concept?.edgeCases ?? []].map((entry) => entry.trim()).filter(Boolean));
  const here = round.cases.filter((entry) => held.has(entry.text)).length;
  // Only the case being asked about is lifted out; the rest stay put, so a new wording is seen to move them.
  const lying = (side: Side) => round.cases.filter((entry) => entry !== lift && ((replay && shifted.includes(entry) && entry.before) || lies(round, entry)) === side);
  const old = replay || all;
  const letsIn = old ? 'Your old words let in' : 'Your wording lets in', keepsOut = old ? 'Your old words kept out' : 'Your wording keeps out';
  const count = lying('in').length;
  const word = `“${round.word}”`;
  const sentence = startsWithWord(round);
  const [head, hint] = {
    word: ['What’s the word?', 'The one you want to pin down.'],
    define: [`What do you mean by ${word}?`, 'Say it the way you’d say it to a friend. It can be wrong. That’s what the caliper is for.'],
    cases: [`Is this ${word}? Is that?`, 'Put down two or more real cases, some that count and some that nearly do.'],
    sort: [`Does it count as ${word}?`, 'Go by your gut. Don’t check it against your wording yet.'],
    close: ['Now close the caliper on your wording', 'You said what counts. Next, see whether your words say the same.'],
    measure: all ? ['Which cases move?', 'Read each one against the new words, and only the words.'] : ['Read only the words on the plate', 'Forget what you meant and be literal. If the plate said “no sugar”, an apple would be out.'],
    fix: [clash.length === 1 ? 'One case doesn’t line up' : `${clash.length} cases don’t line up`, 'Either your words are off, or you’ve changed your mind about the case.'],
    keep: [clash.length ? 'You’ve left a gap on purpose' : placeable ? 'Your words and your gut line up' : 'Nothing here to test the words with', placeable ? 'You can still change anything, or try it with fewer words.' : 'Add a case you’re sure about, one way or the other.'],
  }[step];

  const noteList = (ask: CaliperAsk) => notes.filter((note) => note.ask === ask).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    const text = note.text.slice(0, ROUND_TEXT_LIMIT);
    return <BoardNote key={note.id} note={note} onDismiss={done} useLabel={ask === 'case' ? 'Test this case' : 'Try these words'}
      onUse={ask === 'case' ? () => { if (add(text, 'noesis')) done(); }
        : ask === 'shorter' ? () => { change({ ...round, draft: text, ideas: { wording: { text, from: 'noesis' } } }); setWordingOpen(true); done(); go('draft'); } : undefined} />;
  });
  const card = (entry: CaliperCase) => {
    const asks = asksOf(round, entry);
    const open = changing === entry.id;
    const labels = asks === 'says' ? SAYS : MINE;
    const lifted = entry === lift;
    const off = !asks && round.measuring && clashes(entry);
    return <li key={entry.id} className="noesis-forge__piece" data-case={entry.id} data-from={entry.from} data-off={off || undefined} data-facing={(step === 'fix' && entry === facing) || undefined} data-moved={shifted.includes(entry) || undefined} data-waiting={(asks && !lifted) || undefined} {...piece(`case:${entry.id}`)}>
      {editing === entry.id ? <Reword label="Reword this case" text={entry.text} onDone={(text) => {
        setEditing('');
        const now = text === null ? round : recase(round, entry.id, text);
        if (now !== round) { change(now); setChanging(''); go(`case:${entry.id}`, true); } else go(`words:${entry.id}`, true);
      }} /> : <PieceText piece={entry} tag={entry.from === 'noesis' ? 'Example from Noesis' : entry.from === 'example' && shelf ? '' : undefined} />}
      {editing !== entry.id && <>
        {off && <p className="noesis-gauge__flag">{YOU[entry.mine!]}</p>}
        {!replay && shifted.includes(entry) && <p className="noesis-gauge__flag" data-tone="moved">Just moved here</p>}
        {asks && lifted && <div className="noesis-forge__moves noesis-gauge__asks" role="group" aria-label={`${asks === 'says' ? 'What your wording does with' : 'Whether it counts'}: “${entry.text}”`}>
          {SIDES.map((side, index) => <button key={side} type="button" data-spot={index ? undefined : `case:${entry.id}`} onClick={() => answer(entry.id, side, asks)}>{labels[side]}</button>)}
        </div>}
        {open && !asks && <>
          {(round.measuring ? ['mine', 'says'] as const : ['mine'] as const).map((which, row) => <div key={which} className="noesis-forge__moves noesis-gauge__asks" role="group" aria-label={`${which === 'says' ? 'What your wording does with' : 'Whether it counts'}: “${entry.text}”`}>
            <span>{which === 'says' ? 'Your wording' : 'You'}</span>
            {SIDES.map((side, index) => <button key={side} type="button" aria-pressed={entry[which] === side} data-spot={index || row ? undefined : `open:${entry.id}`} onClick={() => answer(entry.id, side, which)}>{(which === 'says' ? SAYS : MINE)[side]}</button>)}
          </div>)}
        </>}
        {(!asks || lifted || all) && <div className="noesis-forge__moves noesis-gauge__tools">
          {!asks && !open && <button type="button" className="noesis-gauge__lift" data-spot={`change:${entry.id}`} onClick={() => { stopReplay(); setChanging(entry.id); go(`open:${entry.id}`, true); }}>Change<span className="sr-only">: {entry.text}</span></button>}
          {(asks || open) && <>
            <button type="button" className="noesis-gauge__lift" data-spot={`words:${entry.id}`} onClick={() => setEditing(entry.id)}><Pencil className="size-3.5" aria-hidden="true" />Reword<span className="sr-only">: {entry.text}</span></button>
            <button type="button" className="noesis-gauge__lift" onClick={() => drop(entry.id)}><X className="size-3.5" aria-hidden="true" />Take away<span className="sr-only">: {entry.text}</span></button>
          </>}
          {open && !asks && <button type="button" className="noesis-gauge__lift" onClick={() => { setChanging(''); go(`change:${entry.id}`, true); }}>Leave it</button>}
        </div>}
      </>}
    </li>;
  };
  const pocket = (side: Side, title: string, empty: string) => { const list = lying(side); return <div className="noesis-gauge__side" data-side={side} data-empty={!list.length || undefined} {...zone(side)}>
    <h4>{title}</h4>{list.length ? <ul>{list.map(card)}</ul> : <p className="noesis-forge__empty">{empty}</p>}
  </div>; };
  // Under its own case, so there is never a doubt which one is meant.
  const giveWay = (entry: CaliperCase) => <button type="button" className="noesis-gauge__lift" onClick={() => { const now = goWithWording(round, entry.id); change(now); setSkip(0); setSaid(''); after(now); }}><span className="sr-only">“{entry.text}”: </span>{entry.says === 'in' ? 'It counts after all' : entry.says === 'out' ? 'It doesn’t count after all' : 'I can’t place it after all'}</button>;
  const rewording = (children?: ReactNode) => <Rewording key={`${round.wording}|${round.ideas?.wording?.text ?? ''}`} round={round} onDraft={(draft) => setRound({ ...round, draft })} onDone={remeasure}>{children}</Rewording>;

  return <div ref={root} className="noesis-forge noesis-gauge" data-dragging={dragging || undefined}>
    <div className="noesis-forge__bar">
      <p className="noesis-eyebrow text-muted-foreground">{round.source ? `Concept: ${round.source.title}` : shelf ? `A made-up round: ${shelf.topic}` : 'A word you brought'}</p>
      <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}{waiting > 0 && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => begin(null, true)}>{waiting === 1 ? '1 word to look at again' : `${waiting} words to look at again`}</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? caliperFromConcept(home) : null)}>{home ? 'Start again' : 'Bring another word'}</Button></div>
    </div>
    {earlier && <Earlier key={earlier.id} kept={earlier} findings={findings} onKeep={onKeep} concept={concept} onAgain={begin} />}
    {newer !== null && <div className="noesis-forge__recheck"><p>{newer ? `This Concept’s definition was changed after you started: “${newer}”` : 'This Concept’s definition was cleared after you started. Saving here will give it one again.'}</p><div className="flex flex-wrap gap-2">{newer && <Button type="button" size="sm" className="min-h-11" onClick={() => { const now = takeNewer(round, newer); change(now); setWordingOpen(false); setSaid('The newer definition is on the plate.'); after(now); }}>Use the newer one</Button>}<Button type="button" size="sm" className="min-h-11" onClick={() => { change(keepOverNewer(round, newer)); go('head', true); }}>{newer ? 'Stay with mine' : 'Go on with mine'}</Button></div></div>}
    {past.length > 1 && <details className="noesis-gauge__past"><summary>How your wording has changed</summary><ol>{past.map((entry, index) => <li key={index}><b>{entry.date ? longDate(entry.date) : entry.page ? 'Written on the Concept page' : 'Before that'}</b> {entry.text}</li>)}</ol></details>}
    <p className="sr-only" role="status">{said}</p>

    <div className="noesis-forge__cols"><div className="noesis-forge__main">
      <div className="noesis-forge__scene" data-step={step}>
        <header><h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{head}</h3><p className="noesis-forge__hint">{hint}</p></header>

        <div className="noesis-gauge__plate">
          <span>{sentence ? `My definition of ${word}` : `By ${word} I mean`}{round.wordingFrom && round.wordingFrom !== 'you' ? ` · ${ORIGIN[round.wordingFrom]}` : ''}</span>
          {round.measuring ? <p>{round.wording}</p>
            : <Textarea ref={plate} rows={1} maxLength={ROUND_TEXT_LIMIT} value={round.wording} data-spot="wording" aria-label={`What you mean by ${word}`} placeholder="A day when I do no work"
              onChange={(event) => change({ ...round, wording: event.target.value, first: round.held ? round.first : event.target.value, wordingFrom: whose(round.ideas?.wording, event.target.value) })} />}
          {round.measuring && step !== 'fix' && !wordingOpen && !loose.length && <button type="button" className="noesis-gauge__lift" onClick={() => { setWordingOpen(true); go('draft'); }}><Pencil className="size-3.5" aria-hidden="true" />Try other words</button>}
        </div>

        {step !== 'define' && <>
          {!round.measuring && held.size > CONCEPT_CASE_LIMIT && here < held.size && <p className="noesis-forge__hint">{here} of your {held.size} saved cases {here === 1 ? 'is' : 'are'} here. The others are under “Your saved words”.</p>}
          {reread && <p className="noesis-gauge__moved" data-none={!shifted.length || undefined}>{shifted.length
            ? <><b>{shifted.length === 1 ? 'That change moved 1 case.' : `That change moved ${shifted.length} cases.`}</b> {shifted.length === 1 ? `“${clip(shifted[0].text, 90)}”` : 'They’re marked on the caliper.'}</>
            : <><b>Nothing moved.</b> For these cases, the words you changed weren’t doing any work.</>}</p>}

          {step === 'fix' && facing && <section className="noesis-gauge__pair" aria-label="The case that doesn’t line up">
            {beside && <div className="noesis-gauge__two">
              {(facing.mine === 'in' ? [facing, beside] : [beside, facing]).map((entry) => <figure key={entry.id} data-side={entry.mine}><figcaption>{YOU[entry.mine!]}</figcaption><blockquote>{entry.text}</blockquote>{clashes(entry) && giveWay(entry)}</figure>)}
            </div>}
            {!beside && <><blockquote>{facing.text}</blockquote>{giveWay(facing)}</>}
            <p data-spot="pair" tabIndex={-1} className="noesis-gauge__q">{beside && beside.says === facing.says ? 'Your wording treats these two the same. You don’t. What’s the difference?' : beside && clashes(beside) ? 'Your wording has these two the wrong way round. What is it missing?' : beside ? 'What’s the difference that matters to you?' : `${YOU[facing.mine!]}, but your wording ${WORDING[facing.says!]}. What’s missing?`}</p>
            {rewording(<>
              {pairs.length > 1 && <Button type="button" variant="outline" className="min-h-11" onClick={() => setSkip(skip + 1)}>Show the next one</Button>}
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => { const now = { ...round, left: true }; change(now); after(now); }}>Leave it like this</Button>
            </>)}
          </section>}
          {step === 'keep' && wordingOpen && rewording(<Button type="button" variant="ghost" className="min-h-11" onClick={() => { const { draft: _, ...now } = round; setRound(now); setWordingOpen(false); go('verdict'); }}>Keep the words I have</Button>)}

          <div className="noesis-gauge__hand" {...zone('hand')}>
            {loose.length > 0 && <p className="noesis-gauge__mini" aria-hidden="true"><i style={{ width: `${1.2 + count * 1.1}rem` }} /><span>{count} in</span></p>}
            {all && <fieldset className="noesis-gauge__sweep"><legend>Tap every case that changes sides</legend>
              <div>{stale.map((entry, index) => <button key={entry.id} type="button" data-spot={index ? undefined : `case:${entry.id}`} aria-pressed={picked.includes(entry.id)} onClick={() => change({ ...round, picked: picked.includes(entry.id) ? picked.filter((one) => one !== entry.id) : [...picked, entry.id] })}><span>{entry.text}</span><small>{WAS[entry.says!]}{picked.includes(entry.id) && NOW[entry.says!]}</small></button>)}</div>
              <Button type="button" className="noesis-forge__go min-h-11" onClick={() => { const now = sweep(round); change(now); setSaid(''); showMoves(now); }}>{!chosen ? 'None of them move' : chosen === 1 ? 'Move 1 case' : `Move ${chosen} cases`}</Button>
            </fieldset>}
            {loose.length > 0 && !all && <>
              {stale.length > 0 && stale.length === loose.length && !round.swept && <div className="noesis-gauge__rest"><p>Your words changed. Does this one move?</p><button type="button" className="noesis-forge__next" onClick={() => { const now = restStay(round); change(now); setSaid(moved(now).length ? 'The rest stayed where they were.' : 'They stayed where they were.'); showMoves(now); }}>{stale.length === 1 ? 'It stays put' : `All ${stale.length} stay put`}</button></div>}
              <ul className="noesis-forge__loose" aria-label="Cases to answer">{loose.slice(0, 1).map(card)}</ul>
              {loose.length > 1 && <p className="noesis-gauge__more">{loose.length - 1} more after this</p>}
            </>}
            {step === 'close' && <button type="button" data-spot="close" className="noesis-forge__next noesis-gauge__close" onClick={() => { const now = { ...round, measuring: true }; change(now); setSaid(''); after(now); }}>Close the caliper</button>}
          </div>

          {(said || gone) && <div className="noesis-gauge__said">{said && <p className="noesis-forge__said" aria-hidden="true">{said}</p>}
            {gone && <button type="button" className="noesis-forge__next" onClick={() => { if (round.cases.length >= CALIPER_CASE_LIMIT) return setSaid(`Keep it to ${CALIPER_CASE_LIMIT} cases. Take one away first.`); const list = [...round.cases]; list.splice(gone.at, 0, gone.item); const now = { ...round, cases: list }; change(now); setGone(null); setSaid('It’s back.'); go(`${asksOf(now, gone.item) ? 'case' : 'change'}:${gone.item.id}`, true); }}>Put it back</button>}</div>}

          <div className="noesis-gauge__tool" role="group" aria-label="The caliper" data-spot="tool" tabIndex={-1} data-asking={asking ?? undefined} data-shut={round.measuring || undefined} style={{ '--open': `${.8 + Math.min(count, 6) * .17}fr` } as CSSProperties}>
            <i className="noesis-gauge__jaw" data-jaw="fixed" aria-hidden="true" />
            {pocket('in', round.measuring ? letsIn : 'Counts', round.measuring ? old ? 'Nothing.' : 'Nothing so far.' : 'What counts stands between the jaws.')}
            <i className="noesis-gauge__jaw" data-jaw="slide" aria-hidden="true"><b>{count}<small>in</small></b></i>
            {pocket('out', round.measuring ? keepsOut : 'Doesn’t count', round.measuring ? old ? 'Nothing.' : 'Nothing so far.' : 'What doesn’t stays out here.')}
            <div className="noesis-gauge__beam" aria-hidden="true" />
          </div>
          {(lying('edge').length > 0 || dragging) && pocket('edge', round.measuring ? old ? 'Your old words didn’t say' : 'Your wording doesn’t say' : 'You can’t tell', 'Drop it here if you can’t say.')}
          {round.cases.length < CALIPER_CASE_LIMIT && <AddLine label="Another case" placeholder={round.cases.length ? 'Another case…' : 'Ten minutes answering my boss'} button="Add case" spot="add" onAdd={(text) => add(text, 'you')} />}
          {noteList('case')}{noteList('nearby')}{noteList('shorter')}
        </>}
        {aiSettings?.aiAssistanceEnabled && <AskNoesis key={`ask:${itemKey}`} asks={CALIPER_ASKS} own="ask" waits={(ask, stuck) => caliperAskWaits(ask, round, stuck)}
          envelope={(ask, reading, question, depth) => caliperEnvelope(ask, round, reading, question, depth)} read={readCaliperReplies}
          records={itemKey ? roundRecords(itemKey, records, recordPath(reviewMode)) : []} aiSettings={aiSettings}
          onReplies={(ask, replies) => {
            setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]);
            setSaid({ case: 'Noesis left a case for you to test.', nearby: 'Noesis compared it with a nearby idea.', shorter: 'Noesis left a shorter wording to try.', ask: 'Noesis answered.' }[ask]);
          }} />}
        {noteList('ask')}
      </div>

      {step === 'keep' && <Keep key={`keep:${itemKey}:${round.shelf ?? ''}`} round={round} concept={concept} onChange={change} onSaved={() => setRound((now) => now && { ...now, saved: true, filed: now.wording })}
        onFiled={() => setRound((now) => now && { ...now, filed: now.wording })}
        kept={latestKept(findings, round)} onKeep={onKeep} onSaveConcept={onSaveConcept}
        after={shelf && <aside className="noesis-gauge__say"><b>What we’d say</b><p>{shelf.after}</p>
          {shelfReadings(round).length > 0 && <><b>Where we’d read the words differently</b>{shelfReadings(round).map((line) => <p key={line}>{line}</p>)}</>}
          <Button type="button" className="min-h-11 w-fit" onClick={() => begin(shelfCaliper(nextCaliperShelf(played)))}>Measure another</Button></aside>} />}
    </div>
    {tray ? <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.wording, round.first, ...round.cases.map((entry) => entry.text)]}
      targets={[{ id: 'case', label: 'Use as a case' }]} onAdd={(entry) => { add(fromRecord(entry, '').text, 'record'); }} />
      : records.length > 0 && !shelf && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>}
    </div>
  </div>;
}

/** Tap words out, or write over them. Nothing changes on the caliper until it is measured again. */
function Rewording({ round, onDraft, onDone, children }: { round: CaliperRound; onDraft: (text: string) => void; onDone: () => void; children?: ReactNode }) {
  const id = useId();
  // The tiles are whatever was typed last, so cutting one never throws typing away.
  const [base, setBase] = useState(round.draft ?? round.wording);
  const words = base.split(/\s+/).filter(Boolean);
  const [cut, setCut] = useState<number[]>([]);
  const text = round.draft ?? round.wording;
  const toggle = (index: number) => {
    const now = cut.includes(index) ? cut.filter((entry) => entry !== index) : [...cut, index];
    setCut(now); onDraft(words.filter((_, at) => !now.includes(at)).join(' ').replace(/[,;:]+$/, ''));
  };
  const ready = text.trim() && text.trim() !== round.wording.trim();
  return <form className="noesis-gauge__reword" onSubmit={(event) => { event.preventDefault(); if (ready) onDone(); }}>
    <fieldset><legend>Tap a word to take it out</legend><div className="noesis-gauge__words">{words.map((word, index) => <button key={index} type="button" aria-pressed={cut.includes(index)} onClick={() => toggle(index)}>{word}<span className="sr-only">{cut.includes(index) ? ', taken out' : ''}</span></button>)}</div></fieldset>
    <label htmlFor={`${id}-draft`}>Or say it in new words</label>
    <Textarea id={`${id}-draft`} rows={2} maxLength={ROUND_TEXT_LIMIT} data-spot="draft" value={text} onChange={(event) => { setCut([]); setBase(event.target.value); onDraft(event.target.value); }}
      onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (ready) onDone(); } }} />
    <div className="flex flex-wrap gap-2"><Button type="submit" className="noesis-forge__go min-h-11" disabled={!ready}>See what moves</Button>{children}</div>
  </form>;
}

function Bring({ id, records, concepts, asked, played, onBegin, onUndo, findings, onKeep }: {
  id: string; records: PieceRecord[]; concepts: readonly Concept[]; asked: boolean; played: string[]; onBegin: (round: CaliperRound | null) => void; onUndo?: () => void;
  findings: RoomFinding[]; onKeep: (draft: RoomFindingDraft) => Promise<void>;
}) {
  const [word, setWord] = useState('');
  const [opened, setOpened] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const door = useRef<HTMLDivElement>(null);
  const toWord = useRef(asked);
  useEffect(() => { ((!toWord.current && door.current?.querySelector<HTMLElement>('.noesis-forge__medal')) || door.current?.querySelector('input'))?.focus(); }, []);
  const saved = records.filter((record) => record.type === 'concept');
  const open = waitingWords(findings);
  const waiting = all ? open : open.slice(0, 3);
  const kept = findings.find((finding) => finding.id === opened);
  const offer = nextCaliperShelf([...played, ...skipped]);
  return <div ref={door} className="noesis-forge noesis-gauge noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    {(waiting.length > 0 || kept) && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}>
      <h3 id={`${id}-waiting`} className="noesis-forge__ask">Do these still fit?</h3>
      <ul>{waiting.map((entry) => <li key={entry.id}><button type="button" className="noesis-forge__medal" aria-expanded={opened === entry.id} onClick={() => setOpened(opened === entry.id ? null : entry.id)}><span>{lookByDay(entry) ? `By ${lookByDay(entry)}` : `Kept ${longDate(entry.dateCreated)}`}{isMadeUpWord(entry) && ' · Example'}</span>{keptWord(entry)}<small>{keptWording(entry)}</small></button></li>)}</ul>
      {waiting.length < open.length && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setAll(true)}>Show all {open.length}</Button>}
      {kept && <Earlier key={kept.id} kept={kept} findings={findings} onKeep={onKeep} onAgain={onBegin} concept={kept.source?.type === 'concept' ? concepts.find((entry) => entry.id === kept.source!.id) : undefined} />}
    </section>}
    <form className="noesis-forge__scene" onSubmit={(event) => { event.preventDefault(); if (word.trim()) onBegin(emptyCaliper(word)); }}>
      <label htmlFor={`${id}-bring`} className="noesis-forge__ask">What word do you want to pin down?</label>
      <p className="noesis-forge__hint">One you use a lot, or one you argue about.</p>
      <div className="noesis-gauge__tool noesis-gauge__tool--door" style={{ '--open': '5fr' } as CSSProperties}>
        <i className="noesis-gauge__jaw" data-jaw="fixed" aria-hidden="true" />
        <div className="noesis-gauge__side" data-side="in"><Input id={`${id}-bring`} maxLength={80} value={word} placeholder="a day off" onChange={(event) => setWord(event.target.value)} /></div>
        <i className="noesis-gauge__jaw" data-jaw="slide" aria-hidden="true"><b>?</b></i>
        <div className="noesis-gauge__side" data-side="out" aria-hidden="true" />
        <div className="noesis-gauge__beam" aria-hidden="true" />
      </div>
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!word.trim()}>Put it in the caliper</Button>
    </form>
    <div className="noesis-forge__shelfside">
      {saved.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or test a Concept you saved" records={saved} value="" onPick={(key) => { const found = concepts.find((concept) => `concept:${concept.id}` === key); if (found) onBegin(caliperFromConcept(found)); }} /></div>}
      <div className="grid gap-2">
        <button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfCaliper(offer))}><span>Or measure a made-up one</span>“{offer.word}”: {offer.wording}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= CALIPER_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button>
      </div>
    </div>
  </div>;
}

function Keep({ round, concept, kept, after, onChange, onSaved, onFiled, onKeep, onSaveConcept }: {
  round: CaliperRound; concept?: Concept; kept?: RoomFinding; after?: ReactNode;
  onChange: (round: CaliperRound) => void; onSaved: () => void; onFiled: () => void;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  onSaveConcept: (round: CaliperRound, withCases: boolean) => Promise<void>;
}) {
  const { edit, when = '' } = round;
  const drafted = caliperLine(round);
  const line = edit ? edit.text : drafted;
  const overtaken = edit && edit.from !== drafted;
  const promise = when && lookByLine(when);
  const text = line.trim() && [line.trim(), promise].filter(Boolean).join(' ');
  const [withCases, setWithCases] = useState(true);
  const [told, setTold] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [savedLine, setSavedLine] = useState('');
  const [error, setError] = useState('');
  const slip = useRef<HTMLTextAreaElement>(null);
  const done = useRef<HTMLParagraphElement>(null);
  // Saved means this whole round, cases and answers included, not just the sentence.
  const whole = `${text}|${packCaliper(round)}`;
  const files = concept ? casesToFile(concept, round) : 0;
  const now = concept?.description?.trim() ?? '';
  const rewords = Boolean(concept) && round.wording.trim() !== now;
  // The latest save, and still what the Concept says: an older one that happens to match does not count.
  const current = !rewords && !(withCases && files);
  const saved = current && ((state === 'saved' && savedLine === whole) || (state !== 'saving' && Boolean(kept) && `${kept!.text}|${kept!.round}` === whole));
  useEffect(() => {
    const box = slip.current;
    if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; }
  }, [line]);
  useEffect(() => { if (state === 'saved') done.current?.focus(); }, [state]);
  const save = async () => {
    setState('saving'); setError('');
    try {
      if (concept) { if (rewords || (withCases && files)) await onSaveConcept(round, withCases); onFiled(); }
      await onKeep({ kind: 'boundary', text, prompt: caliperContext(round), game: CALIPER_GAME, source: caliperSource(round), round: packCaliper(round) });
      setSavedLine(whole); setState('saved'); onSaved();
    } catch (cause) {
      setState('idle');
      setError(cause instanceof Error ? cause.message : 'This could not be saved. Your round is still here.');
    }
  };
  return <section aria-label="What you found out" className="noesis-forge__settle">
    <p data-spot="verdict" tabIndex={-1} className="noesis-gauge__verdict">{caliperVerdict(round)}</p>
    <div className="noesis-forge__cast">
      <label className="noesis-gauge__slip" data-kept={saved || undefined}><span>What you’ll keep</span>
        <Textarea ref={slip} rows={1} maxLength={CALIPER_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />
        {promise && <b>{promise}</b>}
      </label>
      {overtaken && !saved && <div className="flex flex-wrap items-center gap-2"><p>Your round has changed since you wrote this.</p><Button type="button" variant="outline" className="noesis-gauge__skip min-h-11" onClick={() => onChange({ ...round, edit: undefined })}>Write a fresh one</Button></div>}
      {!saved && <fieldset className="noesis-forge__when"><legend>When will you look at it again?</legend>
        {LOOKS.map(({ label, days }) => { const day = longDate(new Date(Date.now() + days * 86_400_000).toISOString()); return <button key={label} type="button" aria-pressed={when === day} onClick={() => onChange({ ...round, when: when === day ? '' : day })}>{label}</button>; })}
      </fieldset>}
      {concept && !saved && (rewords || files > 0) && <div className="noesis-gauge__file">
        {rewords && <p>{now ? <>Your saved definition will change from <q>{bare(now)}</q> to <q>{bare(round.wording)}</q>. The old one stays in Evolution, and here in the caliper.</> : <>This will be saved as the definition of {concept.name}.</>}</p>}
        {files > 0 && <label><input type="checkbox" checked={withCases} onChange={(event) => setWithCases(event.target.checked)} /><span>Also file {files === 1 ? '1 case' : `${files} cases`} on this Concept, on the side you put {files === 1 ? 'it' : 'them'}</span></label>}
      </div>}
      <Button type="button" className="min-h-11 w-fit" disabled={!text || state === 'saving' || saved} onClick={save}>
        {state === 'saving' ? 'Saving…' : concept ? 'Save on this Concept' : 'Keep it on my shelf'}
      </Button>
      {saved && <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">{concept ? 'Saved on this Concept. It will be waiting in the room when you want to test it again.' : 'Kept on your shelf. It will be waiting here when you come back.'}</p>}
      {error && <p role="alert" className="text-sm">{error}</p>}
    </div>
    {after && (told || saved ? after : <Button type="button" variant="outline" className="noesis-gauge__skip min-h-11 w-fit" onClick={() => setTold(true)}>Skip to what we’d say</Button>)}
  </section>;
}

/** A wording they kept, and whether it has held since. */
function Earlier({ kept, concept, findings, onKeep, onAgain }: { kept: RoomFinding; concept?: Concept; findings: RoomFinding[]; onKeep: (draft: RoomFindingDraft) => Promise<void>; onAgain: (round: CaliperRound) => void }) {
  const id = useId();
  const [found, setFound] = useState('');
  const [result, setResult] = useState<{ words: string; found?: string; fits?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const told = useRef<HTMLDivElement>(null);
  useEffect(() => { if (result) told.current?.focus(); }, [result]);
  const answers = allWordAnswers(findings, kept);
  const answer = async (choice: (typeof WORD_RESULTS)[number]) => {
    setBusy(true); setResult(null);
    try {
      await onKeep({ kind: 'answer', text: `${choice.label}. ${found.trim()}`.trim(), prompt: clip(`Kept on ${longDate(kept.dateCreated)}: ${kept.text}`, ROOM_FINDING_PROMPT_LIMIT), game: CALIPER_GAME, source: kept.source, answers: kept.id });
      setResult({ words: choice.id === 'unsure' ? 'Kept. It stays open.' : 'Kept beside your wording.', found: found.trim(), fits: choice.id === 'fits' });
      setFound('');
    } catch (cause) { setResult({ words: cause instanceof Error ? cause.message : 'That could not be saved. Try again.' }); }
    finally { setBusy(false); }
  };
  const lookAgain = async (days: number) => {
    const day = longDate(new Date(Date.now() + days * 86_400_000).toISOString());
    setBusy(true);
    try {
      await onKeep({ kind: 'boundary', text: `${kept.text.replace(/ I’ll look by [^.]+\.$/, '')} ${lookByLine(day)}`, prompt: kept.prompt, game: CALIPER_GAME, source: kept.source, round: keepLooking(kept, result?.found ?? '', crypto.randomUUID()) });
      setResult({ words: `It will be waiting for you by ${day}${result?.found ? ', with that case' : ''}.`, found: result?.found });
    } catch (cause) { setResult({ words: cause instanceof Error ? cause.message : 'That could not be saved. Try again.', found: result?.found, fits: true }); }
    finally { setBusy(false); }
  };
  return <section aria-labelledby={`${id}-earlier`} className="noesis-forge__earlier">
    <h3 id={`${id}-earlier`} className="noesis-forge__ask">You kept this on {longDate(kept.dateCreated)}</h3>
    <blockquote>{kept.text}</blockquote>
    {answers.length > 0 && <ul className="grid gap-1 text-sm">{answers.map((entry) => <li key={entry.id}><b>{longDate(entry.dateCreated)}:</b> {entry.text}</li>)}</ul>}
    <label className="grid gap-1.5 text-sm font-medium">Has a new case come up since?
      <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={found} onChange={(event) => setFound(event.target.value)} /></label>
    <div className="flex flex-wrap gap-2">{WORD_RESULTS.map((choice) => <Button key={choice.id} type="button" size="sm" variant="outline" className="min-h-11" disabled={busy || (choice.id === 'broke' && !found.trim())} onClick={() => void answer(choice)}>{choice.label}</Button>)}</div>
    {result ? <div ref={told} tabIndex={-1} role="status" className="grid justify-items-start gap-2"><p>{result.words}</p>
      {result.found && <Button type="button" className="min-h-11" onClick={() => onAgain(measureAgain(kept, result.found!, crypto.randomUUID(), concept))}>Measure it again with that case</Button>}
      {result.fits && <fieldset className="noesis-forge__when"><legend>Look at it again?</legend>{LOOKS.map(({ label, days }) => <button key={label} type="button" disabled={busy} onClick={() => void lookAgain(days)}>{label}</button>)}</fieldset>}</div>
      : <Button type="button" variant="ghost" size="sm" className="min-h-11 w-fit" onClick={() => onAgain(measureAgain(kept, '', '', concept))}>Just open it again</Button>}
  </section>;
}
