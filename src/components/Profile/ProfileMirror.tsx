'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MirrorDemo } from '@/components/Profile/MirrorDemo';
import { thinkingHistoryDate } from '@/lib/evolution-history';
import { formatShortDate } from '@/lib/profile-portrait';
import type { Concept, Practice, ThinkingEvent, ThinkingPattern, ThinkingPatternUserResponse, Unknown, VaultEntry } from '@/lib/types';

/** What your records show back to you: the mirror, patterns to agree or argue with, and what is still loose. */
export function ProfileMirror({ uid, offline, reviewMode, statement, concepts, practices, positions, livePositions, unknowns, events, patterns, onUpdateUnknown, onUpdatePattern, onNavigate }: {
  uid: string;
  offline: boolean;
  reviewMode: boolean;
  statement?: string;
  concepts: Concept[];
  practices: Practice[];
  positions: VaultEntry[];
  livePositions: VaultEntry[];
  /** Open ones only. */
  unknowns: Unknown[];
  events: ThinkingEvent[];
  patterns: ThinkingPattern[];
  onUpdateUnknown: (unknown: Unknown) => void;
  onUpdatePattern: (pattern: ThinkingPattern) => void;
  onNavigate: (view: string, targetId?: string) => void;
}) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const families = new Set(events.map((event) => event.entityType)).size;
  const dates = events.map((event) => thinkingHistoryDate(event.createdAt)).filter(Number.isFinite);
  const enough = events.length >= 8 && families >= 3;
  const shown = patterns.filter((pattern) => pattern.status !== 'dismissed');
  const tensions = positions.filter((position) => (position.evidenceAgainst || []).length > 0 || position.status === 'questioning').slice(0, 5);
  const unsupported = livePositions.filter((position) => !(position.evidenceFor || []).length && !position.sourceIds.length).slice(0, 5);

  const respond = (pattern: ThinkingPattern, response: ThinkingPatternUserResponse, note?: string) => {
    const now = new Date().toISOString();
    const status = response === 'confirmed' || response === 'partially_agree' ? 'acknowledged' : response === 'outdated' ? 'outdated' : response === 'rejected' ? 'dismissed' : pattern.status;
    onUpdatePattern({ ...pattern, status, userResponse: response, userResponseNote: note?.trim() || pattern.userResponseNote, userRespondedAt: now, dateUpdated: now });
    if (note) setNotes((previous) => ({ ...previous, [pattern.patternId]: '' }));
  };
  const claims = (title: string, items: VaultEntry[], empty: string) => (
    <div>
      <h3>{title}</h3>
      {items.length ? <ul>{items.map((position) => <li key={position.id} data-tone="position"><button type="button" onClick={() => onNavigate('vault', position.id)}>{position.statement || position.title}</button></li>)}</ul> : <p>{empty}</p>}
    </div>
  );

  return (
    <div className="noesis-mirror">
      <MirrorDemo uid={uid} offline={offline} reviewMode={reviewMode} concepts={concepts} practices={practices} positions={positions} statement={statement} />

      <section aria-labelledby="mirror-loose">
        <h2 id="mirror-loose">Still loose</h2>
        <div className="noesis-mirror__loose">
          {claims('Held under challenge', tensions, 'Nothing you hold has recorded evidence against it.')}
          {claims('Held without support', unsupported, 'Every active position has support recorded.')}
          <div>
            <h3>Not known yet{unknowns.length > 0 && ` (${unknowns.length})`}</h3>
            {unknowns.length ? <ul>{unknowns.slice(0, 5).map((item) => <li key={item.unknownId} data-tone="inquiry"><span>{item.title}</span><Button variant="ghost" size="sm" onClick={() => onUpdateUnknown({ ...item, status: 'resolved', resolvedAt: new Date().toISOString() })} aria-label={`Mark ${item.title} resolved`}>Resolved</Button></li>)}</ul> : <p>No open unknowns.</p>}
            <Button variant="ghost" size="sm" onClick={() => onNavigate('questions')}>Open inquiries</Button>
          </div>
        </div>
      </section>

      <section aria-labelledby="mirror-patterns">
        <h2 id="mirror-patterns">Patterns</h2>
        <p className="noesis-mirror__note">{enough ? 'There is enough history here to reflect on' : 'There isn’t much history here yet'}: {events.length} changes across {families} kinds of record{dates.length ? `, ${formatShortDate(new Date(Math.min(...dates)).toISOString())} to ${formatShortDate(new Date(Math.max(...dates)).toISOString())}` : ''}. It says what your records hold, not who you are.</p>
        {shown.map((pattern) => {
          const level = pattern.evidence.length >= 5 && pattern.confidence >= 0.75 ? 'Strong' : pattern.evidence.length >= 3 && pattern.confidence >= 0.55 ? 'Moderate' : 'Limited';
          const note = notes[pattern.patternId] || '';
          return (
            <details key={pattern.patternId} className="noesis-mirror__pattern group">
              <summary><span><b>{pattern.label}</b><small>{level} evidence, {pattern.evidence.length} {pattern.evidence.length === 1 ? 'example' : 'examples'}, {Math.round(pattern.confidence * 100)}% confidence</small></span><ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
              <p>{pattern.description}</p>
              {pattern.evidence.length > 0 && <ul>{pattern.evidence.slice(0, 4).map((evidence) => <li key={evidence}>{evidence}</li>)}</ul>}
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => respond(pattern, 'confirmed')}>Agree</Button>
                <Button variant="outline" size="sm" onClick={() => respond(pattern, 'partially_agree')}>Partly</Button>
                <Button variant="ghost" size="sm" onClick={() => respond(pattern, 'needs_more_evidence')}>Need evidence</Button>
                <Button variant="ghost" size="sm" onClick={() => respond(pattern, 'rejected')}>Disagree</Button>
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <Input value={note} onChange={(event) => setNotes((previous) => ({ ...previous, [pattern.patternId]: event.target.value }))} placeholder="Offer another explanation" aria-label={`Another explanation for ${pattern.label}`} />
                <Button variant="outline" disabled={!note.trim()} onClick={() => respond(pattern, 'alternative_explanation', note)}>Save note</Button>
              </div>
            </details>
          );
        })}
        {!shown.length && <p className="noesis-mirror__note">No patterns proposed. Noesis does not read your history for patterns on its own; one appears here only when something proposes it, and then it is yours to confirm, question, or dismiss.</p>}
      </section>
    </div>
  );
}
