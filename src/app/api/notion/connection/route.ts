import { NextResponse } from 'next/server';
import { apiErrorResponse, ApiError, requireApiUser } from '@/lib/server/api-security';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import { requireNotionOwner } from '@/lib/server/notion/owner';
import { dataSourceId, notionAuth, notionConfigured } from '@/lib/server/notion/config';
import { testConnection } from '@/lib/server/notion/resources';
import { NotionApiError } from '@/lib/server/notion/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Read-only Notion connection test (spec §11, acceptance tests 1 and 12).
 *
 * Writes nothing to Notion. The response carries workspace and schema status
 * only — never the token, and never any part of it.
 */
export async function GET(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'notion_review');
    requireNotionOwner(user);

    if (!notionConfigured()) {
      return NextResponse.json({
        result: { configured: false, authenticated: false, ok: false, dataSources: [], unreachable: [] },
        requestId,
      });
    }

    const result = await testConnection(notionAuth(AbortSignal.timeout(60_000)), dataSourceId);
    return NextResponse.json({ result, requestId });
  } catch (error) {
    if (error instanceof NotionApiError) {
      // Notion's own message is safe to surface: it names the integration and
      // the missing share, which is exactly what the user needs to act on.
      const status = error.status === 401 || error.status === 403 ? 502 : 502;
      return NextResponse.json({
        result: {
          configured: true,
          authenticated: error.status !== 401,
          ok: false,
          dataSources: [],
          unreachable: [],
          error: error.message,
          code: error.code,
        },
        requestId,
      }, { status });
    }
    if (error instanceof ApiError) return apiErrorResponse(error, requestId);
    return apiErrorResponse(error, requestId);
  }
}
