import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { apiErrorResponse, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import { requireNotionOwner } from '@/lib/server/notion/owner';
import { decideReviewItem, readReviewItems } from '@/lib/server/notion/attention-store';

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
    const item = await decideReviewItem(adminFirestore(), user.uid, input);
    return NextResponse.json({ result: { item }, requestId }, { status: item ? 200 : 404 });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
