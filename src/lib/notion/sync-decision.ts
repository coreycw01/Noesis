/**
 * What to do with one record on one sync pass.
 *
 * Kept pure and separate from the engine because this is where silent data loss
 * would happen if it were wrong (acceptance test 10). A change on both sides is
 * a conflict to report, never a side to pick.
 */

import type { ConflictState, NotionLinkRecord } from './types';

export type SyncAction = 'create' | 'push' | 'pull' | 'conflict' | 'none' | 'resolve-pending';

export interface SyncDecision {
  action: SyncAction;
  reason: string;
  localChanged: boolean;
  remoteChanged: boolean;
}

export interface LocalState {
  contentHash: string;
  updatedAt: string;
}

export interface RemoteState {
  /** Notion's last_edited_time for the mapped page. */
  lastEditedTime: string;
  /** True when the page is archived or in the trash on Notion's side. */
  archived?: boolean;
  exists: boolean;
}

/**
 * `link` is absent for a record Noesis has never synced.
 *
 * A standing conflict is not re-decided: it stays until the user resolves it,
 * so a later pass cannot quietly overwrite the side they have not looked at.
 */
export function decideSync(input: {
  link?: NotionLinkRecord | null;
  local?: LocalState | null;
  remote?: RemoteState | null;
}): SyncDecision {
  const { link, local, remote } = input;

  if (link?.conflictState === 'conflict') {
    return {
      action: 'resolve-pending',
      reason: 'A conflicting edit is waiting for a decision.',
      localChanged: true,
      remoteChanged: true,
    };
  }

  if (!link) {
    if (!local) return { action: 'none', reason: 'Nothing to sync.', localChanged: false, remoteChanged: false };
    return { action: 'create', reason: 'This record has no Notion page yet.', localChanged: true, remoteChanged: false };
  }

  // The page was deleted or archived in Notion. Recreating it would undo a
  // deliberate removal, so this is surfaced rather than healed.
  if (remote && (!remote.exists || remote.archived)) {
    return {
      action: 'conflict',
      reason: 'The Notion page was archived or deleted. Noesis will not recreate it automatically.',
      localChanged: Boolean(local && local.contentHash !== link.syncedContentHash),
      remoteChanged: true,
    };
  }

  const localChanged = Boolean(local && local.contentHash !== link.syncedContentHash);
  const remoteChanged = Boolean(remote && remote.lastEditedTime !== link.syncedNotionEditedAt);

  if (localChanged && remoteChanged) {
    return {
      action: 'conflict',
      reason: 'This record changed in Noesis and in Notion since the last sync.',
      localChanged,
      remoteChanged,
    };
  }
  if (localChanged) {
    return { action: 'push', reason: 'Changed in Noesis.', localChanged, remoteChanged };
  }
  if (remoteChanged) {
    return { action: 'pull', reason: 'Changed in Notion.', localChanged, remoteChanged };
  }
  return { action: 'none', reason: 'Already in step.', localChanged, remoteChanged };
}

export function conflictStateFor(action: SyncAction): ConflictState {
  if (action === 'conflict' || action === 'resolve-pending') return 'conflict';
  return 'clean';
}

/**
 * The link record after a successful sync in either direction. Both sides'
 * markers are recorded together; a half-written link is what makes the next
 * pass misread a change.
 */
export function syncedLink(
  link: NotionLinkRecord,
  update: {
    contentHash: string;
    noesisUpdatedAt: string;
    notionEditedAt: string;
    direction: 'push' | 'pull';
    at: string;
  },
): NotionLinkRecord {
  return {
    ...link,
    syncedContentHash: update.contentHash,
    syncedNoesisUpdatedAt: update.noesisUpdatedAt,
    syncedNotionEditedAt: update.notionEditedAt,
    lastSyncedAt: update.at,
    lastDirection: update.direction,
    conflictState: 'clean',
    lastError: undefined,
  };
}
