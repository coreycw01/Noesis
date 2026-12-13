'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Panel } from '@/components/ui/panel';
import { Textarea } from '@/components/ui/textarea';
import { CONCEPT_BOUNDARY_ZONES } from '@/lib/concept-boundary-findings';
import { annotationConceptTags } from '@/lib/annotation-game';
import {
  buildFieldGameCards, FIELD_GAMES, fieldGameBaseline, fieldGameConceptChoices, isTagGame,
  type FieldGame, type FieldGameApproval, type FieldGameCard, type FieldGameWorkspace,
} from '@/lib/field-games';
import type { Concept } from '@/lib/types';

const boundaries = [
  ...CONCEPT_BOUNDARY_ZONES.map(zone => ({ value: zone.id, label: zone.label })),
  { value: 'distinction', label: 'Compare concepts' },
] as const;
const destination = { fits: 'Examples', edge: 'Edge cases', outside: 'Counterexamples', distinction: 'Not the same as' } as const;

export function FieldGameRound({ game, workspace, onApprove }: {
  game: FieldGame;
  workspace: FieldGameWorkspace;
  onApprove: (approval: FieldGameApproval) => Promise<void>;
}) {
  const cards = buildFieldGameCards(game, workspace);
  const [visited, setVisited] = useState<string[]>([]);
  const [selectedKey, setSelectedKey] = useState(() => cards[0]?.key || '');
  const current = cards.find(card => card.key === selectedKey);
  const chooseNext = () => {
    setVisited(previous => [...previous, selectedKey]);
    setSelectedKey(cards.find(card => card.key !== selectedKey && !visited.includes(card.key))?.key ?? '');
  };

  if (!cards.length) return <Panel title="No records to review" headingLevel="h2">
    <p className="text-sm text-muted-foreground">{game === 'alternative'
      ? 'This round uses a completed Practice with a recorded outcome.'
      : 'This round uses an existing record from your workspace.'}</p>
  </Panel>;

  return <div className="grid gap-3">
    <label className="grid gap-1 text-sm font-medium">Record to work on
      <select className="min-h-10 w-full rounded-md border border-border bg-background px-2" value={current?.key ?? ''}
        onChange={event => setSelectedKey(event.target.value)}>
        <option value="">Choose a record</option>
        {cards.map(card => <option key={card.key} value={card.key}>{card.sourceId ? card.title + ' · ' + card.text.slice(0, 80) : card.title}</option>)}
      </select>
    </label>
    {current ? <FieldCard key={current.key} game={game} card={current} concepts={workspace.concepts} onApprove={onApprove} onNext={chooseNext} />
      : <p className="text-sm text-muted-foreground">Choose a record to start another round.</p>}
  </div>;
}

function FieldCard({ game, card, concepts, onApprove, onNext }: {
  game: FieldGame; card: FieldGameCard; concepts: Concept[];
  onApprove: (approval: FieldGameApproval) => Promise<void>; onNext: () => void;
}) {
  const spec = FIELD_GAMES[game];
  const [text, setText] = useState(() => game === 'boundary' ? '' : card.current || '');
  const [boundary, setBoundary] = useState<FieldGameApproval['boundary']>('');
  const [target, setTarget] = useState<Concept | null>(null);
  const [query, setQuery] = useState('');
  const [note, setNote] = useState('');
  const [review, setReview] = useState<FieldGameApproval | null>(null);
  const [status, setStatus] = useState<'editing' | 'saving' | 'saved'>('editing');
  const [error, setError] = useState('');
  const pending = useRef(false);
  const needsConcept = isTagGame(game) || boundary === 'distinction';
  const choices = needsConcept ? fieldGameConceptChoices(concepts, card, query) : [];
  const ready = (needsConcept ? Boolean(target) : Boolean(text.trim()))
    && (game === 'boundary' ? Boolean(boundary && note.trim()) : needsConcept || text.trim() !== card.current?.trim());
  const field = boundary ? destination[boundary] : spec.field;

  function reviewChange() {
    if (!ready) return;
    setError('');
    setReview({ game, key: card.key, baseline: fieldGameBaseline(card), text: text.trim(), note: note.trim(),
      targetId: target?.id || '', targetLabel: target?.name || '', boundary });
  }

  async function save() {
    if (!review || pending.current) return;
    pending.current = true;
    setStatus('saving');
    setError('');
    try {
      await onApprove(review);
      setStatus('saved');
    } catch (cause) {
      setStatus('editing');
      setError(cause instanceof Error ? cause.message : 'The change could not be saved.');
    } finally {
      pending.current = false;
    }
  }

  return <Panel title={card.title} headingLevel="h2">
    <div className="grid gap-3">
      <blockquote className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-border pl-3">{card.text}</blockquote>
      {status === 'saved' ? <>
        <p role="status">Saved to {field}.</p>
        <Button type="button" className="w-fit" onClick={onNext}>Next record</Button>
      </> : review ? <div className="grid gap-3 rounded-md border border-border p-3">
        <h3 className="font-semibold">Review change</h3>
        <p className="text-sm">Save to <strong>{field}</strong> on this record.</p>
        <p className="whitespace-pre-wrap break-words text-sm">{review.targetLabel || review.text}</p>
        {review.note && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{review.note}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={status === 'saving'} onClick={save}>{status === 'saving' ? 'Saving…' : 'Approve and save'}</Button>
          <Button type="button" disabled={status === 'saving'} variant="outline" onClick={() => setReview(null)}>Edit answer</Button>
        </div>
      </div> : <>
        <p>{spec.prompt}</p>
        {game === 'boundary' && <>
          {card.current && <p className="text-sm text-muted-foreground">Existing example · {card.current}</p>}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Boundary">
            {boundaries.map(({ value, label }) => <Button key={value} type="button" variant={boundary === value ? 'default' : 'outline'}
              aria-pressed={boundary === value} onClick={() => { setBoundary(value); setTarget(null); setQuery(''); }}>{label}</Button>)}
          </div>
        </>}
        {needsConcept ? <>
          {isTagGame(game) && annotationConceptTags({ conceptTags: card.tags }).length > 0 &&
            <p className="text-sm text-muted-foreground">Current tags · {annotationConceptTags({ conceptTags: card.tags }).join(', ')}</p>}
          <label className="grid gap-1 text-sm font-medium">Find an existing concept
            <Input type="search" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Concept matches">
            {choices.map(concept => <Button key={concept.id} type="button" variant={target?.id === concept.id ? 'default' : 'outline'}
              aria-pressed={target?.id === concept.id} onClick={() => setTarget(concept)}>{concept.name}</Button>)}
            {!choices.length && <p className="text-sm text-muted-foreground">Search the concepts you already have, or skip this record.</p>}
          </div>
          {target && <p className="text-sm"><strong>{target.name}</strong>{target.description && ' · ' + target.description}</p>}
        </> : (game !== 'boundary' || boundary) && <label className="grid gap-1 text-sm font-medium">
          {game === 'boundary' ? 'Describe the case' : spec.field}
          <Textarea rows={3} maxLength={1000} value={text} onChange={event => setText(event.target.value)} />
        </label>}
        {game === 'boundary' && boundary && <label className="grid gap-1 text-sm font-medium">Why draw the boundary here?
          <Textarea rows={2} maxLength={1000} value={note} onChange={event => setNote(event.target.value)} />
        </label>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={reviewChange} disabled={!ready}>Review change</Button>
          <Button type="button" onClick={onNext} variant="ghost">Skip this record</Button>
        </div>
      </>}
    </div>
  </Panel>;
}
