'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ConfirmActionDialog } from '@/components/shared/ConfirmActionDialog';
import { RecordSection } from '@/components/shared/record/RecordPage';
import { useLocalDay } from '@/hooks/use-local-day';
import { savedPracticeCheckIns } from '@/lib/practice-observations';
import { canStartAnotherPracticeRun, groupPracticeRunLogs, practiceRunPeriodLabel } from '@/lib/practice-runs';
import { practiceCalendarDate, practiceScheduleState } from '@/lib/practice-state';
import type { Practice, PracticeLog } from '@/lib/types';

function dateLabel(day: string) {
  return day ? new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Start not recorded';
}

function RunEntries({ logs, experiment }: { logs: PracticeLog[]; experiment: boolean }) {
  if (!logs.length) return <p className="py-2 text-sm text-muted-foreground">{experiment ? 'No observations recorded.' : 'No check-ins recorded.'}</p>;
  return <ul tabIndex={0} aria-label={experiment ? 'Saved observations' : 'Saved check-ins'} className="max-h-56 divide-y divide-border overflow-y-auto">
    {logs.map(log => <li key={log.id} className="py-2 text-sm">
      <p className="font-medium">{dateLabel(practiceCalendarDate(log.date))} · {experiment ? (log.actionCompleted ? 'Action completed' : 'Action not completed') : (log.actionCompleted ? 'Kept' : 'Missed')}</p>
      {[...new Set([log.observations, log.outcome, log.unexpectedResult].filter(Boolean))].map(note =>
        <p key={note} className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{note}</p>)}
    </li>)}
  </ul>;
}

export function PracticeRunHistory({ practice, experiment, busy, onEnd, onStart }: {
  practice: Practice;
  experiment: boolean;
  busy: boolean;
  onEnd: () => Promise<void>;
  onStart: (start: string, end: string) => Promise<void>;
}) {
  const today = useLocalDay();
  const now = new Date(`${today}T12:00:00`);
  const [choosing, setChoosing] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState('');
  const { current, past, outside } = groupPracticeRunLogs(practice, savedPracticeCheckIns(practice));
  const outcome = practice.conclusion?.whatHappened || practice.observedOutcome;
  const schedule = practiceScheduleState(practice, now);
  const canEnd = schedule === 'running' || (practice.status === 'paused' && !practice.runClosedOn && !!current.startDate && current.startDate <= today);

  return <RecordSection id="praxis-runs" title="Schedule">
    <div className="grid gap-3">
      <details className="noesis-fold" open>
        <summary><span>{canStartAnotherPracticeRun(practice, now) ? 'Most recent run' : 'Current run'} · {current.logs.length} {experiment ? 'observations' : 'check-ins'}</span></summary>
        <div className="noesis-fold__body">
          <p className="text-sm text-muted-foreground">{practiceRunPeriodLabel(current)}</p>
          <RunEntries logs={current.logs} experiment={experiment} />
          {outcome?.trim() && <p className="mt-2 whitespace-pre-wrap break-words text-sm"><strong>Recorded outcome:</strong> {outcome}</p>}
        </div>
      </details>
      {past.map(run => {
        return <details className="noesis-fold" key={`${run.startDate}:${run.endDate}`}>
          <summary><span>{practiceRunPeriodLabel(run)} · {['active', 'paused'].includes(run.status) ? 'Ended' : run.status.replaceAll('_', ' ')}</span></summary>
          <div className="noesis-fold__body space-y-2">
            {run.action && <p className="whitespace-pre-wrap break-words text-sm"><strong>Action:</strong> {run.action}</p>}
            {experiment && run.hypothesis && <p className="whitespace-pre-wrap break-words text-sm"><strong>Prediction:</strong> {run.hypothesis}</p>}
            <RunEntries logs={run.logs} experiment={experiment} />
            <p className="whitespace-pre-wrap break-words text-sm">{run.outcome ? <><strong>Recorded outcome:</strong> {run.outcome}</> : 'No outcome recorded.'}</p>
            {run.conclusion?.hypothesisSupported && <p className="text-sm"><strong>Prediction assessment:</strong> {run.conclusion.hypothesisSupported}</p>}
          </div>
        </details>;
      })}
      {outside.length > 0 && <details className="noesis-fold">
        <summary><span>Outside recorded runs · {outside.length}</span></summary>
        <div className="noesis-fold__body"><RunEntries logs={outside} experiment={experiment} /></div>
      </details>}
      {canEnd && <div className="flex justify-end"><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => setConfirmEnd(true)}>End run</Button></div>}
      {canStartAnotherPracticeRun(practice, now) && !choosing && <div className="flex justify-end"><Button type="button" size="sm" disabled={busy} onClick={() => { setError(''); setChoosing(true); }}>Schedule another run</Button></div>}
      {choosing && <form className="grid gap-3 border-t border-border pt-3" onSubmit={async event => {
        event.preventDefault();
        if (busy || !start) return;
        setError('');
        try { await onStart(start, end); setChoosing(false); setStart(''); setEnd(''); }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'The run was not saved.'); }
      }}>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-sm">New start date<Input type="date" required value={start} onChange={e => setStart(e.target.value)} /></label>
          <label className="grid min-w-0 gap-1 text-sm">New end date (optional)<Input type="date" min={start || undefined} value={end} onChange={e => setEnd(e.target.value)} /></label>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setChoosing(false)}>Cancel</Button>
          <Button type="submit" disabled={busy || !start}>Save schedule</Button>
        </div>
      </form>}
    </div>
    <ConfirmActionDialog open={confirmEnd} onOpenChange={setConfirmEnd} title="End this run?"
      description="The dates and check-ins stay on this item. You can record a result or schedule another run afterward."
      confirmLabel="End run" onConfirm={onEnd} />
  </RecordSection>;
}
