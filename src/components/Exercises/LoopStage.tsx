'use client';

import { useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';

/* The belt in the packing room. Each stop is a card, and the belt runs under them in order. */

export interface Stop { id: string; body: ReactNode; props?: HTMLAttributes<HTMLLIElement> & Record<`data-${string}`, unknown> }
type Point = { x: number; y: number };
interface Track { width: number; height: number; path: string; links: Point[][]; mids: (Point & { turn: number; at: number })[]; length: number }

/** Where a stop stands: down the right side, then back up the left. */
const seat = (index: number, count: number) => {
  const rows = Math.max(1, Math.ceil(count / 2));
  return index === 0 ? { column: 1, row: 1 } : index <= rows ? { column: 3, row: index } : { column: 1, row: rows - (index - rows - 1) };
};

function lay(box: HTMLElement): Track | null {
  const cards = [...box.querySelectorAll<HTMLElement>(':scope > li')];
  if (cards.length < 2) return null;
  const spots = cards.map((card) => ({ x: card.offsetLeft + card.offsetWidth / 2, y: card.offsetTop + card.offsetHeight / 2 }));
  const one = cards.length === 2, left = spots[0].x, right = spots[1].x;
  // Two stops share a row, so the belt goes over and under them.
  const top = one ? 24 : Math.min(...spots.map((spot) => spot.y)), foot = one ? box.offsetHeight - 24 : Math.max(...spots.map((spot) => spot.y)), start = one ? spots[0].y : top + 30, bend = 28;
  if (right - left < bend * 2 || foot - top < bend * 2) return null;
  const path = `M${left} ${start}V${top + bend}Q${left} ${top} ${left + bend} ${top}H${right - bend}Q${right} ${top} ${right} ${top + bend}V${foot - bend}Q${right} ${foot} ${right - bend} ${foot}H${left + bend}Q${left} ${foot} ${left} ${foot - bend}Z`;
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('d', path);
  const length = line.getTotalLength(), count = 360, points = Array.from({ length: count + 1 }, (_, index) => line.getPointAtLength((length * index) / count)).map(({ x, y }) => ({ x, y }));
  let from = 0;
  const near = spots.map((spot, stop) => {
    if (!stop) return 0;
    let best = from + 1, far = Infinity;
    for (let index = from + 1; index < count; index += 1) { const away = Math.hypot(points[index].x - spot.x, points[index].y - spot.y); if (away < far) { far = away; best = index; } }
    from = best;
    return best;
  });
  const links = near.map((begin, stop) => points.slice(begin, (near[stop + 1] ?? count) + 1));
  const cover = (point: Point) => cards.some((card) => point.x > card.offsetLeft && point.x < card.offsetLeft + card.offsetWidth && point.y > card.offsetTop && point.y < card.offsetTop + card.offsetHeight);
  // The middle of the part you can see, not the part under a card.
  const mids = links.map((link, stop) => { const seen = link.map((point, index) => ({ point, index })).filter(({ point }) => !cover(point)), pick = (seen[Math.floor(seen.length / 2)] ?? { index: Math.floor(link.length / 2) }).index, here = link[pick], ahead = link[Math.min(link.length - 1, pick + 1)], behind = link[Math.max(0, pick - 1)];
    return { ...here, turn: Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180 / Math.PI, at: ((near[stop] + pick) / count) * length }; });
  return { width: box.offsetWidth, height: box.offsetHeight, path, links, mids, length };
}

/** `slow` marks links that take a while, `gaps` links with no belt. The crate shows which way the last stop sent it. */
export function Ring({ stops, label, gaps = [], cut, slow = [], crate, centre }: {
  stops: readonly Stop[]; label: string; gaps?: readonly number[]; cut?: number; slow?: readonly number[];
  crate?: { /** The link it is on, or -1 while it waits at the first stop. */ at: number; way?: 'up' | 'down'; moving?: boolean; /** It has come to the end of the belt. */ fell?: boolean };
  centre?: ReactNode;
}) {
  const list = useRef<HTMLOListElement>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const count = stops.length, order = stops.map((stop) => stop.id).join();
  useLayoutEffect(() => {
    const box = list.current;
    if (!box) return;
    const draw = () => setTrack(lay(box));
    draw();
    const watch = new ResizeObserver(draw);
    [box, ...box.children].forEach((part) => watch.observe(part));
    return () => watch.disconnect();
  }, [order]);
  const rows = Math.max(1, Math.ceil(count / 2)), along = !crate || !track ? null : crate.at < 0 ? 0 : track.mids[crate.at]?.at ?? null;
  return <div className="noesis-belt__ring" data-few={count < 3 || undefined}>
    {centre && <div className="noesis-belt__centre">{centre}</div>}
    <div className="noesis-belt__floor"><ol ref={list} aria-label={label} style={{ gridTemplateRows: `repeat(${rows}, auto)` }}>
      {stops.map((stop, index) => { const { column, row } = seat(index, count); return <li key={stop.id} {...stop.props} className={`noesis-belt__stop ${stop.props?.className ?? ''}`} style={{ gridColumn: column, gridRow: row }}><span className="noesis-belt__no" aria-hidden="true">{index + 1}</span>{stop.body}</li>; })}
    </ol>
      {track && track.links.length === count && <svg className="noesis-belt__belt" width={track.width} height={track.height} aria-hidden="true" data-moving={crate?.moving || undefined}>
        {track.links.map((link, index) => { const points = link.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
          return gaps.includes(index) || cut === index ? <polyline key={index} points={points} className="noesis-belt__nobelt" /> : <g key={index}>{(['edge', 'rail', 'rubber', 'roll'] as const).map((part) => <polyline key={part} points={points} data-part={part} />)}</g>; })}
        {track.mids.map((mid, index) => cut === index ? <g key={index} transform={`translate(${mid.x} ${mid.y})`} className="noesis-belt__cut"><circle r="15" /><path d="M-6 -6 L6 6 M6 -6 L-6 6" /></g>
          : gaps.includes(index) ? null : <g key={index} transform={`translate(${mid.x} ${mid.y})`}><path transform={`rotate(${mid.turn})`} d="M-5 -7 L5 0 L-5 7 Z" className="noesis-belt__way" />{slow.includes(index) && <g transform="translate(21 -14)" className="noesis-belt__clock"><circle r="10" /><path d="M0 -5.5 V0 H4" /></g>}</g>)}
      </svg>}
      {track && crate && along !== null && <div className="noesis-belt__crate" data-way={crate.way} data-fell={crate.fell || undefined} style={{ offsetPath: `path("${track.path}")`, offsetDistance: `${along}px` }}><svg viewBox="-19 -19 38 38" aria-hidden="true"><rect x="-17" y="-17" width="34" height="34" rx="3" /><path d="M-17 -8 H17 M-17 8 H17" className="noesis-belt__slat" />{crate.way && <path className="noesis-belt__arrow" d="M0 -11 L10 1 H4 V11 H-4 V1 H-10 Z" />}</svg></div>}
    </div>
  </div>;
}

/** The shape one wheel would trace if these links were all there was. */
export function Trace({ line, label }: { line: readonly number[]; label: string }) {
  const points = line.map((value, index) => `${8 + (index / (line.length - 1)) * 184},${42 - value * 32}`).join(' ');
  return <svg className="noesis-belt__trace" viewBox="0 0 200 84" role="img" aria-label={label}><path d="M8 42 H192" /><polyline points={points} pathLength={1} /></svg>;
}
