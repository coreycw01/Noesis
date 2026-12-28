'use client';

import { useState } from 'react';
import { Panel } from '@/components/ui/panel';
import { IconButton } from '@/components/ui/button';
import { X } from 'lucide-react';
import { KEPT_AGAIN, ROOM_FINDING_KIND_LABELS, type RoomFinding } from '@/lib/room-findings';

/**
 * What you kept. One shelf for every finding the Thinking Room produced,
 * whatever game it came from, newest first. It is a holding place, not a
 * destination: a finding is placed from the record it belongs to, where the
 * person can see what it will stand beside.
 */
export function KeptFindings({ findings, loading, error, onLetGo }: {
  findings: RoomFinding[];
  loading: boolean;
  error: string;
  onLetGo: (finding: RoomFinding) => Promise<void>;
}) {
  const [busy, setBusy] = useState('');
  const [failed, setFailed] = useState('');

  if (loading) return <Panel title="What you kept" headingLevel="h2"><p role="status" className="text-sm text-muted-foreground">Opening what you kept…</p></Panel>;
  if (error) return <Panel title="What you kept" headingLevel="h2"><p role="alert" className="text-sm text-destructive">{error}</p></Panel>;
  if (!findings.length) {
    return <Panel title="What you kept" headingLevel="h2">
      <p className="text-sm text-muted-foreground">Nothing yet. When you write an answer on a card, you can keep it here as an assumption, a challenge, a boundary, an answer or a question, and place it on an inquiry later.</p>
    </Panel>;
  }

  return <Panel title="What you kept" headingLevel="h2">
    {failed && <p role="alert" className="pb-2 text-sm text-destructive">{failed}</p>}
    <ul className="noesis-kept">
      {findings.filter((finding) => !(finding.answers && finding.text.startsWith(KEPT_AGAIN))).map((finding) => <li key={finding.id} className="noesis-kept__item" data-kind={finding.kind}>
        <div className="min-w-0 flex-1">
          <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">
            {ROOM_FINDING_KIND_LABELS[finding.kind]}{finding.anchor ? ` · ${finding.anchor}` : ''}
          </p>
          <p className="break-words font-medium">{finding.text}</p>
          {finding.prompt && <p className="break-words text-sm text-muted-foreground">{finding.prompt}</p>}
          <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">{finding.game}</p>
        </div>
        <IconButton type="button" size="sm" label={`Let go of: ${finding.text}`} disabled={busy === finding.id} onClick={async () => {
          setBusy(finding.id);
          setFailed('');
          try { await onLetGo(finding); }
          catch (cause) { setFailed(cause instanceof Error ? cause.message : 'This finding could not be removed.'); }
          finally { setBusy(''); }
        }}><X className="size-3.5" aria-hidden="true" /></IconButton>
      </li>)}
    </ul>
  </Panel>;
}
