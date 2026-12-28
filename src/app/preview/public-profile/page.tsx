import { PublicProfileView, PublicState } from '@/components/Profile/PublicProfileView';
import { PublicShareView } from '@/components/Profile/PublicShareView';
import { artifactRecordKey, type Artifact, type ArtifactRecord } from '@/lib/artifacts';
import { artifactProjection, publicViewport, type PublicProjection, type VisiblePoint } from '@/lib/product-sharing';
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

/* Sample Artifacts, put through the server's own rules so the example shows what
   a visitor would really receive. Records named here but not in `points` are private. */
function sampleArtifact(id: string, title: string, records: ArtifactRecord[], [from, to, explanation]: [string, string, string], look: Artifact['look']) {
  const key = (concept: string) => artifactRecordKey({ type: 'concept', id: concept });
  const links = [{ id: 'connection', from: key(from), to: key(to), explanation }];
  const artifact: Artifact = { id: `sample-${id}`, title, nodes: records.map((record) => ({ record, position: { x: 50, y: 50 } })), links, look, dateCreated: '', dateUpdated: '' };
  const visible = points.filter((point) => records.some((record) => record.type === point.type && record.id === point.id)).map((point) => ({ ...point, key: artifactRecordKey(point) }));
  return artifactProjection({
    kind: 'artifact', artifactId: artifact.id, profileSlug: null, figure: 'whole', records: visible.map(({ type, id: record }) => ({ type, id: record })),
    linkIds: ['connection'], explanations: [{ id: 'connection', text: explanation }],
  }, artifact, visible);
}
const concept = (id: string): ArtifactRecord => ({ type: 'concept', id });

const views: Record<string, PublicProjection> = {
  atlas: { kind: 'atlas', title: 'Explore the Atlas', records: points, links: [{ id: 'attention-agency', from: 'attention', to: 'agency', label: 'Supports' }], viewport: publicViewport(points) },
  agency: sampleArtifact('agency', 'Agency', [
    concept('attention'), concept('agency'), { type: 'inquiry', id: 'private-a' }, { type: 'inquiry', id: 'private-b' }, { type: 'position', id: 'private-c' }, { type: 'practice', id: 'private-d' },
  ], ['attention', 'agency', 'What we notice shapes which choices we see.'], { figure: 'owl' }),
  self: sampleArtifact('self', 'The Self', [concept('agency'), concept('identity')],
    ['agency', 'identity', 'Repeated choices can become part of how we understand ourselves.'], { figure: 'key', ink: 'ice' }),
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
