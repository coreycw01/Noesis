'use client';

import { useContext, useMemo } from 'react';
import { CaliperBoard } from '@/components/Exercises/CaliperBoard';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { caliperPatch } from '@/lib/caliper-round';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { pieceRecords, type PieceWorkspace } from '@/lib/record-pieces';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { AiSettings, Concept } from '@/lib/types';

/** The Caliper over whatever page it was opened from: the Thinking Room, or one Concept. */
export function CaliperSheet({ room, workspace, concepts, conceptId, aiSettings, reviewMode, onUpdateConcept, onClose, returnTo }: {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  workspace: PieceWorkspace;
  concepts: readonly Concept[];
  /** Opens on this Concept, with no choosing first. */
  conceptId?: string;
  aiSettings?: AiSettings;
  reviewMode: boolean;
  onUpdateConcept: (concept: Concept) => void | Promise<unknown>;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const { positions, inquiries, media, practices, works } = workspace;
  const records = useMemo(() => pieceRecords({ positions, inquiries, media, concepts, practices, works }), [positions, inquiries, media, concepts, practices, works]);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The caliper</DialogTitle>
        <DialogDescription>What do I really mean by this?</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">The words you kept could not be opened. {room.error}</p>}
      <CaliperBoard records={records} concepts={concepts} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} aiSettings={aiSettings} reviewMode={reviewMode} startWith={conceptId}
        onSaveConcept={async (round, withCases) => {
          const concept = concepts.find((entry) => entry.id === round.source?.id);
          if (!concept) throw new Error('This Concept is no longer available.');
          await onUpdateConcept({ ...concept, ...caliperPatch(concept, round, withCases) });
        }}
        storageKey={workspacePreferenceKey(workspaceKey, `caliper-round:${conceptId ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** The same sheet on a page that has not already opened what was kept in the room. */
export function ConceptCaliperSheet({ uid, offline, ...props }: Omit<Parameters<typeof CaliperSheet>[0], 'room'> & { uid: string; offline: boolean }) {
  return <CaliperSheet {...props} room={useRoomFindings(uid, offline)} />;
}
