'use client';

import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';

/** Which question is open: what to do about the newer version, or whether to replace what is on screen. */
export type ConflictStep = 'choose' | 'replace' | undefined;

/* A save met a version from somewhere else, or found the Artifact deleted. The
   draft stays as it is until the person chooses. */
export function ArtifactConflictDialogs({ step, deleted, returnFocusRef, onCopy, onReplace, onLatest, onLeave }: {
  step: ConflictStep;
  deleted: boolean;
  returnFocusRef: React.RefObject<HTMLElement | null>;
  onCopy: () => Promise<void>;
  /** Asks the second question. */
  onReplace: () => void;
  onLatest: () => Promise<void>;
  /** A question closed. It may have been answered. */
  onLeave: (step: ConflictStep) => void;
}) {
  return (
    <>
      <ConfirmActionDialog open={step === 'choose'} returnFocusRef={returnFocusRef} cancelLabel="Keep editing"
        {...deleted ? {
          title: 'This Artifact was deleted somewhere else', description: 'What you have here is still on screen, but it is not saved. You can save it as a new Artifact.', confirmLabel: 'Save as a new Artifact',
        } : {
          title: 'A newer version was saved somewhere else', description: 'This Artifact changed after you opened it. What you have here is still on screen, but it is not saved.',
          confirmLabel: 'Save mine as a copy', alternateLabel: 'Open the latest version', onAlternate: onReplace,
        }}
        onConfirm={onCopy} onOpenChange={(open) => { if (!open) onLeave('choose'); }} />
      <ConfirmActionDialog open={step === 'replace'} returnFocusRef={returnFocusRef} cancelLabel="Keep mine"
        title="Replace what is on screen?" description="The latest version will open here, and your unsaved changes will be lost." confirmLabel="Open the latest version"
        onConfirm={onLatest} onOpenChange={(open) => { if (!open) onLeave('replace'); }} />
    </>
  );
}
