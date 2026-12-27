'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ChairsStage } from '@/components/Exercises/ChairsStage';
import { AskNoesis, BoardNote, LOOK_BY, longDate, ORIGIN, recordPath, RecordPicker, Sureness, Tray } from '@/components/Exercises/forge-parts';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import {
  CHAIRS_ASKS, CHAIRS_GAME, CHAIRS_LINE_LIMIT, HEARD_BACK, HEARD_LIMIT, HEARD_TEXT_LIMIT, LEFT_IT, REWORDED,
  askByLine, askShape, canCheck, chairsAnswers, chairsAskWaits, chairsContext, chairsDue, chairsDueNow, chairsEnvelope, chairsFromRecord, chairsKind, chairsLine, chairsShelfRound, chairsSource, chairsStep,
  coverPassages, emptyChairs, guessLocked, hear, hearBack, missedParts, nextChairsShelf, onPage, ownChairWords, packChairs, partsOf, pastMisses, readChairs, readChairsReplies, rehear, reopen, saidLine, seatOf, settle, shelfChairs, toggleMissed, unhear, waitingChairs, waitingChairsFor, withoutSealed,
  type AskShape, type ChairsAsk, type ChairsRound, type Heard, type Nod, type SavedQuote,
} from '@/lib/chairs-round';
import { CHAIRS_SHELF } from '@/lib/chairs-shelf';
import { fromRecord, ROUND_TEXT_LIMIT, roundRecords, same, whose, type BoardReply } from '@/lib/instrument-round';
import { motionResponds } from '@/lib/motion';
import { PIECE_RECORD_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import type { RoomFinding } from '@/lib/room-findings';
import type { AiSettings } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

type Note = BoardReply & { id: string; ask: ChairsAsk };
type Field = 'side' | 'guess' | 'ask';
type Move = 'side' | 'guess' | 'say' | 'ask';
const NODS: { id: Nod; label: string }[] = [{ id: 'yes', label: 'They agreed' }, { id: 'no', label: 'They said not quite' }, { id: 'unsure', label: 'I haven’t checked' }];
const SHAPES: Record<AskShape, (who: string) => string> = {
  open: () => 'This leaves room for more than a yes or no.',
  why: () => 'A “why” to someone’s face can sound like blame. Could it start with “What”?',
  check: () => 'This checks whether you heard right.',
  guess: () => 'This tests your guess. A yes or no could be all you get back.',
  closed: () => 'This can be answered with a yes or no. Starting with “What” leaves more room.',
  push: () => 'This may sound like an argument. What would you like to know?',
  statement: () => 'This is a statement. What would you like to know?',
};
/** Where a round can also be written, on the item it is about. Only when the person ticks it. */
export type AlsoSave = (round: ChairsRound) => { label: string; done: string; save: (text: string, noteId: string) => Promise<void> } | null;

/**
 * Two Chairs, played with your own words. Your side in one chair, your guess in
 * the other, and then what they really said.
 */
export function ChairsBoard({ records, bare, quotes, findings, findingsLoading, onKeep, alsoSave, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[];
  /** Works and Inquiries with nothing written on them yet. A round can still be about one. */
  bare: PieceRecord[];
  /** Saved passages, which are the only saved words that belong to someone else. */
  quotes: SavedQuote[];
  findings: RoomFinding[];
  findingsLoading?: boolean;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  alsoSave: AlsoSave;
  aiSettings?: AiSettings;
  reviewMode: boolean;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
}) {
  const id = useId();
  const path = recordPath(reviewMode);
  const fromItem = (record: PieceRecord) => chairsFromRecord(record, quotes, path(record));
  const home = startWith ? [...records, ...bare].find((record) => record.key === startWith) : undefined;
  const leftKey = storageKey && `${storageKey}:left`;
  const [round, setRound] = useState<ChairsRound | null>(() => {
    const last = storageKey ? readChairs(readBrowserPreference(storageKey, 'sessionStorage')) : null;
    return last && !last.saved ? last : home ? fromItem(home) : null;
  });
  const [left, setLeft] = useState<ChairsRound | null>(() => {
    const last = storageKey ? readChairs(readBrowserPreference(storageKey, 'sessionStorage')) : null;
    return last?.saved ? last : leftKey ? readChairs(readBrowserPreference(leftKey, 'sessionStorage')) : null;
  });
  const [asked, setAsked] = useState(false);
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  const [more, setMore] = useState(false);
  const [fixing, setFixing] = useState('');
  const shown = useRef(new Set<string>());
  useEffect(() => { notes.forEach((note) => shown.current.add(note.id)); }, [notes]);
  const root = useRef<HTMLDivElement>(null);
  const [next, setNext] = useState<{ spot: string } | null>(null);
  const go = (spot: string) => setNext({ spot });
  // Opened on something already chosen, so start at the step and not at a button.
  useEffect(() => { root.current?.querySelector<HTMLElement>('[data-spot="head"]')?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const target = next && root.current?.querySelector<HTMLElement>(`[data-spot="${CSS.escape(next.spot)}"]`);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  useEffect(() => { if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage'); }, [round, storageKey]);
  useEffect(() => { if (leftKey) writeBrowserPreference(leftKey, left ? JSON.stringify(left) : '', 'sessionStorage'); }, [left, leftKey]);
  const shelfKey = storageKey && `${storageKey}:shelf`;
  const [played, setPlayed] = useState<string[]>(() => {
    try { const list: unknown = JSON.parse((shelfKey && readBrowserPreference(shelfKey)) || '[]'); return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []; } catch { return []; }
  });

  const itemKey = !round?.source ? '' : round.source.type === 'annotation' ? `annotation:${round.source.parent}:${round.source.id}` : `${round.source.type}:${round.source.id}`;
  // A passage that is still face down is kept out of the tray, and away from Noesis, too.
  const hidden = round?.sealed?.text;
  const open = withoutSealed(records, round);
  const item = open.find((record) => record.key === itemKey);
  const tray = open.find((record) => record.key === trayKey) ?? item;

  const markNoted = useCallback((noted: { id: string; text: string }) => setRound((now) => now && { ...now, noted }), []);
  const markSaved = useCallback((id: string) => setRound((now) => now && { ...now, saved: true, keptAs: id }), []);
  const change = (now: ChairsRound) => setRound({ ...now, saved: undefined });
  const worked = (one: ChairsRound) => Boolean(one.guess.trim() || one.heard.length || one.ask.trim() || (one.side.trim() && (!one.sideFrom || one.sideFrom === 'you')));
  const begin = (now: ChairsRound | null, toWaiting = false) => {
    if (round && worked(round)) setLeft(round);
    setAsked(!now && !toWaiting); setRound(now); setNotes([]); setSaid(''); setTrayKey(''); setMore(false); setFixing('');
    if (now?.shelf && !played.includes(now.shelf)) {
      const list = [...played, now.shelf]; setPlayed(list);
      if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list));
    }
    if (now) go('head');
  };
  const undo = () => { if (!left) return; setRound(left); setNotes([]); setMore(false); setFixing(''); setLeft(round && worked(round) ? round : null); setSaid('Your round is back.'); go('head'); };
  const move = (now: ChairsRound, words = '') => { change(now); setSaid(words); go(chairsStep(now) === 'keep' ? 'keep' : 'head'); };
  /** An emptied box is a move taken back. */
  const write = (key: 'side' | 'guess' | 'back' | 'ask', step: Move, value: string) => {
    if (!round) return;
    const credit = key === 'back' ? {} : { [`${key}From`]: key === 'side' ? (round.sideFrom && value.trim() ? whose({ text: round.side, from: round.sideFrom }, value) : 'you') : whose(round.ideas?.[key], value) };
    const now = { ...round, ...credit, [key]: value, ...(key === 'back' && { nod: null }), ...(key === 'ask' && value.trim() && { quiet: undefined }) };
    change(value.trim() ? now : reopen(now, step));
  };
  const put = (entry: Pick<RecordPiece, 'role' | 'text'>, to: Field) => {
    if (!round || (to === 'guess' && guessLocked(round))) return;
    const { text } = fromRecord(entry, '');
    change({ ...round, [to]: text, [`${to}From`]: 'record', ...(to !== 'side' && { ideas: { ...round.ideas, [to]: { text, from: 'record' } } }), ...(to === 'ask' && { quiet: undefined }) }); go(to);
  };
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    const found = tray?.pieces.find((entry) => `tray:${entry.id}` === dragged);
    if (found) put(found, target as Field);
  }, (_dragged, target) => target === 'side' || target === 'ask' || (target === 'guess' && Boolean(round) && !guessLocked(round!)));

  if (!round || chairsStep(round) === 'who') return <Door key={round ? itemKey : 'door'} id={id} about={round} records={records} bare={bare} quotes={quotes} asked={asked} played={played} findings={findingsLoading ? [] : findings} onKeep={onKeep}
    onBegin={begin} onName={(who, matter) => round && begin({ ...round, who, matter })} onRecord={(record) => begin(fromItem(record))} onUndo={left ? undo : undefined} onElse={round && !home ? () => begin(null) : undefined} />;

  const step = chairsStep(round);
  const who = round.who.trim();
  const seat = seatOf(round);
  const shelf = chairsShelfRound(round);
  const pieces = round.heard.flatMap(partsOf);
  const out = round.heard.length < HEARD_LIMIT ? round.out ?? [] : [];
  const locked = guessLocked(round);
  const missed = missedParts(round);
  const source = chairsSource(round);
  const before = findings.filter((finding) => !round.started || (finding.dateCreated || '') < round.started);
  // Looked up among everything, so an answer given a moment ago counts.
  const earlier = source && !findingsLoading ? waitingChairsFor(findings, source).find((entry) => before.includes(entry) && entry.id !== round.answers) : undefined;
  const stillWaiting = findingsLoading ? [] : waitingChairs(findings).filter((entry) => entry.id !== round.answers);
  const waiting = home ? 0 : stillWaiting.length;
  const past = findingsLoading ? [] : pastMisses(findings, round);
  const page = onPage(round);
  const compared = ['say', 'ask', 'keep'].includes(step) && round.heard.length > 0;
  const shape = askShape(round.ask, round.guess);
  const own = ownChairWords(round);
  const [head, hint] = {
    who: ['', ''],
    side: round.sealed ? ['What do you think first?', `Your own view, before you hear ${who}.`] : ['Say your side first', 'A sentence or two. Say it the way you’d say it to a friend.'],
    guess: round.sealed ? [`Now sit in ${who}’s chair`, 'You saved a passage. From memory, what does it say, and why?'] : [`Now sit in ${who}’s chair`, 'What’s behind their side? This is your guess, so make it a fair one.'],
    hear: shelf ? shelf.said ? [`Hear what ${who} said`, 'Your guess is in. Turn the chair.'] : [`Ask ${who} something`, 'Pick a question. Each one gets a different answer.']
      : round.sealed ? ['Turn the other chair', `Your guess is in. Now hear ${who}.`] : [`What did ${who} really say?`, 'If you have their words, put them in the chair. If you don’t, that’s useful to know.'],
    compare: ['What did your guess miss?', `Tap any part of ${who}’s words that wasn’t in it.`],
    say: ['Say their point back', `Use words ${who} would recognize. You don’t have to agree with it.`],
    ask: ['What do you still need to ask?', page ? 'Something to take back to the text, or nothing.' : round.heard.length ? `One question for ${who}, or none.` : `You have a guess, not an answer. What would you ask ${who}?`],
    keep: [round.heard.length ? 'You’ve sat in both chairs' : `${who}’s chair is still empty`, round.heard.length ? 'You can still change anything but the guess.' : 'Your guess stays a guess until you hear from them.'],
  }[step];

  const noteList = (ask: ChairsAsk) => notes.filter((note) => note.ask === ask).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    // It can start a guess for someone who is stuck. It never takes the place of theirs.
    const field: Field | null = ask === 'strongest' && !locked && !round.guess.trim() ? 'guess' : ask === 'question' && ['ask', 'keep'].includes(step) ? 'ask' : null;
    return <div key={note.id} className="noesis-chairs__noted"><BoardNote note={note} still={shown.current.has(note.id)} onDismiss={done} useLabel={field === 'guess' ? 'Use as my guess' : 'Use this question'}
      onUse={field ? () => { const text = note.text.slice(0, ROUND_TEXT_LIMIT); change({ ...round, [field]: text, [`${field}From`]: 'noesis', ideas: { ...round.ideas, [field]: { text, from: 'noesis' } }, ...(field === 'guess' && { sure: null }), ...(field === 'ask' && { quiet: undefined }) }); done(); go(field); } : undefined} />
      {(ask === 'strongest' || ask === 'ask') && <p className="noesis-chairs__not">Noesis’s idea. {who} didn’t say this.</p>}</div>;
  });
  // Words still being typed stay in their box, unless they are the ones going in.
  const listen = (entries: Heard[]) => {
    const typing = round.typing?.text.trim() && !entries.some((entry) => same(entry.text) === same(round.typing!.text)) ? round.typing : undefined;
    setMore(Boolean(typing)); move(settle(entries.reduce(hear, { ...round, typing }), 'hear'), `${who} has been heard.`);
  };
  const askMade = (question: { ask: string; reply: string }) => listen([{ id: crypto.randomUUID(), text: question.reply, from: 'example', exact: true, asked: question.ask }]);
  const askable = shelf?.asks.filter((question) => !round.heard.some((entry) => entry.asked === question.ask)) ?? [];
  const entry = <HearBox id={id} who={who} round={round} quotes={quotes.filter((quote) => (!hidden || !same(quote.text).startsWith(same(hidden).slice(0, 120))) && !round.heard.some((entry) => entry.label === quote.source && same(quote.text).startsWith(same(entry.text).slice(0, 120))))} path={(quote) => { const record = records.find((one) => one.key === quote.key); return record && path(record); }} onTyping={(typing) => change({ ...round, typing })} onHear={(one) => listen([one])} />;
  const credit = (from: ChairsRound['guessFrom'], text: string) => from && from !== 'you' && text ? ` · ${ORIGIN[from]}` : '';

  return (
    <div ref={root} className="noesis-forge noesis-chairs" data-dragging={dragging || undefined}>
      <div className="noesis-forge__bar">
        <p className="noesis-eyebrow text-muted-foreground">{shelf ? `A made-up round: ${shelf.topic}` : round.source ? `${PIECE_RECORD_LABELS[round.source.type]}: ${round.source.title}` : 'Something you brought'}</p>
        <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}{waiting > 0 && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => begin(null, true)}>{waiting === 1 ? '1 question waiting' : `${waiting} questions waiting`}</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? fromItem(home) : null)}>{home ? 'Start again' : 'Bring something else'}</Button></div>
      </div>
      {earlier && <Earlier key={earlier.id} kept={earlier} findings={findings} onKeep={onKeep} onHeard={(now) => begin({ ...now, source: round.source })} />}
      <p className="sr-only" role="status">{said}</p>

      <div className="noesis-forge__cols"><div className="noesis-forge__main">
        <div className="noesis-forge__scene" data-step={step}>
          <header>
            <h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{head}</h3>
            <p className="noesis-forge__hint">{hint}</p>
          </header>
          <p className="noesis-chairs__matter">{round.matter}</p>
          <ChairsStage light={step === 'compare' ? 'theirs' : step === 'keep' && round.heard.length > 0 ? 'both' : seat} guessed={locked || !['side', 'guess'].includes(step)} said={pieces.map((part) => round.missed.includes(part.key))} turned={seat === 'theirs' || round.heard.length > 0} />
          <div className="noesis-chairs__pair">
            <section className="noesis-chairs__side" data-side="mine" data-on={seat === 'mine' || undefined} aria-label="Your chair" {...zone('side')}>
              <h4>Your chair{seat === 'mine' && <span>You’re here</span>}</h4>
              {step !== 'compare' && <label className="noesis-chairs__card noesis-chairs__mine"><b>My side{credit(round.sideFrom, round.side)}</b>
                <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.side} data-spot="side" placeholder="I think…" onChange={(event) => write('side', 'side', event.target.value)} /></label>}
              {locked && <div className="noesis-chairs__card noesis-chairs__mine" data-guess><b>My guess{credit(round.guessFrom, round.guess)}{round.sure && ` · ${round.sure}`}</b><p>{round.guess}</p></div>}
              {step === 'compare' && <div className="noesis-chairs__card noesis-chairs__mine"><b>My side{credit(round.sideFrom, round.side)}</b><p>{round.side}</p></div>}
              {/* Once they have been heard, their chair holds nothing but their own words. */}
              {locked && <>{noteList('strongest')}{noteList('compare')}</>}
              {step === 'side' && <button type="button" className="noesis-forge__next" disabled={!round.side.trim()} onClick={() => move(settle(round, 'side'))}>That’s my side</button>}
              {shelf && askable.length > 0 && (step === 'hear' || (round.heard.length < HEARD_LIMIT && (step === 'compare' || more))) && <fieldset className="noesis-chairs__asks"><legend>{step === 'hear' ? `Ask ${who}` : `Or ask ${who} something else`}</legend>{askable.map((question) => <button key={question.ask} type="button" onClick={() => askMade(question)}>{question.ask}</button>)}</fieldset>}
          {compared && <div className="noesis-chairs__slip"><label><b>{who}’s point, in my words</b>
              <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.back} data-spot="back" placeholder={`What matters to ${who} is…`} onChange={(event) => write('back', 'say', event.target.value)} /></label>
            {own.length > 0 && <p className="noesis-chairs__ear">{own.map((word) => `“${word}”`).join(', ')} may be your side talking. Would {who} put it that way?</p>}
            {step === 'say' ? <button type="button" className="noesis-forge__next" disabled={!round.back.trim()} onClick={() => move(settle(round, 'say'))}>{shelf || !canCheck(round) ? 'That’s their point' : `${who} would recognize that`}</button>
              : canCheck(round) && <fieldset className="noesis-chairs__nod"><legend>Have you tried it on {who}?</legend>{NODS.map((nod) => <button key={nod.id} type="button" aria-pressed={round.nod === nod.id} onClick={() => change({ ...round, nod: round.nod === nod.id ? null : nod.id })}>{nod.label}</button>)}</fieldset>}
          </div>}
          {(step === 'ask' || step === 'keep') && !shelf && !round.quiet && <div className="noesis-chairs__slip" data-ask {...zone('ask')}><label><b>{page ? 'My question about this' : `My question for ${who}`}{credit(round.askFrom, round.ask)}</b>
              <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.ask} data-spot="ask" placeholder="What…" onChange={(event) => write('ask', 'ask', event.target.value)} /></label>
            {shape && !page && <p className="noesis-chairs__ear" data-shape={shape}>{SHAPES[shape](who)}</p>}
            {noteList('question')}
            {step === 'ask' && <div className="flex flex-wrap gap-2"><button type="button" className="noesis-forge__next" disabled={!round.ask.trim()} onClick={() => move(settle(round, 'ask'))}>That’s my question</button>
              <button type="button" className="noesis-chairs__empty" onClick={() => move(settle({ ...round, ask: '', askFrom: undefined, quiet: true }, 'ask'))}>{round.heard.length ? 'I don’t need to ask' : 'Leave the chair empty'}</button></div>}
          </div>}
          {step === 'keep' && !shelf && round.quiet && <button type="button" className="noesis-chairs__small" onClick={() => move(reopen({ ...round, quiet: undefined }, 'ask'))}>Ask something after all</button>}
            </section>
            <section className="noesis-chairs__side" data-side="theirs" data-on={seat === 'theirs' || undefined} aria-label={`${who}’s chair`} {...zone('guess')}>
              <h4>{who}’s chair{seat === 'theirs' && <span>You’re here</span>}</h4>
              {step === 'side' ? <p className="noesis-forge__empty">Its back is to you for now.</p>
                : locked ? null
                : <label className="noesis-chairs__card" data-guess><b>My guess{credit(round.guessFrom, round.guess)}</b>
                  <Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.guess} data-spot="guess" placeholder={round.sealed ? 'I think it says…' : 'Maybe it’s because…'} onChange={(event) => write('guess', 'guess', event.target.value)} /></label>}
              {step === 'guess' && <>{round.guess.trim() && <Sureness label="How sure are you?" value={round.sure} onChange={(sure) => change({ ...round, sure })} />}
                <button type="button" className="noesis-forge__next" disabled={!round.guess.trim()} onClick={() => move(settle(round, 'guess'))}>That’s my guess</button></>}
              {!locked && noteList('strongest')}
              {round.heard.map((entry) => <div key={entry.id} className="noesis-chairs__card noesis-chairs__heard" data-exact={entry.exact || undefined}>
                {entry.asked && <small>You asked: {entry.asked}</small>}
                <b>{entry.exact ? `What ${who} said` : `What ${who} said, as I remember it`}{shelf ? ' · Example' : ''}</b>
                {fixing === entry.id ? <FixWords entry={entry} onDone={(now) => { setFixing(''); if (now) { const next = rehear(round, entry.id, now.text, now.exact); if (next !== round) return move(next, 'Their words are changed. Check what you missed.'); } go(`fix:${entry.id}`); }} />
                  : <div className="noesis-chairs__parts" role="group" aria-label={step === 'compare' ? `${who}’s words. Pick the parts your guess missed.` : `${who}’s words`}>{partsOf(entry).map((part, index) => step === 'compare'
                    ? <button key={part.key} type="button" style={{ animationDelay: `${.25 + index * .18}s` }} aria-pressed={round.missed.includes(part.key)} onClick={() => change(toggleMissed(round, part.key))}>{part.text}</button>
                    : <span key={part.key} data-missed={round.missed.includes(part.key) || undefined}>{round.missed.includes(part.key) && <span className="sr-only">Missed: </span>}{part.text}</span>)}</div>}
                {entry.href && <a href={entry.href} target="_blank" rel="noopener">Open {entry.label}</a>}
                {!shelf && fixing !== entry.id && <div className="flex flex-wrap gap-x-4">{entry.from === 'you' && <button type="button" className="noesis-chairs__small" data-spot={`fix:${entry.id}`} onClick={() => setFixing(entry.id)}>Change these words</button>}
                  <button type="button" className="noesis-chairs__small" onClick={() => { move(unhear(round, entry.id), 'Taken out of the chair.'); }}>Take it out</button></div>}
              </div>)}
              {step === 'hear' && (shelf?.said || round.sealed) && <button type="button" className="noesis-forge__next" onClick={() => listen(shelf?.said ? shelf.said.map((text) => ({ id: crypto.randomUUID(), text, from: 'example', exact: true })) : [round.sealed!])}>Turn the chair</button>}
              {step === 'hear' && !shelf && !round.sealed && <>{entry}<button type="button" className="noesis-chairs__empty" onClick={() => move(settle(round, 'hear'))}>I haven’t heard from {who} yet</button></>}
              {out.map((entry) => <button key={entry.id} type="button" className="noesis-chairs__small" onClick={() => listen([entry])}>Put back “{entry.text.length > 60 ? `${entry.text.slice(0, 59)}…` : entry.text}”</button>)}
              {!out.length && Boolean(round.out?.length) && <p className="noesis-chairs__unsaid">Three fit in the chair, so {round.out!.map((entry) => `“${entry.text.length > 60 ? `${entry.text.slice(0, 59)}…` : entry.text}”`).join(' and ')} {round.out!.length > 1 ? 'are' : 'is'} set aside. Take one out to put {round.out!.length > 1 ? 'them' : 'it'} back.</p>}
              {step === 'compare' && <button type="button" className="noesis-forge__next" onClick={() => move(settle({ ...round, unsaid: undefined }, 'compare'))}>{missed.length ? 'That’s what I missed' : 'My guess had it all'}</button>}
              {step === 'compare' && <button type="button" className="noesis-chairs__empty" onClick={() => move(settle({ ...round, unsaid: true }, 'compare'))}>{who} didn’t say why</button>}
              {compared && <button type="button" className="noesis-chairs__small" onClick={() => move(reopen(round, 'compare'))}>Look again at what I missed</button>}
              {compared && round.unsaid && <p className="noesis-chairs__unsaid">{who} didn’t say why, so your guess is still a guess.</p>}
              {step !== 'hear' && round.heard.length > 0 && round.heard.length < HEARD_LIMIT && !(shelf && (more || step === 'compare' || !askable.length)) && (more ? entry : <button type="button" className="noesis-chairs__small" onClick={() => { setMore(true); go('typing'); }}>{shelf ? `Ask ${who} something else` : `Add something else ${who} said`}</button>)}
            </section>
          </div>

          {compared && past.length > 0 && <aside className="noesis-chairs__past" aria-label={`Earlier rounds with ${who}`}><b>What you missed with {who} before</b>
            <ul>{past.map((miss) => <li key={miss.id}><span>{longDate(miss.date)}, {miss.matter}:</span> {miss.missed.join('; ')}</li>)}</ul><p>Is it the same thing again?</p></aside>}

          {aiSettings?.aiAssistanceEnabled && <AskNoesis key={`ask:${itemKey}:${round.started}`} asks={CHAIRS_ASKS} own="ask" waits={(ask, stuck) => chairsAskWaits(ask, round, stuck)}
            envelope={(ask, reading, question, depth) => chairsEnvelope(ask, round, reading, question, depth)} read={readChairsReplies}
            records={itemKey ? roundRecords(itemKey, open, path) : []} aiSettings={aiSettings}
            onReplies={(ask, replies) => {
              setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]);
              setSaid({ strongest: `Noesis left an idea. It isn’t ${who} speaking.`, compare: 'Noesis compared the two.', question: 'Noesis drafted a question.', ask: 'Noesis answered.' }[ask]);
            }} />}
          {!['ask', 'keep'].includes(step) && noteList('question')}
          {round.quiet && step === 'keep' && noteList('question')}
          {noteList('ask')}
        </div>

        {step === 'keep' && <Keep key={round.started} round={round} findings={findings} also={alsoSave(round)} onChange={change} onKeep={onKeep} onSaved={markSaved} onNoted={markNoted} fixing={Boolean(fixing)} onPutIn={(entry) => listen([entry])}
          after={shelf && <aside className="noesis-chairs__after"><b>What we’d say</b>{shelf.asks.length > 0 && <ol>{shelf.asks.map((question) => <li key={question.ask}>{question.ask}{round.heard.some((entry) => entry.asked === question.ask) && <b> You asked this</b>}</li>)}</ol>}<p>{shelf.after}</p>
            <Button type="button" className="min-h-11 w-fit" onClick={() => begin(shelfChairs(nextChairsShelf(played)))}>Play another</Button></aside>} />}
      </div>
      {tray ? <Tray record={tray} records={open} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.side, round.guess, round.ask]}
        targets={[{ id: 'side', label: 'My side' }, ...(step === 'side' || locked ? [] : [{ id: 'guess', label: 'My guess' }]), ...(['ask', 'keep'].includes(step) ? [{ id: 'ask', label: 'My question' }] : [])]} onAdd={(entry, to) => put(entry, to as Field)} />
        : open.length > 0 && !shelf && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={open} value="" onPick={setTrayKey} /></div>}
      </div>
    </div>
  );
}

/** Their real words: typed in, or a passage already saved. There is no way to have Noesis fill this in. */
function HearBox({ id, who, round, quotes, path, onTyping, onHear }: { id: string; who: string; round: ChairsRound; quotes: SavedQuote[]; path: (quote: SavedQuote) => string | undefined; onTyping: (typing: { text: string; exact: boolean }) => void; onHear: (entry: Heard) => void }) {
  const { text, exact } = round.typing ?? { text: '', exact: false };
  const already = round.heard.some((entry) => same(entry.text) === same(text));
  return <div className="noesis-chairs__slip"><label><b>What {who} said</b>
      <Textarea rows={2} maxLength={HEARD_TEXT_LIMIT} value={text} data-spot="typing" placeholder="Type it, or paste their message" onChange={(event) => onTyping({ text: event.target.value, exact })} /></label>
    <Exactly exact={exact} onChange={(on) => onTyping({ text, exact: on })} />
    <button type="button" className="noesis-forge__next" disabled={!text.trim() || already} onClick={() => onHear({ id: crypto.randomUUID(), text, from: 'you', exact })}>Put it in the chair</button>
    {already && text.trim() && <p role="status" className="text-sm">Those words are already in the chair.</p>}
    {quotes.length > 0 && <label className="noesis-chairs__pick" htmlFor={`${id}-quote`}>Or use a passage you saved
      <select id={`${id}-quote`} value="" onChange={(event) => { const quote = quotes.find((one) => one.key === event.target.value); if (quote) onHear({ id: crypto.randomUUID(), text: quote.text, from: 'record', exact: true, label: quote.source, href: path(quote) }); }}>
        <option value="">Choose a passage</option>{quotes.map((quote) => <option key={quote.key} value={quote.key}>{quote.who}: {quote.text.slice(0, 80)}</option>)}</select></label>}
  </div>;
}

/** Better words, written over the old ones. The old ones stay until these are done. Escape keeps them. */
function FixWords({ entry, onDone }: { entry: Heard; onDone: (now: { text: string; exact: boolean } | null) => void }) {
  const [text, setText] = useState(entry.text);
  const [exact, setExact] = useState(entry.exact);
  const box = useRef<HTMLTextAreaElement>(null);
  const leave = useRef(onDone);
  leave.current = onDone;
  useEffect(() => {
    box.current?.focus(); box.current?.setSelectionRange(box.current.value.length, box.current.value.length);
    // Caught before the sheet hears it and closes.
    const key = (event: KeyboardEvent) => { if (event.key !== 'Escape') return; event.preventDefault(); event.stopPropagation(); leave.current(null); };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  return <div className="grid gap-2"><Textarea ref={box} rows={2} maxLength={HEARD_TEXT_LIMIT} value={text} aria-label="Their words" onChange={(event) => setText(event.target.value)} />
    <Exactly exact={exact} onChange={setExact} />
    <div className="flex flex-wrap gap-2"><button type="button" className="noesis-forge__next" disabled={!text.trim()} onClick={() => onDone({ text, exact })}>Done</button><button type="button" className="noesis-chairs__small" onClick={() => onDone(null)}>Keep the old words</button></div></div>;
}

function Exactly({ exact, onChange }: { exact: boolean; onChange: (exact: boolean) => void }) {
  return <fieldset className="noesis-chairs__nod"><legend className="sr-only">How close is this to what they said?</legend>
    {[{ on: true, label: 'Word for word' }, { on: false, label: 'As I remember it' }].map((choice) => <button key={choice.label} type="button" aria-pressed={exact === choice.on} onClick={() => onChange(choice.on)}>{choice.label}</button>)}</fieldset>;
}

function Door({ id, about, records, bare, quotes, asked, played, findings, onKeep, onBegin, onName, onRecord, onUndo, onElse }: {
  id: string; about: ChairsRound | null; records: PieceRecord[]; bare: PieceRecord[]; quotes: SavedQuote[]; asked: boolean; played: string[]; findings: RoomFinding[];
  onKeep: (draft: RoomFindingDraft) => Promise<void>; onBegin: (round: ChairsRound) => void; onName: (who: string, matter: string) => void; onRecord: (record: PieceRecord) => void; onUndo?: () => void; onElse?: () => void;
}) {
  const [who, setWho] = useState(about?.who ?? '');
  const [matter, setMatter] = useState(about?.matter ?? '');
  const [opened, setOpened] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const door = useRef<HTMLDivElement>(null);
  const toForm = useRef(asked || Boolean(about));
  useEffect(() => { ((!toForm.current && door.current?.querySelector<HTMLElement>('.noesis-forge__medal')) || door.current?.querySelector('input'))?.focus(); }, []);
  const source = about && chairsSource(about);
  const open = source ? waitingChairsFor(findings, source) : waitingChairs(findings);
  const waiting = all ? open : open.slice(0, 3);
  const kept = findings.find((finding) => finding.id === opened);
  const offer = nextChairsShelf([...played, ...skipped]);
  const passages = new Set(quotes.map((quote) => quote.key));
  const ready = Boolean(who.trim() && matter.trim());
  return <div ref={door} className="noesis-forge noesis-chairs noesis-forge__bring" data-alone={about ? true : undefined}>
    {(onUndo || onElse) && <div className="noesis-forge__wide flex flex-wrap gap-2">{onUndo && <Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button>}{onElse && <Button type="button" variant="ghost" className="min-h-11" onClick={onElse}>Bring something else</Button>}</div>}
    {(waiting.length > 0 || kept) && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}>
      <h3 id={`${id}-waiting`} className="noesis-forge__ask">Questions you meant to ask</h3>
      <ul>{waiting.map((entry) => { const was = readChairs(entry.round ?? null), due = chairsDueNow(findings, entry); return <li key={entry.id}><button type="button" className="noesis-forge__medal" aria-expanded={opened === entry.id} onClick={() => setOpened(opened === entry.id ? null : entry.id)}><span>{due ? `By ${due}` : `Set ${longDate(entry.dateCreated)}`}</span>{was ? onPage(was) ? `${was.who}: ${was.ask}` : `Ask ${was.who}: ${was.ask}` : entry.text}</button></li>; })}</ul>
      {waiting.length < open.length && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setAll(true)}>Show all {open.length}</Button>}
      {kept && <Earlier key={kept.id} kept={kept} findings={findings} onKeep={onKeep} onHeard={(now) => { const from = kept.source && [...records, ...bare].find((record) => record.type === kept.source!.type && record.id === kept.source!.id); onBegin({ ...now, ...(from && { source: { type: from.type, id: from.id, title: from.title, ...(from.parent && { parent: from.parent }) } }) }); }} />}
    </section>}
    <form className="noesis-forge__scene" onSubmit={(event) => { event.preventDefault(); if (ready) { if (about) onName(who, matter); else onBegin(emptyChairs(who, matter)); } }}>
      <h3 className="noesis-forge__ask">Who’s in the other chair?</h3>
      <p className="noesis-forge__hint">{about ? 'Someone who’d see this differently from you.' : 'Someone you disagree with, or don’t quite understand.'}</p>
      <ChairsStage light="mine" turned={Boolean(who.trim())} />
      <div className="noesis-chairs__who">
        <label>Their name<Input value={who} maxLength={60} placeholder="Sam" autoComplete="off" onChange={(event) => setWho(event.target.value)} /></label>
        <label>What it’s about<Textarea rows={1} value={matter} maxLength={160} placeholder="Who does which chores" onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} onChange={(event) => setMatter(event.target.value)} /></label>
      </div>
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!ready}>Sit down</Button>
    </form>
    {!about && <div className="noesis-forge__shelfside">
      {records.length + bare.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or start from something you saved" records={[...coverPassages(records.filter((record) => passages.has(record.key)), quotes), ...records.filter((record) => record.type !== 'annotation'), ...bare.filter((record) => record.type === 'work')]} value="" onPick={(key) => { const found = [...records, ...bare].find((record) => record.key === key); if (found) onRecord(found); }} /></div>}
      <div className="grid gap-2">
        <button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfChairs(offer))}><span>Or play a made-up one</span>{offer.matter}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= CHAIRS_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button>
      </div>
    </div>}
  </div>;
}

function Keep({ round, findings, also, after, fixing, onChange, onSaved, onNoted, onPutIn, onKeep }: {
  round: ChairsRound; findings: RoomFinding[]; also: ReturnType<AlsoSave>; after?: ReactNode; onChange: (round: ChairsRound) => void; onSaved: (id: string) => void; onNoted: (noted: { id: string; text: string }) => void; onPutIn: (entry: Heard) => void; fixing: boolean; onKeep: (draft: RoomFindingDraft) => Promise<void>;
}) {
  const { edit, when = '' } = round;
  const drafted = chairsLine(round);
  const line = edit ? edit.text : drafted;
  const outdated = edit && edit.from !== drafted;
  const asks = Boolean(round.ask.trim()) && !round.shelf;
  const promise = when && asks ? askByLine(when, onPage(round)) : '';
  // The credit stays with the words, even when the line is rewritten.
  const credit = edit && [round.guessFrom, round.askFrom].includes('noesis') && !/Noesis/.test(line) ? 'With an idea from Noesis.' : '';
  const text = line.trim() && [line.trim(), credit, promise].filter(Boolean).join(' ');
  const packed = packChairs(round);
  const [both, setBoth] = useState(Boolean(round.noted));
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');
  const slip = useRef<HTMLTextAreaElement>(null);
  const done = useRef<HTMLParagraphElement>(null);
  // What is on the shelf decides this, not a memory of having pressed the button.
  const copy = findings.find((finding) => finding.game === CHAIRS_GAME && finding.text === text && finding.round === packed && !chairsAnswers(findings, finding).some((answer) => answer.text.startsWith(REWORDED)));
  const reply = round.heard.find((entry) => entry.id === round.reply);
  // The question this began from is closed with what is true of it now: answered, asked in new words, or dropped.
  const closing = reply ? `${HEARD_BACK}. ${saidLine(round.who.trim(), reply, HEARD_TEXT_LIMIT)}` : round.ask.trim() ? `${REWORDED}.` : `${LEFT_IT}.`;
  const answered = !round.answers || findings.some((finding) => finding.answers === round.answers && finding.text === closing);
  const wrote = Boolean(round.noted) && round.noted!.text === text;
  // Typed, and never put in the chair. It is asked about here, because it would not be kept.
  const loose = !round.shelf && round.typing?.text.trim() && !round.heard.some((entry) => same(entry.text) === same(round.typing!.text)) ? round.typing : undefined;
  const older = round.keptAs && round.keptAs !== copy?.id ? waitingChairs(findings).find((finding) => finding.id === round.keptAs) : undefined;
  const saved = state !== 'saving' && Boolean(copy) && answered && !older;
  const waits = Boolean(copy) && waitingChairs(findings).some((finding) => finding.id === copy!.id);
  useEffect(() => { if (saved && copy && round.keptAs !== copy.id) onSaved(copy.id); }, [saved, copy, round.keptAs, onSaved]);
  useEffect(() => { const box = slip.current; if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; } }, [line]);
  useEffect(() => { if (state === 'saved') done.current?.focus(); }, [state]);
  const save = async () => {
    setState('saving'); setError('');
    try {
      // A second press after a half-finished save must not write the note twice.
      if (both && also && !wrote) { const noteId = round.noted?.id ?? crypto.randomUUID(); await also.save(text, noteId); onNoted({ id: noteId, text }); }
      // Each part is skipped when it is already there, so a second press only finishes what failed.
      if (!copy) await onKeep({ kind: chairsKind(round), text, prompt: chairsContext(round), game: CHAIRS_GAME, source: chairsSource(round), round: packed });
      if (round.answers && !answered) await onKeep({ kind: 'answer', text: closing, prompt: 'About a question I set in Two chairs.', game: CHAIRS_GAME, source: chairsSource(round), answers: round.answers });
      if (older) await onKeep({ kind: 'answer', text: `${REWORDED}.`, prompt: 'About a question I set in Two chairs.', game: CHAIRS_GAME, source: chairsSource(round), answers: older.id });
      setState('saved');
    } catch (cause) { setState('idle'); setError(cause instanceof Error ? cause.message : 'This could not be saved. Your round is still here.'); }
  };
  return <section aria-label="What you’ll keep" data-spot="keep" tabIndex={-1} className="noesis-forge__settle">
    {after}
    <div className="noesis-forge__cast">
      <label className="noesis-chairs__card noesis-chairs__keep" data-kept={saved || undefined}><b>What you’ll keep</b>
        <Textarea ref={slip} rows={2} maxLength={CHAIRS_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />
        {(credit || promise) && <b>{[credit, promise].filter(Boolean).join(' ')}</b>}
      </label>
      {(outdated || (edit && !line.trim())) && <div className="noesis-forge__recheck"><p>{line.trim() ? 'The round changed after you edited this.' : 'There’s nothing here to keep.'}</p><Button type="button" size="sm" className="min-h-11" onClick={() => onChange({ ...round, edit: undefined })}>Write a fresh one</Button></div>}
      {loose && <div className="noesis-forge__recheck"><p>You typed “{loose.text.trim().slice(0, 80)}{loose.text.trim().length > 80 ? '…' : ''}” but didn’t put it in the chair.</p>
        {round.heard.length < HEARD_LIMIT && <Button type="button" size="sm" className="min-h-11" onClick={() => onPutIn({ id: crypto.randomUUID(), text: loose.text, from: 'you', exact: loose.exact })}>Put it in now</Button>}
        <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => onChange({ ...round, typing: undefined })}>Leave it out</Button></div>}
      {fixing && <p className="text-sm">You’re still changing {round.who.trim()}’s words. Finish that first.</p>}
      {asks && !saved && <fieldset className="noesis-forge__when"><legend>{onPage(round) ? 'When will you look?' : 'When will you ask?'}</legend>
        {LOOK_BY.map(({ label, days }) => { const day = longDate(new Date(Date.now() + days * 86_400_000).toISOString()); return <button key={label} type="button" aria-pressed={when === day} onClick={() => onChange({ ...round, when: when === day ? '' : day })}>{label}</button>; })}
      </fieldset>}
      {also && !saved && <label className="noesis-forge__choice"><input type="checkbox" checked={both} onChange={(event) => setBoth(event.target.checked)} /><span>{also.label}</span></label>}
      <Button type="button" className="min-h-11 w-fit" disabled={!text || state === 'saving' || saved || Boolean(loose) || fixing} onClick={save}>{state === 'saving' ? 'Saving…' : 'Keep it on my shelf'}</Button>
      {saved && <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">Kept on your shelf{also && wrote ? `, and ${also.done}` : ''}.{also && round.noted && !wrote ? ' The note on this Inquiry still has the earlier wording.' : ''}{round.answers && closing.startsWith(LEFT_IT) ? ' Your earlier question won’t wait any more.' : ''}{waits ? ` Your question will be waiting in the room until you ${onPage(round) ? 'find something' : 'hear back'}.` : ''}</p>}
      {error && <p role="alert" className="text-sm">{error}</p>}
    </div>
  </section>;
}

/** A question left for later, waiting for what they said. */
function Earlier({ kept, findings, onKeep, onHeard }: { kept: RoomFinding; findings: RoomFinding[]; onKeep: (draft: RoomFindingDraft) => Promise<void>; onHeard: (round: ChairsRound) => void }) {
  const id = useId();
  const was = readChairs(kept.round ?? null);
  const [text, setText] = useState('');
  const [exact, setExact] = useState(false);
  const [when, setWhen] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const answers = chairsAnswers(findings, kept);
  const told = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (result) told.current?.focus(); }, [result]);
  const who = was?.who.trim() || 'they';
  const page = Boolean(was && onPage(was));
  const answer = async (words: string, then: () => void) => {
    setBusy(true); setResult('');
    try { await onKeep({ kind: 'answer', text: words, prompt: `About the question I set on ${longDate(kept.dateCreated)}: ${was?.ask ?? ''}`.slice(0, 480), game: CHAIRS_GAME, source: kept.source, answers: kept.id }); then(); }
    catch (cause) { setResult(cause instanceof Error ? cause.message : 'That could not be saved. Try again.'); }
    finally { setBusy(false); }
  };
  const heard = (): Heard => ({ id: crypto.randomUUID(), text: text.trim(), from: 'you', exact });
  if (answers.some((entry) => entry.text.startsWith(LEFT_IT))) return <section className="noesis-forge__earlier"><p ref={told} tabIndex={-1} role="status">Left unasked. It won’t wait for you any more.</p></section>;
  return <section aria-labelledby={`${id}-earlier`} className="noesis-forge__earlier">
    <h3 id={`${id}-earlier`} className="noesis-forge__ask">{page ? `You had a question about ${who}` : `You meant to ask ${was ? who : 'this'}`}</h3>
    <blockquote>{was?.ask || kept.text}</blockquote>
    <p className="text-sm">Set on {longDate(kept.dateCreated)}.{chairsDue(kept) ? ` You said you’d ${page ? 'look' : 'ask'} by ${chairsDueNow(findings, kept)}.` : ''}{was?.guess ? ` Your guess then: “${was.guess}”` : ''}</p>
    {answers.length > 0 && <ul className="grid gap-1 text-sm">{answers.map((entry) => <li key={entry.id}><b>{longDate(entry.dateCreated)}:</b> {entry.text}</li>)}</ul>}
    <label className="grid gap-1.5 text-sm font-medium">{page ? `What does ${who} say about it?` : `What did ${who} say?`}<Textarea rows={2} maxLength={HEARD_TEXT_LIMIT} value={text} onChange={(event) => setText(event.target.value)} /></label>
    {text.trim() && <Exactly exact={exact} onChange={setExact} />}
    <Button type="button" className="noesis-chairs__put min-h-11 w-fit" disabled={busy || !text.trim()} onClick={() => { const now = hearBack(kept, heard()); if (now) onHeard(now); else void answer(`${HEARD_BACK}. ${saidLine('They', heard(), HEARD_TEXT_LIMIT)}`, () => setResult('Kept beside your question.')); }}>Put it in the chair</Button>
    <fieldset className="noesis-chairs__nod"><legend>Not yet? Give yourself a new date</legend>{LOOK_BY.map(({ label, days }) => { const day = longDate(new Date(Date.now() + days * 86_400_000).toISOString()); return <button key={label} type="button" disabled={busy} aria-pressed={when === day} onClick={() => { setWhen(day); void answer(`Not yet. ${askByLine(day, page)}`, () => setResult(`Kept. You’ll ${page ? 'look' : 'ask'} by ${day}.`)); }}>{label}</button>; })}</fieldset>
    <Button type="button" size="sm" variant="outline" className="min-h-11 w-fit" disabled={busy} onClick={() => void answer(`${LEFT_IT}.`, () => setResult('Left unasked. It won’t wait for you any more.'))}>{page ? 'Let it go' : 'I won’t ask this'}</Button>
    {result && <p ref={told} tabIndex={-1} role="status">{result}</p>}
  </section>;
}
