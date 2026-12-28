'use client';

import { useContext, useMemo, useRef, useState } from 'react';
import { LoopBoard } from '@/components/Exercises/LoopBoard';
import type { SievePage } from '@/components/Exercises/SieveSheet';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { chainWords, earlierLoops, loopDue, readLoop, setAside, TURNED, turnedOf, type LoopFacts } from '@/lib/loop-round';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { savedPracticeCheckIns } from '@/lib/practice-observations';
import { pieceRecords, type PieceRecord } from '@/lib/record-pieces';
import { dayFrom, dayWords } from '@/lib/sieve-round';
import { useRoomFindings } from '@/lib/use-room-findings';

export type LoopPage = Omit<SievePage, 'onUpdatePosition'>;

/** The Loop over whatever page it was opened from: the Thinking Room or a Practice. */
export function LoopSheet({ room, workspace, startWith, aiSettings, reviewMode, onClose, returnTo }: Pick<LoopPage, 'workspace' | 'reviewMode' | 'aiSettings'> & {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const { positions, inquiries, media, concepts, practices, works } = workspace;
  const records = useMemo(() => pieceRecords({ positions, inquiries, media, concepts, practices, works }), [positions, inquiries, media, concepts, practices, works]);
  // A Practice with nothing but check-ins still has days to lay out.
  const bare = useMemo(() => (practices ?? []).map((item): PieceRecord => ({ key: `practice:${item.id}`, type: 'practice', id: item.id, title: item.title.trim() || 'Untitled', pieces: [], linked: [] })).filter((item) => !records.some((record) => record.key === item.key)), [practices, records]);
  const facts = useMemo(() => Object.fromEntries((practices ?? []).map((item): [string, LoopFacts] => [`practice:${item.id}`, { logs: savedPracticeCheckIns(item) }])), [practices]);
  const pressed = useRef(0);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" onPointerDownCapture={() => { pressed.current = Date.now(); }}
      // The sheet can shrink under a double press. The second one isn't a wish to leave.
      onPointerDownOutside={(event) => { if (Date.now() - pressed.current < 700) event.preventDefault(); }} onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The loop</DialogTitle>
        <DialogDescription>Why does this keep happening?</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">Your earlier loops could not be opened. {room.error}</p>}
      <LoopBoard records={records} bare={bare} facts={facts} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} aiSettings={aiSettings} reviewMode={reviewMode} startWith={startWith}
        storageKey={workspacePreferenceKey(workspaceKey, `loop-round:${startWith ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** On a Practice, what they last thought was behind it, beside the days themselves. */
export function PracticeLoop({ page, practiceId }: { page: LoopPage; practiceId: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const room = useRoomFindings(page.uid, page.offline);
  const maps = earlierLoops(room.findings, { source: { type: 'practice', id: practiceId, title: '' }, pattern: '', started: '' }), kept = maps.at(-1), round = kept && readLoop(kept.round);
  const turned = kept && turnedOf(room.findings, kept), day = kept && loopDue(room.findings, kept);
  const when = !kept || setAside(room.findings, kept) ? '' : turned ? `${TURNED[turned]}.` : day ? day <= dayFrom(0) ? 'It’s time to look again.' : `You’ll look again on ${dayWords(day)}.` : '';
  return <div className="noesis-sieve-strip noesis-belt-strip">{kept && round ? <div><p><b>{round.pattern}</b> {when}</p><p>Your guess: {chainWords(round)}.</p>{round.rival?.trim() && <p>Or it could be: {round.rival}{round.rivalFrom === 'noesis' && ' (Noesis’s idea)'}</p>}{round.track.trim() && <p>Look for: {round.track}</p>}</div> : <p>Does the same thing keep getting in the way?</p>}
    <Button ref={button} id="practice-loop" type="button" variant="secondary" size="sm" className="min-h-11" onClick={() => setOpen(true)}>{kept ? 'Open the loop' : 'Look for the loop'}</Button>
    {open && <LoopSheet {...page} room={room} startWith={`practice:${practiceId}`} onClose={() => setOpen(false)} returnTo={() => button.current} />}</div>;
}
