import { signOut, type Auth } from 'firebase/auth';
import { waitForPendingWrites, type Firestore } from 'firebase/firestore';
import { beginSignOut, hasUnsavedDrafts } from '@/lib/device-records';

const UNSENT = 'Some changes have not reached your account yet. Signing out now removes them from this device. Sign out anyway?';

function draftsWaiting() {
  try { return hasUnsavedDrafts(window.sessionStorage); } catch { return false; }
}

/**
 * Signing out deletes this device's copy of the workspace (see lib/device-records),
 * so anything still waiting to be sent or saved needs the person's say first.
 */
export async function signOutOfDevice(auth: Auth, firestore: Firestore, confirm = (message: string) => window.confirm(message)) {
  const sent = !draftsWaiting() && await Promise.race([
    waitForPendingWrites(firestore).then(() => true, () => false),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 4_000)),
  ]);
  if (!sent && !confirm(UNSENT)) return false;
  const takeBack = beginSignOut();
  try { await signOut(auth); } catch (error) { takeBack(); throw error; }
  return true;
}
