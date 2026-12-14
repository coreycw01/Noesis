// Intentionally not marked `server-only`: NOTION_OWNER_UID is an account
// identifier rather than a credential, and the gate has to be testable. The
// token itself stays in config.ts, which is server-only.
import { ApiError } from '../api-error';
import type { ApiUser } from '../api-security';

/**
 * Restricts the Notion integration to one account.
 *
 * This matters because the connection is a single internal integration token
 * pointing at one person's Notion workspace. `requireApiUser` only establishes
 * that *some* verified account is calling; without this gate, any signed-in
 * user's concepts and positions would be written into the token owner's
 * databases.
 *
 * The data model is already prepared for several workspaces (every record
 * carries a Workspace ID, and each data source can be overridden by
 * environment variable), but until a per-user connection exists the integration
 * belongs to exactly one account.
 *
 * Fails closed: with no owner configured, nobody gets through.
 */

export function notionOwnerUid() {
  return process.env.NOTION_OWNER_UID?.trim() || '';
}

export function notionOwnerConfigured() {
  return Boolean(notionOwnerUid());
}

export function isNotionOwner(uid: string) {
  const owner = notionOwnerUid();
  return Boolean(owner) && owner === uid;
}

/**
 * Throws unless the caller is the account the Notion connection belongs to.
 * Every Notion route calls this immediately after authenticating.
 */
export function requireNotionOwner(user: Pick<ApiUser, 'uid'>) {
  if (!notionOwnerConfigured()) {
    throw new ApiError(
      503,
      'The Notion connection is not assigned to an account yet.',
      'notion_owner_not_configured',
    );
  }
  if (!isNotionOwner(user.uid)) {
    throw new ApiError(
      403,
      'The Notion connection belongs to another account.',
      'notion_not_owner',
    );
  }
}
