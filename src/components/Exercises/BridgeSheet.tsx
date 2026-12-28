'use client';

import { useContext, useMemo, useRef, type MouseEvent } from 'react';
import { BridgeBoard, type BridgePlace, type BridgePlaces } from '@/components/Exercises/BridgeBoard';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { bridgeMark, comparedWith, conceptLink, inquiryPatch, standing, withMark, workPassages, type BridgeRound } from '@/lib/bridge-round';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { ROUND_TEXT_LIMIT } from '@/lib/instrument-round';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { pieceRecords, type PieceRecord, type PieceWorkspace, type RecordPiece } from '@/lib/record-pieces';
import type { AiSettings, Draft, PhilosophicalLink, Question, WorkMark } from '@/lib/types';
import { useRoomFindings } from '@/lib/use-room-findings';

/** What a page hands over so the Bridge can open on one of its items. */
export interface BridgePage {
  uid: string; offline: boolean; reviewMode: boolean; workspace: PieceWorkspace; links: readonly PhilosophicalLink[]; aiSettings?: AiSettings;
  onUpdateInquiry: (question: Question) => void | Promise<unknown>;
  onUpdateWork: (work: Draft) => void | Promise<unknown>;
  onCreateLink: (link: Partial<PhilosophicalLink>, options: { creationMethod: string; rethrow: boolean }) => void | Promise<unknown>;
}
/** A Work open in the editor: what it says right now, saved or not, and the editor's own way of saving a note on it. */
export interface OpenWork { work: Draft; selected?: string; saveMark: (mark: WorkMark) => Promise<unknown> }

/** A second press in the same place, before the eye has caught up, isn't meant for whatever has just appeared there. */
const AGAIN = 700;
function useFirstPress() {
  const first = useRef<{ at: number; x: number; y: number; on: Element | null; said: string } | null>(null);
  const control = (event: MouseEvent) => (event.target as Element).closest('button, summary, a, select, input, textarea, label');
  const stray = (event: MouseEvent) => {
    const last = first.current, on = control(event);
    return Boolean(last && Date.now() - last.at < AGAIN && Math.hypot(event.clientX - last.x, event.clientY - last.y) < 24 && on && (on !== last.on || (on.textContent ?? '') !== last.said));
  };
  const stop = (event: MouseEvent) => { if (stray(event)) { event.preventDefault(); event.stopPropagation(); } };
  return {
    onPointerDownCapture: stop, onMouseDownCapture: stop,
    onClickCapture: (event: MouseEvent) => {
      // The keyboard also clicks, but with no presses counted.
      if (!event.detail) return;
      if (stray(event)) { stop(event); return; }
      const on = control(event);
      if (on?.matches('button, summary')) first.current = { at: Date.now(), x: event.clientX, y: event.clientY, on, said: on.textContent ?? '' };
    },
    // The sheet can shrink under a double press. The second one isn't a wish to leave.
    onPointerDownOutside: (event: { preventDefault: () => void }) => { if (first.current && Date.now() - first.current.at < AGAIN) event.preventDefault(); },
  };
}

/** The Bridge over whatever page it was opened from: the Thinking Room, a Work, an Inquiry or a Concept. */
export function BridgeSheet({ room, workspace, links, startWith, openWork, aiSettings, reviewMode, onUpdateInquiry, onUpdateWork, onCreateLink, onClose, returnTo }: Omit<BridgePage, 'uid' | 'offline'> & {
  room: Pick<ReturnType<typeof useRoomFindings>, 'findings' | 'loading' | 'error' | 'keep'>;
  /** Opens on this saved item, with no choosing first. */
  startWith?: string;
  openWork?: OpenWork;
  onClose: () => void;
  /** Where the keyboard goes once the sheet is closed. */
  returnTo: () => HTMLElement | null | undefined;
}) {
  const workspaceKey = useContext(NoesisWorkspaceKeyContext), firstPress = useFirstPress();
  const { positions, inquiries, media, concepts, practices, works } = workspace;
  const open = openWork?.work;
  // The paragraphs of a Work are pieces here, so a round can start from one.
  const passages = useMemo(() => Object.fromEntries((works ?? []).map((item) => [item.id, workPassages(open?.id === item.id ? open : item)])), [works, open]);
  const records = useMemo(() => {
    const found = pieceRecords({ positions, inquiries, media, concepts, practices, works });
    const written = (id: string, start: number) => (passages[id] ?? []).map((text, index): RecordPiece => ({ id: `passage-${start + index}`, role: 'passage', text }));
    return [...found.map((record) => record.type === 'work' ? { ...record, pieces: [...record.pieces, ...written(record.id, record.pieces.length)] } : record),
      ...(works ?? []).filter((item) => passages[item.id]?.length && !found.some((record) => record.key === `work:${item.id}`)).map((item): PieceRecord => ({ key: `work:${item.id}`, type: 'work', id: item.id, title: item.title.trim() || 'Untitled', pieces: written(item.id, 0), linked: [] }))];
  }, [positions, inquiries, media, concepts, practices, works, passages]);
  // An item can be compared with something before anything is written on it.
  const bare = useMemo(() => [
    ...inquiries.map((item): PieceRecord => ({ key: `inquiry:${item.id}`, type: 'inquiry', id: item.id, title: item.text, pieces: [], linked: [] })),
    ...(works ?? []).map((item): PieceRecord => ({ key: `work:${item.id}`, type: 'work', id: item.id, title: item.title.trim() || 'Untitled', pieces: [], linked: [] })),
    ...(concepts ?? []).map((item): PieceRecord => ({ key: `concept:${item.id}`, type: 'concept', id: item.id, title: item.name, pieces: [], linked: [] })),
  ].filter((item) => !records.some((record) => record.key === item.key)), [inquiries, works, concepts, records]);
  const openings = useMemo(() => Object.fromEntries([
    ...positions.map((item) => [`position:${item.id}`, item.statement?.trim() || item.title]),
    ...inquiries.map((item) => [`inquiry:${item.id}`, item.text]),
    ...(concepts ?? []).map((item) => [`concept:${item.id}`, item.description?.trim() ? `${item.name}: ${item.description.trim()}` : item.name]),
  ]) as Record<string, string>, [positions, inquiries, concepts]);
  const conceptList = useMemo(() => (concepts ?? []).map(({ id, name, description }) => ({ id, name, description: description ?? '' })), [concepts]);

  const places = (round: BridgeRound): BridgePlaces | null => {
    const { source } = round;
    if (source?.type === 'work') {
      const work = open?.id === source.id ? open : works?.find((item) => item.id === source.id);
      const options = [...new Set([...(round.passage ? [round.passage] : []), ...(passages[source.id] ?? [])])];
      if (!work || !options.length) return null;
      return { list: [{ id: 'note', label: 'Also put it beside a passage in this Work', done: 'It’s in this Work’s Markup, beside your passage.',
        choose: { label: 'Which passage?', value: round.passage ?? '', options: options.map((text) => ({ value: text, label: text.length > 90 ? `${text.slice(0, 89)}…` : text })), pick: (passage) => ({ passage: passage || undefined }) } }],
      save: async (_, text) => {
        const mark = bridgeMark(round, round.passage!, text, new Date().toISOString());
        const saved = openWork && open?.id === work.id ? await openWork.saveMark(mark) : await onUpdateWork({ ...work, marks: withMark(work.marks, mark) });
        if (saved === null || saved === false) throw new Error('The Work could not be saved. Save it, then try again.');
      } };
    }
    if (source?.type === 'inquiry') {
      const list: BridgePlace[] = [
        ...(standing(round).length ? [{ id: 'explanation', label: 'Also add what held to this Inquiry’s possible answers', done: 'What held is with this Inquiry’s possible answers.' }] : []),
        { id: 'idea', label: `Also add it to this Inquiry’s history${round.design.trim() ? ' as something to try' : ''}`, done: 'It’s in this Inquiry’s history.' }];
      return { list, save: async (ids, text) => {
        const inquiry = inquiries.find((entry) => entry.id === source.id);
        if (!inquiry) throw new Error('This Inquiry is no longer available.');
        // dateUpdated goes back untouched: it is how the save knows nothing else changed meanwhile.
        if (await onUpdateInquiry({ ...inquiry, ...inquiryPatch(inquiry, round, ids, text, new Date().toISOString()) }) === false) throw new Error('The Inquiry could not be saved.');
      } };
    }
    if (source?.type === 'concept') {
      // Only the two that were compared, or the link would say something that never happened.
      const from = concepts?.find((item) => item.id === source.id), other = from && comparedWith(round, from), to = other ? conceptList.find((item) => item.id === other) : undefined;
      if (!from || !to) return null;
      return { list: [{ id: 'link', label: `Also link ${from.name} and ${to.name}, with where they part`, done: 'The two Concepts are linked.' }],
      save: async () => {
        const link = conceptLink(round, from, to);
        // Creating a link always makes a new one, so the same account is never added twice.
        if (links.some((entry) => entry.fromId === from.id && entry.toId === to.id && entry.note === link.note)) return;
        if (await onCreateLink(link, { creationMethod: 'bridge_round', rethrow: true }) === false) throw new Error('The link could not be saved.');
      } };
    }
    return null;
  };

  return <Dialog open onOpenChange={(now) => { if (!now) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" {...firstPress} onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The bridge</DialogTitle>
        <DialogDescription>What can I borrow from something I understand, and where does it stop applying?</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">Your earlier bridges could not be opened. {room.error}</p>}
      <BridgeBoard records={records} bare={bare} concepts={conceptList} openings={openings} passage={openWork?.selected?.slice(0, ROUND_TEXT_LIMIT)} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} places={places} aiSettings={aiSettings} reviewMode={reviewMode} startWith={startWith}
        storageKey={workspacePreferenceKey(workspaceKey, `bridge-round:${startWith ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

/** The same sheet on a page that has not already opened what was kept in the room. */
export function PageBridge({ uid, offline, ...props }: Omit<Parameters<typeof BridgeSheet>[0], 'room'> & Pick<BridgePage, 'uid' | 'offline'>) {
  return <BridgeSheet {...props} room={useRoomFindings(uid, offline)} />;
}
