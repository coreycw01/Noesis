import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { addressBlock, clientAddress, contentReportSchema } from '@/lib/content-report';
import { ApiError, apiErrorResponse, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { publicPageExists, saveContentReport } from '@/lib/server/content-reports';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { enforceUsageLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  let requestId: string | undefined;
  try {
    // Browsers ask permission before another site can send JSON here, and Noesis never gives it.
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      throw new ApiError(415, 'Send the report as JSON.', 'unsupported_media_type');
    }
    const user = request.headers.has('authorization') ? await requireApiUser(request, { verifiedEmail: false }) : null;
    requestId = user?.requestId;
    // Public pages can be reported without an account, so those reports are limited by address.
    const visitor = createHash('sha256').update(addressBlock(clientAddress(request.headers.get('x-forwarded-for')))).digest('hex').slice(0, 32);
    await enforceUsageLimit(user?.uid ?? `visitor_${visitor}`, 'content_report');
    const report = await parseBoundedJson(request, contentReportSchema, 40 * 1_024);
    if (report.kind === 'ai' && !user) throw new ApiError(401, 'Sign in to report an AI response.', 'auth_required');
    if (report.kind === 'public' && !await publicPageExists(adminFirestore(), report.target)) {
      throw new ApiError(404, 'This page is no longer public.', 'not_found');
    }
    if (!user) await enforceUsageLimit('everyone', 'anonymous_reports');
    await saveContentReport(adminFirestore(), report, user?.uid ?? null);
    return NextResponse.json({ received: true, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
