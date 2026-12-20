'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader } from '@/components/shared/PageHeader';
import { requestDemoProduct } from '@/lib/demo-product-client';
import { commitDemoChanges } from '@/lib/demo-session';
import { contextualThoughtGamePrompts, thoughtGameInput } from '@/lib/product-records';

const headings = {
  concept: { title: 'Test my understanding', hint: 'Recall what this concept holds, and where it stops holding.' },
  inquiry: { title: 'Challenge my reasoning', hint: 'Put the competing answers beside each other before choosing one.' },
  practice: { title: 'Examine my application', hint: 'Say what you expected, and what would change your reading of it.' },
} as const;

export type ForgeSourceType = keyof typeof headings;

/* The Forge opened on one record. The exercise is the same three-step
   examination wherever it is launched from; the record is what it is about. */
export function ForgeContext({ uid, demo, type, id, title, onBack }: {
  uid: string;
  demo: boolean;
  type: ForgeSourceType;
  id: string;
  title: string;
  onBack: () => void;
}) {
  const prompts = contextualThoughtGamePrompts[type];
  const [answers, setAnswers] = useState<[string, string, string]>(['', '', '']);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const complete = answers.every((answer) => answer.trim().length > 0);

  async function save() {
    setBusy(true);
    setError('');
    try {
      const parsed = thoughtGameInput.safeParse({
        id: `forge-${type}-${id}`, expectedRevision: null,
        source: { type, id }, answers, complete: true,
      });
      if (!parsed.success) throw new Error('Answer all three before saving.');
      if (demo) {
        const now = new Date().toISOString();
        commitDemoChanges(uid, [{
          path: `users/${uid}/thoughtGameSessions/${parsed.data.id}`, operation: 'set',
          data: { ...parsed.data, prompts, recordRevision: 1, dateCreated: now, dateUpdated: now },
        }]);
      } else {
        await requestDemoProduct('thoughtgames/', { method: 'PUT', body: parsed.data });
      }
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This round could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="noesis-page noesis-gutter space-y-4 pb-10">
      <Button type="button" variant="ghost" className="min-h-11" onClick={onBack}>Back to Thinking Room</Button>
      <PageHeader mobileDescription title={headings[type].title} description={headings[type].hint} />
      <p className="rounded-xl border border-border bg-card p-4 text-sm">
        <span className="noesis-eyebrow block pb-1 text-muted-foreground">Working from</span>
        <span className="font-headline text-lg italic [overflow-wrap:anywhere]">{title}</span>
      </p>
      <ol className="space-y-4">
        {prompts.map((prompt, index) => (
          <li key={prompt} className="space-y-2 rounded-xl border border-border p-4">
            <label className="block text-sm font-medium" htmlFor={`forge-answer-${index}`}>{index + 1}. {prompt}</label>
            <Textarea id={`forge-answer-${index}`} rows={3} maxLength={4000} value={answers[index]} disabled={busy || saved}
              onChange={(event) => setAnswers((current) => {
                const next = [...current] as [string, string, string];
                next[index] = event.target.value;
                return next;
              })} />
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" disabled={!complete || busy || saved} onClick={() => void save()}>
          {saved ? 'Round saved' : busy ? 'Saving…' : 'Save this round'}
        </Button>
        <p className="text-xs text-muted-foreground">Your answers are the record. Nothing here is scored.</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {saved && <p role="status" className="text-sm">Saved against {title}.</p>}
    </div>
  );
}
