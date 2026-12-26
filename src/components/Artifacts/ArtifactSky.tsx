'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { ArtifactSigilFigure } from '@/components/Artifacts/ArtifactSigil';
import { TerritoryMapControls } from '@/components/Atlas/TerritoryMapControls';
import { Button } from '@/components/ui/button';
import type { ArtifactSigil as Sigil } from '@/lib/artifact-sigil';
import { artifactRecordKind, type ArtifactSource } from '@/lib/artifacts';
import { pathForNoesisRouteTarget } from '@/lib/noesis-routes';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { escapeXml, exportMap, mapSheet, type MapExportFormat } from '@/lib/map-export';
import { layoutConstellations } from '@/lib/artifact-constellations';
import { motionResponds } from '@/lib/motion';

/* Draw one sigil to SVG markup, off screen, so the export holds the very figure the map shows. */
function sigilMarkup(sigil: Sigil) {
  const host = document.createElement('div');
  const root = createRoot(host);
  flushSync(() => root.render(<svg xmlns="http://www.w3.org/2000/svg"><ArtifactSigilFigure sigil={sigil} /></svg>));
  const inner = host.querySelector('svg')?.innerHTML || '';
  root.unmount();
  return inner;
}

export interface SkyArtifact {
  id: string;
  title: string;
  sigil: Sigil;
  pinned: boolean;
  /** The constellation it shows in: the person's choice, or the suggested Atlas region. */
  constellation: string;
}

type Point = { x: number; y: number };
type View = Point & { zoom: number };
const LEVELS = ['Constellations', 'Artifacts', 'Records'] as const;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

function groupSky(artifacts: readonly SkyArtifact[]) {
  const groups = new Map<string, string[]>();
  artifacts.forEach(({ id, constellation }) => groups.set(constellation, [...groups.get(constellation) || [], id]));
  return layoutConstellations([...groups].map(([name, ids]) => ({ name, ids })));
}

/** The whole sky as one sheet, the Artifacts' twin of the Atlas export: constellations, their lines, every Artifact's figure and name. */
async function exportArtifacts(artifacts: readonly SkyArtifact[], format: MapExportFormat) {
  const layout = groupSky(artifacts);
  const byId = new Map(artifacts.map((artifact) => [artifact.id, artifact]));
  const W = 2400, H = 1600, top = 150, pad = 70;
  const left = Math.min(...layout.map((g) => g.x - g.radius)), right = Math.max(...layout.map((g) => g.x + g.radius));
  const upper = Math.min(...layout.map((g) => g.y - g.radius)), lower = Math.max(...layout.map((g) => g.y + g.radius));
  const k = Math.min((W - pad * 2) / Math.max(1, right - left), (H - top - pad) / Math.max(1, lower - upper));
  const px = (x: number) => pad + (x - left) * k + ((W - pad * 2) - (right - left) * k) / 2;
  const py = (y: number) => top + (y - upper) * k + ((H - top - pad) - (lower - upper) * k) / 2;
  const size = Math.min(230, 240 * k);
  const body = layout.map((group) => {
    const at = new Map(group.members.map((m) => [m.id, m]));
    const lines = group.lines.map(([from, to]) => { const a = at.get(from)!, b = at.get(to)!; return `<line x1="${px(a.x)}" y1="${py(a.y)}" x2="${px(b.x)}" y2="${py(b.y)}" stroke="#cdd6f4" stroke-opacity=".38" stroke-width="1.6" stroke-dasharray="2 6" stroke-linecap="round"/>`; }).join('');
    const stars = group.members.map((member) => {
      const artifact = byId.get(member.id)!; const x = px(member.x), y = py(member.y);
      return `<g><svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="0 0 ${artifact.sigil.box} ${artifact.sigil.box}" opacity=".8">${sigilMarkup(artifact.sigil)}</svg><circle cx="${x}" cy="${y}" r="14" fill="${artifact.sigil.tone}" opacity=".35" filter="url(#glow)"/><circle cx="${x}" cy="${y}" r="5" fill="#fff6e4"/><text x="${x}" y="${y + size / 2 + 18}" text-anchor="middle" font-family="Georgia, serif" font-size="17" fill="#efe9dd">${escapeXml(artifact.title || 'Untitled Artifact')}</text></g>`;
    }).join('');
    const label = `<text x="${px(group.members.reduce((sum, m) => sum + m.x, 0) / group.members.length)}" y="${py(Math.min(...group.members.map((m) => m.y))) - size / 2 - 22}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="26" fill="#e9ddc5" letter-spacing="1">${escapeXml(group.name)}</text>`;
    return `<g>${lines}${stars}${label}</g>`;
  }).join('');
  await exportMap({ svg: mapSheet({ width: W, height: H, title: 'My Artifacts', subtitle: `${artifacts.length} ${artifacts.length === 1 ? 'Artifact' : 'Artifacts'} in ${layout.length} ${layout.length === 1 ? 'constellation' : 'constellations'}`, body }), width: W, height: H, title: 'My Artifacts', format });
}

export function ArtifactSky({ artifacts, records, reviewMode, disabled, onOpen, onMove, onRename }: {
  artifacts: readonly SkyArtifact[];
  records: ReadonlyMap<string, ArtifactSource>;
  reviewMode: boolean;
  disabled?: boolean;
  onOpen: (id: string) => void;
  /** Put an Artifact in another constellation (or a new one). */
  onMove?: (id: string, constellation: string) => void;
  onRename?: (from: string, to: string) => void;
}) {
  const field = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const velocity = useRef({ x: 0, y: 0, at: 0 });
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [camera, setCamera] = useState<View>();
  const goal = useRef<View | null>(null);
  const frame = useRef(0);
  const [focusedId, setFocusedId] = useState('');
  const [focusedKey, setFocusedKey] = useState('');
  const [focusedGroup, setFocusedGroup] = useState('');
  const [naming, setNaming] = useState<'' | 'new' | 'rename'>('');
  const [draftName, setDraftName] = useState('');
  const [fullScreen, setFullScreen] = useState(false);

  useEffect(() => {
    const element = field.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setBounds({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const { width, height } = bounds;
  const layout = useMemo(() => groupSky(artifacts), [artifacts]);
  const places = useMemo(() => {
    const byId = new Map(artifacts.map((artifact) => [artifact.id, artifact]));
    return layout.flatMap((group, groupIndex) => group.members.map((member, index) => {
      const artifact = byId.get(member.id)!;
      return { ...artifact, x: member.x, y: member.y, group: group.name, order: groupIndex * 3 + index, size: artifact.sigil.box * (artifact.pinned ? 1.12 : 1) };
    }));
  }, [artifacts, layout]);
  const placeById = useMemo(() => new Map(places.map((place) => [place.id, place])), [places]);
  const extent = layout.length ? {
    left: Math.min(...layout.map((g) => g.x - g.radius)), right: Math.max(...layout.map((g) => g.x + g.radius)),
    top: Math.min(...layout.map((g) => g.y - g.radius)), bottom: Math.max(...layout.map((g) => g.y + g.radius)),
  } : { left: -200, right: 200, top: -200, bottom: 200 };
  const overviewZoom = Math.min(0.6, (width - 40) / Math.max(1, extent.right - extent.left), (height - 90) / Math.max(1, extent.bottom - extent.top)) || 0.2;
  const home: View = { x: (extent.left + extent.right) / 2, y: (extent.top + extent.bottom) / 2 + 20 / (overviewZoom || 1), zoom: overviewZoom };
  const sigilZoom = Math.max(0.8, Math.min(width, height) / 360);
  const recordsZoom = sigilZoom * 2.4;
  const maximumZoom = sigilZoom * 12;
  const view = camera ?? home;
  const level = view.zoom >= recordsZoom * 0.85 ? 2 : view.zoom >= sigilZoom * 0.55 ? 1 : 0;
  /* Detail grows with distance, continuously: figures fade in as you close on
     the Artifacts, constellation names and lines fade as you reach records. */
  const figureFade = clamp01((view.zoom - sigilZoom * 0.22) / (sigilZoom * 0.4));
  const skyFade = 1 - clamp01((view.zoom - recordsZoom * 0.7) / (recordsZoom * 0.4));
  const focused = places.find(({ id }) => id === focusedId);
  const star = focused?.sigil.stars.find(({ key }) => key === focusedKey);
  const record = star ? records.get(star.key) : undefined;
  const group = layout.find(({ name }) => name === (focusedGroup || focused?.group));
  const constellationNames = layout.map(({ name }) => name);

  const screen = (point: Point) => ({
    x: (point.x - view.x) * view.zoom + width / 2,
    y: (point.y - view.y) * view.zoom + height / 2,
  });
  const starPoint = (artifact: (typeof places)[number], star: Point) => ({
    x: artifact.x + (star.x / artifact.sigil.box - 0.5) * artifact.size,
    y: artifact.y + (star.y / artifact.sigil.box - 0.5) * artifact.size,
  });

  /* The camera eases to where it is sent: position and zoom glide together,
     zoom in log space so a big jump feels as even as a small one. Hover-only
     and Off motion settings jump straight there. */
  function glideTo(next: View) {
    cancelAnimationFrame(frame.current);
    if (!motionResponds()) { goal.current = null; setCamera(next); return; }
    goal.current = next;
    let last = performance.now();
    const step = (now: number) => {
      const target = goal.current;
      if (!target) return;
      const ease = 1 - Math.exp(-Math.min(64, now - last) / 1000 * 7.5);
      last = now;
      let done = false;
      setCamera((current = view) => {
        const zoom = Math.exp(Math.log(current.zoom) + (Math.log(target.zoom) - Math.log(current.zoom)) * ease);
        const x = current.x + (target.x - current.x) * ease, y = current.y + (target.y - current.y) * ease;
        done = Math.abs(Math.log(zoom / target.zoom)) < 0.002 && Math.hypot((x - target.x) * zoom, (y - target.y) * zoom) < 0.4;
        return done ? target : { x, y, zoom };
      });
      if (done) { goal.current = null; return; }
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }
  function stopGlide() { cancelAnimationFrame(frame.current); goal.current = null; }

  function zoomAt(factor: number, x = width / 2, y = height / 2, dx = 0, dy = 0, glide = false) {
    const current = glide && goal.current ? goal.current : view;
    const zoom = Math.max(overviewZoom * 0.55, Math.min(maximumZoom, current.zoom * factor));
    const next = {
      x: current.x + (x - width / 2) * (1 / current.zoom - 1 / zoom) - dx / zoom,
      y: current.y + (y - height / 2) * (1 / current.zoom - 1 / zoom) - dy / zoom,
      zoom,
    };
    if (glide) glideTo(next); else { stopGlide(); setCamera(next); }
  }

  useEffect(() => {
    const element = field.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const { left, top } = element.getBoundingClientRect();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height : 1);
      zoomAt(Math.exp(-delta * 0.0015), event.clientX - left, event.clientY - top);
    };
    element.addEventListener('wheel', wheel, { passive: false });
    return () => element.removeEventListener('wheel', wheel);
  });

  function clearFocus() { setFocusedId(''); setFocusedKey(''); setFocusedGroup(''); setNaming(''); }
  function reset() { clearFocus(); glideTo(home); }

  function focusConstellation(name: string) {
    const target = layout.find((g) => g.name === name);
    if (!target) return;
    setFocusedGroup(name); setFocusedId(''); setFocusedKey(''); setNaming('');
    const zoom = Math.max(overviewZoom, Math.min(sigilZoom * 0.9, (Math.min(width, height) - 60) / (target.radius * 2)));
    glideTo({ x: target.x, y: target.y, zoom });
  }

  function goLevel(index: number) {
    if (index === 0) { reset(); return; }
    if (!places.length) return;
    const nearest = focused ?? places.reduce((best, place) =>
      Math.hypot(place.x - view.x, place.y - view.y) < Math.hypot(best.x - view.x, best.y - view.y) ? place : best);
    const target = index === 2 && star ? starPoint(nearest, star) : nearest;
    setFocusedId(nearest.id); setFocusedGroup('');
    glideTo({ x: target.x, y: target.y, zoom: index === 2 ? recordsZoom : sigilZoom });
  }

  function focusArtifact(artifact: (typeof places)[number]) {
    setFocusedId(artifact.id); setFocusedKey(''); setFocusedGroup(''); setNaming('');
    glideTo({ x: artifact.x, y: artifact.y, zoom: Math.max(sigilZoom, Math.min(recordsZoom, view.zoom)) });
  }

  function focusStar(artifact: (typeof places)[number], node: Sigil['stars'][number]) {
    const point = starPoint(artifact, node);
    setFocusedId(artifact.id); setFocusedKey(node.key); setFocusedGroup('');
    glideTo({ ...point, zoom: Math.max(recordsZoom * 1.12, view.zoom) });
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if (!pointers.current.size) { dragged.current = false; velocity.current = { x: 0, y: 0, at: performance.now() }; }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) dragged.current = true;
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const dx = event.clientX - previous.x;
    const dy = event.clientY - previous.y;
    if (!dragged.current && Math.abs(dx) + Math.abs(dy) < 3) return;
    dragged.current = true;
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
    const next = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, next);
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    if (!other) {
      const now = performance.now(), dt = Math.max(8, now - velocity.current.at);
      velocity.current = { x: velocity.current.x * 0.6 + dx / dt * 0.4, y: velocity.current.y * 0.6 + dy / dt * 0.4, at: now };
      zoomAt(1, width / 2, height / 2, dx, dy);
      return;
    }
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const distance = Math.hypot(previous.x - other.x, previous.y - other.y);
    zoomAt(distance > 0 ? Math.hypot(next.x - other.x, next.y - other.y) / distance : 1,
      (previous.x + other.x) / 2 - left, (previous.y + other.y) / 2 - top, dx / 2, dy / 2);
  }

  /* Let go mid-drag and the sky keeps drifting a little before it settles. */
  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    const wasLast = pointers.current.size === 1 && pointers.current.has(event.pointerId);
    pointers.current.delete(event.pointerId);
    const { x, y, at } = velocity.current;
    if (!wasLast || !dragged.current || performance.now() - at > 90 || Math.hypot(x, y) < 0.25) return;
    glideTo({ x: view.x - x * 260 / view.zoom, y: view.y - y * 260 / view.zoom, zoom: view.zoom });
  }

  function submitName() {
    const name = draftName.trim();
    if (name && naming === 'new' && focused) onMove?.(focused.id, name);
    if (name && naming === 'rename' && group) { onRename?.(group.name, name); setFocusedGroup(focusedGroup ? name : ''); }
    setNaming(''); setDraftName('');
  }

  return (
    <div className={`noesis-territory noesis-artifact-map${fullScreen ? ' noesis-territory--fullscreen' : ''}`}
      onKeyDown={(event) => { if (event.key === 'Escape' && fullScreen) setFullScreen(false); }}>
      <div ref={field} className="noesis-territory__canvas noesis-artifact-map__field" role="group"
        aria-label="Artifact map. Scroll or pinch to zoom, drag to pan, or select a constellation, Artifact or record."
        onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
        onPointerCancel={(event) => { pointers.current.delete(event.pointerId); }}
        onPointerLeave={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) pointers.current.delete(event.pointerId);
        }}
        onClickCapture={(event) => {
          if (dragged.current && event.detail > 0) { event.preventDefault(); event.stopPropagation(); }
        }}>
        {/* Constellation lines: each star joined to its nearest neighbour, drawn in once as the sky arrives. */}
        <svg className="noesis-artifact-map__lines" aria-hidden="true" width={width} height={height} style={{ opacity: 0.25 + 0.6 * skyFade * (1 - figureFade * 0.5) }}>
          {layout.map((g, groupIndex) => g.lines.map(([from, to], index) => {
            const a = placeById.get(from), b = placeById.get(to);
            if (!a || !b) return null;
            const p = screen(a), q = screen(b);
            return <line key={`${g.name}:${from}:${to}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} pathLength={1}
              data-lit={g.name === group?.name ? 'true' : undefined}
              style={{ ['--d' as string]: `${0.5 + groupIndex * 0.18 + index * 0.12}s` }} />;
          }))}
        </svg>
        {skyFade > 0.02 && layout.map((g) => {
          const at = screen({ x: g.members.reduce((sum, m) => sum + m.x, 0) / g.members.length, y: Math.min(...g.members.map((m) => m.y)) - 190 });
          return (
            <button key={g.name} type="button" className="noesis-artifact-map__constellation"
              style={{ left: at.x, top: at.y, opacity: skyFade * (level === 0 ? 1 : 0.7) }}
              aria-pressed={focusedGroup === g.name} aria-label={`Focus the ${g.name} constellation, ${g.members.length} ${g.members.length === 1 ? 'Artifact' : 'Artifacts'}`}
              onClick={() => focusConstellation(g.name)}>
              {g.name}<small>{g.members.length}</small>
            </button>
          );
        })}
        {places.map((artifact) => {
          const { x, y } = screen(artifact);
          const size = artifact.size * view.zoom;
          const title = artifact.title || 'Untitled Artifact';
          const close = level === 2 && artifact.sigil.stars.length > 0;
          const margin = Math.max(size, 40);
          if (x + margin < 0 || x - margin > width || y + margin < 0 || y - margin > height) return null;
          const figure = (
            <svg viewBox={`0 0 ${artifact.sigil.box} ${artifact.sigil.box}`} aria-hidden="true" className="size-full">
              <ArtifactSigilFigure sigil={artifact.sigil} selected={artifact.id === focusedId ? focusedKey : undefined} />
            </svg>
          );
          const glow = Math.max(7, Math.min(18, 5 + artifact.sigil.stars.length * 1.3)) * (artifact.pinned ? 1.2 : 1);
          return (
            <div key={artifact.id} className="noesis-artifact-map__star-wrap" style={{ ['--d' as string]: `${0.15 + artifact.order * 0.09}s` }}>
              {close ? <div className="noesis-artifact-map__figure pointer-events-none" style={{ left: x, top: y, width: size, height: size }}>{figure}</div>
                : <button type="button" className="noesis-artifact-map__figure" data-focused={artifact.id === focusedId ? 'true' : undefined}
                    style={{ left: x, top: y, width: Math.max(size * figureFade, glow * 2.6), height: Math.max(size * figureFade, glow * 2.6) }}
                    aria-label={`Focus ${title}, in ${artifact.group}${artifact.pinned ? ', pinned' : ''}`} onClick={() => focusArtifact(artifact)}>
                    {figureFade > 0.01 && <span className="noesis-artifact-map__sigil" style={{ width: size, height: size, opacity: figureFade, transform: `translate(-50%, -50%) scale(${0.82 + 0.18 * figureFade})` }}>{figure}</span>}
                    <span className="noesis-artifact-map__star" aria-hidden="true"
                      style={{ width: glow, height: glow, ['--tone' as string]: artifact.sigil.tone, opacity: 1 - figureFade * 0.55, ['--tw' as string]: `${2.6 + (Number(artifact.sigil.stamp) % 17) / 6}s` }} />
                    {(level > 0 || view.zoom > overviewZoom * 1.6) && <span className="noesis-artifact-map__name" style={{ top: figureFade > 0.3 ? '95%' : 'calc(50% + 12px)' }}>{title}</span>}
                  </button>}
              {close && artifact.sigil.stars.map((node) => {
                const position = screen(starPoint(artifact, node));
                if (position.x < 0 || position.x > width || position.y < 0 || position.y > height) return null;
                const label = records.get(node.key)?.title || `Unavailable ${artifactRecordKind[node.kind]}`;
                const selected = focusedId === artifact.id && focusedKey === node.key;
                const nearest = artifact.sigil.stars.reduce((gap, other) => other === node ? gap :
                  Math.min(gap, Math.hypot(node.x - other.x, node.y - other.y) * size / artifact.sigil.box), 44);
                return <button key={node.key} type="button" className="noesis-artifact-map__point"
                  style={{ left: position.x, top: position.y, width: Math.max(10, nearest), height: Math.max(10, nearest) }}
                  aria-label={`Focus ${label}`} title={label} aria-pressed={selected} onClick={() => focusStar(artifact, node)}>
                  <span className="noesis-artifact-map__name">{label}</span>
                </button>;
              })}
            </div>
          );
        })}
      </div>
      <TerritoryMapControls names={LEVELS} level={level} goLevel={goLevel} zoom={(factor) => zoomAt(factor, undefined, undefined, 0, 0, true)} recentre={reset}
        recentreLabel="Recentre the Artifact map" onExport={(format) => exportArtifacts(artifacts, format)} exportLabel="Export the Artifact map" fullScreen={fullScreen} onToggleFullScreen={() => setFullScreen(!fullScreen)} />
      {(focused && level > 0) || (focusedGroup && group) ? (
        <aside className="noesis-artifact-map__selection noesis-territory__card" aria-label="Artifact map selection">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 [overflow-wrap:anywhere]">{focused ? focused.title || 'Untitled Artifact' : group?.name}</h2>
            <Button variant="ghost" size="sm" aria-label="Clear selection" onClick={clearFocus}>×</Button>
          </div>
          {!focused && group && (
            <>
              <p>{group.members.length} {group.members.length === 1 ? 'Artifact' : 'Artifacts'} in this constellation.</p>
              <ul className="grid gap-1">
                {group.members.map(({ id }) => { const place = placeById.get(id); return place ? (
                  <li key={id}><button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => focusArtifact(place)}>{place.title || 'Untitled Artifact'}</button></li>
                ) : null; })}
              </ul>
              {onRename && (naming === 'rename' ? (
                <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); submitName(); }}>
                  <input autoFocus className="min-h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2" aria-label="New name for the constellation" value={draftName} onChange={(event) => setDraftName(event.target.value)} />
                  <Button size="sm" type="submit">Rename</Button>
                </form>
              ) : <Button variant="outline" size="sm" onClick={() => { setNaming('rename'); setDraftName(group.name); }}>Rename constellation</Button>)}
            </>
          )}
          {focused && star && <p aria-live="polite">{artifactRecordKind[star.kind]} · {record?.title || 'Unavailable record'}</p>}
          {focused && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={disabled} onClick={() => onOpen(focused.id)}>Open Artifact</Button>
              {level === 1 && focused.sigil.stars.length > 0 && <Button size="sm" onClick={() => goLevel(2)}>Explore records</Button>}
              {record && <Button size="sm" asChild><Link href={pathForNoesisRouteTarget(record, { reviewMode })}>Open record</Link></Button>}
            </div>
          )}
          {focused && onMove && (naming === 'new' ? (
            <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); submitName(); }}>
              <input autoFocus className="min-h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2" aria-label="Name the new constellation" value={draftName} onChange={(event) => setDraftName(event.target.value)} />
              <Button size="sm" type="submit">Move</Button>
            </form>
          ) : (
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Constellation</span>
              <select className="min-h-9 max-w-full rounded-md border border-input bg-background px-2" value={focused.group}
                onChange={(event) => { if (event.target.value === '\u0000new') { setNaming('new'); setDraftName(''); } else onMove(focused.id, event.target.value); }}>
                {constellationNames.map((name) => <option key={name} value={name}>{name}</option>)}
                <option value={'\u0000new'}>New constellation…</option>
              </select>
            </label>
          ))}
          {focused && level === 2 && focused.sigil.stars.length > 0 && (
            <select className="min-h-9 max-w-full rounded-md border border-input bg-background px-2" aria-label="Focus an Artifact record"
              value={focusedKey} onChange={(event) => {
                const next = focused.sigil.stars.find(({ key }) => key === event.target.value);
                if (next) focusStar(focused, next);
              }}>
              <option value="" disabled>Choose a record</option>
              {focused.sigil.stars.map((node) => <option key={node.key} value={node.key}>
                {records.get(node.key)?.title || `Unavailable ${artifactRecordKind[node.kind]}`}
              </option>)}
            </select>
          )}
        </aside>
      ) : null}
    </div>
  );
}
