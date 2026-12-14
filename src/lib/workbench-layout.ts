/* How a workbench is arranged, and who decides.

   Every collection's workbench is the same board: a row of panels, each one a
   stop. The order and the width of those panels used to be fixed in the page.
   They are the person's now — they can move a panel up or down, give one the
   whole width, fold another sideways into a rail so its neighbour gets the
   room, or ask for a rearrangement and keep going until they like it.

   The structure stays: panels keep their own order on one board, a panel is
   one of three widths and nothing else, and a rearrangement never produces a
   board of all-wide or all-narrow panels. Free movement inside a shape. */

export type WorkbenchWidth = 'narrow' | 'normal' | 'wide';

export interface WorkbenchLayout {
  order: string[];
  width: Record<string, WorkbenchWidth>;
}

export const WORKBENCH_LAYOUT_KEY = 'noesis:workbench-layout';

/* The arrangement a page ships with: the primary panels in their own order,
   then the secondary ones. The two used to be interleaved, which read as two
   columns while the board was a grid; on a board that wraps it only pushed a
   primary panel below a tall secondary one — on the Inquiry it put the
   evidence scale under the whole of Conclude. */
export function defaultWorkbenchLayout(primary: readonly string[], secondary: readonly string[]): WorkbenchLayout {
  const seen = new Set<string>();
  const order = [...primary, ...secondary].filter((id) => id && !seen.has(id) && seen.add(id));
  return { order, width: {} };
}

export function workbenchWidth(layout: WorkbenchLayout, id: string): WorkbenchWidth {
  return layout.width[id] ?? 'normal';
}

/* A saved arrangement is only as good as the panels it names: a stop that has
   gone is dropped, and one that has arrived is appended, so an old saved
   layout never hides a new part of the workbench. */
export function reconcileWorkbenchLayout(layout: WorkbenchLayout, ids: readonly string[]): WorkbenchLayout {
  const known = new Set(ids);
  const seen = new Set<string>();
  const order = layout.order.filter((id) => known.has(id) && !seen.has(id) && seen.add(id));
  for (const id of ids) if (!seen.has(id)) order.push(id);
  const width: Record<string, WorkbenchWidth> = {};
  for (const id of order) {
    const held = layout.width[id];
    if (held && held !== 'normal') width[id] = held;
  }
  return { order, width };
}

export function moveWorkbenchPanel(layout: WorkbenchLayout, id: string, by: number): WorkbenchLayout {
  const from = layout.order.indexOf(id);
  if (from < 0) return layout;
  const to = Math.max(0, Math.min(layout.order.length - 1, from + by));
  if (to === from) return layout;
  const order = [...layout.order];
  order.splice(to, 0, ...order.splice(from, 1));
  return { ...layout, order };
}

export function setWorkbenchWidth(layout: WorkbenchLayout, id: string, width: WorkbenchWidth): WorkbenchLayout {
  const next = { ...layout.width };
  if (width === 'normal') delete next[id]; else next[id] = width;
  return { ...layout, width: next };
}

export function resetWorkbenchLayout(primary: readonly string[], secondary: readonly string[]): WorkbenchLayout {
  return defaultWorkbenchLayout(primary, secondary);
}

export function isDefaultWorkbenchLayout(layout: WorkbenchLayout, primary: readonly string[], secondary: readonly string[]) {
  const base = defaultWorkbenchLayout(primary, secondary);
  return Object.keys(layout.width).length === 0
    && layout.order.length === base.order.length
    && layout.order.every((id, index) => id === base.order[index]);
}

/* Rearrange: a new arrangement to react to, not a random one to decipher.
   The order is shuffled, the panel that lands first may take the whole width,
   and at most one other panel folds into a rail. Everything else stays
   normal, so the board is always a board. */
export function shuffleWorkbenchLayout(
  layout: WorkbenchLayout,
  random: () => number = Math.random,
  options: { fixed?: readonly string[] } = {},
): WorkbenchLayout {
  const fixed = new Set(options.fixed ?? []);
  const order = [...layout.order];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [order[index], order[swap]] = [order[swap], order[index]];
  }
  const width: Record<string, WorkbenchWidth> = {};
  if (order.length > 1 && random() < 0.5 && !fixed.has(order[0])) width[order[0]] = 'wide';
  const foldable = order.slice(1).filter((id) => !fixed.has(id));
  if (foldable.length > 1 && random() < 0.5) {
    width[foldable[Math.floor(random() * foldable.length)]] = 'narrow';
  }
  return { order, width };
}

type StoredLayouts = Record<string, WorkbenchLayout>;

export function readWorkbenchLayouts(raw: string | null): StoredLayouts {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: StoredLayouts = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const { order, width } = value as { order?: unknown; width?: unknown };
      if (!Array.isArray(order) || !order.every((item) => typeof item === 'string')) continue;
      const kept: Record<string, WorkbenchWidth> = {};
      if (width && typeof width === 'object' && !Array.isArray(width)) {
        for (const [panel, held] of Object.entries(width as Record<string, unknown>)) {
          if (held === 'narrow' || held === 'wide') kept[panel] = held;
        }
      }
      out[id] = { order: order as string[], width: kept };
    }
    return out;
  } catch {
    return {};
  }
}
