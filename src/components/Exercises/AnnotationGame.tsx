'use client';

import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Panel } from '@/components/ui/panel';
import { Textarea } from '@/components/ui/textarea';
import {
  annotationConceptTags, annotationGameCards, annotationPassageKey, hasAnnotationClaimLink,
  isGameClaim, isGameConcept, type AnnotationGameApproval, type AnnotationGameMove,
} from '@/lib/annotation-game';
import { conceptLabelKey } from '@/lib/readex';
import type { Concept, Media, PhilosophicalLink, VaultEntry } from '@/lib/types';

export const ANNOTATION_GAME_TITLE = 'What does this passage do?';

type Card = ReturnType<typeof annotationGameCards>[number];
type MoveKind = AnnotationGameMove['kind'];
type Target = { id: string; label: string; statement?: string; tags?: string[] };
const choices: { kind: MoveKind; label: string }[] = [
  { kind: 'tag', label: 'Tag a concept' },
  { kind: 'supports', label: 'Support a claim' },
  { kind: 'challenges', label: 'Challenge a claim' },
];

interface AnnotationGameProps {
  media: Media[];
  concepts: Concept[];
  positions: VaultEntry[];
  links: PhilosophicalLink[];
  onApprove: (approval: AnnotationGameApproval) => Promise<void>;
}

export function AnnotationGame({ media, ...props }: AnnotationGameProps) {
  const cards = useMemo(() => annotationGameCards(media), [media]);
  const [visited, setVisited] = useState<string[]>([]);
  // Hold the current card while the live workspace refreshes and reorders the queue.
  const [currentKey, setCurrentKey] = useState<string | null>(() => cards.length ? annotationPassageKey(cards[0].source.id, cards[0].id) : null);
  const card = cards.find(item => annotationPassageKey(item.source.id, item.id) === currentKey);
  const next = cards.find(item => {
    const key = annotationPassageKey(item.source.id, item.id);
    return key !== currentKey && !visited.includes(key);
  });

  function advance() {
    if (currentKey) setVisited(previous => [...previous, currentKey]);
    setCurrentKey(next ? annotationPassageKey(next.source.id, next.id) : null);
  }

  if (!card) return (
    <Panel title="Annotation game" headingLevel="h2">
      <p className="text-sm text-muted-foreground">
        {visited.length ? 'You reached the end of this round.' : 'Save an annotation in your library to play.'}
      </p>
      {next && <Button type="button" onClick={advance}>Next annotation</Button>}
    </Panel>
  );

  return <AnnotationRound key={currentKey} card={card} {...props} onNext={advance} />;
}

function AnnotationRound({ card, concepts, positions, links, onApprove, onNext }: Omit<AnnotationGameProps, 'media'> & {
  card: Card;
  onNext: () => void;
}) {
  const [kind, setKind] = useState<MoveKind | null>(null);
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState('');
  const [review, setReview] = useState<AnnotationGameApproval | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const existingTags = annotationConceptTags(card);
  const passage = ' ' + conceptLabelKey(card.text).replace(/[^\p{L}\p{N} ]/gu, ' ') + ' ';
  const search = conceptLabelKey(query);
  const candidates: Target[] = kind === 'tag'
    ? concepts.filter(concept => isGameConcept(concept) && !existingTags.some(tag => conceptLabelKey(tag) === conceptLabelKey(concept.name)))
      .map(concept => ({ id: concept.id, label: concept.name }))
    : kind ? positions.filter(claim => isGameClaim(claim) && !hasAnnotationClaimLink(links, card.id, claim.id, kind))
      .map(claim => ({ id: claim.id, label: claim.title, statement: claim.statement || claim.title, tags: claim.tags })) : [];

  const results = candidates.filter(item => {
    if (search) return conceptLabelKey([item.label, item.statement].filter(Boolean).join(' ')).includes(search);
    // Empty search only offers textual matches. Generic/default tags never preselect a concept.
    const terms = [item.label, ...(item.tags || [])].map(conceptLabelKey).filter(term => term.length > 2);
    return terms.some(term => passage.includes(' ' + term + ' '));
  }).slice(0, search ? 8 : 3);

  function chooseKind(value: MoveKind | null) {
    setKind(value);
    setQuery('');
    setTarget(null);
    setReason('');
    setError('');
  }

  function reviewMove() {
    if (!kind || !target) return;
    const base = { targetId: target.id, targetLabel: target.label };
    const move: AnnotationGameMove = kind === 'tag'
      ? { ...base, kind } : { ...base, kind, statement: target.statement || target.label, reason: reason.trim() };
    setReview({ sourceId: card.source.id, annotationId: card.id, passage: card.text, move });
  }

  async function save() {
    if (!review || pending.current) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await onApprove(review);
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The link could not be saved. Try again.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <Panel title="Saved annotation" headingLevel="h2">
      <div className="grid gap-4">
        <div>
          <p className="text-sm font-medium">{card.source.title}</p>
          <blockquote className="mt-2 whitespace-pre-wrap break-words border-l-2 border-border pl-3">{card.text}</blockquote>
          {!!existingTags.length && <p className="mt-2 text-sm text-muted-foreground">Current tags · {existingTags.join(', ')}</p>}
        </div>
        {saved ? <div className="space-y-3">
          <p role="status">{review?.move.kind === 'tag' ? 'Concept tag saved.' : 'Claim link saved.'}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={onNext}>Next annotation</Button>
            <Button type="button" variant="outline" onClick={() => { chooseKind(null); setReview(null); setSaved(false); }}>Find another connection</Button>
          </div>
        </div> : review ? <div className="grid gap-3 rounded-md border border-border p-4">
          <h3 className="font-semibold">Review this change</h3>
          <p>{choices.find(choice => choice.kind === review.move.kind)?.label} · <strong>{review.move.targetLabel}</strong></p>
          {review.move.kind !== 'tag' && <>
            <p className="text-sm">{review.move.statement}</p>
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{review.move.reason}</p>
          </>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Approve and save'}</Button>
            <Button type="button" variant="outline" disabled={saving} onClick={() => { setReview(null); setError(''); }}>Edit choice</Button>
          </div>
        </div> : <>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">What does this passage add?</legend>
            <div className="flex flex-wrap gap-2">
              {choices.map(choice => <Button key={choice.kind} type="button" variant={kind === choice.kind ? 'default' : 'outline'}
                aria-pressed={kind === choice.kind} onClick={() => chooseKind(choice.kind)}>{choice.label}</Button>)}
            </div>
          </fieldset>
          {kind && <div className="grid gap-3">
            <label className="grid gap-1 text-sm font-medium">
              {kind === 'tag' ? 'Find an existing concept' : 'Find an existing claim'}
              <Input value={query} onChange={event => setQuery(event.target.value)} type="search" />
            </label>
            {results.length > 0 ? <div role="group" aria-label="Matching records" className="grid gap-2">
              {results.map(item => <Button key={item.id} type="button" variant={target?.id === item.id ? 'default' : 'outline'}
                aria-pressed={target?.id === item.id} className="h-auto min-h-10 justify-start whitespace-normal text-left"
                onClick={() => setTarget(item)}>{item.label}</Button>)}
            </div> : <p className="text-sm text-muted-foreground">{search ? 'No new matches. Try a different search.' : 'Search for a specific record, or skip this passage.'}</p>}
            {target && <div className="grid gap-2">
              <p className="text-sm font-medium">Selected · {target.label}</p>
              {kind !== 'tag' && <>
                <p className="text-sm">{target.statement}</p>
                <label className="grid gap-1 text-sm font-medium">
                  {kind === 'supports' ? 'How does it support the claim?' : 'What does it call into question?'}
                  <Textarea maxLength={500} rows={2} value={reason} onChange={event => setReason(event.target.value)} />
                </label>
              </>}
            </div>}
          </div>}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={!target || (kind !== 'tag' && !reason.trim())} onClick={reviewMove}>Review change</Button>
            <Button type="button" variant="ghost" onClick={onNext}>Skip this annotation</Button>
          </div>
        </>}
      </div>
    </Panel>
  );
}
