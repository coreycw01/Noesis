import { NextResponse } from 'next/server';
import { apiErrorResponse, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { updateProductShare, workspaceShares } from '@/lib/server/product-sharing';
import { shareCommand } from '@/lib/product-sharing';
import { enforceUsageLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    const result = await workspaceShares(adminFirestore(), user.uid);
    return NextResponse.json({ result, requestId }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}

export async function POST(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'product_workspace');
    const command = await parseBoundedJson(request, shareCommand, 256 * 1024);
    const result = await updateProductShare(adminFirestore(), user.uid, command);
    return NextResponse.json({ result, requestId }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
