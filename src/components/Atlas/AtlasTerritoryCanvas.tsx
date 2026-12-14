"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Concept, Media, PhilosophicalLink, Practice, Question, VaultEntry } from '@/lib/types';
import type { AtlasRegionViewModel } from './atlas-diagnostics';
import { atlasRegionLayout } from './atlas-layout';
import { conceptKey } from '@/lib/readex';
import { BookOpen, Maximize, Minimize } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

/**
 * The Atlas as an archipelago of constellations: regions are landmasses with coastlines,
 * concepts are nodes with contour lines, joined by routes for their links, and
 * the records that use a concept sit around it. Zoom moves through five levels
 * (constellations, regions, concepts, records, inside a concept). Everything drawn
 * comes from the user's records.
 */

type RecordType = 'position' | 'inquiry' | 'source' | 'practice';
interface MapRegion { id: string; name: string; conceptIds: string[] }
interface WorldConcept { id: string; name: string; definition: string; status?: string; clarity: number; born: number; region: number; wx: number; wy: number }
interface WorldRecord { id: string; type: RecordType; label: string; conceptId: string; born: number; wx: number; wy: number; confidence?: number; fog?: number }
interface WorldBoundary { id: string; label: string; conceptId: string; born: number; bearing: number }
interface WorldNote { text: string; kind: string; conceptId: string }
export type AtlasCanvasSelection =
  | { kind: 'region'; region: MapRegion; index: number }
  | { kind: 'concept'; concept: WorldConcept }
  | { kind: 'record'; record: WorldRecord; conceptName: string }
  | { kind: 'boundary'; boundary: WorldBoundary; concept: WorldConcept };

const LEVELS = ['Constellations', 'Regions', 'Concepts', 'Records', 'Inside'];
const RECORD_TONE: Record<RecordType, string> = { position: '--stage-claim', inquiry: '--stage-examine', source: '--stage-encounter', practice: '--stage-act' };
const LINK_TONE = (type: string) => /contradicts|challenges|weakens|questions/.test(type) ? '--stage-claim'
  : /supports|strengthens|coheres/.test(type) ? '--stage-act'
    : /defines|refines|exemplifies/.test(type) ? '--stage-encounter'
      : /tested_by|expressed_in/.test(type) ? '--stage-integrate' : '--stage-examine';

const time = (value?: string) => { const parsed = Date.parse(value || ''); return Number.isFinite(parsed) ? parsed : 0; };
const band = (k: number, lo: number, hi: number, soft: number) => {
  const fadeIn = Math.min(1, Math.max(0, (Math.log(k) - Math.log(lo) + soft) / soft));
  const fadeOut = Math.min(1, Math.max(0, (Math.log(hi) - Math.log(k) + soft) / soft));
  return Math.min(fadeIn, fadeOut);
};

export function inquiryFog(status: Question['status'], answer?: string) {
  if (status === 'reopened') return 1;
  if (status === 'answered' || status === 'resolved') return 0;
  if (status === 'partially_answered' || status === 'provisionally_answered' || answer?.trim()) return .45;
  return 1;
}

export function positionContourCount(confidence?: number) {
  return typeof confidence === 'number' && Number.isFinite(confidence) ? 1 + Math.floor(Math.min(100, Math.max(0, confidence)) / 25) : 1;
}

export function boundaryLabels(concept: Pick<Concept, 'notSameAs' | 'counterexamples' | 'boundaryReview'>) {
  const notes = [concept.boundaryReview, ...(concept.notSameAs ?? []).map(note => note.trim() ? 'Not the same as: ' + note.trim() : ''), ...(concept.counterexamples ?? []).map(note => note.trim() ? 'Counterexample: ' + note.trim() : '')];
  return [...new Set(notes.map(note => note?.trim() || '').filter(Boolean))];
}

function drawLandmark(ctx: CanvasRenderingContext2D, type: 'inquiry' | 'source' | 'practice' | 'boundary', x: number, y: number, size: number) {
  ctx.beginPath();
  if (type === 'boundary') {
    ctx.moveTo(x - size, y + size * .35);
    ctx.lineTo(x + size, y + size * .35);
    ctx.lineTo(x + size * .55, y + size * .8);
    ctx.lineTo(x - size * .6, y + size * .8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - size * .14, y - size);
    ctx.lineTo(x + size * .65, y + size * .12);
    ctx.lineTo(x - size * .14, y + size * .12);
    ctx.closePath(); ctx.fill();
  } else if (type === 'inquiry') {
    ctx.arc(x, y, Math.max(1.7, size * .34), 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'source') {
    ctx.moveTo(x - size, y);
    ctx.lineTo(x + size, y);
    ctx.moveTo(x - size * .52, y - size * .72);
    ctx.lineTo(x - size * .52, y + size * .62);
    ctx.moveTo(x + size * .52, y - size * .72);
    ctx.lineTo(x + size * .52, y + size * .62);
    ctx.stroke();
  } else {
    ctx.moveTo(x - size * .55, y + size);
    ctx.lineTo(x - size * .55, y - size);
    ctx.lineTo(x + size * .75, y - size * .65);
    ctx.lineTo(x - size * .55, y - size * .1);
    ctx.stroke();
  }
}

/** How many records, links and notes rest on each concept. */
export function conceptInvolvement(world: { concepts: Array<{ id: string }>; records: Array<{ conceptId: string }>; notes: Array<{ conceptId: string }> }, links: PhilosophicalLink[]) {
  const counts = new Map(world.concepts.map((concept) => [concept.id, 0]));
  const bump = (id: string) => { if (counts.has(id)) counts.set(id, (counts.get(id) || 0) + 1); };
  world.records.forEach((record) => bump(record.conceptId));
  world.notes.forEach((note) => bump(note.conceptId));
  links.forEach((link) => { if (link.fromType === 'concept') bump(link.fromId); if (link.toType === 'concept') bump(link.toId); });
  return counts;
}

/** Elevation in contour rings: one for bare ground, then one per doubling of involvement, up to eight. */
export function elevationRings(involvement: number) {
  return Math.min(8, 1 + Math.floor(Math.log2(1 + Math.max(0, involvement))));
}

export function atlasConceptRoutes(concepts: WorldConcept[], links: PhilosophicalLink[], asOf?: number | null) {
  const byId = new Map(concepts.map((concept) => [concept.id, concept]));
  return links.flatMap((link) => {
    if (link.fromType !== 'concept' || link.toType !== 'concept') return [];
    const a = byId.get(link.fromId);
    const b = byId.get(link.toId);
    if (!a || !b || (asOf != null && Math.max(a.born, b.born, time(link.dateCreated)) > asOf + 86_399_999)) return [];
    return [{ a, b, link, label: `${a.name} ${link.type.replace(/_/g, ' ')} ${b.name}` }];
  });
}

export function buildAtlasWorld({ regions, concepts, positions, inquiries, sources, practices, viewport = { width: 1000, height: 600 } }: {
  regions: MapRegion[]; concepts: Concept[]; positions: VaultEntry[]; inquiries: Question[]; sources: Media[]; practices: Practice[];
  viewport?: { width: number; height: number };
}) {
  const byKey = new Map(concepts.map((concept) => [conceptKey(concept.name), concept]));
  const ids = new Set(concepts.map((concept) => concept.id));
  const regionOf = new Map<string, number>();
  const allRegions: MapRegion[] = [];
  // A concept may belong to several regions. Reserve space only for regions
  // with a visible primary member, while preserving all memberships in details.
  for (const region of regions) {
    const members = region.conceptIds.filter((id) => ids.has(id) && !regionOf.has(id));
    if (!members.length) continue;
    members.forEach((id) => regionOf.set(id, allRegions.length));
    allRegions.push({ ...region, conceptIds: members });
  }
  const placed = concepts.filter((concept) => regionOf.has(concept.id));
  const loose = concepts.filter((concept) => !regionOf.has(concept.id));
  if (loose.length) allRegions.push({ id: 'loose', name: 'Unmapped', conceptIds: loose.map((concept) => concept.id) });
  loose.forEach((concept) => regionOf.set(concept.id, allRegions.length - 1));
  const { centers: regionCenters, scale: regionScale, labelWidth } = atlasRegionLayout(allRegions.length, viewport);
  const worldConcepts: WorldConcept[] = [...placed, ...loose].map((concept) => {
    const region = regionOf.get(concept.id) ?? 0;
    const siblings = allRegions[region].conceptIds;
    const slot = Math.max(0, siblings.indexOf(concept.id));
    const angle = (slot / Math.max(1, siblings.length)) * Math.PI * 2 + region;
    const ring = siblings.length === 1 ? 0 : Math.min(190, 70 + siblings.length * 14) + (slot % 2) * 40;
    const clarity = [concept.description?.trim(), (concept.examples || []).length, (concept.aliases || []).length || (concept.notSameAs || []).length, (concept.counterexamples || []).length].filter(Boolean).length;
    return {
      id: concept.id, name: concept.name, definition: concept.description || '', status: concept.philosophyStatus, clarity,
      born: time(concept.dateCreated), region,
      wx: regionCenters[region].wx + Math.cos(angle) * ring, wy: regionCenters[region].wy + Math.sin(angle) * ring * 0.8,
    };
  });
  const conceptForTags = (tags: string[], ids: string[] = []) => {
    const byId = ids.map((id) => worldConcepts.find((concept) => concept.id === id)).find(Boolean);
    if (byId) return byId;
    for (const tag of tags) { const match = byKey.get(conceptKey(tag)); if (match) return worldConcepts.find((concept) => concept.id === match.id); }
    return undefined;
  };
  const records: WorldRecord[] = [];
  const orbit = new Map<string, number>();
  const add = (type: RecordType, id: string, label: string, born: string | undefined, concept?: WorldConcept, appearance?: Pick<WorldRecord, 'confidence' | 'fog'>) => {
    if (!concept || !label?.trim()) return;
    const n = orbit.get(concept.id) || 0;
    orbit.set(concept.id, n + 1);
    const angle = n * 2.399;
    const radius = 54 + (n % 3) * 16;
    records.push({ id: `${type}:${id}`, type, label, conceptId: concept.id, born: time(born), wx: concept.wx + Math.cos(angle) * radius, wy: concept.wy + Math.sin(angle) * radius * 0.85, ...appearance });
  };
  positions.filter((p) => !['abandoned', 'rejected', 'replaced'].includes(p.status)).forEach((p) => add('position', p.id, p.title, p.dateCreated, conceptForTags(p.tags || [], p.conceptIds), { confidence: p.confidence }));
  inquiries.forEach((q) => add('inquiry', q.id, q.text, q.dateCreated, conceptForTags((q as Question & { conceptTags?: string[] }).conceptTags || [], q.conceptIds), { fog: inquiryFog(q.status, q.answer) }));
  sources.forEach((s) => add('source', s.id, s.title, s.dateAdded, conceptForTags(s.tags || [], s.conceptIds || [])));
  practices.forEach((x) => add('practice', x.id, x.title, x.startDate || x.dateCreated, conceptForTags(x.conceptTags || [])));
  const notes: WorldNote[] = sources.flatMap((source) => (source.annotations || []).flatMap((note) => {
    const concept = conceptForTags(note.conceptTags || [], []);
    return concept ? [{ text: note.text, kind: note.type, conceptId: concept.id }] : [];
  }));
  const boundaries = concepts.flatMap(concept => {
    const labels = boundaryLabels(concept);
    return labels.map((label, index): WorldBoundary => ({
      id: concept.id + ':boundary:' + label, label, conceptId: concept.id,
      born: time(concept.dateUpdated || concept.dateCreated), bearing: (index - (labels.length - 1) / 2) * Math.min(.22, Math.PI / labels.length),
    }));
  });
  return { regions: allRegions, regionCenters, regionScale, labelWidth, concepts: worldConcepts, records, notes, boundaries };
}

export function AtlasTerritoryCanvas({ regions, concepts, positions, inquiries, sources, practices, links, asOf, from, onOpen, onOpenRegion, focus, fullScreen, onToggleFullScreen }: {
  regions: AtlasRegionViewModel[]; concepts: Concept[]; positions: VaultEntry[]; inquiries: Question[]; sources: Media[]; practices: Practice[];
  links: PhilosophicalLink[]; asOf?: number | null; from?: number | null;
  focus?: { id: string } | null;
  fullScreen?: boolean;
  onToggleFullScreen?: () => void;
  onOpenRegion?: (id: string) => void;
  onOpen: (target: { type: 'concept' | RecordType; id: string }) => void;
}) {
  const [viewport, setViewport] = useState({ width: 1000, height: 600 });
  const world = useMemo(() => buildAtlasWorld({ regions, concepts, positions, inquiries, sources, practices, viewport }), [regions, concepts, positions, inquiries, sources, practices, viewport]);
  const routes = useMemo(() => atlasConceptRoutes(world.concepts, links, asOf), [world, links, asOf]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ x: 0, y: 0, k: world.regionScale, tx: 0, ty: 0, tk: world.regionScale });
  const previousWorld = useRef(world);
  const [level, setLevel] = useState(1);
  const [selection, setSelection] = useState<AtlasCanvasSelection | null>(null);
  const selectionRef = useRef(selection);
  selectionRef.current = selection;
  const timeRef = useRef({ asOf, from });
  timeRef.current = { asOf, from };

  useEffect(() => {
    const previous = previousWorld.current;
    previousWorld.current = world;
    if (world === previous) return;
    const v = view.current;
    if (v.tk < .52) {
      v.k = v.tk = world.regionScale * (v.tk < previous.regionScale * .9 ? .8 : 1);
      v.x = v.tx = v.y = v.ty = 0;
    } else {
      // Preserve the user's location while rotating or entering full screen.
      const distance = (point: WorldConcept) => Math.hypot(point.wx - v.tx, point.wy - v.ty);
      const anchor = previous.concepts.reduce<WorldConcept | undefined>((best, point) =>
        !best || distance(point) < distance(best) ? point : best, undefined);
      const next = anchor && world.concepts.find((point) => point.id === anchor.id);
      if (anchor && next) {
        v.x = v.tx += next.wx - anchor.wx;
        v.y = v.ty += next.wy - anchor.wy;
      }
    }
  }, [world]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let width = 0; let height = 0; let raf = 0; let alive = true;
    const css = (name: string) => `hsl(${getComputedStyle(canvas).getPropertyValue(name).trim()})`;
    const alpha = (color: string, a: number) => color.replace(/^hsl\((.*)\)$/, `hsl($1 / ${a})`);
    let dark = document.documentElement.classList.contains('dark');
    let sea: CanvasPattern | null = null;
    let sky: CanvasPattern | null = null;
    const stars = document.createElement('canvas');
    stars.width = 317; stars.height = 277;
    const starlight = stars.getContext('2d');
    if (starlight) {
      starlight.fillStyle = '#111d2b'; starlight.fillRect(0, 0, stars.width, stars.height);
      let seed = 11;
      const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 43; i++) {
        starlight.fillStyle = `rgba(210, 228, 246, ${0.14 + random() * 0.30})`;
        starlight.fillRect(random() * stars.width, random() * stars.height, i % 7 === 0 ? 2 : 1, 1);
      }
      sky = ctx.createPattern(stars, 'repeat');
    }
    const refreshSea = () => {
      dark = document.documentElement.classList.contains('dark');
      const tile = document.createElement('canvas'); tile.width = 256; tile.height = 256;
      const p = tile.getContext('2d'); if (!p) return;
      p.fillStyle = dark ? '#112c38' : '#d2e8ea'; p.fillRect(0, 0, 256, 256);
      p.strokeStyle = dark ? '#224451' : '#badadc'; p.lineWidth = 1;
      for (const [x, y] of [[32, 40], [148, 104], [62, 174], [198, 222]]) {
        p.beginPath(); p.moveTo(x, y);
        p.bezierCurveTo(x + 5, y - 3, x + 11, y + 3, x + 18, y); p.stroke();
      }
      sea = ctx.createPattern(tile, 'repeat');
    };
    const size = () => {
      const ratio = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (width && height) setViewport((last) => last.width === width && last.height === height ? last : { width, height });
    };
    refreshSea();
    const themeWatch = new MutationObserver(refreshSea);
    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    size();
    const observer = new ResizeObserver(size); observer.observe(canvas);
    const toScreen = (x: number, y: number) => { const v = view.current; return [(x - v.x) * v.k + width / 2, (y - v.y) * v.k + height / 2] as const; };
    const seen = (born: number) => !timeRef.current.asOf || !born || born <= timeRef.current.asOf + 86399999;
    const isNew = (born: number) => Boolean(timeRef.current.from && born && born >= (timeRef.current.from || 0) && seen(born));
    const blob = (x: number, y: number, r: number, seed: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 28; i += 1) {
        const a = (i / 28) * Math.PI * 2; const rr = r * (1 + 0.13 * Math.sin(a * 3 + seed) + 0.07 * Math.cos(a * 5 + seed * 1.7));
        const px = x + Math.cos(a) * rr * 1.2; const py = y + Math.sin(a) * rr * 0.85;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath();
    };
    let placed: number[][] = [];
    const label = (text: string, x: number, y: number, font: string, color: string) => {
      ctx.font = font; const w = ctx.measureText(text).width; const box = [x - w / 2 - 4, y - 16, w + 8, 22];
      if (placed.some((p) => box[0] < p[0] + p[2] && box[0] + box[2] > p[0] && box[1] < p[1] + p[3] && box[1] + box[3] > p[1])) return;
      placed.push(box);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = dark ? '#112c38' : '#ebecda';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
      ctx.restore();
    };
    const wrap = (text: string, x: number, y: number, max: number, lineHeight: number, align: CanvasTextAlign = 'center', maxLines = 3) => {
      ctx.textAlign = align; const words = text.split(' '); let line = ''; let n = 0;
      for (const word of words) { const test = line ? `${line} ${word}` : word; if (ctx.measureText(test).width > max && line) { ctx.fillText(line, x, y + n * lineHeight); line = word; n += 1; if (n >= maxLines) return; } else line = test; }
      ctx.fillText(line, x, y + n * lineHeight);
    };
    const conceptById = new Map(world.concepts.map((concept) => [concept.id, concept]));
    const conceptIndex = new Map(world.concepts.map((concept, index) => [concept.id, index]));
    // Elevation: how involved each concept is in the rest of the thinking.
    const involvement = conceptInvolvement(world, links);
    const terrainRadius = (concept: WorldConcept, k: number, inside: number) =>
      34 * k * (1 + inside * .55) * (.8 + elevationRings(involvement.get(concept.id) || 0) * .07);
    const shipPoint = (boundary: WorldBoundary, owner: WorldConcept, k: number) => {
      const center = world.regionCenters[owner.region];
      const [x, y] = toScreen(center.wx, center.wy);
      const dx = (owner.wx - center.wx) / 1.2, dy = (owner.wy - center.wy) / .85;
      const a = (dx || dy ? Math.atan2(dy, dx) : Math.PI / 3) + boundary.bearing;
      const seed = owner.region * 1.3;
      const edge = 264 * k * 1.045 * (1 + .13 * Math.sin(a * 3 + seed) + .07 * Math.cos(a * 5 + seed * 1.7));
      return [x + Math.cos(a) * (edge * 1.2 + 14), y + Math.sin(a) * (edge * .85 + 14)] as const;
    };
    const makeFogMask = (color: string) => {
      const mask = document.createElement('canvas');
      mask.width = 180; mask.height = 88;
      const mist = mask.getContext('2d');
      if (!mist) return mask;
      for (const [x, y, radius] of [[65, 45, 34], [94, 38, 30], [119, 47, 28], [86, 55, 28]]) {
        const gradient = mist.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, `rgba(${color},.44)`);
        gradient.addColorStop(.5, `rgba(${color},.23)`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        mist.fillStyle = gradient;
        mist.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
      return mask;
    };
    const paleFog = makeFogMask('214,232,234');
    const slateFog = makeFogMask('56,102,115');

    const frame = () => {
      if (!alive) return;
      const v = view.current;
      v.x += (v.tx - v.x) * 0.18; v.y += (v.ty - v.y) * 0.18; v.k = Math.exp(Math.log(v.k) + (Math.log(v.tk) - Math.log(v.k)) * 0.18);
      const k = v.k; placed = [];
      const fogMask = dark ? paleFog : slateFog;
      const accent = css('--stage-integrate'); const fg = css('--foreground'); const dim = css('--muted-foreground');
      const land = Math.max(0, Math.min(1, (k / world.regionScale - .8) / .2));
      const sA = 1 - land;
      const rA = land * band(k, .04, .5, .4);
      const cA = band(k, 0.55, 1.3, 0.4); const recA = band(k, 1.45, 2.9, 0.3); const iA = band(k, 3.3, 20, 0.3);
      ctx.fillStyle = sky || '#111d2b';
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.globalAlpha = land;
      ctx.fillStyle = sea || css('--background');
      const driftX = -(v.x * k * .18) % 256, driftY = -(v.y * k * .18) % 256;
      ctx.translate(driftX, driftY); ctx.fillRect(-driftX, -driftY, width, height); ctx.restore();
      const ink = land < 0.6 ? 'hsl(211 51% 94%)' : fg;
      const visibleConcepts = world.concepts.filter((concept) => seen(concept.born));
      const regionVisible = (index: number) => visibleConcepts.some((concept) => concept.region === index);
      ctx.globalAlpha = land;
      for (let index = 0; land > 0 && index < world.regions.length; index++) {
        if (!regionVisible(index)) continue;
        const [x, y] = toScreen(world.regionCenters[index].wx, world.regionCenters[index].wy);
        const r = 264 * k;
        if (x + r * 1.6 < 0 || x - r * 1.6 > width || y + r * 1.25 < 0 || y - r * 1.25 > height) continue;
        if (world.regions[index].id === 'loose') {
          ctx.globalAlpha = land * .42;
          ctx.drawImage(fogMask, x - 2 * r, y - r, 4 * r, 2 * r);
          ctx.drawImage(fogMask, x - 1.5 * r, y - .7 * r, 3 * r, 1.6 * r);
          ctx.globalAlpha = land;
          continue;
        }
        blob(x, y, r * 1.045, index * 1.3); ctx.fillStyle = dark ? '#244c56' : '#afd6d7'; ctx.fill();
        blob(x, y, r, index * 1.3); ctx.fillStyle = dark ? '#273d39' : '#ebecda'; ctx.fill();
        const focusedRegion = selectionRef.current?.kind === 'region' && selectionRef.current.index === index;
        ctx.strokeStyle = focusedRegion ? accent : dark ? '#678882' : '#83a7a1'; ctx.lineWidth = focusedRegion ? 2.5 : 1.3; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (sA > 0) {
        ctx.globalAlpha = sA;
        world.regions.forEach((region, index) => {
          if (!regionVisible(index)) return;
          const [cx, cy] = toScreen(world.regionCenters[index].wx, world.regionCenters[index].wy);
          const count = visibleConcepts.filter((concept) => concept.region === index).length;
          const r = 210 * k;
          ctx.textAlign = 'center'; ctx.font = 'italic 600 15px "Playfair Display", Georgia, serif'; ctx.fillStyle = ink;
          ctx.fillText(`${region.name} · ${count}`, cx, cy + r + 18, Math.max(30, world.labelWidth * .8));
        });
        ctx.globalAlpha = 1;
      }
      if (rA > 0) {
        ctx.globalAlpha = rA;
        world.regions.forEach((region, index) => {
          if (!regionVisible(index)) return;
          const [cx, cy] = toScreen(world.regionCenters[index].wx, world.regionCenters[index].wy);
          if (rA > sA) {
            ctx.textAlign = 'center';
            ctx.font = `600 ${Math.max(13, Math.min(18, 55 * k))}px "Playfair Display", Georgia, serif`;
            ctx.fillStyle = ink;
            ctx.fillText(region.name, cx, cy - 230 * k - 4, Math.max(30, world.labelWidth));
          }
        });
        ctx.globalAlpha = 1;
      }
      // Concept nodes and their routes show from the regions level up, so the
      // first view is already a map of connected nodes.
      const conceptLayer = Math.max(cA, recA, iA, rA * 0.85, sA);
      const selected = selectionRef.current;
      const selectedId = selected?.kind === 'concept' ? selected.concept.id : null;
      if (conceptLayer > 0) {
        if (sA > 0) {
          const groups = new Map<number, WorldConcept[]>();
          for (const concept of visibleConcepts) {
            const group = groups.get(concept.region);
            if (group) group.push(concept); else groups.set(concept.region, [concept]);
          }
          ctx.globalAlpha = sA * .65;
          ctx.strokeStyle = '#a8bfd6';
          ctx.lineWidth = 1;
          for (const [region, group] of groups) {
            if (group.length < 2 || world.regions[region].id === 'loose') continue;
            const { wx, wy } = world.regionCenters[region];
            group.sort((a, b) => Math.atan2(a.wy - wy, a.wx - wx) - Math.atan2(b.wy - wy, b.wx - wx));
            ctx.beginPath();
            group.forEach((concept, index) => {
              const [x, y] = toScreen(concept.wx, concept.wy);
              if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            });
            if (group.length > 2) ctx.closePath();
            ctx.stroke();
          }
        }
        routes.forEach(({ a, b, link }) => {
          if (land < 0.6 && a.region === b.region) return;
          const [x1, y1] = toScreen(a.wx, a.wy); const [x2, y2] = toScreen(b.wx, b.wy);
          const focus = selectedId && (a.id === selectedId || b.id === selectedId);
          ctx.globalAlpha = conceptLayer * (1 - iA * 0.85);
          ctx.strokeStyle = alpha(css(LINK_TONE(link.type)), focus ? 0.95 : selectedId ? 0.16 : 0.55);
          ctx.lineWidth = focus ? 2.6 : 1.3; ctx.beginPath();
          if (land < 0.6) {
            ctx.strokeStyle = alpha(ink, focus ? 0.95 : selectedId ? 0.2 : 0.72);
            ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
          } else if (link.type === 'contradicts') {
            ctx.moveTo(x1, y1);
            for (let i = 1; i < 10; i += 1) { const t = i / 10; const x = x1 + (x2 - x1) * t; const y = y1 + (y2 - y1) * t; const o = (i % 2 ? 1 : -1) * 7; const nx = -(y2 - y1); const ny = x2 - x1; const l = Math.hypot(nx, ny) || 1; ctx.lineTo(x + (nx / l) * o, y + (ny / l) * o); }
            ctx.lineTo(x2, y2);
          } else { ctx.setLineDash([7, 5]); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 - 26 * Math.min(k, 2), x2, y2); }
          ctx.stroke(); ctx.setLineDash([]);
          if (k > 0.7 && focus) { ctx.fillStyle = css(LINK_TONE(link.type)); ctx.font = '9px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(link.type.replace(/_/g, ' ').toUpperCase(), (x1 + x2) / 2, (y1 + y2) / 2 - 14 * Math.min(k, 2)); }
        });
        visibleConcepts.forEach((concept) => {
          const index = conceptIndex.get(concept.id) || 0;
          const [x, y] = toScreen(concept.wx, concept.wy);
          if (x < -300 || x > width + 300 || y < -300 || y > height + 300) return;
          const radius = 34 * k * (1 + iA * 0.55); const fresh = isNew(concept.born);
          ctx.globalAlpha = conceptLayer;
          // Contour lines, as on a topographic map: one ring per elevation step,
          // so a concept that much of your thinking rests on stands tall.
          const elevation = involvement.get(concept.id) || 0;
          const rings = elevationRings(elevation);
          const base = terrainRadius(concept, k, iA);
          blob(x, y, base, index); ctx.fillStyle = alpha(accent, (fresh ? 0.14 : 0.05) + concept.clarity * 0.035); ctx.fill();
          for (let ring = 0; land >= 0.6 && ring < rings; ring += 1) {
            blob(x, y, base * (1 - ring / (rings + 0.6)), index + ring * 0.35);
            ctx.strokeStyle = alpha(ink, Math.min(0.85, 0.3 + ring * 0.08));
            ctx.lineWidth = ring === 0 ? (concept.id === selectedId ? 2.5 : 1.4) : (ring % 4 === 3 ? 1.3 : 0.8);
            if (ring === 0 && concept.status === 'contested') ctx.setLineDash([6, 4]);
            ctx.stroke(); ctx.setLineDash([]);
          }
          if (k > 0.7 && cA > 0.3) { ctx.font = '9px "JetBrains Mono", monospace'; ctx.fillStyle = alpha(ink, 0.75); ctx.textAlign = 'left'; ctx.fillText(`\u25B2 ${elevation}`, x + 9, y - 6); }
          const star = Math.max(2.4, Math.min(8, 6 * k));
          ctx.beginPath(); ctx.moveTo(x, y - star * 1.3);
          ctx.lineTo(x + star * .32, y - star * .32); ctx.lineTo(x + star, y);
          ctx.lineTo(x + star * .32, y + star * .32); ctx.lineTo(x, y + star * 1.3);
          ctx.lineTo(x - star * .32, y + star * .32); ctx.lineTo(x - star, y);
          ctx.lineTo(x - star * .32, y - star * .32); ctx.closePath();
          ctx.fillStyle = dark || land < 0.6 ? '#ffedbc' : '#624417'; ctx.fill();
          if (land >= 0.6 || concept.id === selectedId) { ctx.beginPath(); ctx.arc(x, y, Math.max(5, Math.min(11, 8 * k)), 0, 7); ctx.strokeStyle = alpha(ink, 0.5); ctx.lineWidth = 1; ctx.stroke(); }
          if (fresh) { ctx.fillStyle = accent; ctx.font = '9px "JetBrains Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('NEW', x, y - radius * 0.9 - 4); }
          if (land >= .6 && k >= .25) label(concept.name, x, iA > 0.3 ? y - radius * 0.85 - 12 : y + Math.max(20, 14 * k), `italic 600 ${Math.max(13, Math.min(20, 15 * k))}px "Playfair Display", Georgia, serif`, fg);
        });
        ctx.globalAlpha = 1;
      }
      const recordLayer = Math.max(recA, iA);
      if (cA > 0 || recordLayer > 0) {
        for (const record of world.records) {
          const owner = conceptById.get(record.conceptId);
          if (timeRef.current.asOf != null || !record.fog || !owner || !seen(record.born) || !seen(owner.born)) continue;
          const [x, y] = toScreen(record.wx, record.wy);
          if (x < -100 || x > width + 100 || y < -65 || y > height + 65) continue;
          const size = Math.min(145, 48 + 22 * k);
          ctx.globalAlpha = record.fog * Math.max(cA * .66, recordLayer);
          ctx.drawImage(fogMask, x - size / 2, y - size * .25, size, size * .5);
        }
        world.records.forEach((record) => {
          const owner = conceptById.get(record.conceptId); if (!owner || !seen(record.born) || !seen(owner.born)) return;
          const [x, y] = toScreen(record.wx, record.wy);
          if (x < -60 || x > width + 60 || y < -60 || y > height + 60) return;
          const [cx, cy] = toScreen(owner.wx, owner.wy); const color = css(RECORD_TONE[record.type]);
          if (recordLayer > 0) { ctx.globalAlpha = recordLayer * 0.6; ctx.strokeStyle = alpha(color, 0.5); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke(); }
          ctx.globalAlpha = Math.max(cA * 0.5, recordLayer);
          const s = record.type === 'position' ? Math.min(26, 6 + k * 4) : recordLayer > 0 ? 6 + recordLayer * 2 : 2.5;
          ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = s > 3 ? 1.6 : 1;
          if (record.type === 'position') {
            const count = positionContourCount(timeRef.current.asOf == null ? record.confidence : undefined);
            const seed = record.wx + record.wy;
            for (let ring = 0; ring < count; ring++) {
              blob(x, y, s * (1 - .73 * ring / count), seed);
              if (ring === 0) { ctx.fillStyle = alpha(color, .11); ctx.fill(); }
              ctx.strokeStyle = alpha(color, .68 + ring * .065);
              ctx.lineWidth = ring ? .95 : 1.5;
              ctx.stroke();
            }
          } else drawLandmark(ctx, record.type, x, y, s);
          if (selected?.kind === 'record' && selected.record.id === record.id) { ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, s + 6, 0, 7); ctx.stroke(); }
          if (recordLayer > 0.3) { ctx.globalAlpha = recordLayer; label(record.label.length > 32 ? `${record.label.slice(0, 30)}…` : record.label, x, y + s + 15, '13px Spectral, Georgia, serif', dim); }
        });
        ctx.globalAlpha = 1;
      }
      const shoreLayer = Math.max(cA, recordLayer);
      for (const boundary of world.boundaries) {
        const owner = conceptById.get(boundary.conceptId);
        if (shoreLayer <= 0 || !owner || !seen(owner.born) || !seen(boundary.born)) continue;
        const [x, y] = shipPoint(boundary, owner, k);
        if (x < -20 || x > width + 20 || y < -20 || y > height + 20) continue;
        ctx.globalAlpha = shoreLayer;
        ctx.fillStyle = dark ? '#ffe8b0' : '#35485e';
        drawLandmark(ctx, 'boundary', x, y, Math.min(12, 7 + k));
        if (selected?.kind === 'boundary' && selected.boundary.id === boundary.id) {
          ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.strokeStyle = fg; ctx.lineWidth = 1; ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      if (iA > 0) {
        ctx.globalAlpha = iA;
        visibleConcepts.forEach((concept) => {
          const [x, y] = toScreen(concept.wx, concept.wy); if (x < -400 || x > width + 400 || y < -400 || y > height + 400) return;
          ctx.font = '10px "JetBrains Mono", monospace'; ctx.fillStyle = accent; ctx.textAlign = 'center'; ctx.fillText(concept.definition ? 'DEFINITION' : 'NO DEFINITION YET', x, y - 6);
          ctx.fillStyle = fg; ctx.font = `italic ${Math.min(16, 3 * k)}px "Playfair Display", Georgia, serif`; if (concept.definition) wrap(concept.definition, x, y + 14, Math.min(170, 44 * k), 18);
          const notes = world.notes.filter((note) => note.conceptId === concept.id).slice(0, 4);
          notes.forEach((note, i) => {
            const a = -Math.PI * 0.75 + i * ((Math.PI * 2) / Math.max(notes.length, 1)); const radius = 40 * k; const nx = x + Math.cos(a) * radius * 1.15; const ny = y + Math.sin(a) * radius * 0.9 - 20; const w = Math.min(170, 40 * k);
            ctx.fillStyle = css('--card'); ctx.strokeStyle = alpha(css('--stage-encounter'), 0.8); ctx.lineWidth = 1; ctx.beginPath(); ctx.rect(nx - w / 2, ny - 18, w, 66); ctx.fill(); ctx.stroke();
            ctx.fillStyle = css('--stage-encounter'); ctx.fillRect(nx - w / 2, ny - 18, 3, 66);
            ctx.font = '9px "JetBrains Mono", monospace'; ctx.textAlign = 'left'; ctx.fillText((note.kind || 'note').toUpperCase(), nx - w / 2 + 10, ny - 4);
            ctx.fillStyle = fg; ctx.font = '12px Spectral, Georgia, serif'; wrap(note.text, nx - w / 2 + 10, ny + 12, w - 18, 14, 'left', 3);
          });
        });
        ctx.globalAlpha = 1;
      }
      const nextLevel = land < .6 ? 0 : k < 0.52 ? 1 : k < 1.4 ? 2 : k < 3.1 ? 3 : 4;
      setLevel((current) => current === nextLevel ? current : nextLevel);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const zoomAt = (factor: number, mx: number, my: number) => {
      const v = view.current; const nk = Math.max(.02, Math.min(9, v.tk * factor));
      const wx = (mx - width / 2) / v.k + v.x; const wy = (my - height / 2) / v.k + v.y;
      v.tx = wx - (mx - width / 2) / nk; v.ty = wy - (my - height / 2) / nk; v.tk = nk;
    };
    const onWheel = (event: WheelEvent) => { event.preventDefault(); const r = canvas.getBoundingClientRect(); zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX - r.left, event.clientY - r.top); };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    const pointers = new Map<number, [number, number]>(); let lastDistance = 0; let moved = false;
    const hitConcept = (mx: number, my: number) => world.concepts.find((concept) => { if (!seen(concept.born)) return false; const [x, y] = toScreen(concept.wx, concept.wy); return Math.hypot(x - mx, y - my) < Math.max(22, 38 * view.current.k * (view.current.k > 3 ? 1.5 : 1)); });
    const hitRecord = (mx: number, my: number) => {
      const k = view.current.k;
      if (k <= 1.3) return undefined;
      let nearest: WorldRecord | undefined;
      let distance = Infinity;
      for (const record of world.records) {
        const owner = conceptById.get(record.conceptId);
        if (!owner || !seen(owner.born) || !seen(record.born)) continue;
        const [x, y] = toScreen(record.wx, record.wy);
        const gap = Math.hypot(x - mx, y - my);
        if (gap < distance && gap < (record.type === 'position' ? Math.min(28, 10 + 4 * k) : 14)) { nearest = record; distance = gap; }
      }
      return nearest;
    };
    const hitShip = (mx: number, my: number) => {
      const k = view.current.k;
      if (k < .52) return undefined;
      let nearest: AtlasCanvasSelection | undefined;
      let distance = 18;
      for (const boundary of world.boundaries) {
        const concept = conceptById.get(boundary.conceptId);
        if (!concept || !seen(concept.born) || !seen(boundary.born)) continue;
        const [x, y] = shipPoint(boundary, concept, k);
        const gap = Math.hypot(x - mx, y - my);
        if (gap < distance) { nearest = { kind: 'boundary', boundary, concept }; distance = gap; }
      }
      return nearest;
    };
    const down = (event: PointerEvent) => { canvas.setPointerCapture(event.pointerId); pointers.set(event.pointerId, [event.clientX, event.clientY]); moved = false; };
    const hitRegion = (mx: number, my: number) => {
      const v = view.current;
      let nearest = -1;
      let distance = Infinity;
      world.regionCenters.forEach((center, index) => {
        const [x, y] = toScreen(center.wx, center.wy);
        const radius = Math.max(32, 264 * v.k);
        const gap = Math.hypot((x - mx) / 1.2, (y - my) / 0.85);
        if (gap >= radius || gap >= distance || !world.concepts.some(concept => concept.region === index && seen(concept.born))) return;
        nearest = index; distance = gap;
      });
      return nearest;
    };
    const move = (event: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      if (!pointers.has(event.pointerId)) { const mx = event.clientX - r.left; const my = event.clientY - r.top; canvas.style.cursor = hitShip(mx, my) || hitRecord(mx, my) || hitConcept(mx, my) || hitRegion(mx, my) >= 0 ? 'pointer' : 'grab'; return; }
      const previous = pointers.get(event.pointerId)!; pointers.set(event.pointerId, [event.clientX, event.clientY]);
      const v = view.current;
      if (pointers.size === 1) { const dx = event.clientX - previous[0]; const dy = event.clientY - previous[1]; if (Math.abs(dx) + Math.abs(dy) > 2) moved = true; v.tx -= dx / v.k; v.ty -= dy / v.k; v.x = v.tx; v.y = v.ty; }
      else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (lastDistance) zoomAt(d / lastDistance, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); lastDistance = d; moved = true; }
    };
    const up = (event: PointerEvent) => {
      const r = canvas.getBoundingClientRect(); const mx = event.clientX - r.left; const my = event.clientY - r.top; const v = view.current;
      if (!moved && pointers.size === 1) {
        const ship = hitShip(mx, my);
        const record = hitRecord(mx, my);
        if (ship) setSelection(ship);
        else if (record) setSelection({ kind: 'record', record, conceptName: world.concepts.find((concept) => concept.id === record.conceptId)?.name || '' });
        else {
          const concept = v.k >= 0.52 ? hitConcept(mx, my) : null;
          if (concept) {
            setSelection({ kind: 'concept', concept });
            if (v.k < 3.1) { v.tx = concept.wx; v.ty = concept.wy; v.tk = 3.8; }
          } else {
            const index = hitRegion(mx, my);
            if (index >= 0) setSelection({ kind: 'region', region: world.regions[index], index });
          }
        }
      }
      pointers.delete(event.pointerId); if (pointers.size < 2) lastDistance = 0;
    };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    return () => {
      alive = false; cancelAnimationFrame(raf); observer.disconnect(); themeWatch.disconnect();
      canvas.removeEventListener('wheel', onWheel); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up);
    };
  }, [world, links, routes]);

  useEffect(() => {
    if (!focus) return;
    const concept = world.concepts.find(item => item.id === focus.id);
    if (!concept || (asOf && concept.born && concept.born > asOf + 86_399_999)) return;
    const v = view.current; v.tx = concept.wx; v.ty = concept.wy; v.tk = 0.85;
    setSelection({ kind: 'concept', concept });
  }, [focus, world, asOf]);

  const goLevel = (index: number) => {
    const v = view.current; v.tk = [world.regionScale * .8, world.regionScale, .85, 2, 4.2][index];
    if (index <= 1) { v.tx = 0; v.ty = 0; }
    else {
      const visible = world.concepts.filter((point) => !asOf || !point.born || point.born <= asOf + 86_399_999);
      const selected = selection?.kind === 'concept' ? visible.find((point) => point.id === selection.concept.id)
        : selection?.kind === 'region' ? visible.find((point) => point.region === selection.index) : null;
      const target = selected ?? visible.reduce<WorldConcept | undefined>((best, point) =>
        !best || Math.hypot(point.wx - v.x, point.wy - v.y) < Math.hypot(best.wx - v.x, best.wy - v.y) ? point : best, undefined);
      if (target) { v.tx = target.wx; v.ty = target.wy; }
    }
  };
  const zoom = (factor: number) => { const v = view.current; v.tk = Math.max(.02, Math.min(9, v.tk * factor)); };
  const regionDetail = selection?.kind === 'region' ? regions.find(region => region.id === selection.region.id) : undefined;
  const regionConcepts = selection?.kind === 'region' ? world.concepts.filter((concept) => concept.region === selection.index && (!asOf || !concept.born || concept.born <= asOf + 86_399_999)) : [];
  const conceptBoundaries = selection?.kind === 'concept' ? world.boundaries.filter(boundary => boundary.conceptId === selection.concept.id && (asOf == null || !boundary.born || boundary.born <= asOf + 86_399_999)) : [];
  const shownRoutes = level === 0 ? routes.filter(({ a, b }) => a.region !== b.region) : routes;

  return (
    <div className={cn("noesis-territory flex flex-col", fullScreen && "noesis-territory--fullscreen")} style={{ minHeight: 0 }}>
      <div className="flex shrink-0 items-center justify-between gap-1 border-b border-border px-2">
        {fullScreen && <h1 className="shrink-0 pr-1 font-headline text-lg font-semibold">Atlas</h1>}
        <div className="hidden items-center gap-1 md:flex" role="group" aria-label="Zoom level">
          {LEVELS.map((name, index) => (
            <button key={name} type="button" className={cn('min-h-10 rounded-lg px-2 text-sm hover:bg-muted', level === index ? 'bg-muted text-foreground' : 'text-muted-foreground')} aria-current={level === index} onClick={() => goLevel(index)}>{name}</button>
          ))}
        </div>
        <select aria-label="Zoom level" className="h-11 min-w-0 flex-1 truncate bg-card text-foreground md:hidden" value={level} onChange={(event) => goLevel(Number(event.target.value))}>
          {LEVELS.map((name, index) => <option key={name} value={index}>{name}</option>)}
        </select>
        <div className="flex shrink-0 items-center [&_button]:grid [&_button]:size-11 [&_button]:place-items-center [&_button]:rounded-lg [&_button:hover]:bg-muted">
          <button type="button" className="text-xl" aria-label="Zoom out" onClick={() => zoom(0.7)}>−</button>
          <button type="button" className="text-xl" aria-label="Zoom in" onClick={() => zoom(1.4)}>+</button>
          {onToggleFullScreen && <button type="button" aria-label={fullScreen ? 'Exit full screen map' : 'Open full screen map'} aria-pressed={!!fullScreen} onClick={onToggleFullScreen}>
            {fullScreen ? <Minimize size={16} aria-hidden="true" /> : <Maximize size={16} aria-hidden="true" />}
          </button>}
        </div>
      </div>
      <div className="relative min-h-0 flex-1 overflow-hidden">
      <canvas ref={canvasRef} className="noesis-territory__canvas" aria-label="Atlas territory map. Scroll or pinch to zoom, drag to pan, select a region, concept, or record." />
      {selection && <aside className="noesis-territory__panel" aria-label="Selection">
        {selection?.kind === 'region' && (
          <div className="noesis-territory__card">
            <div className="flex items-center justify-between gap-2">
              <span className="noesis-territory__eyebrow">{selection.region.id === 'loose' ? 'Outside regions' : 'Region'}</span>
              <Button variant="ghost" size="sm" onClick={() => setSelection(null)}>Close</Button>
            </div>
            <h2>{selection.region.name}</h2>
            {!asOf && (regionDetail?.description || regionDetail?.explanation) && <p className="break-words">{regionDetail.description || regionDetail.explanation}</p>}
            {!asOf && regionDetail && <dl className="my-3 grid grid-cols-2 gap-2 text-xs">
              <div><dt>Positions</dt><dd className="font-semibold">{regionDetail.positionIds.length}</dd></div>
              <div><dt>Inquiries</dt><dd className="font-semibold">{regionDetail.inquiryIds.length}</dd></div>
              <div><dt>Sources</dt><dd className="font-semibold">{regionDetail.sourceIds.length}</dd></div>
              <div><dt>Practices</dt><dd className="font-semibold">{regionDetail.practiceIds.length}</dd></div>
            </dl>}
            <p>{regionConcepts.length} concept{regionConcepts.length === 1 ? '' : 's'} {selection.region.id === 'loose' ? 'without a region' : 'in this region'}.</p>
            <div className="flex flex-wrap gap-2 pb-2">
              <Button size="sm" variant="outline" onClick={() => {
                const center = world.regionCenters[selection.index]; if (!center) return;
                const v = view.current; v.tx = center.wx; v.ty = center.wy; v.tk = 0.7;
              }}>Zoom to region</Button>
              {regionDetail && <Button size="sm" variant="ghost" onClick={() => onOpenRegion?.(regionDetail.id)}>Region details</Button>}
            </div>
            <div className="flex flex-wrap gap-1.5">{regionConcepts.map((concept) => <button key={concept.id} type="button" className="noesis-territory__chip" onClick={() => { setSelection({ kind: 'concept', concept }); const v = view.current; v.tx = concept.wx; v.ty = concept.wy; v.tk = 3.8; }}>{concept.name}</button>)}</div>
          </div>
        )}
        {selection?.kind === 'concept' && (
          <div className="noesis-territory__card">
            <span className="noesis-territory__eyebrow">Concept{selection.concept.status ? ` · ${selection.concept.status}` : ''}</span>
            <h2>{selection.concept.name}</h2>
            {selection.concept.definition ? <p className="italic">{selection.concept.definition}</p> : <p>No definition yet.</p>}
            <div className="noesis-territory__stats">
              {(['position', 'inquiry', 'source', 'practice'] as RecordType[]).map((type) => <div key={type}><b>{world.records.filter((record) => record.conceptId === selection.concept.id && record.type === type).length}</b><span>{type === 'inquiry' ? 'inquiries' : `${type}s`}</span></div>)}
            </div>
            {conceptBoundaries.length > 0 && <details>
              <summary className="cursor-pointer text-foreground">Boundaries ({conceptBoundaries.length})</summary>
              <ul className="divide-y divide-border">
                {conceptBoundaries.map(boundary => <li key={boundary.id}><button type="button" className="min-h-11 w-full py-1 text-left text-foreground hover:underline" onClick={() => setSelection({ kind: 'boundary', boundary, concept: selection.concept })}>{boundary.label}</button></li>)}
              </ul>
            </details>}
            <Button type="button" size="sm" onClick={() => onOpen({ type: 'concept', id: selection.concept.id })}>Open concept</Button>
          </div>
        )}
        {selection?.kind === 'record' && (
          <div className="noesis-territory__card">
            <span className="noesis-territory__eyebrow">{selection.record.type} · in {selection.conceptName}</span>
            <h3>{selection.record.label}</h3>
            {selection.record.type === 'position' && asOf == null && typeof selection.record.confidence === 'number' && <p>Stated confidence: {selection.record.confidence}%</p>}
            <Button type="button" size="sm" onClick={() => onOpen({ type: selection.record.type, id: selection.record.id.split(':').slice(1).join(':') })}>Open {selection.record.type}</Button>
          </div>
        )}
        {selection?.kind === 'boundary' && (asOf == null || !selection.boundary.born || selection.boundary.born <= asOf + 86_399_999) && (
          <div className="noesis-territory__card break-words">
            <span className="noesis-territory__eyebrow">Boundary · {selection.concept.name}</span>
            <p className="text-foreground">{selection.boundary.label}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => setSelection({ kind: 'concept', concept: selection.concept })}>Back to concept</Button>
          </div>
        )}
        {selection.kind !== 'region' && <button type="button" className="noesis-territory__clear min-h-11 rounded-lg bg-card px-3" onClick={() => setSelection(null)}>Clear selection</button>}
      </aside>}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 text-xs">
        <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
          {shownRoutes.length > 0 && <i aria-hidden="true" className="w-6 shrink-0 border-t-2 border-dashed" style={{ borderColor: shownRoutes.length === 1 ? `hsl(var(${LINK_TONE(shownRoutes[0].link.type)}))` : undefined }} />}
          <span className="truncate">{shownRoutes.length === 1 ? shownRoutes[0].label : shownRoutes.length ? `${shownRoutes.length} concept links` : 'Select a region to explore'}</span>
        </div>
        <Popover>
          <PopoverTrigger className="flex min-h-11 shrink-0 items-center gap-1.5 font-medium"><BookOpen className="size-4" aria-hidden="true" />Map key</PopoverTrigger>
          <PopoverContent align="end" side="top" collisionPadding={12} aria-label="Map key" className="max-h-[min(26rem,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-24px)] space-y-3 overflow-y-auto text-sm">
            <p>Each island groups related concepts. The mist at Unmapped holds concepts without a region. Select a region to explore it, drag to pan, or pinch to zoom.</p>
            <p>Concept contours show how often a concept appears. Position contours show stated confidence. Haze around a dot marks an open inquiry. Ships mark concept boundaries.</p>
            <p>Dashed lines link concepts. Zigzags mark contradictions. In Constellations, outlines group concepts in the same region and straight lines connect regions.</p>
            <div className="grid gap-1.5 text-xs">
              {[['--stage-act', 'supports · strengthens · coheres'], ['--stage-claim', 'challenges · weakens · contradicts'], ['--stage-encounter', 'defines · refines · exemplifies'], ['--stage-examine', 'explains · depends on · derived from'], ['--stage-integrate', 'tested by · expressed in']].map(([tone, text]) => (
                <span key={tone} className="flex items-center gap-2"><i className="inline-block w-5 border-t-2 border-dashed" style={{ borderColor: `hsl(var(${tone}))` }} />{text}</span>
              ))}
            </div>
            {shownRoutes.length > 0 && <ul className="divide-y divide-border">
              {shownRoutes.map(({ link, label }) => <li key={link.id} className="break-words py-2">
                <strong>{label}</strong>
                {link.note && <p className="mt-1 text-muted-foreground">{link.note}</p>}
              </li>)}
            </ul>}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
}
