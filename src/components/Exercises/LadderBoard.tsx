'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Pencil, Scissors, X } from 'lucide-react';
import { Button, IconButton } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AddLine, AskNoesis, BoardNote, LOOK_BY, longDate, ORIGIN, PieceText, recordPath, RecordPicker, Reword, Tray } from '@/components/Exercises/forge-parts';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import { fromRecord, lookByDay, lookByLine, whose, ROUND_TEXT_LIMIT, roundRecords, type BoardReply } from '@/lib/instrument-round';
import {
  CHECK_RESULTS, LADDER_ASKS, LADDER_GAME, LADDER_LINE_LIMIT, LADDER_NOTE_LIMIT, SURE,
  canClimb, climbAgain, checkAnswerPrompt, checkAnswers, checkReading, cutNote, earlierChecks, emptyLadder, fitNote, fitVerdict, holdsAlready, isHanging, isMadeUp, keptCheck, leaning, lookingAt, moveRung, packRound, sameTwice, swapReadings, joinedInterpretation,
  ladderAskWaits, ladderContext, ladderEnvelope, ladderFromRecord, ladderLine, ladderStep, nextShelf, placedAt, placeNote, readLadder, readLadderReplies, recheckFits, rewordNote,
  shelfDifferences, shelfLadder, shelfRound, sourceRef, staleFits, waitingChecks,
  type Fit, type LadderAsk, type LadderNote, type LadderRound, type Rung, type Sure,
} from '@/lib/ladder-round';
import { LADDER_SHELF } from '@/lib/ladder-shelf';
import { motionResponds } from '@/lib/motion';
import { PIECE_RECORD_LABELS, type PieceRecord } from '@/lib/record-pieces';
import { ROOM_FINDING_TEXT_LIMIT, type RoomFinding } from '@/lib/room-findings';
import type { AiSettings } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

type Note = BoardReply & { id: string; ask: LadderAsk };
const RUNGS: readonly Rung[] = ['saw', 'added', 'felt'];
const FITS: { id: Fit; short: string }[] = [{ id: 'mine', short: 'mine' }, { id: 'both', short: 'both' }, { id: 'other', short: 'the other' }];
/** What counts as seen, in the words that fit what is being read. */
const WORDS = {
  scene: { saw: 'I saw it', floor: 'What you saw', test: 'Would a camera have caught it? Then you saw it.', add: 'What makes you think so?', start: 'I noticed…', cutSaw: 'What a camera would have caught', rest: 'Things a camera could have caught go on the floor.', more: 'What did you actually see or hear?' },
  page: { saw: 'It’s on the page', floor: 'What’s on the page', test: 'Could you put your finger on the words? Then it’s on the page.', add: 'What in it makes you think so?', start: 'It says…', cutSaw: 'What the words say', rest: 'Words you could put your finger on go on the floor.', more: 'Which words are actually there?' },
  idea: { saw: 'I can point to it', floor: 'What you can point to', test: 'Could you show it to someone? Then you can point to it.', add: 'What makes you think so?', start: 'I know of…', cutSaw: 'What you could show someone', rest: 'Things you could show someone go on the floor.', more: 'What could you actually show someone?' },
} as const;

/**
 * The Ladder, played with your own words. Your reading is at the top, what you
 * saw is on the floor, and what you added is the rungs between. Then a second
 * ladder goes up from the same floor.
 */
export function LadderBoard({ records, findings, findingsLoading, onKeep, onSaveInterpretation, interpretationFor, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[];
  findings: RoomFinding[];
  findingsLoading?: boolean;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  /** Saves “Your interpretation” on an annotation. */
  onSaveInterpretation: (sourceId: string, annotationId: string, text: string) => Promise<void>;
  interpretationFor: (sourceId: string, annotationId: string) => string | undefined;
  aiSettings?: AiSettings;
  reviewMode: boolean;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
}) {
  const id = useId();
  const home = startWith ? records.find((record) => record.key === startWith) : undefined;
  const [last] = useState(() => storageKey ? readLadder(readBrowserPreference(storageKey, 'sessionStorage')) : null);
  const [round, setRound] = useState<LadderRound | null>(() => last && !last.saved ? last : home ? ladderFromRecord(home) : null);
  const [left, setLeft] = useState<{ round: LadderRound; notes: Note[] } | null>(last?.saved ? { round: last, notes: [] } : null);
  const [changing, setChanging] = useState('');
  const [gone, setGone] = useState<{ note: LadderNote; at: number } | null>(null);
  const due = useRef<string | null>(null);
  const [asked, setAsked] = useState(false);
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  const [editing, setEditing] = useState<{ id: string; how: 'cut' | 'words' } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [next, setNext] = useState<{ spot: string; near?: boolean } | null>(null);
  const go = (spot: string, near = false) => setNext({ spot, near });
  // The second ladder stays up for the rest of the round, even while its sign is blank.
  const climbed = useRef(false);
  useEffect(() => {
    const target = next && root.current?.querySelector<HTMLElement>(`[data-spot="${CSS.escape(next.spot)}"]`);
    if (!target) return;
    target.focus({ preventScroll: true });
    // The whole card, so its tools are not left under the edge.
    ((next.near && target.closest('.noesis-forge__piece')) || target).scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : next.near ? 'nearest' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  useEffect(() => {
    if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage');
  }, [round, storageKey]);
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

  const itemKey = !round?.source ? '' : round.source.type === 'annotation' ? `annotation:${round.source.parent}:${round.source.id}` : `${round.source.type}:${round.source.id}`;
  const item = records.find((record) => record.key === itemKey);
  const tray = records.find((record) => record.key === trayKey) ?? item;
  const change = (now: LadderRound) => setRound({ ...now, saved: undefined });
  const worked = (one: LadderRound) => Boolean(one.other || one.check || one.notes.some((note) => note.place || note.from === 'you'));
  const begin = (now: LadderRound | null, toChecks = false) => {
    if (round && worked(round)) setLeft({ round, notes });
    setAsked(!now && !toChecks); setRound(now); setNotes([]); setGone(null); setChanging(''); due.current = null; climbed.current = false; setSaid(''); setTrayKey(''); setEditing(null);
    if (now?.shelf && !played.includes(now.shelf)) {
      const list = [...played, now.shelf]; setPlayed(list);
      if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list));
    }
    if (now) go(now.reading ? 'head' : 'reading', true);
  };
  const undo = () => { if (!left) return; setRound(left.round); setNotes(left.notes); setLeft(round && worked(round) ? { round, notes } : null); setEditing(null); setGone(null); climbed.current = false; setSaid('Your round is back.'); go('head', true); };

  /** Where the next move is, once this one is made. */
  const after = (now: LadderRound) => {
    const loose = placedAt(now, null)[0];
    if (loose) return go(`note:${loose.id}`, true);
    const step = ladderStep(now);
    const unsorted = placedAt(now, 'saw').find((note) => !note.fit);
    go(step === 'fit' && unsorted ? `fit:${unsorted.id}` : step === 'check' ? 'verdict' : 'head', step === 'fit');
  };
  const toLadder = (noteId: string, under?: 'other') => { if (!round) return; const now = moveRung(round, noteId, under); change(now); setChanging(''); setSaid(under ? 'It’s a step toward the other reading now.' : 'It’s a step toward your reading now.'); after(now); };
  const place = (noteId: string, to: Rung | null) => {
    if (!round) return;
    if (to === 'added' && round.notes.some((note) => note.id === noteId && note.under)) return toLadder(noteId);
    const now = placeNote(round, noteId, to);
    if (now === round) { setChanging(''); return go(`change:${noteId}`, true); }
    change(now); setChanging('');
    const landed = isHanging(round) && !isHanging(now);
    setSaid(landed ? 'Your ladder is standing on something now.' : isHanging(now) && !placedAt(now, null).length ? 'Everything here is something you added. Your ladder is hanging in the air.' : '');
    if (to) after(now); else go(`note:${noteId}`, true);
  };
  const add = (text: string, from: Pick<LadderNote, 'from' | 'role'>, to: Rung | null = null) => {
    if (!round) return;
    if (round.notes.length >= LADDER_NOTE_LIMIT) { setSaid(`Keep it to ${LADDER_NOTE_LIMIT} notes. Take one away first.`); return false; }
    if (round.notes.some((note) => note.text === text)) { setSaid('That one is already here.'); return false; }
    const now = { ...round, notes: [...round.notes, { id: crypto.randomUUID(), text, ...from, place: to }] };
    change(now); setSaid('');
    if (gone?.note.text === text) setGone(null);
    if (climbed.current) after(now);
    return true;
  };
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    const [kind, key] = [dragged.slice(0, dragged.indexOf(':')), dragged.slice(dragged.indexOf(':') + 1)];
    if (target === 'over') { if (kind === 'note') toLadder(key, 'other'); return; }
    const to = target === 'hand' ? null : target as Rung;
    if (kind === 'note') return place(key, to);
    const found = tray?.pieces.find((entry) => entry.id === key);
    if (found) { const { text, from, role } = fromRecord(found, ''); add(text, { from, role }, to); }
  }, (dragged, target) => target === 'hand' ? dragged.startsWith('tray:') || Boolean(round?.notes.find((note) => `note:${note.id}` === dragged)?.place) : target === 'over' ? dragged.startsWith('note:') : RUNGS.some((rung) => rung === target));

  if (!round) return <Bring id={id} records={records} asked={asked} played={played} onBegin={begin} onUndo={left ? undo : undefined} findings={findingsLoading ? [] : findings} onKeep={onKeep} />;

  const step = ladderStep(round);
  const words = WORDS[lookingAt(round)];
  const label: Record<Rung, string> = { saw: words.saw, added: 'I added it', felt: 'I felt it' };
  const [seen, added, felt, loose] = [placedAt(round, 'saw'), placedAt(round, 'added'), placedAt(round, 'felt'), placedAt(round, null)];
  // Once there is a second ladder it stays up, whatever is still being sorted.
  const two = climbed.current ||= Boolean(round.other.trim()) || step === 'other';
  const lit = { mine: leaning(round, 'mine'), other: leaning(round, 'other') };
  const own = added.filter((note) => !note.under), theirs = added.filter((note) => note.under);
  const stale = staleFits(round).length > 0;
  const source = sourceRef(round.source);
  // Looked up once a round, so a check kept just now does not come straight back.
  if (source && !findingsLoading && due.current === null) due.current = earlierChecks(findings, source)[0]?.id ?? '';
  const earlier = findings.find((finding) => finding.id === due.current);
  const waiting = home || findingsLoading ? 0 : waitingChecks(findings).length;
  const sortedAll = round.notes.length > 0 && !loose.length;
  const differences = sortedAll ? shelfDifferences(round) : [];
  const shelf = shelfRound(round);
  const [head, hint] = {
    reading: ['What do you take it to mean?', 'Write it at the top of the ladder.'],
    notes: [words.add, 'Put down one thing at a time. You’ll sort them next.'],
    sort: ['What was there, and what did you add?', `${words.test} If a note is half and half, cut it in two.`],
    ground: ['Your ladder isn’t touching the floor', words.more],
    other: [sameTwice(round) ? 'That’s the same reading twice' : 'Same floor. Where else could it lead?', 'Put another reading at the top of the second ladder. It has to fit everything on the floor.'],
    fit: ['Can the floor tell the two apart?', 'For each thing on it: which reading does it fit better?'],
    check: ['Two ladders, one floor', 'You can still move anything.'],
  }[step];

  const noteList = (ask: LadderAsk) => notes.filter((note) => note.ask === ask).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    return <BoardNote key={note.id} note={note} onDismiss={done} useLabel={ask === 'other' ? 'Use as the other reading' : 'Use this check'}
      onUse={ask === 'other' ? () => { change({ ...round, other: note.text.slice(0, ROUND_TEXT_LIMIT), otherFrom: 'noesis', ideas: { ...round.ideas, other: { text: note.text.slice(0, ROUND_TEXT_LIMIT), from: 'noesis' } } }); done(); }
        : ask === 'check' ? () => { change({ ...round, check: note.text.slice(0, ROUND_TEXT_LIMIT), checkFrom: 'noesis', ideas: { ...round.ideas, check: { text: note.text.slice(0, ROUND_TEXT_LIMIT), from: 'noesis' } } }); done(); go('check', true); } : undefined} />;
  });
  const drop = (noteId: string) => { const at = round.notes.findIndex((note) => note.id === noteId); setGone({ note: round.notes[at], at }); setChanging(''); setSaid('Taken away.'); const now = { ...round, notes: round.notes.filter((note) => note.id !== noteId) }; change(now); if (now.notes.length) after(now); else go('add', true); };
  const card = (note: LadderNote) => { const tools = !note.place || changing === note.id; return <li key={note.id} className="noesis-forge__piece" data-from={note.from} data-fit={!stale ? note.fit ?? undefined : undefined} {...piece(`note:${note.id}`)}>
    {editing?.id === note.id && editing.how === 'words' ? <Reword label="Reword this note" text={note.text} onDone={(text) => {
      setEditing(null);
      const now = text === null ? round : rewordNote(round, note.id, text);
      if (now !== round) change(now);
      setChanging(now !== round ? '' : note.id); go(now !== round ? `note:${note.id}` : `words:${note.id}`, true);
    }} /> : <PieceText piece={note} />}
    {editing?.id === note.id && editing.how === 'cut' ? <Cut note={note} sawLabel={words.cutSaw} onDone={(cut) => {
      setEditing(null);
      if (!cut) return go(`cut:${note.id}`, true);
      const now = cutNote(round, note.id, cut[0], cut[1], [crypto.randomUUID(), crypto.randomUUID()]);
      if (now === round) return setSaid(`Keep it to ${LADDER_NOTE_LIMIT} notes. Take one away first.`);
      change(now); setSaid('Cut in two. One half is on the floor, the other is a rung.'); after(now);
    }} /> : editing?.id !== note.id && <>
      {note.place === 'saw' && round.other.trim() && !sameTwice(round) && <div className="noesis-forge__moves noesis-ladder__fits" role="group" aria-label={`Which reading “${note.text}” fits`}>
        <span aria-hidden="true">Fits</span>
        {FITS.map((fit) => <button key={fit.id} type="button" aria-pressed={!stale && note.fit === fit.id} data-spot={fit.id === 'mine' ? `fit:${note.id}` : undefined} onClick={() => { const now = fitNote(round, note.id, fit.id); change(now); setSaid(''); after(now); }}><span className="sr-only">Fits </span>{fit.short}{fit.id !== 'both' && <span className="sr-only"> better</span>}</button>)}
      </div>}
      {tools && <div className="noesis-forge__moves" role="group" aria-label={`Where “${note.text}” goes`}>
        {RUNGS.map((rung, index) => <button key={rung} type="button" aria-pressed={note.place === rung} data-spot={index ? undefined : `note:${note.id}`} onClick={() => place(note.id, rung)}>{label[rung]}</button>)}
        <span className="noesis-ladder__tools">
          <IconButton type="button" size="sm" data-spot={`cut:${note.id}`} label={`Cut in two: ${note.text}`} onClick={() => setEditing({ id: note.id, how: 'cut' })}><Scissors className="size-3.5" aria-hidden="true" /></IconButton>
          <IconButton type="button" size="sm" data-spot={`words:${note.id}`} label={`Reword: ${note.text}`} onClick={() => setEditing({ id: note.id, how: 'words' })}><Pencil className="size-3.5" aria-hidden="true" /></IconButton>
          <IconButton type="button" size="sm" label={`Take away: ${note.text}`} onClick={() => drop(note.id)}><X className="size-3.5" aria-hidden="true" /></IconButton>
        </span>
        {note.place === 'added' && two && <button type="button" onClick={() => toLadder(note.id, note.under ? undefined : 'other')}>Move to the other ladder</button>}
        {note.place && <button type="button" className="noesis-ladder__leave" onClick={() => { setChanging(''); go(`change:${note.id}`, true); }}>Leave it</button>}
      </div>}
      {!tools && <button type="button" className="noesis-ladder__lift" data-spot={`change:${note.id}`} aria-label={`Change: ${note.text}`} onClick={() => { setChanging(note.id); go(`note:${note.id}`, true); }}>Change</button>}
    </>}
  </li>; };
  const adder = (button: string) => round.notes.length < LADDER_NOTE_LIMIT && <AddLine label={words.add} placeholder={words.start} button={button} spot="add" onAdd={(text) => add(text, { from: 'you' }, step === 'ground' ? 'saw' : null)} />;

  return (
    <div ref={root} className="noesis-forge noesis-ladder" data-dragging={dragging || undefined}>
      <div className="noesis-forge__bar">
        <p className="noesis-eyebrow text-muted-foreground">{round.source ? `${PIECE_RECORD_LABELS[round.source.type]}: ${round.source.title}` : shelf ? `A made-up round: ${shelf.topic}` : 'Something you brought'}</p>
        <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}{waiting > 0 && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => begin(null, true)}>{waiting === 1 ? '1 check waiting' : `${waiting} checks waiting`}</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? ladderFromRecord(home) : null)}>{home ? 'Start again' : 'Bring something else'}</Button></div>
      </div>
      {earlier && <Earlier key={earlier.id} check={earlier} findings={findings} onKeep={onKeep} onClimb={(now) => begin({ ...now, source: round.source })} />}
      <p className="sr-only" role="status">{said}</p>

      <div className="noesis-forge__cols"><div className="noesis-forge__main">
        <div className="noesis-forge__scene" data-step={step}>
          <header>
            <h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{head}</h3>
            <p className="noesis-forge__hint">{hint}</p>
          </header>
          <div className="noesis-ladder__wall" data-two={two || undefined} data-hanging={(round.notes.length > 0 && isHanging(round)) || undefined}>
            <div className="noesis-ladder__top" data-side="mine">
              <label className="noesis-ladder__sign"><span>Your reading{round.readingFrom && round.readingFrom !== 'you' ? ` · ${ORIGIN[round.readingFrom]}` : ''}<Lamps lit={lit.mine} /></span>
                <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.reading} data-spot="reading" placeholder="I think it means…" onChange={(event) => change({ ...round, reading: event.target.value, readingFrom: whose(round.ideas?.reading, event.target.value) })} /></label>
              {round.reading.trim() && !two && <Sureness label="How sure are you?" value={round.sure} onChange={(sure) => change({ ...round, sure })} />}
            </div>
            <div className="noesis-ladder__rails" data-side="mine" {...zone('added')}>
              <h4>What you added</h4>
              {own.length ? <ul>{own.map(card)}</ul> : <p className="noesis-forge__empty">{sortedAll ? 'Bare rungs. The only step you took is the reading itself.' : 'What you read into it goes on the rungs.'}</p>}
            </div>
            {(!two || loose.length > 0) && <div className="noesis-ladder__hand" {...zone('hand')}>
              {loose.length > 0 && <ul className="noesis-forge__loose" aria-label="Notes to sort">{loose.map(card)}</ul>}
              {loose.length > 1 && <p className="noesis-ladder__left">{loose.length - 1} more to sort after this</p>}
              {!two && step !== 'reading' && adder(step === 'ground' ? 'Put it on the floor' : 'Add note')}
            </div>}
            {two && <>
              <div className="noesis-ladder__top" data-side="other">
                <label className="noesis-ladder__sign"><span>Another reading{round.other && round.otherFrom !== 'you' ? ` · ${ORIGIN[round.otherFrom]}` : ''}<Lamps lit={lit.other} /></span>
                  <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.other} data-spot="other" placeholder="It could also be…" onChange={(event) => change({ ...round, other: event.target.value, otherFrom: whose(round.ideas?.other, event.target.value) })} /></label>
                {step === 'fit' && !stale && !seen.some((note) => note.fit) && <button type="button" className="noesis-forge__next" onClick={() => go(`fit:${seen[0].id}`)}>Next: test it against the floor</button>}
                {noteList('other')}
              </div>
              <div className="noesis-ladder__rails" data-side="other" data-bare={!round.other.trim() || undefined} {...zone('over')}>{theirs.length > 0 && <><h4>What you added to this one</h4><ul>{theirs.map(card)}</ul></>}</div>
            </>}
            <div className="noesis-ladder__floor" {...zone('saw')}>
              <h4>{words.floor}</h4>
              {stale && <div className="noesis-forge__recheck"><p>A reading changed. Do these still fit the same way?</p><Button type="button" size="sm" className="min-h-11" onClick={() => { const now = recheckFits(round); change(now); after(now); }}>They still fit</Button></div>}
              {seen.length ? <ul>{seen.map(card)}</ul> : <p className="noesis-forge__empty">{sortedAll ? 'Nothing here yet, so your ladder is hanging in the air.' : words.rest}</p>}
              {two && adder('Add note')}
            </div>
            <div className="noesis-ladder__pocket" {...zone('felt')} data-full={felt.length > 0 || undefined}>
              <h4>What you felt</h4>
              {felt.length ? <ul>{felt.map(card)}</ul> : <p className="noesis-forge__empty">Real, and about you. It gets its own pocket.</p>}
            </div>
          </div>
          {(said || gone) && <div className="noesis-ladder__said">{said && <p className="noesis-forge__said" aria-hidden="true">{said}</p>}
            {gone && <button type="button" className="noesis-forge__next" onClick={() => { if (round.notes.length >= LADDER_NOTE_LIMIT) return setSaid(`Keep it to ${LADDER_NOTE_LIMIT} notes. Take one away first.`); const list = [...round.notes]; list.splice(gone.at, 0, gone.note); change({ ...round, notes: list }); setGone(null); setSaid('It’s back.'); go(`${gone.note.place ? 'change' : 'note'}:${gone.note.id}`, true); }}>Put it back</button>}</div>}
          {differences.length > 0 && <aside className="noesis-ladder__second" aria-label="How we sorted it"><b>We sorted it a little differently</b>{differences.map((line) => <p key={line}>{line}</p>)}</aside>}
          {noteList('split')}
          {aiSettings?.aiAssistanceEnabled && <AskNoesis key={`ask:${itemKey}`} asks={LADDER_ASKS} own="ask" waits={(ask, stuck) => ladderAskWaits(ask, round, stuck)}
            envelope={(ask, reading, question, depth) => ladderEnvelope(ask, round, reading, question, depth)} read={readLadderReplies}
            records={itemKey ? roundRecords(itemKey, records, recordPath(reviewMode)) : []} aiSettings={aiSettings}
            onReplies={(ask, replies) => {
              setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]);
              setSaid({ split: 'Noesis looked at how you sorted.', other: 'Noesis left another reading to consider.', check: 'Noesis left something you could check.', ask: 'Noesis answered.' }[ask]);
            }} />}
          {noteList('ask')}
        </div>

        {step === 'check' && <Check key={`check:${itemKey}:${round.shelf ?? ''}`} round={round} notes={noteList('check')} onChange={change} onSaved={() => setRound((now) => now && { ...now, saved: true })}
          onSwap={lit.other > lit.mine || round.swapped ? () => { change(swapReadings(round)); setSaid('The other reading is at the top of your ladder now.'); go('verdict'); } : undefined}
          kept={findings.filter((finding) => finding.game === LADDER_GAME && finding.kind === 'question').map((finding) => finding.text)} onKeep={onKeep} onSaveInterpretation={onSaveInterpretation}
          held={round.source?.type === 'annotation' && round.source.parent ? interpretationFor(round.source.parent, round.source.id) : undefined}
          after={shelf && <aside className="noesis-ladder__second"><b>What we’d say</b><p>{shelf.after}</p>
            <Button type="button" className="min-h-11 w-fit" onClick={() => begin(shelfLadder(nextShelf(played)))}>Climb another</Button></aside>} />}
      </div>
      {tray ? <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.reading, round.other, ...round.notes.map((note) => note.text)]}
        targets={[{ id: 'note', label: 'Use as a note' }, ...(!two ? [] : [{ id: 'other', label: 'Other reading' }])]}
        onAdd={(entry, to) => { const { text, from, role } = fromRecord(entry, ''); if (to === 'other') change({ ...round, other: text, otherFrom: from, ideas: { ...round.ideas, other: { text, from } } }); else add(text, { from, role }); }} />
        : records.length > 0 && !shelf && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>}
      </div>
    </div>
  );
}

/** One lamp for each fact that leans this way. The verdict says the same in words. */
const Lamps = ({ lit }: { lit: number }) => lit > 0 && <span className="noesis-ladder__lamps" aria-hidden="true">{Array.from({ length: lit }, (_, index) => <i key={index} />)}</span>;

function Sureness({ label, value, onChange }: { label: string; value: Sure | null; onChange: (sure: Sure) => void }) {
  return <fieldset className="noesis-ladder__sure"><legend>{label}</legend>
    {SURE.map((sure) => <button key={sure} type="button" aria-pressed={value === sure} onClick={() => onChange(sure)}>{sure}</button>)}
  </fieldset>;
}

/** One note, two halves. Escape leaves it whole without closing the sheet around the board. */
function Cut({ note, sawLabel, onDone }: { note: LadderNote; sawLabel: string; onDone: (cut: [string, string] | null) => void }) {
  const [saw, setSaw] = useState(note.text);
  const [added, setAdded] = useState('');
  const first = useRef<HTMLTextAreaElement>(null);
  const leave = useRef(onDone);
  leave.current = onDone;
  useEffect(() => {
    first.current?.focus();
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation(); leave.current(null);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const ready = saw.trim() && added.trim();
  return <form className="noesis-forge__reword" onSubmit={(event) => { event.preventDefault(); if (ready) onDone([saw, added]); }}>
    <label>{sawLabel}<Textarea ref={first} rows={2} maxLength={ROUND_TEXT_LIMIT} value={saw} onChange={(event) => setSaw(event.target.value)} /></label>
    <label>What you put on it<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={added} placeholder="The part that’s yours" onChange={(event) => setAdded(event.target.value)} /></label>
    <div className="flex flex-wrap gap-2"><button type="submit" disabled={!ready}>Cut it</button><button type="button" onClick={() => onDone(null)}>Leave it whole</button></div>
  </form>;
}

function Bring({ id, records, asked, played, onBegin, onUndo, findings, onKeep }: {
  id: string; records: PieceRecord[]; asked: boolean; played: string[]; onBegin: (round: LadderRound | null) => void; onUndo?: () => void;
  findings: RoomFinding[]; onKeep: (draft: RoomFindingDraft) => Promise<void>;
}) {
  const [reading, setReading] = useState('');
  const [opened, setOpened] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const door = useRef<HTMLDivElement>(null);
  const toReading = useRef(asked);
  useEffect(() => { ((!toReading.current && door.current?.querySelector<HTMLElement>('.noesis-forge__medal')) || door.current?.querySelector('textarea'))?.focus(); }, []);
  const readable = records.filter(canClimb);
  const [all, setAll] = useState(false);
  const open = waitingChecks(findings);
  const waiting = all ? open : open.slice(0, 3);
  const check = findings.find((finding) => finding.id === opened);
  const offer = nextShelf([...played, ...skipped]);
  return <div ref={door} className="noesis-forge noesis-ladder noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    {(waiting.length > 0 || check) && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}>
      <h3 id={`${id}-waiting`} className="noesis-forge__ask">Things you said you’d check</h3>
      <ul>{waiting.map((entry) => <li key={entry.id}><button type="button" className="noesis-forge__medal" aria-expanded={opened === entry.id} onClick={() => setOpened(opened === entry.id ? null : entry.id)}><span>{lookByDay(entry) ? `By ${lookByDay(entry)}` : `Set ${longDate(entry.dateCreated)}`}{isMadeUp(entry) && ' · Example'}</span>{checkReading(entry)}{keptCheck(entry) && <small>To check: {keptCheck(entry)}</small>}</button></li>)}</ul>
      {waiting.length < open.length && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setAll(true)}>Show all {open.length}</Button>}
      {check && <Earlier key={check.id} check={check} findings={findings} onKeep={onKeep} onClimb={onBegin} />}
    </section>}
    <form className="noesis-forge__scene" onSubmit={(event) => { event.preventDefault(); if (reading.trim()) onBegin(emptyLadder(reading)); }}>
      <label htmlFor={`${id}-bring`} className="noesis-forge__ask">What do you think is going on?</label>
      <p className="noesis-forge__hint">Something that happened, and what you made of it.</p>
      <div className="noesis-ladder__sign"><Textarea id={`${id}-bring`} rows={2} maxLength={ROUND_TEXT_LIMIT} value={reading} placeholder="They’re ignoring me because…" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); if (reading.trim()) onBegin(emptyLadder(reading)); } }} onChange={(event) => setReading(event.target.value)} /></div>
      <div className="noesis-ladder__rails noesis-ladder__rails--door" data-hanging={!reading.trim() || undefined} aria-hidden="true" />
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!reading.trim()}>See what it stands on</Button>
    </form>
    <div className="noesis-forge__shelfside">
      {readable.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or read something you saved" records={readable} value="" onPick={(key) => { const found = readable.find((record) => record.key === key); if (found) onBegin(ladderFromRecord(found)); }} /></div>}
      <div className="grid gap-2">
        <button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfLadder(offer))}><span>Or climb a made-up one</span>{offer.reading}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= LADDER_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button>
      </div>
    </div>
  </div>;
}

function Check({ round, onSwap, notes, held, kept, after, onChange, onSaved, onKeep, onSaveInterpretation }: {
  round: LadderRound; onSwap?: () => void; notes: ReactNode; held?: string; kept: string[]; after?: ReactNode;
  onChange: (round: LadderRound) => void; onSaved: () => void;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  onSaveInterpretation: (sourceId: string, annotationId: string, text: string) => Promise<void>;
}) {
  const id = useId();
  const { edit, when = '' } = round;
  const annotation = round.source?.type === 'annotation' && round.source.parent ? { id: round.source.id, parent: round.source.parent } : undefined;
  const drafted = ladderLine(round, !annotation);
  const line = edit?.from === drafted ? edit.text : drafted;
  const promise = when && lookByLine(when);
  const text = line.trim() && [line.trim(), promise].filter(Boolean).join(' ');
  const [replace, setReplace] = useState(false);
  const [told, setTold] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [savedLine, setSavedLine] = useState('');
  const [error, setError] = useState('');
  const onRecord = useRef('');
  const slip = useRef<HTMLTextAreaElement>(null);
  const done = useRef<HTMLParagraphElement>(null);
  const joined = joinedInterpretation(held, text, replace);
  const tooLong = joined.length > ROOM_FINDING_TEXT_LIMIT;
  const saved = (state === 'saved' && savedLine === text) || (state !== 'saving' && kept.includes(text));
  useEffect(() => {
    const box = slip.current;
    if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; }
  }, [line]);
  useEffect(() => { if (state === 'saved') done.current?.focus(); }, [state]);
  const save = async () => {
    setState('saving'); setError('');
    try {
      // A second press after a half-finished save must not write the line twice.
      if (annotation && onRecord.current !== text) {
        if (joined !== held?.trim()) await onSaveInterpretation(annotation.parent, annotation.id, joined);
        onRecord.current = text;
      }
      await onKeep({ kind: 'question', text, prompt: ladderContext(round), game: LADDER_GAME, source: sourceRef(round.source), round: packRound(round) });
      setSavedLine(text); setState('saved'); onSaved();
    } catch (cause) {
      setState('idle');
      setError(cause instanceof Error ? cause.message : 'This could not be saved. Your round is still here.');
    }
  };

  return <section aria-label="What the floor can tell you" className="noesis-forge__settle">
    <p data-spot="verdict" tabIndex={-1} className="noesis-ladder__verdict">{fitVerdict(round)}</p>
    {onSwap && <Button type="button" variant="outline" className="noesis-ladder__swap min-h-11 w-fit" onClick={onSwap}>{round.swapped ? 'Swap them back' : 'Put the other one at the top'}</Button>}
    <Sureness label="How sure are you of your reading now?" value={round.sureNow} onChange={(sureNow) => onChange({ ...round, sureNow })} />
    {round.sure && round.sureNow && <p className="noesis-forge__hint">{round.sure === round.sureNow ? `Still “${round.sure.toLowerCase()}”.` : `You started at “${round.sure.toLowerCase()}”.`}</p>}
    <label className="grid gap-1.5"><span className="noesis-forge__ask">What would tell you which it is?</span>
      <span className="noesis-forge__hint">{round.checkFrom === 'noesis' && round.check ? `${ORIGIN.noesis}. Change it to suit you.` : 'Something you could ask, open or wait for.'}</span>
      <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.check} data-spot="check" placeholder="Ask…" onChange={(event) => onChange({ ...round, check: event.target.value, checkFrom: whose(round.ideas?.check, event.target.value) })} /></label>
    {notes}
    {drafted && <div className="noesis-forge__cast">
      <label className="noesis-ladder__slip" data-kept={saved || undefined}><span>What you’ll keep</span>
        <Textarea ref={slip} rows={1} maxLength={LADDER_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />
        {promise && <b>{promise}</b>}
      </label>
      {!saved && <fieldset className="noesis-forge__when"><legend>When will you look?</legend>
        {LOOK_BY.map(({ label, days }) => { const day = longDate(new Date(Date.now() + days * 86_400_000).toISOString()); return <button key={label} type="button" aria-pressed={when === day} onClick={() => onChange({ ...round, when: when === day ? '' : day })}>{label}</button>; })}
      </fieldset>}
      {annotation && held?.trim() && !holdsAlready(held, text) && !saved && <fieldset className="noesis-forge__reads"><legend>Your interpretation already says: “{held.trim().slice(0, 220)}{held.trim().length > 220 ? '…' : ''}”</legend>
        <label><input type="radio" name={`${id}-mode`} checked={!replace} onChange={() => setReplace(false)} /><span>Add this under it</span></label>
        <label><input type="radio" name={`${id}-mode`} checked={replace} onChange={() => setReplace(true)} /><span>Replace it</span></label>
      </fieldset>}
      {tooLong && !saved && <p className="text-sm">That’s too long to save. Shorten this one{annotation && held ? ', or replace the old one' : ''}.</p>}
      <Button type="button" className="min-h-11 w-fit" disabled={!text || state === 'saving' || saved || tooLong} onClick={save}>
        {state === 'saving' ? 'Saving…' : annotation ? 'Save as my interpretation' : round.source ? `Save with this ${PIECE_RECORD_LABELS[round.source.type]}` : 'Keep it on my shelf'}
      </Button>
      {saved && <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">{annotation ? 'Saved under “Your interpretation”. The passage is unchanged, and your check will be waiting in the room.' : 'Kept on your shelf. It will be waiting here when you come back.'}</p>}
      {error && <p role="alert" className="text-sm">{error}</p>}
    </div>}
    {after && (told || saved ? after : <Button type="button" variant="outline" className="noesis-ladder__swap min-h-11 w-fit" onClick={() => setTold(true)}>Skip to what we’d say</Button>)}
  </section>;
}

/** What they said they would check, waiting for what they found. */
function Earlier({ check, findings, onKeep, onClimb }: { check: RoomFinding; findings: RoomFinding[]; onKeep: (draft: RoomFindingDraft) => Promise<void>; onClimb: (round: LadderRound) => void }) {
  const id = useId();
  const [found, setFound] = useState('');
  const [result, setResult] = useState<{ words: string; found?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const answers = checkAnswers(findings, check);
  const told = useRef<HTMLDivElement>(null);
  useEffect(() => { if (result) told.current?.focus(); }, [result]);
  const answer = async (choice: (typeof CHECK_RESULTS)[number]) => {
    setBusy(true); setResult(null);
    try {
      await onKeep({ kind: 'answer', text: `${choice.label}. ${found.trim()}`.trim(), prompt: checkAnswerPrompt(check, longDate(check.dateCreated)), game: LADDER_GAME, source: check.source, answers: check.id });
      setResult({ words: choice.id === 'unsure' ? 'Kept. The check stays open.' : 'Kept beside your check.', found: found.trim() });
      setFound('');
    } catch (cause) { setResult({ words: cause instanceof Error ? cause.message : 'That could not be saved. Try again.' }); }
    finally { setBusy(false); }
  };
  return <section aria-labelledby={`${id}-earlier`} className="noesis-forge__earlier">
    <h3 id={`${id}-earlier`} className="noesis-forge__ask">You left this check on {longDate(check.dateCreated)}</h3>
    <blockquote>{check.text}</blockquote>
    {answers.length > 0 && <ul className="grid gap-1 text-sm">{answers.map((entry) => <li key={entry.id}><b>{longDate(entry.dateCreated)}:</b> {entry.text}</li>)}</ul>}
    <label className="grid gap-1.5 text-sm font-medium">What did you find?
      <Textarea rows={2} maxLength={800} value={found} onChange={(event) => setFound(event.target.value)} /></label>
    <div className="flex flex-wrap gap-2">{CHECK_RESULTS.map((choice) => <Button key={choice.id} type="button" size="sm" variant="outline" className="min-h-11" disabled={busy || (choice.id !== 'unsure' && !found.trim())} onClick={() => void answer(choice)}>{choice.label}</Button>)}</div>
    {result && <div ref={told} tabIndex={-1} role="status" className="grid justify-items-start gap-2"><p>{result.words}</p>
      {result.found && <Button type="button" className="min-h-11" onClick={() => onClimb(climbAgain(check, result.found!, crypto.randomUUID()))}>Climb again with what you found</Button>}</div>}
  </section>;
}
