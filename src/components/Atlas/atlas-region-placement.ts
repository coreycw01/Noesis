/**
 * A small deterministic generator, seeded from a stable string.
 *
 * Seeded from the region's **id**, never its index, so adding or removing a
 * region leaves every other region's settlement exactly as it was.
 */
export function seeded(id: string) {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index += 1) { hash ^= id.charCodeAt(index); hash = Math.imul(hash, 16777619); }
  return () => {
    hash += 0x6d2b79f5;
    let t = hash;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
//
// Region footprints have the same aspect ratio. Pack them as circles here,
// then stretch the resulting coordinates into the map's coastline geometry.
interface RegionFootprint {
  id: string;
  reach: number;
  conceptIds: string[];
}
type Point = { x: number; y: number };
const TURN = Math.PI * 2;
const OPEN_WATER = 42;

export function placeAtlasRegions(regions: RegionFootprint[]) {
  const nodes = regions.filter(region => region.conceptIds.length)
    .map(region => ({ ...region, members: new Set(region.conceptIds) }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const affinity = (a: typeof nodes[number], b: typeof nodes[number]) => {
    let shared = 0;
    for (const id of a.members) if (b.members.has(id)) shared += 1;
    return shared / (a.members.size + b.members.size - shared);
  };
  const strength = new Map(nodes.map(node => [node.id, nodes.reduce((sum, other) =>
    sum + (other.id === node.id ? 0 : affinity(node, other)), 0)]));
  const placed: Array<{ node: typeof nodes[number]; point: Point }> = [];
  const points = new Map<string, Point>();
  const remaining = [...nodes];

  while (remaining.length) {
    const strongestNeighbour = (node: typeof nodes[number]) =>
      placed.reduce((max, item) => Math.max(max, affinity(node, item.node)), 0);
    remaining.sort((a, b) => strongestNeighbour(b) - strongestNeighbour(a)
      || strength.get(b.id)! - strength.get(a.id)! || b.reach - a.reach || a.id.localeCompare(b.id));
    const node = remaining.shift()!;
    if (!placed.length) {
      const point = { x: 0, y: 0 };
      points.set(node.id, point);
      placed.push({ node, point });
      continue;
    }

    const anchors = placed.map(item => {
      const closeness = affinity(item.node, node);
      const clearance = item.node.reach + node.reach + OPEN_WATER + (1 - closeness) * 125;
      return { ...item, closeness, clearance, preferred: clearance + 24 };
    });
    const evaluate = (point: Point) => {
      let score = Math.hypot(point.x, point.y) * 0.5;
      for (const anchor of anchors) {
        const distance = Math.hypot(point.x - anchor.point.x, point.y - anchor.point.y);
        if (distance + 0.001 < anchor.clearance) return Infinity;
        // The space across the water matters more for a familiar neighbour.
        score += Math.abs(distance - anchor.preferred) * anchor.closeness * 7;
      }
      return score;
    };

    const rim = Math.max(...placed.map(item => Math.hypot(item.point.x, item.point.y) + item.node.reach));
    const bearing = seeded(node.id)() * TURN;
    const outside = rim + node.reach + OPEN_WATER + 149;
    let best = { x: Math.cos(bearing) * outside, y: Math.sin(bearing) * outside };
    let bestScore = evaluate(best);
    for (const anchor of anchors) {
      const phase = seeded(node.id + '/' + anchor.node.id)() * TURN;
      for (const radius of [anchor.preferred, anchor.preferred + 150, anchor.preferred + 300]) {
        for (let step = 0; step < 24; step += 1) {
          const angle = phase + step * TURN / 24;
          const point = { x: anchor.point.x + Math.cos(angle) * radius, y: anchor.point.y + Math.sin(angle) * radius };
          const score = evaluate(point);
          if (score < bestScore) { best = point; bestScore = score; }
        }
      }
    }
    placed.push({ node, point: best });
    points.set(node.id, best);
  }
  return points;
}
