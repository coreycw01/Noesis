import { NextResponse } from 'next/server';
import { shareToken } from '@/lib/product-sharing';
import { isValidPublicProfileSlug } from '@/lib/public-profile';
import { apiErrorResponse, ApiError } from '@/lib/server/api-security';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { productProfileShares, readProductShare } from '@/lib/server/product-sharing';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };
  try {
    const { searchParams } = new URL(request.url);
    const token = shareToken.safeParse(searchParams.get('token'));
    const profile = searchParams.get('profile');
    const record = searchParams.get('record') ?? undefined;
    if ((record?.length ?? 0) > 1500) throw new ApiError(404, 'This share is unavailable.', 'share_unavailable');
    const db = adminFirestore();
    if (token.success && !profile) return NextResponse.json({ result: await readProductShare(db, token.data, record) }, { headers });
    if (profile && !searchParams.has('token') && !record && isValidPublicProfileSlug(profile)) {
      return NextResponse.json({ result: await productProfileShares(db, profile) }, { headers });
    }
    throw new ApiError(404, 'This share is unavailable.', 'share_unavailable');
  } catch (error) {
    const response = apiErrorResponse(error);
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    return response;
  }
}
