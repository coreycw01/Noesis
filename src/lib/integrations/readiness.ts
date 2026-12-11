/**
 * Readiness of the external systems the Connections screen names.
 *
 * The decisions live here, with no access to the environment or the network of
 * their own: the environment arrives as a lookup and each live check as an
 * injected probe. `src/lib/server/integrations/readiness.ts` supplies the real
 * ones. That split exists so this logic can be tested — `server-only` modules
 * cannot be loaded outside the Next runtime — and so the rule that no
 * credential value may leave the server is enforced in one readable place: the
 * only thing this module learns about a credential is whether it is present.
 *
 * The Connections card promises that nothing is "simulated with fake
 * switches", so no state here is a constant. A capability with no
 * implementation behind it reports `not_implemented` and names what is
 * missing, rather than borrowing the vocabulary of a connection that could be
 * switched on.
 */

export type ReadinessState =
  | 'ready'
  | 'partial'
  | 'not_configured'
  | 'not_implemented'
  | 'unknown';

export interface ProbeResult {
  ok: boolean;
  reason?: string;
}

export interface ProviderReadiness {
  key: string;
  label: string;
  /** Environment variable this provider needs, or null when it needs none. */
  credential: string | null;
  configured: boolean;
  probe?: ProbeResult;
}

export interface CapabilityReadiness {
  key: string;
  label: string;
  state: ReadinessState;
  summary: string;
  providers: ProviderReadiness[];
  blockers: string[];
}

export interface ReadinessReport {
  probed: boolean;
  capabilities: CapabilityReadiness[];
}

/** Read-only checks against a live provider. Each is called at most once. */
export interface ReadinessProbes {
  tmdb(): Promise<ProbeResult>;
  youtube(): Promise<ProbeResult>;
  gemini(): Promise<ProbeResult>;
  storageBucket(): Promise<ProbeResult>;
}

export type EnvLookup = (name: string) => string | undefined;

function present(env: EnvLookup, name: string) {
  return Boolean(env(name)?.trim());
}

/**
 * A provider is usable when it needs no credential, or has the one it needs
 * and — where a probe ran — answered it. A probe outranks presence, because a
 * credential that is set and one that works are different claims.
 */
function usable(provider: ProviderReadiness) {
  if (provider.credential !== null && !provider.configured) return false;
  if (provider.probe) return provider.probe.ok;
  return true;
}

/**
 * State follows how much of the capability actually works. `not_configured` is
 * reserved for nothing working at all: a capability that still resolves books
 * and papers without a credential is partly ready even with every key absent,
 * and saying otherwise would overstate the breakage.
 */
function capabilityState(providers: ProviderReadiness[]): ReadinessState {
  if (providers.length === 0) return 'not_implemented';
  const working = providers.filter(usable).length;
  if (working === 0) return 'not_configured';
  return working < providers.length ? 'partial' : 'ready';
}

function missingCredentialBlockers(providers: ProviderReadiness[]) {
  return providers
    .filter((provider) => provider.credential !== null && !provider.configured)
    .map((provider) => `${provider.label} needs ${provider.credential} in the server environment.`);
}

function probeBlockers(providers: ProviderReadiness[]) {
  return providers
    .filter((provider) => provider.probe && !provider.probe.ok)
    .map((provider) => `${provider.label}: ${provider.probe!.reason || 'the check failed.'}`);
}

function keyless(key: string, label: string): ProviderReadiness {
  return { key, label, credential: null, configured: true };
}

async function sourceMetadata(env: EnvLookup, probes: ReadinessProbes | null): Promise<CapabilityReadiness> {
  const tmdb: ProviderReadiness = {
    key: 'tmdb',
    label: 'Film and television — TMDB',
    credential: 'TMDB_READ_ACCESS_TOKEN or TMDB_API_KEY',
    configured: present(env, 'TMDB_READ_ACCESS_TOKEN') || present(env, 'TMDB_API_KEY'),
  };
  const youtube: ProviderReadiness = {
    key: 'youtube',
    label: 'Video — YouTube Data API',
    credential: 'YOUTUBE_API_KEY',
    configured: present(env, 'YOUTUBE_API_KEY'),
  };

  const providers: ProviderReadiness[] = [
    keyless('googleBooks', 'Books — Google Books, Open Library fallback'),
    keyless('openAlex', 'Papers — OpenAlex'),
    keyless('crossref', 'Articles — Crossref'),
    keyless('itunes', 'Podcasts and audiobooks — iTunes Search'),
    keyless('internetArchive', 'Internet Archive'),
    keyless('oembed', 'URL metadata — oEmbed and page parsing'),
    tmdb,
    youtube,
  ];

  if (probes) {
    const [tmdbResult, youtubeResult] = await Promise.all([
      tmdb.configured ? probes.tmdb() : Promise.resolve(undefined),
      youtube.configured ? probes.youtube() : Promise.resolve(undefined),
    ]);
    if (tmdbResult) tmdb.probe = tmdbResult;
    if (youtubeResult) youtube.probe = youtubeResult;
  }

  return {
    key: 'sourceMetadata',
    label: 'Source metadata providers',
    state: capabilityState(providers),
    summary:
      'Books, papers, articles and URLs resolve without a credential. Film and video need keys; '
      + 'manual entry stays the fallback for every type.',
    providers,
    blockers: [...missingCredentialBlockers(providers), ...probeBlockers(providers)],
  };
}

async function cloudStorage(env: EnvLookup, probes: ReadinessProbes | null): Promise<CapabilityReadiness> {
  const provider: ProviderReadiness = {
    key: 'firebaseStorage',
    label: 'Firebase Cloud Storage',
    credential: 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
    configured: present(env, 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET'),
  };
  if (probes && provider.configured) provider.probe = await probes.storageBucket();

  const blockers = provider.configured
    ? probeBlockers([provider])
    : ['No bucket is configured, so private asset uploads have nowhere to go.'];

  return {
    key: 'cloudStorage',
    label: 'Cloud storage',
    state: capabilityState([provider]),
    summary:
      'Drawings, page photos and draft images upload to per-user paths under storage.rules, '
      + 'which restricts every object to its owning account.',
    providers: [provider],
    blockers,
  };
}

async function assistedThinking(env: EnvLookup, probes: ReadinessProbes | null): Promise<CapabilityReadiness> {
  const provider: ProviderReadiness = {
    key: 'gemini',
    label: `Gemini — ${env('GEMINI_MODEL')?.trim() || 'model not pinned'}`,
    credential: 'GEMINI_API_KEY',
    configured: present(env, 'GEMINI_API_KEY'),
  };
  if (probes && provider.configured) provider.probe = await probes.gemini();

  const blockers = provider.configured
    ? probeBlockers([provider])
    : ['Contextual AI, markup cleanup and document import all return an error without GEMINI_API_KEY.'];

  return {
    key: 'assistedThinking',
    label: 'Language model provider',
    state: capabilityState([provider]),
    summary: 'Contextual AI, markup cleanup, and document import call this provider server-side.',
    providers: [provider],
    blockers,
  };
}

/**
 * Capabilities with no implementation. Listed so the screen stays honest about
 * the gap, with each blocker naming what is actually absent from the codebase.
 */
function unimplemented(): CapabilityReadiness[] {
  return [
    {
      key: 'externalDocuments',
      label: 'External documents',
      state: 'not_implemented',
      summary: 'Works can store an external document link and a sync status, and that status is set by hand.',
      providers: [],
      blockers: [
        'No OAuth client exists for Google Docs or any other document host, so a private document cannot be read.',
        'Nothing polls or receives a change notification, so a stored link never updates itself.',
      ],
    },
    {
      key: 'calendarReminders',
      label: 'Calendar and reminders',
      state: 'not_implemented',
      summary: 'Practice schedules, goal reviews and inquiry prompts are computed and shown inside Noesis only.',
      providers: [],
      blockers: [
        'No calendar provider is integrated; the date handling in the app is local arithmetic, not a calendar API.',
        'There is no notification transport — no push credential, no mail sender, no scheduled server task — so nothing can reach you outside an open tab.',
      ],
    },
    {
      key: 'browserCapture',
      label: 'Browser capture',
      state: 'not_implemented',
      summary: 'A source can be added from a URL, which the server fetches and parses once.',
      providers: [],
      blockers: [
        'No extension, bookmarklet or share target exists, so a page can only be captured by pasting its URL.',
        'A page behind a login cannot be captured at all, because the server fetches it unauthenticated.',
      ],
    },
    {
      // Browser dictation is deliberately not counted here: it runs in the
      // client, so only the client can report whether it works, and it
      // transcribes live speech rather than a stored recording.
      key: 'transcription',
      label: 'Transcription provider',
      state: 'not_implemented',
      summary: 'Stored recordings have no transcription path on the server.',
      providers: [],
      blockers: [
        'No transcription provider is integrated, so an uploaded or recorded audio file is stored without a transcript.',
      ],
    },
  ];
}

export async function buildReadiness(
  env: EnvLookup,
  probes: ReadinessProbes | null,
): Promise<ReadinessReport> {
  const [ai, metadata, storage] = await Promise.all([
    assistedThinking(env, probes),
    sourceMetadata(env, probes),
    cloudStorage(env, probes),
  ]);

  return {
    probed: Boolean(probes),
    capabilities: [ai, metadata, storage, ...unimplemented()],
  };
}
