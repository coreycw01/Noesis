import { artifactKindPlural } from './artifact-editing';
import type { FigurePart } from './artifact-figure';
import { countOf, type MapRecord } from './artifact-map-records';
import { ARTIFACT_EXPLANATION_LIMIT, artifactRecordKey, artifactRecordKind, type Artifact, type ArtifactLink, type ArtifactRecordType } from './artifacts';
import { artifactProjection, isPrivatePart, type Publication, type PublicProjection, type PublicSelection, type VisiblePoint } from './product-sharing';
import { sha256Hex } from './sha256';

/* What the Link tab offers, sends and says. The server decides what a visitor
   receives; nothing here is relied on to keep anything private. */

export type ArtifactPublication = Extract<Publication, { kind: 'artifact' }>;
export type FigureSetting = NonNullable<ArtifactPublication['figure']>;
type Shared = Pick<Artifact, 'nodes' | 'links'>;

const ID_LIMIT = 200;
/** An Artifact has one link, so its share is found by the Artifact's own ID. */
export function artifactShareId(artifactId: string) {
  const id = `artifact-${artifactId}`;
  return id.length > ID_LIMIT ? `artifact-${sha256Hex(artifactId)}` : id;
}

/** The records that may be shared: Concepts and published Works that still exist. */
export function shareableRecords({ nodes }: Pick<Shared, 'nodes'>, records: ReadonlyMap<string, MapRecord>) {
  return nodes.flatMap(({ record: { type, id }, record }): (PublicSelection & { key: string; title: string })[] => {
    const key = artifactRecordKey(record);
    const saved = records.get(key);
    if (!saved?.title.trim() || (type !== 'concept' && !(type === 'work' && saved.published))) return [];
    return [{ key, type, id, title: saved.title }];
  });
}

/** The connections between two readable records. */
export const sharedConnections = ({ links }: Pick<Shared, 'links'>, readable: ReadonlySet<string>) =>
  links.filter(({ from, to }) => from !== to && readable.has(from) && readable.has(to));

const wordsOf = ({ explanation }: ArtifactLink) => explanation.trim().slice(0, ARTIFACT_EXPLANATION_LIMIT);

export function artifactPublication({ artifact, records, ticked, explained, figure, profileSlug }: {
  artifact: Shared & Pick<Artifact, 'id'>; records: ReadonlyMap<string, MapRecord>;
  /** Record keys, and connection IDs, the person ticked. */
  ticked: ReadonlySet<string>; explained: ReadonlySet<string>;
  figure: FigureSetting; profileSlug: string | null;
}): ArtifactPublication {
  const readable = shareableRecords(artifact, records).filter(({ key }) => ticked.has(key));
  const links = sharedConnections(artifact, new Set(readable.map(({ key }) => key)));
  return {
    kind: 'artifact', artifactId: artifact.id, profileSlug, figure,
    records: readable.map(({ type, id }) => ({ type, id })),
    linkIds: links.map(({ id }) => id),
    explanations: links.filter((link) => explained.has(link.id) && wordsOf(link)).map((link) => ({ id: link.id, text: wordsOf(link) })),
  };
}

/** What is ticked when the tab opens: the choices of an existing link, or nothing yet. */
export function sharingChoices(saved: ArtifactPublication | undefined, { links }: Pick<Shared, 'links'>) {
  const wording = new Map(links.map((link) => [link.id, wordsOf(link)]));
  return {
    // A link from before this setting shows public records only, and stays so until the person chooses otherwise.
    figure: saved ? saved.figure ?? 'public' as const : 'whole' as const,
    ticked: new Set(saved?.records.map(artifactRecordKey)),
    // An explanation edited since it was approved is no longer shown, so it is no longer ticked.
    explained: new Set(saved?.explanations?.filter(({ id, text }) => wording.get(id) === text).map(({ id }) => id)),
  };
}

const KINDS: readonly ArtifactRecordType[] = ['concept', 'position', 'inquiry', 'practice', 'source', 'work', 'annotation'];
const listed = (parts: readonly string[]) => parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
/** "3 Positions and 1 Inquiry", with a word before each kind if one is given. */
export function kindCounts(parts: readonly Pick<FigurePart, 'kind'>[], word = '') {
  return listed(KINDS.flatMap((kind) => {
    const count = parts.filter((part) => part.kind === kind).length;
    return count ? [countOf(count, word + artifactRecordKind[kind], word + artifactKindPlural[kind])] : [];
  }));
}

/** What a visitor can tell about the private records in a figure. Nothing when there are none. */
export function privateNote(parts: readonly FigurePart[]) {
  const hidden = parts.filter(isPrivatePart);
  if (!hidden.length) return '';
  const one = hidden.length === 1;
  return `Visitors can tell there ${one ? 'is' : 'are'} ${kindCounts(hidden, 'private ')}, but not what ${one ? 'it says' : 'they say'}.`;
}

/** A part grows with its connections, so a private one gives away how many it has. */
export const connectionsNote = (parts: readonly FigurePart[]) => parts.some((part) => isPrivatePart(part) && part.degree > 0)
  ? 'The figure also shows how many connections each private record has, but those connections are not drawn or described.' : '';

/** The demo has no server, so its preview is worked out here by the server's own rules, from the demo's records. */
export function previewWithoutServer(publication: ArtifactPublication, artifact: Artifact, records: ReadonlyMap<string, MapRecord>): PublicProjection {
  const wanted = new Set(publication.records.map(artifactRecordKey));
  const visible = shareableRecords(artifact, records).filter(({ key }) => wanted.has(key)).map(({ type, id, key, title }): VisiblePoint => ({
    type, id, key, title: title.trim().slice(0, 200), summary: type === 'concept' ? (records.get(key)?.text ?? '').trim().slice(0, 500) : '', x: 0, y: 0, regionId: null,
  }));
  return artifactProjection(publication, artifact, visible);
}
