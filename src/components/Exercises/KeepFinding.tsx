'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  ROOM_FINDING_KINDS, ROOM_FINDING_KIND_HINTS, ROOM_FINDING_KIND_LABELS, ROOM_FINDING_TEXT_LIMIT,
  type RoomFindingKind,
} from '@/lib/room-findings';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

/**
 * Keeping an answer that would otherwise stay in the round.
 *
 * It asks one thing: what kind of finding this is. Nothing else, because a
 * finding has no destination yet — naming it is how it becomes findable later,
 * when there is an inquiry or a claim for it to stand beside.
 */
export function KeepFinding({ text, prompt, game, source, onKeep }: {
  text: string;
  prompt: string;
  game: string;
  source?: RoomFindingDraft['source'];
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
}) {
  const [kind, setKind] = useState<RoomFindingKind | null>(null);
  const [status, setStatus] = useState<'choosing' | 'saving' | 'kept'>('choosing');
  const [error, setError] = useState('');
  const line = text.trim().slice(0, ROOM_FINDING_TEXT_LIMIT);

  if (!line) return null;

  if (status === 'kept') {
    return <p role="status" className="noesis-keep noesis-keep--kept">
      <Check className="size-4 shrink-0" aria-hidden="true" />
      Kept as {kind ? ROOM_FINDING_KIND_LABELS[kind].replace(/^An? /, '').toLowerCase() : 'a finding'}. You can place it on an inquiry from Your records.
    </p>;
  }

  return <div className="noesis-keep">
    <p className="noesis-eyebrow text-muted-foreground">Keep this answer</p>
    <p className="text-sm text-muted-foreground">Name what it is, and it stays in your workspace instead of in this round.</p>
    <div className="noesis-keep__kinds" role="group" aria-label="What kind of finding is this?">
      {ROOM_FINDING_KINDS.map((value) => (
        <Button key={value} type="button" size="sm" variant={kind === value ? 'default' : 'outline'} aria-pressed={kind === value}
          title={ROOM_FINDING_KIND_HINTS[value]} onClick={() => setKind(value)}>
          {ROOM_FINDING_KIND_LABELS[value]}
        </Button>
      ))}
    </div>
    {kind && <p className="text-sm text-muted-foreground">{ROOM_FINDING_KIND_HINTS[kind]}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="button" className="w-fit" disabled={!kind || status === 'saving'} onClick={async () => {
      if (!kind) return;
      setStatus('saving');
      setError('');
      try {
        await onKeep({ kind, text: line, prompt, game, source });
        setStatus('kept');
      } catch (cause) {
        setStatus('choosing');
        setError(cause instanceof Error ? cause.message : 'This answer could not be kept.');
      }
    }}>{status === 'saving' ? 'Keeping…' : 'Keep it'}</Button>
  </div>;
}
