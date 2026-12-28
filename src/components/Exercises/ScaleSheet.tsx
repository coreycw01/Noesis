'use client';

import { useContext, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Scale } from 'lucide-react';
import { ScaleBoard } from '@/components/Exercises/ScaleBoard';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { pieceRecords, type PieceRecord, type PieceWorkspace, type RecordPiece } from '@/lib/record-pieces';
import { choiceWords, chosen, dayFrom, dayWords, inquiryChoice, latestChoice, lookDay, readScale, settled, showDraft, shownOnWork, whenWords } from '@/lib/scale-round';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { RoomFinding } from '@/lib/room-findings';
import type { AiSettings, GoalItem, Question } from '@/lib/types';

/** What a page hands over so the Scale can open on one of its items. */
export interface ScalePage { uid: string; offline: boolean; reviewMode: boolean; workspace: PieceWorkspace; commitments?: readonly GoalItem[]; aiSettings?: AiSettings; onUpdateInquiry: (question: Question) => void | Promise<unknown> }

const upcoming = (words: string, day?: string) => day && day.slice(0, 10) >= dayFrom(0) ? [`${words} on ${dayWords(day.slice(0, 10))}`] : [];
/** What is written on a Commitment. It lives among the Practices, so that is where the picker lists it. */
export const commitmentRecord = (item: GoalItem): PieceRecord => {
  const pieces = ([['note', item.commitmentAction], ['support', item.reason], ['note', item.purpose], ['note', item.completionCriteria], ['challenge', item.obstacles], ...(item.milestones ?? []).map((text) => ['note', text] as const)] as const)
    .flatMap(([role, text], index): RecordPiece[] => text?.trim() ? [{ id: `commitment-${index}`, role, text: text.trim() }] : []);
  return { key: `commitment:${item.id}`, type: 'practice', id: item.id, title: item.title.trim() || 'Untitled', pieces, linked: [...(item.commitmentInquiryId ? [`inquiry:${item.commitmentInquiryId}`] : []), ...(item.commitmentPositionId ? [`position:${item.commitmentPositionId}`] : [])] };
};

/**
 * A double press isn't a second choice. When one press changes what is under the
 * finger, a quick second one in the same place would land on something else, so
 * it is let go. Pressing the same button again, pressing somewhere else, or typing in
 * between, always counts.
 */
function useOnePress() {
  const last = useRef({ at: 0, x: 0, y: 0, name: '' });
  const onKeyDownCapture = () => { last.current.at = 0; };
  const onClickCapture = (event: MouseEvent) => {
    const on = event.target instanceof Element ? event.target.closest('label') ?? event.target.closest('button, summary, a') : null;
    if (!on || !event.detail) return;
    const now = { at: Date.now(), x: event.clientX, y: event.clientY, name: on.getAttribute('aria-label') ?? on.textContent ?? '' }, was = last.current;
    const slipped = now.at - was.at < 600 && Math.hypot(now.x - was.x, now.y - was.y) < 24 && now.name !== was.name;
    if (slipped) { event.preventDefault(); event.stopPropagation(); } else last.current = now;
  };
  return { onClickCapture, onKeyDownCapture };
}

/** The Scale over whatever page it was opened from: the Thinking Room, a Work, an Inquiry or a Commitment. */
export function ScaleSheet({ room, workspace, commitments, startWith, aiSettings, reviewMode, onUpdateInquiry, onClose, returnTo }: Omit<ScalePage, 'uid' | 'offline'> & {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const pressed = useRef(0), onePress = useOnePress();
  const { positions, inquiries, media, concepts, practices, works } = workspace;
  const written = useMemo(() => [...(commitments ?? []).map(commitmentRecord), ...pieceRecords({ positions, inquiries, media, concepts, practices, works })], [commitments, positions, inquiries, media, concepts, practices, works]);
  const records = useMemo(() => written.filter((item) => item.pieces.length), [written]);
  // An item can be weighed before anything is written on it.
  const bare = useMemo(() => [...inquiries.map((item): PieceRecord => ({ key: `inquiry:${item.id}`, type: 'inquiry', id: item.id, title: item.text, pieces: [], linked: [] })),
    ...(works ?? []).map((item): PieceRecord => ({ key: `work:${item.id}`, type: 'work', id: item.id, title: item.title.trim() || 'Untitled', pieces: [], linked: [] })),
    ...(practices ?? []).map((item): PieceRecord => ({ key: `practice:${item.id}`, type: 'practice', id: item.id, title: item.title.trim() || 'Untitled', pieces: [], linked: [] })),
    ...written.filter((item) => !item.pieces.length)].filter((item) => !records.some((record) => record.key === item.key)), [inquiries, works, practices, written, records]);
  const facts = useMemo(() => Object.fromEntries([...(practices ?? []).map((item) => [`practice:${item.id}`, upcoming('It ends', item.endDate)] as const), ...(commitments ?? []).map((item) => [`commitment:${item.id}`, upcoming('The review is', item.commitmentReviewDate)] as const)]), [practices, commitments]);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" {...onePress} onPointerDownCapture={() => { pressed.current = Date.now(); }}
      // The sheet can shrink under a double press. The second one isn't a wish to leave.
      onPointerDownOutside={(event) => { if (Date.now() - pressed.current < 700) event.preventDefault(); }} onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The scale</DialogTitle>
        <DialogDescription>What else could I do, and what would I give up?</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">Your earlier choices could not be opened. {room.error}</p>}
      <ScaleBoard records={records} bare={bare} facts={facts} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} aiSettings={aiSettings} reviewMode={reviewMode} startWith={startWith}
        alsoSave={(round) => round.source?.type === 'work' ? { label: 'Also show it on this Work', done: 'shown on this Work' } : round.source?.type !== 'inquiry' ? null : {
          label: 'Also add it to this Inquiry’s history', done: 'added to this Inquiry’s history',
          save: async (text, noteId) => {
            const inquiry = inquiries.find((entry) => entry.id === round.source?.id);
            if (!inquiry) throw new Error('This Inquiry is no longer available.');
            // dateUpdated goes back untouched: it is how the save knows nothing else changed meanwhile.
            if (await onUpdateInquiry({ ...inquiry, ...inquiryChoice(inquiry, text, noteId, new Date().toISOString()) }) === false) throw new Error('The Inquiry could not be saved. Your round is still here.');
          },
        }}
        storageKey={workspacePreferenceKey(workspaceKey, `scale-round:${startWith ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** The same sheet on a page that has not already opened what was kept in the room. */
export function PageScale({ uid, offline, ...props }: Omit<Parameters<typeof ScaleSheet>[0], 'room'> & Pick<ScalePage, 'uid' | 'offline'>) {
  return <ScaleSheet {...props} room={useRoomFindings(uid, offline)} />;
}

/** The words for a choice standing on one item, and when it should be opened again. */
export function standingChoice(findings: readonly RoomFinding[], kept: RoomFinding | undefined): string | null {
  const round = kept && readScale(kept.round), pick = round && chosen(round);
  if (!kept || !round || !pick) return null;
  const day = lookDay(findings, kept), chose = `You chose: ${choiceWords(round, pick)}.`;
  if (!settled(findings, kept) && day && day <= dayFrom(0)) return `${chose} It’s ready to look back on.`;
  return round.reopen.trim() ? `${chose} You’d reopen it if: ${whenWords(round.reopen)}.` : chose;
}

/** On a Commitment, the choice sits with the promise it was made about. */
export function CommitmentScale({ page, type, id }: { page: ScalePage; type: 'commitment' | 'practice'; id: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const { uid, offline, ...props } = page;
  const room = useRoomFindings(uid, offline);
  const words = standingChoice(room.findings, latestChoice(room.findings, { type, id }));
  return <div className="noesis-balance-strip"><p>{words ?? 'What does keeping this take, and what else could it go to?'}</p>
    <Button ref={button} id="commitment-scale" type="button" variant="secondary" size="sm" className="min-h-11" onClick={() => setOpen(true)}><Scale aria-hidden="true" /> {words ? 'Open the scale' : 'Weigh it up'}</Button>
    {open && <ScaleSheet {...props} room={room} startWith={`${type}:${id}`} onClose={() => setOpen(false)} returnTo={() => button.current} />}</div>;
}

/** On a Work, the choice shows only when the person asked for it, and they can take it down again. */
export function WorkScale({ page, id, open, onOpen, onClose, returnTo }: { page: ScalePage; id: string; open: boolean; onOpen: () => void; onClose: () => void; returnTo: () => HTMLElement | null | undefined }) {
  const { uid, offline, ...props } = page;
  const room = useRoomFindings(uid, offline);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const kept = latestChoice(room.findings.filter((finding) => finding.answers || shownOnWork(room.findings, finding)), { type: 'work', id }), words = standingChoice(room.findings, kept);
  const hide = async () => {
    if (!kept || busy) return;
    setBusy(true); setError('');
    try { await room.keep(showDraft(kept, false)); returnTo()?.focus(); } catch { setError('That didn’t work, so it’s still here. Try again.'); } finally { setBusy(false); }
  };
  return <>{words && <section className="noesis-balance-strip noesis-balance-strip--work" aria-label="A choice about this Work"><p>{words}</p>
    <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" size="sm" className="min-h-11" onClick={onOpen}><Scale aria-hidden="true" /> Open the scale</Button><Button type="button" variant="ghost" size="sm" className="min-h-11" disabled={busy} onClick={() => void hide()}>Don’t show it here</Button></div>
    {error && <p role="alert">{error}</p>}</section>}
    {open && <ScaleSheet {...props} room={room} startWith={`work:${id}`} onClose={onClose} returnTo={returnTo} />}</>;
}
