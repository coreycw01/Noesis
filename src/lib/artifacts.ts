import type { NoesisRouteTarget, NoesisRouteTargetType } from './noesis-routes';
import type { AtlasMapNodePosition } from './types';

export type ArtifactRecord = Omit<NoesisRouteTarget, 'view'>;

export interface ArtifactNode {
  record: ArtifactRecord;
  position: AtlasMapNodePosition;
}

export interface ArtifactLink {
  id: string;
  from: string;
  to: string;
  explanation: string;
}

export interface Artifact {
  id: string;
  title: string;
  nodes: ArtifactNode[];
  links: ArtifactLink[];
  dateCreated: string;
  dateUpdated: string;
}

export interface ArtifactSource extends NoesisRouteTarget {
  title: string;
}

export const ARTIFACT_NODE_LIMIT = 24;
export const ARTIFACT_LINK_LIMIT = 60;
export const ARTIFACT_TITLE_LIMIT = 120;
export const ARTIFACT_EXPLANATION_LIMIT = 2000;

export const artifactRecordKind: Record<NoesisRouteTargetType, string> = {
  concept: 'Concept', inquiry: 'Inquiry', position: 'Position', practice: 'Praxis',
  work: 'Work', source: 'Source', annotation: 'Annotation',
};

export function artifactRecordKey({ type, id, annotationSourceId }: ArtifactRecord) {
  return JSON.stringify([type, annotationSourceId ?? '', id]);
}

export function newArtifactNode({ type, id, annotationSourceId }: ArtifactRecord, nodes: ArtifactNode[]): ArtifactNode {
  const slots = Array.from({ length: ARTIFACT_NODE_LIMIT }, (_, index) => ({
    x: 10 + (index % 4) * (80 / 3), y: 10 + Math.floor(index / 4) * 16,
  }));
  const position = slots.find((slot) => !nodes.some((node) =>
    Math.abs(slot.x - node.position.x) < 10 && Math.abs(slot.y - node.position.y) < 8,
  )) ?? slots[nodes.length % slots.length];
  return { record: { type, id, ...(annotationSourceId ? { annotationSourceId } : {}) }, position };
}

export function moveArtifactNode(node: ArtifactNode, dx: number, dy: number): ArtifactNode {
  return {
    ...node,
    position: {
      x: Math.max(10, Math.min(90, node.position.x + dx)),
      y: Math.max(10, Math.min(90, node.position.y + dy)),
    },
  };
}

export function artifactLinkKey({ from, to }: Pick<ArtifactLink, 'from' | 'to'>) {
  return JSON.stringify([from, to].sort());
}

export function removeArtifactNode(artifact: Artifact, nodeKey: string): Artifact {
  return {
    ...artifact,
    nodes: artifact.nodes.filter(({ record }) => artifactRecordKey(record) !== nodeKey),
    links: artifact.links.filter(({ from, to }) => from !== nodeKey && to !== nodeKey),
  };
}

export function prepareArtifactSave(artifact: Artifact, now: string): Artifact {
  const title = artifact.title.trim();
  if (!title || title.length > ARTIFACT_TITLE_LIMIT) throw new Error('Enter an Artifact name.');
  if (artifact.nodes.length > ARTIFACT_NODE_LIMIT || artifact.links.length > ARTIFACT_LINK_LIMIT) {
    throw new Error('This Artifact has reached its record or connection limit.');
  }
  const nodeKeys = new Set(artifact.nodes.map(({ record }) => artifactRecordKey(record)));
  if (nodeKeys.size !== artifact.nodes.length || artifact.nodes.some(({ position }) =>
    [position.x, position.y].some((value) => !Number.isFinite(value) || value < 10 || value > 90),
  )) throw new Error('Check the selected records and their positions.');
  const links = artifact.links.map((link) => ({ ...link, explanation: link.explanation.trim() }));
  if (new Set(links.map(artifactLinkKey)).size !== links.length || links.some(({ from, to, explanation }) =>
    from === to || !nodeKeys.has(from) || !nodeKeys.has(to) || !explanation || explanation.length > ARTIFACT_EXPLANATION_LIMIT,
  )) throw new Error('Each connection needs two different records and an explanation.');
  return { ...artifact, title, links, dateCreated: artifact.dateCreated || now, dateUpdated: now };
}
