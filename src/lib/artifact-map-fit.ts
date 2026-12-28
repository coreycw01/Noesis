/* How the Artifact map frames things: the closest view that shows a set of
   points without putting any of them under the map's controls. */

export interface MapView { x: number; y: number; zoom: number }
export interface MapArea { left: number; top: number; right: number; bottom: number }
/** A point on the map, with the pixels around it that must stay in sight too. */
export interface FitPoint { x: number; y: number; side?: number; above?: number; below?: number }
type Size = { width: number; height: number };

/** A figure is drawn from -190 to 190, a few lines reaching 192. */
export const FIGURE_REACH = 194;

/** The zooms each level is shown at, for a map of this size. A phone's sheet covers part of the map, so its figures may be smaller. */
export function mapLevels({ width, height }: Size, phone = false) {
  const artifact = Math.max(0.5, Math.min(width / 400, (height - 90) / 390));
  const records = Math.max(artifact * 2.8, 4.2);
  const least = artifact * (phone ? 0.43 : 0.8);
  return {
    /** The whole figure fills the map. */
    artifact,
    /** The smallest a figure is shown at the Artifact level. */
    least,
    /** The overview stays this far out, so that coming closer always shows more. */
    overview: least / 1.5,
    /** Cards have room beside their stars. */
    records,
    /** As close as it goes: a star and its card still share the map. */
    closest: records * 1.5,
  };
}

/** Where the engraving starts to show and where it is whole, coming in from this overview. */
export function detailRange(overview: number, { least }: Pick<ReturnType<typeof mapLevels>, 'least'>) {
  const from = Math.max(overview * 1.12, least * 0.62);
  return { from, to: Math.max(from * 1.2, least * 0.9) };
}

/** The view that puts one point of the map at one point of the screen. */
export const viewAt = (point: { x: number; y: number }, screen: { x: number; y: number }, zoom: number, { width, height }: Size): MapView =>
  ({ x: point.x - (screen.x - width / 2) / zoom, y: point.y - (screen.y - height / 2) / zoom, zoom });

const STEPS = 12;
const TRIES = Array.from({ length: (STEPS + 1) ** 2 }, (_, i) => ({ u: (i % (STEPS + 1)) / STEPS, v: Math.floor(i / (STEPS + 1)) / STEPS }));

/** The largest view that clears the controls, giving up a little size to stand nearer `centre`. */
export function fitView(points: readonly FitPoint[], field: Size, blocked: readonly MapArea[], { pad, min, max, centre }: {
  pad: number; min: number; max: number; centre?: { x: number; y: number };
}): MapView {
  const boxes = points.map(({ x, y, side = pad, above = pad, below = pad }) => ({ x, y, side, above, below }));
  const extent = (zoom: number) => boxes.reduce((all, { x, y, side, above, below }) => ({
    left: Math.min(all.left, x * zoom - side), right: Math.max(all.right, x * zoom + side),
    top: Math.min(all.top, y * zoom - above), bottom: Math.max(all.bottom, y * zoom + below),
  }), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
  const { x: cx, y: cy } = centre ?? { x: field.width / 2, y: field.height / 2 };
  let best: { view: MapView; score: number } | undefined;
  for (let zoom = max; zoom >= min && !(best && zoom < best.score); zoom *= 0.97) {
    const { left, right, top, bottom } = extent(zoom);
    const spareX = field.width - (right - left), spareY = field.height - (bottom - top);
    if (spareX < 0 || spareY < 0) continue;
    const midX = (left + right) / 2, midY = (top + bottom) / 2;
    // Dead centre first, then a grid over whatever room is left.
    const spots = [{ dx: cx - midX, dy: cy - midY }, ...TRIES.map(({ u, v }) => ({ dx: spareX * u - left, dy: spareY * v - top }))];
    for (const { dx, dy } of spots) {
      const score = zoom * (1 - 0.7 * Math.hypot((midX + dx - cx) / field.width, (midY + dy - cy) / field.height));
      if (best && score <= best.score) continue;
      const clear = boxes.every(({ x, y, side, above, below }) => {
        const px = x * zoom + dx, py = y * zoom + dy;
        return px >= side && py >= above && px + side <= field.width && py + below <= field.height
          && blocked.every((area) => px + side <= area.left || px - side >= area.right || py + below <= area.top || py - above >= area.bottom);
      });
      if (clear) best = { view: { x: (field.width / 2 - dx) / zoom, y: (field.height / 2 - dy) / zoom, zoom }, score };
    }
  }
  if (best) return best.view;
  const { left, right, top, bottom } = extent(min);
  return viewAt({ x: (left + right) / 2 / min || 0, y: (top + bottom) / 2 / min || 0 }, { x: cx, y: cy }, min, field);
}
