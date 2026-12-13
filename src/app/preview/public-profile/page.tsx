import { PublicProfileView, PublicState } from '@/components/Profile/PublicProfileView';
import { PublicShareView } from '@/components/Profile/PublicShareView';
import { publicViewport, type PublicProjection, type VisiblePoint } from '@/lib/product-sharing';
import type { PublicProfileSnapshot } from '@/lib/types';
import type { Metadata } from 'next';
import '../../public.css';

export const metadata: Metadata = { robots: { index: false, follow: false } };

const sampleHref = '/preview/public-profile/';
const points: VisiblePoint[] = [
  { id: 'attention', key: 'attention', type: 'concept', regionId: 'practice', x: 26, y: 28, title: 'Attention', summary: 'What we make room to notice and return to.' },
  { id: 'agency', key: 'agency', type: 'concept', regionId: 'practice', x: 70, y: 40, title: 'Agency', summary: 'The capacity to choose and act within real constraints.' },
  { id: 'identity', key: 'identity', type: 'concept', regionId: 'self', x: 48, y: 72, title: 'Identity', summary: 'The patterns and commitments that help a person recognize themselves over time.' },
];

const views: Record<string, PublicProjection> = {
  atlas: { kind: 'atlas', title: 'Explore the Atlas', records: points, links: [{ id: 'attention-agency', from: 'attention', to: 'agency', label: 'Supports' }], viewport: publicViewport(points) },
  agency: { kind: 'artifact', title: 'Agency', records: points.slice(0, 2), links: [{ id: 'attention-action', from: 'attention', to: 'agency', label: 'What we notice shapes which choices we see.' }], viewport: null },
  self: { kind: 'artifact', title: 'The Self', records: points.slice(1), links: [{ id: 'choice-identity', from: 'agency', to: 'identity', label: 'Repeated choices can become part of how we understand ourselves.' }], viewport: null },
};

const profile: PublicProfileSnapshot = {
  id: 'sample', shareSlug: 'sample', enabled: true, displayName: 'Noesis sample profile',
  bio: 'I’m exploring how attention shapes what we choose and who we become through repeated action.',
  philosophyName: 'Deliberate practice', philosophyNameStatus: 'working',
  philosophyStatement: 'What we attend to shapes what we can choose. What we repeatedly choose shapes the person we become.',
  currentSeason: '', themes: ['Attention', 'Agency'], themeAccent: 'sage', themeHeading: 'literary',
  concepts: [], positions: [], works: [], practices: [], sources: [], beliefHistory: [],
};

export default async function SamplePublicProfilePage({ searchParams }: {
  searchParams: Promise<{ view?: string; record?: string }>;
}) {
  const { view, record } = await searchParams;
  if (!view) {
    return <PublicProfileView profile={profile} example destinations={Object.entries(views).map(([id, entry]) => ({
      kind: entry.kind === 'atlas' ? 'atlas' : 'artifact', title: entry.title, href: `${sampleHref}?view=${id}`,
    }))} />;
  }
  const projection = Object.hasOwn(views, view) ? views[view] : undefined;
  const data = record ? projection?.records.find(({ key }) => key === record) : projection;
  return data ? <PublicShareView data={data} href={`${sampleHref}?view=${view}`} profileHref={sampleHref} />
    : <PublicState title="Sample view unavailable" body="Open the sample profile to choose a published view." />;
}
