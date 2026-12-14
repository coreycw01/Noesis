import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { apiErrorResponse, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import { requireNotionOwner } from '@/lib/server/notion/owner';
import { appOrigin, dataSourceId, notionAuth, notionConfigured } from '@/lib/server/notion/config';
import { syncCollection, type SyncOutcome } from '@/lib/server/notion/sync';
import { discoverImportCandidates, type DiscoverOutcome } from '@/lib/server/notion/import';
import { readLinks, readMappedRecords, workspaceIdFor, writeLink } from '@/lib/server/notion/workspace-data';
import { raiseReviewItem, readReviewItems, recordConflict } from '@/lib/server/notion/attention-store';
import { NOTION_COLLECTIONS, type NotionCollection } from '@/lib/notion/types';
import { ApiError } from '@/lib/server/api-error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const requestSchema = z.object({
  collections: z.array(z.enum(NOTION_COLLECTIONS)).max(NOTION_COLLECTIONS.length).optional(),
  /**
   * Whether to also look for rows created in Notion that Noesis has never seen.
   * On by default: without it the pass is export-only, which is what made a row
   * written by an assistant never arrive. Discovery only raises Attention
   * Center items; importing still needs the user's approval.
   */
  discover: z.boolean().optional(),
}).strict();

/**
 * Runs a synchronization pass.
 *
 * The philosophical profile is not reachable from here: it is not one of
 * NOTION_COLLECTIONS, and the only writer for it is the approval gateway.
 */
export async function POST(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'notion_sync');
    requireNotionOwner(user);

    if (!notionConfigured()) {
      throw new ApiError(503, 'The Notion connection is not configured.', 'notion_not_configured');
    }

    const { collections, discover = true } = await parseBoundedJson(request, requestSchema, 2_048);
    const selected: NotionCollection[] = collections?.length ? collections : [...NOTION_COLLECTIONS];

    const db = adminFirestore();
    const workspaceId = workspaceIdFor(user.uid);
    const context = { appOrigin: appOrigin(), workspaceId };
    const auth = notionAuth(AbortSignal.timeout(110_000));

    const outcomes: SyncOutcome[] = [];
    const discovered: DiscoverOutcome[] = [];
    for (const collection of selected) {
      outcomes.push(await syncCollection({
        auth,
        dataSourceId,
        workspaceId,
        newId: () => randomUUID(),
        now: () => new Date().toISOString(),
        readRecords: (target) => readMappedRecords(db, user.uid, target, context),
        readLinks: (target) => readLinks(db, user.uid, target),
        writeLink: (link) => writeLink(db, user.uid, link),
        onConflict: ({ link, reason }) => recordConflict(db, user.uid, { link, reason, workspaceId }),
      }, collection));

      if (discover) {
        discovered.push(await discoverImportCandidates({
          auth,
          dataSourceId,
          workspaceId,
          readReviewItems: () => readReviewItems(db, user.uid),
          raiseReviewItem: (item, existing) => raiseReviewItem(db, user.uid, item, existing),
        }, collection));
      }
    }

    return NextResponse.json({ result: { outcomes, discovered, workspaceId }, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
