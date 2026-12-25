'use client';

import { useMemo, useState } from 'react';
import { Panel } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { KeepFinding } from '@/components/Exercises/KeepFinding';
import { readBrowserPreference, writeBrowserPreference } from '@/lib/browser-preferences';
import type { RoomFinding } from '@/lib/room-findings';
import type { RoomFindingDraft } from '@/lib/use-room-findings';
import type { RoomLocalLine } from '@/components/Exercises/ThinkingRoomFrame';

const SETTLED_KEY = 'noesis:room-lines-settled';
const lineKey = (line: RoomLocalLine) => `${line.at}:${line.text.trim()}`;

/**
 * Lines kept in the Thinking Room before kept lines were saved to the
 * workspace. They are still in this browser, and only in it: they never
 * reached the shelf, other devices, or an inquiry. This offers each one to the
 * shelf with the same choice the shelf asks for — what kind of finding it is —
 * so none is filed under a kind the person did not pick.
 *
 * Nothing is deleted. A line moved here stays in the browser too, and
 * "Leave them" only stops asking; the lines are still where they were.
 */
export function RoomLinesToMove({ lines, findings, onKeep }: {
  lines: RoomLocalLine[];
  findings: RoomFinding[];
  onKeep: (draft: RoomFindingDraft) => Promise<void>;
}) {
  const [settled, setSettled] = useState<string[]>(() => {
    try { return JSON.parse(readBrowserPreference(SETTLED_KEY) || '[]'); } catch { return []; }
  });
  const settle = (keys: string[]) => {
    const next = [...new Set([...settled, ...keys])];
    setSettled(next);
    writeBrowserPreference(SETTLED_KEY, JSON.stringify(next));
  };
  const onShelf = useMemo(() => new Set(findings.map((finding) => finding.text.trim())), [findings]);
  const waiting = lines.filter((line) => !settled.includes(lineKey(line)) && !onShelf.has(line.text.trim()));
  if (!waiting.length) return null;

  return <Panel title="Kept in this browser" headingLevel="h2">
    <p className="text-sm text-muted-foreground">
      {waiting.length === 1 ? 'This line was' : `These ${waiting.length} lines were`} kept in the room on this device before kept lines were saved to your workspace,
      so {waiting.length === 1 ? 'it is' : 'they are'} not on your shelf or your other devices yet. Name each one to move it.
    </p>
    <ul className="mt-3 grid gap-4">
      {waiting.map((line) => <li key={lineKey(line)} className="grid gap-2 border-t border-border pt-3">
        <p className="noesis-eyebrow noesis-eyebrow--sm text-muted-foreground">{line.game}</p>
        <p className="break-words font-medium">{line.text}</p>
        <KeepFinding text={line.text} prompt={line.prompt} game={line.game}
          onKeep={async (draft) => { await onKeep(draft); settle([lineKey(line)]); }} />
      </li>)}
    </ul>
    <Button type="button" variant="ghost" className="mt-3 min-h-11" onClick={() => settle(waiting.map(lineKey))}>
      Leave them in this browser
    </Button>
  </Panel>;
}
