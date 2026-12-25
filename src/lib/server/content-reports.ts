import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { ContentReport } from '@/lib/content-report';
import { ApiError } from './api-error';
import { readProductShare } from './product-sharing';

/** Only the server and the Firebase console can read this collection. */
export const CONTENT_REPORTS = 'contentReports';

/** `target` has already been checked to be `/p/{slug}/` or `/share/{token}/`. */
export async function publicPageExists(db: Firestore, target: string) {
  const [, section, id] = target.split('/');
  if (section === 'p') return (await db.collection('publicProfiles').doc(id.toLowerCase()).get()).data()?.enabled === true;
  try {
    await readProductShare(db, id);
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return false;
    throw error;
  }
}

export async function saveContentReport(db: Firestore, report: ContentReport, reporterId: string | null) {
  await db.collection(CONTENT_REPORTS).add({
    ...report,
    details: report.details || '',
    reporterId,
    status: 'open',
    createdAt: FieldValue.serverTimestamp(),
  });
}
