import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { clientAddress, contentReportSchema } from '@/lib/content-report';
import { ApiError, apiErrorResponse, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { saveContentReport } from '@/lib/server/content-reports';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { enforceUsageLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  let requestId: string | undefined;
  try {
    const user = request.headers.has('authorization') ? await requireApiUser(request, { verifiedEmail: false }) : null;
    requestId = user?.requestId;
    // Public pages can be reported without an account, so those reports are limited by address.
    const visitor = createHash('sha256').update(clientAddress(request.headers.get('x-forwarded-for'))).digest('hex').slice(0, 32);
    await enforceUsageLimit(user?.uid ?? `visitor_${visitor}`, 'content_report');
    const report = await parseBoundedJson(request, contentReportSchema, 40 * 1_024);
    if (report.kind === 'ai' && !user) throw new ApiError(401, 'Sign in to report an AI response.', 'auth_required');
    await saveContentReport(adminFirestore(), report, user?.uid ?? null);
    return NextResponse.json({ received: true, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
