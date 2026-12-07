/**
 * The only path by which a proposal can change the philosophical profile.
 *
 * Enforcement is here, in a transaction, not in a prompt (spec §5). No AI
 * module is given this function, and sync never reaches the profile because
 * the profile is not a member of NotionCollection.
 *
 * Credentials and the Firestore instance are injected, so this is testable
 * against a fake transaction.
 */

import { ApiError } from '../api-error';
import {
  checkApproval,
  profileVersionHash,
  readProfileField,
  writeProfileValue,
  type ProfileProposal,
  type ProfileRevisionRecord,
  type ProposalStatus,
  type ProtectedProfile,
} from '@/lib/notion/profile-proposal';

/** The minimum Firestore surface the gateway needs, so tests need no emulator. */
export interface GatewayDocRef {
  readonly path: string;
}

export interface GatewayTransaction {
  get(ref: GatewayDocRef): Promise<{ exists: boolean; data(): Record<string, unknown> | undefined }>;
  set(ref: GatewayDocRef, data: Record<string, unknown>, options?: { merge?: boolean }): void;
  update(ref: GatewayDocRef, data: Record<string, unknown>): void;
}

export interface GatewayStore {
  profileRef(uid: string): GatewayDocRef;
  proposalRef(uid: string, proposalId: string): GatewayDocRef;
  revisionRef(uid: string, revisionId: string): GatewayDocRef;
  runTransaction<T>(handler: (transaction: GatewayTransaction) => Promise<T>): Promise<T>;
  newId(): string;
  now(): string;
}

export interface CommitResult {
  committed: boolean;
  revisionId?: string;
  reason?: string;
  message?: string;
}

/**
 * Applies one approved proposal, or nothing at all.
 *
 * Reads the proposal and the live profile inside the transaction so a
 * concurrent profile edit cannot slip between the check and the write.
 */
export async function commitApprovedProposal(
  store: GatewayStore,
  uid: string,
  input: { proposalId: string; approvedProposalHash: string; decisionNote?: string },
): Promise<CommitResult> {
  return store.runTransaction(async (transaction) => {
    const proposalRef = store.proposalRef(uid, input.proposalId);
    const profileRef = store.profileRef(uid);

    const [proposalSnap, profileSnap] = await Promise.all([
      transaction.get(proposalRef),
      transaction.get(profileRef),
    ]);

    if (!proposalSnap.exists) {
      throw new ApiError(404, 'That profile proposal no longer exists.', 'proposal_not_found');
    }

    const proposal = proposalSnap.data() as unknown as ProfileProposal;
    const profile = (profileSnap.data() || {}) as ProtectedProfile;

    const check = await checkApproval({
      proposal,
      approvedProposalHash: input.approvedProposalHash,
      currentProfile: profile,
    });

    if (!check.ok) {
      // Nothing is written to the profile. The proposal is left as it was so
      // the user can look at it again; only a stale one is marked, because it
      // can never be approved as written.
      if (check.reason === 'stale_profile') {
        transaction.update(proposalRef, { status: 'pending' satisfies ProposalStatus, staleAt: store.now() });
      }
      return { committed: false, reason: check.reason, message: check.message };
    }

    const previousValue = readProfileField(profile, proposal.field);
    const appliedToProfileHash = proposal.profileVersionHash;
    const nextProfile: ProtectedProfile = {
      ...profile,
      [proposal.field]: writeProfileValue(proposal.field, proposal.proposedValue),
    };
    const resultingProfileHash = await profileVersionHash(nextProfile);

    // Exactly one field moves. Nothing else about the profile is touched.
    transaction.set(profileRef, {
      [proposal.field]: writeProfileValue(proposal.field, proposal.proposedValue),
      dateUpdated: store.now(),
    }, { merge: true });

    const revisionId = store.newId();
    const revision: ProfileRevisionRecord = {
      id: revisionId,
      workspaceId: proposal.workspaceId,
      proposalId: proposal.id,
      field: proposal.field,
      previousValue,
      revisedValue: proposal.proposedValue,
      rationale: proposal.rationale,
      source: proposal.source,
      approvedAt: store.now(),
      appliedToProfileHash,
      resultingProfileHash,
    };

    // The Evolution record is written in the same transaction as the change,
    // so an approved revision can never exist without its history (spec §5.7).
    transaction.set(store.revisionRef(uid, revisionId), revision as unknown as Record<string, unknown>);

    transaction.update(proposalRef, {
      status: 'approved' satisfies ProposalStatus,
      decidedAt: store.now(),
      decisionNote: input.decisionNote || '',
      revisionId,
    });

    return { committed: true, revisionId };
  });
}

/**
 * Records a rejection or deferral. The profile is never read or written here —
 * that is the point (acceptance test 7).
 */
export async function recordProposalDecision(
  store: GatewayStore,
  uid: string,
  input: { proposalId: string; decision: Extract<ProposalStatus, 'rejected' | 'deferred' | 'discussing'>; decisionNote?: string },
): Promise<CommitResult> {
  return store.runTransaction(async (transaction) => {
    const proposalRef = store.proposalRef(uid, input.proposalId);
    const snapshot = await transaction.get(proposalRef);
    if (!snapshot.exists) {
      throw new ApiError(404, 'That profile proposal no longer exists.', 'proposal_not_found');
    }
    const proposal = snapshot.data() as unknown as ProfileProposal;
    if (proposal.status === 'approved') {
      return {
        committed: false,
        reason: 'not_pending',
        message: 'This proposal was already approved and cannot be changed.',
      };
    }

    transaction.update(proposalRef, {
      status: input.decision,
      decidedAt: store.now(),
      decisionNote: input.decisionNote || '',
    });
    return { committed: false, reason: undefined, message: undefined };
  });
}
