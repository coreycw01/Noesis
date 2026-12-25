'use client';

import { ReportContent } from '@/components/shared/ReportContent';
import { authenticatedFetch } from '@/lib/authenticated-fetch';

export function ReportAiResponse({ content }: { content: string }) {
  return content.trim() ? <ReportContent key={content} subject={{ kind: 'ai', content }} send={authenticatedFetch} /> : null;
}
