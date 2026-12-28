import { ARTIFACT_TITLE_LIMIT, artifactRecordKey, prepareArtifactSave, type Artifact } from './artifacts';

/* Saving an Artifact when someone, or an earlier save whose reply was lost, got
   there first. Nothing is written over another version unless the person says so. */

export type StoredArtifact = Artifact & { recordRevision?: number };

const STALE = 'stale_record';
export const hasCode = (cause: unknown, code: string) => cause instanceof Error && (cause as Error & { code?: unknown }).code === code;

/** Whether `stored` is what saving `sent` leaves behind. What the server sets itself is not looked at. */
export function sameArtifactContent(sent: Artifact, stored: Artifact) {
  const told = ({ id, title, nodes, links, crescentMode, look }: Artifact) => JSON.stringify([
    id, title, crescentMode ?? '',
    nodes.map(({ record, position }) => [artifactRecordKey(record), position.x, position.y]),
    links.map((link) => [link.id, link.from, link.to, link.explanation]),
    Object.entries(look ?? {}).filter(([, value]) => value !== undefined).sort(([a], [b]) => a < b ? -1 : 1),
  ]);
  return told(prepareArtifactSave(sent, '')) === told(stored);
}

/**
 * Saves `draft`, and finds out what happened when the server holds another version.
 * `sent` is what was sent since the last save that was answered; this keeps it up to date.
 * A stored version that is one of those is the person's own, so the draft is saved over it.
 * Any other comes back as `latest`, or null when the Artifact was deleted, with nothing written.
 */
export async function saveArtifact({ draft, sent, save, reopen }: {
  draft: StoredArtifact;
  sent: StoredArtifact[];
  save: (artifact: StoredArtifact) => Promise<StoredArtifact>;
  /** The stored Artifact, or null when there is none. */
  reopen: (id: string) => Promise<StoredArtifact | null>;
}): Promise<{ saved: StoredArtifact } | { latest: StoredArtifact | null }> {
  const answered = (saved: StoredArtifact) => { sent.length = 0; return { saved }; };
  // One that cannot be saved must not join `sent`: every later comparison would fail on it.
  prepareArtifactSave(draft, '');
  let next = draft;
  for (let tries = 1; ; tries += 1) {
    sent.push(next);
    try {
      return answered(await save(next));
    } catch (cause) {
      if (!hasCode(cause, STALE)) throw cause;
    }
    let latest: StoredArtifact | null;
    try { latest = await reopen(next.id); } catch {
      throw new Error('The latest version could not be checked. Your changes are still here. Try again.');
    }
    if (!latest) return { latest };
    const stored = latest;
    if (sameArtifactContent(next, stored)) return answered(stored);
    if (tries > 1 || !sent.some((earlier) => sameArtifactContent(earlier, stored))) return { latest };
    next = { ...next, recordRevision: stored.recordRevision, dateCreated: stored.dateCreated };
  }
}

/** What to say when a save fails. A lost connection says nothing a person can use, so it is put in words. */
export function saveProblem(cause: unknown) {
  if (cause instanceof TypeError || cause instanceof SyntaxError) return 'The save could not be confirmed. Your changes are still here. Try again.';
  return cause instanceof Error && cause.message ? cause.message : 'Unable to save this Artifact.';
}

/** The same name when it is free, or the name with "(copy)" after it. */
export function copyName(title: string, taken: readonly string[]) {
  const plain = (value: string) => value.trim().toLowerCase();
  const used = new Set(taken.map(plain));
  if (!used.has(plain(title))) return title.trim();
  const base = title.trim().replace(/ \(copy(?: \d+)?\)$/, '');
  for (let count = 1; ; count += 1) {
    const ending = count === 1 ? ' (copy)' : ` (copy ${count})`;
    // A cut must not leave half of a character that takes two places.
    const name = base.slice(0, ARTIFACT_TITLE_LIMIT - ending.length).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + ending;
    if (!used.has(plain(name))) return name;
  }
}

/** The draft as an Artifact of its own, never saved before. `taken` are the names it must not repeat. */
export function artifactCopy({ title, nodes, links, crescentMode, look }: Artifact, id: string, taken: readonly string[]): StoredArtifact {
  return {
    id, title: copyName(title, taken), nodes, links, ...(crescentMode ? { crescentMode } : {}), ...(look ? { look } : {}),
    dateCreated: '', dateUpdated: '',
  };
}

/** The demo has no server, so it keeps the server's rule here. Its first Artifacts carry no revision: they count as 1. */
export function saveDemoArtifact(stored: StoredArtifact | undefined, draft: StoredArtifact, now: string): StoredArtifact {
  const held = stored ? stored.recordRevision ?? 1 : null;
  if (held !== (draft.dateCreated ? draft.recordRevision ?? 1 : null)) {
    throw Object.assign(new Error('This record changed. Open the latest version and try again.'), { code: STALE });
  }
  return { ...prepareArtifactSave(draft, now), recordRevision: (held ?? 0) + 1 };
}
