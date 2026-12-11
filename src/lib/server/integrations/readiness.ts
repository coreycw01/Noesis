import 'server-only';

import { adminWorkspaceBucket } from '../firebase-admin';
import {
  buildReadiness,
  type ProbeResult,
  type ReadinessProbes,
  type ReadinessReport,
} from '../../integrations/readiness';

/**
 * The real environment and the real probes behind the readiness report.
 *
 * Every decision lives in `src/lib/integrations/readiness.ts`, which has no
 * access to the environment or the network; this module supplies both. Only a
 * boolean about each credential crosses that boundary, so no value or fragment
 * of a value can reach the report, the response, or a log.
 *
 * Probes are read-only and write nothing to any provider.
 */

export type {
  ReadinessState,
  ProviderReadiness,
  CapabilityReadiness,
  ReadinessReport,
} from '../../integrations/readiness';

const PROBE_TIMEOUT_MS = 8_000;

/** A probe failure is reported, never thrown: one dead provider is not an outage. */
async function probeJson(url: string, init?: RequestInit): Promise<ProbeResult> {
  try {
    const response = await fetch(url, {
      ...init,
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      headers: { accept: 'application/json', ...(init?.headers || {}) },
    });
    if (response.ok) return { ok: true };
    if (response.status === 401 || response.status === 403) {
      return { ok: false, reason: `the credential was rejected (${response.status}).` };
    }
    if (response.status === 429) {
      return { ok: false, reason: 'the provider is rate limiting this key right now.' };
    }
    return { ok: false, reason: `the provider answered ${response.status}.` };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error && error.name === 'TimeoutError'
        ? `the provider did not answer within ${PROBE_TIMEOUT_MS / 1000}s.`
        : 'the provider could not be reached from the server.',
    };
  }
}

const probes: ReadinessProbes = {
  tmdb() {
    const bearer = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
    if (bearer) {
      return probeJson('https://api.themoviedb.org/3/configuration', {
        headers: { authorization: `Bearer ${bearer}` },
      });
    }
    const key = process.env.TMDB_API_KEY?.trim();
    if (!key) return Promise.resolve({ ok: false, reason: 'no TMDB credential is configured.' });
    return probeJson(`https://api.themoviedb.org/3/configuration?api_key=${encodeURIComponent(key)}`);
  },

  youtube() {
    const key = process.env.YOUTUBE_API_KEY?.trim();
    if (!key) return Promise.resolve({ ok: false, reason: 'no YouTube credential is configured.' });
    // i18nLanguages is the cheapest authenticated read on the Data API.
    return probeJson(
      `https://www.googleapis.com/youtube/v3/i18nLanguages?part=snippet&key=${encodeURIComponent(key)}`,
    );
  },

  gemini() {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) return Promise.resolve({ ok: false, reason: 'no Gemini credential is configured.' });
    return probeJson(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
    );
  },

  /**
   * Asks Cloud Storage whether the configured bucket exists. This needs
   * application-default credentials, which App Hosting has and a local shell
   * usually does not, so a credential failure is reported as itself rather
   * than as a missing bucket.
   */
  async storageBucket() {
    try {
      const [exists] = await adminWorkspaceBucket().exists();
      return exists
        ? { ok: true }
        : { ok: false, reason: 'the configured bucket does not exist or is not visible to this backend.' };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: `the bucket could not be read: ${message.slice(0, 200)}` };
    }
  },
};

export function integrationReadiness(options: { probe?: boolean } = {}): Promise<ReadinessReport> {
  return buildReadiness((name) => process.env[name], options.probe === true ? probes : null);
}
