import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkApproval,
  profileVersionHash,
  proposalHash,
  readProfileField,
  writeProfileValue,
  type ProfileProposal,
  type ProtectedProfile,
} from '../../src/lib/notion/profile-proposal';
import {
  commitApprovedProposal,
  recordProposalDecision,
  type GatewayDocRef,
  type GatewayStore,
  type GatewayTransaction,
} from '../../src/lib/server/notion/profile-gateway';

/** An in-memory stand-in for Firestore with the same read-then-write ordering. */
function fakeStore(initial: { profile: ProtectedProfile; proposals: Record<string, ProfileProposal> }) {
  const docs = new Map<string, Record<string, unknown>>();
  docs.set('profile', { ...initial.profile } as Record<string, unknown>);
  for (const [id, proposal] of Object.entries(initial.proposals)) {
    docs.set(`proposal/${id}`, proposal as unknown as Record<string, unknown>);
  }

  let idCounter = 0;
  const ref = (path: string): GatewayDocRef => ({ path });

  const store: GatewayStore = {
    profileRef: () => ref('profile'),
    proposalRef: (_uid, proposalId) => ref(`proposal/${proposalId}`),
    revisionRef: (_uid, revisionId) => ref(`revision/${revisionId}`),
    newId: () => `rev-${(idCounter += 1)}`,
    now: () => '2026-12-07T00:00:00.000Z',
    async runTransaction(handler) {
      const writes: Array<() => void> = [];
      const transaction: GatewayTransaction = {
        async get(target) {
          const data = docs.get(target.path);
          return { exists: data !== undefined, data: () => data };
        },
        set(target, data, options) {
          writes.push(() => {
            const existing = options?.merge ? docs.get(target.path) || {} : {};
            docs.set(target.path, { ...existing, ...data });
          });
        },
        update(target, data) {
          writes.push(() => docs.set(target.path, { ...(docs.get(target.path) || {}), ...data }));
        },
      };
      const result = await handler(transaction);
      for (const write of writes) write();
      return result;
    },
  };

  return { store, docs };
}

const baseProfile: ProtectedProfile = {
  philosophyName: 'Working name',
  philosophyStatement: 'An earlier statement.',
  intellectualFocus: ['attention', 'craft'],
  currentThemes: [],
  disciplines: [],
  learningSeason: '',
};

async function makeProposal(overrides: Partial<ProfileProposal> = {}, profile = baseProfile): Promise<ProfileProposal> {
  const versionHash = await profileVersionHash(profile);
  const field = overrides.field ?? 'philosophyStatement';
  const currentValue = overrides.currentValue ?? readProfileField(profile, field);
  const proposedValue = overrides.proposedValue ?? 'A revised statement the user approved.';
  const hash = await proposalHash({ field, currentValue, proposedValue, profileVersionHash: versionHash });
  return {
    id: 'proposal-1',
    workspaceId: 'workspace-1',
    field,
    currentValue,
    proposedValue,
    rationale: 'Discussed and agreed in the workspace.',
    source: { kind: 'user' },
    profileVersionHash: versionHash,
    proposalHash: hash,
    status: 'pending',
    createdAt: '2026-12-06T00:00:00.000Z',
    ...overrides,
  };
}

test('an approved proposal commits only its own field and records the revision', async () => {
  const proposal = await makeProposal();
  const { store, docs } = fakeStore({ profile: baseProfile, proposals: { 'proposal-1': proposal } });

  const result = await commitApprovedProposal(store, 'uid-1', {
    proposalId: 'proposal-1',
    approvedProposalHash: proposal.proposalHash,
  });

  assert.equal(result.committed, true);
  const profile = docs.get('profile')!;
  assert.equal(profile.philosophyStatement, 'A revised statement the user approved.');
  // Every other protected field is untouched.
  assert.equal(profile.philosophyName, 'Working name');
  assert.deepEqual(profile.intellectualFocus, ['attention', 'craft']);

  const revision = docs.get(`revision/${result.revisionId}`)!;
  assert.equal(revision.field, 'philosophyStatement');
  assert.equal(revision.previousValue, 'An earlier statement.');
  assert.equal(revision.revisedValue, 'A revised statement the user approved.');
  assert.equal(revision.approvedAt, '2026-12-07T00:00:00.000Z');
  assert.equal(docs.get('proposal/proposal-1')!.status, 'approved');
});

test('rejecting or deferring leaves the profile unchanged', async () => {
  for (const decision of ['rejected', 'deferred'] as const) {
    const proposal = await makeProposal();
    const { store, docs } = fakeStore({ profile: baseProfile, proposals: { 'proposal-1': proposal } });

    await recordProposalDecision(store, 'uid-1', { proposalId: 'proposal-1', decision });

    assert.deepEqual(docs.get('profile'), { ...baseProfile });
    assert.equal(docs.get('proposal/proposal-1')!.status, decision);
  }
});

test('a replayed approval is refused and commits nothing a second time', async () => {
  const proposal = await makeProposal();
  const { store, docs } = fakeStore({ profile: baseProfile, proposals: { 'proposal-1': proposal } });

  const first = await commitApprovedProposal(store, 'uid-1', {
    proposalId: 'proposal-1',
    approvedProposalHash: proposal.proposalHash,
  });
  assert.equal(first.committed, true);

  const replay = await commitApprovedProposal(store, 'uid-1', {
    proposalId: 'proposal-1',
    approvedProposalHash: proposal.proposalHash,
  });
  assert.equal(replay.committed, false);
  assert.equal(replay.reason, 'not_pending');
  // Still the value from the single legitimate commit.
  assert.equal(docs.get('profile')!.philosophyStatement, 'A revised statement the user approved.');
});

test('an approval written against an older profile is refused as stale', async () => {
  const proposal = await makeProposal();
  const movedOn: ProtectedProfile = { ...baseProfile, philosophyStatement: 'The user edited this directly.' };
  const { store, docs } = fakeStore({ profile: movedOn, proposals: { 'proposal-1': proposal } });

  const result = await commitApprovedProposal(store, 'uid-1', {
    proposalId: 'proposal-1',
    approvedProposalHash: proposal.proposalHash,
  });

  assert.equal(result.committed, false);
  assert.equal(result.reason, 'stale_profile');
  assert.equal(docs.get('profile')!.philosophyStatement, 'The user edited this directly.');
});

test('a proposal altered after approval is refused', async () => {
  const proposal = await makeProposal();
  // The stored proposal is tampered with after the user approved its hash.
  const tampered: ProfileProposal = { ...proposal, proposedValue: 'Something the user never saw.' };
  const { store, docs } = fakeStore({ profile: baseProfile, proposals: { 'proposal-1': tampered } });

  const result = await commitApprovedProposal(store, 'uid-1', {
    proposalId: 'proposal-1',
    approvedProposalHash: proposal.proposalHash,
  });

  assert.equal(result.committed, false);
  assert.equal(result.reason, 'modified_proposal');
  assert.equal(docs.get('profile')!.philosophyStatement, 'An earlier statement.');
});

test('an approval hash that does not match the proposal is refused', async () => {
  const proposal = await makeProposal();
  const { store, docs } = fakeStore({ profile: baseProfile, proposals: { 'proposal-1': proposal } });

  const result = await commitApprovedProposal(store, 'uid-1', {
    proposalId: 'proposal-1',
    approvedProposalHash: 'a'.repeat(64),
  });

  assert.equal(result.committed, false);
  assert.equal(result.reason, 'modified_proposal');
  assert.equal(docs.get('profile')!.philosophyStatement, 'An earlier statement.');
});

test('a proposal naming an unprotected field cannot be approved', async () => {
  const proposal = await makeProposal();
  const check = await checkApproval({
    proposal: { ...proposal, field: 'role' as never },
    approvedProposalHash: proposal.proposalHash,
    currentProfile: baseProfile,
  });
  assert.equal(check.ok, false);
  assert.equal(check.reason, 'field_not_protected');
});

test('array fields round-trip through the proposal string form', () => {
  assert.equal(readProfileField(baseProfile, 'intellectualFocus'), 'attention\ncraft');
  assert.deepEqual(writeProfileValue('intellectualFocus', 'attention\ncraft'), ['attention', 'craft']);
  assert.deepEqual(writeProfileValue('intellectualFocus', 'attention\n\n  craft  '), ['attention', 'craft']);
  assert.equal(writeProfileValue('philosophyStatement', 'plain text'), 'plain text');
});

test('the profile version hash changes when any protected field changes', async () => {
  const original = await profileVersionHash(baseProfile);
  assert.equal(await profileVersionHash({ ...baseProfile }), original);
  assert.notEqual(await profileVersionHash({ ...baseProfile, learningSeason: 'winter' }), original);
  assert.notEqual(await profileVersionHash({ ...baseProfile, disciplines: ['ethics'] }), original);
  // An unprotected field is outside the hash, so it cannot invalidate a proposal.
  assert.equal(await profileVersionHash({ ...baseProfile, bio: 'changed' } as ProtectedProfile), original);
});
