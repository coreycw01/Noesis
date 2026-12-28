'use client';

import { useContext, useMemo, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import { FuseBoard, type AlsoKeep } from '@/components/Exercises/FuseBoard';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { ifThen, isDue, planLines, plansFor, STEP_TEXT_LIMIT } from '@/lib/fuse-round';
import { clip } from '@/lib/instrument-round';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { pieceRecords, type PieceRecord, type PieceWorkspace, type RecordPiece } from '@/lib/record-pieces';
import type { AiSettings, Draft, GoalItem, Practice, WorkMark } from '@/lib/types';
import { useRoomFindings } from '@/lib/use-room-findings';

/** What a page hands over so the Fuse Box can open on one of its items. */
export interface FusePage { uid: string; offline: boolean; reviewMode: boolean; workspace: PieceWorkspace; aiSettings?: AiSettings }
/** A Work as it stands in the editor, and the editor's own way to put a note in its margin. */
export interface WorkOnBoard { work: Draft; addMark: (mark: WorkMark) => Promise<boolean> }

const lines = (texts: (string | undefined)[], from = 'plan'): RecordPiece[] => {
  const seen = new Set<string>();
  return texts.flatMap((text) => planLines(text ?? '')).filter((text) => !seen.has(text) && Boolean(seen.add(text))).map((text, index) => ({ id: `${from}-${index}`, role: 'note', text }));
};
const workLines = (work: Draft) => lines([work.activeMode === 'final' && work.finalContent?.trim() ? work.finalContent : work.draftContent?.trim() || work.body, ...(work.documentPages ?? []).map((page) => page.content)]).slice(0, 14);
const practiceLines = (practice: Practice) => lines([practice.action, practice.context, practice.observationMethod, practice.description]);
const goalRecord = (goal: GoalItem): PieceRecord => ({ key: `goal:${goal.id}`, type: 'practice', id: goal.id, title: goal.title.trim() || 'Untitled', pieces: lines([goal.commitmentAction, ...(goal.milestones ?? []), goal.obstacles, goal.completionCriteria]), linked: [] });

/** The Fuse Box over whatever page it was opened from: the Thinking Room, a Commitment, an Experiment or a Work. */
export function FuseSheet({ room, workspace, startWith, commitment, onBoard, aiSettings, reviewMode, onClose, returnTo }: Pick<FusePage, 'workspace' | 'reviewMode' | 'aiSettings'> & {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  /** The Commitment it was opened from. */
  commitment?: GoalItem;
  onBoard?: WorkOnBoard;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const { positions, inquiries, media, concepts, practices, works } = workspace;
  // The steps of a plan are often in a page of writing or an action box, so those lines join the pieces.
  const records = useMemo(() => {
    const drafts = (works ?? []).map((work) => work.id === onBoard?.work.id ? onBoard.work : work), known = pieceRecords({ positions, inquiries, media, concepts, practices, works: drafts });
    const own: [string, PieceRecord['type'], string, string, RecordPiece[]][] = [...(practices ?? []).map((item): [string, PieceRecord['type'], string, string, RecordPiece[]] => [`practice:${item.id}`, 'practice', item.id, item.title, practiceLines(item)]), ...drafts.map((item): [string, PieceRecord['type'], string, string, RecordPiece[]] => [`work:${item.id}`, 'work', item.id, item.title, workLines(item)])];
    const plans = own.map(([key, type, id, title, extra]): PieceRecord => { const found = known.find((record) => record.key === key); return { key, type, id, title: title.trim() || 'Untitled', linked: found?.linked ?? [], pieces: [...extra, ...(found?.pieces ?? []).filter((piece) => !extra.some((line) => line.text === piece.text))] }; });
    return [...(commitment ? [goalRecord(commitment)] : []), ...plans, ...known.filter((record) => !plans.some((plan) => plan.key === record.key))];
  }, [positions, inquiries, media, concepts, practices, works, commitment, onBoard]);
  const ends = useMemo(() => Object.fromEntries<string | undefined>([...(practices ?? []).map((item): [string, string | undefined] => [`practice:${item.id}`, item.endDate?.slice(0, 10)]), ...(commitment ? [[`goal:${commitment.id}`, commitment.commitmentReviewDate?.slice(0, 10)] as [string, string | undefined]] : [])]), [practices, commitment]);
  const also: AlsoKeep | undefined = onBoard && {
    label: 'Also put it in this Work’s margin, under Markup', done: 'It’s in this Work’s margin too, under Markup.',
    save: async (text, id, passages) => {
      // Only words that are in this Work can be quoted as its passage. A step may have come from another item.
      const own = new Set(records.find((record) => record.key === `work:${onBoard.work.id}`)?.pieces.map((piece) => clip(piece.text, STEP_TEXT_LIMIT)));
      const said = passages.find((text) => own.has(text)) || onBoard.work.title.trim() || 'This plan';
      if (!await onBoard.addMark({ id: `mark-fuse-${id}`, text: said.slice(0, 400), note: text, kind: 'revisit', date: new Date().toISOString() })) throw new Error('The Work could not be saved. Your plan is still on your shelf.');
    },
  };
  // Two quick presses in one place are one wish. If the first changed what is there, the second is dropped.
  const press = useRef({ at: 0, x: 0, y: 0, on: null as Element | null, words: '' }), touched = useRef(0);
  const onePress = (event: React.MouseEvent) => {
    if (!event.detail) return;
    const on = (event.target as Element).closest('button, a, label, summary, input, textarea, select'), words = on?.textContent ?? '', last = press.current, now = Date.now();
    if (now - last.at < 450 && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 14 && (on !== last.on || words !== last.words)) { event.preventDefault(); event.stopPropagation(); return; }
    press.current = { at: now, x: event.clientX, y: event.clientY, on, words };
  };
  const start = startWith ?? (commitment && `goal:${commitment.id}`);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" onClickCapture={onePress} onInputCapture={() => { press.current.at = 0; }} onPointerDownCapture={() => { touched.current = Date.now(); }}
      onPointerDownOutside={(event) => { if (Date.now() - touched.current < 700) event.preventDefault(); }} onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The fuse box</DialogTitle>
        <DialogDescription>Where could this plan fail, and what would I do then?</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">Your earlier plans could not be opened. {room.error}</p>}
      <FuseBoard records={records} ends={ends} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} also={also} aiSettings={aiSettings} reviewMode={reviewMode} startWith={start}
        storageKey={workspacePreferenceKey(workspaceKey, `fuse-round:${start ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** The same sheet on a page that has not already opened what was kept in the room. */
export function PageFuse({ page, open, onClose, returnTo }: { page: FusePage; open: WorkOnBoard; onClose: () => void; returnTo: () => HTMLElement | null | undefined }) {
  return <FuseSheet {...page} room={useRoomFindings(page.uid, page.offline)} startWith={`work:${open.work.id}`} onBoard={open} onClose={onClose} returnTo={returnTo} />;
}

/** On a Commitment, a Practice or an Experiment, the warning and the backup sit beside the plan. */
export function PlanFuse({ page, about, commitment }: { page: FusePage; about: string; commitment?: GoalItem }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const room = useRoomFindings(page.uid, page.offline);
  const plans = plansFor(room.findings, about), live = plans.filter((plan) => !plan.review && !plan.aside), due = live.some((plan) => isDue(plan)), last = plans.find((plan) => plan.review);
  // Once it's time to look back, the backup steps aside, so it can't answer for them.
  const told = live.filter((plan) => !isDue(plan)).flatMap((plan) => plan.snags).slice(0, 3);
  return <div className="noesis-fuse-strip"><div>{told.length > 0 && <><h4>If something goes wrong</h4><ul>{told.map(({ kept, round }) => <li key={kept.id}><p>{ifThen(round.backup)}</p><small>For this snag: {round.snag}</small></li>)}</ul></>}
      {due ? <p>It’s time to look back on this plan.</p> : !told.length && <p>{last?.reviewed?.text ?? 'Where could this plan fail, and what would you do then?'}</p>}</div>
    <Button ref={button} type="button" variant="secondary" size="sm" className="min-h-11" data-fuse-door onClick={() => setOpen(true)}><Zap aria-hidden="true" /> {due ? 'How did it go?' : plans.length ? 'Open the fuse box' : 'Test this plan'}</Button>
    {open && <FuseSheet {...page} room={room} startWith={commitment ? undefined : about} commitment={commitment} onClose={() => setOpen(false)} returnTo={() => button.current} />}</div>;
}
