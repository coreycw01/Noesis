import { PublicProfileView, PublicState } from '@/components/Profile/PublicProfileView';
import { ReportPublicPage } from '@/components/Profile/ReportPublicPage';
import { isValidPublicProfileSlug } from '@/lib/public-profile';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { productProfileShares, withoutHiddenProfileRecords } from '@/lib/server/product-sharing';
import type { PublicProfileSnapshot } from '@/lib/types';
import type { Metadata } from 'next';
import '../../public.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function PublicProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.toLowerCase();
  if (isValidPublicProfileSlug(slug)) {
    try {
      const db = adminFirestore();
      const snapshot = await db.collection('publicProfiles').doc(slug).get();
      const data = snapshot.data();
      if (data?.enabled === true && typeof data.ownerId === 'string') {
        const [profile, shares] = await Promise.all([
          withoutHiddenProfileRecords(db, data as PublicProfileSnapshot, data.ownerId),
          productProfileShares(db, slug),
        ]);
        return <PublicProfileView profile={profile} destinations={shares.map(({ kind, title, token }) => ({ kind, title, href: `/share/${token}/` }))} report={<ReportPublicPage target={`/p/${slug}/`} />} />;
      }
    } catch {
      return <PublicState title="Profile could not be loaded" body="Please try this link again in a moment." />;
    }
  }
  return <PublicState title="Profile unavailable" body="This philosophy profile is private, unpublished, or no longer available." />;
}
