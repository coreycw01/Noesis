'use client';

import { useMemo } from 'react';
import type { MapPlace } from '@/components/Artifacts/ArtifactMapFigures';
import { spacedCapitals, wrapText } from '@/components/Artifacts/artifact-map-text';
import type { ConstellationLayout } from '@/lib/artifact-constellations';
import type { FigureStar } from '@/lib/artifact-figure';
import { FIGURE_REACH, type MapView } from '@/lib/artifact-map-fit';
import { placeLabels, type LabelBox, type LabelSide } from '@/lib/artifact-map-labels';
import { artifactTitle, countOf, recordTitle, type MapRecord } from '@/lib/artifact-map-records';

export const RECORD_FONT = '500 12.5px';
const LINE = 15;
export const CARD_WIDTH = 248;

export interface MapIcon { id: string; star: FigureStar; left: number; top: number; size: number; missing: boolean; selected: boolean; quiet: boolean; label: string }
interface Placed { left: number; top: number; width: number }
export interface MapMarks {
  icons: MapIcon[];
  /** Names of records, beside their stars. */
  names: (Placed & { id: string; star: string; lines: string[]; selected: boolean })[];
  cards: { id: string; star: FigureStar; left: number; top: number; selected: boolean }[];
  /** Records close enough for a card whose card has not been measured yet. */
  unmeasured: { id: string; star: FigureStar; selected: boolean }[];
  titles: (Placed & { id: string; lines: string[]; count: string })[];
  skies: (Placed & { name: string; text: string; count: number; short: boolean })[];
}

export const cardKey = (id: string, star: string, selected: boolean) => `${id}|${star}|${selected ? 1 : 0}`;
/* A name goes outward, away from the figure, so the engraving is not written
   over. Only a star at the very top or foot has free ground above or below. On a
   phone a name turned inward would reach the other wing and seem to name it. */
function outward({ x, y }: FigureStar, { top, bottom }: MapPlace['reach'], small: boolean): readonly LabelSide[] {
  const sides: LabelSide[] = x < 0 ? ['left', 'right'] : ['right', 'left'];
  if (small && Math.abs(x) > 90) sides.pop();
  if (y > bottom - 45) sides.push('below');
  if (y < top + 45) sides.push('above');
  return sides;
}

/* Lays out everything written on the map for one position of the camera. The
   results are in the map layer's own pixels, so a drag moves them with their
   stars and nothing is worked out again until the camera rests or zooms. */
export function useMapLabels({ places, layout, records, view, width, height, blocked, centre, detail, near, cards, small, focusedId, focusedKey, cardHeights, fonts }: {
  places: readonly MapPlace[];
  layout: readonly ConstellationLayout[];
  records: ReadonlyMap<string, MapRecord>;
  view: MapView | undefined;
  width: number; height: number;
  blocked: readonly DOMRectReadOnly[];
  /** How far across the middle of the free map is. */
  centre: number;
  detail: number;
  near: boolean;
  /** Whether cards open beside the stars. On a phone the panel holds the one card. */
  cards: boolean;
  small: boolean;
  focusedId: string; focusedKey: string;
  cardHeights: ReadonlyMap<string, number>;
  /** The page's own font families, and a count that changes once they load. */
  fonts: { body: string; display: string; mono: string; loaded: number };
}): MapMarks {
  const x = view?.x ?? 0, y = view?.y ?? 0, zoom = view?.zoom ?? 1;
  return useMemo(() => {
    const marks: MapMarks = { icons: [], names: [], cards: [], unmeasured: [], titles: [], skies: [] };
    if (!width || !height) return marks;
    // From the map layer's pixels to the screen's.
    const dx = width / 2 - x * zoom, dy = height / 2 - y * zoom;
    const field = { width, height };
    const inside = (px: number, py: number, by: number) => px > -by && py > -by && px < width + by && py < height + by;
    const seen = places.filter((place) => {
      const reach = FIGURE_REACH * zoom;
      return inside(place.x * zoom + dx, place.y * zoom + dy, reach + width * 0.4);
    });
    const full = detail > 0;
    const obstacles: { x: number; y: number; size: number }[] = [];
    const most = small ? 22 : near ? 30 : 26;

    type Spot = { place: MapPlace; star: FigureStar; x: number; y: number; selected: boolean; quiet: boolean };
    const spots: Spot[] = [];
    for (const place of seen) {
      const quiet = Boolean(focusedId) && place.id !== focusedId;
      for (const star of place.shape.stars) {
        const px = (place.x + star.x) * zoom + dx, py = (place.y + star.y) * zoom + dy;
        if (!full) { obstacles.push({ x: px, y: py, size: 8 }); continue; }
        const size = Math.max(9, Math.min(most, (place.gaps.get(star.key) ?? 99) * zoom - 1));
        const selected = place.id === focusedId && star.key === focusedKey;
        marks.icons.push({
          id: place.id, star, left: px - dx, top: py - dy, size, selected, quiet,
          missing: !records.has(star.key), label: recordTitle(records, star.key, star.kind),
        });
        obstacles.push({ x: px, y: py, size: star.main ? size * 2.1 : selected ? size + 6 : size });
        if (inside(px, py, 0)) spots.push({ place, star, x: px, y: py, selected, quiet });
      }
    }

    /* Cards first, as they need the most room: the one picked, the records
       connected to it, then whatever is nearest the middle. */
    const covered: DOMRectReadOnly[] = [...blocked];
    const carded = new Set<string>();
    const middle = { x: centre, y: height / 2 };
    const pickedLinks = new Set(places.find(({ id }) => id === focusedId)?.links
      .flatMap(({ from, to }) => from === focusedKey ? [to] : to === focusedKey ? [from] : []));
    if (near && cards) {
      const boxes: (LabelBox & { spot: Spot })[] = [];
      for (const spot of spots) {
        if (spot.quiet) continue;
        const tall = cardHeights.get(cardKey(spot.place.id, spot.star.key, spot.selected));
        if (tall === undefined) { marks.unmeasured.push({ id: spot.place.id, star: spot.star, selected: spot.selected }); continue; }
        boxes.push({
          key: `${spot.place.id}|${spot.star.key}`, x: spot.x, y: spot.y, width: CARD_WIDTH + 8, height: tall + 8, spot,
          priority: spot.selected ? 1e6 : (pickedLinks.has(spot.star.key) ? 1e4 : spot.star.main ? 120 : 0) - Math.hypot(spot.x - middle.x, spot.y - middle.y),
        });
      }
      const at = placeLabels(boxes, obstacles, field, covered);
      for (const { key, spot, height: tall } of boxes) {
        const box = at.get(key);
        if (!box) continue;
        carded.add(key);
        covered.push(new DOMRect(box.left, box.top, CARD_WIDTH + 8, tall));
        marks.cards.push({ id: spot.place.id, star: spot.star, left: box.left + 4 - dx, top: box.top + 4 - dy, selected: spot.selected });
      }
    }

    /* Then every other name, all in one pass so none can cover another. */
    const labels: (LabelBox & { put: (at: Placed) => void })[] = [];
    if (detail > 0.55) {
      for (const { place, star, x: px, y: py, selected, quiet } of spots) {
        // On a phone the picked record is already named on the sheet below.
        if (quiet || carded.has(`${place.id}|${star.key}`) || (small && selected)) continue;
        const { lines, width: wide } = wrapText(recordTitle(records, star.key, star.kind), `${RECORD_FONT} ${fonts.body}`, small ? 96 : 138);
        labels.push({
          key: `record|${place.id}|${star.key}`, x: px, y: py, width: wide + 4, height: lines.length * LINE + 2, sides: outward(star, place.reach, small),
          priority: selected ? 1e6 : 1e3 - star.rank,
          put: (at) => marks.names.push({ ...at, left: at.left + 2, width: wide, id: place.id, star: star.key, lines, selected }),
        });
      }
    }
    for (const place of seen) {
      // An Artifact being looked at has its name in the panel; its neighbours keep theirs.
      if (detail > 0.55 && (!focusedId || place.id === focusedId)) continue;
      const room = small ? Math.min(150, Math.max(86, 430 * zoom)) : Math.min(230, 396 * zoom);
      if (room < 72 || zoom < 0.16) continue;
      const { lines, width: wide } = wrapText(artifactTitle(place), `italic 600 ${small ? 13 : 16}px ${fonts.display}`, room);
      // A phone has no line to spare for the count, which its panel gives.
      const count = small ? '' : countOf(place.shape.stars.length, 'record');
      labels.push({
        key: `title|${place.id}`, x: place.x * zoom + dx, y: (place.y + place.reach.bottom) * zoom + dy + 8, width: small ? wide + 4 : Math.max(wide, 76) + 8, height: small ? lines.length * 16 + 2 : lines.length * 20 + 18, sides: ['below'],
        priority: place.id === focusedId ? 1e5 : 1e4 - Math.abs(place.y),
        put: (at) => marks.titles.push({ ...at, id: place.id, lines, count }),
      });
    }
    if (detail < 1) {
      const skyTop = new Map<string, number>();
      for (const { constellation, y: middleY, reach } of places) skyTop.set(constellation, Math.min(skyTop.get(constellation) ?? Infinity, middleY + reach.top));
      for (const sky of layout) {
        const room = Math.max(small ? 108 : 150, Math.min(260, sky.width * zoom));
        const { text, width } = spacedCapitals(sky.name, `600 ${small ? 10 : 11}px ${fonts.mono}`, small ? 1.6 : 1.9, room);
        const wide = width + (small ? 6 : 34);
        const high = skyTop.get(sky.name) ?? 0;
        labels.push({
          key: `sky|${sky.name}`, x: sky.x * zoom + dx, y: high * zoom + dy - 5, width: wide, height: small ? 20 : 26, sides: ['above'], priority: 1e5,
          put: (at) => marks.skies.push({ ...at, name: sky.name, text, count: sky.members.length, short: small }),
        });
      }
    }
    const at = placeLabels(labels, obstacles, field, covered);
    for (const { key, width: wide, put } of labels) {
      const box = at.get(key);
      if (box) put({ left: box.left - dx, top: box.top - dy, width: wide });
    }
    return marks;
  }, [places, layout, records, x, y, zoom, width, height, blocked, centre, detail, near, cards, small, focusedId, focusedKey, cardHeights, fonts]);
}
