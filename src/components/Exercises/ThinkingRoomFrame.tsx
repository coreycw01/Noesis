'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { motionLevel } from '@/lib/motion';
import { ROOM_FINDING_KINDS, wallFindings, type RoomFinding, type RoomFindingKind } from '@/lib/room-findings';
import type { RoomFindingDraft } from '@/lib/use-room-findings';

/** A line this browser kept in the room before kept lines were saved to the workspace. */
export type RoomLocalLine = { text: string; at: number; game: string; prompt: string };

/**
 * The Thinking Room, the room of finished games, shown inside the app. It is
 * drawn in 3D where the frame is at least 900 px wide and flat below that.
 * It is a static page served from /thinking-room/index.html on this origin. It
 * fills the whole content area: from where the page starts down to the bottom
 * of the window, between the sidebar and the right edge. The app sends it Day
 * or Night, the motion level and how much of its bottom the app's dock covers,
 * so the room lifts its own walking bar above the dock. Pulling the desk
 * drawers asks the app to open your records, and the crucible, the ladder, the caliper,
 * the two chairs, the sieve, the loop, the fuse box, the bridge and the scale open as the app's own boards over the room, where each can reach Ask Noesis and your saved items.
 *
 * The note board on the room's wall shows the same findings as the shelf
 * under Your records: the app sends them in, and a line kept in the room is
 * saved here, through the same `keep` as the shelf's own. There is one place
 * a kept line lives.
 */
export function ThinkingRoomFrame({ onOpenRecords, onOpenCrucible, onOpenLadder, onOpenCaliper, onOpenChairs, onOpenSieve, onOpenLoop, onOpenFuse, onOpenBridge, onOpenScale, findings, onKeep, onLocalLines }: {
  onOpenRecords?: () => void;
  onOpenCrucible?: () => void;
  onOpenLadder?: () => void;
  onOpenCaliper?: () => void;
  onOpenChairs?: () => void;
  onOpenSieve?: () => void;
  onOpenLoop?: () => void;
  onOpenFuse?: () => void;
  onOpenBridge?: () => void;
  onOpenScale?: () => void;
  findings?: RoomFinding[];
  onKeep?: (draft: RoomFindingDraft) => Promise<void>;
  onLocalLines?: (lines: RoomLocalLine[]) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<CSSProperties | null>(null);
  const openRecords = useRef(onOpenRecords);
  openRecords.current = onOpenRecords;
  const openCrucible = useRef(onOpenCrucible);
  openCrucible.current = onOpenCrucible;
  const openLadder = useRef(onOpenLadder);
  openLadder.current = onOpenLadder;
  const openCaliper = useRef(onOpenCaliper);
  openCaliper.current = onOpenCaliper;
  const openChairs = useRef(onOpenChairs);
  openChairs.current = onOpenChairs;
  const openSieve = useRef(onOpenSieve);
  openSieve.current = onOpenSieve;
  const openLoop = useRef(onOpenLoop);
  openLoop.current = onOpenLoop;
  const openFuse = useRef(onOpenFuse);
  openFuse.current = onOpenFuse;
  const openBridge = useRef(onOpenBridge);
  openBridge.current = onOpenBridge;
  const openScale = useRef(onOpenScale);
  openScale.current = onOpenScale;
  const keep = useRef(onKeep);
  keep.current = onKeep;
  const localLines = useRef(onLocalLines);
  localLines.current = onLocalLines;
  const latest = useRef(findings);
  latest.current = findings;

  const sendFindings = () => {
    const target = frame.current?.contentWindow;
    if (!target || !latest.current) return;
    target.postMessage({
      type: 'noesis-room:findings',
      findings: wallFindings(latest.current).map((finding) => ({ text: finding.text, game: finding.game, at: Date.parse(finding.dateCreated || '') || 0 })),
    }, window.location.origin);
  };
  useEffect(sendFindings, [findings]);

  const dockCover = () => {
    let cover = 0;
    for (const dock of document.querySelectorAll<HTMLElement>('.noesis-loop, .noesis-mobile-nav')) {
      const rect = dock.getBoundingClientRect();
      if (rect.height && getComputedStyle(dock).display !== 'none') cover = Math.max(cover, window.innerHeight - rect.top);
    }
    return Math.max(0, Math.round(cover));
  };

  useLayoutEffect(() => {
    const place = () => {
      const marker = spot.current; if (!marker) return;
      const main = marker.closest('.noesis-app-main') as HTMLElement | null;
      const area = (main || marker).getBoundingClientRect();
      const page = marker.closest('.noesis-page') || marker;
      const top = Math.max(area.top, page.getBoundingClientRect().top);
      setBox({ position: 'fixed', top, left: area.left, width: area.width, bottom: 0 });
    };
    place();
    const watch = new ResizeObserver(place);
    // Anything above the room can change height as the page loads, and then the room has to move up or down.
    for (let part = spot.current?.parentElement; part; part = part.classList.contains('noesis-app-main') ? null : part.parentElement) for (const beside of part.children) watch.observe(beside);
    window.addEventListener('resize', place);
    return () => { watch.disconnect(); window.removeEventListener('resize', place); };
  }, []);

  useEffect(() => {
    const send = () => {
      const target = frame.current?.contentWindow;
      if (!target) return;
      const root = document.documentElement;
      target.postMessage({ type: 'noesis-room:theme', night: root.classList.contains('dark'), motion: motionLevel(), characters: root.dataset.characters, bottomInset: dockCover() }, window.location.origin);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data;
      if (data?.type === 'noesis-room:ready') {
        send(); sendFindings();
      }
      if (data?.type === 'noesis-room:local' && Array.isArray(data.lines)) {
        localLines.current?.(data.lines.filter((line: unknown): line is RoomLocalLine =>
          !!line && typeof (line as RoomLocalLine).text === 'string' && (line as RoomLocalLine).text.trim() !== ''
          && typeof (line as RoomLocalLine).game === 'string' && typeof (line as RoomLocalLine).prompt === 'string'));
      }
      if (data?.type === 'noesis-room:open-records') openRecords.current?.();
      if (data?.type === 'noesis-room:open-crucible') openCrucible.current?.();
      if (data?.type === 'noesis-room:open-ladder') openLadder.current?.();
      if (data?.type === 'noesis-room:open-caliper') openCaliper.current?.();
      if (data?.type === 'noesis-room:open-chairs') openChairs.current?.();
      if (data?.type === 'noesis-room:open-sieve') openSieve.current?.();
      if (data?.type === 'noesis-room:open-loop') openLoop.current?.();
      if (data?.type === 'noesis-room:open-fuse') openFuse.current?.();
      if (data?.type === 'noesis-room:open-bridge') openBridge.current?.();
      if (data?.type === 'noesis-room:open-scale') openScale.current?.();
      if (data?.type === 'noesis-room:keep' && keep.current && typeof data.text === 'string' && data.text.trim()) {
        const kind: RoomFindingKind = (ROOM_FINDING_KINDS as readonly string[]).includes(data.kind) ? data.kind : 'answer';
        const reply = (ok: boolean, error?: string) => frame.current?.contentWindow?.postMessage({ type: 'noesis-room:kept', ok, error }, window.location.origin);
        keep.current({ kind, text: String(data.text).slice(0, 1000), prompt: String(data.prompt || '').slice(0, 500), game: String(data.game || 'The Thinking Room').slice(0, 120) })
          .then(() => reply(true), (cause: unknown) => reply(false, cause instanceof Error ? cause.message : undefined));
      }
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('resize', send);
    const watch = new MutationObserver(send);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-look', 'data-motion', 'data-characters'] });
    const late = window.setTimeout(send, 600);
    send();
    return () => { window.removeEventListener('message', onMessage); window.removeEventListener('resize', send); watch.disconnect(); window.clearTimeout(late); };
  }, []);

  return (
    <div ref={spot} className="noesis-room-spot">
      <div className="noesis-room-frame" style={box || undefined}>
        <iframe ref={frame} src="/thinking-room/index.html" title="The Thinking Room" className="noesis-room-frame__view" />
      </div>
    </div>
  );
}
