import { signOut, type Auth } from 'firebase/auth';
import { waitForPendingWrites, type Firestore } from 'firebase/firestore';

const UNSENT = 'Some changes have not reached your account yet. Signing out now removes them from this device. Sign out anyway?';

/**
 * Signing out deletes this device's copy of the workspace (see lib/device-records),
 * so anything still waiting to be sent needs the person's say first.
 */
export async function signOutOfDevice(auth: Auth, firestore: Firestore, confirm = (message: string) => window.confirm(message)) {
  const sent = await Promise.race([
    waitForPendingWrites(firestore).then(() => true, () => false),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 4_000)),
  ]);
  if (!sent && !confirm(UNSENT)) return false;
  await signOut(auth);
  return true;
}
