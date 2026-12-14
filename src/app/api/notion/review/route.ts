import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { apiErrorResponse, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import { requireNotionOwner } from '@/lib/server/notion/owner';
import { decideReviewItem, raiseReviewItem, readReviewItems } from '@/lib/server/notion/attention-store';
import { commitApprovedImport, type ImportCommitResult } from '@/lib/server/notion/import';
import { appOrigin, dataSourceId, notionAuth, notionConfigured } from '@/lib/server/notion/config';
import { workspaceIdFor, writeLink } from '@/lib/server/notion/workspace-data';
import { randomUUID } from 'node:crypto';
import { ApiError } from '@/lib/server/api-error';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The Attention Center (spec §8).
 *
 * GET   lists open items.
 * PATCH records a decision: discuss, approve, reject, or defer for a while.
 *
 * Deciding a "Profile proposal" item here records the user's reaction to the
 * item; it never commits a profile change. That goes through
 * /api/notion/profile, which checks the approval against the exact change.
 *
 * Approving an "Import" item does commit: it creates the Noesis record for a
 * row written in Notion and writes the identifier back into that row. This is
 * the gate for inbound synchronization — a row in Notion is a request, and
 * anything with write access to the database can make one, so the record is
 * created here and nowhere else. Rejecting or deferring creates nothing.
 */

const decideSchema = z.object({
  itemId: z.string().min(1).max(200),
  decision: z.enum(['Discussing', 'Approved', 'Rejected', 'Deferred']),
  note: z.string().max(2_000).optional(),
  deferDays: z.number().int().min(1).max(365).optional(),
}).strict();

export async function GET(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'notion_review');
    requireNotionOwner(user);
    const items = await readReviewItems(adminFirestore(), user.uid);
    const now = Date.now();
    const open = items.filter((item) => {
      if (item.decision === 'Approved' || item.decision === 'Rejected') return false;
      if (item.decision === 'Deferred' && item.snoozedUntil) return Date.parse(item.snoozedUntil) <= now;
      return true;
    });
    return NextResponse.json({ result: { items: open, total: items.length }, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}

export async function PATCH(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'notion_review');
    requireNotionOwner(user);
    const input = await parseBoundedJson(request, decideSchema, 8 * 1_024);
    const db = adminFirestore();

    // Read before deciding: the decision overwrites the fields that say what
    // this item was, and an import needs the Notion page it names.
    const before = (await readReviewItems(db, user.uid)).find((entry) => entry.id === input.itemId);

    const item = await decideReviewItem(db, user.uid, input);
    if (!item) return NextResponse.json({ result: { item: null }, requestId }, { status: 404 });

    let imported: ImportCommitResult | undefined;
    if (before?.kind === 'Import' && input.decision === 'Approved') {
      if (!notionConfigured()) {
        throw new ApiError(503, 'The Notion connection is not configured.', 'notion_not_configured');
      }
      const workspaceId = workspaceIdFor(user.uid);
      imported = await commitApprovedImport({
        auth: notionAuth(AbortSignal.timeout(60_000)),
        dataSourceId,
        workspaceId,
        newId: () => randomUUID(),
        now: () => new Date().toISOString(),
        appOrigin: appOrigin(),
        readReviewItems: () => readReviewItems(db, user.uid),
        raiseReviewItem: (entry, existing) => raiseReviewItem(db, user.uid, entry, existing),
        writeQuestion: async (question) => {
          await db.doc(`users/${user.uid}/questions/${question.id}`)
            .set({ ...question, userId: user.uid });
        },
        writeLink: (link) => writeLink(db, user.uid, link),
        patchLink: async (linkId, patch) => {
          await db.doc(`users/${user.uid}/notionLinks/${linkId}`).set(patch, { merge: true });
        },
      }, { item: before, collection: 'inquiries' });
    }

    return NextResponse.json({ result: { item, imported }, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
