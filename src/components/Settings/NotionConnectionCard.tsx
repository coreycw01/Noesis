'use client';

import { useCallback, useState } from 'react';
import { Network, RefreshCw, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { authenticatedFetch } from '@/lib/authenticated-fetch';
import { noesisUserError } from '@/lib/user-facing-errors';

/**
 * Live status of the Notion knowledge-layer connection.
 *
 * Reads /api/notion/connection, which is read-only: it authenticates, resolves
 * the workspace and validates each database's schema without writing anything.
 * Nothing here receives or displays the token.
 */

interface SchemaValidation {
  key: string;
  dataSourceId: string;
  ok: boolean;
  missing: string[];
  wrongType: Array<{ property: string; expected: string; actual: string }>;
  missingOptions: Array<{ property: string; options: string[] }>;
}

interface ConnectionReport {
  configured: boolean;
  authenticated: boolean;
  integrationName?: string;
  workspaceName?: string;
  dataSources: SchemaValidation[];
  unreachable: Array<{ key: string; dataSourceId: string; reason: string }>;
  ok: boolean;
  error?: string;
}

type State =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'done'; report: ConnectionReport }
  | { status: 'failed'; message: string };

const COLLECTION_LABELS: Record<string, string> = {
  concepts: 'Concepts',
  inquiries: 'Inquiries',
  positions: 'Positions',
  practices: 'Practices',
  evolution: 'Evolution',
  attention: 'Attention Center',
};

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
 * An unconfigured deployment is the intended default, not a fault, so it reads
 * as neutral. The warning tone is kept for a connection that is configured and
 * does not work, which is the only state that asks something of the reader.
 */
function notionPill(report: ConnectionReport): { tone: 'ok' | 'warn' | 'idle'; children: React.ReactNode } {
  if (!report.configured) return { tone: 'idle', children: 'Not configured' };
  if (report.ok) return { tone: 'ok', children: 'Connected' };
  return { tone: 'warn', children: 'Needs attention' };
}

export function NotionConnectionCard() {
  const [state, setState] = useState<State>({ status: 'idle' });

  const check = useCallback(async () => {
    setState({ status: 'checking' });
    try {
      const response = await authenticatedFetch('/api/notion/connection');
      const body = await response.json().catch(() => ({}));
      if (body?.result) {
        setState({ status: 'done', report: body.result as ConnectionReport });
        return;
      }
      setState({ status: 'failed', message: body?.error || 'The connection could not be checked.' });
    } catch (error) {
      setState({ status: 'failed', message: noesisUserError(error, 'The connection could not be checked.') });
    }
  }, []);

  const report = state.status === 'done' ? state.report : null;

  return (
    <div className="rounded-2xl border border-border bg-background/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-headline text-lg font-semibold italic text-foreground">
          <Network className="size-4 text-accent" />
          Notion knowledge workspace
        </div>
        {report ? <StatusPill {...notionPill(report)} /> : <StatusPill tone="idle">Not checked</StatusPill>}
      </div>

      <p className="mt-3 text-sm leading-6 text-muted-foreground">
        Concepts, Inquiries, Positions, Practices and Evolution can be mirrored to a connected Notion
        workspace. The token is held server-side and is never sent to this page.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={check} disabled={state.status === 'checking'}>
          <RefreshCw className={`size-4 ${state.status === 'checking' ? 'animate-spin' : ''}`} />
          {state.status === 'checking' ? 'Checking…' : 'Test connection'}
        </Button>
        {report?.workspaceName ? (
          <span className="text-xs leading-5 text-muted-foreground">
            {report.integrationName ? `${report.integrationName} · ` : ''}{report.workspaceName}
          </span>
        ) : null}
      </div>

      {state.status === 'failed' ? (
        <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm leading-6 text-foreground">
          {state.message}
        </p>
      ) : null}

      {report && !report.configured ? (
        <p className="mt-4 rounded-xl border border-border bg-card p-3 text-sm leading-6 text-muted-foreground">
          No Notion token is configured on the server, so nothing is connected. This is the expected
          state until the deployment holds one.
        </p>
      ) : null}

      {report?.error ? (
        <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm leading-6 text-foreground">
          {report.error}
        </p>
      ) : null}

      {report && report.configured && (report.dataSources.length > 0 || report.unreachable.length > 0) ? (
        <div className="mt-4 space-y-2">
          {report.dataSources.map((source) => (
            <div key={source.key} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-card p-3">
              <div>
                <div className="text-sm font-medium text-foreground">{COLLECTION_LABELS[source.key] || source.key}</div>
                {source.ok ? null : (
                  <ul className="mt-1 list-disc pl-4 text-xs leading-5 text-muted-foreground">
                    {source.missing.length ? <li>Missing properties: {source.missing.join(', ')}</li> : null}
                    {source.wrongType.map((entry) => (
                      <li key={entry.property}>{entry.property}: expected {entry.expected}, found {entry.actual}</li>
                    ))}
                    {source.missingOptions.map((entry) => (
                      <li key={entry.property}>{entry.property}: missing {entry.options.join(', ')}</li>
                    ))}
                  </ul>
                )}
              </div>
              <StatusPill tone={source.ok ? 'ok' : 'warn'}>{source.ok ? 'Schema matches' : 'Schema drift'}</StatusPill>
            </div>
          ))}

          {report.unreachable.map((entry) => (
            <div key={entry.key} className="rounded-xl border border-destructive/40 bg-destructive/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-medium text-foreground">{COLLECTION_LABELS[entry.key] || entry.key}</div>
                <StatusPill tone="warn">Not shared</StatusPill>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{entry.reason}</p>
            </div>
          ))}
        </div>
      ) : null}

      {report && !report.ok && report.unreachable.length > 0 ? (
        <p className="mt-4 rounded-xl border border-border bg-card p-3 text-sm leading-6 text-muted-foreground">
          Open the <span className="font-medium text-foreground">Noesis — Workspace</span> page in Notion,
          then <span className="font-code">•••</span> → Connections, and add the integration. The databases
          and the profile page inherit the share.
        </p>
      ) : null}

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-card p-3">
        <Shield className="mt-0.5 size-4 shrink-0 text-accent" />
        <p className="text-xs leading-5 text-muted-foreground">
          Your philosophical profile is never changed by synchronization. A change to it requires a
          proposal you approve, and the approval has to match the exact wording and the profile it was
          written against.
        </p>
      </div>
    </div>
  );
}
