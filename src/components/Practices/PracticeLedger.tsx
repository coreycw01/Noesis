'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Practice } from '@/lib/types';
import { practiceRunDates } from '@/lib/practice-runs';
import { recordQuickPracticeCheckIn } from '@/lib/practice-observations';

const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/**
 * Fortnight: every routine on one line, the last fourteen days across. It
 * answers "what have I kept, and what is left today?" for all of them at once,
 * which the cards can only answer one at a time. Today's square takes a
 * check-in in one tap where a routine allows it; anything that needs more
 * than "I did it" opens the record instead.
 */
export function PracticeLedger({ practices, todayKey, experiment, statusOf, onOpen, onCheckIn }: {
  practices: Practice[];
  todayKey: string;
  experiment: boolean;
  statusOf: (practice: Practice) => string;
  onOpen: (practice: Practice) => void;
  onCheckIn: (next: Practice) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const days = Array.from({ length: 14 }, (_, index) => { const date = new Date(`${todayKey}T12:00:00`); date.setDate(date.getDate() - 13 + index); return date; });
  const label = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
  return (
    <div className="noesis-ledger" role="table" aria-label={`${experiment ? 'Experiments' : 'Routines'}, the last 14 days`}>
      <div className="noesis-ledger__row noesis-ledger__head" role="row">
        <span role="columnheader">{experiment ? 'Experiment' : 'Routine'}</span>
        <span className="noesis-ledger__days" role="presentation">
          {days.map((date) => (
            <span key={dayKey(date)} role="columnheader" aria-label={date.toDateString()} data-today={dayKey(date) === todayKey || undefined}>
              <b>{label.format(date)}</b>{date.getDate()}
            </span>
          ))}
        </span>
        <span role="columnheader">Today</span>
      </div>
      {practices.map((practice) => {
        const { kept, missed } = practiceRunDates(practice);
        const keptSet = new Set(kept), missedSet = new Set(missed);
        const keptCount = days.filter((date) => keptSet.has(dayKey(date))).length;
        const next = experiment ? null : recordQuickPracticeCheckIn(practice, todayKey);
        const status = statusOf(practice);
        const doneToday = keptSet.has(todayKey) ? 'kept' : missedSet.has(todayKey) ? 'missed' : null;
        return (
          <div key={practice.id} className="noesis-ledger__row" role="row" data-status={status}>
            <span role="rowheader" className="noesis-ledger__name">
              <button type="button" onClick={() => onOpen(practice)}>{practice.title}</button>
              <small>{status === 'active' ? `${keptCount} of 14 kept` : `${status.charAt(0).toUpperCase()}${status.slice(1)} · ${keptCount} of 14 kept`}</small>
            </span>
            <span className="noesis-ledger__days" role="cell" aria-label={`${keptCount} of the last 14 days kept`}>
              {days.map((date) => {
                const key = dayKey(date);
                const state = keptSet.has(key) ? 'kept' : missedSet.has(key) ? 'missed' : 'none';
                return <i key={key} data-state={state} data-today={key === todayKey || undefined} title={`${date.toDateString()}: ${state === 'none' ? 'no check-in' : state}`} />;
              })}
            </span>
            <span role="cell" className="noesis-ledger__today">
              {doneToday ? <span className="noesis-ledger__done"><Check className="size-4" aria-hidden="true" />{doneToday === 'kept' ? 'Kept' : 'Missed'}</span>
                : next ? (
                  <Button type="button" size="sm" variant="outline" disabled={busy === practice.id} aria-label={`Check in ${practice.title}: kept today`}
                    onClick={async () => { setBusy(practice.id); try { await onCheckIn(next); } finally { setBusy(null); } }}>
                    Kept today
                  </Button>
                ) : status === 'active' ? (
                  <Button type="button" size="sm" variant="ghost" onClick={() => onOpen(practice)}>{experiment ? 'Observe' : 'Log'}</Button>
                ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
