'use client';

import { ReportContent } from '@/components/shared/ReportContent';

export function ReportPublicPage({ target }: { target: string }) {
  return <ReportContent subject={{ kind: 'public', target }} send={(path, init) => fetch(`${path}/`, init)} />;
}
