'use client';

import { useContext, useMemo } from 'react';
import { ChairsBoard } from '@/components/Exercises/ChairsBoard';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { inquiryNote, savedQuotes } from '@/lib/chairs-round';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { annotationRecords, pieceRecords, type PieceRecord, type PieceWorkspace } from '@/lib/record-pieces';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { AiSettings, Question } from '@/lib/types';

/** What a page hands over so Two Chairs can open on one of its items. */
export interface ChairsPage { uid: string; offline: boolean; reviewMode: boolean; workspace: PieceWorkspace; onUpdateInquiry: (question: Question) => void | Promise<unknown> }

/** Two Chairs over whatever page it was opened from: the Thinking Room, a passage, an Inquiry or a Work. */
export function ChairsSheet({ room, workspace, startWith, aiSettings, reviewMode, onUpdateInquiry, onClose, returnTo }: Pick<ChairsPage, 'workspace' | 'reviewMode' | 'onUpdateInquiry'> & {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  aiSettings?: AiSettings;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const { positions, inquiries, media, concepts, practices, works } = workspace;
  const records = useMemo(() => [...annotationRecords(media), ...pieceRecords({ positions, inquiries, media, concepts, practices, works })], [positions, inquiries, media, concepts, practices, works]);
  // A Work or an Inquiry can be sat with before anything is written on it.
  const bare = useMemo(() => [...inquiries.map((item): PieceRecord => ({ key: `inquiry:${item.id}`, type: 'inquiry', id: item.id, title: item.text, pieces: [], linked: [] })), ...(works ?? []).map((item): PieceRecord => ({ key: `work:${item.id}`, type: 'work', id: item.id, title: item.title.trim() || 'Untitled', pieces: [], linked: [] }))]
    .filter((item) => !records.some((record) => record.key === item.key)), [inquiries, works, records]);
  const quotes = useMemo(() => savedQuotes(media), [media]);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">Two chairs</DialogTitle>
        <DialogDescription>What would the other person say?</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">Your earlier questions could not be opened. {room.error}</p>}
      <ChairsBoard records={records} bare={bare} quotes={quotes} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} aiSettings={aiSettings} reviewMode={reviewMode} startWith={startWith}
        alsoSave={(round) => round.source?.type !== 'inquiry' ? null : {
          label: 'Also add it to this Inquiry’s history', done: 'added to this Inquiry’s history',
          save: async (text, noteId) => {
            const inquiry = inquiries.find((entry) => entry.id === round.source?.id);
            if (!inquiry) throw new Error('This Inquiry is no longer available.');
            // dateUpdated goes back untouched: it is how the save knows nothing else changed meanwhile.
            if (await onUpdateInquiry({ ...inquiry, ...inquiryNote(inquiry, round, text, noteId, new Date().toISOString()) }) === false) throw new Error('The Inquiry could not be saved. Your round is still here.');
          },
        }}
        storageKey={workspacePreferenceKey(workspaceKey, `chairs-round:${startWith ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** The same sheet on a page that has not already opened what was kept in the room. */
export function PageChairs({ uid, offline, ...props }: Omit<Parameters<typeof ChairsSheet>[0], 'room'> & Pick<ChairsPage, 'uid' | 'offline'>) {
  return <ChairsSheet {...props} room={useRoomFindings(uid, offline)} />;
}
