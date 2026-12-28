'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AddLine, AskNoesis, BoardNote, longDate, ORIGIN, recordPath, RecordPicker, Reword, Tray, useDraft } from '@/components/Exercises/forge-parts';
import { paperOf, ScaleStage, ScaleStrip } from '@/components/Exercises/ScaleStage';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import { clip, ROUND_TEXT_LIMIT, roundRecords, same, whose, type BoardReply, type PieceOrigin } from '@/lib/instrument-round';
import { motionResponds } from '@/lib/motion';
import { PIECE_RECORD_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import type { RoomFinding } from '@/lib/room-findings';
import {
  COST_LIMIT, MATCH, OPTION_LIMIT, PLAN, SCALE_ASKS, SCALE_GAME, SCALE_LINE_LIMIT, USE_LIMIT, USE_TEXT_LIMIT,
  aboutItem, addCost, addUse, againDraft, alreadyBuilt, amountOf, amountWords, answerKeeps, asideDraft, backTo, balanceSays, billLines, buildReady, choiceWords, chosen, dayFrom, dayWords, dropOption, dropUse, emptyScale, fitsIn, fullWays, have, haveReady, isBuilt, isChoice, isDay, keepOption, keepsTo, laterDraft, leaves, leftWords, ledger, ledgerSays, lineDone, lookDay, lookDraft, lookedBack,
  mustReady, needs, nextLine, nextScaleShelf, openLine, optionName, optionWords, othersReady, packScale, partWords, pickOption, planOption, planUse, pressSize, putCostBack, putOn, putUseBack, readScale, readScaleReplies, resize, rewordUse, scaleAskWaits, scaleContext, scaleEnvelope, scaleLine, scaleShelfRound, scaleSource, scaleStep, setAside, setMust, setPlan, settle, settled, settleHave, settleOthers, shelfScale, showDraft, shownOnWork, sizePart, sizeUse, strikeCost, takeOff, usesNoesis, nameOf,
  waitingScale, wasOf, whenWords, waysThatFit, weighAgain, weighedAgain, workable, workableOptions, type BillLine, type CostList, type Match, type ScaleAsk, type ScaleOption, type ScaleRound, type ScaleUse, type ScaleWas,
} from '@/lib/scale-round';
import { SCALE_SHELF } from '@/lib/scale-shelf';
import type { AiSettings } from '@/lib/types';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

type Note = BoardReply & { id: string; ask: ScaleAsk };
type Keep = (draft: RoomFindingDraft) => Promise<void>;
const STILL: Record<BillLine, string> = { protects: 'Say what you’re protecting.', gives: 'Say what you’d give up, or that there’s nothing.', pays: 'Say who else pays, or that nobody does.', reopen: 'Say what would make you reopen it, or pick a day.' };
/** Where a choice can also be written, on the item it is about. Only when the person ticks it. */
export type AlsoSaveChoice = (round: ScaleRound) => { label: string; done: string; /** Writes it on the item. Without this, the item shows the kept choice itself, once the person asks. */ save?: (text: string, noteId: string) => Promise<void> } | null;
const short = (text: string, limit = 60) => text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
const TWICE = 'That’s already on the shelf.', LISTED = 'That’s already on the bill.', FULL = 'The shelf is full.', CUT = 'That was long, so only the start of it fits here.';
/** Said on the page as well as to a screen reader, because nothing else would show it. */
const ALOUD = [TWICE, LISTED, FULL, CUT];
const DAYS = [{ label: 'In a month', days: 30 }, { label: 'In six months', days: 182 }, { label: 'In a year', days: 365 }];
const itemType = (record: PieceRecord) => record.key.slice(0, record.key.indexOf(':'));
export const itemLabel = (type: string) => type === 'commitment' ? 'Commitment' : PIECE_RECORD_LABELS[type as PieceRecord['type']] ?? 'Saved item';
const fromItem = (record: PieceRecord) => emptyScale({ source: { type: itemType(record), id: record.id, title: record.title } });

/**
 * The Scale, played with your own hours, money or attention. See what else it
 * could buy, build another option that works, choose, and write the bill.
 */
export function ScaleBoard({ records, bare, facts, findings, findingsLoading, onKeep, alsoSave, aiSettings, reviewMode, startWith, storageKey }: {
  records: PieceRecord[];
  /** Items with nothing written on them yet. A round can still be about one. */
  bare: PieceRecord[];
  /** Real dates each item already has, offered as limits. */
  facts: Record<string, string[]>;
  findings: RoomFinding[]; findingsLoading?: boolean;
  onKeep: Keep; alsoSave: AlsoSaveChoice;
  aiSettings?: AiSettings; reviewMode: boolean;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
}) {
  const id = useId();
  const path = recordPath(reviewMode);
  const everything = [...records, ...bare];
  const home = startWith ? everything.find((record) => record.key === startWith) : undefined;
  const leftKey = storageKey && `${storageKey}:left`;
  const [round, setRound] = useState<ScaleRound | null>(() => {
    const last = storageKey ? readScale(readBrowserPreference(storageKey, 'sessionStorage')) : null;
    return last && !last.saved ? last : home ? fromItem(home) : null;
  });
  const [left, setLeft] = useState<ScaleRound | null>(() => leftKey ? readScale(readBrowserPreference(leftKey, 'sessionStorage')) : null);
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  // Which one is being reworded, so half-typed words are open again after a reload.
  const [rewording, setRewording] = useDraft(storageKey && `${storageKey}:rewording`);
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
    // On a phone the balance is brought back into view, because it is the thing that just moved.
    const pan = window.innerWidth < 768 && /^(use|pan):/.test(next.spot) && root.current?.querySelector<HTMLElement>('.noesis-balance__pan');
    if (pan) { pan.scrollIntoView({ block: 'start', behavior: motionResponds() ? 'smooth' : 'auto' }); return; }
    target.scrollIntoView({ block: next.spot === 'head' && window.innerWidth < 768 ? 'start' : /^(use|pan):/.test(next.spot) ? 'nearest' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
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
  const change = (now: ScaleRound) => setRound(now);
  const markSaved = useCallback(() => setRound((now) => now && !now.saved ? { ...now, saved: true } : now), []);
  const markWrote = useCallback(() => setRound((now) => now && { ...now, wrote: true }), []);
  const worked = (one: ScaleRound) => !one.saved && (one.use === 'shelf' ? one.options.length > 1 : Boolean(one.amount.trim() || planUse(one).text.trim() || one.was));
  const begin = (now: ScaleRound | null) => {
    if (round && worked(round)) setLeft(round);
    setRound(now); setNotes([]); setSaid(''); setTrayKey(''); setRewording('');
    if (now?.shelf && !played.includes(now.shelf)) { const list = [...played, now.shelf]; setPlayed(list); if (shelfKey) writeBrowserPreference(shelfKey, JSON.stringify(list)); }
    if (now) go('head');
  };
  const undo = () => { if (!left) return; const back = left; setLeft(round && worked(round) ? round : null); setRound(back); setNotes([]); setRewording(''); setSaid('Your round is back.'); go('head'); };
  const move = (now: ScaleRound, words = '') => { change(now); setSaid(words); setRewording(''); go(scaleStep(now) === 'keep' ? 'keep' : 'head'); };

  const step = round ? scaleStep(round) : 'have';
  const put = (entry: { text: string; from: PieceOrigin; role?: RecordPiece['role'] }, to: string): boolean => {
    if (!round) return false;
    const text = clip(entry.text), cut = entry.text.replace(/\s+/g, ' ').trim().length > ROUND_TEXT_LIMIT ? CUT : '';
    if (to === 'plan') { change(setPlan(round, text, entry.from, entry.role)); setSaid(cut); go('plan'); return true; }
    if (to === 'must') { change(setMust(round, text, entry.from)); setSaid(cut); go('must'); return true; }
    const now = addUse(round, entry);
    if (now === round) { setSaid(round.uses.length >= USE_LIMIT ? FULL : TWICE); return false; }
    change(now); const { id: put, size } = now.uses.at(-1)!; setSaid(cut || (size ? 'On the shelf.' : 'On the shelf. How much would it take?')); go(size ? 'use' : `size:${put}`); return true;
  };
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    if (dragged.startsWith('use:') && round) { const use = dragged.slice(4); change(target === 'pan' ? putOn(round, use) : takeOff(round, use)); setSaid(target === 'pan' ? 'On the pan.' : 'Back on the shelf.'); return; }
    const found = tray?.pieces.find((entry) => `tray:${entry.id}` === dragged);
    if (found) put({ ...found, from: 'record' }, target);
  }, (dragged, target) => dragged.startsWith('use:') ? ['pan', 'shelf'].includes(target) : target === { have: 'plan', others: 'use', must: 'must' }[step as 'have']);

  if (!round) return <Door id={id} draftKey={storageKey && `${storageKey}:typing`} records={everything} played={played} findings={findingsLoading ? [] : findings} onKeep={onKeep} onBegin={begin} onUndo={left ? undo : undefined} />;

  const shelf = scaleShelfRound(round), was = round.was, plan = planUse(round), all = have(round);
  const mine = round.source && !findingsLoading && !round.saved && !was ? findings.filter((entry) => isChoice(entry) && aboutItem(entry, round.source!) && !closed.includes(entry.id)) : [];
  const open = waitingScale(mine.length ? findings : []).filter((entry) => mine.includes(entry));
  const earlier = (open.length ? open : mine.filter((entry) => lookedBack(findings, entry) && !weighedAgain(findings, entry))).slice(0, 1);
  const top = <div className="noesis-forge__bar">
    <p className="noesis-eyebrow text-muted-foreground">{shelf ? `A made-up round: ${shelf.topic}` : round.source ? `${itemLabel(round.source.type)}: ${round.source.title}` : 'Your own choice'}</p>
    <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? fromItem(home) : null)}>{home ? round.saved ? 'Weigh something else' : 'Start again' : round.saved ? 'Back to the start' : 'Bring something else'}</Button></div>
  </div>;
  const aloud = ALOUD.includes(said) && <p className="noesis-balance__ear">{said}</p>;
  const noteList = (ask: ScaleAsk) => notes.filter((note) => note.ask === ask).map((note) => {
    const done = () => setNotes((list) => list.filter((entry) => entry.id !== note.id));
    // An idea can go on the shelf or the bill when the person puts it there, with its credit. A size or a choice never comes from Noesis.
    const list = ask === 'displaces' ? 'gives' as const : ask === 'costs' ? 'pays' as const : null;
    const onUse = !shelf && ask === 'another' && ['others', 'must', 'build'].includes(step) && round.uses.length < USE_LIMIT ? () => { if (put({ text: note.text, from: 'noesis' }, 'use')) done(); }
      : list && step === 'bill' && round[list].length < COST_LIMIT ? () => { const now = addCost(round, list, { text: note.text, from: 'noesis' }); if (now === round) { setSaid(LISTED); return; } change({ ...now, line: list }); setSaid('On the bill.'); done(); go(list); } : undefined;
    return <BoardNote key={note.id} note={note} still={shown.current.has(note.id)} onDismiss={done} useLabel={ask === 'another' ? 'Put it on the shelf' : 'Put it on the bill'} onUse={onUse} />;
  });
  const askNoesis = aiSettings?.aiAssistanceEnabled && !round.saved && <AskNoesis key={`ask:${round.started}`} asks={SCALE_ASKS} own="ask" waits={(ask, stuck) => scaleAskWaits(ask, round, stuck)}
    envelope={(ask, reading, question, depth) => scaleEnvelope(ask, round, reading, question, depth)} read={readScaleReplies}
    records={itemKey ? roundRecords(itemKey, records, (record) => itemType(record) === 'commitment' ? path(record).replace(/[^/]+\/[^/]+$/, `goals/${encodeURIComponent(record.id)}`) : path(record)) : []} aiSettings={aiSettings}
    onReplies={(ask, replies) => {
      setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID() }))]);
      setSaid({ another: 'Noesis suggested another option.', displaces: 'Noesis named something this displaces.', costs: 'Noesis named someone who may pay.', ask: 'Noesis answered.' }[ask]);
    }} />;
  const shell = (body: ReactNode, after?: ReactNode, trayTargets?: { id: string; label: string }[]) => <div ref={root} className="noesis-forge noesis-balance" data-dragging={dragging || undefined}>
    {top}<p className="sr-only" role="status">{said}</p>
    {step === 'have' && earlier.map((kept) => <Choice key={kept.id} draftKey={storageKey && `${storageKey}:look:${kept.id}`} kept={kept} findings={findings} onKeep={onKeep} onClose={() => { setClosed((list) => [...list, kept.id]); go('head'); }} onAgain={(now) => begin({ ...now, source: round.source })} />)}
    <div className="noesis-forge__cols"><div className="noesis-forge__main">
      <div className="noesis-forge__scene" data-step={step}>{body}{askNoesis}{step !== 'keep' && noteList('another')}{!['bill', 'keep'].includes(step) && <>{noteList('displaces')}{noteList('costs')}</>}{noteList('ask')}</div>{after}
    </div>{trayTargets && (tray ? <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.must, ...round.uses.map((use) => use.text)]} targets={trayTargets} onAdd={(entry, to) => put({ ...entry, from: 'record' }, to)} />
      : records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>)}</div>
  </div>;
  const header = (title: string, hint?: ReactNode) => <header><h3 data-spot="head" tabIndex={-1} className="noesis-forge__ask">{title}</h3>{hint && <p className="noesis-forge__hint">{hint}</p>}</header>;
  const back = (to: Parameters<typeof backTo>[1], label: string) => <button type="button" className="noesis-balance__small" onClick={() => move(backTo(round, to))}>{label}</button>;
  const lastTime = was && <LastTime was={was} />;
  const limit = (round.must.trim() && !round.noMust) && <p className="noesis-balance__tag"><span>It has to keep to</span>{round.must}{round.mustFrom && round.mustFrom !== 'you' && !shelf && <small>{ORIGIN[round.mustFrom]}</small>}</p>;

  /* ---------- What you have ---------- */
  if (step === 'have') return shell(<>
    {header('What have you got, and where’s it going?', 'Something that runs out when you use it: hours, money, days, or one yes.')}
    <form className="noesis-balance__have" onSubmit={(event) => { event.preventDefault(); if (haveReady(round)) move(settleHave(round), 'On the scale.'); }}>
      <HaveFields id={id} amount={round.amount} unit={round.unit} one={round.one} plan={plan.text} planTag={plan.from !== 'you' && plan.text ? ORIGIN[plan.from] : ''} planZone={zone('plan')}
        onAmount={(amount) => change({ ...round, amount })} onUnit={(unit) => change({ ...round, unit })} onOne={(one) => change({ ...round, one })}
        onPlan={(text) => change(setPlan(round, text, plan.from === 'you' || !text.trim() ? 'you' : whose({ text: plan.text, from: plan.from }, text)))} />
      {aloud}
      <button type="submit" className="noesis-forge__next" disabled={!haveReady(round)}>Put it on the scale</button>
    </form>
  </>, undefined, [{ id: 'plan', label: 'That’s my plan' }]);

  const parcel = (use: ScaleUse, body: ReactNode, drag?: boolean) => <li key={use.id} className="noesis-forge__piece noesis-balance__parcel" data-spot={`use:${use.id}`} tabIndex={-1} data-from={use.from} style={{ '--paper-colour': paperOf(round, use.id) } as React.CSSProperties} {...(drag && rewording !== use.id ? piece(`use:${use.id}`) : {})}>
    {rewording === use.id ? <Reword draftKey={storageKey && `${storageKey}:reword:${round.started}:${use.id}`} text={use.text} label="Change this" onDone={(text) => { if (text) { const now = rewordUse(round, use.id, text); change(now); setSaid(now === round ? TWICE : ''); } setRewording(''); go(`use:${use.id}`); }} /> : <>
      <div className="noesis-forge__text">{drag && <span data-grip className="noesis-forge__grip" aria-hidden="true">⠿</span>}<p>{!shelf && use.from !== 'you' && <span className="noesis-forge__tag">{ORIGIN[use.from]}</span>}{use.text}</p></div>{body}</>}
  </li>;

  /* ---------- What else it could buy ---------- */
  if (step === 'others') {
    const unsized = round.uses.find((use) => !use.size), useKey = storageKey && `${storageKey}:use:${round.started}`;
    return shell(<>
      {header(was ? 'What’s different now?' : round.one ? 'What else could you say yes to?' : `What else could ${amountWords(all, round)} buy?`, was ? 'Your shelf from last time is here. Change what each thing takes, and add what’s new.' : round.one ? 'Saying yes to nothing for now counts too.' : 'Try someone you’d see, something you’d get back, and a smaller version of your plan.')}
      {lastTime}
      <ScaleStage round={round} parts={planOption(round).parts} />
      <p className="noesis-balance__reads">{was ? 'Your first plan, on its own' : 'Your plan'}: {optionWords(round, planOption(round))}. {back('have', was ? 'Change what you have' : 'Change this')}</p>
      <section className="noesis-balance__shelf" aria-label="On the shelf" {...zone('use')}><h4>On the shelf</h4>
        {round.uses.length < USE_LIMIT ? <AddLine spot="use" draftKey={useKey} label="Something else it could go to" placeholder={round.uses.length === 1 ? 'Dinner with a friend' : round.uses.length === 2 ? 'An early night' : 'Just the urgent part'} button="Put it on the shelf" onAdd={(text) => put({ text, from: 'you' }, 'use')} /> : <p>Eight is plenty. Take one off to add another.</p>}
        {aloud}
        {/* The newest sits right under the box, so its size can be set without scrolling to find it. */}
        <ul>{[...round.uses.slice(1).reverse(), plan].map((use) => parcel(use, <>
          {!round.one && <SizeField id={`${id}-${use.id}`} use={use} round={round} plan={use === plan} onSize={(size) => change(sizeUse(round, use.id, size))} />}
          <div className="noesis-forge__moves"><button type="button" aria-label={`Reword: ${short(use.text)}`} onClick={() => setRewording(use.id)}>Reword</button>{use !== plan && <button type="button" aria-label={`Take off: ${short(use.text)}`} onClick={() => { const lost = needs(round, use.id).length; change(dropUse(round, use.id)); setSaid(lost ? `Taken off the shelf, with ${lost === 1 ? 'the option' : `the ${lost} options`} you built with it.` : 'Taken off the shelf.'); go('use'); }}>Take off</button>}</div></>))}</ul>
      </section>
      {round.out?.map((use) => <div key={use.id} className="grid"><button type="button" className="noesis-balance__small" disabled={round.uses.length >= USE_LIMIT} onClick={() => { change(putUseBack(round, use.id)); setSaid('Back on the shelf.'); go(`use:${use.id}`); }}>Put back “{short(use.text)}”</button>{Boolean(use.options?.length) && <p className="noesis-forge__hint">{use.options!.length === 1 ? 'An option you built with it comes back too.' : `${use.options!.length} options you built with it come back too.`}</p>}</div>)}
      <div className="grid gap-1"><button type="button" className="noesis-forge__next" disabled={!othersReady(round) || Boolean(rewording)} onClick={() => {
        // Words typed but not put up go on the shelf, rather than being lost.
        const typed = root.current?.querySelector<HTMLInputElement>('[data-spot="use"]');
        const words = typed?.value.trim();
        if (words && !round.uses.some((use) => same(use.text) === same(words))) { typed!.form?.requestSubmit(); return; }
        // The same thing twice is only cleared away.
        if (words && useKey) writeBrowserPreference(useKey, '', 'sessionStorage');
        move(settleOthers(round));
      }}>That’s my shelf</button>
        {!othersReady(round) && <p className="noesis-forge__hint">{round.uses.length < 2 ? 'Put at least one other thing up there.' : unsized ? `Say how much “${short(unsized.text, 40)}” would take. A guess is fine.` : ''}</p>}</div>
    </>, undefined, [{ id: 'use', label: 'Put it on the shelf' }]);
  }

  /* ---------- The limit ---------- */
  if (step === 'must') {
    const first = planOption(round), dates = facts[itemKey] ?? [];
    return shell(<>
      {header('What can’t you get around?', 'One real limit that any option has to keep to. A deadline, a promise, or something that has to stay free.')}
      {lastTime}
      <label className="noesis-balance__tag" data-writing {...zone('must')}><span>It has to keep to</span>{round.mustFrom && round.mustFrom !== 'you' && round.must && <small>{ORIGIN[round.mustFrom]}</small>}
        <Textarea rows={2} data-spot="must" maxLength={ROUND_TEXT_LIMIT} value={round.must} placeholder="The invoice has to go out tonight" onChange={(event) => change(setMust(round, event.target.value))} /></label>
      {aloud}
      {dates.length > 0 && !round.must.trim() && <div className="noesis-balance__chips" role="group" aria-label="Dates on this item">{dates.map((date) => <button key={date} type="button" onClick={() => { change(setMust(round, date, 'record')); go('must'); }}>{date}</button>)}</div>}
      {round.must.trim() && !round.noMust && <Keeps words={`Would your ${was ? 'first' : ''} plan keep to that? ${optionWords(round, first)}`} value={first.keeps} onAnswer={(keeps) => change(answerKeeps(round, PLAN, keeps))} />}
      {first.keeps === false && !round.noMust && <p role="status" className="noesis-balance__ear">Then your first plan doesn’t fit. Good to know now. Next, build one that does.</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><button type="button" className="noesis-forge__next" disabled={round.noMust || !mustReady(round)} onClick={() => move(settle({ ...round, noMust: undefined }, 'must'))}>That’s the limit</button>
        {!round.must.trim() && <button type="button" className="noesis-balance__small" onClick={() => move(settle({ ...round, noMust: true }, 'must'))}>There isn’t one</button>}{back('others', 'Back to the shelf')}</div>
    </>, undefined, [{ id: 'must', label: 'That’s the limit' }]);
  }

  const optionCard = (option: ScaleOption, foot: ReactNode) => {
    const fits = fitsIn(round, option.parts), keeps = keepsTo(round, option), broken = !fits || keeps === false, gone = leaves(round, option);
    return <li key={option.id} className="noesis-balance__option" data-broken={broken || undefined} data-chosen={round.pick === option.id || undefined} data-spot={`option:${option.id}`} tabIndex={-1}>
      <b>{option.id === PLAN ? was ? 'The first plan' : shelf ? 'The first plan' : 'Your plan' : optionName(round, option)}</b>
      {!round.one && <ScaleStrip round={round} parts={option.parts} />}
      <ul id={`${id}-${option.id}`}>{option.parts.map((part) => <li key={part.use}><i style={{ background: paperOf(round, part.use) }} aria-hidden="true" />{partWords(round, part)}</li>)}</ul>
      {option.why && <p className="noesis-balance__ear">{option.why}</p>}
      {broken ? <p className="noesis-balance__stamp"><span>Doesn’t fit</span> {!fits ? balanceSays(round, option.parts).words : shelf ? shelf.broken : `It doesn’t keep to: ${round.must}`}</p>
        : <p><span className="font-semibold">Stays on the shelf:</span> {gone.length ? gone.map((entry) => leftWords(round, entry)).join('; ') : 'nothing'}</p>}
      {keeps === null && <Keeps words={`Does it keep to “${short(round.must, 80)}”?`} value={null} onAnswer={(yes) => { change(answerKeeps(round, option.id, yes)); go(`option:${option.id}`); }} />}
      {foot}</li>;
  };

  /* ---------- Another one that works ---------- */
  if (step === 'build') {
    const parts = round.draft, says = balanceSays(round, parts), fits = fitsIn(round, parts), keeps = keepsTo(round, { parts, keeps: round.draftKeeps }), twin = alreadyBuilt(round), works = workable(round, { parts, keeps: round.draftKeeps });
    const built = round.options.filter((option) => option.id !== PLAN), waiting = round.uses.filter((use) => !parts.some((part) => part.use === use.id)), full = round.options.length >= OPTION_LIMIT;
    const save = () => { const now = keepOption(round); if (now === round) return; change(now); setSaid('Kept beside the others. The pan is empty again.'); go(`option:${now.options.at(-1)!.id}`); };
    return shell(<>
      {header(built.length ? 'Build another, or choose' : shelf ? 'Build one that fits' : 'Build another one that works', shelf ? undefined : round.one ? 'Put a different one on the pan.' : 'Put things on the pan until it’s level or lighter. Mix them, shrink them, leave some off.')}
      {shelf ? <p className="noesis-balance__paper">{shelf.setup}</p> : lastTime}
      <div className="noesis-balance__bench">
        <div className="noesis-balance__pan" {...zone('pan')}>
          <ScaleStage round={round} parts={parts} />
          <p role="status" className="noesis-balance__reads" data-way={says.way}><b>{says.words}</b></p>
        </div>
        <section className="noesis-balance__shelf" aria-label="Still on the shelf" {...zone('shelf')}><h4>Still on the shelf</h4>
          {waiting.length ? <ul>{waiting.map((use) => parcel(use, use.size ? <div className="noesis-forge__moves"><button type="button" aria-label={`${round.one ? 'Put it on' : `Put on ${amountWords(use.size, round)}`}: ${short(use.text)}`} onClick={() => { change(putOn(round, use.id)); setSaid('On the pan.'); go(`pan:${use.id}`); }}>{round.one ? 'Put it on' : `Put on ${amountWords(use.size, round)}`}</button></div>
            : <SizeField id={`${id}-${use.id}`} use={use} round={round} onSize={(size) => change(sizeUse(round, use.id, size))} />, Boolean(use.size)))}</ul> : <p>Nothing left. Everything is on the pan.</p>}
          {!shelf && back('others', 'Add something to the shelf')}
        </section>
        <div className="noesis-balance__load" {...zone('pan')}>
          {limit}
          {shelf && fits && keeps === false && <p className="noesis-balance__stamp" role="status"><span>Doesn’t fit</span> {shelf.broken}</p>}
          {parts.length > 0 && <ul className="noesis-balance__on" aria-label="On the pan">{parts.map((part) => { const sizes = shelf?.uses.find((use) => use.id === part.use)?.sizes, smaller = resize(round, part.use, -1) !== round, bigger = resize(round, part.use, 1) !== round;
            return <li key={part.use} data-spot={`pan:${part.use}`} tabIndex={-1}><i style={{ background: paperOf(round, part.use) }} aria-hidden="true" /><span>{nameOf(round, part.use)}</span>
              {!round.one && <span className="noesis-balance__size">{(!sizes || sizes.length > 1) && <button type="button" aria-label={`Less: ${short(nameOf(round, part.use))}`} disabled={!smaller} onClick={() => change(resize(round, part.use, -1))}><Minus className="size-4" aria-hidden="true" /></button>}{shelf ? <output>{amountWords(part.size, round)}</output> : <PanSize part={part} round={round} onSize={(size) => change(sizePart(round, part.use, size))} />}{(!sizes || sizes.length > 1) && <button type="button" aria-label={`More: ${short(nameOf(round, part.use))}`} disabled={!bigger} onClick={() => change(resize(round, part.use, 1))}><Plus className="size-4" aria-hidden="true" /></button>}</span>}
              <button type="button" className="noesis-balance__off" aria-label={`Take off: ${short(nameOf(round, part.use))}`} onClick={() => { change(takeOff(round, part.use)); setSaid('Back on the shelf.'); go(`use:${part.use}`); }}>Take off</button></li>; })}</ul>}
          {fits && !shelf && round.must.trim() && !round.noMust && !twin && <Keeps words={`Would this keep to “${short(round.must, 90)}”?`} value={round.draftKeeps} onAnswer={(yes) => change({ ...round, draftKeeps: yes })} />}
          {round.draftKeeps === false && <p className="noesis-balance__stamp" role="status"><span>Doesn’t fit</span> Swap something, or shrink it, until it does.</p>}
          {twin && parts.length > 0 && <p className="noesis-balance__ear">{twin.id === PLAN ? `That’s ${shelf ? 'the first' : 'your first'} plan. Change something on the pan.` : 'You’ve already built that one.'}</p>}
          {full ? <p>Five options is plenty to choose from.</p> : <button type="button" className={built.length ? 'noesis-balance__second' : 'noesis-forge__next'} disabled={!works || Boolean(twin)} onClick={save}>Keep this option</button>}
        </div>
      </div>
      {built.length > 0 && <ul className="noesis-balance__options" aria-label="Options you’ve kept">{built.map((option) => optionCard(option, <div className="noesis-forge__moves"><button type="button" onClick={() => { const now = dropOption(round, option.id); change(now); setSaid('Back on the pan.'); go('head'); }}>Take it apart</button></div>))}</ul>}
      {(buildReady(round) || built.length > 0) && <button type="button" className="noesis-forge__next" disabled={!buildReady(round)} onClick={() => {
        // An option that works but was never put down is kept, not lost.
        move(settle(works && !twin && !full ? keepOption(round) : round, 'build')); }}>Now choose</button>}
      {!shelf && !built.length && planOption(round).keeps !== false && fitsIn(round, planOption(round).parts) && !works && <button type="button" className="noesis-balance__small" onClick={() => move(settle({ ...round, only: true }, 'build'))}>I’ve looked, and there isn’t another one</button>}
      {!shelf && !limit && back('must', 'Set a limit after all')}{!shelf && limit && back('must', 'Change the limit')}
    </>);
  }

  /* ---------- Choosing ---------- */
  if (step === 'pick') return shell(<>
    {header('Which one?', 'The scale can tell you what fits. It can’t tell you what’s worth more.')}
    {lastTime}{limit}
    <ul className="noesis-balance__options">{round.options.map((option) => optionCard(option, workable(round, option) && <button type="button" className="noesis-forge__next" aria-describedby={`${id}-${option.id}`} onClick={() => move(pickOption(round, option.id))}>{option.id === PLAN ? `Choose ${shelf ? 'the first' : 'my'} plan` : 'Choose this one'}</button>))}</ul>
    {!workableOptions(round).length && <p className="noesis-balance__ear">None of these fits. Go back and build one that does.</p>}
    {back('build', 'Build another one')}
  </>);

  const pick = chosen(round)!, gone = leaves(round, pick);
  const chose = <div className="noesis-balance__chose"><ScaleStage round={round} parts={pick.parts} /><div><p className="noesis-balance__label">You chose</p><ul>{pick.parts.map((part) => <li key={part.use}><i style={{ background: paperOf(round, part.use) }} aria-hidden="true" />{partWords(round, part)}</li>)}</ul>{!round.saved && back('pick', 'Choose again')}</div></div>;

  /* ---------- The bill ---------- */
  if (step === 'bill') {
    const line = openLine(round), lines = billLines(round);
    // In a made-up round, who pays is worth a thought but isn't asked for.
    const enough = (now: ScaleRound, one: BillLine) => lineDone(now, one) || (Boolean(shelf) && (one === 'pays' || !gone.length));
    const following = (now: ScaleRound) => !shelf ? nextLine(now) : line === 'gives' && !lineDone(now, 'pays') ? 'pays' : enough(now, 'gives') ? undefined : 'gives';
    const costKey = (list: CostList) => storageKey && `${storageKey}:${list}:${round.started}`;
    // The open line is held, so it doesn't close at the first letter.
    const write = (now: ScaleRound) => change({ ...now, line });
    const costs = (list: CostList, hint: string, placeholder: string, none: string, noneOn: boolean | undefined, setNone: (on: boolean) => ScaleRound, chips: { text: string; from: PieceOrigin }[] = []) => <>
      {round[list].length > 0 && <ul>{round[list].map((cost) => <li key={cost.id}><span>{cost.text}{cost.from !== 'you' && cost.from !== 'example' && <small>{ORIGIN[cost.from]}</small>}</span><button type="button" onClick={() => { write(strikeCost(round, list, cost.id)); setSaid('Crossed off.'); go(list); }} aria-label={`Cross off: ${short(cost.text)}`}>Cross off</button></li>)}</ul>}
      {chips.length > 0 && <div className="noesis-balance__chips" role="group" aria-label="From the shelf">{chips.map((chip) => <button key={chip.text} type="button" onClick={() => { const now = addCost(round, list, chip); if (now === round) { setSaid(round[list].length >= COST_LIMIT ? 'Six is plenty for one bill.' : LISTED); return; } write(now); setSaid('On the bill.'); go(list); }}>{chip.text}{chip.from === 'noesis' && <small> {ORIGIN.noesis}</small>}</button>)}</div>}
      {round[list].length < COST_LIMIT && !noneOn && <AddLine spot={`${list}-add`} draftKey={costKey(list)} label={hint} placeholder={placeholder} button="Add" onAdd={(text) => { const now = addCost(round, list, { text, from: 'you' }); if (now === round) { setSaid(LISTED); return false; } write(now); setSaid('On the bill.'); }} />}
      {aloud}
      {round.struck?.filter((cost) => cost.list === list).map((cost) => <button key={cost.id} type="button" className="noesis-balance__small" onClick={() => { write(putCostBack(round, cost.id)); setSaid('Back on the bill.'); go(list); }}>Put back “{short(cost.text)}”</button>)}
      {!round[list].length && <label className="noesis-forge__choice"><input type="checkbox" checked={Boolean(noneOn)} onChange={(event) => write(setNone(event.target.checked))} /><span>{none}</span></label>}
      {noteList(list === 'gives' ? 'displaces' : 'costs')}</>;
    const TITLES: Record<BillLine, string> = { protects: 'What are you protecting?', gives: 'What are you giving up?', pays: 'Who else pays for it?', reopen: 'What would make you reopen it?' };
    const listed = (list: CostList) => round[list].map((cost) => `${cost.text}${cost.from === 'noesis' ? ' (Noesis’s idea)' : ''}`).join('; ');
    const PRINTS: Record<BillLine, () => string> = { protects: () => round.protects, gives: () => listed('gives') || 'Nothing I’d miss', pays: () => listed('pays') || 'Nobody else, as far as I know', reopen: () => [round.reopen.trim(), isDay(round.by) && `Look back on ${dayWords(round.by)}`].filter(Boolean).join('. ') };
    const used = (use: ScaleUse) => leftWords(round, gone.find((entry) => entry.use === use)!);
    const FIELDS: Record<BillLine, () => ReactNode> = {
      protects: () => <Textarea rows={2} data-spot="protects" aria-label={TITLES.protects} maxLength={ROUND_TEXT_LIMIT} value={round.protects} placeholder="Time with someone I keep putting off" onChange={(event) => write({ ...round, protects: event.target.value })} />,
      gives: () => costs('gives', 'Something else I’d give up', 'A clear head on Monday', 'Nothing I’d miss', round.nothing, (on) => ({ ...round, nothing: on || undefined }),
        gone.map(({ use }) => ({ text: used(use), from: use.from })).filter(({ text }) => !round.gives.some((cost) => same(cost.text) === same(text)))),
      pays: () => costs('pays', 'Someone else it costs', 'My flatmate, who’ll cook alone', 'Nobody else, as far as I know', round.nobody, (on) => ({ ...round, nobody: on || undefined })),
      reopen: () => <><Textarea rows={2} data-spot="reopen" aria-label={TITLES.reopen} maxLength={ROUND_TEXT_LIMIT} value={round.reopen} placeholder="If the client moves the deadline" onChange={(event) => write({ ...round, reopen: event.target.value })} />
        <DayPicker id={`${id}-by`} label="Or pick a day to look back on it" value={round.by} onChange={(by) => write({ ...round, by })} />{isDay(round.by) && round.by <= dayFrom(0) && <p role="status" className="noesis-balance__ear">Pick a day still to come, or leave it blank.</p>}</>,
    };
    const open = (one: BillLine) => { change({ ...round, line: one }); setSaid(''); go(one); };
    const finish = () => {
      let now = round;
      // Words typed but not added go on the bill, rather than being lost. The same thing twice is only cleared away.
      const list = line === 'gives' || line === 'pays' ? line : null, typed = list && root.current?.querySelector<HTMLInputElement>(`[data-spot="${list}-add"]`)?.value.trim();
      if (list && typed) { now = addCost(round, list, { text: typed, from: 'you' }); const key = costKey(list); if (key) writeBrowserPreference(key, '', 'sessionStorage'); }
      if (line && !enough(now, line)) return;
      const next = following(now);
      if (next) { change({ ...now, line: next }); setSaid(''); go(next); return; }
      move(settle({ ...now, line: undefined }, 'bill'));
    };
    const stuck = line && !enough(round, line);
    return shell(<>
      {header('Here’s the bill', shelf ? 'What would you be giving up, and who else would pay?' : 'Every choice has one. Better to read it now.')}
      {chose}
      <div className="noesis-balance__bill">
        {lines.map((one) => one === line ? <fieldset key={one} className="noesis-balance__line" data-open data-spot={one === 'gives' || one === 'pays' ? one : undefined} tabIndex={-1}><legend>{TITLES[one]}</legend>{FIELDS[one]()}</fieldset>
          : lineDone(round, one) ? <div key={one} className="noesis-balance__line noesis-balance__printed"><p><b>{TITLES[one]}</b> {PRINTS[one]()}</p><button type="button" aria-label={`Change: ${TITLES[one]}`} onClick={() => open(one)}>Change</button></div> : null)}
      </div>
      <div className="grid gap-1"><button type="button" className="noesis-forge__next" aria-describedby={stuck ? `${id}-still` : undefined} onClick={() => { if (stuck && !root.current?.querySelector<HTMLInputElement>(`[data-spot="${line}-add"]`)?.value.trim()) { setSaid(STILL[line]); go(line); return; } finish(); }}>{following(round) && line ? 'Next' : shelf ? 'That’s the bill' : 'I’ll take it'}</button>
        {stuck && <p id={`${id}-still`} className="noesis-forge__hint">{STILL[line]}</p>}</div>
    </>);
  }

  const more = <Button type="button" className="min-h-11 w-fit" onClick={() => shelf ? begin(shelfScale(nextScaleShelf(played))) : begin(home ? fromItem(home) : null)}>{shelf ? 'Play another' : home ? 'Weigh something else' : 'Back to the start'}</Button>;
  const settleUp = <Till key={round.started} round={round} findings={findings} also={shelf ? null : alsoSave(round)} onChange={change} onKeep={onKeep} onSaved={markSaved} onWrote={markWrote} more={more} />;

  /* ---------- After a made-up round ---------- */
  if (shelf) {
    const full = fullWays(shelf), ways = waysThatFit(shelf).length, unseen = full.filter((parts) => !isBuilt(round, parts));
    return shell(<>
      {header('What else was on the shelf')}
      {chose}
      <div className="noesis-balance__after"><p>{ways} ways fit and keep to the limit. {full.length} of them leave no room for anything more on the shelf.</p>
        {unseen.length > 0 ? <details><summary>{unseen.length === 1 ? 'See the one you didn’t build' : `See the ${unseen.length} you didn’t build`}</summary><ul>{unseen.map((parts) => <li key={parts.map((part) => part.use + part.size).join()}>{optionWords(round, { parts })}</li>)}</ul></details> : <p>You built every one of those.</p>}
        <p><b>Who else might pay</b><br />{shelf.pays}</p><p><b>What we’d say</b><br />{shelf.after}</p></div>
    </>, settleUp);
  }

  return shell(<>
    {header(round.saved ? 'Chosen' : 'Ready to keep', round.saved ? round.reopen.trim() ? `Come back if: ${whenWords(round.reopen)}` : undefined : 'Read it once as if someone else had written it.')}
    {was ? <ThenNow was={was} now={{ chose: choiceWords(round, pick), protects: round.protects, gives: round.gives.map((cost) => cost.text).join('; ') }} /> : chose}
    {!round.saved && back('bill', 'Change the bill')}
  </>, settleUp);
}

function Keeps({ words, value, onAnswer }: { words: string; value: boolean | null; onAnswer: (keeps: boolean) => void }) {
  return <div className="noesis-balance__keeps" role="group" aria-label={words}><p>{words}</p><div>{([[true, 'Yes, it does'], [false, 'No']] as const).map(([keeps, label]) => <button key={label} type="button" aria-pressed={value === keeps} onClick={() => onAnswer(keeps)}>{label}</button>)}</div></div>;
}

function HaveFields({ id, amount, unit, one, plan, planTag, planZone, onAmount, onUnit, onOne, onPlan }: { id: string; amount: string; unit: string; one?: boolean; plan: string; planTag?: string; planZone?: Record<string, unknown>; onAmount: (text: string) => void; onUnit: (text: string) => void; onOne: (on: boolean) => void; onPlan: (text: string) => void }) {
  const wrong = Boolean(amount.trim()) && !amountOf(amount);
  return <div className="noesis-balance__fields">
    {!one && <div className="noesis-balance__amount"><label>I have<Input data-spot="amount" inputMode="decimal" maxLength={12} value={amount} placeholder="2" aria-invalid={wrong || undefined} onChange={(event) => onAmount(event.target.value)} /></label>
      <label>of what?<Input list={`${id}-units`} maxLength={24} value={unit} placeholder="hours" onChange={(event) => onUnit(event.target.value)} /></label><datalist id={`${id}-units`}>{['hours', 'minutes', 'days', 'evenings', '$', '£', '€', 'pages'].map((name) => <option key={name} value={name} />)}</datalist></div>}
    {wrong && !one && <p role="status" className="noesis-balance__ear">That needs to be a number above zero, such as 2 or 1.5.</p>}
    <label className="noesis-forge__choice"><input type="checkbox" checked={Boolean(one)} onChange={(event) => onOne(event.target.checked)} /><span>It can’t be split. I can only pick one thing.</span></label>
    <label {...planZone}>{one ? 'and I’m about to pick' : 'and I plan to spend it on'}{planTag && <small> {planTag}</small>}<Textarea rows={2} data-spot="plan" maxLength={USE_TEXT_LIMIT} value={plan} placeholder={one ? 'Running the school fair' : 'Catching up on work'} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} onChange={(event) => onPlan(event.target.value)} /></label>
  </div>;
}

/** How much something takes. It starts empty, so no size is suggested. */
function SizeField({ id, use, round, plan, onSize }: { id: string; use: ScaleUse; round: ScaleRound; plan?: boolean; onSize: (size: number | null) => void }) {
  const [text, setText] = useState<string | null>(null);
  const press = pressSize(use.size ?? have(round)), sign = /^[$£€¥₹]$/.test(round.unit.trim());
  const nudge = (by: number) => { setText(null); onSize(use.size ? Math.max(.25, use.size + by) : press); };
  return <div className="noesis-balance__takes"><label htmlFor={id}>{plan ? 'The plan takes' : 'It would take'}</label>
    <div><button type="button" aria-label={`Less: ${short(use.text)}`} disabled={!use.size || use.size <= .25} onClick={() => nudge(-press)}><Minus className="size-4" aria-hidden="true" /></button>
      {sign && <span>{round.unit.trim()}</span>}<Input id={id} data-spot={`size:${use.id}`} inputMode="decimal" maxLength={12} placeholder="?" value={text ?? (use.size === null ? '' : String(use.size))} aria-label={`How much “${short(use.text)}” takes, in ${round.unit}`}
        onChange={(event) => { setText(event.target.value); onSize(amountOf(event.target.value)); }} onBlur={() => { if (text !== null && amountOf(text)) setText(null); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.closest('section')?.querySelector<HTMLElement>('[data-spot="use"]')?.focus(); } }} />{!sign && <span>{round.unit}</span>}
      <button type="button" aria-label={`More: ${short(use.text)}`} onClick={() => nudge(press)}><Plus className="size-4" aria-hidden="true" /></button></div>
    {text !== null && text.trim() && !amountOf(text) ? <p role="status">Use a number above zero.</p> : use.size && use.size > have(round) ? <p>More than you have. It could still go on smaller.</p> : null}</div>;
}

/** How much of it is on the pan. It can be typed as well as nudged. */
function PanSize({ part, round, onSize }: { part: { use: string; size: number }; round: ScaleRound; onSize: (size: number) => void }) {
  const [text, setText] = useState<{ words: string; size: number } | null>(null), sign = /^[$£€¥₹]$/.test(round.unit.trim());
  // A press on the buttons beside it wins over what was half typed.
  const shown = text && text.size === part.size ? text.words : String(part.size);
  return <span className="noesis-balance__typed">{sign && round.unit.trim()}<Input inputMode="decimal" maxLength={12} value={shown} aria-invalid={amountOf(shown) ? undefined : true} aria-label={`How much of “${short(nameOf(round, part.use))}” is on the pan, in ${round.unit}`} onBlur={() => setText(null)}
    onChange={(event) => { const size = amountOf(event.target.value); setText({ words: event.target.value, size: size ?? part.size }); if (size) onSize(size); }} />{!sign && round.unit}</span>;
}

function DayPicker({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (day: string) => void }) {
  return <div className="noesis-balance__day"><label htmlFor={id}>{label}</label><div className="noesis-balance__chips" role="group" aria-label="Pick a day">{DAYS.map(({ label: words, days }) => { const day = dayFrom(days); return <button key={words} type="button" aria-pressed={value === day} onClick={() => onChange(value === day ? '' : day)}>{words}</button>; })}</div>
    <Input id={id} type="date" min={dayFrom(1)} value={value} onChange={(event) => onChange(event.target.value)} /></div>;
}

const Row = ({ name, words }: { name: string; words?: string }) => words?.trim() ? <p><b>{name}</b> {words}</p> : null;
/** Last time's choice, in view while it is weighed again. */
function LastTime({ was }: { was: ScaleWas }) {
  return <details className="noesis-balance__paper"><summary>Last time, on {longDate(was.on)}</summary><Row name="You chose:" words={was.chose} /><Row name="You were protecting:" words={was.protects} /><Row name="You gave up:" words={was.gives || 'nothing you’d miss'} /><Row name="Someone else who paid:" words={was.pays} /><Row name="You’d reopen it if:" words={whenWords(was.reopen)} /><Row name="Looking back, what mattered most was:" words={was.mattered} /></details>;
}
function ThenNow({ was, now }: { was: ScaleWas; now: { chose: string; protects: string; gives: string } }) {
  return <div className="noesis-balance__beside">{([[`Last time, ${longDate(was.on)}`, was], ['This time', now]] as const).map(([title, side]) => <div key={title}><b>{title}</b><Row name="Chose:" words={side.chose} /><Row name="Protected:" words={side.protects} /><Row name="Gave up:" words={side.gives || 'nothing you’d miss'} /></div>)}</div>;
}

function Door({ id, draftKey, records, played, findings, onKeep, onBegin, onUndo }: {
  id: string; draftKey: string | null; records: PieceRecord[]; played: string[]; findings: RoomFinding[]; onKeep: Keep; onBegin: (round: ScaleRound) => void; onUndo?: () => void;
}) {
  const [amount, setAmount] = useDraft(draftKey && `${draftKey}:amount`), [unit, setUnit] = useDraft(draftKey && `${draftKey}:unit`), [plan, setPlan] = useDraft(draftKey), [one, setOne] = useDraft(draftKey && `${draftKey}:one`);
  // Hours to begin with, until the person writes something else, or clears it.
  const [cleared, setCleared] = useState(false), named = unit || (cleared ? '' : 'hours');
  const [opened, setOpened] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const door = useRef<HTMLDivElement>(null);
  const today = dayFrom(0), open = waitingScale(findings), ready = (entry: RoomFinding) => { const day = lookDay(findings, entry); return Boolean(day) && day <= today; }, due = open.filter(ready);
  const waiting = all ? open : open.slice(0, Math.max(3, due.length));
  const kept = findings.find((finding) => finding.id === opened);
  const offer = nextScaleShelf([...played, ...skipped]);
  const now = emptyScale({ amount, unit: named, one: one === 'yes' || undefined, uses: [{ id: 'u1', text: plan, from: 'you', size: null }] });
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; (door.current?.querySelector<HTMLElement>('.noesis-forge__medal[data-due]') ?? door.current?.querySelector<HTMLElement>('[data-spot="amount"], [data-spot="plan"]'))?.focus({ preventScroll: true }); } }, []);
  return <div ref={door} className="noesis-forge noesis-balance noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    {open.length > 0 && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}>
      <h3 id={`${id}-waiting`} className="noesis-forge__ask">{due.length ? due.length === 1 ? 'One is ready to look back on' : `${due.length} are ready to look back on` : 'Choices you’ve made'}</h3>
      <ul>{waiting.map((entry) => { const day = lookDay(findings, entry), its = readScale(entry.round)!, pick = chosen(its); return <li key={entry.id}><button type="button" className="noesis-forge__medal" data-due={ready(entry) || undefined} aria-expanded={opened === entry.id} onClick={() => setOpened(opened === entry.id ? null : entry.id)}><span>{ready(entry) ? 'Look back' : day ? `Until ${dayWords(day)}` : 'No day set'}</span>{short(pick ? choiceWords(its, pick) : planUse(its).text, 140)}</button></li>; })}</ul>
      {waiting.length < open.length && <Button type="button" variant="outline" className="min-h-11 w-fit" onClick={() => setAll(true)}>Show all {open.length}</Button>}
    </section>}
    {kept && <div className="noesis-forge__wide"><Choice key={kept.id} draftKey={draftKey && `${draftKey}:look:${kept.id}`} kept={kept} findings={findings} onKeep={onKeep} onClose={() => setOpened(null)} onAgain={onBegin} /></div>}
    <form className="noesis-forge__scene" onSubmit={(event) => { event.preventDefault(); if (haveReady(now)) { setAmount(''); setUnit(''); setPlan(''); setOne(''); onBegin(settleHave(now)); } }}>
      <h3 className="noesis-forge__ask">What are you about to spend?</h3>
      <p className="noesis-forge__hint">See what else it could buy, build another option that works, and choose with the cost in view.</p>
      <ScaleStage round={now} parts={haveReady(now) ? [{ use: 'u1', size: have(now) }] : []} />
      <HaveFields id={id} amount={amount} unit={named} one={now.one} plan={plan} onAmount={setAmount} onUnit={(text) => { setUnit(text); setCleared(!text); }} onOne={(on) => setOne(on ? 'yes' : '')} onPlan={setPlan} />
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!haveReady(now)}>Put it on the scale</Button>
    </form>
    <div className="noesis-forge__shelfside">
      <button type="button" className="noesis-forge__example" onClick={() => onBegin(settleHave(emptyScale({ amount: '3', unit: 'hours', uses: [{ id: 'u1', text: 'Watching whatever’s on', from: 'you', size: null }] })))}><span>Or try one about tonight</span>Three hours before bed, and I plan to watch whatever’s on.</button>
      <div className="grid gap-2"><button type="button" className="noesis-forge__example" onClick={() => onBegin(shelfScale(offer))}><span>Or play a made-up one</span>{offer.name}</button>
        <Button type="button" variant="ghost" className="min-h-11 w-fit" onClick={() => setSkipped(skipped.length + played.length >= SCALE_SHELF.length - 1 ? [offer.id] : [...skipped, offer.id])}>Show a different one</Button></div>
      {records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or start from something you saved" records={records} value="" onPick={(key) => { const found = records.find((record) => record.key === key); if (found) onBegin(fromItem(found)); }} /></div>}
    </div>
    <Ledger findings={findings} onOpen={(one) => setOpened(one.id)} />
  </div>;
}

function Ledger({ findings, onOpen }: { findings: readonly RoomFinding[]; onOpen: (kept: RoomFinding) => void }) {
  const { rows } = ledger(findings);
  if (!rows.length) return null;
  return <section className="noesis-forge__wide noesis-balance__ledger" aria-label="Your order book"><h3 className="noesis-forge__ask">Your order book</h3><p className="noesis-forge__hint">{ledgerSays(findings)}</p>
    <details><summary>{rows.length === 1 ? 'See it' : 'See each one'}</summary><ul>{rows.map((row) => <li key={row.kept.id}><button type="button" className="noesis-balance__small" onClick={() => onOpen(row.kept)}>{short(chosen(row.round) ? choiceWords(row.round, chosen(row.round)!) : planUse(row.round).text, 120)}</button><p>You protected: {row.round.protects}. What mattered: {row.mattered}.</p></li>)}</ul></details></section>;
}

/**
 * A choice already made. Looking back, it asks what mattered before it shows
 * what was being protected, so the old answer can't put words in the new one.
 */
export function Choice({ draftKey, kept, findings, onKeep, onAgain, onClose }: { kept: RoomFinding; findings: readonly RoomFinding[]; draftKey?: string | null; onKeep: Keep; onAgain: (round: ScaleRound) => void; onClose?: () => void }) {
  const id = useId();
  const round = readScale(kept.round), day = lookDay(findings, kept), due = Boolean(day) && day <= dayFrom(0), back = lookedBack(findings, kept), clear = settled(findings, kept), pick = round && chosen(round);
  const [mattered, setMattered] = useDraft(draftKey);
  const [looking, setLooking] = useState(due && !clear);
  const [whenNext, setWhenNext] = useState('');
  const [shown, setShown] = useState(false);
  const [match, setMatch] = useState<Match | null>(null);
  const [later, setLater] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [told, setTold] = useState('');
  const head = useRef<HTMLHeadingElement>(null);
  const saving = useRef(false);
  const aside = setAside(findings, kept);
  useEffect(() => { head.current?.focus({ preventScroll: true }); head.current?.scrollIntoView({ block: 'nearest', behavior: motionResponds() ? 'smooth' : 'auto' }); }, [looking, shown, told, aside, back?.on]);
  if (!round || !pick) return null;
  const save = async (draft: RoomFindingDraft, then: () => void) => {
    if (saving.current) return;
    saving.current = true; setBusy(true); setError('');
    try { await onKeep(draft); then(); } catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : 'That could not be saved. Try again.'); } finally { saving.current = false; setBusy(false); }
  };
  const close = onClose && <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={onClose}>Close</Button>;
  const again = <Button type="button" variant="outline" size="sm" className="min-h-11 w-fit" onClick={() => { const now = weighAgain(kept, findings); if (now) onAgain(now); }}>{looking || back ? 'Weigh it again' : 'That happened. Weigh it again'}</Button>;
  const dayLater = <Later id={id} value={later} busy={busy} onChange={setLater} onSave={() => void save(laterDraft(kept, later), () => { setTold(`You’ll look back on ${dayWords(later)}.`); setLooking(false); setLater(''); })} onAside={() => void save(asideDraft(kept), () => undefined)} />;
  const it = wasOf(kept, findings)!;
  const frame = (title: string, body: ReactNode) => <section className="noesis-forge__earlier noesis-balance__choice" aria-labelledby={`${id}-head`}><h3 id={`${id}-head`} ref={head} tabIndex={-1} className="noesis-forge__ask">{title}</h3>{told && <p role="status">{told}</p>}{body}{error && <p role="alert">{error}</p>}</section>;
  if (aside) return frame('Set aside. It won’t wait any more.', <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={() => { const next = day > dayFrom(0) ? day : dayFrom(30); void save(laterDraft(kept, next), () => { setTold(`It’s back. You’ll look on ${dayWords(next)}.`); setLooking(false); }); }}>Put it back</Button>{close}</div>);
  const facts = <><p className="text-sm">{longDate(kept.dateCreated)}. {round.one ? 'You could only pick one.' : `You had ${amountWords(have(round), round)}.`}{round.must.trim() && !round.noMust ? ` The limit: ${round.must.trim().replace(/[.\s]+$/, '')}.` : ''}</p><blockquote>You chose: {it.chose}</blockquote></>;
  if (back && !looking) return frame(back.match === 'same' ? 'What you protected was what mattered' : back.match === 'other' ? 'Something else mattered more' : 'You couldn’t tell yet', <>{facts}
    <div className="noesis-balance__beside"><div><b>What you were protecting</b><p>{round.protects}</p></div><div><b>What mattered most, looking back</b><p>{back.mattered}</p></div></div>
    <Row name="You gave up:" words={it.gives || 'nothing you’d miss'} />
    <div className="flex flex-wrap gap-2">{again}<Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => { setLooking(true); setShown(false); setMatch(null); setMattered(back.mattered); }}>{back.match === 'unclear' ? 'I can tell now' : 'I need to correct this'}</Button>{close}</div>
    {!clear && <><p>{day ? `You’ll look again on ${dayWords(day)}.` : 'No day is set. It’ll stay with the choices you’ve made.'}</p>{dayLater}</>}</>);
  if (looking) return frame('How does it look now?', <>{facts}
    {!shown ? <><label className="grid gap-1.5 font-medium">What turned out to matter most?<Textarea rows={2} maxLength={400} value={mattered} placeholder="Say it before you see what you wrote then" onChange={(event) => setMattered(event.target.value)} /></label>
      <Button type="button" className="noesis-balance__open min-h-11 w-fit" disabled={!mattered.trim()} onClick={() => setShown(true)}>Show what I was protecting</Button></>
      : <><div className="noesis-balance__beside"><div><b>What you were protecting</b><p>{round.protects}</p></div><div><b>What mattered most, looking back</b><p>{mattered}</p></div></div>
        <div className="noesis-balance__keeps" role="group" aria-label="Is that the same thing?"><p>Is that the same thing?</p><div>{(Object.keys(MATCH) as Match[]).map((one) => <button key={one} type="button" aria-pressed={match === one} onClick={() => setMatch(one)}>{MATCH[one]}</button>)}</div></div>
        {match === 'unclear' && <DayPicker id={`${id}-next`} label="When will you look again? You can leave it blank." value={whenNext} onChange={setWhenNext} />}
        <p className="text-sm">How it turned out isn’t a mark on the choice. You chose with what you knew that day.</p>
        <Button type="button" className="noesis-balance__open min-h-11 w-fit" disabled={!match || busy || (match === 'unclear' && isDay(whenNext) && whenNext <= dayFrom(0))} onClick={() => match && void save(lookDraft(kept, mattered, match, whenNext), () => { setMattered(''); setWhenNext(''); setLooking(false); setShown(false); })}>{busy ? 'Saving…' : 'Keep this'}</Button></>}
    <div className="flex flex-wrap gap-2">{!due || back ? <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => { setLooking(false); setShown(false); }}>Not now</Button> : null}{!back && again}{close}</div>
    {!clear && dayLater}</>);
  return frame('You’ve already weighed this', <>{facts}<Row name="Protecting:" words={round.protects} /><Row name="Giving up:" words={it.gives || 'nothing you’d miss'} /><Row name="Someone else who pays:" words={it.pays} /><Row name="You’d reopen it if:" words={whenWords(round.reopen)} />
    <div className="flex flex-wrap gap-2">{again}<Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setLooking(true)}>Look back on it now</Button>{close}</div>
    {dayLater}</>);
}
const Later = ({ id, value, busy, onChange, onSave, onAside }: { id: string; value: string; busy: boolean; onChange: (day: string) => void; onSave: () => void; onAside: () => void }) => <details><summary>Change the day, or set it aside</summary><div className="grid gap-3 pt-2"><DayPicker id={`${id}-later`} label="Look back on" value={value} onChange={onChange} />
  <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy || !isDay(value) || value <= dayFrom(0)} onClick={onSave}>Change the day</Button><Button type="button" variant="outline" size="sm" className="min-h-11" disabled={busy} onClick={onAside}>Set it aside</Button></div></div></details>;

function Till({ round, findings, also, onChange, onKeep, onSaved, onWrote, more }: { round: ScaleRound; findings: readonly RoomFinding[]; also: ReturnType<AlsoSaveChoice>; onChange: (round: ScaleRound) => void; onKeep: Keep; onSaved: () => void; onWrote: () => void; more: ReactNode }) {
  const drafted = scaleLine(round), { edit } = round, line = edit ? edit.text : drafted, outdated = edit && edit.from !== drafted;
  // The credit stays with the words, even when the line is rewritten.
  const credit = edit && usesNoesis(round) && !/Noesis/.test(line) ? 'With an idea from Noesis.' : '';
  const text = line.trim() && [line.trim(), credit].filter(Boolean).join(' '), packed = packScale(round);
  const [ticked, setTicked] = useState(false);
  // Fresh on the page, the new buttons sit still for a moment, so a double press can't land on one.
  const [fresh, setFresh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [error, setError] = useState('');
  const slip = useRef<HTMLTextAreaElement>(null), done = useRef<HTMLParagraphElement>(null);
  // What is on the shelf decides this, not a memory of having pressed the button.
  const copy = findings.find((finding) => finding.game === SCALE_GAME && finding.round === packed);
  const shut = !round.after || findings.some((finding) => finding.answers === round.after && finding.text.startsWith('Kept again'));
  const saved = !busy && Boolean(copy) && shut;
  // A Work shows the kept choice itself, so asking for that travels with the choice.
  const shows = Boolean(also && !also.save), both = shows ? Boolean(round.show) : ticked, wrote = shows ? Boolean(copy) && shownOnWork(findings, copy!) : Boolean(round.wrote);
  const late = !saved && isDay(round.by) && round.by <= dayFrom(0);
  useEffect(() => { if (saved && !round.saved) onSaved(); }, [saved, round.saved, onSaved]);
  useEffect(() => { const box = slip.current; if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; } }, [line]);
  useEffect(() => { if (saved && pressed) { done.current?.focus(); setFresh(true); } }, [saved, pressed]);
  useEffect(() => { if (!fresh) return; const timer = window.setTimeout(() => setFresh(false), 700); return () => window.clearTimeout(timer); }, [fresh]);
  // Held in a ref as well, because two quick presses can both land before the button is disabled.
  const running = useRef(false);
  const run = async (work: () => Promise<void>, words: string) => { if (running.current) return; running.current = true; setBusy(true); setError(''); setPressed(true); try { await work(); } catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : words); } finally { running.current = false; setBusy(false); } };
  const give = async () => { if (!also) return; if (!also.save) { if (copy) await onKeep(showDraft(copy, true)); return; } await also.save(copy?.text ?? text, `scale-${round.started}`); onWrote(); };
  const save = () => run(async () => {
    // Each part is skipped when it is already there, so a second press only finishes what failed.
    if (!copy) await onKeep({ kind: 'answer', text, prompt: scaleContext(round), game: SCALE_GAME, source: scaleSource(round), round: packed });
    if (!shut) await onKeep(againDraft({ id: round.after!, source: scaleSource(round) }));
    if (!shows && both && !wrote) await give();
  }, 'This could not be saved. Your round is still here.');
  return <section aria-label="What you’ll keep" data-spot="keep" tabIndex={-1} className="noesis-forge__settle">
    {saved ? <>
      <blockquote className="noesis-balance__receipt">{copy!.text}</blockquote>
      <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">Kept on your shelf.{isDay(round.by) ? ` The scale will ask about it on ${dayWords(round.by)}.` : round.use === 'own' ? ' It’ll be on the scale if you want to reopen it.' : ''}{wrote && also ? ` Also ${also.done}.` : round.source?.type === 'commitment' ? ' It’s beside this Commitment too.' : ''}</p>
      {also && !wrote && <div className="noesis-forge__recheck"><p>{also.label}?</p><Button type="button" size="sm" className="min-h-11" disabled={busy} onClick={() => void run(give, 'That could not be saved. Your round is still kept.')}>Add it</Button></div>}
      <fieldset disabled={fresh} className="contents">{more}</fieldset>
    </> : <>
      <label className="noesis-balance__receipt" data-keep><b>What you’ll keep</b><Textarea ref={slip} rows={2} maxLength={SCALE_LINE_LIMIT} value={line} onChange={(event) => onChange({ ...round, edit: { from: drafted, text: event.target.value } })} />{credit && <small>{credit}</small>}</label>
      {(outdated || (edit && !line.trim())) && <div className="noesis-forge__recheck"><p>{line.trim() ? 'The round changed after you edited this.' : 'There’s nothing here to keep.'}</p><Button type="button" size="sm" className="min-h-11" onClick={() => onChange({ ...round, edit: undefined })}>Write a fresh one</Button></div>}
      {late && <div className="noesis-forge__recheck"><p>The day you picked has come. Change the bill to pick a later one.</p></div>}
      {also && <label className="noesis-forge__choice"><input type="checkbox" checked={both} onChange={(event) => shows ? onChange({ ...round, show: event.target.checked || undefined }) : setTicked(event.target.checked)} /><span>{also.label}</span></label>}
      <Button type="button" className="min-h-11 w-fit" disabled={!text || busy || late} onClick={() => void save()}>{busy ? 'Saving…' : 'Keep it on my shelf'}</Button>
      {round.use === 'shelf' && more}
    </>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
