import { PublicState } from '@/components/Profile/PublicProfileView';
import { PublicShareView } from '@/components/Profile/PublicShareView';
import { shareToken } from '@/lib/product-sharing';
import { ApiError } from '@/lib/server/api-error';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { readProductShare } from '@/lib/server/product-sharing';
import type { Metadata } from 'next';
import '../../public.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function SharedPublicationPage({ params, searchParams }: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ record?: string | string[] }>;
}) {
  const [{ token }, { record }] = await Promise.all([params, searchParams]);
  if (shareToken.safeParse(token).success && (record === undefined || (typeof record === 'string' && record.length <= 1500))) {
    try {
      const data = await readProductShare(adminFirestore(), token, record);
      return <PublicShareView data={data} href={`/share/${token}/`} />;
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) {
        return <PublicState title="Shared view could not be loaded" body="Try this link again in a moment." />;
      }
    }
  }
  return <PublicState title="Shared view unavailable" body="This link may have expired or the owner may have withdrawn access." />;
}
