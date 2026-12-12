import { NoesisRouteSurface } from '../../../noesis-route-surface';
import { metadataForNoesisView } from '@/lib/noesis-page-definitions';

export const metadata = { ...metadataForNoesisView('vault'), title: 'Crucible | Noesis' };

export default async function ClaimCruciblePage({ params }: { params: Promise<{ positionId: string }> }) {
  const { positionId } = await params;
  return <NoesisRouteSurface routeState={{ view: 'vault', focusedPositionId: positionId, cruciblePositionId: positionId }} />;
}
