import { z } from 'zod';
import { figureRecipe, type ArtifactFigureId, type FigurePart } from './artifact-figure';
import { ARTIFACT_FRAMES, ARTIFACT_KIND_ORDER, artifactRecordKey, type Artifact } from './artifacts';
import { recordId } from './product-records';

const title = z.string().trim().min(1).max(120);
const selection = z.object({ type: z.enum(['concept', 'work']), id: recordId }).strict();
const selections = z.array(selection).max(100);
const points = z.array(selection.extend({
  x: z.number().min(0).max(100), y: z.number().min(0).max(100), regionId: recordId.nullable(),
}).strict()).max(100);
const profileSlug = z.string().regex(/^[a-z0-9-]{3,60}$/).nullable();

export const publication = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('atlas'), title, points, profileSlug, linkIds: z.array(recordId).max(200) }).strict(),
  z.object({ kind: z.literal('region'), title, atlasId: recordId, regionId: recordId, records: selections, linkIds: z.array(recordId).max(200) }).strict(),
  z.object({
    kind: z.literal('artifact'), artifactId: recordId, profileSlug, records: selections, linkIds: z.array(recordId).max(60),
    explanations: z.array(z.object({ id: recordId, text: z.string().trim().min(1).max(2000) }).strict()).max(60).optional(),
    /* How private records are treated. Absent on links published before figures
       were shared: those are 'public', and show nothing they did not show then. */
    figure: z.enum(['whole', 'public']).optional(),
  }).strict(),
]);

export const shareToken = z.string().regex(/^[a-f0-9]{48}$/);
export const shareCommand = z.discriminatedUnion('action', [
  z.object({ action: z.literal('preview'), publication }).strict(),
  z.object({ action: z.literal('publish'), id: recordId, publication, confirmation: z.string().regex(/^[a-f0-9]{64}$/), expectedRevision: z.number().int().positive().nullable() }).strict(),
  z.object({ action: z.literal('revoke'), id: recordId, expectedRevision: z.number().int().positive() }).strict(),
  z.object({ action: z.literal('hide'), record: selection, hidden: z.boolean() }).strict(),
]);

export type Publication = z.infer<typeof publication>;
export type PublicSelection = z.infer<typeof selection>;
export type PublicPoint = PublicSelection & { x: number; y: number; regionId: string | null };
export type VisiblePoint = PublicPoint & { key: string; title: string; summary: string };
export type VisibleConnection = { id: string; from: string; to: string; label: string };
/** What a visitor's browser grows a shared figure from. */
export interface PublicFigure {
  figure: ArtifactFigureId; ink: string; bold: boolean; frame: typeof ARTIFACT_FRAMES[number]; seed: string;
  mainKey?: string;
  /** Private parts have the key 'private-1', 'private-2' and so on. */
  parts: FigurePart[];
}
export type PublicProjection = {
  kind: Publication['kind'];
  title: string;
  records: VisiblePoint[];
  links: VisibleConnection[];
  viewport: ReturnType<typeof publicViewport>;
  figure?: PublicFigure;
};
export type PublicRecordDetail = VisiblePoint & { definition?: string; contentHtml?: string };

export function scopeRegion(atlas: PublicPoint[], regionId: string, records: PublicSelection[]) {
  const key = ({ type, id }: PublicSelection) => JSON.stringify([type, id]);
  const selected = new Set(records.map(key));
  return atlas.filter((point) => point.regionId === regionId && selected.has(key(point)));
}

export function publicViewport(points: PublicPoint[]) {
  if (!points.length) return null;
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

const inOrder = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

/**
 * The figure as a visitor may have it. `visibleKeys` are the records a visitor
 * can read at this moment; every other record is private, whatever the reason.
 * `artifact.links` are the connections the visitor may know of. One that touches
 * a private record is never counted, so a private part always has none.
 * Each field is written out by name, so nothing else can come along with it.
 */
export function publicFigure(artifact: Artifact, visibleKeys: ReadonlySet<string>, mode: 'whole' | 'public'): PublicFigure {
  const seen = (key: string) => visibleKeys.has(key);
  // In public mode private records are gone before anything is worked out from them, even the suggested figure and ink.
  const nodes = mode === 'whole' ? artifact.nodes : artifact.nodes.filter(({ record }) => seen(artifactRecordKey(record)));
  const links = artifact.links.filter(({ from, to }) => seen(from) && seen(to));
  const { figure, ink, bold, seed, parts, mainKey } = figureRecipe({ id: artifact.id, nodes, links, look: artifact.look });
  /* Sorted only by what is sent: kind, whether it can be read, whether it is the
     chosen main star, and its key. The order records were added in is not told.
     Private parts of a kind are alike, so which is which cannot be told either. */
  const ordered = ARTIFACT_KIND_ORDER.flatMap((kind) => {
    const all = parts.filter((part) => part.kind === kind);
    return [
      ...all.filter(({ key }) => seen(key)).sort((a, b) => inOrder(a.key, b.key)),
      ...all.filter(({ key }) => !seen(key)).sort((a, b) => Number(b.key === mainKey) - Number(a.key === mainKey)),
    ];
  });
  let hidden = 0;
  const sent = ordered.map((part) => ({ part, key: seen(part.key) ? part.key : `private-${hidden += 1}` }));
  /* Only a main star the owner chose is named. Without one, the figure takes the
     part with the most connections of those sent, so a private one cannot move it. */
  const main = sent.find(({ part }) => part.key === mainKey);
  return {
    figure, ink, bold, seed,
    frame: ARTIFACT_FRAMES.find((frame) => frame === artifact.look?.frame) ?? 'plain',
    ...(main ? { mainKey: main.key } : {}),
    parts: sent.map(({ part, key }) => ({ key, kind: part.kind, degree: part.degree })),
  };
}

/** Everything a visitor receives about a shared Artifact. `visible` are its shared records that can be read now. */
export function artifactProjection(
  { linkIds, explanations, figure: setting }: Extract<Publication, { kind: 'artifact' }>, artifact: Artifact, visible: VisiblePoint[],
): PublicProjection {
  const keys = new Set(visible.map(({ key }) => key));
  const approved = new Map(explanations?.map(({ id, text }) => [id, text]));
  const shared = artifact.links.filter(({ id, from, to }) => linkIds.includes(id) && keys.has(from) && keys.has(to));
  const label = ({ id, explanation }: Artifact['links'][number]) => approved.get(id) === explanation ? explanation : '';
  if (!setting) {
    return {
      kind: 'artifact', title: artifact.title, records: visible, viewport: publicViewport(visible),
      links: shared.map((link) => ({ id: link.id, from: link.from, to: link.to, label: label(link) })),
    };
  }
  const figure = publicFigure({ ...artifact, links: shared }, keys, setting);
  const place = new Map(figure.parts.map(({ key }, index) => [key, index]));
  return {
    kind: 'artifact', title: artifact.title, figure, viewport: null,
    // A record's saved place depends on how many others there are, so it is not sent.
    records: [...visible].sort((a, b) => (place.get(a.key) ?? 0) - (place.get(b.key) ?? 0))
      .map(({ type, id, key, title, summary }) => ({ type, id, key, title, summary, x: 0, y: 0, regionId: null })),
    // Sorted by what they say, for the same reason as the parts.
    links: shared.map((link) => ({ from: link.from, to: link.to, label: label(link) }))
      .sort((a, b) => inOrder(a.from, b.from) || inOrder(a.to, b.to) || inOrder(a.label, b.label))
      .map(({ from, to, label }, index) => ({ id: `connection-${index + 1}`, from, to, label })),
  };
}
