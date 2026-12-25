import { NextResponse } from 'next/server';
import { ApiError, apiErrorResponse, requireApiUser } from '@/lib/server/api-security';
import { adminAuth, adminFirestore, adminWorkspaceBucket } from '@/lib/server/firebase-admin';
import { removeOwnedPublicProfiles } from '@/lib/server/remove-public-profiles';
import { removeAccountRecords } from '@/lib/server/remove-account-records';
import { removeWorkspaceUploads } from '@/lib/server/remove-workspace-uploads';
import { removeOwnedProductShares } from '@/lib/server/product-sharing';

export const runtime = 'nodejs';

// Deleting an account can't be undone, so a stolen or long-lived session isn't enough:
// the person must have signed in within the last few minutes.
const RECENT_SIGN_IN_SECONDS = 5 * 60;

export async function POST(request: Request) {
  let requestId: string | undefined;
  try {
    const user = await requireApiUser(request, { verifiedEmail: false });
    requestId = user.requestId;

    const signedInAt = Number(user.token.auth_time || 0);
    if (!signedInAt || Date.now() / 1000 - signedInAt > RECENT_SIGN_IN_SECONDS) {
      throw new ApiError(401, 'For your safety, sign out, sign back in, then delete your account within 5 minutes.', 'recent_login_required');
    }

    // The app calls once with ?check=1 so it can stop its live listeners only when
    // the delete is actually going to run.
    if (new URL(request.url).searchParams.get('check') === '1') {
      return NextResponse.json({ ready: true, requestId });
    }

    const auth = adminAuth();
    // Lock the account first so no session can refresh or write new data mid-delete.
    await auth.updateUser(user.uid, { disabled: true });
    await auth.revokeRefreshTokens(user.uid);
    try {
      const firestore = adminFirestore();
      await removeWorkspaceUploads(adminWorkspaceBucket(), user.uid);
      await removeOwnedPublicProfiles(firestore, user.uid);
      await removeOwnedProductShares(firestore, user.uid);
      await removeAccountRecords(firestore, user.uid);
      await firestore.recursiveDelete(firestore.doc(`users/${user.uid}`));
    } catch (error) {
      // Give the account back if the data could not be removed, so the person can try again.
      await auth.updateUser(user.uid, { disabled: false }).catch(() => undefined);
      throw error;
    }
    await auth.deleteUser(user.uid);

    return NextResponse.json({ deleted: true, requestId });
  } catch (error) {
    return apiErrorResponse(error, requestId);
  }
}
