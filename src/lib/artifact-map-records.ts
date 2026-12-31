import { artifactFigure, type ArtifactFigureShape } from './artifact-figure';
import { EARNED_BY } from './artifact-earning';
import { artifactRecordKey, artifactRecordKind, type Artifact, type ArtifactLink, type ArtifactRecordType, type ArtifactSource } from './artifacts';

/** A record as the map shows it. `text` is its own writing, in full. `published` is set on Works. `earned` is false until it has been worked on. */
export type MapRecord = ArtifactSource & { text?: string; published?: boolean; earned?: boolean };

/** An Artifact as the map shows it. */
export interface MapArtifact {
  id: string;
  title: string;
  pinned: boolean;
  /** The sky it hangs in: the person's choice, or the suggested Atlas region. */
  constellation: string;
  created?: string;
  shape: ArtifactFigureShape;
  links: readonly ArtifactLink[];
}

export const artifactTitle = ({ title }: { title: string }) => title || 'Untitled Artifact';
export const countOf = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

export function recordTitle(records: ReadonlyMap<string, MapRecord>, key: string, kind?: ArtifactRecordType) {
  return records.get(key)?.title || `Unavailable ${kind ? artifactRecordKind[kind] : 'record'}`;
}

/** The connections written about one record, each seen from that record. */
export function linksFrom({ links, shape }: Pick<MapArtifact, 'links' | 'shape'>, key: string) {
  const kinds = new Map(shape.stars.map((star) => [star.key, star.kind]));
  return links.flatMap(({ id, from, to, explanation }) => {
    const other = from === key ? to : to === key ? from : undefined;
    return other ? [{ id, other, kind: kinds.get(other), explanation }] : [];
  });
}

/** What to do to light a record's part. Nothing once it is lit. */
export const toLight = (record?: Pick<MapRecord, 'type' | 'earned'>) => record?.earned === false ? EARNED_BY[record.type] : '';

/** "5 of 8 lit", or nothing when every part is. */
export const litCount = ({ stars, unlit }: Pick<ArtifactFigureShape, 'stars' | 'unlit'>) => unlit?.size ? `${stars.length - unlit.size} of ${stars.length} lit` : '';

/* A figure depends only on its Artifact, which is replaced and never changed
   in place, so each is grown once. */
const grown = new WeakMap<object, ArtifactFigureShape>();
export function figureOf(artifact: Pick<Artifact, 'id' | 'look'> & Partial<Pick<Artifact, 'nodes' | 'links'>>): ArtifactFigureShape {
  let shape = grown.get(artifact);
  if (!shape) {
    shape = artifactFigure({ id: artifact.id, look: artifact.look, nodes: artifact.nodes ?? [], links: artifact.links ?? [] });
    grown.set(artifact, shape);
  }
  return shape;
}

/** The figure as it has been earned so far. A record that is gone keeps the part it had. */
export function earnedFigure(artifact: Parameters<typeof figureOf>[0], records: ReadonlyMap<string, Pick<MapRecord, 'earned'>>): ArtifactFigureShape {
  const shape = figureOf(artifact);
  const unlit = new Set((artifact.nodes ?? []).map(({ record }) => artifactRecordKey(record)).filter((key) => records.get(key)?.earned === false));
  return unlit.size ? { ...shape, unlit } : shape;
}
