import { NextResponse } from 'next/server';
import { removesExpiredDeletedText } from '@/lib/deleted-text-policy';
import { apiErrorResponse, requireApiUser } from '@/lib/server/api-security';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import { removeExpiredDeletedText } from '@/lib/server/remove-expired-deleted-text';

export const runtime = 'nodejs';

/** Removing text can't be undone, so it stays off until the owner turns it on for a deployment. */
export async function POST(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request, { verifiedEmail: false });
    requestId = user.requestId;
    if (!removesExpiredDeletedText()) return NextResponse.json({ enabled: false, requestId });
    await enforceUsageLimit(user.uid, 'account_upkeep');
    return NextResponse.json({ enabled: true, removed: await removeExpiredDeletedText(adminFirestore(), user.uid), requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
