import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminFirestore } from '@/lib/server/firebase-admin';
import { apiErrorResponse, parseBoundedJson, requireApiUser } from '@/lib/server/api-security';
import { enforceUsageLimit } from '@/lib/server/rate-limit';
import { requireNotionOwner } from '@/lib/server/notion/owner';
import { ApiError } from '@/lib/server/api-error';
import { PROTECTED_PROFILE_FIELDS } from '@/lib/notion/profile-proposal';
import { commitApprovedProposal, recordProposalDecision } from '@/lib/server/notion/profile-gateway';
import { createProposal, firestoreGatewayStore, listProposals, listRevisions } from '@/lib/server/notion/profile-store';
import { workspaceIdFor } from '@/lib/server/notion/workspace-data';
import { raiseReviewItem } from '@/lib/server/notion/attention-store';
import { profileProposalReview } from '@/lib/notion/attention';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The protected philosophical profile (spec §5).
 *
 * GET    lists outstanding proposals and the approved-revision history.
 * POST   creates a proposal. It changes nothing.
 * PATCH  records a decision. Only an approval that still matches the exact
 *        proposed change and the current profile version commits anything.
 *
 * There is no route that writes a profile field directly, and no AI module is
 * given access to any of these. A proposal always comes from a request carrying
 * the user's own credentials.
 */

const proposeSchema = z.object({
  field: z.enum(PROTECTED_PROFILE_FIELDS),
  proposedValue: z.string().min(1).max(10_000),
  rationale: z.string().min(1).max(5_000),
  sourceNote: z.string().max(500).optional(),
}).strict();

const decideSchema = z.object({
  proposalId: z.string().min(1).max(200),
  decision: z.enum(['approved', 'rejected', 'deferred', 'discussing']),
  /** Required to approve: the hash of the exact change the user was shown. */
  approvedProposalHash: z.string().length(64).optional(),
  note: z.string().max(2_000).optional(),
}).strict();

export async function GET(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'notion_review');
    requireNotionOwner(user);
    const db = adminFirestore();
    const [proposals, revisions] = await Promise.all([listProposals(db, user.uid), listRevisions(db, user.uid)]);
    return NextResponse.json({ result: { proposals, revisions }, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}

export async function POST(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'notion_review');
    requireNotionOwner(user);

    const input = await parseBoundedJson(request, proposeSchema, 32 * 1_024);
    const db = adminFirestore();
    const workspaceId = workspaceIdFor(user.uid);

    const proposal = await createProposal(db, user.uid, {
      workspaceId,
      field: input.field,
      proposedValue: input.proposedValue,
      rationale: input.rationale,
      source: { kind: 'user', note: input.sourceNote },
    });

    // The proposal appears in the Attention Center as something to discuss,
    // which is step 3 of the required workflow.
    await raiseReviewItem(db, user.uid, profileProposalReview({
      workspaceId,
      proposalId: proposal.id,
      field: proposal.field,
      currentValue: proposal.currentValue,
      proposedValue: proposal.proposedValue,
      rationale: proposal.rationale,
      sourceUrl: '',
    }));

    return NextResponse.json({ result: { proposal }, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}

export async function PATCH(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request);
    requestId = user.requestId;
    await enforceUsageLimit(user.uid, 'notion_review');
    requireNotionOwner(user);

    const input = await parseBoundedJson(request, decideSchema, 8 * 1_024);
    const db = adminFirestore();
    const store = firestoreGatewayStore(db);

    if (input.decision !== 'approved') {
      const result = await recordProposalDecision(store, user.uid, {
        proposalId: input.proposalId,
        decision: input.decision,
        decisionNote: input.note,
      });
      return NextResponse.json({ result: { ...result, profileChanged: false }, requestId });
    }

    if (!input.approvedProposalHash) {
      throw new ApiError(400, 'An approval must name the exact change being approved.', 'approval_hash_required');
    }

    const result = await commitApprovedProposal(store, user.uid, {
      proposalId: input.proposalId,
      approvedProposalHash: input.approvedProposalHash,
      decisionNote: input.note,
    });

    return NextResponse.json({
      result: { ...result, profileChanged: result.committed },
      requestId,
    }, { status: result.committed ? 200 : 409 });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
