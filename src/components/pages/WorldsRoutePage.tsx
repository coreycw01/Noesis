'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { LabeledField } from '@/components/shared/LabeledField';
import { PageHeader } from '@/components/shared/PageHeader';
import { WorkspaceTabs } from '@/components/shared/WorkspaceTabs';
import { Commonwealth } from '@/components/Worlds/Commonwealth';
import { WorldScenarioExamples } from '@/components/Worlds/WorldScenarioExamples';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { requestDemoProduct, type DemoWorldDecision } from '@/lib/demo-product-client';
import { commitDemoChanges, readDemoSession } from '@/lib/demo-session';
import { viewToPath } from '@/lib/noesis-routes';
import { worldDecisionInput } from '@/lib/product-records';
import { worldScenario } from '@/lib/worlds';

type Action = keyof typeof worldScenario.actions;
const choices = Object.entries(worldScenario.actions) as Array<[Action, { label: string }]>;
const decisionId = `demo-${worldScenario.id}`;

export function WorldsRoutePage({ uid, offline, reviewMode }: { uid: string; offline: boolean; reviewMode: boolean }) {
  const [decision, setDecision] = useState<DemoWorldDecision | null>(null);
  const [action, setAction] = useState<Action | ''>('');
  const [rationale, setRationale] = useState('');
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [world, setWorld] = useState<'commonwealth' | 'scenario' | 'examples'>('commonwealth');

  useEffect(() => {
    const controller = new AbortController();
    async function loadDecision() {
      try {
        const saved = offline
          ? readDemoSession(uid).worldDecisions.find(({ id }) => id === decisionId)
          : await requestDemoProduct<DemoWorldDecision | null>(`worlds/?id=${decisionId}`, { signal: controller.signal, missing: 'return-null' });
        if (controller.signal.aborted) return;
        if (saved) {
          setDecision(saved);
          setAction(saved.action);
          setRationale(saved.rationale);
        }
        setLoaded(true);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'The saved decision could not be opened.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadDecision();
    return () => controller.abort();
  }, [offline, uid]);

  async function saveDecision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const parsed = worldDecisionInput.safeParse({ id: decisionId, expectedRevision: decision?.recordRevision ?? null, action, rationale });
    if (!parsed.success) {
      setError('Choose an action and enter your reasoning.');
      return;
    }
    setSaving(true);
    try {
      if (offline) {
        const current = readDemoSession(uid).worldDecisions.find(({ id }) => id === decisionId);
        if ((current?.recordRevision ?? null) !== parsed.data.expectedRevision) throw new Error('Your decision changed. Reopen the page and try again.');
        const now = new Date().toISOString();
        const draft: DemoWorldDecision = {
          id: decisionId, action: parsed.data.action, rationale: parsed.data.rationale, scenarioId: worldScenario.id,
          result: worldScenario.actions[parsed.data.action], recordRevision: (current?.recordRevision ?? 0) + 1,
          dateCreated: current?.dateCreated ?? now, dateUpdated: now,
        };
        commitDemoChanges(uid, [{ path: `users/${uid}/worldDecisions/${decisionId}`, operation: 'set', data: draft }]);
        setDecision(draft);
      } else {
        setDecision(await requestDemoProduct<DemoWorldDecision>('worlds/', { method: 'PUT', body: parsed.data }));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The decision could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="noesis-page noesis-gutter">
      <PageHeader title="Worlds" description="Change the conditions of a small world and watch what follows." />
      <WorkspaceTabs value={world} label="Worlds" variant="segmented"
        onChange={(value) => setWorld(value === 'scenario' || value === 'examples' ? value : 'commonwealth')}
        items={[{ id: 'commonwealth', label: 'The Commonwealth' }, { id: 'scenario', label: 'Honesty and loyalty' }, { id: 'examples', label: 'Examples & template' }]} />
      {world === 'commonwealth' ? <div className="pb-10 pt-4"><Commonwealth /></div> : world === 'examples' ? <WorldScenarioExamples /> :
      <div className="grid gap-5 pb-10 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:items-start">
        <Card className="space-y-5 p-6">
          <p className="text-xs uppercase tracking-wide text-[hsl(var(--stage-examine))]">A fictional scenario</p>
          <h2 className="font-headline text-2xl font-semibold italic">{worldScenario.title}</h2>
          <p className="max-w-[62ch] text-lg leading-relaxed">{worldScenario.situation}</p>
          <p className="text-sm text-muted-foreground">Values in tension · {worldScenario.values.join(' and ')}</p>
          <div className="rounded-xl border border-border p-4">
            <h3 className="text-xs uppercase tracking-wide text-muted-foreground">What you are taking as given</h3>
            <ul className="ml-5 mt-2 list-disc space-y-1.5 text-sm text-muted-foreground">
              {worldScenario.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}
            </ul>
          </div>
          {decision && (
            <section className="space-y-3 rounded-xl border border-[hsl(var(--stage-examine))] p-4" aria-live="polite">
              <h3 className="text-xs uppercase tracking-wide text-[hsl(var(--stage-examine))]">Saved decision</h3>
              <p className="font-medium">{decision.result.label}</p>
              <p className="max-w-[62ch] whitespace-pre-wrap text-sm text-muted-foreground [overflow-wrap:anywhere]"><span className="font-medium text-foreground">Your reasoning: </span>{decision.rationale}</p>
              <p className="text-xs text-muted-foreground">The scenario is fiction. Nothing here is scored or added to your Positions.</p>
            </section>
          )}
          <Link href={viewToPath('profile', { reviewMode })} className="inline-flex min-h-11 items-center text-sm underline">Back to Profile</Link>
        </Card>

        <Card className="space-y-4 p-6 lg:sticky lg:top-4">
          {loading && <p role="status">Opening the scenario…</p>}
          {loaded && (
            <form className="space-y-4" onSubmit={saveDecision}>
              <fieldset disabled={saving} className="space-y-3">
                <legend className="mb-2 font-headline text-xl font-semibold italic">What would you do?</legend>
                {choices.map(([value, choice]) => (
                  <label key={value}
                    className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border p-4 transition hover:border-foreground/30 has-[:checked]:border-[hsl(var(--stage-examine))] has-[:checked]:bg-muted">
                    <input type="radio" name="world-action" value={value} checked={action === value} onChange={() => setAction(value)} required className="accent-[hsl(var(--stage-examine))]" />
                    <span className="text-sm">{choice.label}</span>
                  </label>
                ))}
                {action && (
                  <section aria-live="polite" className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
                    <h3 className="text-xs uppercase tracking-wide text-muted-foreground">One possible consequence</h3>
                    <p className="text-sm leading-relaxed">{worldScenario.actions[action].consequence}</p>
                  </section>
                )}
                <LabeledField label="Why would you choose this?">
                  <Textarea rows={5} value={rationale} onChange={(event) => setRationale(event.target.value)} maxLength={5000} required />
                </LabeledField>
                <Button type="submit">{saving ? 'Saving…' : decision ? 'Update decision' : 'Save decision'}</Button>
                <p className="text-xs text-muted-foreground">Your reasoning is the record. Change your choice to see where another one could lead.</p>
              </fieldset>
            </form>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </Card>
      </div>}
    </div>
  );
}
