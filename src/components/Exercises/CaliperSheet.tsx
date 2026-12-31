'use client';

import { useContext } from 'react';
import { CaliperBoard } from '@/components/Exercises/CaliperBoard';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { Concept } from '@/lib/types';

/** The Caliper over whatever page it was opened from: the Thinking Room, or one Concept. */
export function CaliperSheet({ room, concepts, conceptId, onUpdateConcept, onClose, returnTo }: {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  concepts: readonly Concept[];
  /** Opens on this Concept, with no choosing first. */
  conceptId?: string;
  onUpdateConcept: (concept: Concept) => void | Promise<unknown>;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The caliper</DialogTitle>
        <DialogDescription>Say it in 40 words, then 20, 10, 5 and one. Slide the jaw back to read what you wrote.</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">The words you kept could not be opened. {room.error}</p>}
      <CaliperBoard concepts={concepts} findings={room.findings} onKeep={room.keep} startWith={conceptId}
        onSaveDefinition={async (concept, description) => { await onUpdateConcept({ ...concept, description }); }}
        storageKey={workspacePreferenceKey(workspaceKey, `caliper-round:${conceptId ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** The same sheet on a page that has not already opened what was kept in the room. */
export function ConceptCaliperSheet({ uid, offline, ...props }: Omit<Parameters<typeof CaliperSheet>[0], 'room'> & { uid: string; offline: boolean }) {
  return <CaliperSheet {...props} room={useRoomFindings(uid, offline)} />;
}
