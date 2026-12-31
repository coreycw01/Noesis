'use client';

import { useContext } from 'react';
import { CaliperBoard } from '@/components/Exercises/CaliperBoard';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import type { useRoomFindings } from '@/lib/use-room-findings';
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
        <DialogDescription>Say it in 40 words, then 20, 10, 5 and one. Drag the jaw to open and close it.</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">The words you kept could not be opened. {room.error}</p>}
      <CaliperBoard concepts={concepts} findings={room.findings} onKeep={room.keep} startWith={conceptId}
        onSaveConcept={async (concept) => { await onUpdateConcept(concept); }}
        storageKey={workspacePreferenceKey(workspaceKey, `caliper-round:${conceptId ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}
