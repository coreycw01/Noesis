'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Ravine, SAID, type PlankView } from '@/components/Exercises/BridgeStage';
import { AddLine, AskNoesis, BoardNote, longDate, recordPath, RecordPicker, Reword, Tray, useDraft } from '@/components/Exercises/forge-parts';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import {
  BRIDGE_ASKS, BRIDGE_GAME, BRIDGE_LINE_LIMIT, CALLED, CALLS, CASE_LIMIT, FAMILIAR_LIMIT, PLANK_LIMIT, STILL,
  backTo, beforeOf, bridgeAnswers, bridgeAskWaits, bridgeContext, bridgeEnvelope, bridgeFromRecord, bridgeKind, bridgeLine, bridgeShelfRound, bridgeSource, bridgeStep, bringReady, callOf, callReady, changes, comparisonIn, crossAgain, emptyBridge, familiarOffer, fixed, layPlank, layShelf, liftPlank, lookDraft, madeUp, makeCall,
  namePlank, newProblem, nextBridgeShelf, nextPlank, noteCase, notesOf, OUR_PROBLEM, packBridge, pastBridges, pickCall, plankAt, practiceBridge, pushFor, putFamiliarBack, putMineBack, putPlankBack, readBridge, readBridgeReplies, recallCase, rethink, returnCase, rewordPlank, sendCase, settle, shelfBridge, splitAnalogy, standing, takeFamiliar, takeMine, tested, typeFamiliar, typeMine, untested, waitingCase, worked,
  type BridgeAsk, type BridgeCase, type BridgeRound, type Call, type Plank, type Still,
} from '@/lib/bridge-round';
import { BRIDGE_SHELF } from '@/lib/bridge-shelf';
import { fromRecord, ROUND_TEXT_LIMIT, roundRecords, same, sameSource, type BoardReply } from '@/lib/instrument-round';
import { motionResponds } from '@/lib/motion';
import { PIECE_RECORD_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import type { RoomFinding } from '@/lib/room-findings';
import type { AiSettings } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

type Note = BoardReply & { id: string; ask: BridgeAsk };
type Keep = (draft: RoomFindingDraft) => Promise<void>;
/** Where else a bridge can go, and what has to be chosen first. Nothing is ticked for the person. */
export interface BridgePlace { id: string; label: string; done: string; choose?: { label: string; value: string; options: { value: string; label: string }[]; pick: (value: string) => Partial<BridgeRound> } }
export interface BridgePlaces { list: BridgePlace[]; save: (ids: string[], text: string) => Promise<void> }

const short = (text: string, limit = 60) => text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
const caseLabel = (entry: BridgeCase) => entry.from === 'record' ? `From your notes${entry.label ? `: ${entry.label}` : ''}` : entry.from === 'example' ? 'Made up for this round' : entry.from === 'noesis' ? entry.label || 'From Noesis' : 'Your case';
const ALREADY = 'That one is already across.';
const viewOf = (round: BridgeRound, plank: Plank): PlankView => {
  const call = callOf(plank), waiting = waitingCase(plank), before = beforeOf(round, plank);
  return { id: plank.id, text: plank.text, there: plank.there, here: plank.here, state: waiting ? 'waiting' : call ?? 'laid', note: waiting ? undefined : notesOf(plank).join(call === 'if' ? ', and if ' : '; ') || undefined,
    tag: [plank.from === 'noesis' && 'Noesis’s idea', plank.instead && `Narrower than “${short(plank.instead, 80)}”`, before && `Last time: ${{ holds: 'held', if: 'held with a condition', breaks: 'broke', unsure: 'couldn’t tell' }[before]}`].filter(Boolean).join('. ') || undefined };
};
/** On a phone, everything but the next thing to write starts folded. */
function Fold({ wide, label, open, children }: { wide: boolean; label: string; open?: boolean; children: ReactNode }) {
  const [start] = useState(open);
  return wide ? <>{children}</> : <details className="noesis-span__fold" open={start}><summary>{label}</summary>{children}</details>;
}

/**
 * The Bridge. One bank is something you understand and the other is what
 * you're stuck on. Lay what carries across, then send a case over each plank.
 */
export function BridgeBoard({ records, bare, concepts, openings, passage, findings, findingsLoading, onKeep, places, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[];
  /** Items with nothing written on them yet. A round can still be about one. */
  bare: PieceRecord[];
  concepts: { id: string; name: string; description: string }[];
  /** The sentence each item opens on. */
  openings: Record<string, string>;
  /** Words selected in a Work before the board was opened. */
  passage?: string;
  findings: RoomFinding[]; findingsLoading?: boolean;
  onKeep: Keep; places: (round: BridgeRound) => BridgePlaces | null;
  aiSettings?: AiSettings; reviewMode: boolean;
  startWith?: string; storageKey: string | null;
}) {
  const id = useId();
  const path = recordPath(reviewMode);
  const everything = [...records, ...bare];
  const fromItem = (record: PieceRecord) => { const chosen = record.key === startWith ? passage : undefined; return bridgeFromRecord(record, chosen || openings[record.key], chosen); };
  const home = startWith ? everything.find((record) => record.key === startWith) : undefined;
  const leftKey = storageKey && `${storageKey}:left`;
  const [round, setRound] = useState<BridgeRound | null>(() => {
    const last = storageKey ? readBridge(readBrowserPreference(storageKey, 'sessionStorage')) : null;
    if (last && !last.saved && !(passage && last.passage !== passage)) return last;
    return home ? fromItem(home) : null;
  });
  const [left, setLeft] = useState<BridgeRound | null>(() => {
    const last = storageKey ? readBridge(readBrowserPreference(storageKey, 'sessionStorage')) : null;
    // Opened on other words than last time: the unfinished round is set beside this one, not lost.
    if (last && passage && last.passage !== passage && worked(last)) return last;
    return leftKey ? readBridge(readBrowserPreference(leftKey, 'sessionStorage')) : null;
  });
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  const rewordKey = (now: BridgeRound, plank: string) => storageKey && `${storageKey}:reword:${now.started}:${plank}`;
  const halfDone = (now: BridgeRound, plank: string) => { const key = rewordKey(now, plank); return Boolean(key && readBrowserPreference(key, 'sessionStorage')); };
  const [rewording, setRewording] = useState(() => round?.planks.find((plank) => !fixed(plank) && halfDone(round, plank.id))?.id ?? '');
  const [wideView] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768);
  const [again, setAgain] = useState(false);
  const [acting, setActing] = useState('');
  const [turn, setTurn] = useState(0);
  const [offer, setOffer] = useState(() => Math.floor(Math.random() * 4));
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
    target.scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : next.spot.startsWith('plank:') ? 'nearest' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  useEffect(() => { if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage'); }, [round, storageKey]);
  useEffect(() => { if (leftKey) writeBrowserPreference(leftKey, left ? JSON.stringify(left) : '', 'sessionStorage'); }, [left, leftKey]);
  const shelfKey = storageKey && `${storageKey}:shelf`;
  const [played, setPlayed] = useState<string[]>(() => {
    try { const list: unknown = JSON.parse((shelfKey && readBrowserPreference(shelfKey)) || '[]'); return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []; } catch { return []; }
  });

  const itemKey = round?.source ? `${round.source.type}:${round.source.id}` : '';
  const item = records.find((record) => record.key === itemKey);
  const tray = records.find((record) => record.key === trayKey) ?? item;
  const change = (now: BridgeRound) => setRound(now);
  const markSaved = useCallback(() => setRound((now) => now && !now.saved ? { ...now, saved: true } : now), []);
  const markWrote = useCallback((ids: string[]) => setRound((now) => now && { ...now, wrote: [...new Set([...now.wrote ?? [], ...ids])] }), []);
  const begin = (now: BridgeRound | null) => {
    if (round && worked(round)) setLeft(round);
    setRound(now); setNotes([]); setSaid(''); setTrayKey(''); setRewording(''); setAgain(false); setActing(''); setTurn(0);
    if (now?.shelf && !played.includes(now.shelf)) { const list = [...played, now.shelf]; setPlayed(list); if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list)); }
    if (now) go(now.use === 'own' && now.mine.trim() && bridgeStep(now) === 'bring' && !home ? 'familiar' : 'head');
  };
  const undo = () => { if (!left) return; const back = left; setLeft(round && worked(round) ? round : null); setRound(back); setNotes([]); setRewording(''); setAgain(false); setActing(''); setSaid('Your round is back.'); go('head'); };
  const move = (now: BridgeRound, words = '') => { change(now); setSaid(words); setRewording(''); setAgain(false); setActing(''); go('head'); };

  const step = round ? bridgeStep(round) : 'bring';
  const at = round && step === 'test' ? plankAt(round) : undefined;
  const asking = Boolean(at && !waitingCase(at) && (again || !callOf(at)));
  const put = (entry: Pick<RecordPiece, 'role' | 'text'>, to: string, from = tray) => {
    if (!round) return;
    const piece = fromRecord(entry, crypto.randomUUID());
    if (to === 'mine') { change(takeMine(round, { mine: piece.text, mineFrom: 'record', ...(entry.role === 'passage' && from?.type === 'work' && from.key === itemKey && { passage: entry.text }) })); go('familiar'); return; }
    if (to === 'plank') { const now = layPlank(round, piece); if (now !== round) { change(now); setSaid('Laid across.'); go(`plank:${piece.id}`); } else setSaid(round.planks.length >= PLANK_LIMIT ? 'Six is plenty.' : ALREADY); return; }
    if (to === 'case' && at) { change(sendCase(round, at.id, { ...piece, label: from?.title })); setAgain(false); setSaid('The case is on the cart.'); go('judge'); }
  };
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => { const found = tray?.pieces.find((entry) => `tray:${entry.id}` === dragged); if (found) put(found, target); },
    (_, target) => target === (step === 'bring' ? 'mine' : step === 'lay' ? 'plank' : asking ? 'case' : ''));

  if (!round) return <Door id={id} draftKey={storageKey && `${storageKey}:typing`} records={everything} played={played} findings={findingsLoading ? [] : findings} onKeep={onKeep} onBegin={begin} onRecord={(record) => begin(fromItem(record))} onUndo={left ? undo : undefined} />;

  const shelf = bridgeShelfRound(round), source = bridgeSource(round);
  const top = <div className="noesis-forge__bar">
    <p className="noesis-eyebrow text-muted-foreground">{shelf ? `A made-up round: ${shelf.topic}` : round.source ? `${PIECE_RECORD_LABELS[round.source.type]}: ${round.source.title}` : madeUp(round) ? 'A made-up problem' : 'Your own bridge'}</p>
    <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? fromItem(home) : null)}>{home ? 'Start again' : round.saved ? 'Back to the start' : 'Bring something else'}</Button></div>
  </div>;
  const noteList = (ask: BridgeAsk) => notes.filter((note) => note.ask === ask).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    // It can offer a comparison, a plank or a case. It never says whether a plank holds, and never fills in the design.
    const use = shelf ? undefined : ask === 'analogy' && step === 'bring' ? () => { change(takeFamiliar(round, { ...splitAnalogy(note.text), familiarFrom: 'noesis' })); done(); go('familiar'); }
      : ask === 'carry' && step === 'lay' && round.planks.length < PLANK_LIMIT ? () => { const plank = { id: crypto.randomUUID(), text: note.text, from: 'noesis' as const }, now = layPlank(round, plank); change(now); done(); if (now === round) setSaid(ALREADY); else go(`plank:${plank.id}`); }
      : ask === 'breaks' && at && asking ? () => { change(sendCase(round, at.id, { id: crypto.randomUUID(), text: note.text, from: 'noesis', label: note.kind === 'example' ? 'Made up by Noesis' : note.kind === 'record' ? `Noesis, from ${note.label}` : 'From Noesis' })); setAgain(false); done(); go('judge'); } : undefined;
    return <BoardNote key={note.id} note={note} still={shown.current.has(note.id)} onDismiss={done} useLabel={ask === 'analogy' ? 'Compare it with this' : ask === 'carry' ? 'Lay this plank' : 'Send this across'} onUse={use} />;
  });
  const askNoesis = aiSettings?.aiAssistanceEnabled && !round.saved && <AskNoesis<BridgeAsk> key={`ask:${round.started}`} asks={BRIDGE_ASKS} own="ask" waits={(ask, stuck) => bridgeAskWaits(ask, round, stuck)}
    envelope={(ask, reading, question, depth) => bridgeEnvelope(ask, round, reading, question, depth)} read={readBridgeReplies}
    records={itemKey ? roundRecords(itemKey, records, path) : []} aiSettings={aiSettings}
    onReplies={(ask, replies) => {
      setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]);
      setSaid({ analogy: 'Noesis suggested something to compare it with.', carry: 'Noesis suggested what might carry across.', breaks: 'Noesis brought a case.', ask: 'Noesis answered.' }[ask]);
      if (ask === 'breaks' && at && callOf(at) && !waitingCase(at)) setAgain(true);
    }} />;
  const older = source && !findingsLoading && !round.saved && step === 'bring' ? pastBridges(findings).filter((kept) => sameSource(kept, source) && kept.id !== round.after) : [];
  const shell = (body: ReactNode, after?: ReactNode, target?: { id: string; label: string }) => <div ref={root} className="noesis-forge noesis-span" data-dragging={dragging || undefined}>
    {top}<p className="sr-only" role="status">{said}</p>
    {older.slice(0, 3).map((kept) => <details key={kept.id} className="noesis-span__older"><summary>You compared this with {short(readBridge(kept.round)!.familiar)} on {longDate(kept.dateCreated)}</summary><PastBridge kept={kept} findings={findings} draftKey={storageKey && `${storageKey}:look:${kept.id}`} onKeep={onKeep} onBegin={(now) => begin({ ...now, source: round.source })} /></details>)}
    <div className="noesis-forge__cols"><div className="noesis-forge__main">
      <div className="noesis-forge__scene" data-step={step}>{body}{askNoesis}{noteList('analogy')}{noteList('carry')}{!(step === 'test' && asking) && noteList('breaks')}{noteList('ask')}</div>{after}
    </div>{target && (tray ? <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.mine, ...round.planks.flatMap((plank) => [plank.text, ...plank.cases.map((entry) => entry.text)])]} targets={[target]} onAdd={put} />
      : records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>)}</div>
  </div>;
  const header = (title: string, hint?: ReactNode) => <header><h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{title}</h3>{hint && <p className="noesis-forge__hint">{hint}</p>}</header>;
  const gorge = (planks: PlankView[], one = false) => <Ravine familiar={round.familiar} mine={round.mine} planks={planks} one={one} />;

  /* ---------- One thing on each bank ---------- */
  if (step === 'bring') {
    const found = [round.mine, ...(item?.pieces ?? []).map((entry) => entry.text)].flatMap((words) => { const thing = comparisonIn(words); return thing && same(thing) !== same(round.familiar) ? [{ words, thing }] : []; }).filter((entry, index, list) => list.findIndex((other) => same(other.thing) === same(entry.thing)) === index).slice(0, 2);
    const others = concepts.filter((concept) => !(round.source?.type === 'concept' && round.source.id === concept.id));
    const conceptPick = others.length > 0 && <label className="noesis-span__pick" htmlFor={`${id}-concept`}>{round.source?.type === 'concept' ? 'Compare it with another Concept' : 'Or one of your Concepts'}
      <select id={`${id}-concept`} value={round.concept ?? ''} onChange={(event) => { const one = others.find((concept) => concept.id === event.target.value); if (one) { change(takeFamiliar(round, { familiar: one.name, works: one.description, familiarFrom: 'record', concept: one.id })); go('familiar'); } }}><option value="">Choose a Concept</option>{others.map((concept) => <option key={concept.id} value={concept.id}>{concept.name}</option>)}</select></label>;
    return shell(<>
      {header('Put one thing on each side', 'Something you’re stuck on, and something you already understand that it reminds you of.')}
      {gorge(round.planks.map((plank) => viewOf(round, plank)))}
      <form className="noesis-span__form" onSubmit={(event) => { event.preventDefault(); if (bringReady(round)) move(settle({ ...round, mine: round.mine.trim(), familiar: round.familiar.trim() }, 'bring')); }}>
        <Fold key={`mine:${round.started}`} wide={wideView} label="Change what I’m stuck on" open={!round.mine.trim()}><label {...zone('mine')}>I’m stuck on…<Textarea rows={2} data-spot="mine" maxLength={ROUND_TEXT_LIMIT} value={round.mine} placeholder="I can never find the note I need." onChange={(event) => change(typeMine(round, event.target.value))} /></label></Fold>
        {round.swappedMine?.length ? <button type="button" className="noesis-span__small" onClick={() => { change(putMineBack(round)); go('familiar'); }}>Put back “{short(round.swappedMine.at(-1)!.mine)}”</button> : null}
        {round.passage && <small>This will sit beside “{short(round.passage, 90)}” in your Work.</small>}
        <label>It’s a bit like…<Input data-spot="familiar" maxLength={FAMILIAR_LIMIT} value={round.familiar} placeholder="a junk drawer" onChange={(event) => change(typeFamiliar(round, event.target.value))} />{round.familiarFrom === 'noesis' && round.familiar.trim() && <small>From Noesis</small>}</label>
        {round.swapped?.length ? <button type="button" className="noesis-span__small" onClick={() => { change(putFamiliarBack(round)); go('familiar'); }}>Put back “{short([round.swapped.at(-1)!.familiar, round.swapped.at(-1)!.works].filter((words) => words.trim()).join(': '))}”</button> : null}
        {found.map(({ words, thing }) => <button key={thing} type="button" className="noesis-span__small" onClick={() => { change({ ...takeFamiliar(round, { familiar: thing, works: '' }), ...(!round.mine.trim() && { mine: words.slice(0, ROUND_TEXT_LIMIT), mineFrom: 'record' as const }) }); go('familiar'); }}>You already wrote “{thing}”. Use that</button>)}
        {round.source?.type === 'concept' && conceptPick}
        <Fold key={`offers:${round.started}`} wide={wideView} label="Nothing in mind? Borrow one of these"><fieldset className="noesis-span__offers"><legend className={wideView ? undefined : 'sr-only'}>Nothing in mind? Borrow one of these</legend>
          <div>{familiarOffer(offer).map((thing) => <button key={thing.id} type="button" aria-pressed={round.thing === thing.id} onClick={() => { change(takeFamiliar(round, { familiar: thing.name, works: thing.works, familiarFrom: 'example', thing: thing.id })); go('familiar'); }}><b>{thing.name.replace(/^./, (letter) => letter.toUpperCase())}</b>{thing.works}</button>)}</div>
          <button type="button" className="noesis-span__small" onClick={() => setOffer(offer + 1)}>Show three more</button>
          {round.source?.type !== 'concept' && conceptPick}
        </fieldset></Fold>
        <Fold key={`works:${round.started}`} wide={wideView} label="How does it work? (if you like)" open={Boolean(round.works.trim())}><label><span className={wideView ? undefined : 'sr-only'}>How does it work? (if you like)</span><Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={round.works} placeholder="Things go in without a plan. The ones I use most end up at the front." onChange={(event) => change({ ...round, works: event.target.value })} /></label></Fold>
        <button type="submit" className="noesis-forge__next" disabled={!bringReady(round)}>Those are my two sides</button>
      </form>
    </>, undefined, { id: 'mine', label: 'I’m stuck on this' });
  }

  /* ---------- Planks ---------- */
  const picked = round.chosen ?? [];
  if (step === 'lay' && shelf) return shell(<>
    {header('Which of these would carry across?', 'Pick the ones you’d trust before you see what they have to carry. Nobody marks it.')}
    {gorge(picked.map((slot) => ({ id: `s${slot}`, text: shelf.planks[slot].text, there: shelf.planks[slot].there, here: shelf.planks[slot].here, state: 'laid' })))}
    <p className="noesis-span__works"><b>How it works:</b> {shelf.works}</p>
    <div className="noesis-span__pile" role="group" aria-label="Planks to lay">{shelf.planks.map((plank, slot) => <button key={slot} type="button" aria-pressed={picked.includes(slot)} onClick={() => change({ ...round, chosen: picked.includes(slot) ? picked.filter((entry) => entry !== slot) : [...picked, slot] })}>{plank.text}<small>{picked.includes(slot) ? 'Laid. Press to take it up' : 'Press to lay it'}</small></button>)}</div>
    <button type="button" className="noesis-forge__next" disabled={!picked.length} onClick={() => move(layShelf(round, picked))}>{picked.length > 1 ? 'I’d trust these' : 'I’d trust this one'}</button>
  </>);
  if (step === 'lay') {
    const laid = round.planks.map((plank): PlankView => ({ ...viewOf(round, plank),
      ...(rewording === plank.id && { face: <><Reword draftKey={rewordKey(round, plank.id)} text={plank.text} label="Change this plank" onDone={(text) => {
        const now = text ? rewordPlank(round, plank.id, text) : round, key = rewordKey(round, plank.id);
        // Two planks can't say the same thing, so the words stay open to be changed.
        if (text && now === round) { setSaid(ALREADY); if (key) writeBrowserPreference(key, text, 'sessionStorage'); return; }
        change(now); setSaid(''); setRewording(''); go(`plank:${plank.id}`); }} />{said === ALREADY && <small className="noesis-span__clash">{ALREADY}</small>}</> }),
      controls: rewording === plank.id ? undefined : fixed(plank) ? <p className="noesis-span__fixed" data-spot={`plank:${plank.id}`} tabIndex={-1}>It’s been tested, so it stays as you said it.</p> : <div className="noesis-span__controls" data-spot={`plank:${plank.id}`} tabIndex={-1} role="group" aria-label={`Change “${short(plank.text, 80)}”`}>
        <button type="button" onClick={() => { setSaid(''); setRewording(plank.id); }}>{halfDone(round, plank.id) ? 'Finish rewording' : 'Reword'}</button><button type="button" onClick={() => { change(liftPlank(round, plank.id)); setSaid('Taken up.'); go('plank'); }}>Take it up</button>
        <details><summary>Name its two ends</summary><div><label>Over there it’s<Input maxLength={80} value={plank.there} placeholder="the baton" onChange={(event) => change(namePlank(round, plank.id, 'there', event.target.value))} /></label><label>On my side it’s<Input maxLength={80} value={plank.here} placeholder="the handoff" onChange={(event) => change(namePlank(round, plank.id, 'here', event.target.value))} /></label></div></details>
      </div> }));
    const plankKey = storageKey && `${storageKey}:plank:${round.started}`;
    const ready = () => {
      // Words typed but not laid go down as a plank, rather than being lost.
      const typed = root.current?.querySelector<HTMLInputElement>('[data-spot="plank"]')?.value.trim();
      const now = typed ? layPlank(round, { id: crypto.randomUUID(), text: typed, from: 'you' }) : round;
      if (plankKey) writeBrowserPreference(plankKey, '', 'sessionStorage');
      move(settle(now, 'lay'), typed && now === round ? ALREADY : '');
    };
    return shell(<>
      {header('What carries across?', 'Say how it works, not how it looks. Lay it down now, before you see what it has to carry.')}
      {gorge(laid)}
      {round.works.trim() && <p className="noesis-span__works"><b>How it works:</b> {round.works}</p>}
      <div className="noesis-span__bench" {...zone('plank')}>
        {round.planks.length < PLANK_LIMIT ? <AddLine spot="plank" draftKey={plankKey} label="Something that carries across" placeholder="What I use most should be easiest to find" button="Lay it" onAdd={(text) => { const plank = { id: crypto.randomUUID(), text, from: 'you' as const }, now = layPlank(round, plank); if (now === round) { setSaid(ALREADY); return false; } change(now); setSaid('Laid across.'); }} /> : <p>Six is plenty.</p>}
        {said === ALREADY && !rewording && <p className="noesis-forge__hint">{said}</p>}
      </div>
      {round.out?.map((plank) => <button key={plank.id} type="button" className="noesis-span__small" onClick={() => { change(putPlankBack(round, plank.id)); go(`plank:${plank.id}`); }}>Put back “{short(plank.text)}”</button>)}
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" disabled={!round.planks.length || Boolean(rewording)} onClick={ready}>{round.planks.length && !untested(round).length ? 'Back to testing' : 'Now test what I laid'}</button>{!tested(round).length && <button type="button" className="noesis-span__small" onClick={() => move(backTo(round, 'bring'))}>Change the two sides</button>}</div>
      {!round.planks.length && <p className="noesis-forge__hint">Lay at least one first. One is enough.</p>}
    </>, undefined, { id: 'plank', label: 'Lay it as a plank' });
  }

  /* ---------- A case crosses ---------- */
  if (step === 'test' && at) {
    const waiting = waitingCase(at), last = at.cases.findLast((entry) => entry.call), call = callOf(at), after = nextPlank(round), finished = !untested(round).length;
    const caseKey = storageKey && `${storageKey}:case:${round.started}:${at.id}`;
    const saying = shelf && at.slot !== undefined ? shelf.planks[at.slot] : undefined;
    const typed = () => { const field = root.current?.querySelector<HTMLInputElement>('[data-spot="case"]'); if (!field?.value.trim()) return false; field.form?.requestSubmit(); return true; };
    // Words typed for this plank wait here until it's chosen again.
    const look = (plank: Plank) => move({ ...round, at: plank.id });
    // A narrower plank that was typed but not laid goes down on the way past.
    const past = (go: (now: BridgeRound) => BridgeRound) => {
      const text = root.current?.querySelector<HTMLInputElement>('[data-spot="narrow"]')?.value.trim();
      const key = storageKey && `${storageKey}:narrow:${round.started}:${at.id}`;
      if (key) writeBrowserPreference(key, '', 'sessionStorage');
      const now = text ? layPlank(round, { id: crypto.randomUUID(), text, from: 'you', instead: at.text }) : round;
      move(go(now), !text ? '' : now === round ? ALREADY : 'Laid beside the broken one.');
    };
    const seen = round.planks.map((plank): PlankView => ({ ...viewOf(round, plank), at: plank.id === at.id, acting: acting === plank.id, controls: plank.id !== at.id ? <div className="noesis-span__controls"><button type="button" onClick={() => look(plank)}>{callOf(plank) && !waitingCase(plank) ? 'Go back to this one' : 'Test this one'}</button></div> : undefined }));
    const notesHere = tray?.pieces.filter((entry) => !at.cases.some((one) => same(one.text) === same(entry.text)) && same(entry.text) !== same(round.mine) && same(entry.text) !== same(at.text)) ?? [];
    const send = (entry: Pick<BridgeCase, 'id' | 'text' | 'from'> & Partial<BridgeCase>) => { const now = sendCase(round, at.id, entry); if (now === round) { setSaid('That case has already crossed this plank.'); return false; } change(now); setAgain(false); setSaid('The case is on the cart.'); go('judge'); };
    const push = pushFor(round, turn);
    return shell(<>
      {header(waiting ? 'Does the plank hold?' : asking ? 'What does it have to carry?' : call === 'breaks' ? 'That plank gave way' : call === 'if' ? 'It holds, with a prop' : call === 'unsure' ? 'You can’t tell yet' : 'It got across',
        waiting ? round.planks.length > 1 ? 'Judge this plank only. The others stand by themselves.' : undefined : asking ? 'Bring a real case from your side, the harder the better.' : call === 'breaks' ? 'The rest of the bridge is still there. Knowing where it stops is part of what you came for.' : call === 'if' ? last?.call === 'if' ? 'Without that condition, don’t lean on it.' : 'This case got over. The condition from before still stands.' : call === 'unsure' ? 'It won’t count as holding. You can go on, or try it with another case.' : last?.call === 'unsure' ? 'It held before. This case is still open.' : 'One case is one case. It hasn’t been proved.')}
      {said === ALREADY && call !== 'breaks' && <p className="noesis-forge__hint">{ALREADY}</p>}
      {gorge(seen, true)}
      {round.planks.length > 1 && <div className="noesis-span__others" role="group" aria-label="Your other planks"><small>{round.planks.length === 2 ? 'Your other plank' : `Your other ${round.planks.length - 1} planks`}</small>{seen.filter((plank) => !plank.at).map((plank) => <button key={plank.id} type="button" data-state={plank.state} onClick={() => look(round.planks.find((entry) => entry.id === plank.id)!)}><span>{plank.text}</span><small>{plank.state === 'if' ? 'Needs a prop' : SAID[plank.state]}</small></button>)}</div>}
      {waiting && <section className="noesis-span__judge" aria-label="The case">
        <div className="noesis-span__slip" data-from={waiting.from}><small>{caseLabel(waiting)}</small><p data-spot="judge" tabIndex={-1}>{waiting.text}</p>
          {!shelf && <button type="button" className="noesis-span__small" onClick={() => { change(returnCase(round, at.id)); setAgain(at.cases.length > 1); setSaid('Case sent back.'); go('case'); }}>Use a different case</button>}</div>
        {at.cases.length > 1 && <p className="noesis-forge__hint">Before this one you said: {CALLED[callOf(at)!]}. That still counts, so judge this case by itself.</p>}
        <fieldset className="noesis-span__calls"><legend>With this on it, “{at.text}”</legend>{(Object.keys(CALLS) as Call[]).map((call) => <button key={call} type="button" data-call={call} aria-pressed={waiting.pick === call} onClick={() => change(pickCall(round, at.id, call))}>{CALLS[call]}</button>)}</fieldset>
        {waiting.pick && waiting.pick !== 'holds' && <label className="noesis-span__note">{waiting.pick === 'if' ? shelf ? 'It holds if… (if you like)' : 'It holds if…' : waiting.pick === 'unsure' ? 'What would help you tell? (if you like)' : 'What’s different on your side? (if you like)'}<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={waiting.note} placeholder={waiting.pick === 'if' ? 'I use it every week' : waiting.pick === 'unsure' ? 'Trying it for a week' : 'One note can belong in two places'} onChange={(event) => change(noteCase(round, at.id, event.target.value))} /></label>}
        <button type="button" className="noesis-forge__next" disabled={!callReady(round, at)} onClick={() => { change(makeCall(round, at.id)); setActing(at.id); setSaid(''); go('head'); }}>That’s my call</button>
      </section>}
      {asking && <section className="noesis-span__bench" aria-label="Find a case" {...zone('case')}>
        {at.cases.length < CASE_LIMIT ? <>
          <AddLine spot="case" key={at.id} draftKey={caseKey} label="A case from your side" placeholder="A note about my boss that’s also about conflict" button="Send it across" onAdd={(text) => send({ id: crypto.randomUUID(), text, from: 'you' })} />
          <div className="noesis-span__push"><small>Something to go looking with</small><p>{push}</p><p className="noesis-span__plain">Think of a real one like that on your side, and write it above.</p><button type="button" className="noesis-span__small" onClick={() => setTurn(turn + 1)}>Ask me something else</button></div>
          {notesHere.length > 0 && <Button type="button" variant="outline" className="noesis-span__deal min-h-11 w-fit" onClick={() => put(notesHere[Math.floor(Math.random() * notesHere.length)], 'case')}>Deal me one from my notes</Button>}
          {said === 'That case has already crossed this plank.' && <p className="noesis-forge__hint">{said}</p>}
        </> : null}
        {round.spare?.plank === at.id && <button type="button" className="noesis-span__small" onClick={() => { change(recallCase(round)); setAgain(false); go('judge'); }}>Put back “{short(round.spare.case.text)}”</button>}
        {noteList('breaks')}
        {last && <button type="button" className="noesis-span__small" onClick={() => { setAgain(false); go('head'); }}>Leave it as it is</button>}
      </section>}
      {!waiting && !asking && last && <section className="noesis-span__result">
        <div className="noesis-span__slip" data-from={last.from}><small>{caseLabel(last)}</small><p>{last.text}</p></div>
        {saying && <aside className="noesis-span__after"><b>What we’d say</b><p>{saying.say}</p></aside>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {after ? <button type="button" className="noesis-forge__next" onClick={() => past((now) => ({ ...now, at: after.id }))}>Next plank</button> : <button type="button" className="noesis-forge__next" onClick={() => past((now) => settle(now, 'test'))}>{shelf ? 'See the whole bridge' : 'See what I can use'}</button>}
          {!shelf && at.cases.length < CASE_LIMIT && call !== 'breaks' && <button type="button" className="noesis-span__small" onClick={() => { setAgain(true); go('case'); }}>{last.call === 'unsure' ? 'Try another case' : 'Send a harder one'}</button>}
          <button type="button" className="noesis-span__small" onClick={() => { change(rethink(round, at.id)); setActing(''); go('judge'); }}>Change my call</button></div>
        {call === 'breaks' && !shelf && round.planks.length < PLANK_LIMIT && !round.planks.some((plank) => plank.instead === at.text) && <div className="noesis-span__bench"><p className="noesis-forge__hint">{said === ALREADY ? ALREADY : 'Is there a narrower version that would hold?'}</p><AddLine spot="narrow" draftKey={storageKey && `${storageKey}:narrow:${round.started}:${at.id}`} label="A narrower plank" placeholder="What I use every week should be easiest to find" button="Lay it" onAdd={(text) => { const plank = { id: crypto.randomUUID(), text, from: 'you' as const, instead: at.text }, now = layPlank(round, plank); if (now === round) { setSaid(ALREADY); return false; } move({ ...now, at: plank.id }, 'Laid beside the broken one.'); }} /></div>}
      </section>}
      {!shelf && !waiting && <div className="flex flex-wrap gap-x-4">{round.planks.length < PLANK_LIMIT && <button type="button" className="noesis-span__small" onClick={() => { if (!typed()) past((now) => backTo(now, 'lay')); }}>Lay another plank</button>}{!finished && <button type="button" className="noesis-span__small" onClick={() => { if (!typed()) past((now) => settle(tested(now).length ? now : { ...now, skipped: true }, 'test')); }}>{tested(round).length ? 'That’s enough testing' : 'I can’t think of a case'}</button>}</div>}
    </>, undefined, asking ? { id: 'case', label: 'Send it across' } : undefined);
  }

  /* ---------- Something to try ---------- */
  if (step === 'try') return shell(<>
    {header('What will you try?', !tested(round).length ? 'Nothing has been tested yet, so keep it small. Trying it can be the test.' : !standing(round).length && tested(round).some((plank) => callOf(plank) === 'unsure') ? 'You can’t lean on any of it yet. What could you do to find out?' : !standing(round).length ? 'Nothing held. What does that tell you to do differently from the thing you know?' : 'Build it on what held. Where a plank broke, your side needs something of its own.')}
    {said === ALREADY && <p className="noesis-forge__hint">{ALREADY}</p>}
    {gorge(round.planks.map((plank) => viewOf(round, plank)))}
    <form className="noesis-span__form" onSubmit={(event) => { event.preventDefault(); if (round.design.trim()) move(settle({ ...round, design: round.design.trim() }, 'try')); }}>
      <label>I’ll try…<Textarea rows={3} data-spot="design" maxLength={ROUND_TEXT_LIMIT} value={round.design} placeholder="Give the notes I use most a place to start, and link them wherever they’re useful." onChange={(event) => change({ ...round, design: event.target.value })} /></label>
      <button type="submit" className="noesis-forge__next" disabled={!round.design.trim()}>That’s what I’ll try</button>
      <div className="flex flex-wrap gap-x-4">{!round.design.trim() && <button type="button" className="noesis-span__small" onClick={() => move(settle(round, 'try'))}>Nothing to try yet</button>}<button type="button" className="noesis-span__small" onClick={() => move(backTo(round, 'test'))}>Back to the planks</button></div>
    </form>
  </>);

  const moved = changes(round);
  return shell(<>
    {header(round.saved ? 'Kept' : 'Here’s your bridge', round.saved ? undefined : shelf || !tested(round).length ? undefined : 'What carried, what needs a prop, and where it stops.')}
    {gorge(round.planks.map((plank) => viewOf(round, plank)))}
    {shelf && <><aside className="noesis-span__after"><b>What we’d say</b><p>{shelf.after}</p>{shelf.from && <p><a href={shelf.from.href} target="_blank" rel="noopener">{shelf.from.label}</a></p>}</aside>
      {shelf.planks.some((_, slot) => !round.planks.some((plank) => plank.slot === slot)) && <details className="noesis-span__left"><summary>The ones you didn’t lay</summary><ul>{shelf.planks.map((plank, slot) => !round.planks.some((entry) => entry.slot === slot) && <li key={slot}><b>{plank.text}</b><p>{plank.test}</p><p>{plank.say}</p></li>)}</ul></details>}</>}
    {round.design.trim() && <p className="noesis-span__after"><b>I’ll try</b> {round.design}</p>}
    {moved.length > 0 && <section className="noesis-span__left"><h4>Then and now</h4><ul>{moved.map((entry) => <li key={entry.text}><b>{entry.text}</b><p>Last time: {CALLED[entry.was]}. This time: {CALLED[entry.now]}.</p></li>)}</ul>{moved.some((entry) => entry.was !== entry.now) && <p className="noesis-forge__hint">{newProblem(round) ? 'It’s a different problem now, so a different answer doesn’t make the first one wrong.' : 'It’s the same problem with a different case. Both answers can be worth keeping.'}</p>}</section>}
    {!round.saved && !shelf && <button type="button" className="noesis-span__small" onClick={() => move(backTo(round, 'try'))}>Change what I’ll try</button>}
  </>, <KeepBridge key={round.started} round={round} findings={findings} places={shelf ? null : places(round)} onChange={change} onKeep={onKeep} onSaved={markSaved} onWrote={markWrote}
    more={<Button type="button" className="min-h-11 w-fit" onClick={() => begin(shelf ? shelfBridge(nextBridgeShelf(played)) : home ? fromItem(home) : null)}>{shelf ? 'Play another' : home ? 'Build another one' : 'Back to the start'}</Button>} />);
}

function Door({ id, draftKey, records, played, findings, onKeep, onBegin, onRecord, onUndo }: {
  id: string; draftKey: string | null; records: PieceRecord[]; played: string[]; findings: RoomFinding[]; onKeep: Keep;
  onBegin: (round: BridgeRound) => void; onRecord: (record: PieceRecord) => void; onUndo?: () => void;
}) {
  const [mine, setMine] = useDraft(draftKey);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [opened, setOpened] = useState('');
  const [all, setAll] = useState(false);
  const door = useRef<HTMLDivElement>(null);
  const past = pastBridges(findings), offer = nextBridgeShelf([...played, ...skipped]);
  useEffect(() => { door.current?.querySelector<HTMLElement>('textarea')?.focus({ preventScroll: true }); }, []);
  return <div ref={door} className="noesis-forge noesis-span noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    <form className="noesis-forge__scene" onSubmit={(event) => { event.preventDefault(); if (mine.trim()) { setMine(''); onBegin(emptyBridge(mine)); } }}>
      <h3 className="noesis-forge__ask">What are you stuck on?</h3>
      <p className="noesis-forge__hint">Borrow from something you understand, and find out where it stops working.</p>
      <Ravine familiar="" mine={mine} />
      <div className="noesis-span__form"><label>I’m stuck on…<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={mine} placeholder="My saved notes feel like a junk drawer. I can never find the one I need." onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} onChange={(event) => setMine(event.target.value)} /></label></div>
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!mine.trim()}>Build a bridge from it</Button>
    </form>
    <div className="noesis-forge__shelfside">
      {records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or start from something you saved" records={records} value="" onPick={(key) => { const found = records.find((record) => record.key === key); if (found) onRecord(found); }} /></div>}
      <button type="button" className="noesis-forge__example" onClick={() => onBegin(practiceBridge())}><span>Or practice on a made-up problem</span>{OUR_PROBLEM}</button>
      <div className="grid gap-2"><button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfBridge(offer))}><span>Or play a made-up one</span>{offer.name}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= BRIDGE_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button></div>
    </div>
    {past.length > 0 && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-past`}>
      <h3 id={`${id}-past`} className="noesis-forge__ask">Bridges you’ve built</h3>
      <p className="noesis-forge__hint">An old comparison can earn another look when the problem has changed.</p>
      <ul>{(all ? past : past.slice(0, 3)).map((kept) => { const was = readBridge(kept.round)!; return <li key={kept.id}><button type="button" className="noesis-forge__medal" aria-expanded={opened === kept.id} onClick={() => setOpened(opened === kept.id ? '' : kept.id)}><span>{longDate(kept.dateCreated)}</span>{was.familiar}<small>{short(was.mine, 90)}</small></button></li>; })}</ul>
      {past.length > 3 && !all && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setAll(true)}>Show all {past.length}</Button>}
      {past.filter((kept) => kept.id === opened).map((kept) => <PastBridge key={kept.id} kept={kept} findings={findings} draftKey={draftKey && `${draftKey}:look:${kept.id}`} onKeep={onKeep} focus onBegin={(now) => { const from = kept.source && records.find((record) => record.type === kept.source!.type && record.id === kept.source!.id); onBegin({ ...now, source: from && { type: from.type, id: from.id, title: from.title } }); }} />)}
    </section>}
  </div>;
}

/** An earlier bridge, exactly as it was left, with room to say what has changed since. */
function PastBridge({ kept, findings, draftKey, focus, onKeep, onBegin }: { kept: RoomFinding; findings: readonly RoomFinding[]; draftKey: string | null; focus?: boolean; onKeep: Keep; onBegin: (round: BridgeRound) => void }) {
  const round = readBridge(kept.round)!;
  const [happened, setHappened] = useDraft(draftKey && `${draftKey}:happened`);
  const [now, setNow] = useDraft(draftKey && `${draftKey}:now`);
  const [still, setStill] = useState<Still | null>(null);
  const [told, setTold] = useState<{ still: Still; now: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const head = useRef<HTMLHeadingElement>(null), done = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (focus) { head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: 'start', behavior: motionResponds() ? 'smooth' : 'auto' }); } }, [focus]);
  useEffect(() => { if (told) done.current?.focus(); }, [told]);
  // Two presses can land before the button is redrawn as busy.
  const running = useRef(false);
  const save = async () => {
    if (!still || running.current) return;
    running.current = true; setBusy(true); setError('');
    try { await onKeep(lookDraft(kept, still, happened, now)); setTold({ still, now }); setHappened(''); setNow(''); } catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : 'That could not be saved. Try again.'); } finally { running.current = false; setBusy(false); }
  };
  const looks = bridgeAnswers(findings, kept);
  const again = (same: boolean) => { const made = crossAgain(kept, told?.now ?? now, same); if (made) onBegin(made); };
  return <section className="noesis-forge__earlier noesis-span__past">
    <h4 ref={head} tabIndex={-1} className="noesis-forge__ask">The bridge from {round.familiar}</h4>
    <Ravine familiar={round.familiar} mine={round.mine} planks={round.planks.map((plank) => viewOf(round, plank))} />
    {round.design.trim() && <p><b>You meant to try:</b> {round.design}</p>}
    {looks.length > 0 && <ul className="noesis-span__looks">{looks.map((look) => <li key={look.id}><small>{longDate(look.dateCreated)}</small><p>{look.text}</p></li>)}</ul>}
    {told ? <><p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">Kept beside the first one.</p>
      <Button type="button" className="min-h-11 w-fit" onClick={() => again(told.still !== 'no')}>{told.still === 'no' ? 'Find a different comparison' : 'Test these planks on it now'}</Button></> : <>
      {round.design.trim() && <label className="noesis-span__note">What happened when you tried it? (if you like)<Textarea rows={2} maxLength={360} value={happened} onChange={(event) => setHappened(event.target.value)} /></label>}
      <label className="noesis-span__note">What are you stuck on now? (if it’s changed)<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={now} onChange={(event) => setNow(event.target.value)} /></label>
      <fieldset className="noesis-span__calls"><legend>Does the comparison still help?</legend>{(Object.keys(STILL) as Still[]).map((one) => <button key={one} type="button" aria-pressed={still === one} onClick={() => setStill(one)}>{STILL[one]}</button>)}</fieldset>
      <Button type="button" className="min-h-11 w-fit" disabled={!still || busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Keep this look'}</Button></>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

function KeepBridge({ round, findings, places, onChange, onKeep, onSaved, onWrote, more }: {
  round: BridgeRound; findings: readonly RoomFinding[]; places: BridgePlaces | null; onChange: (round: BridgeRound) => void; onKeep: Keep; onSaved: () => void; onWrote: (ids: string[]) => void; more: ReactNode;
}) {
  const drafted = bridgeLine(round), { edit } = round;
  const line = edit ? edit.text : drafted, outdated = edit && edit.from !== drafted;
  // The credit stays with the words, even when the line is rewritten.
  const theirs = round.familiarFrom === 'noesis' || round.planks.some((plank) => plank.from === 'noesis');
  const credit = edit && theirs && !/Noesis/.test(line) ? 'With an idea from Noesis.' : '';
  const text = line.trim() && [line.trim(), credit].filter(Boolean).join(' ');
  const packed = packBridge(round);
  const [ticked, setTicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [error, setError] = useState('');
  const slip = useRef<HTMLTextAreaElement>(null), done = useRef<HTMLParagraphElement>(null);
  // What is on the shelf decides this, not a memory of having pressed the button.
  const copy = findings.find((finding) => finding.game === BRIDGE_GAME && finding.round === packed);
  const saved = !busy && Boolean(copy);
  useEffect(() => { if (saved && !round.saved) onSaved(); }, [saved, round.saved, onSaved]);
  useEffect(() => { const box = slip.current; if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; } }, [line]);
  useEffect(() => { if (saved && pressed) done.current?.focus(); }, [saved, pressed]);
  const open = places?.list.filter((place) => !round.wrote?.includes(place.id)) ?? [];
  const wrote = places?.list.filter((place) => round.wrote?.includes(place.id)) ?? [];
  const chosen = open.filter((place) => ticked.includes(place.id)), lacking = chosen.some((place) => place.choose && !place.choose.value);
  const give = async () => { if (!places || !chosen.length) return; const ids = chosen.map((place) => place.id); await places.save(ids, copy?.text ?? text); onWrote(ids); setTicked([]); };
  // Two presses can land before the button is redrawn as busy.
  const running = useRef(false);
  const run = async () => {
    if (running.current) return;
    running.current = true; setBusy(true); setError(''); setPressed(true);
    let kept = Boolean(copy);
    // Each part is skipped when it is already there, so a second press only finishes what failed.
    try { if (!kept) { await onKeep({ kind: bridgeKind, text, prompt: bridgeContext(round), game: BRIDGE_GAME, source: bridgeSource(round), round: packed }); kept = true; } await give(); }
    catch (cause) { setError(`${kept ? 'It’s on your shelf, but it could not be added to the saved item. ' : ''}${cause instanceof Error && cause.message ? cause.message : 'This could not be saved. Your round is still here.'}`); } finally { running.current = false; setBusy(false); }
  };
  const boxes = open.map((place) => <div key={place.id} className="grid gap-1"><label className="noesis-forge__choice"><input type="checkbox" checked={ticked.includes(place.id)} onChange={(event) => setTicked(event.target.checked ? [...ticked, place.id] : ticked.filter((entry) => entry !== place.id))} /><span>{place.label}</span></label>
    {ticked.includes(place.id) && place.choose && <label className="noesis-span__pick">{place.choose.label}<select value={place.choose.value} onChange={(event) => onChange({ ...round, ...place.choose!.pick(event.target.value) })}><option value="">Choose one</option>{place.choose.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>}</div>);
  return <section aria-label="What you’ll keep" data-spot="keep" tabIndex={-1} className="noesis-forge__settle">
    {saved ? <>
      <blockquote className="noesis-span__kept">{copy!.text}</blockquote>
      <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">Kept on your shelf.{wrote.map((place) => ` ${place.done}`).join('')}</p>
      {boxes}{open.length > 0 && <Button type="button" variant="outline" className="noesis-span__deal min-h-11 w-fit" disabled={!chosen.length || lacking || busy} onClick={() => void run()}>Add it there too</Button>}
      {more}
    </> : <>
      <label className="noesis-span__kept" data-keep><b>What you’ll keep</b><Textarea ref={slip} rows={2} maxLength={BRIDGE_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />{credit && <small>{credit}</small>}</label>
      {(outdated || (edit && !line.trim())) && <div className="noesis-forge__recheck"><p>{line.trim() ? 'The round changed after you edited this.' : 'There’s nothing here to keep.'}</p><Button type="button" size="sm" className="min-h-11" onClick={() => onChange({ ...round, edit: undefined })}>Write a fresh one</Button></div>}
      {boxes}
      <Button type="button" className="min-h-11 w-fit" disabled={!text || busy || lacking} onClick={() => void run()}>{busy ? 'Saving…' : 'Keep it on my shelf'}</Button>
      {round.use === 'shelf' && more}
    </>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
