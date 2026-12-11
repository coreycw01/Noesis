import { NextResponse } from 'next/server';
import {
  artifactInput, capsuleInput, crucibleInput, deleteProductInput, echoInput, profileDecisionInput,
  profileProposalInput, recordId, reflectionInput, thoughtGameInput, worldDecisionInput,
} from '@/lib/product-records';
import { apiErrorResponse, ApiError, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import {
  deleteProduct, listProduct, productCollections, readProduct, saveProductArtifact, saveProductCapsule,
  saveContextualThoughtGame, saveProductCrucible, saveProductEcho, saveProductReflection, saveWorldDecision, workspaceCollection, type ProductArea,
} from '@/lib/server/product-workspace';
import { commitApprovedProposal, recordProposalDecision } from '@/lib/server/notion/profile-gateway';
import { createProposal, firestoreGatewayStore, listProposals, listRevisions } from '@/lib/server/notion/profile-store';
import { workspaceIdFor } from '@/lib/server/notion/workspace-data';
import { worldScenario } from '@/lib/worlds';

export const runtime = 'nodejs';
type Context = { params: Promise<{ area: string }> };

function isArea(area: string): area is ProductArea {
  return Object.hasOwn(productCollections, area);
}

function queryId(url: URL, key: string) {
  const value = url.searchParams.get(key);
  if (value === null) return undefined;
  const id = recordId.safeParse(value);
  if (!id.success) throw new ApiError(400, 'Invalid record ID.', 'invalid_request');
  return id.data;
}

async function handle(request: Request, context: Context, operation: (area: string, uid: string) => Promise<unknown>) {
  let requestId: string | undefined;
  try {
    const { area } = await context.params;
    if (!isArea(area) && area !== 'profile') throw new ApiError(404, 'This route is unavailable.', 'route_unavailable');
    const user = await requireApiUser(request);
    requestId = user.requestId;
    if (area === 'profile' && request.method !== 'GET') await enforceUsageLimit(user.uid, 'product_workspace');
    const result = await operation(area, user.uid);
    return NextResponse.json({ result, requestId }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}

export function GET(request: Request, context: Context) {
  return handle(request, context, async (area, uid) => {
    const db = adminFirestore();
    if (area === 'profile') {
      const [proposals, revisions] = await Promise.all([listProposals(db, uid), listRevisions(db, uid)]);
      return { proposals, revisions };
    }
    const url = new URL(request.url);
    const id = queryId(url, 'id');
    const after = queryId(url, 'after');
    if (area === 'worlds' && !id) return { scenario: worldScenario, ...await listProduct(db, uid, area, after) };
    return id ? readProduct(db, uid, area as ProductArea, id) : listProduct(db, uid, area as ProductArea, after, area === 'crucible' ? queryId(url, 'positionId') : undefined);
  });
}

export function PUT(request: Request, context: Context) {
  return handle(request, context, async (area, uid) => {
    const db = adminFirestore();
    switch (area) {
      case 'artifacts': return saveProductArtifact(db, uid, await parseBoundedJson(request, artifactInput, 768 * 1024));
      case 'crucible': return saveProductCrucible(db, uid, await parseBoundedJson(request, crucibleInput, 192 * 1024));
      case 'thoughtgames': return saveContextualThoughtGame(db, uid, await parseBoundedJson(request, thoughtGameInput, 96 * 1024));
      case 'mirror': return saveProductReflection(db, uid, await parseBoundedJson(request, reflectionInput, 128 * 1024));
      case 'echoes': return saveProductEcho(db, uid, await parseBoundedJson(request, echoInput, 128 * 1024));
      case 'capsules': return saveProductCapsule(db, uid, await parseBoundedJson(request, capsuleInput, 128 * 1024));
      case 'worlds': return saveWorldDecision(db, uid, await parseBoundedJson(request, worldDecisionInput, 32 * 1024));
      default: throw new ApiError(405, 'This method is unavailable for the selected resource.', 'method_unavailable');
    }
  });
}

export function POST(request: Request, context: Context) {
  return handle(request, context, async (area, uid) => {
    if (area !== 'profile') throw new ApiError(405, 'This method is unavailable for the selected resource.', 'method_unavailable');
    const db = adminFirestore();
    const { reflectionId, field, proposedValue, rationale } = await parseBoundedJson(request, profileProposalInput, 96 * 1024);
    if (!(await workspaceCollection(db, uid, productCollections.mirror).doc(reflectionId).get()).exists) {
      throw new ApiError(404, 'This reflection is unavailable.', 'record_unavailable');
    }
    return createProposal(db, uid, {
      field, proposedValue, rationale, workspaceId: workspaceIdFor(uid),
      source: { kind: 'comparison', reviewId: reflectionId, recordType: 'reflection', recordId: reflectionId },
    });
  });
}

export function PATCH(request: Request, context: Context) {
  return handle(request, context, async (area, uid) => {
    if (area !== 'profile') throw new ApiError(405, 'This method is unavailable for the selected resource.', 'method_unavailable');
    const input = await parseBoundedJson(request, profileDecisionInput, 2048);
    const store = firestoreGatewayStore(adminFirestore());
    if (input.decision === 'rejected') return recordProposalDecision(store, uid, { ...input, decision: 'rejected' });
    if (!input.approvedProposalHash) throw new ApiError(400, 'Review and confirm the exact profile change.', 'approval_required');
    const result = await commitApprovedProposal(store, uid, { ...input, approvedProposalHash: input.approvedProposalHash });
    if (!result.committed) throw new ApiError(409, result.message ?? 'This proposal could not be approved.', result.reason ?? 'stale_record');
    return result;
  });
}

export function DELETE(request: Request, context: Context) {
  return handle(request, context, async (area, uid) => {
    if (!isArea(area)) throw new ApiError(405, 'This method is unavailable for the selected resource.', 'method_unavailable');
    await deleteProduct(adminFirestore(), uid, area, await parseBoundedJson(request, deleteProductInput, 2048));
    return { deleted: true };
  });
}
