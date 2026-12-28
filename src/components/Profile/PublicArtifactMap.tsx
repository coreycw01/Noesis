'use client';

import { Maximize, Minus, Plus } from 'lucide-react';
import { memo, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { ArtifactFigure, ArtifactFigureLinks } from '@/components/Artifacts/ArtifactFigure';
import { lineWeight } from '@/components/Artifacts/ArtifactMapFigures';
import { ArtifactRecordIcon } from '@/components/Artifacts/ArtifactRecordIcon';
import { forgetWidths, wrapText } from '@/components/Artifacts/artifact-map-text';
import { useMapCamera } from '@/components/Artifacts/use-map-camera';
import { describeFigure } from '@/lib/artifact-editing';
import { dice } from '@/lib/artifact-figures/pen';
import { figureExtent, growFigure, type FigureStar } from '@/lib/artifact-figure';
import { placeLabels, type LabelSide } from '@/lib/artifact-map-labels';
import { artifactRecordKind } from '@/lib/artifacts';
import type { PublicFigure, PublicProjection } from '@/lib/product-sharing';
import { PublicArtifactRecords } from './PublicArtifactRecords';

/* A shared Artifact as a stranger meets it: the owner's figure, always by
   night as on the poster, with the records they may read marked on it. The
   server has already left out everything private, so whatever arrives here may
   be shown. A private record is a star with nothing written beside it. */

const NIGHT = 'radial-gradient(95% 85% at 50% 42%, #17303a 0%, #0f1f28 45%, #070c13 100%)';
const LINE = 15;
/** A star this far inside the map's edge shows its whole mark. */
const IN_SIGHT = 14;
/** The four points of the main star, behind its mark. */
const SPARK = 'polygon(50% 0, 54% 46%, 100% 50%, 54% 54%, 50% 100%, 46% 54%, 0 50%, 46% 46%)';
const Engraving = memo(ArtifactFigure);

/* A few faint stars behind the figure, the same for everyone. */
const roll = dice('visitor sky');
const SKY = Array.from({ length: 90 }, () => ({ x: Math.round(roll() * 1000) / 10, y: Math.round(roll() * 1000) / 10, r: Math.round(4 + roll() * 7) / 10, o: Math.round(12 + roll() * 30) / 100 }));
const Sky = memo(function Sky() {
  return <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full">{SKY.map(({ x, y, r, o }, index) => <circle key={index} cx={`${x}%`} cy={`${y}%`} r={r} fill="#dfe9ee" fillOpacity={o} />)}</svg>;
});

const between = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function PublicArtifactMap({ projection, href }: {
  projection: PublicProjection & { figure: PublicFigure };
  /** The page's own address. Without it this is the owner's preview, where records do not open. */
  href?: string;
}) {
  const { figure, records, links } = projection;
  const shape = useMemo(() => growFigure(figure), [figure]);
  const field = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number; controls?: DOMRectReadOnly }>({ width: 0, height: 0 });
  const [font, setFont] = useState({ family: 'serif', loaded: 0 });
  const [picked, setPicked] = useState('');
  const [told, setTold] = useState('');
  const held = useRef(false);
  const { width, height } = size;
  const small = width < 560;

  useEffect(() => {
    const element = field.current!;
    const measure = () => {
      const base = element.getBoundingClientRect(), over = controls.current!.getBoundingClientRect();
      if (base.width) setSize({ width: element.clientWidth, height: element.clientHeight, controls: new DOMRect(over.left - base.left, over.top - base.top, over.width, over.height) });
    };
    const read = () => { forgetWidths(); setFont(({ loaded }) => ({ family: getComputedStyle(element).fontFamily, loaded: loaded + 1 })); };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    read();
    document.fonts?.addEventListener('loadingdone', read);
    return () => { observer.disconnect(); document.fonts?.removeEventListener('loadingdone', read); };
  }, []);

  /* The whole figure, with room beside it for names. The drawing is shown this
     way before anything is measured too, so nothing jumps when it is. */
  const box = useMemo(() => figure.frame === 'ring' ? { left: -210, right: 210, top: -210, bottom: 210 } : figureExtent(shape), [figure.frame, shape]);
  const middle = useMemo(() => ({ x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 }), [box]);
  const home = useMemo(() => {
    // On a small one the buttons take the strip under the figure.
    const foot = small ? 50 : 0;
    const zoom = Math.max(0.2, Math.min((width - (small ? 48 : 170)) / (box.right - box.left), (height - foot - (small ? 36 : 64)) / (box.bottom - box.top)));
    return { x: middle.x, y: middle.y + foot / 2 / zoom, zoom };
  }, [box, height, middle, small, width]);
  const camera = useMapCamera({
    field, width, height, min: home.zoom, max: home.zoom * 6, onHandle: () => { held.current = true; },
    // The map stands in a page. While all of it shows, the wheel belongs to the page, or to the panel around a preview.
    leaveWheel: ({ zoom }) => zoom <= home.zoom * 1.001 && (!href || document.documentElement.scrollHeight > window.innerHeight),
  });
  const { rest } = camera;
  const view = camera.view ?? home;
  const last = useRef(home);
  useEffect(() => {
    const { zoom } = last.current;
    last.current = home;
    // After a turn of the phone, a map that showed the whole figure shows it whole again; one zoomed in stays there.
    if (!width || (held.current && view.zoom > zoom * 1.001 && view.zoom > home.zoom)) return;
    held.current = false;
    camera.jump(home);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home, width]);
  /* However far it is thrown, part of the figure stays in the middle. */
  useEffect(() => {
    if (!rest || !held.current) return;
    const x = between(rest.x, box.left * 0.7, box.right * 0.7), y = between(rest.y, box.top * 0.7, box.bottom * 0.7);
    if (Math.hypot(x - rest.x, y - rest.y) * rest.zoom > 1) camera.glideTo({ ...rest, x, y });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rest]);

  const open = useMemo(() => new Map(records.map((record) => [record.key, record])), [records]);
  const selected = open.get(picked);
  /* How large each mark can be without touching the next star. */
  const gaps = useMemo(() => new Map(shape.stars.map((star) => [star.key, Math.min(60, ...shape.stars.map((other) => other === star ? 60 : Math.hypot(star.x - other.x, star.y - other.y)))])), [shape]);
  const most = small ? 22 : 28;
  const sizeOf = (key: string, zoom: number) => between(gaps.get(key)! * zoom - 1, 11, most);

  /* Names are laid out when the map rests or zooms, and travel with their stars while it is dragged. */
  const laidOut = rest && rest.zoom === view.zoom ? rest : view;
  const names = useMemo(() => {
    if (!width) return [];
    const at = (star: FigureStar) => ({ x: (star.x - laidOut.x) * laidOut.zoom + width / 2, y: (star.y - laidOut.y) * laidOut.zoom + height / 2 });
    const marks = shape.stars.map((star) => ({ ...at(star), size: open.has(star.key) ? between(gaps.get(star.key)! * laidOut.zoom - 1, 11, most) * (star.main ? 1.9 : 1) : 9 }));
    const labels = shape.stars.flatMap((star) => {
      const record = open.get(star.key);
      const { x, y } = at(star);
      if (!record || x < 0 || y < 0 || x > width || y > height) return [];
      const { lines, width: wide } = wrapText(record.title, `500 12.5px ${font.family}`, small ? 104 : 150);
      const sides: LabelSide[] = star.x < middle.x ? ['left', 'right', 'below', 'above'] : ['right', 'left', 'below', 'above'];
      return [{ key: star.key, x, y, width: wide + 6, height: lines.length * LINE + 2, sides, priority: star.key === picked ? 1e6 : 1e3 - star.rank, lines }];
    });
    const placed = placeLabels(labels, marks, { width, height }, size.controls ? [size.controls] : []);
    return labels.flatMap(({ key, lines }) => {
      const spot = placed.get(key);
      return spot ? [{ key, lines, left: spot.left + 3 - width / 2 + laidOut.x * laidOut.zoom, top: spot.top + 1 - height / 2 + laidOut.y * laidOut.zoom }] : [];
    });
  }, [font, gaps, height, laidOut, middle, most, open, picked, shape, size.controls, small, width]);

  /** Brings a star into sight if it is not. */
  function reveal(key: string) {
    const star = shape.stars.find((each) => each.key === key);
    if (!star || !camera.view) return;
    const x = (star.x - view.x) * view.zoom + width / 2, y = (star.y - view.y) * view.zoom + height / 2;
    // Less than the room left around the whole figure, so a star at its edge does not move it.
    if (x > IN_SIGHT && y > IN_SIGHT && x < width - IN_SIGHT && y < height - IN_SIGHT) return;
    held.current = true;
    camera.glideTo({ x: star.x, y: star.y, zoom: view.zoom });
  }
  function pick(key: string, fromMap: boolean) {
    const record = open.get(key);
    if (!record) return;
    setPicked(key);
    setTold(fromMap ? [record.title, record.summary].filter(Boolean).join('. ') : '');
    reveal(key);
  }
  function click(event: MouseEvent<HTMLDivElement>) {
    const hit = (event.target as Element).closest<HTMLElement>('[data-record]')?.dataset.record;
    if (hit) { pick(hit, true); return; }
    /* A finger is wider than a star: near one is close enough. */
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const near = shape.stars.filter(({ key }) => open.has(key)).map(({ key, x, y }) => ({
      key, far: Math.hypot((x - view.x) * view.zoom + width / 2 - (event.clientX - left), (y - view.y) * view.zoom + height / 2 - (event.clientY - top)),
    })).filter(({ far }) => far < 24).sort((a, b) => a.far - b.far)[0];
    if (near) pick(near.key, true);
  }
  function recentre() { held.current = false; camera.glideTo(home); }

  const whole = view.zoom <= home.zoom * 1.001;
  const across = width ? width / view.zoom : box.right - box.left + 60, down = width ? height / view.zoom : box.bottom - box.top + 40;
  const ink = figure.ink;
  const control = 'grid size-10 place-items-center rounded-full text-[#ece3cf] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#ece3cf] aria-disabled:opacity-40 max-sm:size-11 [&_svg]:size-4';
  const rule = 'pointer-events-none absolute border';

  return (
    <div className={href ? 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start' : 'grid grid-cols-[minmax(0,1fr)] gap-3'}>
      <div className={`relative isolate min-w-0 overflow-clip rounded-xl border border-border text-[#ece3cf] ${href ? 'h-[min(27rem,60dvh)] min-h-72 sm:h-[34rem] lg:h-[max(27rem,min(46rem,calc(100dvh-15.5rem)))]' : 'h-[23rem]'}`} style={{ background: NIGHT }}>
        <Sky />
        <div ref={field} role="group" aria-label="Figure. Pinch, or hold Control or Command and scroll, to zoom. Drag to move, or choose a marked star to read its record."
          className="absolute inset-0 cursor-grab select-none overflow-clip font-body active:cursor-grabbing" style={{ touchAction: whole ? 'pan-y' : 'none' }}
          onClick={click} {...camera.handlers}>
          <svg role="img" aria-label={describeFigure(figure.figure, figure.parts.map(({ kind }) => kind), links.length)} className="pointer-events-none absolute left-0 top-0 size-full transition-none"
            // Drawn at the size the marks are placed by, so the two cannot part while the map changes size.
            style={width ? { width, height } : undefined}
            viewBox={`${view.x - across / 2} ${view.y - down / 2} ${across} ${down}`}>
            {figure.frame === 'ring' && <g fill="none" stroke={ink}><circle r={208} strokeWidth={1.2} strokeOpacity={0.8} /><circle r={202} strokeWidth={0.6} strokeOpacity={0.5} /></g>}
            <Engraving shape={shape} weight={width ? lineWeight(view.zoom) : 1} />
            <ArtifactFigureLinks shape={shape} links={links} selected={selected?.key} />
          </svg>
          {camera.view && (
            /* No transitions: with motion off the app shortens every one instead of removing it, and
               the marks would trail a frame behind the figure. */
            <div className="absolute left-0 top-0 size-0 transition-none" style={{ transform: `translate3d(${width / 2 - view.x * view.zoom}px, ${height / 2 - view.y * view.zoom}px, 0)` }}>
              {names.map(({ key, lines, left, top }) => (
                <span key={key} aria-hidden="true" data-record={key} className="absolute -mx-1 grid cursor-pointer transition-none whitespace-nowrap rounded bg-[#0b161d]/60 px-1 text-[12.5px] font-medium leading-[15px]"
                  style={{ left, top, color: key === picked ? '#fffaf0' : '#ece3cf' }}>
                  {lines.map((line, index) => <span key={index}>{line}</span>)}
                </span>
              ))}
              {records.map(({ key, title }) => {
                const star = shape.stars.find((each) => each.key === key);
                if (!star) return null;
                const across = sizeOf(key, view.zoom), here = key === picked;
                return (
                  <button key={key} type="button" data-record={key} aria-pressed={here} aria-label={`${title}, ${artifactRecordKind[star.kind]}`}
                    onFocus={(event) => { if (event.currentTarget.matches(':focus-visible')) reveal(key); }}
                    className="absolute grid -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-none place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fffaf0]"
                    style={{
                      left: star.x * view.zoom, top: star.y * view.zoom, width: across, height: across, color: here ? '#0b161d' : ink, background: here ? ink : '#0b161d',
                      boxShadow: `inset 0 0 0 1px ${ink}, 0 0 0 ${here ? 4 : 2}px color-mix(in srgb, ${ink} ${here ? 40 : 22}%, transparent)`,
                    }}>
                    {star.main && <><span aria-hidden="true" className="absolute -inset-[55%] -z-10" style={{ background: ink, opacity: 0.85, clipPath: SPARK }} />
                      {/* The mark's own face again, over the points. */}
                      <span aria-hidden="true" className="absolute inset-px -z-10 rounded-full" style={{ background: here ? ink : '#0b161d' }} /></>}
                    {across >= 13 ? <ArtifactRecordIcon kind={star.kind} size={Math.round(across * 0.54)} /> : <span aria-hidden="true" className="size-1 rounded-full bg-current" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {figure.frame === 'double' && <>
          <span aria-hidden="true" className={`${rule} inset-2`} style={{ borderColor: ink }} />
          <span aria-hidden="true" className={`${rule} inset-3 opacity-50`} style={{ borderColor: ink }} />
        </>}
        <div ref={controls} className="absolute bottom-5 right-5 flex rounded-full border border-white/15 bg-[#0b161d]/85 p-0.5">
          <button type="button" className={control} aria-label="Zoom out" aria-disabled={whole} onClick={() => { if (!whole) camera.zoomAt(1 / 1.5, undefined, undefined, 0, 0, true); }}><Minus aria-hidden="true" /></button>
          <button type="button" className={control} aria-label="Zoom in" aria-disabled={view.zoom >= home.zoom * 5.99} onClick={() => camera.zoomAt(1.5, undefined, undefined, 0, 0, true)}><Plus aria-hidden="true" /></button>
          <button type="button" className={control} aria-label="Show the whole figure" onClick={recentre}><Maximize aria-hidden="true" /></button>
        </div>
      </div>
      <PublicArtifactRecords projection={projection} selected={selected} href={href} onSelect={(key) => { setTold(''); if (key) pick(key, false); else setPicked(''); }} />
      <p aria-live="polite" className="sr-only">{told}</p>
    </div>
  );
}
