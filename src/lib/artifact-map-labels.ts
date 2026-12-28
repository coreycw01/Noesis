/* Where the names and cards of the Artifact map go. A label stands beside the
   star it belongs to; one that cannot stand clear of every icon, every other
   label and the map's controls is left out until the person zooms or selects. */

export type LabelSide = 'right' | 'left' | 'below' | 'above';
/** Measured in pixels on the map. x and y are the middle of the star it names. */
export interface LabelBox {
  key: string; x: number; y: number; width: number; height: number; priority: number;
  /** The sides to try, in order. Right, left, below, above when left out. */
  sides?: readonly LabelSide[];
}

const SIDES: readonly LabelSide[] = ['right', 'left', 'below', 'above'];
const GAP = 4;
const EDGE = 6;

type Box = { left: number; top: number; right: number; bottom: number };
const meets = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** A line of writing cut to the room it has, by whatever measures it. */
export function cutText(text: string, room: number, measure: (text: string) => number) {
  if (measure(text) <= room) return text;
  let end = text.length;
  while (end > 1 && measure(`${text.slice(0, end).trimEnd()}…`) > room) end -= 1;
  return `${text.slice(0, end).trimEnd()}…`;
}

export function placeLabels(labels: readonly LabelBox[], icons: readonly { x: number; y: number; size: number }[],
  field: { width: number; height: number }, blocked: readonly DOMRectReadOnly[]): Map<string, { left: number; top: number }> {
  const taken: Box[] = [
    ...blocked,
    ...icons.map(({ x, y, size }) => ({ left: x - size / 2, top: y - size / 2, right: x + size / 2, bottom: y + size / 2 })),
  ];
  const sizeAt = new Map(icons.map(({ x, y, size }) => [`${x} ${y}`, size]));
  const placed = new Map<string, { left: number; top: number }>();
  /* A label near an edge slides along its star instead of leaving the field. */
  const slide = (start: number, length: number, limit: number) => Math.max(EDGE, Math.min(limit - EDGE - length, start));

  for (const { key, x, y, width, height, sides = SIDES } of [...labels].sort((a, b) => b.priority - a.priority)) {
    const reach = (sizeAt.get(`${x} ${y}`) ?? 0) / 2 + GAP;
    const at = sides.flatMap((side) => {
      const beside = side === 'right' || side === 'left';
      const start = beside ? y - height / 2 : x - width / 2;
      const length = beside ? height : width;
      // A long side may also stand off centre, still touching its star.
      const shifts = length > 80 ? [0, length * 0.36, -length * 0.36] : [0];
      return shifts.map((shift) => ({
        left: side === 'right' ? x + reach : side === 'left' ? x - reach - width : slide(start + shift, width, field.width),
        top: side === 'below' ? y + reach : side === 'above' ? y - reach - height : slide(start + shift, height, field.height),
        beside,
      }));
    }).find(({ left, top, beside }) => {
      const box = { left, top, right: left + width, bottom: top + height };
      const inside = left >= 0 && top >= 0 && box.right <= field.width && box.bottom <= field.height;
      const touches = beside ? top <= y && box.bottom >= y : left <= x && box.right >= x;
      return inside && touches && !taken.some((other) => meets(box, other));
    });
    if (!at) continue;
    taken.push({ left: at.left, top: at.top, right: at.left + width, bottom: at.top + height });
    placed.set(key, { left: at.left, top: at.top });
  }
  return placed;
}
