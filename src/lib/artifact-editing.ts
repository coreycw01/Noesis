import { ARTIFACT_FIGURES, commonKind, FIGURE_NAMES, FIGURE_PART_NAMES, suggestedFigure, type ArtifactFigureId, type FigurePart } from './artifact-figure';
import { countOf } from './artifact-map-records';
import {
  ARTIFACT_FRAMES, ARTIFACT_KIND_ORDER, ARTIFACT_LINK_LIMIT, artifactLinkKey, artifactLookChange, artifactRecordKind,
  type Artifact, type ArtifactLink, type ArtifactLook, type ArtifactRecordType,
} from './artifacts';

/* What the editor needs to say and do that does not depend on the screen. */

/** Every choice the editor offers, put back to its default. Older stored settings are not among them. */
export const CLEARED_LOOK: Partial<ArtifactLook> = { figure: undefined, ink: undefined, mainStar: undefined, line: undefined, frame: undefined };

/* A save that leaves the look out keeps the stored one. So a look with nothing
   left in it stays as an empty one until it is saved, and that clears it. */
export function changeArtifactLook<T extends Artifact>(artifact: T, change: Partial<ArtifactLook>): T {
  return { ...artifact, look: artifactLookChange(artifact.look, change) ?? {} };
}

/** The Artifact as the editor holds it. A later version may have stored a figure or frame that would be refused on save here. */
export function openArtifactDraft<T extends Artifact>(artifact: T): T {
  const { figure, frame } = artifact.look ?? {};
  const change: Partial<ArtifactLook> = {
    ...(figure && !ARTIFACT_FIGURES.includes(figure) ? { figure: undefined } : {}),
    ...(frame && !ARTIFACT_FRAMES.includes(frame) ? { frame: undefined } : {}),
  };
  return Object.keys(change).length ? changeArtifactLook(artifact, change) : artifact;
}

export const artifactKindPlural: Record<ArtifactRecordType, string> = {
  concept: 'Concepts', inquiry: 'Inquiries', position: 'Positions', practice: 'Praxis',
  work: 'Works', source: 'Sources', annotation: 'Annotations',
};

const listed = (parts: readonly string[]) => parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
/** "3 Positions and 1 Inquiry", with a word before each kind if one is given. */
export function kindCounts(parts: readonly Pick<FigurePart, 'kind'>[], word = '') {
  return listed(ARTIFACT_KIND_ORDER.flatMap((kind) => {
    const count = parts.filter((part) => part.kind === kind).length;
    return count ? [countOf(count, word + artifactRecordKind[kind], word + artifactKindPlural[kind])] : [];
  }));
}

const withArticle = (word: string) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

/** "a wing feather": what one more record of this kind becomes. */
export const oneFigurePart = (figure: ArtifactFigureId, kind: ArtifactRecordType) => withArticle(FIGURE_PART_NAMES[figure][kind]);

/** "an owl". */
export const oneFigure = (figure: ArtifactFigureId) => withArticle(FIGURE_NAMES[figure].toLowerCase());

/** The figure these records suggest, and why. */
export function suggestionReason(kinds: readonly ArtifactRecordType[]): string {
  const name = FIGURE_NAMES[suggestedFigure(kinds)];
  const kind = commonKind(kinds);
  if (!kind) return `${name} to begin with. Your records may suggest another.`;
  if (kinds.length === 1) return `${name}, because your first record is ${withArticle(artifactRecordKind[kind])}.`;
  const count = (of: ArtifactRecordType) => kinds.filter((item) => item === of).length;
  const most = count(kind);
  const plural = artifactKindPlural[kind];
  if (most === kinds.length) return `${name}, because all your records are ${plural}.`;
  if (most * 2 > kinds.length) return `${name}, because most of your records are ${plural}.`;
  if (kinds.some((other) => other !== kind && count(other) === most)) return `${name}, because ${plural} came first among the kinds you used most.`;
  return `${name}, because ${plural} ${kind === 'practice' ? 'is' : 'are'} the kind you used most.`;
}

/** The live figure in words, for people who do not see it. */
export function describeFigure(figure: ArtifactFigureId, kinds: readonly ArtifactRecordType[], links: number, mainStar?: string): string {
  if (!kinds.length) return `${FIGURE_NAMES[figure]}, waiting for its first record.`;
  const counts = new Map<ArtifactRecordType, number>();
  for (const kind of kinds) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  const parts = [...counts].map(([kind, count]) => countOf(count, artifactRecordKind[kind], artifactKindPlural[kind]));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `${FIGURE_NAMES[figure]} made of ${list}${links ? `, with ${countOf(links, 'connection')}` : ''}.${mainStar ? ` Main star: ${mainStar}.` : ''}`;
}

/** What a finished save says: whether anything the person did is still not in it. */
export function savedNote(changedSince: boolean, writing: string): string {
  if (changedSince) return 'Saved. Your latest changes are not saved yet.';
  return writing.trim() ? 'Saved. The connection you are writing is not added yet.' : 'Saved.';
}

/** A connection being written, before it is added. */
export interface ConnectionDraft { from: string; to: string; explanation: string }

/* What the connection form can offer. `present` are the keys of the records
   that can be connected. A record can leave the Artifact while a connection to
   it is being written, so a choice that is no longer there is dropped. */
export function connectionForm(present: readonly string[], links: readonly Pick<ArtifactLink, 'from' | 'to'>[], writing: ConnectionDraft) {
  const joined = new Set(links.map(artifactLinkKey));
  const partners = (key: string) => present.filter((other) => other !== key && !joined.has(artifactLinkKey({ from: key, to: other })));
  const starts = present.filter((key) => partners(key).length);
  const from = starts.includes(writing.from) ? writing.from : '';
  const ends = from ? partners(from) : [];
  const full = links.length >= ARTIFACT_LINK_LIMIT;
  const open = !full && starts.length > 0;
  return {
    starts, ends, from, to: ends.includes(writing.to) ? writing.to : '', full,
    /** Another connection can be added. */
    open,
    /** None can, but something is written: it stays in sight until it is used or cleared. */
    stranded: !open && Boolean(writing.explanation.trim()),
  };
}

/** What a shared figure is, said for someone who has never seen one. An empty one does not hint that there was more. */
export function visitorIntroduction({ figure, parts }: { figure: ArtifactFigureId; parts: readonly unknown[] }, readable: number) {
  if (!parts.length) return 'There is nothing to read here at the moment.';
  const drawing = oneFigure(figure);
  return `${drawing[0].toUpperCase()}${drawing.slice(1)} drawn from ${countOf(parts.length, 'record')} of someone’s thinking. Each star is one record.${readable ? ' Choose a marked one to read it.' : ''}`;
}
