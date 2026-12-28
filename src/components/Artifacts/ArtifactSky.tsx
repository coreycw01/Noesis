'use client';

import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type MouseEvent } from 'react';
import { exportArtifactMap } from '@/components/Artifacts/artifact-map-export';
import { ArtifactMapFigure, type MapPlace } from '@/components/Artifacts/ArtifactMapFigures';
import { ArtifactMapMarks } from '@/components/Artifacts/ArtifactMapMarks';
import { ArtifactMapPanel, type MapSelection } from '@/components/Artifacts/ArtifactMapPanel';
import { forgetWidths } from '@/components/Artifacts/artifact-map-text';
import { useMapCamera } from '@/components/Artifacts/use-map-camera';
import { useMapLabels } from '@/components/Artifacts/use-map-labels';
import { TerritoryMapControls } from '@/components/Atlas/TerritoryMapControls';
import { groupSkies, layoutConstellations } from '@/lib/artifact-constellations';
import { detailRange, FIGURE_REACH, fitView, mapLevels, viewAt, type FitPoint, type MapView } from '@/lib/artifact-map-fit';
import { mapSelection, nothingPicked, type MapAim } from '@/lib/artifact-map-selection';
import { motionResponds } from '@/lib/motion';
import { artifactTitle, countOf, type MapArtifact, type MapRecord } from '@/lib/artifact-map-records';

const LEVELS = ['Constellations', 'Artifact', 'Records'] as const;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
/* The phone sheet takes over from the side panel at this width (prototype-skin.css). */
const SHEET = 760;

type Boxes = {
  width: number; height: number; page: number; levels?: DOMRectReadOnly;
  /** The controls as they stand while the phone sheet is closed. */
  resting: readonly (DOMRectReadOnly | undefined)[];
  zoom?: DOMRectReadOnly; panel?: DOMRectReadOnly;
};

/* On a phone too short for the whole map, a pick brings the map up under the
   app's header. Only a pick does this, so scrolling back stays where it is put. */
function bringIntoView(map: HTMLElement | null) {
  const page = map?.closest('[data-noesis-scroll-region]');
  if (!map || !page || window.innerWidth > SHEET) return;
  const at = map.getBoundingClientRect(), room = page.getBoundingClientRect();
  if (at.top >= room.top - 1 && at.bottom <= room.bottom + 1) return;
  page.scrollBy({ top: at.top - room.top - 8, behavior: motionResponds() ? 'smooth' : 'instant' });
}

/* Where each figure stands, with what the map needs to know about it. */
function placeOf(artifact: MapArtifact, x: number, y: number): MapPlace {
  const { stars, joints, bones } = artifact.shape;
  const drawn = [...stars, ...joints, ...bones.flatMap(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }])];
  return {
    ...artifact, x, y, drawing: { ...artifact.shape, ink: 'currentColor' },
    reach: {
      left: Math.min(...drawn.map((point) => point.x)), right: Math.max(...drawn.map((point) => point.x)),
      top: Math.min(...drawn.map((point) => point.y)), bottom: Math.max(...drawn.map((point) => point.y)),
    },
    gaps: new Map(stars.map((star) => [star.key, Math.min(...stars.map((other) => other === star ? Infinity : Math.hypot(star.x - other.x, star.y - other.y)))])),
  };
}

export function ArtifactSky({ artifacts, records, reviewMode, disabled, loading, error, emptyText, focus, fullScreen, onToggleFullScreen, onNew, onLoadMore, onEdit, onShare, onSelected, onTogglePin, onMove, onRename }: {
  /** In the person's chosen order, which is the order the skies stand in. */
  artifacts: readonly MapArtifact[];
  records: ReadonlyMap<string, MapRecord>;
  reviewMode: boolean;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  /** What the panel says when there is nothing to show. */
  emptyText: string;
  /** An Artifact, or one record in it, to go to: picked in the search or on another tab. */
  focus?: { id: string; key?: string } | null;
  fullScreen: boolean;
  onToggleFullScreen: () => void;
  onNew: () => void;
  onLoadMore?: () => void;
  onEdit: (id: string) => void;
  onShare: (id: string, opener: HTMLElement) => void;
  /** The Artifact the panel is about, alone or through one of its records. Undefined when it is about none. */
  onSelected: (id: string | undefined) => void;
  onTogglePin: (id: string) => void;
  /** Put an Artifact in another sky (or a new one). */
  onMove: (id: string, sky: string) => void;
  onRename: (from: string, to: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [boxes, setBoxes] = useState<Boxes>({ width: 0, height: 0, page: 0, resting: [] });
  const [{ id: focusedId, key: focusedKey, sky: focusedSky, aim, waiting, lost }, send] = useReducer(mapSelection, nothingPicked);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [cardHeights, setCardHeights] = useState<ReadonlyMap<string, number>>(new Map());
  const [fonts, setFonts] = useState({ body: 'serif', display: 'serif', mono: 'monospace', loaded: 0 });

  /* The map and everything that floats over it, measured where it really is. */
  useEffect(() => {
    const map = root.current;
    if (!map) return;
    const measure = () => {
      const base = map.getBoundingClientRect();
      const over = (selector: string) => {
        const box = map.querySelector(selector)?.getBoundingClientRect();
        return box && new DOMRect(box.left - base.left - map.clientLeft, box.top - base.top - map.clientTop, box.width, box.height);
      };
      const next: Boxes = {
        width: map.clientWidth, height: map.clientHeight, page: window.innerWidth, resting: [],
        levels: over('.noesis-territory__levels'), zoom: over('.noesis-territory__zoom'), panel: over('.noesis-territory__panel'),
      };
      setBoxes((current) => {
        next.resting = map.dataset.sheet && current.resting.length ? current.resting : [next.levels, next.zoom];
        return JSON.stringify(current) === JSON.stringify(next) ? current : next;
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(map);
    map.querySelectorAll('.noesis-territory__levels, .noesis-territory__zoom, .noesis-territory__panel').forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const read = () => {
      if (!field.current) return;
      forgetWidths();
      const family = (name: string) => getComputedStyle(field.current!.querySelector(`[data-font="${name}"]`)!).fontFamily;
      setFonts((current) => ({ body: family('body'), display: family('display'), mono: family('mono'), loaded: current.loaded + 1 }));
      setCardHeights(new Map());
    };
    read();
    document.fonts?.addEventListener('loadingdone', read);
    return () => document.fonts?.removeEventListener('loadingdone', read);
  }, []);
  // A card's height follows from what is written on it.
  useEffect(() => setCardHeights(new Map()), [artifacts, records]);
  const measured = useCallback((heights: [string, number][]) => setCardHeights((current) => new Map([...current, ...heights])), []);

  const { width, height } = boxes;
  const sheet = boxes.page <= SHEET;
  /* The room left for the map itself: beside the panel, or above the phone sheet. */
  const free = useMemo(() => ({
    right: sheet || !boxes.panel ? width : boxes.panel.left,
    bottom: sheet && boxes.panel ? boxes.panel.top : height,
  }), [boxes.panel, height, sheet, width]);
  const blocked = useMemo(() => [boxes.levels, boxes.zoom, boxes.panel].filter((box): box is DOMRect => Boolean(box?.width)), [boxes.levels, boxes.zoom, boxes.panel]);
  /* Levels are set by the map's size alone, so opening the sheet never changes the level. */
  const levels = useMemo(() => mapLevels({ width: sheet ? width : free.right, height }, sheet), [free.right, height, sheet, width]);

  /* The skies spread to the proportions of that room, in steps so a small resize moves nothing. */
  const aspect = Math.max(0.75, Math.round((sheet ? width / Math.max(1, height - 215) : free.right / Math.max(1, height - 70)) * 4) / 4) || 1.5;
  const layout = useMemo(() => layoutConstellations(groupSkies(artifacts), aspect, sheet), [artifacts, aspect, sheet]);
  const byId = useMemo(() => new Map(artifacts.map((artifact) => [artifact.id, artifact])), [artifacts]);
  const places = useMemo(() => layout.flatMap((sky) => sky.members.map(({ id, x, y }) => placeOf(byId.get(id)!, x, y))), [byId, layout]);

  /* What must be in sight: every figure with its name, and the name of its sky. */
  const framed = useCallback((shown: readonly MapPlace[]): FitPoint[] => {
    const tops = new Map<string, number>();
    for (const { constellation, y, reach } of shown) tops.set(constellation, Math.min(tops.get(constellation) ?? Infinity, y + reach.top));
    return [
      ...shown.flatMap((place) => [
        { x: place.x + place.reach.left, y: place.y + place.reach.top }, { x: place.x + place.reach.right, y: place.y + place.reach.top },
        { x: place.x + place.reach.left, y: place.y + place.reach.bottom }, { x: place.x + place.reach.right, y: place.y + place.reach.bottom },
        { x: place.x, y: place.y + place.reach.bottom, side: sheet ? 45 : 80, above: 0, below: sheet ? 47 : artifactTitle(place).length > 20 ? 74 : 54 },
      ]),
      ...layout.flatMap(({ name, x }) => tops.has(name) ? [{ x, y: tops.get(name)!, side: sheet ? 42 : 60, above: sheet ? 26 : 42, below: 0 }] : []),
    ];
  }, [layout, sheet]);
  /* The overview holds everything, unless that would make it too small to tell one figure from another. */
  const home = useMemo(() => {
    // The closed sheet's handle, which in full screen stands above the bottom navigation.
    const foot = sheet && fullScreen ? 116 : 56;
    const over = sheet ? [...boxes.resting, new DOMRect(0, height - foot, width, foot)].filter((box): box is DOMRect => Boolean(box?.width)) : blocked;
    const centre = { x: free.right / 2, y: (sheet ? 215 : 0) / 2 + (height - foot - 2) / 2 };
    const least = Math.min(levels.overview, sheet ? 0.185 : 0.17);
    const whole = fitView(framed(places), { width, height }, over, { pad: sheet ? 4 : 8, min: least, max: levels.overview, centre });
    if (whole.zoom > least || !places.length) return whole;
    const left = Math.min(...places.map(({ x }) => x)), right = Math.max(...places.map(({ x }) => x)), top = Math.min(...places.map(({ y }) => y));
    return viewAt({ x: (left + right) / 2, y: top - 190 }, { x: free.right / 2, y: sheet ? 215 : 60 }, least, { width, height });
    // The overview is framed for the closed sheet: opening it does not shrink the sky.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, framed, width, height, fullScreen, levels, sheet, boxes.resting, sheet ? undefined : boxes.zoom, sheet ? undefined : boxes.panel]);

  const camera = useMapCamera({
    field, width, height, min: home.zoom * 0.6, max: levels.closest, onHandle: () => send({ type: 'held' }),
  });
  const view = camera.view ?? home;
  const range = detailRange(home.zoom, levels);
  const detail = clamp01((view.zoom - range.from) / (range.to - range.from));
  const near = view.zoom > levels.records * 0.66;
  const cardFade = clamp01((view.zoom / levels.records - 0.66) / 0.14);
  const level = view.zoom >= levels.records * 0.72 ? 2 : detail >= 0.5 ? 1 : 0;

  const focused = places.find(({ id }) => id === focusedId);
  const star = focused?.shape.stars.find(({ key }) => key === focusedKey);
  const sky = layout.find(({ name }) => name === focusedSky);
  const selection: MapSelection | undefined = focused && level > 0
    ? star ? { type: 'record', artifact: focused, star } : { type: 'artifact', artifact: focused }
    : sky && level === 0 ? { type: 'sky', sky } : undefined;

  const selectedId = selection && selection.type !== 'sky' ? selection.artifact.id : undefined;
  useEffect(() => { onSelected(selectedId); return () => onSelected(undefined); }, [onSelected, selectedId]);

  const needsAttention = Boolean(error) || (!loading && !artifacts.length);
  useEffect(() => { if (needsAttention) setSheetOpen(true); }, [needsAttention]);

  function viewOf(target: MapAim): MapView | undefined {
    if (target.at === 'home') return home;
    const centre = { x: free.right / 2, y: free.bottom / 2 };
    if (target.at === 'sky') {
      const found = layout.find(({ name }) => name === target.name);
      return found && fitView(framed(places.filter(({ constellation }) => constellation === target.name)), { width, height }, blocked, { pad: 10, min: Math.min(home.zoom, levels.overview), max: Math.max(home.zoom, levels.overview), centre });
    }
    const place = places.find(({ id }) => id === target.id);
    if (!place) return undefined;
    if (target.at === 'record') {
      const picked = place.shape.stars.find(({ key }) => key === target.key);
      const top = sheet && boxes.levels ? boxes.levels.bottom : 0;
      return picked && viewAt({ x: place.x + picked.x, y: place.y + picked.y }, { x: free.right / 2, y: top + (free.bottom - top) * (sheet ? 0.5 : 0.34) }, levels.records, { width, height });
    }
    const { stars, bones, joints } = place.shape;
    const points = [...stars, ...joints, ...bones.flatMap(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }])]
      .map(({ x, y }) => ({ x: place.x + x, y: place.y + y }));
    return fitView(points, { width, height }, blocked, { pad: sheet ? 14 : 22, min: levels.least, max: levels.artifact * 1.1, centre });
  }

  /* Go where it was sent, and stay framed there while the map, the panel or the layout changes. */
  const started = useRef(false);
  useEffect(() => {
    if (!width || !height || !aim) return;
    const next = viewOf(aim);
    if (!next) return;
    if (started.current) camera.glideTo(next); else camera.jump(next);
    started.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aim, boxes, layout]);

  /* Picking something always answers in the panel, and takes the keyboard there
     once the camera is close enough for the panel to show it. */
  const shown = Boolean(selection);
  useEffect(() => {
    if (!waiting || !shown) return;
    heading.current?.focus({ preventScroll: true });
    if (panel.current) panel.current.scrollTop = 0;
    send({ type: 'focused' });
  }, [waiting, shown, aim]);
  function select(next: { id?: string; key?: string; sky?: string }) {
    send({ type: 'pick', ...next });
    setSheetOpen(true);
    bringIntoView(root.current);
  }
  const showArtifact = (id: string) => select({ id });
  const showRecord = (id: string, key: string) => select({ id, key });
  const showSky = (name: string) => select({ sky: name });

  /* Unpinned, filtered out or gone after a refresh: what was picked may leave the map. */
  useEffect(() => {
    send({ type: 'drawn', ground: places.map(({ id, constellation, shape }) => ({ id, constellation, keys: shape.stars.map(({ key }) => key) })) });
  }, [places]);
  /* When the panel empties, the button that was pressed goes with it. The
     keyboard then lands on what the panel says now, never on the bare page. */
  const [emptied, setEmptied] = useState(0);
  useEffect(() => { if (lost) { setSheetOpen(false); setEmptied((count) => count + 1); } }, [lost]);
  useEffect(() => {
    if (!emptied || (document.activeElement && document.activeElement !== document.body)) return;
    heading.current?.focus({ preventScroll: true });
    if (document.activeElement !== heading.current) panel.current?.querySelector<HTMLElement>('.noesis-territory__handle')?.focus({ preventScroll: true });
  }, [emptied]);
  function clear(home: boolean) { send({ type: 'cleared', home }); setSheetOpen(false); setEmptied((count) => count + 1); }
  const recentre = () => clear(true);

  const nearestPlace = () => {
    const x = view.x + (free.right / 2 - width / 2) / view.zoom, y = view.y + (free.bottom / 2 - height / 2) / view.zoom;
    return places.reduce<{ place?: MapPlace; far: number }>((best, place) => {
      const far = Math.hypot(place.x - x, place.y - y);
      return far < best.far ? { place, far } : best;
    }, { far: Infinity }).place;
  };
  function goLevel(index: number) {
    if (index === 0) { recentre(); return; }
    const place = focused ?? nearestPlace();
    if (!place) return;
    const main = star ?? place.shape.stars[0];
    if (index === 1 || !main) showArtifact(place.id); else showRecord(place.id, main.key);
  }

  useEffect(() => {
    if (!focus) return;
    const target = places.find(({ id }) => id === focus.id);
    if (!target) return;
    if (focus.key && target.shape.stars.some(({ key }) => key === focus.key)) showRecord(focus.id, focus.key); else showArtifact(focus.id);
    // Only a new pick moves the camera; a saved change leaves it where it is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  /* When the map comes to rest close in, the panel follows what is in front of
     it. Close enough to read, there is always a record in sight. */
  const { rest } = camera;
  useEffect(() => {
    if (!rest || aim || !width) return;
    const at = (place: MapPlace, point = { x: 0, y: 0 }) => ({ x: (place.x + point.x - rest.x) * rest.zoom + width / 2, y: (place.y + point.y - rest.y) * rest.zoom + height / 2 });
    if (level === 0) return;
    const middle = { x: free.right / 2, y: free.bottom / 2 };
    const near = places.map((place) => ({ place, ...at(place) }))
      .filter(({ x, y }) => Math.abs(x - middle.x) < 215 * rest.zoom && Math.abs(y - middle.y) < 235 * rest.zoom)
      .sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y))[0]?.place;
    const place = near ?? places.find(({ id }) => id === focusedId);
    if (place && place.id !== focusedId) send({ type: 'passed', id: place.id });
    if (rest.zoom < levels.records * 0.72) return;
    const around = place ?? nearestPlace();
    if (!around?.shape.stars.length) return;
    const stars = around.shape.stars.map((each) => ({ key: each.key, ...at(around, each) }))
      .sort((a, b) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y));
    const inSight = ({ x, y }: { x: number; y: number }) => x > 16 && y > 16 && x < free.right - 16 && y < free.bottom - 16;
    const current = stars.find(({ key }) => key === focusedKey);
    if (!stars.some(inSight)) {
      send({ type: 'passed', id: around.id, key: sheet ? stars[0].key : '', aim: { at: 'record', id: around.id, key: stars[0].key } });
    } else if (boxes.page < 768 && !(current && inSight(current))) {
      // On a phone the panel is the card, so it always holds the record being passed.
      send({ type: 'passed', id: around.id, key: stars[0].key });
      setSheetOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rest]);

  /* Names are laid out afresh when the map rests or zooms. While it is only
     being dragged they travel with their stars. */
  const laidOut = rest && rest.zoom === view.zoom ? rest : view;
  const marks = useMapLabels({
    places, layout, records, view: laidOut, width, height, blocked, centre: free.right / 2, detail, near, cards: boxes.page >= 768, small: boxes.page < 768,
    focusedId: level > 0 && focused ? focusedId : '', focusedKey, cardHeights, fonts,
  });

  function click(event: MouseEvent<HTMLDivElement>) {
    const hit = (event.target as Element).closest<HTMLElement>('[data-star], [data-artifact], [data-sky]');
    const { star: key, artifact: id, sky: name } = hit?.dataset ?? {};
    if (name) { showSky(name); return; }
    if (id && key) { showRecord(id, key); return; }
    /* A finger is wider than an icon: near one is close enough. */
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const near = event.detail > 0 && marks.icons.map((icon) => ({
      icon, far: Math.hypot(icon.left + width / 2 - view.x * view.zoom - (event.clientX - left), icon.top + height / 2 - view.y * view.zoom - (event.clientY - top)),
    })).filter(({ icon, far }) => far < 24 && !icon.quiet).sort((a, b) => a.far - b.far)[0]?.icon;
    if (near) showRecord(near.id, near.star.key); else if (id && (id !== focusedId || level === 0)) showArtifact(id);
  }

  const ratio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  const whole = (value: number) => Math.round(value * ratio) / ratio;
  const offset = { x: whole(width / 2 - view.x * view.zoom), y: whole(height / 2 - view.y * view.zoom) };
  const seen = places.filter(({ x, y }) => {
    const reach = FIGURE_REACH * view.zoom + 60;
    return Math.abs((x - view.x) * view.zoom) < width / 2 + reach && Math.abs((y - view.y) * view.zoom) < height / 2 + reach;
  });

  return (
    <div ref={root} data-sheet={sheet && sheetOpen ? 'open' : undefined} className={`noesis-territory noesis-artifact-map${fullScreen ? ' noesis-territory--fullscreen' : ''}`}>
      <div ref={field} className="noesis-territory__canvas noesis-artifact-map__field" role="group"
        aria-label="Artifact map. Scroll or pinch to zoom, drag to pan, or select a sky, Artifact or record."
        /* The Atlas ground: lit from the horizon up, in the same theme tones. */
        style={{ background: `radial-gradient(circle ${Math.hypot(width, height) * 1.05 || 1}px at 50% 100%, hsl(var(--canvas-ground-near)) 0%, hsl(var(--canvas-ground-mid)) 56%, hsl(var(--canvas-ground-far)) 100%)` }}
        onClick={click} {...camera.handlers}>
        {camera.view && (
          <div className="noesis-artifact-map__world" style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}>
            {seen.map((place) => (
              <ArtifactMapFigure key={place.id} place={place} zoom={view.zoom} detail={detail} quiet={level > 0 && Boolean(focused) && place.id !== focusedId}
                selected={place.id === focusedId ? focusedKey : undefined} />
            ))}
            {detail === 0 && seen.map(({ id, x, y, shape: { ink, stars: [main] } }, index) => main && (
              <span key={id} aria-hidden="true" className="noesis-artifact-map__breath"
                style={{ left: (x + main.x) * view.zoom, top: (y + main.y) * view.zoom, width: Math.max(18, Math.min(44, 120 * view.zoom)), ['--ink' as string]: ink, ['--tw' as string]: `${5 + (index % 5) * 0.7}s` }} />
            ))}
            {seen.map((place) => !(level > 0 && place.id === focusedId) && (
              <button key={place.id} type="button" className="noesis-artifact-map__hit" data-artifact={place.id}
                aria-label={`${artifactTitle(place)}, ${countOf(place.shape.stars.length, 'record')}, in the ${place.constellation} sky${place.pinned ? ', pinned' : ''}`}
                style={{ left: (place.x - 190) * view.zoom, top: (place.y - 190) * view.zoom, width: 380 * view.zoom, height: 380 * view.zoom }} />
            ))}
            <ArtifactMapMarks marks={marks} artifacts={byId} records={records} detail={detail} cardFade={cardFade} focusedSky={focusedSky} onMeasure={measured} />
          </div>
        )}
        <span data-font="body" /><span data-font="display" /><span data-font="mono" />
      </div>
      <TerritoryMapControls names={LEVELS} level={level} goLevel={goLevel} zoom={(factor) => camera.zoomAt(factor, free.right / 2, free.bottom / 2, 0, 0, true)} recentre={recentre}
        recentreLabel="Recentre the Artifact map" onExport={(format) => exportArtifactMap(artifacts, format)} exportLabel="Export the Artifact map" fullScreen={fullScreen} onToggleFullScreen={onToggleFullScreen} />
      <ArtifactMapPanel panel={panel} heading={heading} selection={selection} artifacts={byId} records={records} skies={layout.map(({ name }) => name)}
        reviewMode={reviewMode} disabled={disabled} loading={loading} error={error} emptyText={emptyText} open={sheetOpen} onOpenChange={setSheetOpen}
        onArtifact={showArtifact} onRecord={showRecord} onClear={() => clear(level > 0)} onNew={onNew} onEdit={onEdit} onShare={onShare} onTogglePin={onTogglePin}
        onLoadMore={onLoadMore} onMove={onMove} onRename={(from, to) => { onRename(from, to); send({ type: 'renamed', from, to }); }} />
    </div>
  );
}
