'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import { ChevronDown, GripVertical, Loader2, X } from 'lucide-react';
import { NoesisAiMark } from '@/components/ai/NoesisAiMark';
import { ReportAiResponse } from '@/components/ai/ReportAiResponse';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { usePieceDrag } from '@/components/Exercises/use-piece-drag';
import { aiDepthFor } from '@/lib/ai-depth';
import { AI_USER_PROMPT_LIMIT, boundedAiContext, type AiContextEnvelope } from '@/lib/contextual-ai';
import { requestContextualAi } from '@/lib/contextual-ai-client';
import { REPLY_LABELS, ROUND_TEXT_LIMIT, type BoardReply, type PieceOrigin, type RoundPiece, type RoundRecord } from '@/lib/instrument-round';
import { SURE, type Sure } from '@/lib/ladder-round';
import { viewToPath } from '@/lib/noesis-routes';
import { PIECE_RECORD_LABELS, PIECE_ROLE_LABELS, type PieceRecord, type RecordPiece } from '@/lib/record-pieces';
import type { AiSettings } from '@/lib/types';

/* The parts every instrument's board is made of. */

const selectClass = 'min-h-11 w-full min-w-0 rounded-[var(--button-radius)] border border-border bg-background px-3 text-sm text-foreground';

export const recordPath = (reviewMode: boolean) => ({ type, id, parent }: PieceRecord) =>
  type === 'position' ? viewToPath('vault', { reviewMode, positionId: id })
    : type === 'inquiry' ? viewToPath('questions', { reviewMode, questionId: id })
    : type === 'concept' ? viewToPath('concepts', { reviewMode, conceptId: id })
    : type === 'practice' ? viewToPath('labs', { reviewMode, practiceId: id })
    : type === 'work' ? viewToPath('writing', { reviewMode, workId: id })
    : type === 'annotation' ? viewToPath('annotations', { reviewMode, annotationSourceId: parent, annotationId: id })
    : viewToPath('library', { reviewMode, sourceId: id });

export const ORIGIN: Record<PieceOrigin, string> = { you: '', record: 'Your saved words', example: 'Example', noesis: 'From Noesis' };
const pieceTag = (piece: RoundPiece) => piece.role ? PIECE_ROLE_LABELS[piece.role] : ORIGIN[piece.from];
export const longDate = (value?: string) => {
  const date = new Date(value || '');
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : 'an earlier day';
};

/** Words still being typed. They survive the sheet being closed, and go once they are used. */
export function useDraft(key: string | null | undefined): [string, (text: string) => void] {
  const [text, setText] = useState(() => (key && readBrowserPreference(key, 'sessionStorage')) || '');
  return [text, (now) => { setText(now); if (key) writeBrowserPreference(key, now, 'sessionStorage'); }];
}

export function AddLine({ label, placeholder, button, spot, draftKey, onAdd }: { /** Where to keep words that have not been added yet. */ draftKey?: string | null; label: string; placeholder: string; button: string; spot: string; onAdd: (text: string) => boolean | void }) {
  const [text, setText] = useDraft(draftKey);
  const field = useRef<HTMLInputElement>(null);
  return <form className="noesis-forge__add" onSubmit={(event) => { event.preventDefault(); if (text.trim()) { if (onAdd(text.trim()) !== false) setText(''); field.current?.focus(); } }}>
    <Input ref={field} data-spot={spot} value={text} maxLength={ROUND_TEXT_LIMIT} aria-label={label} placeholder={placeholder} onChange={(event) => setText(event.target.value)} />
    <Button type="submit" variant="outline" className="min-h-11" disabled={!text.trim()}>{button}</Button>
  </form>;
}

/** New words for a piece. Enter is done, Escape leaves it as it was. */
export function Reword({ draftKey, text, label, onDone }: { /** Where to keep words that aren't finished. */ draftKey?: string | null; text: string; label: string; onDone: (text: string | null) => void }) {
  const [draft, setDraft] = useDraft(draftKey);
  const field = useRef<HTMLTextAreaElement>(null);
  const leave = useRef(onDone);
  leave.current = (words) => { setDraft(''); onDone(words); };
  useEffect(() => {
    field.current?.focus();
    field.current?.setSelectionRange(field.current.value.length, field.current.value.length);
    // Caught before the sheet around the board hears it and closes.
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault(); event.stopPropagation(); leave.current(null);
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, []);
  const done = () => { if (field.current?.value.trim()) leave.current(field.current.value); };
  return <form className="noesis-forge__reword" onSubmit={(event) => { event.preventDefault(); done(); }}>
    <Textarea ref={field} rows={2} maxLength={ROUND_TEXT_LIMIT} defaultValue={draft || text} aria-label={label} onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); done(); } }} />
    <div className="flex gap-2"><button type="submit">Done</button><button type="button" onClick={() => leave.current(null)}>Keep the old words</button></div>
  </form>;
}

export function PieceText({ piece, tag = pieceTag(piece) }: { piece: RoundPiece; tag?: string }) {
  return <div className="noesis-forge__text">
    <span data-grip className="noesis-forge__grip" aria-hidden="true"><GripVertical className="size-4" /></span>
    <p>{tag && <span className="noesis-forge__tag" data-role={piece.role}>{tag}</span>}{piece.text}</p>
  </div>;
}

export function RecordPicker({ id, label, records, value, onPick }: { id: string; label: string; records: PieceRecord[]; value: string; onPick: (key: string) => void }) {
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

export function Tray({ record, records, itemKey, item, onPick, piece, used, targets, onAdd }: {
  record: PieceRecord; records: PieceRecord[]; itemKey: string; item?: PieceRecord;
  onPick: (key: string) => void;
  piece: ReturnType<typeof usePieceDrag>['piece'];
  used: string[]; targets: readonly { id: string; label: string }[];
  onAdd: (piece: RecordPiece, to: string) => void;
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
            {targets.map((target) => <button key={target.id} type="button" onClick={() => onAdd(entry, target.id)}>{target.label}</button>)}
          </div>
        </li>)}
      </ul> : <p className="noesis-forge__empty">Everything written here is on the board.</p>}
    </div>}
  </section>;
}

export function BoardNote({ note, still, onUse, useLabel, onDismiss, onKeep }: { note: BoardReply; /** Already seen, and only moved: it must not pull the screen to itself. */ still?: boolean; onUse?: () => void; useLabel: string; onDismiss: () => void; onKeep?: () => Promise<void> }) {
  const [kept, setKept] = useState<'no' | 'saving' | 'yes' | 'failed'>('no');
  const spot = useRef<HTMLElement>(null);
  // The reply lands where it belongs, which may be off the screen.
  const seen = useRef(still);
  useEffect(() => { if (!seen.current) spot.current?.scrollIntoView({ block: 'nearest' }); }, []);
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

/**
 * Ask Noesis, inside the instrument: a short menu for the move being made, with
 * exactly what will be sent on show. Each ask can wait for the person's move.
 */
export function AskNoesis<Ask extends string>({ asks, own, waits, envelope, read, records, aiSettings, onReplies }: {
  asks: Record<Ask, { label: string }>;
  /** The ask that carries the person's own question; it is a box, not a menu line. */
  own: Ask;
  waits: (ask: Ask, stuck: boolean) => string | null;
  envelope: (ask: Ask, reading: RoundRecord[], question: string, depth: AiContextEnvelope['reasoningDepth']) => AiContextEnvelope;
  read: (ask: Ask, content: string, reading: RoundRecord[]) => BoardReply[];
  records: RoundRecord[]; aiSettings: AiSettings;
  onReplies: (ask: Ask, replies: BoardReply[]) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [question, setQuestion] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [checking, setChecking] = useState<Ask | null>(null);
  const [busy, setBusy] = useState<Ask | null>(null);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const reading = records.filter((record) => chosen.includes(record.key));
  const bounded = (ask: Ask) => boundedAiContext(envelope(ask, reading, question, aiDepthFor(aiSettings, 'positions')));
  const menu = (Object.keys(asks) as Ask[]).filter((ask) => ask !== own);
  const preview = bounded(checking ?? menu[0]);

  const send = async (ask: Ask) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(ask); setError(''); setChecking(null);
    try {
      const result = await requestContextualAi(bounded(ask), controller.signal);
      const replies = read(ask, result.content, reading);
      if (!replies.length) throw new Error('Noesis sent back something the board could not read. Try again.');
      onReplies(ask, replies);
      if (ask === own) setQuestion('');
      setOpen(false);
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Noesis could not respond. Your round is still here.');
    } finally {
      if (request.current === controller) { request.current = null; setBusy(null); }
    }
  };
  const press = (ask: Ask) => aiSettings.showContextBeforeSending ? setChecking(ask) : void send(ask);
  const lines = menu.map((ask) => ({ ask, why: waits(ask, stuck) }));
  const stuckHelps = !stuck && lines.some(({ ask, why }) => why && !waits(ask, true));

  return <div className="noesis-forge__noesis">
    <Button type="button" variant="outline" className="min-h-11" aria-expanded={open} aria-controls={`${id}-menu`} onClick={() => setOpen(!open)}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <NoesisAiMark className="size-5" />} {busy ? 'Noesis is thinking…' : 'Ask Noesis'} <ChevronDown className="size-4" aria-hidden="true" />
    </Button>
    {open && <div id={`${id}-menu`} className="noesis-forge__menu">
      <ul>{lines.map(({ ask, why }) => <li key={ask}>
        <button type="button" disabled={Boolean(why) || Boolean(busy)} aria-describedby={why ? `${id}-${ask}` : undefined} onClick={() => press(ask)}>
          {asks[ask].label}{why && <small id={`${id}-${ask}`}>{why}</small>}
        </button></li>)}</ul>
      {stuckHelps && <Button type="button" size="sm" variant="ghost" className="w-fit" onClick={() => setStuck(true)}>I’m stuck, let Noesis go first</Button>}
      <form className="noesis-forge__add" onSubmit={(event) => { event.preventDefault(); if (question.trim().length > 1) press(own); }}>
        <Input value={question} maxLength={AI_USER_PROMPT_LIMIT} aria-label="Ask my own question" placeholder="Ask my own question" onChange={(event) => setQuestion(event.target.value)} />
        <Button type="submit" variant="outline" className="min-h-11" disabled={question.trim().length < 2 || Boolean(busy)}>Ask</Button>
      </form>
      {records.length > 0 && <fieldset className="noesis-forge__reads"><legend>Let Noesis also read</legend>
        {records.map((record) => <label key={record.key}><input type="checkbox" checked={chosen.includes(record.key)} onChange={(event) => setChosen(event.target.checked ? [...chosen, record.key] : chosen.filter((key) => key !== record.key))} />
          <span>{record.label} <small>{record.lines.length} {record.lines.length === 1 ? 'note' : 'notes'}</small></span></label>)}
      </fieldset>}
      <details open={checking ? true : undefined}><summary>What Noesis will read</summary>
        <ul className="noesis-forge__lines">{[...preview.itemMemory, ...preview.linkedMemory, ...(checking === own ? [`Your question: ${question.trim()}`] : [])].map((line, index) => <li key={index}>{line}</li>)}</ul>
      </details>
      {checking && <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" onClick={() => void send(checking)}>Send: {asks[checking].label}</Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setChecking(null)}>Not yet</Button>
      </div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>}
  </div>;
}

export const LOOK_BY = [{ label: 'Within a week', days: 7 }, { label: 'Within a month', days: 30 }, { label: 'Within six months', days: 182 }];

export function Sureness({ label, value, onChange }: { label: string; value: Sure | null; onChange: (sure: Sure) => void }) {
  return <fieldset className="noesis-ladder__sure"><legend>{label}</legend>
    {SURE.map((sure) => <button key={sure} type="button" aria-pressed={value === sure} onClick={() => onChange(sure)}>{sure}</button>)}
  </fieldset>;
}
