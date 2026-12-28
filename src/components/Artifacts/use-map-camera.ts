'use client';

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import type { MapView } from '@/lib/artifact-map-fit';
import { motionResponds } from '@/lib/motion';

type Point = { x: number; y: number };
const SETTLE_MS = 140;

/* The Artifact map's camera: wheel, pinch, drag and glide. `view` is where it
   is now; `rest` is where it last came to a stop, which is when names are laid
   out again and the panel looks at what is in front of it. */
export function useMapCamera({ field, width, height, min, max, onHandle, leaveWheel }: {
  field: RefObject<HTMLDivElement | null>;
  width: number; height: number; min: number; max: number;
  /** The person took hold of the map, so it stops following what was picked. */
  onHandle: () => void;
  /** Whether the page should scroll instead of the map zooming, for a map that stands in a page. */
  leaveWheel?: (delta: number, view: MapView) => boolean;
}) {
  const [view, setView] = useState<MapView>();
  const [rest, setRest] = useState<MapView>();
  const pointers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const velocity = useRef({ x: 0, y: 0, at: 0 });
  const goal = useRef<MapView | null>(null);
  const frame = useRef(0);
  // Two moves can arrive before one is drawn, so each starts from the latest view.
  const live = useRef<MapView>(undefined);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    if (!view) return;
    // A long drag reaches new ground before it stops: that is a rest too.
    if (rest && rest.zoom === view.zoom && Math.hypot(view.x - rest.x, view.y - rest.y) * view.zoom > width * 0.4) { setRest(view); return; }
    const timer = window.setTimeout(() => setRest(view), SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [view, rest, width]);

  function jump(next: MapView) {
    cancelAnimationFrame(frame.current);
    goal.current = null;
    live.current = next;
    setView(next);
  }

  /* Position and zoom ease together, zoom in log space so a big jump feels as
     even as a small one. Hover-only and Off motion settings jump straight there. */
  function glideTo(next: MapView) {
    if (!live.current || !motionResponds()) { jump(next); setRest(next); return; }
    cancelAnimationFrame(frame.current);
    goal.current = next;
    let last = performance.now();
    let current = live.current;
    const step = (now: number) => {
      const ease = 1 - Math.exp(-Math.min(64, now - last) / 1000 * 7.5);
      last = now;
      const zoom = Math.exp(Math.log(current.zoom) + (Math.log(next.zoom) - Math.log(current.zoom)) * ease);
      current = { x: current.x + (next.x - current.x) * ease, y: current.y + (next.y - current.y) * ease, zoom };
      if (Math.abs(Math.log(zoom / next.zoom)) < 0.002 && Math.hypot((current.x - next.x) * zoom, (current.y - next.y) * zoom) < 0.4) { jump(next); return; }
      live.current = current;
      setView(current);
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  function zoomAt(factor: number, x = width / 2, y = height / 2, dx = 0, dy = 0, glide = false) {
    const current = glide && goal.current ? goal.current : live.current;
    if (!current) return;
    onHandle();
    const zoom = Math.max(min, Math.min(max, current.zoom * factor));
    const next = {
      x: current.x + (x - width / 2) * (1 / current.zoom - 1 / zoom) - dx / zoom,
      y: current.y + (y - height / 2) * (1 / current.zoom - 1 / zoom) - dy / zoom,
      zoom,
    };
    if (glide) glideTo(next); else jump(next);
  }

  useEffect(() => {
    const element = field.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && live.current && leaveWheel?.(event.deltaY, live.current)) return;
      event.preventDefault();
      const { left, top } = element.getBoundingClientRect();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
      zoomAt(Math.exp(-delta * (event.ctrlKey ? 0.01 : 0.0015)), event.clientX - left, event.clientY - top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  });

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.button !== 0) return;
      if (!pointers.current.size) { dragged.current = false; velocity.current = { x: 0, y: 0, at: performance.now() }; }
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.current.size === 2) dragged.current = true;
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const previous = pointers.current.get(event.pointerId);
      if (!previous) return;
      const dx = event.clientX - previous.x, dy = event.clientY - previous.y;
      if (!dragged.current && Math.abs(dx) + Math.abs(dy) < 4) return;
      dragged.current = true;
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
      const next = { x: event.clientX, y: event.clientY };
      pointers.current.set(event.pointerId, next);
      const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
      if (!other) {
        const now = performance.now(), dt = Math.max(8, now - velocity.current.at);
        velocity.current = { x: velocity.current.x * 0.6 + dx / dt * 0.4, y: velocity.current.y * 0.6 + dy / dt * 0.4, at: now };
        zoomAt(1, undefined, undefined, dx, dy);
        return;
      }
      const { left, top } = event.currentTarget.getBoundingClientRect();
      const distance = Math.hypot(previous.x - other.x, previous.y - other.y);
      zoomAt(distance > 0 ? Math.hypot(next.x - other.x, next.y - other.y) / distance : 1,
        (previous.x + other.x) / 2 - left, (previous.y + other.y) / 2 - top, dx / 2, dy / 2);
    },
    /* Let go mid-drag and the sky keeps drifting a little before it settles. */
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const wasLast = pointers.current.size === 1 && pointers.current.has(event.pointerId);
      pointers.current.delete(event.pointerId);
      const { x, y, at } = velocity.current;
      const from = live.current;
      if (!from || !wasLast || !dragged.current || performance.now() - at > 90 || Math.hypot(x, y) < 0.25 || !motionResponds()) return;
      glideTo({ x: from.x - x * 260 / from.zoom, y: from.y - y * 260 / from.zoom, zoom: from.zoom });
    },
    onPointerCancel(event: PointerEvent<HTMLDivElement>) { pointers.current.delete(event.pointerId); },
    onPointerLeave(event: PointerEvent<HTMLDivElement>) {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) pointers.current.delete(event.pointerId);
    },
    /* The end of a drag is not a click on whatever was under it. */
    onClickCapture(event: MouseEvent<HTMLDivElement>) {
      if (dragged.current && event.detail > 0) { event.preventDefault(); event.stopPropagation(); }
    },
  };

  return { view, rest: rest ?? view, glideTo, jump, zoomAt, handlers };
}
