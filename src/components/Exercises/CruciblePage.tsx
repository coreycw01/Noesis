'use client';

import Link from 'next/link';
import { useContext, useMemo, useState } from 'react';
import { Crucible } from '@/components/Exercises/Crucible';
import { CrucibleBoard } from '@/components/Exercises/CrucibleBoard';
import { PageHeader } from '@/components/shared/PageHeader';
import { WorkspaceTabs } from '@/components/shared/WorkspaceTabs';
import { Button } from '@/components/ui/button';
import { workspacePreferenceKey } from '@/lib/browser-preferences';
import type { PositionBlank } from '@/lib/field-games';
import { NoesisWorkspaceKeyContext } from '@/lib/noesis-route-context';
import { viewToPath } from '@/lib/noesis-routes';
import { pieceRecords, type PieceWorkspace } from '@/lib/record-pieces';
import { useRoomFindings } from '@/lib/use-room-findings';
import type { AiSettings, VaultEntry } from '@/lib/types';

/**
 * A Position's Crucible has two jobs. Find the test: the same board as the
 * Thinking Room, opened on this Position's own grounds. Rewrite the claim: the
 * five heats, unchanged, for when something has come back and it has to change.
 */
export function CruciblePage({ uid, offline, reviewMode, positionId, position, workspace, aiSettings, onSavePosition }: {
  uid: string; offline: boolean; reviewMode: boolean; positionId: string; position?: VaultEntry;
  workspace: PieceWorkspace; aiSettings?: AiSettings;
  onSavePosition: (positionId: string, text: string, blank?: PositionBlank) => Promise<void>;
}) {
  const [tab, setTab] = useState<'test' | 'rewrite'>('test');
  const room = useRoomFindings(uid, offline);
  const workspaceKey = useContext(NoesisWorkspaceKeyContext);
  const { positions, inquiries, media, concepts, practices, works } = workspace;
  const records = useMemo(() => pieceRecords({ positions, inquiries, media, concepts, practices, works }), [positions, inquiries, media, concepts, practices, works]);
  const startWith = `position:${positionId}`;
  if (!position?.statement?.trim() || !records.some((record) => record.key === startWith)) {
    return <Crucible uid={uid} offline={offline} reviewMode={reviewMode} positionId={positionId} position={position} />;
  }
  return <>
    <WorkspaceTabs value={tab} onChange={setTab} label="Crucible" items={[{ id: 'test', label: 'Find the test' }, { id: 'rewrite', label: 'Rewrite the claim' }]} />
    {tab === 'rewrite' ? <Crucible uid={uid} offline={offline} reviewMode={reviewMode} positionId={positionId} position={position} />
      : <div className="noesis-page noesis-gutter pt-4">
        <PageHeader title="Crucible" mobileDescription description="What would make you revise this?" />
        <div className="pb-4"><Button variant="outline" asChild><Link href={viewToPath('vault', { reviewMode, positionId })}>Back to Claim</Link></Button></div>
        {room.error && <p role="alert" className="pb-3 text-sm text-destructive">Your earlier tests could not be opened. {room.error}</p>}
        <CrucibleBoard records={records} findings={room.findings} findingsLoading={room.loading} onKeep={room.keep} onSavePosition={onSavePosition}
          criterionFor={(id) => positions.find((item) => item.id === id)?.falsification} aiSettings={aiSettings} reviewMode={reviewMode} startWith={startWith} onRewrite={() => setTab('rewrite')}
          storageKey={workspacePreferenceKey(workspaceKey, `crucible-round:${startWith}`)} />
      </div>}
  </>;
}
