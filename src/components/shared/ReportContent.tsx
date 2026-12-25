'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { CONTENT_REPORT_DETAILS_LIMIT, CONTENT_REPORT_REASONS, CONTENT_REPORT_TEXT_LIMIT } from '@/lib/content-report-reasons';

type Subject = { kind: 'ai'; content: string } | { kind: 'public'; target: string };

/** `send` is passed in so public pages don't load the sign-in code. */
export function ReportContent({ subject, send }: { subject: Subject; send: (path: string, init: RequestInit) => Promise<Response> }) {
  const id = useId();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const ai = subject.kind === 'ai';

  // The button that had focus is gone after sending, so the confirmation takes it.
  const thanks = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (state === 'sent') thanks.current?.focus(); }, [state]);

  if (state === 'sent') return <p ref={thanks} tabIndex={-1} role="status" className="py-3 text-sm text-muted-foreground">Thank you. Your report was sent for review.</p>;

  const submit = async () => {
    if (!reason) { setError('Choose a reason.'); return; }
    setState('sending');
    setError('');
    const failed = 'The report was not sent. Check your connection and try again.';
    try {
      const response = await send('/api/report', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...(ai ? { kind: 'ai', content: subject.content.slice(0, CONTENT_REPORT_TEXT_LIMIT) } : subject), reason, details }),
      });
      if (response.ok) { setState('sent'); return; }
      setState('idle');
      setError(response.status === 429 ? 'Too many reports were sent. Try again later.' : response.status === 404 ? 'This page is no longer public.' : failed);
    } catch {
      setState('idle');
      setError(failed);
    }
  };

  return (
    <details className="text-sm text-muted-foreground">
      <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">{ai ? 'Report this response' : 'Report this page'}</summary>
      {/* Not a form: this can sit inside one, such as the Desk thought box, and must not submit it. */}
      <div role="group" aria-label={ai ? 'Report this response' : 'Report this page'} className="mt-2 max-w-md space-y-3 rounded-xl border border-border bg-card p-4">
        <div className="space-y-1">
          <label htmlFor={`${id}-reason`} className="block font-medium text-foreground">What is wrong?</label>
          <select id={`${id}-reason`} value={reason} onChange={(event) => { setReason(event.target.value); setError(''); }}
            aria-invalid={Boolean(error && !reason)} aria-describedby={error ? `${id}-error` : undefined}
            className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-foreground">
            <option value="">Choose a reason</option>
            {Object.entries(CONTENT_REPORT_REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor={`${id}-details`} className="block font-medium text-foreground">Anything else? (optional)</label>
          <textarea id={`${id}-details`} rows={3} maxLength={CONTENT_REPORT_DETAILS_LIMIT} value={details} onChange={(event) => setDetails(event.target.value)}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-foreground" />
        </div>
        <p className="text-xs leading-5">{ai ? 'The AI response is sent with your report so it can be reviewed. The rest of your workspace is not.' : 'The link to this page is sent with your report. It is anonymous, so it is kept even if you delete your account. Leave out personal details.'}</p>
        {error && <p id={`${id}-error`} role="alert" className="text-foreground">{error}</p>}
        <button type="button" onClick={() => void submit()} disabled={state === 'sending'} className="min-h-11 rounded-full border border-border bg-background px-5 font-medium text-foreground disabled:opacity-60">
          {state === 'sending' ? 'Sending' : 'Send report'}
        </button>
      </div>
    </details>
  );
}
