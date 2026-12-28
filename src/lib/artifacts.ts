import type { ArtifactFigureId } from './artifact-figure';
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

export const ARTIFACT_CRESCENT_MODES = ['balanced', 'freeform'] as const;
export type ArtifactCrescentMode = (typeof ARTIFACT_CRESCENT_MODES)[number];

export interface Artifact {
  id: string;
  title: string;
  crescentMode?: ArtifactCrescentMode;
  nodes: ArtifactNode[];
  links: ArtifactLink[];
  look?: ArtifactLook;
  dateCreated: string;
  dateUpdated: string;
}

/* The rules decide what an Artifact looks like from the records in it, which
   is what keeps two people's Artifacts apart. The look is where the person
   overrides the rules: nothing here is free-form, each setting is a choice
   from a fixed set, so an Artifact can be made theirs without being made
   illegible. Anything left out stays as the records had it. */
export interface ArtifactLook {
  /** The ink: a named tone, or the kind used most when it is left out. */
  ink?: ArtifactInk;
  /** The shape the stars are set on, instead of the one the name chose. */
  base?: ArtifactBaseShape;
  /** Rings beyond the one per kind of record: 0 to 6. */
  rings?: number;
  /** Whose mark sits at the centre, instead of the kind used most. */
  core?: ArtifactRecordType;
  /** The line through the stars, instead of what the records suggest. */
  line?: 'geometric' | 'organic';
  /** The figure it is drawn as, instead of the one its records suggest. */
  figure?: ArtifactFigureId;
  /** The record whose star is the main one, instead of the most connected. */
  mainStar?: string;
  /** The poster's frame. */
  frame?: typeof ARTIFACT_FRAMES[number];
}

export const ARTIFACT_FRAMES = ['plain', 'double', 'ring'] as const;

export type ArtifactRecordType = ArtifactRecord['type'];
export const ARTIFACT_BASE_SHAPES = ['circle', 'shield', 'tablet', 'diamond', 'spiral'] as const;
export type ArtifactBaseShape = typeof ARTIFACT_BASE_SHAPES[number];

/* Six inks. They are named rather than typed in as colours, so an Artifact
   cannot be made unreadable against its own plate, and so the same name means
   the same ink everywhere it is drawn. */
export const ARTIFACT_INKS = [
  { id: 'gold', label: 'Gold', hex: '#c4a66e' },
  { id: 'ember', label: 'Ember', hex: '#d2a24c' },
  { id: 'ice', label: 'Ice', hex: '#9fc3d6' },
  { id: 'moss', label: 'Moss', hex: '#9ab98a' },
  { id: 'wine', label: 'Wine', hex: '#c58a98' },
  { id: 'iron', label: 'Iron', hex: '#aab0bd' },
] as const;
export type ArtifactInk = typeof ARTIFACT_INKS[number]['id'];
export const ARTIFACT_RING_LIMIT = 6;

export function artifactInkHex(ink?: string) {
  return ARTIFACT_INKS.find(({ id }) => id === ink)?.hex;
}

export interface ArtifactSource extends NoesisRouteTarget {
  title: string;
}

export const ARTIFACT_NODE_LIMIT = 24;
export const ARTIFACT_LINK_LIMIT = 60;
export const ARTIFACT_TITLE_LIMIT = 120;
export const ARTIFACT_EXPLANATION_LIMIT = 2000;

/* The constellation field is a fixed square in its own coordinates; a node's
   position is a percentage of it. The view scales the whole field rather than
   resizing it, so zooming cannot move a record relative to its neighbours. */
export const ARTIFACT_FIELD = 760;
export const ARTIFACT_ZOOM_MIN = 0.6;
export const ARTIFACT_ZOOM_MAX = 4;
export function clampArtifactZoom(value: number) {
  if (!Number.isFinite(value)) return 1;
  return Math.min(ARTIFACT_ZOOM_MAX, Math.max(ARTIFACT_ZOOM_MIN, value));
}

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

function withoutMainStar({ mainStar: _dropped, ...look }: ArtifactLook): ArtifactLook {
  return look;
}

export function removeArtifactNode(artifact: Artifact, nodeKey: string): Artifact {
  return {
    ...artifact,
    nodes: artifact.nodes.filter(({ record }) => artifactRecordKey(record) !== nodeKey),
    links: artifact.links.filter(({ from, to }) => from !== nodeKey && to !== nodeKey),
    ...(artifact.look?.mainStar === nodeKey ? { look: withoutMainStar(artifact.look) } : {}),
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
  const nodes = artifact.crescentMode === 'balanced' ? balanceCrescentNodes(artifact.id, artifact.nodes) : artifact.nodes;
  const chosen = artifact.look?.mainStar && !nodeKeys.has(artifact.look.mainStar)
    ? withoutMainStar(artifact.look)
    : artifact.look;
  const look = chosen && Object.values(chosen).some((value) => value !== undefined) ? chosen : undefined;
  const { look: _dropped, ...rest } = artifact;
  return {
    ...rest, title, nodes, links,
    ...(look ? { look } : {}),
    dateCreated: artifact.dateCreated || now, dateUpdated: now,
  };
}

/* The demo stores a save by merging it over the old record. A look that was
   sent but came to nothing is named, so the merge removes the old one; a save
   with no look at all keeps it, as the server does. */
export function demoArtifactData(draft: Artifact, saved: Artifact): Artifact {
  return draft.look && !saved.look ? { ...saved, look: undefined } : saved;
}

/** Stable variations in the crescent's opening, tilt and curvature. */
export function artifactCrescent(id: string) {
  let seed = 2166136261;
  for (const character of id) seed = Math.imul(seed ^ character.codePointAt(0)!, 16777619);
  seed >>>= 0;
  const radius = 33 + (seed & 255) / 64;
  const trim = 0.21 + ((seed >>> 8) & 255) / 1600;
  const tilt = (((seed >>> 16) & 255) / 255 - 0.5) * 0.58;
  const direction = seed & 0x1000000 ? -1 : 1;
  const rotate = (x: number, y: number) => ({
    x: 50 + x * direction * Math.cos(tilt) - y * Math.sin(tilt),
    y: 50 + x * direction * Math.sin(tilt) + y * Math.cos(tilt),
  });
  const point = (progress: number) => {
    const angle = -Math.PI / 2 - trim - progress * (Math.PI - 2 * trim);
    return rotate(radius * Math.cos(angle), radius * Math.sin(angle));
  };
  return { point, radius, sweep: direction === 1 ? 0 : 1, inner: rotate(-radius * (0.53 + (seed >>> 27) / 160), 0) };
}

export function balanceCrescentNodes(id: string, nodes: readonly ArtifactNode[]): ArtifactNode[] {
  const { point } = artifactCrescent(id);
  return nodes.map((node, index) => {
    const progress = nodes.length === 1 ? 0.5 : 0.04 + index * 0.92 / (nodes.length - 1);
    const { x, y } = point(progress);
    return { ...node, position: clampArtifactPosition(x, y) };
  });
}

/* Three arrangements, after the format chips in the design conversation.
   A layout only moves the records: an Artifact keeps the same records and the
   same connections whichever arrangement it is wearing. */
export const ARTIFACT_LAYOUTS = [
  { id: 'constellation', label: 'Constellation', hint: 'A spiral that opens outward from the centre.' },
  { id: 'geometric', label: 'Geometric', hint: 'One ring, every record the same distance from the centre.' },
  { id: 'organic', label: 'Organic', hint: 'A small core with the rest gathered around it.' },
] as const;

export type ArtifactLayout = (typeof ARTIFACT_LAYOUTS)[number]['id'];

/* Positions are percentages of the canvas, and the record shape allows 10 to
   90, so every arrangement is pulled back inside that range. */
export function clampArtifactPosition(x: number, y: number): AtlasMapNodePosition {
  const inside = (value: number) => Math.round(Math.max(10, Math.min(90, value)) * 10) / 10;
  return { x: inside(x), y: inside(y) };
}

export function layoutArtifactNodes(nodes: ArtifactNode[], layout: ArtifactLayout): ArtifactNode[] {
  if (nodes.length === 0) return nodes;
  if (nodes.length === 1) return [{ ...nodes[0], position: { x: 50, y: 50 } }];
  const count = nodes.length;
  return nodes.map((node, index) => {
    if (layout === 'geometric') {
      const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
      return { ...node, position: clampArtifactPosition(50 + Math.cos(angle) * 38, 50 + Math.sin(angle) * 32) };
    }
    if (layout === 'organic') {
      const core = Math.min(3, Math.ceil(count / 4));
      const inner = index < core;
      const place = inner ? index : index - core;
      const ring = inner ? core : count - core;
      const angle = (place / ring) * Math.PI * 2 - Math.PI / 2 + (inner ? 0 : 0.45);
      const radius = inner ? 13 : 30 + (index % 2) * 5;
      return { ...node, position: clampArtifactPosition(50 + Math.cos(angle) * radius * 1.2, 50 + Math.sin(angle) * radius) };
    }
    const angle = index * 2.399963229728653;
    const radius = 32 * Math.sqrt((index + 0.5) / count);
    return { ...node, position: clampArtifactPosition(50 + Math.cos(angle) * radius * 1.2, 50 + Math.sin(angle) * radius) };
  });
}
