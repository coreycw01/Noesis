import { allAnnotations, conceptLabelKey, UNSORTED_CONCEPT } from '@/lib/readex';
import type { Annotation, Concept, Media, PhilosophicalLink, VaultEntry } from '@/lib/types';

export type AnnotationGameMove =
  | { kind: 'tag'; targetId: string; targetLabel: string }
  | { kind: 'supports' | 'challenges'; targetId: string; targetLabel: string; statement: string; reason: string };

export interface AnnotationGameApproval {
  sourceId: string;
  annotationId: string;
  passage: string;
  move: AnnotationGameMove;
}

export const annotationPassageKey = (sourceId: string, annotationId: string) => JSON.stringify([sourceId, annotationId]);

export function annotationConceptTags(annotation: Pick<Annotation, 'conceptTags'>) {
  return (annotation.conceptTags || []).filter(tag => tag.trim() && conceptLabelKey(tag) !== conceptLabelKey(UNSORTED_CONCEPT));
}

export function isGameConcept(concept: Concept) {
  return !!concept.name.trim() && conceptLabelKey(concept.name) !== conceptLabelKey(UNSORTED_CONCEPT);
}

export function isGameClaim(claim: VaultEntry) {
  return !!claim.title.trim() && !['abandoned', 'rejected'].includes(claim.status);
}

export function annotationGameCards(media: Media[]) {
  const annotations = allAnnotations(media);
  // Existing first-class annotation writes use the bare annotation ID as the document ID.
  const counts = new Map<string, number>();
  for (const { id } of annotations) counts.set(id, (counts.get(id) || 0) + 1);
  return annotations.filter(annotation => annotation.text.trim() && counts.get(annotation.id) === 1
      && !['archived', 'reference_only', 'dismissed'].includes(annotation.philosophyStatus || ''))
    .sort((a, b) => annotationConceptTags(a).length - annotationConceptTags(b).length
      || Number(!!a.linkedPositionIds?.length) - Number(!!b.linkedPositionIds?.length)
      || b.date.localeCompare(a.date));
}

export function hasAnnotationClaimLink(
  links: PhilosophicalLink[], annotationId: string, targetId: string, kind: 'supports' | 'challenges',
) {
  return links.some(link => link.fromType === 'annotation' && link.fromId === annotationId
    && link.toType === 'position' && link.toId === targetId && link.type === kind);
}

export function prepareAnnotationGameMove(
  annotation: Annotation, move: AnnotationGameMove, target: Concept | VaultEntry, links: PhilosophicalLink[],
): { annotation: Annotation; link?: Omit<PhilosophicalLink, 'id' | 'dateCreated' | 'dateUpdated'> } | null {
  if (move.targetId !== target.id) throw new Error('This record changed. Review the current record and try again.');
  if (move.kind === 'tag' && 'name' in target && isGameConcept(target) && target.name === move.targetLabel) {
    const tags = annotationConceptTags(annotation);
    if (tags.some(tag => conceptLabelKey(tag) === conceptLabelKey(target.name))) return null;
    return {
      annotation: {
        ...annotation,
        conceptTags: [...tags, target.name],
        philosophyStatus: !annotation.philosophyStatus || annotation.philosophyStatus === 'raw' ? 'connected' : annotation.philosophyStatus,
      },
    };
  }

  if (move.kind === 'tag' || !('title' in target) || !isGameClaim(target) || target.title !== move.targetLabel
      || (target.statement || target.title) !== move.statement) throw new Error('This record changed. Review the current record and try again.');

  const reason = move.reason.trim();
  if (!reason || reason.length > 500) throw new Error('Enter a reason of up to 500 characters.');
  if (hasAnnotationClaimLink(links, annotation.id, target.id, move.kind)) return null;
  return {
    annotation: {
      ...annotation, philosophyStatus: annotation.philosophyStatus === 'promoted' ? 'promoted' : 'used_in_position',
      linkedPositionIds: Array.from(new Set([...(annotation.linkedPositionIds || []), target.id])),
    },
    link: {
      fromType: 'annotation', fromId: annotation.id, fromLabel: annotation.text.trim().slice(0, 80),
      toType: 'position', toId: target.id, toLabel: target.title, type: move.kind,
      note: reason, createdFrom: 'manual', acceptedByUser: true,
    },
  };
}

export async function annotationGameLinkId(approval: AnnotationGameApproval) {
  const { sourceId, annotationId, move } = approval;
  const bytes = new TextEncoder().encode(JSON.stringify([sourceId, annotationId, move.kind, move.targetId]));
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return 'annotation-game-' + Array.from(digest, value => value.toString(16).padStart(2, '0')).join('');
}
