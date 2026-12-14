import { NextResponse } from 'next/server';
import { apiErrorResponse, requireApiUser } from '@/lib/server/api-security';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import { integrationReadiness } from '@/lib/server/integrations/readiness';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Read-only readiness report for the Connections screen.
 *
 * Writes nothing anywhere. The response carries booleans, provider labels and
 * failure reasons only — never a credential or any part of one, which is why
 * the report is assembled on the server and not from NEXT_PUBLIC values in the
 * browser.
 *
 * `?probe=1` additionally makes one cheap read-only call per configured
 * provider. Without it the report states only whether a credential is present,
 * which is the difference between "configured" and "working".
 */
export async function GET(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;

    const probe = new URL(request.url).searchParams.get('probe') === '1';
    // Presence checks read the environment and cost nothing. A probe leaves the
    // backend, so only that path is metered.
    if (probe) await enforceUsageLimit(user.uid, 'integration_readiness');

    const result = await integrationReadiness({ probe });
    return NextResponse.json({ result, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
