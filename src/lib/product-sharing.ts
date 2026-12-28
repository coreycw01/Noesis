import { z } from 'zod';
import { figureRecipe, type ArtifactFigureId, type FigurePart } from './artifact-figure';
import { ARTIFACT_FRAMES, artifactRecordKey, type Artifact, type ArtifactRecordType } from './artifacts';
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

export const isPrivatePart = ({ key }: Pick<FigurePart, 'key'>) => key.startsWith('private-');

/* One kind after another, always in this order. Within a kind the order they
   were added in decides which feather or sail is whose, so the drawing shows it
   already; how the kinds were mixed as they were added is not in the drawing. */
const PART_ORDER: readonly ArtifactRecordType[] = ['concept', 'position', 'inquiry', 'practice', 'source', 'work', 'annotation'];

/**
 * The figure as a visitor may have it. `visibleKeys` are the records a visitor
 * can read at this moment; every other record is private, whatever the reason.
 * Each field is written out by name, so nothing else can come along with it.
 */
export function publicFigure(artifact: Artifact, visibleKeys: ReadonlySet<string>, mode: 'whole' | 'public'): PublicFigure {
  // In public mode private records are gone before anything is worked out from them, even the suggested figure and ink.
  const nodes = mode === 'whole' ? artifact.nodes : artifact.nodes.filter(({ record }) => visibleKeys.has(artifactRecordKey(record)));
  const { figure, ink, bold, seed, parts, mainKey } = figureRecipe({ id: artifact.id, nodes, links: artifact.links, look: artifact.look });
  /* A tie for the main star goes to the record added first. The parts lose that
     order, so a whole figure names its main star. */
  const main = parts.find(({ key }) => key === mainKey)
    ?? (mode === 'whole' ? parts.reduce<FigurePart | undefined>((most, part) => most && most.degree >= part.degree ? most : part, undefined) : undefined);
  const ordered = PART_ORDER.flatMap((kind) => parts.filter((part) => part.kind === kind));
  const hidden = ordered.filter(({ key }) => !visibleKeys.has(key));
  const sent = new Map(ordered.map((part) => [part, visibleKeys.has(part.key) ? part.key : `private-${hidden.indexOf(part) + 1}`]));
  return {
    figure, ink, bold, seed,
    frame: ARTIFACT_FRAMES.find((frame) => frame === artifact.look?.frame) ?? 'plain',
    ...(main ? { mainKey: sent.get(main)! } : {}),
    parts: ordered.map((part) => ({ key: sent.get(part)!, kind: part.kind, degree: part.degree })),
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
  const figure = setting === 'whole' ? publicFigure(artifact, keys, 'whole') : publicFigure({ ...artifact, links: shared }, keys, 'public');
  const place = new Map(figure.parts.map(({ key }, index) => [key, index]));
  return {
    kind: 'artifact', title: artifact.title, figure, viewport: null,
    // A record's saved place depends on how many others there are, so it is not sent.
    records: [...visible].sort((a, b) => (place.get(a.key) ?? 0) - (place.get(b.key) ?? 0))
      .map(({ type, id, key, title, summary }) => ({ type, id, key, title, summary, x: 0, y: 0, regionId: null })),
    links: shared.map((link, index) => ({ id: `connection-${index + 1}`, from: link.from, to: link.to, label: label(link) })),
  };
}
