'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authenticatedFetch } from '@/lib/authenticated-fetch';
import { noesisUserError } from '@/lib/user-facing-errors';
// The readiness shapes, shared with the server module that fills them in. This
// import carries types only; the decision logic never runs in the browser.
import type {
  CapabilityReadiness,
  ReadinessReport,
  ReadinessState,
} from '@/lib/integrations/readiness';

/**
 * Readiness of every external system except Notion, which has its own card.
 *
 * Reads /api/integrations/readiness, which is read-only. Presence of each
 * credential is established on the server and arrives here as a boolean; no
 * credential or fragment of one is ever sent to this page. "Run live checks"
 * asks the server to call each configured provider once, which is the only way
 * to distinguish a credential that is set from one that works.
 *
 * Browser capabilities are added here rather than on the server, because only
 * the browser can report them.
 */

type State =
  | { status: 'loading' }
  | { status: 'ready'; report: ReadinessReport }
  | { status: 'failed'; message: string };

const STATE_LABEL: Record<ReadinessState, string> = {
  ready: 'Ready',
  partial: 'Partly ready',
  not_configured: 'Not configured',
  not_implemented: 'Not built',
  unknown: 'Unknown',
};

function stateTone(state: ReadinessState): 'ok' | 'warn' | 'idle' {
  if (state === 'ready') return 'ok';
  if (state === 'partial' || state === 'not_configured') return 'warn';
  return 'idle';
}

function StatusPill({ tone, children }: { tone: 'ok' | 'warn' | 'idle'; children: React.ReactNode }) {
  const toneClass = tone === 'ok'
    ? 'border-accent/40 bg-accent/10 text-foreground'
    : tone === 'warn'
      ? 'border-destructive/40 bg-destructive/10 text-foreground'
      : 'border-border bg-card text-muted-foreground';
  return (
    <span className={`rounded-full border px-2.5 py-1 noesis-eyebrow noesis-eyebrow--sm ${toneClass}`}>
      {children}
    </span>
  );
}

/**
 * Live speech recognition, which is a real capability of some browsers and of
 * no server. Reported separately so "no transcription provider" is not read as
 * "dictation does not work".
 */
function browserDictation(): CapabilityReadiness {
  const supported = typeof window !== 'undefined'
    && Boolean(
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition,
    );
  return {
    key: 'browserDictation',
    label: 'Browser dictation',
    state: supported ? 'ready' : 'not_configured',
    summary: 'Dictation beside a writing surface uses this browser\'s own speech recognition. Nothing is uploaded.',
    providers: [{
      key: 'webSpeech',
      label: 'Web Speech API in this browser',
      credential: null,
      configured: supported,
    }],
    blockers: supported
      ? []
      : ['This browser exposes no Web Speech API, so the dictation control cannot start here. It works in current Chrome and Safari.'],
  };
}

function CapabilityCard({ capability }: { capability: CapabilityReadiness }) {
  const keyed = capability.providers.filter((provider) => provider.credential !== null);
  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-headline text-lg font-semibold italic text-foreground">{capability.label}</div>
        <StatusPill tone={stateTone(capability.state)}>{STATE_LABEL[capability.state]}</StatusPill>
      </div>

      <p className="mt-3 text-sm leading-6 text-muted-foreground">{capability.summary}</p>

      {keyed.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {keyed.map((provider) => {
            const tone = provider.probe
              ? (provider.probe.ok ? 'ok' : 'warn')
              : (provider.configured ? 'idle' : 'warn');
            const label = provider.probe
              ? (provider.probe.ok ? 'Answered' : 'Failed')
              : (provider.configured ? 'Credential set' : 'No credential');
            return (
              <li key={provider.key} className="flex flex-wrap items-center justify-between gap-2 text-xs leading-5">
                <span className="text-muted-foreground">{provider.label}</span>
                <StatusPill tone={tone}>{label}</StatusPill>
              </li>
            );
          })}
        </ul>
      ) : null}

      {capability.blockers.length > 0 ? (
        <ul className="mt-3 list-disc space-y-1 pl-4 text-xs leading-5 text-muted-foreground">
          {capability.blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * The Works setting only decides whether Noesis offers to store an external
 * link. It is not a connection, so it is shown as a note on the capability
 * rather than as its status.
 */
function withWorksSetting(capability: CapabilityReadiness, enabled: boolean): CapabilityReadiness {
  if (capability.key !== 'externalDocuments') return capability;
  return {
    ...capability,
    blockers: [
      enabled
        ? 'External document links are enabled in Works defaults, so a link can be stored and its status set by hand.'
        : 'External document links are switched off in Works defaults, so no link is stored at all.',
      ...capability.blockers,
    ],
  };
}

export function IntegrationReadinessCards({ externalDocSyncEnabled }: { externalDocSyncEnabled: boolean }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [probing, setProbing] = useState(false);

  const load = useCallback(async (probe: boolean) => {
    if (probe) setProbing(true); else setState({ status: 'loading' });
    try {
      const response = await authenticatedFetch(`/api/integrations/readiness${probe ? '?probe=1' : ''}`);
      const body = await response.json().catch(() => ({}));
      if (body?.result) {
        setState({ status: 'ready', report: body.result as ReadinessReport });
      } else {
        setState({ status: 'failed', message: body?.error || 'Readiness could not be read.' });
      }
    } catch (error) {
      setState({ status: 'failed', message: noesisUserError(error, 'Readiness could not be read.') });
    } finally {
      setProbing(false);
    }
  }, []);

  useEffect(() => { void load(false); }, [load]);

  const report = state.status === 'ready' ? state.report : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-5 text-muted-foreground">
          {report?.probed
            ? 'Each configured provider was called once, read-only.'
            : 'Credentials are checked for presence. A live check calls each configured provider once.'}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => void load(true)} disabled={probing || state.status === 'loading'}>
          <RefreshCw className={`size-4 ${probing ? 'animate-spin' : ''}`} />
          {probing ? 'Checking…' : 'Run live checks'}
        </Button>
      </div>

      {state.status === 'failed' ? (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm leading-6 text-foreground">
          {state.message}
        </p>
      ) : null}

      {state.status === 'loading' ? (
        <p className="rounded-xl border border-border bg-card p-3 text-sm leading-6 text-muted-foreground">
          Reading readiness…
        </p>
      ) : null}

      {report ? (
        <div className="grid gap-4 md:grid-cols-2">
          {report.capabilities.map((capability) => (
            <CapabilityCard
              key={capability.key}
              capability={withWorksSetting(capability, externalDocSyncEnabled)}
            />
          ))}
          <CapabilityCard capability={browserDictation()} />
        </div>
      ) : null}
    </div>
  );
}
