'use client';

import { useCallback, useEffect, useRef, useState, type DragEvent as ReactDragEvent, type PointerEvent as ReactPointerEvent } from 'react';

export type PieceDrag = { id: string; over: string | null };

/**
 * Picking up a piece of your own writing and putting it somewhere. Pointer
 * events rather than the browser's drag and drop, which touch screens do not
 * have. A piece is dropped on the nearest element marked `data-drop`.
 *
 * Dragging is one way to make the move, never the only one: every piece that
 * uses this also has buttons that do the same thing.
 *
 * What follows the pointer is a copy, above everything, so a panel's edge
 * cannot hide it; the piece itself stays put, faded, until it is dropped.
 */
export function usePieceDrag(onDrop: (id: string, zone: string) => void, accepts: (id: string, zone: string) => boolean) {
  const [drag, setDrag] = useState<PieceDrag | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  const takes = useRef(accepts);
  takes.current = accepts;
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const start = useCallback((id: string) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button, a, input, textarea, select')) return;
    // A finger on the text scrolls the page; only the grip lifts the piece.
    if (event.pointerType !== 'mouse' && !(event.target as HTMLElement).closest('[data-grip]')) return;
    stop.current?.();
    const { clientX, clientY, pointerId } = event;
    // Near an edge the page follows the piece, so nothing is out of reach.
    let box: HTMLElement | null = event.currentTarget.parentElement;
    while (box && (box.matches('.noesis-forge__tray') || !(box.scrollHeight > box.clientHeight && /auto|scroll/.test(getComputedStyle(box).overflowY)))) box = box.parentElement;
    const scroller = box ?? document.scrollingElement!;
    const source = event.currentTarget;
    let copy: HTMLElement | null = null;
    const lift = () => {
      const from = source.getBoundingClientRect();
      copy = document.createElement('div');
      copy.className = 'noesis-forge noesis-forge__carry';
      copy.setAttribute('aria-hidden', 'true');
      copy.inert = true;
      Object.assign(copy.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${source.offsetWidth}px` });
      const face = source.cloneNode(true) as HTMLElement;
      face.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'));
      copy.append(face);
      document.body.append(copy);
    };
    let at = { x: clientX, y: clientY };
    let frame = 0;
    let live = false;
    let zone: string | null = null;
    let since = 0;
    const show = () => {
      const under = document.elementFromPoint(at.x, at.y)?.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null;
      const found = under && takes.current(id, under) ? under : null;
      if (found !== zone) since = performance.now();
      zone = found;
      if (copy) copy.style.transform = `translate(${at.x - clientX}px, ${at.y - clientY}px) rotate(-1.5deg)`;
      setDrag((now) => now?.id === id && now.over === zone ? now : { id, over: zone });
    };
    const follow = () => {
      const top = box ? box.getBoundingClientRect().top : 0;
const floor = document.elementFromPoint(window.innerWidth / 2, window.innerHeight - 4)?.closest('nav')?.getBoundingClientRect().top ?? window.innerHeight;
      const bottom = Math.min(floor, box ? box.getBoundingClientRect().bottom : window.innerHeight);
      // Nothing to reach past the last place it can go.
      const places = [...document.querySelectorAll<HTMLElement>('[data-drop]')].filter((node) => takes.current(id, node.dataset.drop!)).map((node) => node.getBoundingClientRect());
      const more = { up: places.some((place) => place.top < top + 8), down: places.some((place) => place.bottom > bottom - 8) };
      // Only towards the edge it is being carried to, faster the closer it
      // gets. Over somewhere it can be put down, the page holds still first.
      const reach = 90;
      const up = more.up && at.y < clientY ? Math.max(0, top + reach - at.y) : 0;
      const down = more.down && at.y > clientY ? Math.max(0, at.y - bottom + reach) : 0;
      const by = zone && performance.now() - since < 900 ? 0 : Math.round((Math.min(down, reach) - Math.min(up, reach)) / reach * 9);
      if (by) { scroller.scrollTop += by; show(); }
      frame = requestAnimationFrame(follow);
    };
    const move = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      at = { x: next.clientX, y: next.clientY };
      if (!live && Math.hypot(at.x - clientX, at.y - clientY) < 6) return;
      if (!live) { live = true; lift(); frame = requestAnimationFrame(follow); }
      next.preventDefault();
      show();
    };
    const end = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return;
      stop.current?.();
      if (live && zone && next.type === 'pointerup') drop.current(id, zone);
    };
    const key = (next: KeyboardEvent) => {
      if (next.key !== 'Escape' || !live) return;
      next.preventDefault(); next.stopPropagation(); stop.current?.();
    };
    stop.current = () => {
      cancelAnimationFrame(frame);
      copy?.remove();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('keydown', key, true);
      stop.current = null;
      setDrag(null);
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('keydown', key, true);
  }, []);

  const piece = (id: string) => ({
    onPointerDown: start(id),
    onDragStart: (event: ReactDragEvent) => event.preventDefault(),
    'data-lifted': drag?.id === id || undefined,
  });
  const zone = (id: string) => ({ 'data-drop': id, 'data-over': drag?.over === id || undefined, 'data-ready': drag && accepts(drag.id, id) ? true : undefined });
  return { piece, zone, dragging: drag !== null };
}
