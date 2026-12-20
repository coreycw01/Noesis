'use client';

import { useEffect, useRef } from 'react';
import { motionLevel } from '@/lib/motion';

/**
 * The Thinking Room, the walkable room of instruments, shown inside the app.
 * It is a static page served from /thinking-room/index.html on this origin. The app
 * sends it Day or Night and calm motion; the room keeps its own lines in this
 * browser, as it does on its own.
 */
export function ThinkingRoomFrame() {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const send = () => {
      const target = frame.current?.contentWindow;
      if (!target) return;
      const root = document.documentElement;
      target.postMessage({ type: 'noesis-room:theme', night: root.classList.contains('dark'), motion: motionLevel() }, window.location.origin);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'noesis-room:ready') send();
    };
    window.addEventListener('message', onMessage);
    const watch = new MutationObserver(send);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-look', 'data-motion'] });
    send();
    return () => { window.removeEventListener('message', onMessage); watch.disconnect(); };
  }, []);

  return (
    <div className="noesis-room-frame">
      <iframe ref={frame} src="/thinking-room/index.html" title="The Thinking Room" className="noesis-room-frame__view" />
    </div>
  );
}
