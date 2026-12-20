'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { motionLevel } from '@/lib/motion';

/**
 * The Thinking Room, the walkable room of instruments, shown inside the app.
 * It is a static page served from /thinking-room/index.html on this origin. It
 * fills the whole content area: from where the page starts down to the bottom
 * of the window, between the sidebar and the right edge. The app sends it Day
 * or Night, the motion level and how much of its bottom the app's dock covers,
 * so the room lifts its own walking bar above the dock. Pulling the desk
 * drawers asks the app to open your records.
 */
export function ThinkingRoomFrame({ onOpenRecords }: { onOpenRecords?: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<CSSProperties | null>(null);
  const openRecords = useRef(onOpenRecords);
  openRecords.current = onOpenRecords;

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
      const top = Math.max(area.top, marker.getBoundingClientRect().top + window.scrollY - window.scrollY);
      setBox({ position: 'fixed', top, left: area.left, width: area.width, bottom: 0 });
    };
    place();
    const watch = new ResizeObserver(place);
    if (spot.current?.parentElement) watch.observe(spot.current.parentElement);
    window.addEventListener('resize', place);
    return () => { watch.disconnect(); window.removeEventListener('resize', place); };
  }, []);

  useEffect(() => {
    const send = () => {
      const target = frame.current?.contentWindow;
      if (!target) return;
      const root = document.documentElement;
      target.postMessage({ type: 'noesis-room:theme', night: root.classList.contains('dark'), motion: motionLevel(), bottomInset: dockCover() }, window.location.origin);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'noesis-room:ready') send();
      if (event.data?.type === 'noesis-room:open-records') openRecords.current?.();
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('resize', send);
    const watch = new MutationObserver(send);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-look', 'data-motion'] });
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
