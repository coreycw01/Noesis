'use client';

import { useContext, useMemo, useRef, useState } from 'react';
import { Filter } from 'lucide-react';
import { SieveBoard } from '@/components/Exercises/SieveBoard';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { completedPracticeResult } from '@/lib/practice-state';
import { pieceRecords, type PieceRecord, type PieceWorkspace } from '@/lib/record-pieces';
import type { RoomFinding } from '@/lib/room-findings';
import { CAME, cameOf, dayFrom, dayWords, numbersGiven, positionPatch, readSieve, SIEVE_GAME, sieveDue, waitingSieveFor, type SieveFacts } from '@/lib/sieve-round';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { AiSettings, VaultEntry } from '@/lib/types';
import { normalizePositionConfidence } from '@/lib/workflow-integrity';

/** What a page hands over so the Sieve can open on one of its items. */
export interface SievePage { uid: string; offline: boolean; reviewMode: boolean; workspace: PieceWorkspace; aiSettings?: AiSettings; onUpdatePosition: (position: VaultEntry) => void | Promise<unknown> }

/** The Sieve over whatever page it was opened from: the Thinking Room, a Position or an Experiment. */
export function SieveSheet({ room, workspace, startWith, aiSettings, reviewMode, onUpdatePosition, onClose, returnTo }: Pick<SievePage, 'workspace' | 'reviewMode' | 'aiSettings' | 'onUpdatePosition'> & {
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
  // An item can be weighed before anything else is written on it.
  const bare = useMemo(() => [...positions.map((item): PieceRecord => ({ key: `position:${item.id}`, type: 'position', id: item.id, title: item.title.trim() || 'Untitled', pieces: [], linked: [] })),
    ...(practices ?? []).map((item): PieceRecord => ({ key: `practice:${item.id}`, type: 'practice', id: item.id, title: item.title.trim() || 'Untitled', pieces: [], linked: [] }))]
    .filter((item) => !records.some((record) => record.key === item.key)), [positions, practices, records]);
  const facts = useMemo(() => Object.fromEntries<SieveFacts>([
    ...positions.map((item): [string, SieveFacts] => [`position:${item.id}`, { claim: item.statement?.trim() || item.title, confidence: normalizePositionConfidence(item.confidence), reason: item.confidenceReasoning?.trim(), grounds: [...item.evidenceFor ?? [], ...item.evidenceAgainst ?? []] }]),
    ...(practices ?? []).filter((item) => item.type === 'experiment').map((item): [string, SieveFacts] => { const done = completedPracticeResult(item, false); return [`practice:${item.id}`, { claim: item.hypothesis?.trim(), counts: item.expectedOutcome?.trim(), by: item.endDate?.slice(0, 10), result: done?.observation }]; }),
  ]), [positions, practices]);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent className="noesis-forge-sheet max-w-5xl" onCloseAutoFocus={(event) => { event.preventDefault(); returnTo()?.focus(); }}>
      <DialogHeader>
        <DialogTitle className="font-headline text-2xl">The sieve</DialogTitle>
        <DialogDescription>How sure should I be?</DialogDescription>
      </DialogHeader>
      {room.error && <p role="alert" className="text-sm text-destructive">Your sealed forecasts could not be opened. {room.error}</p>}
      <SieveBoard records={records} bare={bare} facts={facts} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} aiSettings={aiSettings} reviewMode={reviewMode} startWith={startWith}
        onSavePosition={async (round, text, withGrounds) => {
          const position = positions.find((entry) => entry.id === round.source?.id);
          if (!position) throw new Error('This Position is no longer available.');
          if (await onUpdatePosition({ ...position, ...positionPatch(position, round, text, withGrounds, new Date().toISOString().slice(0, 10)) }) === false) throw new Error('The Position could not be saved. Your round is still kept.');
        }}
        storageKey={workspacePreferenceKey(workspaceKey, `sieve-round:${startWith ?? 'room'}`)} />
    </DialogContent>
  </Dialog>;
}

function OpenedSieve({ page, startWith, onClose, returnTo }: { page: SievePage; startWith: string; onClose: () => void; returnTo: () => HTMLElement | null | undefined }) {
  return <SieveSheet {...page} room={useRoomFindings(page.uid, page.offline)} startWith={startWith} onClose={onClose} returnTo={returnTo} />;
}

/** The way in from a Position: fresh evidence, then how sure you are now. */
export function PositionSieve({ page, positionId }: { page: SievePage; positionId: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return <><Button ref={button} type="button" variant="secondary" size="sm" className="min-h-9 rounded-full" onClick={() => setOpen(true)}><Filter aria-hidden="true" /> Sift new evidence</Button>
    {open && <OpenedSieve page={page} startWith={`position:${positionId}`} onClose={() => setOpen(false)} returnTo={() => button.current} />}</>;
}

/** The forecast for one Experiment: the newest still sealed, or the newest opened. */
export function experimentForecast(findings: readonly RoomFinding[], practiceId: string): { kept: RoomFinding; words: string } | null {
  const source = { type: 'practice' as const, id: practiceId };
  const waiting = waitingSieveFor(findings, source)[0];
  if (waiting) { const day = sieveDue(findings, waiting); return { kept: waiting, words: day <= dayFrom(0) ? 'Your forecast is ready to open.' : `Your forecast is sealed until ${dayWords(day)}.` }; }
  const opened = findings.find((finding) => finding.game === SIEVE_GAME && finding.source?.type === 'practice' && finding.source.id === practiceId && cameOf(findings, finding));
  const round = opened && readSieve(opened.round);
  return opened && round ? { kept: opened, words: `You said ${numbersGiven(round).join('%, then ')}%. ${CAME[cameOf(findings, opened)!]}.` } : null;
}

/** On an Experiment, the forecast sits beside the prediction and the result. */
export function ExperimentSieve({ page, practiceId }: { page: SievePage; practiceId: string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const room = useRoomFindings(page.uid, page.offline);
  const forecast = experimentForecast(room.findings, practiceId);
  const practice = page.workspace.practices?.find((item) => item.id === practiceId);
  const finished = Boolean(practice && completedPracticeResult(practice, false));
  return <div className="noesis-sieve-strip"><p>{forecast ? forecast.words : finished ? 'This result is already in. You can forecast the next run.' : 'How sure are you of this prediction?'}</p>
    <Button ref={button} id="experiment-sieve" type="button" variant="secondary" size="sm" className="min-h-11" onClick={() => setOpen(true)}>{!forecast ? 'Seal a forecast' : 'Open the sieve'}</Button>
    {open && <SieveSheet {...page} room={room} startWith={`practice:${practiceId}`} onClose={() => setOpen(false)} returnTo={() => button.current} />}</div>;
}
