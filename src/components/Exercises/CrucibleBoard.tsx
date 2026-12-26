'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, GripVertical, Loader2, Pencil, X } from 'lucide-react';
import { NoesisAiMark } from '@/components/ai/NoesisAiMark';
import { ReportAiResponse } from '@/components/ai/ReportAiResponse';
import { Button, IconButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { CrucibleFire, CruciblePour } from '@/components/Exercises/CrucibleFire';
import { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { aiDepthFor } from '@/lib/ai-depth';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import { AI_USER_PROMPT_LIMIT, boundedAiContext } from '@/lib/contextual-ai';
import { requestContextualAi } from '@/lib/contextual-ai-client';
import {
  CRUCIBLE_ASKS, CRUCIBLE_CHALLENGE_GAME, CRUCIBLE_GAME, REPLY_LABELS, ROUND_CLUE_LIMIT, ROUND_GROUND_LIMIT, ROUND_TEXT_LIMIT, TEST_RESULTS,
  answerPrompt, answersTo, askWaitsFor, blankQuestion, canSettle, crucibleEnvelope, earlierTests, emptyRound, exampleRound, fromRecord, joinedCriterion, lookByDay, lookByLine, placeClue, pullGround, pulledGround,
  readCrucibleReplies, readRound, recheckClues, rewordClue, roundFromRecord, roundRecords, roundStep, settlingContext, settlingLine, staleClues, testClaim, waitingTests,
  type BlankQuestion, type ClueSide, type CrucibleAsk, type CrucibleReply, type CrucibleRound, type PieceOrigin, type RoundPiece,
} from '@/lib/crucible-round';
import type { PositionBlank } from '@/lib/field-games';
import { motionResponds } from '@/lib/motion';
import { viewToPath } from '@/lib/noesis-routes';
import { PIECE_RECORD_LABELS, PIECE_ROLE_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import { ROOM_FINDING_TEXT_LIMIT, type RoomFinding } from '@/lib/room-findings';
import type { RoomFindingDraft } from '@/lib/use-room-findings';
import type { AiSettings } from '@/lib/types';

const SIDES: { id: ClueSide; label: string; short: string; empty: string }[] = [
  { id: 'mine', label: 'Only if my claim is right', short: 'My claim', empty: 'You’d see this if you’re right' },
  { id: 'both', label: 'Either way', short: 'Either way', empty: 'The ash bucket. These can’t settle it.' },
  { id: 'rival', label: 'Only if the rival is right', short: 'The rival', empty: 'You’d see this if the rival is right' },
];
type Note = CrucibleReply & { id: string; ask: CrucibleAsk; about?: string };
const selectClass = 'min-h-11 w-full min-w-0 rounded-[var(--button-radius)] border border-border bg-background px-3 text-sm text-foreground';

const recordPath = (reviewMode: boolean) => ({ type, id }: PieceRecord) =>
  type === 'position' ? viewToPath('vault', { reviewMode, positionId: id })
    : type === 'inquiry' ? viewToPath('questions', { reviewMode, questionId: id })
    : type === 'concept' ? viewToPath('concepts', { reviewMode, conceptId: id })
    : type === 'practice' ? viewToPath('labs', { reviewMode, practiceId: id })
    : type === 'work' ? viewToPath('writing', { reviewMode, workId: id })
    : viewToPath('library', { reviewMode, sourceId: id });

const ORIGIN: Record<PieceOrigin, string> = { you: '', record: 'Your saved words', example: 'Example', noesis: 'From Noesis' };
const pieceTag = (piece: RoundPiece) => piece.role ? PIECE_ROLE_LABELS[piece.role] : ORIGIN[piece.from];
const longDate = (value?: string) => {
  const date = new Date(value || '');
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : 'an earlier day';
};

function AddLine({ label, placeholder, button, spot, onAdd }: { label: string; placeholder: string; button: string; spot: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState('');
  const field = useRef<HTMLInputElement>(null);
  return <form className="noesis-forge__add" onSubmit={(event) => { event.preventDefault(); if (text.trim()) { onAdd(text.trim()); setText(''); field.current?.focus(); } }}>
    <Input ref={field} data-spot={spot} value={text} maxLength={ROUND_TEXT_LIMIT} aria-label={label} placeholder={placeholder} onChange={(event) => setText(event.target.value)} />
    <Button type="submit" variant="outline" className="min-h-11" disabled={!text.trim()}>{button}</Button>
  </form>;
}

/**
 * The Crucible, played with your own words. The claim rests on the reasons
 * given for it; pull one out and the claim leans. What you write becomes
 * pieces you move, and so does what you already wrote on your saved items.
 */
export function CrucibleBoard({ records, findings, findingsLoading, onKeep, onSavePosition, criterionFor, aiSettings, reviewMode, startWith, storageKey, onRewrite }: {
  records: PieceRecord[];
  findings: RoomFinding[];
  findingsLoading?: boolean;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  /** Saves "What would change your mind?" on a Position. */
  onSavePosition: (positionId: string, text: string, blank?: PositionBlank) => Promise<void>;
  criterionFor: (positionId: string) => string | undefined;
  aiSettings?: AiSettings;
  reviewMode: boolean;
  /** Opens on this saved item, on its own page, with no choosing first. */
  startWith?: string;
  storageKey: string | null;
  /** Opens the place where this claim is rewritten, when the page has one. */
  onRewrite?: () => void;
}) {
  const id = useId();
  const home = startWith ? records.find((record) => record.key === startWith) : undefined;
  const [last] = useState(() => storageKey ? readRound(readBrowserPreference(storageKey, 'sessionStorage')) : null);
  // A finished round is not laid out again: its test is what should be waiting.
  const [round, setRound] = useState<CrucibleRound | null>(() => last && !last.saved ? last : home ? roundFromRecord(home) : null);
  const [trayKey, setTrayKey] = useState('');
  const [notes, setNotes] = useState<Note[]>([]);
  const [said, setSaid] = useState('');
  // Sparks answer a move; the count is only there to replay them.
  const [burst, setBurst] = useState(0);
  const strike = () => setBurst((count) => count + 1);
  // Where the next move is. Focus and the page both go there.
  const root = useRef<HTMLDivElement>(null);
  const [next, setNext] = useState<{ spot: string; near?: boolean } | null>(null);
  const go = (spot: string, near = false) => setNext({ spot, near });
  useEffect(() => {
    const target = next && root.current?.querySelector<HTMLElement>(`[data-spot="${CSS.escape(next.spot)}"]`);
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: next.near ? 'nearest' : 'center', behavior: motionResponds() ? 'smooth' : 'auto' });
  }, [next]);
  const [left, setLeft] = useState<{ round: CrucibleRound; notes: Note[] } | null>(last?.saved ? { round: last, notes: [] } : null);
  const [rewording, setRewording] = useState<string | null>(null);
  const [stones, setStones] = useState(false);
  const [filled, setFilled] = useState(false);
  const [skipped, setSkipped] = useState<PositionBlank[]>([]);
  useEffect(() => {
    if (storageKey) writeBrowserPreference(storageKey, round ? JSON.stringify(round) : '', 'sessionStorage');
  }, [round, storageKey]);

  const itemKey = round?.source ? `${round.source.type}:${round.source.id}` : '';
  const item = records.find((record) => record.key === itemKey);
  const tray = records.find((record) => record.key === trayKey) ?? item;
  const change = (next: CrucibleRound) => setRound({ ...next, saved: undefined });
  const worked = (one: CrucibleRound) => Boolean(one.pulled || one.rival || one.clues.length || one.grounds.some((entry) => entry.from === 'you'));
  const begin = (next: CrucibleRound | null) => { if (round && worked(round)) setLeft({ round, notes }); setRound(next); setFilled(false); if (next) go(next.grounds.length ? 'claim' : 'reason', true); setNotes([]); setSaid(''); setTrayKey(''); setSkipped([]); };

  const undo = () => { if (!left) return; setRound(left.round); setNotes(left.notes); setLeft(round && worked(round) ? { round, notes } : null); setSaid('Your round is back.'); go('claim', true); };

  const add = (piece: RoundPiece, to: 'grounds' | 'rival' | 'clues', side: ClueSide | null = null) => {
    if (!round) return;
    if (to === 'rival') { change({ ...round, rival: piece.text, rivalFrom: piece.from }); strike(); }
    else if (to === 'grounds') {
      if (round.grounds.length >= ROUND_GROUND_LIMIT) return setSaid(`A claim can rest on ${ROUND_GROUND_LIMIT} reasons here. Take one away first.`);
      if (round.grounds.some((ground) => ground.text === piece.text)) return setSaid('That reason is already under the claim.');
      change({ ...round, grounds: [...round.grounds, piece] });
    } else {
      if (round.clues.length >= ROUND_CLUE_LIMIT) return setSaid(`Keep it to ${ROUND_CLUE_LIMIT} clues. Take one away first.`);
      if (round.clues.some((clue) => clue.text === piece.text)) return setSaid('That clue is already on the board.');
      change({ ...round, clues: [...round.clues, { ...piece, side, ...(side && { against: round.rival }) }] });
    }
    setSaid('');
  };
  const place = (clueId: string, side: ClueSide) => {
    if (!round) return;
    change(placeClue(round, clueId, side));
    if (side !== 'both') strike();
    setSaid(side === 'both' ? 'You would see this either way, so it can’t settle anything. Can you make it sharper?' : 'Then this could tell them apart. Would you really not see it otherwise?');
    go(`clue:${clueId}:${side}`, true);
  };
  const pull = (groundId: string) => {
    if (!round) return;
    change(pullGround(round, groundId));
    strike();
    setSaid('');
    go('rival');
  };
  const ground = round ? pulledGround(round) : null;
  const { piece, zone, dragging } = usePieceDrag((dragged, target) => {
    const [kind, key] = [dragged.slice(0, dragged.indexOf(':')), dragged.slice(dragged.indexOf(':') + 1)];
    if (kind === 'ground' && target === 'fire') pull(key);
    if (kind === 'clue' && SIDES.some((side) => side.id === target)) place(key, target as ClueSide);
    if (kind === 'tray') {
      const found = tray?.pieces.find((entry) => entry.id === key);
      if (found && target === 'grounds') add(fromRecord(found, crypto.randomUUID()), 'grounds');
      if (found && target === 'beside' && ground) add(fromRecord(found, crypto.randomUUID()), 'rival');
      if (found && SIDES.some((side) => side.id === target)) add(fromRecord(found, crypto.randomUUID()), 'clues', target as ClueSide);
    }
  }, (dragged, target) => dragged.startsWith('ground:') ? target === 'fire'
    : dragged.startsWith('clue:') ? SIDES.some((side) => side.id === target)
    : target === 'grounds' || (target === 'beside' && Boolean(ground)) || SIDES.some((side) => side.id === target));

  if (!round) return <Bring id={id} records={records} onBegin={begin} asked={left !== null && !left.round.saved} onUndo={left ? undo : undefined} findings={findingsLoading ? [] : findings} onKeep={onKeep} />;

  const step = roundStep(round);
  const heat = ['claim', 'pull', 'rival', 'clues', 'settle'].indexOf(step) + 1;
  const asked = blankQuestion(item, round);
  const blank = asked && !skipped.includes(asked.blank) ? asked : null;
  const noteList = (ask: CrucibleAsk) => notes.filter((note) => note.ask === ask && (ask !== 'challenge' || note.about === round.pulled)).map((note) => (
    <BoardNote key={note.id} note={note} onDismiss={() => setNotes((list) => list.filter((entry) => entry.id !== note.id))}
      onUse={ask === 'rival' ? () => { change({ ...round, rival: note.text.slice(0, ROUND_TEXT_LIMIT), rivalFrom: 'noesis' }); setNotes((list) => list.filter((entry) => entry.id !== note.id)); }
        : ask === 'settle' ? () => { add({ id: crypto.randomUUID(), text: note.text.slice(0, ROUND_TEXT_LIMIT), from: 'noesis' }, 'clues'); setNotes((list) => list.filter((entry) => entry.id !== note.id)); } : undefined}
      useLabel={ask === 'rival' ? 'Use as the rival' : 'Add as a clue'}
      onKeep={ask === 'challenge' ? () => onKeep({ kind: 'challenge', text: note.text, prompt: `${REPLY_LABELS[note.kind]}. The reason it challenges: ${ground?.text || ''}`.slice(0, 500), game: CRUCIBLE_CHALLENGE_GAME, source: round.source && { type: round.source.type, id: round.source.id } }) : undefined} />
  ));
  const placed = (side: ClueSide) => round.clues.filter((clue) => clue.side === side);
  const loose = round.clues.filter((clue) => !clue.side);
  const removeClue = (clueId: string) => change({ ...round, clues: round.clues.filter((clue) => clue.id !== clueId), test: round.test === clueId ? null : round.test });
  const drop = (clueId: string) => { removeClue(clueId); go('clue', true); };
  const stale = staleClues(round).length > 0;
  const saidLine = said && <p className="noesis-forge__said" aria-hidden="true">{said}</p>;
  const clueCard = (clue: CrucibleRound['clues'][number]) => (
    <li key={clue.id} className="noesis-forge__piece" data-from={clue.from} {...piece(`clue:${clue.id}`)}>
      {rewording === clue.id ? <Reword text={clue.text} onDone={(text) => {
        setRewording(null);
        const next = text === null ? round : rewordClue(round, clue.id, text);
        if (next !== round) { change(next); setSaid(''); }
        go(next !== round ? `clue:${clue.id}:mine` : `reword:${clue.id}`, true);
      }} /> : <PieceText piece={clue} />}
      {rewording !== clue.id && <div className="noesis-forge__moves" role="group" aria-label={`Where “${clue.text}” fits`}>
        {SIDES.map((side) => <button key={side.id} type="button" aria-pressed={clue.side === side.id} data-spot={`clue:${clue.id}:${side.id}`} title={side.label} onClick={() => place(clue.id, side.id)}>{side.short}</button>)}
        <IconButton type="button" size="sm" data-tool="reword" data-spot={`reword:${clue.id}`} label={`Reword: ${clue.text}`} onClick={() => setRewording(clue.id)}><Pencil className="size-3.5" aria-hidden="true" /></IconButton>
        <IconButton type="button" size="sm" label={`Take away: ${clue.text}`} onClick={() => drop(clue.id)}><X className="size-3.5" aria-hidden="true" /></IconButton>
      </div>}
    </li>
  );

  return (
    <div ref={root} className="noesis-forge" data-dragging={dragging || undefined}>
      <div className="noesis-forge__bar">
        <p className="noesis-eyebrow text-muted-foreground">{round.source ? `${PIECE_RECORD_LABELS[round.source.type]}: ${round.source.title}` : round.grounds.some((entry) => entry.from === 'example') ? 'An example round' : 'A claim you brought'}</p>
        <div className="flex flex-wrap gap-2">{left && <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={undo}>Bring back the last round</Button>}<Button type="button" variant="ghost" size="sm" className="min-h-11" onClick={() => begin(home ? roundFromRecord(home) : null)}>{home ? 'Start again' : 'Bring another claim'}</Button></div>
      </div>

      {round.source && !findingsLoading && earlierTests(findings, round.source).slice(0, 1).map((test) => <Earlier key={test.id} test={test} findings={findings} onKeep={onKeep}
        change={onRewrite && <Button type="button" className="min-h-11" onClick={onRewrite}>Rewrite the claim</Button>
          || item && <Button asChild className="min-h-11"><a href={recordPath(reviewMode)(item)}>Open this {PIECE_RECORD_LABELS[item.type]}</a></Button>} />)}
      <p className="sr-only" role="status">{said}</p>

      <div className="noesis-forge__cols"><div className="noesis-forge__main">
      <div className="noesis-forge__scene" data-heat={heat}>
      <section aria-labelledby={`${id}-claim`} className="noesis-forge__claimside" data-folded={ground && !stones ? true : undefined}>
        <h3 id={`${id}-claim`} data-spot="claim" tabIndex={-1} className="noesis-forge__ask">{step === 'claim' ? 'Why do you think so?' : ground ? 'What’s left holding it up' : 'Which reason are you leaning on most?'}</h3>
        <p className="noesis-forge__hint">{step === 'claim' ? 'Give at least one reason. Each one becomes a stone holding the claim up.' : ground ? 'You can still pull out a different one.' : 'Pull that stone out and drop it by the fire.'}</p>
        <div className="noesis-forge__beam" data-leaning={ground ? (round.grounds.findIndex((entry) => entry.id === ground.id) < round.grounds.length / 2 ? 'left' : 'right') : undefined}><p>{round.claim}</p></div>
        {ground && <button type="button" className="noesis-forge__fold" aria-expanded={stones} onClick={() => setStones(!stones)}>{stones ? 'Hide the stones' : 'Show the other stones'}</button>}
        <ul className="noesis-forge__blocks" aria-label="Reasons under the claim" {...zone('grounds')}>
          {round.grounds.map((entry) => entry.id === round.pulled
            ? <li key={entry.id} className="noesis-forge__gap"><span>Pulled out</span></li>
            : <li key={entry.id} className="noesis-forge__piece noesis-forge__block" data-from={entry.from} {...piece(`ground:${entry.id}`)}>
                <PieceText piece={entry} />
                <div className="noesis-forge__moves">
                  <button type="button" onClick={() => pull(entry.id)}>Pull this out</button>
                  <IconButton type="button" size="sm" label={`Take away: ${entry.text}`} onClick={() => { change({ ...round, grounds: round.grounds.filter((other) => other.id !== entry.id) }); go('reason', true); }}><X className="size-3.5" aria-hidden="true" /></IconButton>
                </div>
              </li>)}
          {round.grounds.length < ROUND_GROUND_LIMIT && <li className="noesis-forge__newstone"><AddLine label="A reason for the claim" placeholder="Because…" button="Add reason" spot="reason" onAdd={(text) => add({ id: crypto.randomUUID(), text, from: 'you' }, 'grounds')} /></li>}
        </ul>
      </section>

      <section className="noesis-forge__hearth" aria-labelledby={`${id}-coals`}>
        <h3 id={`${id}-coals`} className="noesis-forge__ask">{ground ? 'If your claim were wrong, what else could explain this?' : 'The fire is waiting'}</h3>
        <div className="noesis-forge__pair">
          <div className="noesis-forge__bar-slot" {...zone('fire')}>
            <p className="noesis-forge__slotname">The reason you lean on</p>
            <div className="noesis-forge__metal" data-metal={ground ? 'hot' : 'empty'}>{ground ? <p key={ground.id}>{ground.text}</p> : <p>Drop the stone you lean on most here</p>}</div>
            {noteList('challenge')}
          </div>
          <div className="noesis-forge__hot" {...zone('fire')}><CrucibleFire heat={heat} burst={burst} /></div>
          <div className="noesis-forge__bar-slot" {...zone('beside')}>
            <p className="noesis-forge__slotname">A rival{round.rival && round.rivalFrom !== 'you' ? ` · ${ORIGIN[round.rivalFrom]}` : ''}</p>
            <div className="noesis-forge__metal" data-metal={ground ? 'steel' : 'empty'}>{ground ? <Textarea rows={3} maxLength={ROUND_TEXT_LIMIT} value={round.rival} aria-label="A rival explanation"
              placeholder="Maybe it’s really because…" data-spot="rival"
              onChange={(event) => change({ ...round, rival: event.target.value, rivalFrom: 'you' })} onBlur={(event) => { if (event.target.value.trim()) strike(); }} /> : <p>Then lay another explanation across from it</p>}</div>
            {ground && round.rival.trim() && !round.clues.length && <button type="button" className="noesis-forge__next" onClick={() => go('clue')}>Next: how would you tell?</button>}
            {noteList('rival')}
          </div>
        </div>
      </section>
      {aiSettings?.aiAssistanceEnabled && <AskNoesis key={`ask:${itemKey}`} round={round} records={itemKey ? roundRecords(itemKey, records, recordPath(reviewMode)) : []} aiSettings={aiSettings}
        onReplies={(ask, replies) => {
          setNotes((list) => [...list.filter((note) => note.ask !== ask), ...replies.map((reply) => ({ ...reply, ask, id: crypto.randomUUID(), about: round.pulled ?? undefined }))]);
          setSaid({ challenge: 'Noesis left a challenge beside your reason.', rival: 'Noesis left a rival to consider.', settle: 'Noesis left clues for you to place.', ask: 'Noesis answered.' }[ask]);
        }} />}
      {noteList('ask')}
      {!(ground && round.rival.trim()) && saidLine}
      </div>


      {ground && round.rival.trim() && <section aria-labelledby={`${id}-clues`} className="noesis-forge__clues">
        <h3 id={`${id}-clues`} className="noesis-forge__ask">What would you see if each were true?</h3>
        <p className="noesis-forge__hint">Write something you could go and look for, then drop it where it fits.</p>
        {stale && <div className="noesis-forge__recheck"><p>Your rival changed. Do these still sort the same way?</p><Button type="button" size="sm" className="min-h-11" onClick={() => { change(recheckClues(round)); go('settle'); }}>They still fit</Button></div>}
        {round.clues.length < ROUND_CLUE_LIMIT && <AddLine label="Something you could look for" placeholder="If this were true, I’d expect to see…" button="Add clue" spot="clue" onAdd={(text) => add({ id: crypto.randomUUID(), text, from: 'you' }, 'clues')} />}
        {noteList('settle')}
        {loose.length > 0 && <ul className="noesis-forge__loose" aria-label="Clues to place">{loose.map(clueCard)}</ul>}
        <div className="noesis-forge__sides">
          {SIDES.map((side) => <div key={side.id} className="noesis-forge__side" data-side={side.id} {...zone(side.id)}>
            <h4>{side.label}</h4>
            {placed(side.id).length ? <ul>{placed(side.id).map(clueCard)}</ul> : <p className="noesis-forge__empty">{side.empty}</p>}
          </div>)}
        </div>
        {saidLine}
        {step === 'settle' && !round.test && <button type="button" className="noesis-forge__next" onClick={() => go('settle')}>Next: pick the one that settles it</button>}
      </section>}

      {step === 'settle' && <Settle key={`settle:${itemKey}`} round={round} onChoose={(test) => { change({ ...round, test }); strike(); }} onEdit={(patch) => change({ ...round, ...patch })} onSaved={() => setRound((now) => now && { ...now, saved: true })} kept={findings.filter((finding) => finding.game === CRUCIBLE_GAME && finding.kind === 'challenge' && finding.source?.id === round.source?.id).map((finding) => finding.text)} onKeep={onKeep} onSavePosition={onSavePosition}
        held={round.source?.type === 'position' ? criterionFor(round.source.id) : undefined} />}

      {blank && round.source && <BlankCard key={blank.blank} question={blank} onSkip={() => setSkipped((list) => [...list, blank.blank])}
        onSave={async (text) => { await onSavePosition(round.source!.id, text, blank.blank); setFilled(true); setSaid('Saved on your Position.'); go('filled', true); }} />}
      {filled && !blank && <p className="noesis-forge__filled" data-spot="filled" tabIndex={-1}>Saved on your Position. It’s in your saved words now.</p>}
      </div>
      {tray && <Tray record={tray} records={records} itemKey={itemKey} item={item} onPick={setTrayKey} piece={piece} used={[round.claim, round.rival, ...round.grounds.map((entry) => entry.text), ...round.clues.map((entry) => entry.text)]}
        canRival={Boolean(ground)} canClue={Boolean(ground && round.rival.trim())} onAdd={(entry, to) => add(fromRecord(entry, crypto.randomUUID()), to)} />}
      {!tray && records.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-tray`} label="Use something you saved" records={records} value="" onPick={setTrayKey} /></div>}
      </div>
    </div>
  );
}

/** New words for a clue. Enter is done, Escape leaves it as it was. */
function Reword({ text, onDone }: { text: string; onDone: (text: string | null) => void }) {
  const field = useRef<HTMLTextAreaElement>(null);
  const leave = useRef(onDone);
  leave.current = onDone;
  useEffect(() => {
    field.current?.focus();
    // Caught before the sheet around the board hears it and closes.
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation(); leave.current(null);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const done = () => { if (field.current?.value.trim()) onDone(field.current.value); };
  return <form className="noesis-forge__reword" onSubmit={(event) => { event.preventDefault(); done(); }}>
    <Textarea ref={field} rows={2} maxLength={ROUND_TEXT_LIMIT} defaultValue={text} aria-label="Reword this clue"
      onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); done(); } }} />
    <div className="flex gap-2"><button type="submit">Done</button><button type="button" onClick={() => onDone(null)}>Keep the old words</button></div>
  </form>;
}

function PieceText({ piece }: { piece: RoundPiece }) {
  const tag = pieceTag(piece);
  return <div className="noesis-forge__text">
    <span data-grip className="noesis-forge__grip" aria-hidden="true"><GripVertical className="size-4" /></span>
    <p>{tag && <span className="noesis-forge__tag" data-role={piece.role}>{tag}</span>}{piece.text}</p>
  </div>;
}

function RecordPicker({ id, label, records, value, onPick }: { id: string; label: string; records: PieceRecord[]; value: string; onPick: (key: string) => void }) {
  const types = [...new Set(records.map((record) => record.type))];
  return <label className="grid gap-1.5 text-sm font-medium" htmlFor={id}>{label}
    <select id={id} className={selectClass} value={value} onChange={(event) => onPick(event.target.value)}>
      {!value && <option value="">Choose a saved item</option>}
      {types.map((type) => <optgroup key={type} label={PIECE_RECORD_LABELS[type]}>
        {records.filter((record) => record.type === type).map((record) => <option key={record.key} value={record.key}>{record.title}</option>)}
      </optgroup>)}
    </select>
  </label>;
}

function Bring({ id, records, onBegin, asked, onUndo, findings, onKeep }: { id: string; records: PieceRecord[]; onBegin: (round: CrucibleRound | null) => void; asked: boolean; onUndo?: () => void; findings: RoomFinding[]; onKeep: (draft: RoomFindingDraft) => Promise<void> }) {
  const [claim, setClaim] = useState('');
  const testable = records.filter((record) => (record.type === 'position' || record.type === 'inquiry') && record.pieces.some((entry) => entry.role === 'claim'));
  const [opened, setOpened] = useState<string | null>(null);
  // Coming back, the waiting test is first. Asking for another claim, the claim is.
  const door = useRef<HTMLDivElement>(null);
  const toClaim = useRef(asked);
  useEffect(() => { ((!toClaim.current && door.current?.querySelector<HTMLElement>('.noesis-forge__medal')) || door.current?.querySelector('textarea'))?.focus(); }, []);
  const waiting = waitingTests(findings).slice(0, 3);
  const test = findings.find((finding) => finding.id === opened);
  const changeIt = test && records.find((record) => test.source && record.key === `${test.source.type}:${test.source.id}`);
  return <div ref={door} className="noesis-forge noesis-forge__bring">
    {onUndo && <div className="noesis-forge__wide"><Button type="button" variant="outline" className="min-h-11" onClick={onUndo}>Bring back the last round</Button></div>}
    {(waiting.length > 0 || test) && <section className="noesis-forge__wide noesis-forge__waiting" aria-labelledby={`${id}-waiting`}>
      <h3 id={`${id}-waiting`} className="noesis-forge__ask">Tests waiting for you</h3>
      <ul>{waiting.map((entry) => <li key={entry.id}><button type="button" className="noesis-forge__medal" aria-expanded={opened === entry.id} onClick={() => setOpened(opened === entry.id ? null : entry.id)}><span>{lookByDay(entry) ? `You said you’d look by ${lookByDay(entry)}` : `Set ${longDate(entry.dateCreated)}`}</span>{testClaim(entry)}</button></li>)}</ul>
      {test && <Earlier key={test.id} test={test} findings={findings} onKeep={onKeep} change={<Button type="button" className="min-h-11" onClick={() => onBegin(changeIt ? roundFromRecord(changeIt) : emptyRound(testClaim(test)))}>Put it through again</Button>} />}
    </section>}
    <form className="noesis-forge__scene" data-heat="1" onSubmit={(event) => { event.preventDefault(); if (claim.trim()) onBegin(emptyRound(claim)); }}>
      <label htmlFor={`${id}-bring`} className="noesis-forge__ask">What do you believe?</label>
      <div className="noesis-forge__beam"><Textarea id={`${id}-bring`} rows={2} maxLength={ROUND_TEXT_LIMIT} value={claim} placeholder="Write one sentence you’d stand behind" onChange={(event) => setClaim(event.target.value)} /></div>
      <CrucibleFire heat={claim.trim() ? 2 : 0} burst={0} />
      <Button type="submit" className="noesis-forge__go min-h-11" disabled={!claim.trim()}>Put it to the test</Button>
    </form>
    <div className="noesis-forge__shelfside">
      {testable.length > 0 && <div className="noesis-forge__tray"><RecordPicker id={`${id}-saved`} label="Or bring something you saved" records={testable} value="" onPick={(key) => { const found = testable.find((record) => record.key === key); if (found) onBegin(roundFromRecord(found)); }} /></div>}
      <button type="button" className="noesis-forge__example" onClick={() => onBegin(exampleRound())}><span>Or try it on an example</span>Our meetings run long because people come unprepared.</button>
    </div>
  </div>;
}

function Tray({ record, records, itemKey, item, onPick, piece, used, canRival, canClue, onAdd }: {
  record: PieceRecord; records: PieceRecord[]; itemKey: string; item?: PieceRecord;
  onPick: (key: string) => void;
  piece: ReturnType<typeof usePieceDrag>['piece'];
  used: string[]; canRival: boolean; canClue: boolean;
  onAdd: (piece: RecordPiece, to: 'grounds' | 'rival' | 'clues') => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(true);
  // This item and its links come first, then everything else that was saved.
  const near = new Set(item ? [itemKey, ...item.linked] : []);
  const ordered = [...records.filter((entry) => near.has(entry.key)), ...records.filter((entry) => !near.has(entry.key))];
  const left = record.pieces.filter((entry) => !used.some((text) => text === entry.text || (text.endsWith('…') && entry.text.startsWith(text.slice(0, -1)))));
  return <section className="noesis-forge__tray" aria-label="Your saved words">
    <button type="button" className="noesis-forge__traytop" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen(!open)}>
      <span>Your saved words</span><ChevronDown className="size-4" aria-hidden="true" data-open={open || undefined} />
    </button>
    {open && <div id={`${id}-body`} className="grid gap-3">
      <RecordPicker id={`${id}-from`} label="Taken from" records={ordered} value={record.key} onPick={onPick} />
      {left.length ? <ul className="noesis-forge__loose">
        {left.map((entry) => <li key={entry.id} className="noesis-forge__piece" data-from="record" {...piece(`tray:${entry.id}`)}>
          <PieceText piece={{ id: entry.id, text: entry.text, from: 'record', role: entry.role }} />
          <div className="noesis-forge__moves" role="group" aria-label={`Use “${entry.text.slice(0, 80)}” as`}>
            <button type="button" onClick={() => onAdd(entry, 'grounds')}>Reason</button>
            {canRival && <button type="button" onClick={() => onAdd(entry, 'rival')}>Rival</button>}
            {canClue && <button type="button" onClick={() => onAdd(entry, 'clues')}>Clue</button>}
          </div>
        </li>)}
      </ul> : <p className="noesis-forge__empty">Everything written here is on the board.</p>}
    </div>}
  </section>;
}

/** A box still blank on the Position, asked while the thinking is fresh. */
function BlankCard({ question, onSave, onSkip }: { question: BlankQuestion; onSave: (text: string) => Promise<void>; onSkip: () => void }) {
  const [text, setText] = useState(question.draft);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const value = touched ? text : question.draft;
  return <form className="noesis-forge__blank" onSubmit={async (event) => {
    event.preventDefault();
    if (!value.trim() || busy) return;
    setBusy(true); setError('');
    try { await onSave(value.trim()); } catch (cause) { setError(cause instanceof Error ? cause.message : 'That could not be saved. Try again.'); setBusy(false); }
  }}>
    <label className="grid gap-2"><span className="noesis-forge__slotname">Still blank on this Position</span><span className="noesis-forge__ask">{question.ask}</span>
      <Textarea rows={2} maxLength={1000} value={value} onChange={(event) => { setTouched(true); setText(event.target.value); }} /></label>
    <div className="flex flex-wrap gap-2"><Button type="submit" size="sm" className="min-h-11" disabled={!value.trim() || busy}>{busy ? 'Saving…' : 'Save it there'}</Button>
      <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={onSkip}>Not now</Button></div>
    {error && <p role="alert" className="text-sm">{error}</p>}
  </form>;
}

function BoardNote({ note, onUse, useLabel, onDismiss, onKeep }: { note: Note; onUse?: () => void; useLabel: string; onDismiss: () => void; onKeep?: () => Promise<void> }) {
  const [kept, setKept] = useState<'no' | 'saving' | 'yes' | 'failed'>('no');
  const spot = useRef<HTMLElement>(null);
  // The reply lands where it belongs, which may be off the screen.
  useEffect(() => { spot.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return <aside ref={spot} className="noesis-forge__note" data-kind={note.kind} aria-label="From Noesis AI">
    <p className="noesis-forge__noteby"><NoesisAiMark className="size-4" /> {REPLY_LABELS[note.kind]}</p>
    <p>{note.text}</p>
    {note.quote && note.href && <blockquote>“{note.quote}” <a href={note.href} target="_blank" rel="noopener">Open {note.label}</a></blockquote>}
    <div className="flex flex-wrap items-center gap-2">
      {onUse && <Button type="button" size="sm" variant="outline" onClick={onUse}>{useLabel}</Button>}
      {onKeep && <Button type="button" size="sm" variant="outline" disabled={kept === 'saving' || kept === 'yes'} onClick={async () => {
        setKept('saving');
        try { await onKeep(); setKept('yes'); } catch { setKept('failed'); }
      }}>{kept === 'yes' ? 'Kept on your shelf' : kept === 'saving' ? 'Keeping…' : 'Keep this challenge'}</Button>}
      <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>Set aside</Button>
      <ReportAiResponse content={note.text} />
    </div>
    {kept === 'failed' && <p role="alert" className="text-sm text-destructive">That could not be kept. Try again.</p>}
  </aside>;
}

function AskNoesis({ round, records, aiSettings, onReplies }: {
  round: CrucibleRound; records: ReturnType<typeof roundRecords>; aiSettings: AiSettings;
  onReplies: (ask: CrucibleAsk, replies: CrucibleReply[]) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [question, setQuestion] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [checking, setChecking] = useState<CrucibleAsk | null>(null);
  const [busy, setBusy] = useState<CrucibleAsk | null>(null);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const reading = records.filter((record) => chosen.includes(record.key));
  const envelope = (ask: CrucibleAsk) => boundedAiContext(crucibleEnvelope(ask, round, reading, question, aiDepthFor(aiSettings, 'positions')));
  const preview = envelope(checking ?? 'challenge');

  const send = async (ask: CrucibleAsk) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(ask); setError(''); setChecking(null);
    try {
      const result = await requestContextualAi(envelope(ask), controller.signal);
      const replies = readCrucibleReplies(ask, result.content, reading);
      if (!replies.length) throw new Error('Noesis sent back something the board could not read. Try again.');
      onReplies(ask, replies);
      if (ask === 'ask') setQuestion('');
      setOpen(false);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Noesis could not respond. Your round is still here.');
    } finally {
      if (request.current === controller) { request.current = null; setBusy(null); }
    }
  };
  const press = (ask: CrucibleAsk) => aiSettings.showContextBeforeSending ? setChecking(ask) : void send(ask);
  const waits = (['challenge', 'rival', 'settle'] as const).map((ask) => ({ ask, why: askWaitsFor(ask, round, stuck) }));
  const stuckHelps = !stuck && waits.some(({ ask, why }) => why && !askWaitsFor(ask, round, true));

  return <div className="noesis-forge__noesis">
    <Button type="button" variant="outline" className="min-h-11" aria-expanded={open} aria-controls={`${id}-menu`} onClick={() => setOpen(!open)}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <NoesisAiMark className="size-5" />} {busy ? 'Noesis is thinking…' : 'Ask Noesis'} <ChevronDown className="size-4" aria-hidden="true" />
    </Button>
    {open && <div id={`${id}-menu`} className="noesis-forge__menu">
      <ul>{waits.map(({ ask, why }) => <li key={ask}>
        <button type="button" disabled={Boolean(why) || Boolean(busy)} aria-describedby={why ? `${id}-${ask}` : undefined} onClick={() => press(ask)}>
          {CRUCIBLE_ASKS[ask].label}{why && <small id={`${id}-${ask}`}>{why}</small>}
        </button></li>)}</ul>
      {stuckHelps && <Button type="button" size="sm" variant="ghost" className="w-fit" onClick={() => setStuck(true)}>I’m stuck, let Noesis go first</Button>}
      <form className="noesis-forge__add" onSubmit={(event) => { event.preventDefault(); if (question.trim().length > 1) press('ask'); }}>
        <Input value={question} maxLength={AI_USER_PROMPT_LIMIT} aria-label="Ask my own question" placeholder="Ask my own question" onChange={(event) => setQuestion(event.target.value)} />
        <Button type="submit" variant="outline" className="min-h-11" disabled={question.trim().length < 2 || Boolean(busy)}>Ask</Button>
      </form>
      {records.length > 0 && <fieldset className="noesis-forge__reads"><legend>Let Noesis also read</legend>
        {records.map((record) => <label key={record.key}><input type="checkbox" checked={chosen.includes(record.key)} onChange={(event) => setChosen(event.target.checked ? [...chosen, record.key] : chosen.filter((key) => key !== record.key))} />
          <span>{record.label} <small>{record.lines.length} {record.lines.length === 1 ? 'note' : 'notes'}</small></span></label>)}
      </fieldset>}
      <details open={checking ? true : undefined}><summary>What Noesis will read</summary>
        <ul className="noesis-forge__lines">{[...preview.itemMemory, ...preview.linkedMemory, ...(checking === 'ask' ? [`Your question: ${question.trim()}`] : [])].map((line, index) => <li key={index}>{line}</li>)}</ul>
      </details>
      {checking && <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={() => void send(checking)}>Send: {CRUCIBLE_ASKS[checking].label}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setChecking(null)}>Not yet</Button>
      </div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>}
  </div>;
}

function Settle({ round, held, kept, onChoose, onEdit, onSaved, onKeep, onSavePosition }: {
  round: CrucibleRound; held?: string; kept: string[]; onEdit: (patch: Pick<CrucibleRound, 'edit' | 'when'>) => void; onSaved: () => void; onChoose: (id: string) => void;
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
  onSavePosition: (positionId: string, text: string) => Promise<void>;
}) {
  const id = useId();
  const { edit, when = '' } = round;
  const drafted = settlingLine(round);
  const plaque = useRef<HTMLTextAreaElement>(null);
  const done = useRef<HTMLParagraphElement>(null);
  const line = edit?.from === drafted ? edit.text : drafted;
  const [replace, setReplace] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [savedLine, setSavedLine] = useState('');
  const [error, setError] = useState('');
  const onRecord = useRef('');
  const sharp = round.clues.filter(canSettle);
  const position = round.source?.type === 'position' ? round.source : undefined;
  const promise = when && lookByLine(when);
  const text = line.trim() && [line.trim(), promise].filter(Boolean).join(' ');
  const joined = joinedCriterion(held, text, replace);
  const tooLong = Boolean(position) && joined.length > ROOM_FINDING_TEXT_LIMIT;
  const saved = (state === 'saved' && savedLine === text) || (state !== 'saving' && kept.includes(text));
  // The whole sentence shows, however long it is.
  useEffect(() => {
    const box = plaque.current;
    if (box) { box.style.height = 'auto'; box.style.height = `${box.scrollHeight + 2}px`; }
  }, [line]);
  useEffect(() => { if (state === 'saved') done.current?.focus(); }, [state]);

  const save = async () => {
    setState('saving'); setError('');
    try {
      // A second press after a half-finished save must not write the line twice.
      if (position && onRecord.current !== text) {
        if (joined !== held?.trim()) await onSavePosition(position.id, joined);
        onRecord.current = text;
      }
      await onKeep({ kind: 'challenge', text, prompt: settlingContext(round), game: CRUCIBLE_GAME, source: round.source && { type: round.source.type, id: round.source.id } });
      setSavedLine(text); setState('saved'); onSaved();
    } catch (cause) {
      setState('idle');
      setError(cause instanceof Error ? cause.message : 'This could not be saved. Your round is still here.');
    }
  };

  return <section aria-labelledby={`${id}-settle`} className="noesis-forge__settle">
    <h3 id={`${id}-settle`} className="noesis-forge__ask">Which one would settle it?</h3>
    <div role="radiogroup" aria-labelledby={`${id}-settle`} className="grid gap-1">
      {sharp.map((clue) => <label key={clue.id} className="noesis-forge__choice"><input type="radio" name={`${id}-test`} data-spot={clue === sharp[0] ? 'settle' : undefined} checked={round.test === clue.id} onChange={() => onChoose(clue.id)} /><span>{clue.text}</span></label>)}
    </div>
    {drafted && <div className="noesis-forge__cast" key={round.test}>
      <CruciblePour />
      <label className="noesis-forge__plaque" data-kept={saved || undefined} htmlFor={`${id}-line`}><span>What would make you revise it</span>
        <Textarea ref={plaque} id={`${id}-line`} rows={1} maxLength={ROOM_FINDING_TEXT_LIMIT - 60} value={line} onChange={(event) => onEdit({ edit: { from: drafted, text: event.target.value } })} />
        {promise && <b>{promise}</b>}
      </label>
      {!saved && <fieldset className="noesis-forge__when"><legend>When will you look?</legend>
        {LOOK_BY.map(({ label, days }) => { const day = longDate(new Date(Date.now() + days * 86_400_000).toISOString()); return <button key={label} type="button" aria-pressed={when === day} onClick={() => onEdit({ when: when === day ? '' : day })}>{label}</button>; })}
      </fieldset>}
      {position && held?.trim() && !saved && <fieldset className="noesis-forge__reads"><legend>This Position already says: “{held.trim().slice(0, 220)}{held.trim().length > 220 ? '…' : ''}”</legend>
        <label><input type="radio" name={`${id}-mode`} checked={!replace} onChange={() => setReplace(false)} /><span>Add this under it</span></label>
        <label><input type="radio" name={`${id}-mode`} checked={replace} onChange={() => setReplace(true)} /><span>Replace it</span></label>
      </fieldset>}
      {tooLong && !saved && <p className="text-sm text-muted-foreground">Together they are too long to save. Shorten this one, or replace the old one.</p>}
      <Button type="button" className="min-h-11 w-fit" disabled={!text || state === 'saving' || saved || tooLong} onClick={save}>
        {state === 'saving' ? 'Saving…' : position ? 'Save to this Position' : round.source ? 'Save with this Inquiry' : 'Keep it on my shelf'}
      </Button>
      {saved && <p ref={done} tabIndex={-1} role="status" className="noesis-forge__done">{position ? 'Saved under “What would change your mind?” Bring this Position back and the test will be waiting.'
        : round.source ? 'Saved. Bring this Inquiry back and the test will be waiting.' : 'Kept on your shelf. It will be waiting here when you come back.'}</p>}
      {error && <p role="alert" className="text-sm">{error}</p>}
    </div>}
  </section>;
}

const LOOK_BY = [{ label: 'Within a week', days: 7 }, { label: 'Within a month', days: 30 }, { label: 'Within six months', days: 182 }];

/** The test set last time, waiting beside whatever has turned up since. */
function Earlier({ test, findings, onKeep, change }: { test: RoomFinding; findings: RoomFinding[]; onKeep: (draft: RoomFindingDraft) => Promise<void>; change?: ReactNode }) {
  const id = useId();
  const [seen, setSeen] = useState('');
  const [result, setResult] = useState<ReactNode>(null);
  const [busy, setBusy] = useState(false);
  const answers = answersTo(findings, test);
  const answer = async (choice: (typeof TEST_RESULTS)[number]) => {
    setBusy(true); setResult(null);
    try {
      await onKeep({ kind: 'answer', text: `${choice.label}. ${seen.trim()}`, prompt: answerPrompt(test, longDate(test.dateCreated)), game: CRUCIBLE_GAME, source: test.source });
      setSeen('');
      setResult(choice.id === 'against' ? <>Kept. You said this would make you revise it, so what needs to change? {change}</> : 'Kept beside the test.');
    } catch (cause) { setResult(cause instanceof Error ? cause.message : 'That could not be saved. Try again.'); }
    finally { setBusy(false); }
  };
  return <section aria-labelledby={`${id}-earlier`} className="noesis-forge__earlier">
    <h3 id={`${id}-earlier`} className="noesis-forge__ask">You set this test on {longDate(test.dateCreated)}</h3>
    <blockquote>{test.text}</blockquote>
    {answers.length > 0 && <ul className="grid gap-1 text-sm">{answers.map((entry) => <li key={entry.id}><b>{longDate(entry.dateCreated)}:</b> {entry.text}</li>)}</ul>}
    <label className="grid gap-1.5 text-sm font-medium">What have you seen since?
      <Textarea rows={2} maxLength={800} value={seen} onChange={(event) => setSeen(event.target.value)} />
    </label>
    <div className="flex flex-wrap gap-2">{TEST_RESULTS.map((choice) => <Button key={choice.id} type="button" size="sm" variant="outline" className="min-h-11" disabled={busy || !seen.trim()} onClick={() => void answer(choice)}>{choice.label}</Button>)}</div>
    {result && <div role="status" className="grid justify-items-start gap-2">{result}</div>}
  </section>;
}
