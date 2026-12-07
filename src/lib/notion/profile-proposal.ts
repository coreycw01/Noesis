/**
 * Protected philosophical profile changes (spec §5).
 *
 * The profile never moves because a model inferred something, because a
 * collection matured, or because an experiment went well. It moves only when
 * the user approves one exact change, and the approval still matches both that
 * change and the profile it was written against.
 *
 * Three things are checked at commit time, and each has its own failure:
 *   stale    — the profile changed since the proposal was written
 *   modified — the proposed text is not what the user approved
 *   replayed — the proposal was already decided
 *
 * This module is pure. The enforcement that matters lives in the server
 * gateway, which is the only writer; this is the logic it enforces with.
 */

/** The profile fields a proposal may touch. Anything absent here is unreachable. */
export const PROTECTED_PROFILE_FIELDS = [
  'philosophyName',
  'philosophyStatement',
  'intellectualFocus',
  'currentThemes',
  'disciplines',
  'learningSeason',
] as const;

export type ProtectedProfileField = (typeof PROTECTED_PROFILE_FIELDS)[number];

export function isProtectedProfileField(value: string): value is ProtectedProfileField {
  return (PROTECTED_PROFILE_FIELDS as readonly string[]).includes(value);
}

/** Where a proposal came from. Recorded so the Evolution entry can cite it. */
export type ProposalSource =
  | { kind: 'notion-review'; reviewId: string; notionPageId?: string }
  | { kind: 'comparison'; reviewId: string; recordType: string; recordId: string }
  | { kind: 'user'; note?: string };

export type ProposalStatus = 'pending' | 'discussing' | 'approved' | 'rejected' | 'deferred';

export interface ProfileProposal {
  id: string;
  workspaceId: string;
  field: ProtectedProfileField;
  /** The field's value when the proposal was written. */
  currentValue: string;
  /** The exact replacement being proposed. Committed verbatim, never edited. */
  proposedValue: string;
  /** Why the change is being proposed, in terms the user can judge. */
  rationale: string;
  source: ProposalSource;
  /** Hash of the whole protected profile when the proposal was written. */
  profileVersionHash: string;
  /** Hash of this proposal's exact content. The user approves this value. */
  proposalHash: string;
  status: ProposalStatus;
  createdAt: string;
  decidedAt?: string;
  decisionNote?: string;
}

export type ProtectedProfile = Partial<Record<ProtectedProfileField, unknown>>;

/** Normalizes a field value to the string form proposals work in. */
export function readProfileField(profile: ProtectedProfile, field: ProtectedProfileField): string {
  const value = profile[field];
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean).join('\n');
  return typeof value === 'string' ? value : '';
}

/** Converts a proposal's string value back to the field's stored shape. */
export function writeProfileValue(field: ProtectedProfileField, value: string): string | string[] {
  const arrayFields: ProtectedProfileField[] = ['intellectualFocus', 'currentThemes', 'disciplines'];
  if (arrayFields.includes(field)) {
    return value.split('\n').map((item) => item.trim()).filter(Boolean);
  }
  return value;
}

async function sha256(input: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Hash of every protected field. Any change to any of them invalidates an
 * outstanding proposal, because the user approved a change against a profile
 * that no longer exists.
 */
export function profileVersionHash(profile: ProtectedProfile) {
  const canonical = JSON.stringify(
    PROTECTED_PROFILE_FIELDS.map((field) => [field, readProfileField(profile, field)]),
  );
  return sha256(canonical);
}

/** Hash of the exact change. This is what approval binds to. */
export function proposalHash(input: {
  field: ProtectedProfileField;
  currentValue: string;
  proposedValue: string;
  profileVersionHash: string;
}) {
  return sha256(JSON.stringify([input.field, input.currentValue, input.proposedValue, input.profileVersionHash]));
}

export type ApprovalRejection =
  | 'not_pending'
  | 'stale_profile'
  | 'modified_proposal'
  | 'field_not_protected'
  | 'value_unchanged';

export interface ApprovalCheck {
  ok: boolean;
  reason?: ApprovalRejection;
  message?: string;
}

const REJECTION_MESSAGES: Record<ApprovalRejection, string> = {
  not_pending: 'This proposal has already been decided. Nothing was changed.',
  stale_profile: 'Your profile changed after this proposal was written. Review the change again before approving it.',
  modified_proposal: 'The approved change does not match this proposal. Nothing was changed.',
  field_not_protected: 'That profile field cannot be changed through a proposal.',
  value_unchanged: 'The proposed value matches the current one, so there is nothing to commit.',
};

/**
 * Validates an approval against the live profile. Every rejection path leaves
 * the profile untouched; the caller performs no write unless `ok` is true.
 */
export async function checkApproval(input: {
  proposal: ProfileProposal;
  /** The hash the user approved, echoed back from the approval request. */
  approvedProposalHash: string;
  /** The profile as it exists right now, read inside the same transaction. */
  currentProfile: ProtectedProfile;
}): Promise<ApprovalCheck> {
  const { proposal, approvedProposalHash, currentProfile } = input;

  const fail = (reason: ApprovalRejection): ApprovalCheck =>
    ({ ok: false, reason, message: REJECTION_MESSAGES[reason] });

  // A decided proposal cannot be decided again: this is the replay guard.
  if (proposal.status !== 'pending' && proposal.status !== 'discussing') return fail('not_pending');
  if (!isProtectedProfileField(proposal.field)) return fail('field_not_protected');

  // The approval must name this exact change, unaltered.
  const expectedHash = await proposalHash({
    field: proposal.field,
    currentValue: proposal.currentValue,
    proposedValue: proposal.proposedValue,
    profileVersionHash: proposal.profileVersionHash,
  });
  if (expectedHash !== proposal.proposalHash) return fail('modified_proposal');
  if (approvedProposalHash !== proposal.proposalHash) return fail('modified_proposal');

  // The profile must still be the one the proposal was written against.
  const liveHash = await profileVersionHash(currentProfile);
  if (liveHash !== proposal.profileVersionHash) return fail('stale_profile');

  if (readProfileField(currentProfile, proposal.field) === proposal.proposedValue) {
    return fail('value_unchanged');
  }

  return { ok: true };
}

/** The Evolution entry a committed approval must produce (spec §5 step 7). */
export interface ProfileRevisionRecord {
  id: string;
  workspaceId: string;
  proposalId: string;
  field: ProtectedProfileField;
  previousValue: string;
  revisedValue: string;
  rationale: string;
  source: ProposalSource;
  approvedAt: string;
  /** The profile hash the change was applied to, for an auditable chain. */
  appliedToProfileHash: string;
  resultingProfileHash: string;
}
