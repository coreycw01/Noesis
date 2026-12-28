'use client';

import { useContext, useMemo } from 'react';
import { LadderBoard } from '@/components/Exercises/LadderBoard';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { interpretationApproval, type FieldGameApproval } from '@/lib/field-games';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { annotationRecordKey, annotationRecords, pieceRecords, type PieceWorkspace } from '@/lib/record-pieces';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { AiSettings } from '@/lib/types';

/** The Ladder over whatever page it was opened from: the Thinking Room, or one annotation. */
export function LadderSheet({ room, workspace, annotation, aiSettings, reviewMode, onApprove, onClose, returnTo }: {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  workspace: PieceWorkspace;
  /** Opens on this passage, with no choosing first. */
  annotation?: { sourceId: string; id: string };
  aiSettings?: AiSettings;
  reviewMode: boolean;
  onApprove: (approval: FieldGameApproval) => Promise<void>;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const { positions, inquiries, media, concepts, practices, works } = workspace;
  const records = useMemo(() => [...annotationRecords(media), ...pieceRecords({ positions, inquiries, media, concepts, practices, works })], [positions, inquiries, media, concepts, practices, works]);
  const startWith = annotation && annotationRecordKey(annotation.sourceId, annotation.id);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The ladder</DialogTitle>
        <DialogDescription>{annotation ? 'What does it say, and what did you add?' : 'What was there, and what did you add?'}</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">Your earlier checks could not be opened. {room.error}</p>}
      <LadderBoard records={records} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} aiSettings={aiSettings} reviewMode={reviewMode} startWith={startWith}
        onSaveInterpretation={async (sourceId, id, text) => onApprove(interpretationApproval([...media], sourceId, id, text))}
        interpretationFor={(sourceId, id) => media.find((item) => item.id === sourceId)?.annotations?.find((item) => item.id === id)?.consequenceNote}
        storageKey={workspacePreferenceKey(workspaceKey, `ladder-round:${startWith ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** The same sheet on a page that has not already opened what was kept in the room. */
export function AnnotationLadder({ uid, offline, ...props }: Omit<Parameters<typeof LadderSheet>[0], 'room'> & { uid: string; offline: boolean }) {
  return <LadderSheet {...props} room={useRoomFindings(uid, offline)} />;
}
