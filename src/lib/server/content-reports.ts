import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { ContentReport } from '@/lib/content-report';

/** Only the server and the Firebase console can read this collection. */
export const CONTENT_REPORTS = 'contentReports';

export async function saveContentReport(db: Firestore, report: ContentReport, reporterId: string | null) {
  await db.collection(CONTENT_REPORTS).add({
    ...report,
    details: report.details || '',
    reporterId,
    status: 'open',
    createdAt: FieldValue.serverTimestamp(),
  });
}
