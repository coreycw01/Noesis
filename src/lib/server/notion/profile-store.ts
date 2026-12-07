import 'server-only';

import { randomUUID } from 'node:crypto';
import type { Firestore } from 'firebase-admin/firestore';
import {
  profileVersionHash,
  proposalHash,
  readProfileField,
  type ProfileProposal,
  type ProposalSource,
  type ProtectedProfile,
  type ProtectedProfileField,
} from '@/lib/notion/profile-proposal';
import type { GatewayStore } from './profile-gateway';

/**
 * Firestore binding for the profile approval gateway.
 *
 * The gateway itself is storage-agnostic so it can be tested without an
 * emulator; this adapter supplies the real references and transaction.
 */
export function firestoreGatewayStore(db: Firestore): GatewayStore {
  return {
    profileRef: (uid) => db.doc(`users/${uid}/profile/main`) as never,
    proposalRef: (uid, proposalId) => db.doc(`users/${uid}/profileProposals/${proposalId}`) as never,
    revisionRef: (uid, revisionId) => db.doc(`users/${uid}/profileRevisions/${revisionId}`) as never,
    newId: () => randomUUID(),
    now: () => new Date().toISOString(),
    runTransaction: (handler) => db.runTransaction((transaction) => handler(transaction as never)),
  };
}

export async function readProtectedProfile(db: Firestore, uid: string): Promise<ProtectedProfile> {
  const snapshot = await db.doc(`users/${uid}/profile/main`).get();
  return (snapshot.data() || {}) as ProtectedProfile;
}

/**
 * Creates a proposal. This never touches the profile — it only records what is
 * being asked and binds it to the profile as it stands right now, so an
 * approval written against an older profile can be refused later (spec §5).
 */
export async function createProposal(
  db: Firestore,
  uid: string,
  input: {
    workspaceId: string;
    field: ProtectedProfileField;
    proposedValue: string;
    rationale: string;
    source: ProposalSource;
  },
): Promise<ProfileProposal> {
  const profile = await readProtectedProfile(db, uid);
  const currentValue = readProfileField(profile, input.field);
  const versionHash = await profileVersionHash(profile);
  const id = randomUUID();

  const proposal: ProfileProposal = {
    id,
    workspaceId: input.workspaceId,
    field: input.field,
    currentValue,
    proposedValue: input.proposedValue,
    rationale: input.rationale,
    source: input.source,
    profileVersionHash: versionHash,
    proposalHash: await proposalHash({
      field: input.field,
      currentValue,
      proposedValue: input.proposedValue,
      profileVersionHash: versionHash,
    }),
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  await db.doc(`users/${uid}/profileProposals/${id}`).set({ ...proposal, userId: uid });
  return proposal;
}

export async function readProposal(db: Firestore, uid: string, proposalId: string) {
  const snapshot = await db.doc(`users/${uid}/profileProposals/${proposalId}`).get();
  return snapshot.exists ? (snapshot.data() as ProfileProposal) : null;
}

export async function listProposals(db: Firestore, uid: string) {
  const snapshot = await db.collection(`users/${uid}/profileProposals`).limit(200).get();
  return snapshot.docs.map((doc) => ({ ...(doc.data() as ProfileProposal), id: doc.id }));
}

export async function listRevisions(db: Firestore, uid: string) {
  const snapshot = await db.collection(`users/${uid}/profileRevisions`).limit(200).get();
  return snapshot.docs.map((doc) => doc.data());
}
