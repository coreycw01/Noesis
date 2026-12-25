import { z } from 'zod';
import { CONTENT_REPORT_DETAILS_LIMIT, CONTENT_REPORT_REASONS, CONTENT_REPORT_TEXT_LIMIT } from './content-report-reasons';

const shared = {
  reason: z.enum(Object.keys(CONTENT_REPORT_REASONS) as [keyof typeof CONTENT_REPORT_REASONS]),
  details: z.string().trim().max(CONTENT_REPORT_DETAILS_LIMIT).optional(),
};

export const contentReportSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ai'), content: z.string().trim().min(1).max(CONTENT_REPORT_TEXT_LIMIT), ...shared }).strict(),
  z.object({ kind: z.literal('public'), target: z.string().max(300).regex(/^\/(p|share)\/[A-Za-z0-9_-]+\/?$/), ...shared }).strict(),
]);

export type ContentReport = z.infer<typeof contentReportSchema>;

/** Google's front end appends the visitor and then itself, so anything earlier was sent by the visitor. */
export function clientAddress(forwardedFor: string | null) {
  const addresses = (forwardedFor ?? '').split(',').map((part) => part.trim()).filter(Boolean);
  return addresses.at(-2) ?? addresses[0] ?? 'unknown';
}
