'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AddLine, AskNoesis, BoardNote, longDate, ORIGIN, recordPath, RecordPicker, Reword, Tray, useDraft } from '@/components/Exercises/forge-parts';
import { FuseHouse, FuseWall, type Glow } from '@/components/Exercises/FuseStage';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import {
  FUSE_ASKS, FUSE_GAME, FUSE_LINE_LIMIT, PLAN_LIMIT, SAW, SNAG_KINDS, STEP_LIMIT, TIME_LIMIT, USED,
  addStep, asidePlanDraft, awayFrom, backTo, backupReady, canNeed, cutFrom, darkSteps, fillFrom, joinEnds, lostLinks, setBackup, setSnag, typeInBox, dropStep, emptyFuse, fuseAskWaits, fuseContext, fuseEnvelope, fuseFromRecord, fuseKind, fuseLedger, fuseLine, fuseShelfRound, fuseSource, fuseStep, guessGap, hitStep, ifThen, inOrder, isDue, keptPlans, laterPlanDraft, ledgerSays, missedBefore, nameOf, nextFuseShelf, packFuse, pickBackup, plansFor, putFuseWordsBack, putStepBack,
  readFuse, readFuseReplies, rerun, reviewDraft, reviewReady, rewordStep, runSays, sameWiring, settle, shelfFuse, signEar, snagText, sourceKey, span, takeFuseIdea, tidy, tryAnother, useTry as pickTry, waitingPlans, wire, wiresReady,
  type BackupPart, type Box, type FuseAsk, type FuseRound, type FuseSource, type InTime, type KeptPlan, type PlanStep, type Review, type SnagKind,
} from '@/lib/fuse-round';
import { FUSE_SHELF } from '@/lib/fuse-shelf';
import { clip, ROUND_TEXT_LIMIT, roundRecords, type BoardReply, type PieceOrigin } from '@/lib/instrument-round';
import { motionResponds } from '@/lib/motion';
import { viewToPath } from '@/lib/noesis-routes';
import { PIECE_RECORD_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import type { RoomFinding } from '@/lib/room-findings';
import { dayFrom, dayWords, isDay } from '@/lib/sieve-round';
import type { AiSettings } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

type Note = BoardReply & { id: string; ask: FuseAsk };
type Keep = (draft: RoomFindingDraft) => Promise<void>;
/** Somewhere else the line can go, when the person asks for it. */
export interface AlsoKeep { label: string; done: string; save: (text: string, id: string, passages: string[]) => Promise<void> }

const clipWords = (text: string) => text.length > 60 ? `${text.slice(0, 59)}…` : text;
const IN_TIME: Record<InTime, string> = { yes: 'Yes', no: 'No, too late', unsure: 'Not sure' };
const ALREADY = 'That step is already on the board.';
const sourceLabel = (source: FuseSource) => source.type === 'goal' ? 'Commitment' : PIECE_RECORD_LABELS[source.type];

/**
 * The Fuse Box, played with your own plan. Wire up the steps, blow the weakest
 * one, say what goes dark before the wires show you, then plug in a backup and
 * run it again.
 */
export function FuseBoard({ records, ends, findings, findingsLoading, onKeep, also, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[];
  /** The day each plan ends, where it has one. */
  ends: Record<string, string | undefined>;
  findings: RoomFinding[]; findingsLoading?: boolean;
  onKeep: Keep; also?: AlsoKeep;
  aiSettings?: AiSettings; reviewMode: boolean;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
}) {
  const id = useId();
  const path = (record: PieceRecord) => record.key.startsWith('goal:') ? viewToPath('goals', { reviewMode, goalId: record.id }) : recordPath(reviewMode)(record);
  const fromItem = (record: PieceRecord) => fuseFromRecord({ type: record.key.split(':')[0] as FuseSource['type'], id: record.id, title: clip(record.title, PLAN_LIMIT) });
  const home = startWith ? records.find((record) => record.key === startWith) : undefined;
  const leftKey = storageKey && `${storageKey}:left`;
  const [round, setRound] = useState<FuseRound | null>(() => {
    const last = storageKey ? readFuse(readBrowserPreference(storageKey, 'sessionStorage')) : null;
    if (last && !last.saved) return last;
    return home ? fromItem(home) : null;
  });
  const [left, setLeft] = useState<FuseRound | null>(() => leftKey ? readFuse(readBrowserPreference(leftKey, 'sessionStorage')) : null);
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  const [rewording, setRewording] = useDraft(storageKey && `${storageKey}:rewording`);
  const [wiring, setWiring] = useState('');
  const [answered, setAnswered] = useState<string[]>([]);
  const [closed, setClosed] = useState<string[]>([]);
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
    target.scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : /^(step|needs):/.test(next.spot) || next.spot === 'cut' ? 'nearest' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  useEffect(() => { if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage'); }, [round, storageKey]);
  useEffect(() => { if (leftKey) writeBrowserPreference(leftKey, left ? JSON.stringify(left) : '', 'sessionStorage'); }, [left, leftKey]);
  const shelfKey = storageKey && `${storageKey}:shelf`;
  const [played, setPlayed] = useState<string[]>(() => {
    try { const list: unknown = JSON.parse((shelfKey && readBrowserPreference(shelfKey)) || '[]'); return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []; } catch { return []; }
  });

  const change = (now: FuseRound) => setRound(now);
  const markSaved = useCallback(() => setRound((now) => now && !now.saved ? { ...now, saved: true } : now), []);
  const worked = (one: FuseRound) => !one.saved && (one.use === 'shelf' ? Boolean(one.weak) : Boolean(one.steps.length || (!one.source && one.plan.trim())));
  const begin = (now: FuseRound | null, words = '') => {
    if (round && worked(round)) setLeft(round);
    setRound(now); setNotes([]); setSaid(words); setTrayKey(''); setRewording(''); setWiring('');
    if (now?.shelf && !played.includes(now.shelf)) { const list = [...played, now.shelf]; setPlayed(list); if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list)); }
    if (now) go('head');
  };
  const undo = () => { if (!left) return; const back = left; setLeft(round && worked(round) ? round : null); setRound(back); setNotes([]); setRewording(''); setWiring(''); setSaid('Your round is back.'); go('head'); };
  const move = (now: FuseRound, words = '') => { change(now); setSaid(words); setRewording(''); setWiring(''); go('head'); };

  const step = round ? fuseStep(round) : 'wire', itemKey = sourceKey(round);
  const item = records.find((record) => record.key === itemKey), tray = records.find((record) => record.key === trayKey) ?? item;
  const place = (text: string, from: PieceOrigin): boolean => {
    if (!round) return false;
    const one = { id: crypto.randomUUID(), text, from }, now = addStep(round, one);
    if (now === round) { setSaid(round.steps.length >= STEP_LIMIT ? 'The board is full. Take a step off to add another.' : ALREADY); return false; }
    change(now); setSaid('On the board.');
    if (now.steps.length > 1) setWiring(one.id);
    // The add box goes once the board is full, so the keyboard moves on to the new step.
    if (now.steps.length >= STEP_LIMIT) go(`needs:${one.id}`);
    return true;
  };
  const put = (entry: Pick<RecordPiece, 'role' | 'text'>, to: string) => {
    if (!round) return;
    const text = clip(entry.text);
    if (to === 'step') { if (place(text, 'record') && round.steps.length + 1 < STEP_LIMIT) go('add'); return; }
    const box = to as Box;
    change({ ...fillFrom(round, box, text, 'record'), edit: undefined, ...(box !== 'snag' && { part: box }) }); go(box);
  };
  const join = (stepId: string, need: string) => { if (!round) return; const now = wire(round, stepId, need); if (now === round) { setSaid(`That would go in a circle. “${clipWords(nameOf(round, need))}” already waits for this one.`); return; } change(now); setSaid(now.steps.find((entry) => entry.id === stepId)!.needs.includes(need) ? 'Wired up.' : 'Wire taken off.'); };
  const zones = step === 'wire' ? ['step'] : step === 'snag' ? ['snag'] : step === 'backup' ? ['sign', 'then'] : [];
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    if (dragged.startsWith('step:')) { join(target.slice(5), dragged.slice(5)); go(`step:${target.slice(5)}`); return; }
    const found = tray?.pieces.find((entry) => `tray:${entry.id}` === dragged);
    if (found) put(found, target);
  }, (dragged, target) => dragged.startsWith('step:') ? target.startsWith('need:') && Boolean(round) && canNeed(round!.steps, target.slice(5), dragged.slice(5)) && !round!.steps.find((entry) => entry.id === target.slice(5))!.needs.includes(dragged.slice(5)) : zones.includes(target));

  if (!round) return <Door id={id} draftKey={storageKey && `${storageKey}:typing`} records={records} played={played} findings={findingsLoading ? [] : findings} onKeep={onKeep} onBegin={begin} onRecord={(record) => begin(fromItem(record))} onUndo={left ? undo : undefined} />;

  const shelf = fuseShelfRound(round), steps = inOrder(round.steps), backup = round.backup;
  const top = <div className="noesis-forge__bar">
    <p className="noesis-eyebrow text-muted-foreground">{shelf ? `A made-up plan: ${shelf.topic}` : round.source ? `${sourceLabel(round.source)}: ${round.source.title}` : 'Your own plan'}</p>
    <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? fromItem(home) : null)}>{home ? 'Start again' : round.saved ? 'Back to the start' : 'Bring something else'}</Button></div>
  </div>;
  // Plans already kept for this item: the ones still running, any answered just now, or else the last one looked back on.
  const mine = itemKey && !findingsLoading && step === 'wire' && !round.steps.length ? plansFor(findings, itemKey).filter((plan) => !closed.includes(plan.board) && plan.board !== round.board) : [];
  const running = mine.filter((plan) => (!plan.review && !plan.aside) || answered.includes(plan.board));
  const earlier = running.length || closed.length ? running : mine.filter((plan) => plan.review).slice(0, 1);
  const noteList = (ask: FuseAsk) => notes.filter((note) => note.ask === ask).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    // It can suggest a snag or a sign to look for. It never names the backup or says what goes dark.
    const field = ask === 'snag' && !shelf && step === 'snag' ? 'snag' as const : ask === 'warning' && !shelf && step === 'backup' ? 'sign' as const : null;
    return <BoardNote key={note.id} note={note} still={shown.current.has(note.id)} onDismiss={done} useLabel={field === 'snag' ? 'Use this snag' : 'Watch for this'}
      onUse={field ? () => { change({ ...takeFuseIdea(round, field, note.text), ...(field === 'sign' && { part: 'sign' }) }); done(); go(field); } : undefined} />;
  });
  const swapped = (field: Box) => { const was = round.swapped?.[field]?.at(-1); return was && <button type="button" className="noesis-fuse__small" onClick={() => { change(putFuseWordsBack(round, field)); go(field); }}>Put back “{clipWords(was.text)}”</button>; };
  const askNoesis = aiSettings?.aiAssistanceEnabled && !round.saved && <AskNoesis key={`ask:${round.started}`} asks={FUSE_ASKS} own="ask" waits={(ask, stuck) => fuseAskWaits(ask, round, stuck)}
    envelope={(ask, reading, question, depth) => fuseEnvelope(ask, round, reading, question, depth)} read={readFuseReplies}
    records={itemKey ? roundRecords(itemKey, records, path) : []} aiSettings={aiSettings}
    onReplies={(ask, replies) => {
      setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]);
      setSaid({ snag: 'Noesis suggested a snag.', knock: 'Noesis followed the wires.', warning: 'Noesis suggested what to watch for.', ask: 'Noesis answered.' }[ask]);
    }} />;
  const part: BackupPart = round.part ?? 'look', toPart = (now: BackupPart, words = '') => move({ ...round, part: now }, words);
  const placed: FuseAsk[] = step === 'snag' && !shelf ? ['snag'] : step === 'backup' && !shelf ? part === 'sign' ? ['warning'] : part === 'look' ? ['knock'] : [] : [];
  const shell = (body: ReactNode, glows: Glow[], after?: ReactNode, trayTargets?: { id: string; label: string }[], spare?: Parameters<typeof FuseHouse>[0]['spare']) => <div ref={root} className="noesis-forge noesis-fuse" data-dragging={dragging || undefined}>
    {top}<p className="sr-only" role="status">{said}</p>
    {earlier.map((plan) => <PlanBack key={plan.board} draftKey={storageKey && `${storageKey}:back:${plan.board}`} plan={plan} onKeep={async (draft) => { await onKeep(draft); setAnswered((list) => [...list, plan.board]); }} onBegin={(now) => begin({ ...now, source: round.source })} onClose={!plan.review ? undefined : () => { setClosed((list) => [...list, plan.board]); go('head'); }} />)}
    <div className="noesis-forge__cols"><div className="noesis-forge__main">
      <div className="noesis-forge__scene" data-step={step} style={{ '--lit': glows.length ? glows.filter((glow) => glow === 'on' || glow === 'back').length / glows.length : 0 } as React.CSSProperties}><FuseHouse glows={glows} spare={spare} />{body}{askNoesis}{(Object.keys(FUSE_ASKS) as FuseAsk[]).filter((ask) => !placed.includes(ask) && (ask === 'ask' || step !== 'keep')).map(noteList)}</div>{after}
    </div>{trayTargets && (tray ? <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[...round.steps.map((entry) => entry.text), round.snag, backup.sign, backup.then]} targets={trayTargets} onAdd={put} />
      : records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>)}</div>
  </div>;
  const header = (title: string, hint?: ReactNode) => <header className="noesis-fuse__head"><h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{title}</h3>{hint && <p className="noesis-forge__hint">{hint}</p>}</header>;
  const label = (text: string, state?: string, from?: PieceOrigin) => <span className="noesis-fuse__label">{state && <em>{state}</em>}<span>{text}</span>{from && from !== 'you' && from !== 'example' && <small>{ORIGIN[from]}</small>}</span>;

  /* ---------- The board and its wires ---------- */
  if (step === 'wire') {
    const needsOf = (one: PlanStep) => { const others = steps.filter((other) => canNeed(round.steps, one.id, other.id)), open = wiring === one.id; return <>
      {!open && round.steps.length > 1 && <p className="noesis-fuse__needs">{one.needs.length ? <>Needs first: {one.needs.map((need) => nameOf(round, need)).join('; ')}</> : 'Needs nothing first'}</p>}
      {open && <fieldset className="noesis-fuse__chips"><legend>What has to happen before this?</legend>
        {others.map((other) => <button key={other.id} type="button" data-spot={other === others[0] ? `needs:${one.id}` : undefined} aria-pressed={one.needs.includes(other.id)} onClick={() => join(one.id, other.id)}>{other.text}</button>)}
        {others.length === 0 && <p>Everything else here already waits for this one.</p>}
        <button type="button" data-done onClick={() => { setWiring(''); go(`step:${one.id}`); }}>{one.needs.length ? 'That’s all it needs' : 'Nothing'}</button></fieldset>}</>; };
    const typed = () => root.current?.querySelector<HTMLInputElement>('[data-spot="add"]');
    return shell(<>
      {header('What has to happen?', 'Put each step on the board, then wire it to whatever it needs first.')}
      <label className="noesis-fuse__name"><span>The plan</span><Input data-spot="plan" maxLength={PLAN_LIMIT} value={round.plan} placeholder="Saturday’s family visit" onChange={(event) => change({ ...round, plan: event.target.value })} /></label>
      {steps.length > 0 ? <FuseWall steps={steps} glow={() => 'on'} label="Steps on the board" row={(one) => <div className="noesis-fuse__row" data-spot={`step:${one.id}`} tabIndex={-1} {...zone(`need:${one.id}`)} {...(rewording === one.id ? {} : piece(`step:${one.id}`))}>
        {rewording === one.id ? <Reword draftKey={storageKey && `${storageKey}:reword:${one.id}`} text={one.text} label="Change this step" onDone={(text) => { if (text) change(rewordStep(round, one.id, text)); setRewording(''); go(`step:${one.id}`); }} /> : <>
          <div className="noesis-fuse__top"><span data-grip className="noesis-forge__grip" aria-hidden="true"><GripVertical className="size-4" /></span>{label(one.text, undefined, one.from)}</div>
          <div className="noesis-fuse__under">{needsOf(one)}
          <div className="noesis-fuse__do" role="group" aria-label={`Change “${one.text.slice(0, 80)}”`}>{round.steps.length > 1 && wiring !== one.id && <button type="button" onClick={() => { setWiring(one.id); go(`needs:${one.id}`); }}>Wire it</button>}<button type="button" onClick={() => setRewording(one.id)}>Reword</button><button type="button" onClick={() => { const now = dropStep(round, one.id), cut = lostLinks(now).length > lostLinks(round).length; change(now); setSaid(cut ? 'Taken off the board. The steps on each side are no longer joined.' : 'Taken off the board.'); go(cut ? 'cut' : 'add'); }}>Take off</button></div></div></>}
      </div>} /> : <p className="noesis-forge__empty">No steps yet. Begin with whatever everything else is waiting for.</p>}
      <div className="noesis-fuse__bench" {...zone('step')}>
        {round.steps.length < STEP_LIMIT ? <AddLine spot="add" draftKey={storageKey && `${storageKey}:add:${round.started}`} label="A step in the plan" placeholder={steps.length ? 'The next step' : 'Dana brings the spare key'} button="Add step" onAdd={(text) => place(text, 'you')} /> : <p>Seven steps is plenty. Take one off to add another.</p>}
        {said === ALREADY && <p className="noesis-forge__hint">{ALREADY}</p>}
      </div>
      {lostLinks(round).map(({ step: gone, ends }) => <div key={gone.id} className="noesis-fuse__cut"><p>“{clipWords(gone.text)}” joined {ends.map(([user, need]) => `“${clipWords(nameOf(round, need))}” to “${clipWords(nameOf(round, user))}”`).join(', and ')}. That link went with it.</p><button type="button" className="noesis-fuse__small" data-spot="cut" onClick={() => { change(joinEnds(round, gone.id)); setSaid('Joined up.'); go('add'); }}>Join them straight up</button></div>)}
      {round.out && round.out.length > 0 && <div className="grid justify-items-start">{round.steps.length >= STEP_LIMIT && <p className="noesis-forge__hint">The board is full. Take a step off to put one of these back.</p>}
        {round.out.map(({ step: gone }) => <button key={gone.id} type="button" className="noesis-fuse__small" disabled={round.steps.length >= STEP_LIMIT} onClick={() => { const now = putStepBack(round, gone.id); if (now === round) { setSaid(ALREADY); go('add'); return; } change(now); setSaid('Back on the board.'); go(`step:${gone.id}`); }}>Put back “{clipWords(gone.text)}”</button>)}</div>}
      <div className="grid gap-1"><button type="button" className="noesis-forge__next" disabled={!wiresReady(round) || Boolean(rewording)} onClick={() => {
        // Words typed but not added go on the board, rather than being lost.
        const box = typed();
        if (box?.value.trim()) { box.form?.requestSubmit(); return; }
        move(tidy(settle(round, 'wire')));
      }}>That’s how it’s wired</button>
        {!wiresReady(round) ? <p className="noesis-forge__hint">{round.plan.trim() ? 'Two steps are enough to start.' : 'Give the plan a name first.'}</p> : !round.steps.some((one) => one.needs.length) && <p className="noesis-forge__hint">Nothing is wired yet, so a blown fuse will only stop its own step. Is that how this plan works?</p>}</div>
    </>, steps.map(() => 'on'), undefined, [{ id: 'step', label: 'As a step' }]);
  }

  /* ---------- The weak step, and what happens to it ---------- */
  if (step === 'snag') {
    const missed = findingsLoading || shelf ? [] : missedBefore(findings).slice(0, 3);
    return shell(<>
      {header(shelf ? 'Which step looks weakest?' : 'Where is it weakest?', shelf ? shelf.setup : 'Press the step you’d bet on failing first.')}
      <FuseWall steps={steps} glow={() => 'on'} label="Steps on the board" row={(one) => <button type="button" className="noesis-fuse__row" data-spot={`step:${one.id}`} aria-pressed={round.weak === one.id} onClick={() => change(setSnag(round, { weak: one.id }))}>{label(one.text, round.weak === one.id ? 'Weakest' : undefined)}</button>} />
      {shelf ? <button type="button" className="noesis-forge__next" disabled={!round.weak} onClick={() => move(settle(round, 'snag'))}>Turn over the snag</button> : <>
        <div className="noesis-fuse__slip" {...zone('snag')}><label>What ordinary thing could stop it?{round.snagFrom && round.snagFrom !== 'you' && round.snag.trim() && <small> {ORIGIN[round.snagFrom]}</small>}<Textarea rows={2} data-spot="snag" maxLength={ROUND_TEXT_LIMIT} value={round.snag} placeholder="The person bringing the key is running late" onChange={(event) => change(typeInBox(round, 'snag', event.target.value))} /></label>
          {swapped('snag')}{noteList('snag')}
          {missed.length > 0 && <details><summary>What caught you out before</summary><ul>{missed.map((entry, index) => <li key={index}><button type="button" className="noesis-fuse__small" onClick={() => { change(fillFrom(round, 'snag', entry.snag, 'you')); go('snag'); }}>{entry.snag}</button><small>On “{entry.plan}”</small></li>)}</ul></details>}</div>
        <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" disabled={!round.weak || !round.snag.trim()} onClick={() => move(tidy(settle(round, 'snag')))}>That’s the snag</button><button type="button" className="noesis-fuse__small" onClick={() => move(backTo(round, 'wire'))}>Back to the wiring</button></div>
        {!round.weak && <p className="noesis-forge__hint">Press a step on the board first.</p>}</>}
    </>, steps.map(() => 'on'), undefined, shelf ? undefined : [{ id: 'snag', label: 'As the snag' }]);
  }

  /* ---------- What goes dark? ---------- */
  const hit = hitStep(round), snagCard = <div className="noesis-fuse__snag"><b>The snag</b><p>{snagText(round)}</p></div>;
  if (step === 'guess') return shell(<>
    {header('What goes dark with it?', 'Say so before you blow the fuse. Press every step that couldn’t go ahead.')}
    {snagCard}{shelf && round.weak !== hit && <p className="noesis-fuse__ear">You marked “{nameOf(round, round.weak)}”. This time it’s a different one.</p>}
    <FuseWall steps={steps} glow={() => 'on'} label="Steps on the board" row={(one) => one.id === hit ? <div className="noesis-fuse__row" data-hit>{label(one.text, 'This one blows')}</div>
      : <button type="button" className="noesis-fuse__row" data-spot={`step:${one.id}`} aria-pressed={round.guess.includes(one.id)} onClick={() => change({ ...round, guess: round.guess.includes(one.id) ? round.guess.filter((other) => other !== one.id) : [...round.guess, one.id] })}>{label(one.text, round.guess.includes(one.id) ? 'Goes dark' : undefined)}</button>} />
    <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next noesis-fuse__blow" onClick={() => move({ ...tidy(settle(round, 'guess')), part: 'look' }, 'The fuse has blown.')}>{round.guess.length ? 'Blow the fuse' : 'Nothing else does. Blow the fuse'}</button>{!shelf && <button type="button" className="noesis-fuse__small" onClick={() => move(backTo(round, 'snag'))}>Change the snag</button>}</div>
  </>, steps.map(() => 'on'));

  const dark = darkSteps(round), away = awayFrom(round), stops = dark.length - 1, gap = guessGap(round);
  const names = (list: PlanStep[]) => list.length > 3 ? `${list.length} of them` : list.map((one) => `“${one.text}”`).join(', ').replace(/, ([^,]*)$/, ' and $1');
  const darkGlow = (one: PlanStep): Glow => one.id === hit ? 'blown' : dark.includes(one.id) ? 'out' : 'on';
  const wallDark = <FuseWall steps={steps} glow={darkGlow} away={away} label="The board with the fuse blown" row={(one, glow) => <div className="noesis-fuse__row">{label(one.text, glow === 'blown' ? 'Blown' : glow === 'out' ? gap.missed.includes(one) ? 'Out, and you didn’t expect it' : 'Out, as you said' : gap.extra.includes(one) ? 'Still on. You said it would go' : 'Still on')}</div>} />;

  /* ---------- A warning and a backup ---------- */
  // Its warning, its action, and where it goes, one question at a time. The plugging in is done on the board itself.
  if (step === 'backup' && !shelf && part !== 'look') {
    const back = (to: BackupPart, words: string) => <button type="button" className="noesis-fuse__small" onClick={() => toPart(to)}>{words}</button>;
    const wall = <div className="noesis-fuse__also">{wallDark}</div>, half = `If ${ifThen({ ...backup, then: 'x' }).slice(3).replace(/, I’ll x\.$/, '')}`;
    if (part === 'sign' || !backup.sign.trim()) return shell(<>
      {header('What would you notice first?', 'Something you could see or hear before the snag bites.')}{snagCard}
      <div className="noesis-fuse__slip"><div className="noesis-fuse__if"><label {...zone('sign')}>If…{backup.signFrom && backup.signFrom !== 'you' && backup.sign.trim() && <small> {ORIGIN[backup.signFrom]}</small>}<Textarea rows={2} data-spot="sign" maxLength={ROUND_TEXT_LIMIT} value={backup.sign} placeholder="I haven’t heard from Dana" onChange={(event) => change(typeInBox(round, 'sign', event.target.value))} /></label>
        <label>by… (if it has a time)<Input data-spot="time" maxLength={TIME_LIMIT} value={backup.time} placeholder="noon" onChange={(event) => change(setBackup(round, { time: event.target.value }))} /></label></div>
        {swapped('sign')}{signEar(round) && <p role="status" className="noesis-fuse__ear">{signEar(round)}</p>}{noteList('warning')}</div>
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" disabled={!backup.sign.trim()} onClick={() => toPart('then')}>That’s the sign</button>{back('look', 'Back to the board')}</div>{wall}
    </>, steps.map(darkGlow), undefined, [{ id: 'sign', label: 'As the warning' }, { id: 'then', label: 'As the backup' }]);
    if (part === 'then' || !backup.then.trim() || !backup.inTime) return shell(<>
      {header('What will you do then?')}
      <div className="noesis-fuse__slip"><p className="noesis-fuse__half">{half}, then…</p><label {...zone('then')}>I’ll…<Textarea rows={2} data-spot="then" maxLength={ROUND_TEXT_LIMIT} value={backup.then} placeholder="arrange another way in" onChange={(event) => change(typeInBox(round, 'then', event.target.value))} /></label>{swapped('then')}</div>
      {backup.then.trim() && <fieldset className="noesis-fuse__chips"><legend>{backup.covers && !backup.inTime ? 'Something changed, so say again: would there still be time?' : 'If you spotted it then, would there still be time?'}</legend>{(Object.keys(IN_TIME) as InTime[]).map((key) => <button key={key} type="button" aria-pressed={backup.inTime === key} onClick={() => change(setBackup(round, { inTime: key }))}>{IN_TIME[key]}</button>)}</fieldset>}
      {backup.inTime === 'no' && <p role="status" className="noesis-fuse__ear">Then it won’t come on. An earlier sign might fix that.</p>}
      <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" disabled={!backup.then.trim() || !backup.inTime} onClick={() => toPart('covers')}>Plug it in</button>{back('sign', 'Change the sign')}</div>{wall}
    </>, steps.map(darkGlow), undefined, [{ id: 'then', label: 'As the backup' }]);
    const fix = <button type="button" className="noesis-fuse__small" onClick={() => move(backTo(round, 'wire'))}>Fix the wiring</button>;
    const plugging = part === 'covers' || !backup.covers, flip = (list: string[], id: string) => list.includes(id) ? list.filter((other) => other !== id) : [...list, id];
    return shell(<>
      {plugging ? header('Where does it plug in?', 'Press each step your backup could stand in for.') : header('What does the backup need first?', 'Press anything it can’t work without. On a dead wire it won’t start.')}
      <FuseWall steps={steps} glow={darkGlow} label={plugging ? 'Steps the backup could stand in for' : 'Steps the backup might need'} backup={{ state: 'late', covers: backup.covers ?? [], needs: backup.needs, body: <div className="noesis-fuse__row" data-backup>{label(ifThen(backup), 'Your backup')}</div> }}
        row={(one, glow) => { const now = plugging ? backup.covers?.includes(one.id) : backup.needs.includes(one.id), was = glow === 'on' ? 'Still on' : glow === 'blown' ? 'Blown' : 'Out';
          return plugging && glow === 'on' ? <div className="noesis-fuse__row">{label(one.text, was)}</div>
            : <button type="button" className="noesis-fuse__row" data-plug data-spot={`step:${one.id}`} aria-pressed={Boolean(now)} onClick={() => { if (plugging) { const covers = flip(backup.covers ?? [], one.id); change(setBackup(round, { covers: covers.length ? covers : null })); } else change(setBackup(round, { needs: flip(backup.needs, one.id) })); }}>{label(one.text, now ? plugging ? `${was}. The backup steps in here` : `${was}. The backup needs this` : was)}</button>; }} />
      {plugging ? <><div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" disabled={!backup.covers?.length} onClick={() => toPart('needs')}>That’s where it goes</button>{back('then', 'Change the backup')}{fix}</div><button type="button" className="noesis-fuse__small" onClick={() => move({ ...setBackup(round, { covers: [] }), part: 'needs' })}>It can’t stand in for any of them. It just helps</button></>
        : <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" onClick={() => move(settle(round, 'backup'))}>{backup.needs.length ? 'Run the plan again' : 'It needs none of these. Run it again'}</button>{back('covers', 'Move the plug')}{fix}</div>}
    </>, steps.map(darkGlow));
  }
  if (step === 'backup') {
    const run = (now: FuseRound) => { move(settle(now, 'backup')); };
    const gapWords = !gap.missed.length && !gap.extra.length ? stops ? 'You called every one of them.' : 'You called it.' : [gap.missed.length ? `You didn’t expect ${names(gap.missed)}.` : '', gap.extra.length ? `You said ${names(gap.extra)} would go too, but ${shelf ? 'no wire leads there' : 'your wires don’t say so'}.` : ''].filter(Boolean).join(' ');
    const signPick = shelf?.signs[backup.signPick ?? -1];
    return shell(<>
      {header(stops ? `${stops === 1 ? 'One more step goes' : `${stops} more steps go`} dark` : 'Nothing else goes dark', gapWords)}
      {snagCard}{wallDark}
      {!shelf && cutFrom(round).map(({ step: gone, ends }) => <div key={gone.id} className="noesis-fuse__cut"><p>You took out “{clipWords(gone.text)}”, and it was the link. That’s why the board doesn’t show what you said.</p><button type="button" className="noesis-fuse__small" onClick={() => move(tidy(joinEnds(round, gone.id)), 'Joined up.')}>Join “{clipWords(nameOf(round, ends[0][1]))}” to “{clipWords(nameOf(round, ends[0][0]))}”</button></div>)}
      {!shelf && <p className="noesis-fuse__ear">{gap.extra.length ? 'You may well be right. The board only knows the wires you drew.' : gap.missed.length ? 'The board only follows the wires you drew. If it looks wrong, a wire is wrong.' : 'That’s by the wires you drew.'} <button type="button" className="noesis-fuse__small" onClick={() => move(backTo(round, 'wire'))}>Fix the wiring</button></p>}
      {noteList('knock')}
      {shelf && <h4 className="noesis-forge__ask">Pick a warning and a backup</h4>}
      {shelf ? <>
        <fieldset className="noesis-fuse__cards"><legend>If…</legend>{shelf.signs.map((sign, index) => <button key={sign.text} type="button" aria-pressed={backup.signPick === index} onClick={() => change(pickBackup(round, { signPick: index }))}>{sign.text}<small>{sign.left ? `Leaves ${span(sign.left)} before ${shelf.limit}` : 'Leaves no time'}</small></button>)}</fieldset>
        <fieldset className="noesis-fuse__cards"><legend>…then I’ll</legend>{shelf.fixes.map((fix, index) => <button key={fix.text} type="button" aria-pressed={backup.fixPick === index} onClick={() => change(pickBackup(round, { fixPick: index }))}>{fix.text}<small>{fix.takes ? `Takes ${span(fix.takes)}` : 'Takes no time'}</small></button>)}</fieldset>
        <button type="button" className="noesis-forge__next" disabled={!backupReady(round)} onClick={() => run(round)}>Run the plan again</button>{!backupReady(round) && <p className="noesis-forge__hint">{signPick ? 'Now pick a backup.' : 'Pick one of each.'}</p>}
      </> : <button type="button" className="noesis-forge__next" onClick={() => toPart('sign')}>Plan for it</button>}
    </>, steps.map(darkGlow), undefined, shelf ? undefined : [{ id: 'sign', label: 'As the warning' }, { id: 'then', label: 'As the backup' }]);
  }

  /* ---------- The second run ---------- */
  const run = rerun(round), glow = (one: PlanStep): Glow => run.back.includes(one.id) ? 'back' : darkGlow(one);
  const outcome = run.state === 'on' ? run.dark.length ? 'Some of it comes back on' : 'It all comes back on' : run.state === 'none' ? 'The steps stay out' : 'The backup doesn’t come on';
  return shell(<>
    {header(round.saved ? 'Kept' : outcome, `${runSays(round)}${backup.inTime === 'unsure' && run.state !== 'late' ? ' You weren’t sure there’d be time.' : ''}`)}
    <FuseWall steps={steps} glow={glow} label="The board with the backup in" backup={{ state: run.state, covers: run.state === 'none' ? [] : backup.covers ?? [], needs: backup.needs, body: <div className="noesis-fuse__row" data-backup>{label(ifThen(backup), run.state === 'on' ? 'Backup, running' : run.state === 'none' ? 'Backup, not standing in for any step' : 'Backup, not running')}</div> }}
      row={(one, now) => <div className="noesis-fuse__row">{label(one.text, now === 'back' ? 'Back on' : now === 'blown' ? 'Blown' : now === 'out' ? 'Still out' : 'On all along')}</div>} />
    {!round.saved && <div className="flex flex-wrap items-center gap-3"><button type="button" className="noesis-forge__next" onClick={() => { change(tryAnother(round)); setSaid('Your last try is kept to one side.'); go('head'); }}>Try another response</button>{!shelf && <button type="button" className="noesis-fuse__small" onClick={() => move({ ...backTo(round, 'backup'), part: 'sign' })}>Change this one</button>}</div>}
    {!round.saved && round.tries.length > 0 && <section className="noesis-fuse__tries"><h4>Your other tries</h4><ul>{round.tries.map((entry, index) => <li key={index}><p>{ifThen(entry)}</p><p>{entry.inTime ? runSays(round, entry) : 'Not run against this snag yet.'}</p><button type="button" className="noesis-fuse__small" onClick={() => { change(pickTry(round, index)); setSaid('This one is back on the board.'); go('head'); }}>Go back to this one</button></li>)}</ul></section>}
    {shelf && (round.saved || round.tries.length > 0 || run.state === 'on' || run.state === 'none') && <aside className="noesis-fuse__after"><b>What we’d say</b><p>{shelf.after}</p></aside>}
  </>, steps.map(glow), <KeepPlan key={round.started} round={round} findings={findings} onChange={change} onKeep={onKeep} onSaved={markSaved} also={shelf ? undefined : also} ends={ends[itemKey]}
    more={shelf ? <Button type="button" className="min-h-11 w-fit" onClick={() => begin(shelfFuse(nextFuseShelf(played)))}>Play another</Button>
      : <><Button type="button" className="min-h-11 w-fit" onClick={() => begin(sameWiring(round, true), 'Same board, fresh fuse.')}>Try another snag on this plan</Button>{!home && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => begin(null)}>Back to the start</Button>}</>} />, undefined, run.state);
}

function DayPicker({ id, label, value, ends, none, onChange }: { id: string; label: string; value: string; ends?: string; none?: string; onChange: (day: string) => void }) {
  const days = [...(isDay(ends) && ends > dayFrom(1) ? [{ words: 'When it ends', day: ends }] : []), { words: 'Tomorrow', day: dayFrom(1) }, { words: 'In a week', day: dayFrom(7) }, { words: 'In a month', day: dayFrom(30) }];
  return <div className="noesis-fuse__day"><label htmlFor={id}>{label}</label><Input id={id} type="date" min={dayFrom(0)} value={value} onChange={(event) => onChange(event.target.value)} />
    <div role="group" aria-label="Pick a day">{days.map(({ words, day }) => <button key={words} type="button" aria-pressed={value === day} onClick={() => onChange(day)}>{words}</button>)}{none && <button type="button" aria-pressed={!value} onClick={() => onChange('')}>{none}</button>}</div></div>;
}

function Door({ id, draftKey, records, played, findings, onKeep, onBegin, onRecord, onUndo }: {
  id: string; draftKey: string | null; records: PieceRecord[]; played: string[]; findings: RoomFinding[]; onKeep: Keep;
  onBegin: (round: FuseRound) => void; onRecord: (record: PieceRecord) => void; onUndo?: () => void;
}) {
  const [plan, setPlan] = useDraft(draftKey);
  const [opened, setOpened] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const door = useRef<HTMLDivElement>(null);
  const plans = keptPlans(findings), open = waitingPlans(findings), due = open.filter((one) => isDue(one)), waiting = all ? open : open.slice(0, Math.max(3, due.length));
  const chosen = plans.find((one) => one.board === opened), offer = nextFuseShelf([...played, ...skipped]);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; (door.current?.querySelector<HTMLElement>('.noesis-forge__medal[data-due]') ?? door.current?.querySelector<HTMLElement>('textarea'))?.focus({ preventScroll: true }); } }, []);
  return <div ref={door} className="noesis-forge noesis-fuse noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    {open.length > 0 && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}>
      <h3 id={`${id}-waiting`} className="noesis-forge__ask">{due.length ? due.length === 1 ? 'One plan to look back on' : `${due.length} plans to look back on` : 'Plans under way'}</h3>
      <ul>{waiting.map((one) => { const ready = isDue(one); return <li key={one.board}><button type="button" className="noesis-forge__medal" data-due={ready || undefined} aria-expanded={opened === one.board} onClick={() => setOpened(opened === one.board ? null : one.board)}><span>{ready ? 'How did it go?' : `Until ${dayWords(one.due)}`}</span>{one.round.plan}</button></li>; })}</ul>
      {waiting.length < open.length && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setAll(true)}>Show all {open.length}</Button>}
    </section>}
    {chosen && <div className="noesis-forge__wide"><PlanBack key={chosen.board} draftKey={draftKey && `${draftKey}:back:${chosen.board}`} plan={chosen} onKeep={onKeep} onBegin={onBegin} onClose={() => setOpened(null)} /></div>}
    <form className="noesis-forge__scene" style={{ '--lit': 1 } as React.CSSProperties} onSubmit={(event) => { event.preventDefault(); if (plan.trim()) { setPlan(''); onBegin(emptyFuse(plan)); } }}>
      <h3 className="noesis-forge__ask">What are you planning?</h3>
      <p className="noesis-forge__hint">Blow a fuse now, while it’s only a drawing.</p>
      <FuseHouse glows={['on', 'on', 'on', 'on', 'on', 'on', 'on']} />
      <div className="noesis-fuse__form"><label>The plan<Textarea rows={2} maxLength={PLAN_LIMIT} value={plan} placeholder="Saturday’s family visit" onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} onChange={(event) => setPlan(event.target.value)} /></label></div>
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!plan.trim()}>Put it on the board</Button>
    </form>
    <div className="noesis-forge__shelfside">
      {records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or start from something you saved" records={records} value="" onPick={(key) => { const found = records.find((record) => record.key === key); if (found) onRecord(found); }} /></div>}
      <div className="grid gap-2"><button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfFuse(offer))}><span>Or play a made-up one</span>{offer.name}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= FUSE_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button></div>
      <details className="noesis-fuse__why"><summary>Does this work?</summary><p>Pairing a sign with an action (“if this, then I’ll do that”) has helped people follow through in many studies. How much it helps varies a lot.</p><p>Imagining what could go wrong before you start is popular, but only a few studies have tested it. It may help you name more risks. It can’t tell you which ones will happen.</p></details>
    </div>
    <Ledger findings={findings} plans={plans} onOpen={setOpened} />
  </div>;
}

/** Old plans, counted plainly: what got in the way, and whether the backup was used. */
function Ledger({ findings, plans, onOpen }: { findings: readonly RoomFinding[]; plans: KeptPlan[]; onOpen: (board: string) => void }) {
  const said = ledgerSays(fuseLedger(findings)), waiting = new Set(waitingPlans(findings).map((plan) => plan.board)), old = plans.filter((plan) => !waiting.has(plan.board));
  if (!old.length) return null;
  return <section className="noesis-forge__wide noesis-fuse__ledger" aria-label="Old plans">
    <h3 className="noesis-forge__ask">Old plans</h3>
    {said.map((line) => <p key={line} className="noesis-forge__hint">{line}</p>)}
    <details><summary>See {old.length === 1 ? 'it' : 'each one'}</summary><ul>{old.map((plan) => <li key={plan.board}><button type="button" className="noesis-fuse__small" onClick={() => onOpen(plan.board)}>{plan.round.plan}</button><p>{plan.review ? plan.review.came === 'none' ? 'Nothing got in the way.' : plan.review.came === 'mine' ? `You’d named the snag. ${plan.review.used === 'worked' || plan.review.used === 'partly' ? 'You used the backup.' : 'You didn’t use the backup.'}` : `Not one you’d named: ${plan.review.snag}` : plan.aside ? 'Set aside.' : 'Not looked back on yet.'}</p></li>)}</ul></details>
  </section>;
}

interface Half { early: boolean; now: Partial<Review>; bad: boolean; told: boolean; fixing: boolean }
const readHalf = (value: string): Half => { const none: Half = { early: false, now: {}, bad: false, told: false, fixing: false }; try { return value ? { ...none, ...JSON.parse(value) as Partial<Half> } : none; } catch { return none; } };

/** One kept plan. It asks what got in the way, in their own words, before it asks about the snag they had named. */
function PlanBack({ draftKey, plan, onKeep, onBegin, onClose }: { plan: KeptPlan; draftKey?: string | null; onKeep: Keep; onBegin: (round: FuseRound) => void; onClose?: () => void }) {
  const id = useId();
  const { round, review } = plan, ready = isDue(plan);
  // Answers half given are kept like half-typed words, so closing the sheet doesn't lose them.
  const [half, setHalf] = useDraft(draftKey && `${draftKey}:answers`);
  const begun = readHalf(half), { early, now, bad, told, fixing } = begun;
  const put = (patch: Partial<Half>) => setHalf(JSON.stringify({ ...begun, ...patch })), setNow = (value: Partial<Review>) => put({ now: value });
  const [snag, setSnag] = useDraft(draftKey);
  const [later, setLater] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [moved, setMoved] = useState('');
  const head = useRef<HTMLHeadingElement>(null), second = useRef<HTMLFieldSetElement>(null);
  const asking = (ready || early || fixing) && !(review && !fixing) && !plan.aside;
  useEffect(() => { head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: 'nearest', behavior: motionResponds() ? 'smooth' : 'auto' }); }, [asking, moved, review, plan.aside]);
  useEffect(() => { if (told) second.current?.focus(); }, [told]);
  const save = async (draft: RoomFindingDraft, then: () => void = () => undefined) => {
    setBusy(true); setError('');
    try { await onKeep(draft); then(); } catch { setError('That could not be saved. Nothing you typed is lost. Try again.'); } finally { setBusy(false); }
  };
  const full: Partial<Review> = { ...now, ...(now.came !== 'none' && { snag }) };
  const close = onClose && <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={onClose}>Close</Button>;
  const again = <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={() => onBegin(sameWiring(round))}>Plan it again on this board</Button>;
  const kept = <ul className="noesis-fuse__cardlist">{plan.snags.map((entry) => <li key={entry.kept.id}><small>If this happens: {entry.round.snag}</small><p>{ifThen(entry.round.backup)}</p></li>)}</ul>;
  const chips = <K extends string>(legend: string, options: Record<K, string>, value: K | undefined, pick: (key: K) => void) => <fieldset className="noesis-fuse__chips"><legend>{legend}</legend>{(Object.keys(options) as K[]).map((key) => <button key={key} type="button" aria-pressed={value === key} onClick={() => pick(key)}>{options[key]}</button>)}</fieldset>;
  if (plan.aside) return <section className="noesis-forge__earlier noesis-fuse__back"><h3 ref={head} tabIndex={-1} className="noesis-forge__ask">Set aside. It won’t ask any more.</h3><p>{round.plan}</p><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" disabled={busy} onClick={() => void save(laterPlanDraft(plan, isDay(plan.due) ? plan.due : dayFrom(7)))}>Put it back</Button>{again}{close}</div>{error && <p role="alert">{error}</p>}</section>;
  if (review && !fixing) return <section className="noesis-forge__earlier noesis-fuse__back" aria-labelledby={`${id}-head`}>
    <h3 id={`${id}-head`} ref={head} tabIndex={-1} className="noesis-forge__ask">{review.came === 'none' ? 'Nothing got in the way' : review.came === 'mine' ? 'You saw that one coming' : 'That one wasn’t on your board'}</h3>
    <p>{round.plan}</p>
    <div className="noesis-fuse__beside"><div><b>What you planned for</b>{kept}<small>Kept on {longDate(plan.kept.dateCreated)}</small></div>
      <div><b>What happened</b><p>{plan.reviewed!.text.replace(/^Looking back: /, '').replace(/^./, (letter) => letter.toUpperCase())}</p>{review.came === 'other' && review.kind && <small>{SNAG_KINDS[review.kind]}</small>}</div></div>
    <p>{review.came === 'none' ? 'One smooth run doesn’t show whether the backup works, only that you didn’t need it.' : review.came === 'other' ? 'What would have let you see this one coming? You’ll find this snag waiting the next time you test a plan.' : review.used === 'no' ? 'What stopped you using the backup? That could be the snag on the next board.' : review.used === 'partly' ? 'What was still missing? Next time, wire that in.' : review.saw === 'time' ? 'The same sign may work again. It’s still only one plan.' : 'Is there a sign you’d have caught sooner?'}</p>
    <div className="flex flex-wrap gap-2">{again}<Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={() => { put({ fixing: true, now: review, bad: review.came !== 'none', told: review.came !== 'none' }); setSnag(review.snag ?? ''); }}>I need to correct this</Button>{close}</div>
  </section>;
  return <section className="noesis-forge__earlier noesis-fuse__back" aria-labelledby={`${id}-head`}>
    <h3 id={`${id}-head`} ref={head} tabIndex={-1} className="noesis-forge__ask">{asking ? `How did it go? ${round.plan}` : round.plan}</h3>
    {moved && <p role="status">{moved}</p>}
    {asking ? <>
      <fieldset className="noesis-fuse__chips"><legend>Did anything get in the way?</legend><button type="button" aria-pressed={now.came === 'none'} onClick={() => put({ now: { came: 'none' }, bad: false, told: false })}>No, nothing did</button><button type="button" aria-pressed={bad} onClick={() => put({ bad: true, ...(now.came === 'none' && { now: {} }) })}>Yes, something did</button></fieldset>
      {bad && <><label className="grid gap-1.5 text-sm font-medium">What was it, in a line?<Textarea rows={2} maxLength={ROUND_TEXT_LIMIT} value={snag} onChange={(event) => setSnag(event.target.value)} /></label>
        {!told && <Button type="button" className="noesis-fuse__go min-h-11 w-fit" disabled={!snag.trim()} onClick={() => put({ told: true })}>Now show my plan</Button>}</>}
      {bad && told && <fieldset ref={second} tabIndex={-1} className="noesis-fuse__chips"><legend>Was it one you’d planned for?</legend>{plan.snags.map((entry) => <button key={entry.kept.id} type="button" aria-pressed={now.came === 'mine' && (now.hit ?? plan.snags[0].kept.id) === entry.kept.id} onClick={() => setNow({ came: 'mine', hit: entry.kept.id, saw: now.saw, used: now.used })}>Yes: {entry.round.snag}</button>)}<button type="button" aria-pressed={now.came === 'other'} onClick={() => setNow({ came: 'other', kind: now.kind })}>No, I hadn’t thought of it</button></fieldset>}
      {bad && told && now.came === 'mine' && <><p>Your plan was: {ifThen((plan.snags.find((entry) => entry.kept.id === now.hit) ?? plan.snags[0]).round.backup)}</p>
        {chips('Did you notice the warning?', SAW, now.saw, (saw) => setNow({ ...now, saw }))}{chips('Did you use the backup?', USED, now.used, (used) => setNow({ ...now, used }))}</>}
      {bad && told && now.came === 'other' && chips('What kind of snag was it? (if you like)', SNAG_KINDS, now.kind, (kind: SnagKind) => setNow({ ...now, kind: now.kind === kind ? undefined : kind }))}
      <div className="flex flex-wrap gap-2"><Button type="button" className="noesis-fuse__go min-h-11 w-fit" disabled={!reviewReady(full) || busy} onClick={() => reviewReady(full) && void save(reviewDraft(plan, full), () => { setHalf(''); setSnag(''); })}>{busy ? 'Saving…' : fixing ? 'Save this instead' : 'Write it in'}</Button>
        {fixing && <Button type="button" size="sm" variant="outline" className="min-h-11 w-fit" onClick={() => { setHalf(''); setSnag(''); }}>Leave it as it was</Button>}</div>
    </> : <>{kept}<p>{isDay(plan.due) ? `You’ll look back on ${dayWords(plan.due)}.` : 'You didn’t pick a day to look back.'}</p><div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => put({ early: true })}>It’s over. Look back now</Button><Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => onBegin(sameWiring(round, true, plan.due))}>Try another snag on it</Button></div></>}
    {!fixing && <details><summary>{ready ? 'It isn’t over yet' : 'Something changed'}</summary><div className="grid gap-3 pt-2">
      <DayPicker id={`${id}-later`} label="Look back on another day" value={later} onChange={setLater} />
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy || !isDay(later) || later <= dayFrom(0)} onClick={() => void save(laterPlanDraft(plan, later), () => { setMoved(`You’ll look back on ${dayWords(later)}.`); put({ early: false }); setLater(''); })}>Change the day</Button><Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => void save(asidePlanDraft(plan))}>Set it aside</Button></div>
    </div></details>}
    {error && <p role="alert">{error}</p>}
    {close}
  </section>;
}

function KeepPlan({ round, findings, onChange, onKeep, onSaved, also, ends, more }: {
  round: FuseRound; findings: readonly RoomFinding[]; onChange: (round: FuseRound) => void; onKeep: Keep; onSaved: () => void; also?: AlsoKeep; ends?: string; more: ReactNode;
}) {
  const id = useId(), drafted = fuseLine(round), { edit } = round, own = round.use === 'plan';
  const line = edit ? edit.text : drafted, outdated = edit && edit.from !== drafted;
  // The credit stays with the words, even when the line is rewritten.
  const credit = edit && own && (round.snagFrom === 'noesis' || round.backup.signFrom === 'noesis') && !/Noesis/.test(line) ? 'With an idea from Noesis.' : '';
  const text = line.trim() && [line.trim(), credit].filter(Boolean).join(' '), packed = packFuse(round);
  const [both, setBoth] = useState(false);
  const [wrote, setWrote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [error, setError] = useState('');
  const kept = useRef(false);
  const slip = useRef<HTMLTextAreaElement>(null), done = useRef<HTMLParagraphElement>(null);
  // What is on the shelf decides this, not a memory of having pressed the button.
  const copy = findings.find((finding) => finding.game === FUSE_GAME && finding.round === packed), saved = !busy && Boolean(copy), past = own && isDay(round.by) && round.by < dayFrom(0);
  useEffect(() => { if (saved && !round.saved) onSaved(); }, [saved, round.saved, onSaved]);
  useEffect(() => { const box = slip.current; if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; } }, [line]);
  useEffect(() => { if (saved && pressed) done.current?.focus(); }, [saved, pressed]);
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(''); setPressed(true); try { await work(); } catch { setError(kept.current ? 'The Work could not be saved. Your plan is still on your shelf.' : 'This could not be saved. Your round is still here, so try again.'); } finally { setBusy(false); } };
  const passages = round.steps.filter((step) => step.from === 'record').map((step) => step.text);
  const give = async () => { kept.current = true; await also!.save(copy?.text ?? text, round.started.replace(/\W/g, ''), passages); setWrote(true); };
  // Each part is skipped when it is already there, so a second press only finishes what failed.
  const save = () => run(async () => { if (!copy) await onKeep({ kind: fuseKind(round), text, prompt: fuseContext(round), game: FUSE_GAME, source: fuseSource(round), round: packed }); if (both && also && !wrote) await give(); });
  return <section aria-label="What you’ll keep" data-spot="keep" tabIndex={-1} className="noesis-forge__settle">
    {saved ? <>
      <blockquote className="noesis-fuse__paper">{copy!.text}</blockquote>
      <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">Kept on your shelf.{own && isDay(round.by) ? ` The fuse box will ask how it went on ${dayWords(round.by)}.` : ''}{wrote && also ? ` ${also.done}` : ''}</p>
      {also && !wrote && <div className="noesis-forge__recheck"><p>It isn’t in the Work itself yet.</p><Button type="button" size="sm" className="min-h-11" disabled={busy} onClick={() => void run(give)}>Put it in the margin</Button></div>}
      <div className="flex flex-wrap gap-2">{more}</div>
    </> : <>
      {own && <DayPicker id={`${id}-by`} label="When will you know how it went?" value={round.by} ends={ends} none="Don’t ask me" onChange={(by) => onChange({ ...round, by })} />}
      {past && <p role="status" className="noesis-fuse__ear">That day has already passed. Pick one still to come.</p>}
      <label className="noesis-fuse__slip" data-keep><b>What you’ll keep</b><Textarea ref={slip} rows={2} maxLength={FUSE_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />{credit && <small>{credit}</small>}</label>
      {(outdated || (edit && !line.trim())) && <div className="noesis-forge__recheck"><p>{line.trim() ? 'The round changed after you edited this.' : 'There’s nothing here to keep.'}</p><Button type="button" size="sm" className="min-h-11" onClick={() => onChange({ ...round, edit: undefined })}>Write a fresh one</Button></div>}
      {also && <label className="noesis-forge__choice"><input type="checkbox" checked={both} onChange={(event) => setBoth(event.target.checked)} /><span>{also.label}</span></label>}
      <div className="flex flex-wrap gap-2"><Button type="button" className="min-h-11 w-fit" disabled={!text || busy || past} onClick={() => void save()}>{busy ? 'Saving…' : 'Keep it on my shelf'}</Button>{!own && more}</div>
    </>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
