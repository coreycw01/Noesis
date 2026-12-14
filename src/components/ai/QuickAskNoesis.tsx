'use client';

import { useEffect, useRef, useState } from 'react';
import type { CommandPaletteItem } from '@/components/Shell';
import { ContextualAiDocument } from '@/components/ai/ContextualAiPanel';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { AI_USER_PROMPT_LIMIT, buildContextDeskMemory } from '@/lib/contextual-ai';
import { requestContextualAi } from '@/lib/contextual-ai-client';
import { findQuickAskContext } from '@/lib/quick-ask-context';

interface QuickAskProps {
  enabled: boolean;
  demo: boolean;
  loadItems: (signal: AbortSignal) => Promise<{ items: CommandPaletteItem[] }>;
}

export default function QuickAskNoesis({ enabled, demo, loadItems }: QuickAskProps) {
  const [question, setQuestion] = useState('');
  const [records, setRecords] = useState<ReturnType<typeof findQuickAskContext> | null>(null);
  const [busy, setBusy] = useState<'search' | 'answer' | null>(null);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);

  const run = async (phase: 'search' | 'answer') => {
    if (!enabled || pending.current || question.trim().length < 2 || (phase === 'answer' && !records?.length)) return;
    const request = new AbortController();
    pending.current = request;
    setBusy(phase);
    setError('');
    const timer = window.setTimeout(() => {
      if (pending.current !== request) return;
      pending.current = null;
      request.abort();
      setBusy(null);
      setError('That took too long. Try again.');
    }, 45_000);
    try {
      if (phase === 'search') {
        const { items } = await loadItems(request.signal);
        if (!request.signal.aborted) setRecords(findQuickAskContext(question, items));
      } else if (records && !demo) {
        const result = await requestContextualAi({
          action: 'review_selected_context',
          targetType: 'context_desk',
          targetId: 'quick-ask',
          scope: 'linked_items',
          reasoningDepth: 'light',
          userPrompt: question.trim(),
          ...buildContextDeskMemory(records.map((record) => ({ ...record, memory: [record.excerpt] }))),
        }, request.signal);
        if (!request.signal.aborted) setAnswer(result.content);
      }
    } catch (problem) {
      if (!request.signal.aborted) setError(phase === 'search' ? 'Workspace records could not be loaded. Try again.' : problem instanceof Error ? problem.message : 'Noesis could not answer. Try again.');
    } finally {
      window.clearTimeout(timer);
      if (pending.current === request) {
        pending.current = null;
        setBusy(null);
      }
    }
  };

  if (!enabled) return <p className="text-sm text-muted-foreground">AI assistance is turned off in Settings.</p>;

  return (
    <div className="space-y-4">
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void run('search'); }}>
        <label htmlFor="quick-ask-question" className="text-sm font-medium">Your question</label>
        <Textarea id="quick-ask-question" value={question} rows={3} maxLength={AI_USER_PROMPT_LIMIT} disabled={Boolean(busy)} onChange={(event) => {
          setQuestion(event.target.value);
          setRecords(null);
          setAnswer('');
          setError('');
        }} placeholder="What have I written about attention?" />
        {!records && <Button type="submit" disabled={Boolean(busy) || question.trim().length < 2}>{busy === 'search' ? 'Finding context…' : 'Find context'}</Button>}
      </form>
      {records && (records.length ? (
        <section className="space-y-2 border-t border-border pt-4" aria-label="Question context">
          <p className="text-sm font-medium" role="status">{records.length} matching {records.length === 1 ? 'record' : 'records'}</p>
          <p className="text-xs text-muted-foreground">Only these excerpts and your question are sent to AI. The answer is not added to History.</p>
          <ul className="divide-y divide-border">
            {records.map((record) => <li key={record.id} className="py-1.5">
              <details>
                <summary className="min-h-8 cursor-pointer break-words text-sm">{record.label} <span className="text-xs capitalize text-muted-foreground">· {record.type}</span></summary>
                <p className="whitespace-pre-wrap break-words pb-2 text-sm text-muted-foreground">{record.excerpt}</p>
              </details>
            </li>)}
          </ul>
          {demo ? <p className="text-xs text-muted-foreground">This demo previews matching records without sending them to AI.</p>
            : !answer && <Button type="button" disabled={Boolean(busy)} onClick={() => void run('answer')}>{busy === 'answer' ? 'Answering…' : 'Ask Noesis'}</Button>}
        </section>
      ) : <p className="text-sm text-muted-foreground" role="status">No matching records. Try a title or a more specific topic, or choose records yourself in Context Desk.</p>)}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {answer && <section className="space-y-2 border-t border-border pt-4 break-words" aria-label="Answer" aria-live="polite">
        <h3 className="text-sm font-semibold">Noesis’s answer</h3>
        <ContextualAiDocument content={answer} />
      </section>}
    </div>
  );
}
