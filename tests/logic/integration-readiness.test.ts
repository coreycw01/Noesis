import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReadiness, type ProbeResult, type ReadinessProbes, type ReadinessReport } from '../../src/lib/integrations/readiness';

/**
 * The Connections screen promises that nothing is simulated, so these cases
 * pin the properties that promise depends on: a capability's state follows the
 * environment and the probes rather than a constant, a set credential is never
 * reported as a working one, and no credential value reaches the report.
 */

function env(values: Record<string, string>) {
  return (name: string) => values[name];
}

function probesThat(results: Partial<Record<keyof ReadinessProbes, ProbeResult>>): ReadinessProbes {
  const fallback: ProbeResult = { ok: true };
  const calls: Array<keyof ReadinessProbes> = [];
  const probe = (key: keyof ReadinessProbes) => () => {
    calls.push(key);
    return Promise.resolve(results[key] ?? fallback);
  };
  return Object.assign(
    { tmdb: probe('tmdb'), youtube: probe('youtube'), gemini: probe('gemini'), storageBucket: probe('storageBucket') },
    { calls },
  );
}

function capability(report: ReadinessReport, key: string) {
  const found = report.capabilities.find((entry) => entry.key === key);
  assert.ok(found, `expected a ${key} capability`);
  return found;
}

const EVERY_CREDENTIAL = {
  GEMINI_API_KEY: 'gemini-secret-value',
  GEMINI_MODEL: 'gemini-2.5-flash',
  TMDB_API_KEY: 'tmdb-secret-value',
  YOUTUBE_API_KEY: 'youtube-secret-value',
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: 'bucket-name-value',
};

test('a missing credential is reported as not configured, not as ready', async () => {
  const report = await buildReadiness(env({}), null);
  assert.equal(capability(report, 'assistedThinking').state, 'not_configured');
  assert.equal(capability(report, 'cloudStorage').state, 'not_configured');
  assert.ok(capability(report, 'assistedThinking').blockers.length > 0);
});

test('source metadata is partly ready when only the keyless providers work', async () => {
  const metadata = capability(await buildReadiness(env({}), null), 'sourceMetadata');
  assert.equal(metadata.state, 'partial');
  const blockers = metadata.blockers.join(' ');
  assert.match(blockers, /TMDB/);
  assert.match(blockers, /YOUTUBE_API_KEY/);
});

test('source metadata is ready once both keyed providers have credentials', async () => {
  const metadata = capability(
    await buildReadiness(env({ TMDB_API_KEY: 'x', YOUTUBE_API_KEY: 'y' }), null),
    'sourceMetadata',
  );
  assert.equal(metadata.state, 'ready');
  assert.deepEqual(metadata.blockers, []);
});

test('either TMDB credential satisfies TMDB on its own', async () => {
  for (const name of ['TMDB_API_KEY', 'TMDB_READ_ACCESS_TOKEN']) {
    const metadata = capability(
      await buildReadiness(env({ [name]: 'x', YOUTUBE_API_KEY: 'y' }), null),
      'sourceMetadata',
    );
    assert.equal(metadata.providers.find((provider) => provider.key === 'tmdb')?.configured, true, name);
  }
});

test('whitespace is not a credential', async () => {
  const report = await buildReadiness(env({ GEMINI_API_KEY: '   ' }), null);
  assert.equal(capability(report, 'assistedThinking').state, 'not_configured');
});

test('capabilities with no implementation say so and claim no providers', async () => {
  const report = await buildReadiness(env(EVERY_CREDENTIAL), null);
  for (const key of ['externalDocuments', 'calendarReminders', 'browserCapture', 'transcription']) {
    const entry = capability(report, key);
    assert.equal(entry.state, 'not_implemented', key);
    assert.deepEqual(entry.providers, [], key);
    assert.ok(entry.blockers.length > 0, key);
  }
});

test('presence alone never counts as a successful probe', async () => {
  const report = await buildReadiness(env(EVERY_CREDENTIAL), null);
  assert.equal(report.probed, false);
  for (const entry of report.capabilities) {
    for (const provider of entry.providers) assert.equal(provider.probe, undefined);
  }
});

test('a configured credential the provider rejects is not ready', async () => {
  const probes = probesThat({ gemini: { ok: false, reason: 'the credential was rejected (401).' } });
  const report = await buildReadiness(env(EVERY_CREDENTIAL), probes);
  const ai = capability(report, 'assistedThinking');
  assert.equal(report.probed, true);
  assert.equal(ai.state, 'not_configured');
  assert.equal(ai.providers[0].probe?.ok, false);
  assert.match(ai.blockers.join(' '), /rejected \(401\)/);
});

test('one failing provider out of several leaves the capability partly ready', async () => {
  const probes = probesThat({ youtube: { ok: false, reason: 'the provider answered 400.' } });
  const metadata = capability(await buildReadiness(env(EVERY_CREDENTIAL), probes), 'sourceMetadata');
  assert.equal(metadata.state, 'partial');
  assert.equal(metadata.providers.find((provider) => provider.key === 'tmdb')?.probe?.ok, true);
  assert.equal(metadata.providers.find((provider) => provider.key === 'youtube')?.probe?.ok, false);
});

test('every probe answering makes the capability ready', async () => {
  const report = await buildReadiness(env(EVERY_CREDENTIAL), probesThat({}));
  assert.equal(capability(report, 'assistedThinking').state, 'ready');
  assert.equal(capability(report, 'sourceMetadata').state, 'ready');
  assert.equal(capability(report, 'cloudStorage').state, 'ready');
});

test('an unconfigured provider is never probed', async () => {
  const probes = probesThat({});
  await buildReadiness(env({ TMDB_API_KEY: 'x' }), probes);
  const calls = (probes as unknown as { calls: string[] }).calls;
  assert.deepEqual(calls, ['tmdb']);
});

test('no credential value appears anywhere in the report', async () => {
  const serialized = JSON.stringify(await buildReadiness(env(EVERY_CREDENTIAL), probesThat({})));
  for (const [name, value] of Object.entries(EVERY_CREDENTIAL)) {
    if (name === 'GEMINI_MODEL') continue; // The pinned model is not a secret and is shown deliberately.
    assert.ok(!serialized.includes(value), `${name} leaked into the report`);
  }
});
