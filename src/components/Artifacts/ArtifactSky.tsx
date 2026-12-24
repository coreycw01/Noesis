'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArtifactSigilFigure } from '@/components/Artifacts/ArtifactSigil';
import { TerritoryMapControls } from '@/components/Atlas/TerritoryMapControls';
import { Button } from '@/components/ui/button';
import type { ArtifactSigil as Sigil } from '@/lib/artifact-sigil';
import { artifactRecordKind, type ArtifactSource } from '@/lib/artifacts';
import { pathForNoesisRouteTarget } from '@/lib/noesis-routes';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { escapeXml, exportMap, mapSheet, type MapExportFormat } from '@/lib/map-export';

/* Draw one sigil to SVG markup, off screen, so the export holds the very figure the map shows. */
function sigilMarkup(sigil: Sigil) {
  const host = document.createElement('div');
  const root = createRoot(host);
  flushSync(() => root.render(<svg xmlns="http://www.w3.org/2000/svg"><ArtifactSigilFigure sigil={sigil} /></svg>));
  const inner = host.querySelector('svg')?.innerHTML || '';
  root.unmount();
  return inner;
}

/** All Artifacts as one sheet: a constellation per Artifact, its title under it, its records named beside their stars. */
async function exportArtifacts(artifacts: readonly SkyArtifact[], records: ReadonlyMap<string, ArtifactSource>, format: MapExportFormat) {
  const columns = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(artifacts.length))));
  const rows = Math.ceil(artifacts.length / columns);
  const cell = 440, W = Math.max(1200, columns * cell + 96), H = 150 + rows * (cell + 40) + 40;
  const body = artifacts.map((artifact, index) => {
    const cx = 48 + (index % columns) * cell + (W - 96 - columns * cell) / 2, cy = 130 + Math.floor(index / columns) * (cell + 40);
    const size = cell - 90, box = artifact.sigil.box;
    const labels = artifact.sigil.stars.slice(0, 14).map((star) => {
      const x = cx + 45 + star.x / box * size, y = cy + 10 + star.y / box * size;
      const label = records.get(star.key)?.title || '';
      return label ? `<text x="${x + 7}" y="${y - 6}" font-family="Georgia, serif" font-size="10.5" fill="#cfcad8" opacity=".85">${escapeXml(label.length > 34 ? `${label.slice(0, 33)}…` : label)}</text>` : '';
    }).join('');
    return `<g><svg x="${cx + 45}" y="${cy + 10}" width="${size}" height="${size}" viewBox="0 0 ${box} ${box}">${sigilMarkup(artifact.sigil)}</svg>${labels}
<text x="${cx + cell / 2}" y="${cy + size + 44}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-weight="700" font-size="20" fill="#f1ece2">${escapeXml(artifact.title || 'Untitled Artifact')}</text>
<text x="${cx + cell / 2}" y="${cy + size + 66}" text-anchor="middle" font-family="Georgia, serif" font-size="12.5" fill="#9e9aab">${artifact.sigil.stars.length} ${artifact.sigil.stars.length === 1 ? 'record' : 'records'}</text></g>`;
  }).join('');
  await exportMap({ svg: mapSheet({ width: W, height: H, title: 'My Artifacts', subtitle: `${artifacts.length} ${artifacts.length === 1 ? 'Artifact' : 'Artifacts'}, each struck from its own records`, body }), width: W, height: H, title: 'My Artifacts', format });
}

interface SkyArtifact {
  id: string;
  title: string;
  sigil: Sigil;
  pinned: boolean;
}

type Point = { x: number; y: number };
type View = Point & { zoom: number };
const LEVELS = ['Artifacts', 'Sigils', 'Records'] as const;
const CELL = 300;

function skyPlaces(artifacts: readonly SkyArtifact[], columns: number) {
  const rows = Math.ceil(artifacts.length / columns);
  return artifacts.map((artifact, index) => {
    const offset = Number(artifact.sigil.stamp);
    return {
      ...artifact,
      x: (index % columns - (Math.min(artifacts.length, columns) - 1) / 2) * CELL + (offset % 53 - 26),
      y: (Math.floor(index / columns) - (rows - 1) / 2) * CELL + (offset % 71 - 35),
      size: artifact.sigil.box * (artifact.pinned ? 1.12 : 1),
    };
  });
}

export function ArtifactSky({ artifacts, records, reviewMode, disabled, onOpen }: {
  artifacts: readonly SkyArtifact[];
  records: ReadonlyMap<string, ArtifactSource>;
  reviewMode: boolean;
  disabled?: boolean;
  onOpen: (id: string) => void;
}) {
  const field = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [camera, setCamera] = useState<View>();
  const [focusedId, setFocusedId] = useState('');
  const [focusedKey, setFocusedKey] = useState('');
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

  const { width, height } = bounds;
  const columns = Math.max(1, Math.min(artifacts.length, Math.ceil(Math.sqrt(artifacts.length * Math.max(0.45, width / (height || 1))))));
  const places = skyPlaces(artifacts, columns);
  const overviewZoom = Math.min(0.6, width / (columns * CELL + 50), height / (Math.ceil(places.length / columns) * CELL + 50)) || 0.3;
  const sigilZoom = Math.max(0.8, Math.min(width, height) / 360);
  const recordsZoom = sigilZoom * 2.4;
  const maximumZoom = sigilZoom * 12;
  const view = camera ?? { x: 0, y: 0, zoom: overviewZoom };
  const level = view.zoom >= recordsZoom * 0.85 ? 2 : view.zoom >= sigilZoom * 0.8 ? 1 : 0;
  const focused = places.find(({ id }) => id === focusedId);
  const star = focused?.sigil.stars.find(({ key }) => key === focusedKey);
  const record = star ? records.get(star.key) : undefined;

  const screen = (point: Point) => ({
    x: (point.x - view.x) * view.zoom + width / 2,
    y: (point.y - view.y) * view.zoom + height / 2,
  });
  const starPoint = (artifact: (typeof places)[number], star: Point) => ({
    x: artifact.x + (star.x / artifact.sigil.box - 0.5) * artifact.size,
    y: artifact.y + (star.y / artifact.sigil.box - 0.5) * artifact.size,
  });
  function zoomAt(factor: number, x = width / 2, y = height / 2, dx = 0, dy = 0) {
    setCamera((current = view) => {
      const zoom = Math.max(overviewZoom * 0.55, Math.min(maximumZoom, current.zoom * factor));
      return {
        x: current.x + (x - width / 2) * (1 / current.zoom - 1 / zoom) - dx / zoom,
        y: current.y + (y - height / 2) * (1 / current.zoom - 1 / zoom) - dy / zoom,
        zoom,
      };
    });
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

  function reset() {
    setCamera(undefined);
    setFocusedId('');
    setFocusedKey('');
  }

  function goLevel(index: number) {
    if (index === 0) { reset(); return; }
    const nearest = focused ?? places.reduce((best, place) =>
      Math.hypot(place.x - view.x, place.y - view.y) < Math.hypot(best.x - view.x, best.y - view.y) ? place : best);
    const target = index === 2 && star ? starPoint(nearest, star) : nearest;
    setFocusedId(nearest.id);
    setCamera({ x: target.x, y: target.y, zoom: index === 2 ? recordsZoom : sigilZoom });
  }

  function focusArtifact(artifact: (typeof places)[number]) {
    setFocusedId(artifact.id);
    setFocusedKey('');
    setCamera({ x: artifact.x, y: artifact.y, zoom: Math.max(sigilZoom, Math.min(recordsZoom, view.zoom)) });
  }

  function focusStar(artifact: (typeof places)[number], star: Sigil['stars'][number]) {
    const point = starPoint(artifact, star);
    setFocusedId(artifact.id);
    setFocusedKey(star.key);
    setCamera({ ...point, zoom: Math.max(recordsZoom * 1.12, view.zoom) });
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    if (!pointers.current.size) dragged.current = false;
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
      zoomAt(1, width / 2, height / 2, dx, dy);
      return;
    }
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const distance = Math.hypot(previous.x - other.x, previous.y - other.y);
    zoomAt(distance > 0 ? Math.hypot(next.x - other.x, next.y - other.y) / distance : 1,
      (previous.x + other.x) / 2 - left, (previous.y + other.y) / 2 - top, dx / 2, dy / 2);
  }

  return (
    <div className={`noesis-territory noesis-artifact-map${fullScreen ? ' noesis-territory--fullscreen' : ''}`}
      onKeyDown={(event) => { if (event.key === 'Escape' && fullScreen) setFullScreen(false); }}>
      <div ref={field} className="noesis-territory__canvas noesis-artifact-map__field" role="group"
        aria-label="Artifact map. Scroll or pinch to zoom, drag to pan, or select a sigil or record."
        onPointerDown={pointerDown} onPointerMove={pointerMove}
        onPointerUp={(event) => { pointers.current.delete(event.pointerId); }}
        onPointerCancel={(event) => { pointers.current.delete(event.pointerId); }}
        onPointerLeave={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) pointers.current.delete(event.pointerId);
        }}
        onClickCapture={(event) => {
          if (dragged.current && event.detail > 0) { event.preventDefault(); event.stopPropagation(); }
        }}>
        {places.map((artifact) => {
          const { x, y } = screen(artifact);
          const size = artifact.size * view.zoom;
          const title = artifact.title || 'Untitled Artifact';
          const close = level === 2 && artifact.sigil.stars.length > 0;
          const inView = x + size / 2 >= 0 && x - size / 2 <= width && y + size / 2 >= 0 && y - size / 2 <= height;
          if (!inView) return null;
          const figure = (
            <svg viewBox={`0 0 ${artifact.sigil.box} ${artifact.sigil.box}`} aria-hidden="true" className="size-full">
              <ArtifactSigilFigure sigil={artifact.sigil} selected={artifact.id === focusedId ? focusedKey : undefined} />
            </svg>
          );
          return (
            <div key={artifact.id}>
              {close ? <div className="noesis-artifact-map__figure pointer-events-none" style={{ left: x, top: y, width: size, height: size }}>{figure}</div>
                : <button type="button" className="noesis-artifact-map__figure" style={{ left: x, top: y, width: size, height: size }}
                    aria-label={`Focus ${title}${artifact.pinned ? ', pinned' : ''}`} onClick={() => focusArtifact(artifact)}>
                    {figure}
                    <span className="noesis-artifact-map__name">{title}</span>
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
      <TerritoryMapControls names={LEVELS} level={level} goLevel={goLevel} zoom={zoomAt} recentre={reset}
        recentreLabel="Recentre the Artifact map" onExport={(format) => exportArtifacts(artifacts, records, format)} exportLabel="Export the Artifact map" fullScreen={fullScreen} onToggleFullScreen={() => setFullScreen(!fullScreen)} />
      {focused && level > 0 && (
        <aside className="noesis-artifact-map__selection noesis-territory__card" aria-label="Artifact map selection">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 [overflow-wrap:anywhere]">{focused.title || 'Untitled Artifact'}</h2>
            <Button variant="ghost" size="sm" aria-label="Clear selection" onClick={() => { setFocusedId(''); setFocusedKey(''); }}>×</Button>
          </div>
          {star && <p aria-live="polite">{artifactRecordKind[star.kind]} · {record?.title || 'Unavailable record'}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={disabled} onClick={() => onOpen(focused.id)}>Open Artifact</Button>
            {level === 1 && focused.sigil.stars.length > 0 && <Button size="sm" onClick={() => goLevel(2)}>Explore records</Button>}
            {record && <Button size="sm" asChild><Link href={pathForNoesisRouteTarget(record, { reviewMode })}>Open record</Link></Button>}
          </div>
          {level === 2 && focused.sigil.stars.length > 0 && (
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
      )}
    </div>
  );
}
