import type { Firestore, Query } from 'firebase-admin/firestore';
import { aiSlotRef } from './ai-concurrency';
import { CONTENT_REPORTS } from './content-reports';

async function removeAll(db: Firestore, query: Query) {
  while (true) {
    const page = await query.limit(300).get();
    const batch = db.batch();
    page.docs.forEach((snapshot) => batch.delete(snapshot.ref));
    if (page.size) await batch.commit();
    if (page.size < 300) return;
  }
}

/** Records about a person that live outside their own workspace. */
export async function removeAccountRecords(db: Firestore, uid: string) {
  await removeAll(db, db.collection('apiUsage').where('uid', '==', uid));
  await removeAll(db, db.collection(CONTENT_REPORTS).where('reporterId', '==', uid));
  await aiSlotRef(db, uid).delete();
}
