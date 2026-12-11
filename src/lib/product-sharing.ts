import { z } from 'zod';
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
export type PublicProjection = {
  kind: Publication['kind'];
  title: string;
  records: VisiblePoint[];
  links: VisibleConnection[];
  viewport: ReturnType<typeof publicViewport>;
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
