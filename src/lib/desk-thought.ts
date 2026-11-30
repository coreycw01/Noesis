export const DESK_QUESTION_LIMIT = 300;

export function deskInquiryQuestion(value: string) {
  const text = value.trim();
  if (text.length > DESK_QUESTION_LIMIT || /[\r\n]|[.!]\s+\p{Lu}/u.test(text) || !/[\p{L}\p{N}]/u.test(text)) return '';
  const marks = text.match(/[?？؟]/gu) || [];
  if (marks.length) return marks.length === 1 && /[?？؟]$/u.test(text) ? text : '';
  const questionStart = /^(?:what|why|how|when|where|who|which|can|could|should|would|is|are|am|do|does|did|will|has|have)\s+\S/iu;
  const stem = text.replace(/[.!]+$/u, '');
  return stem.length < DESK_QUESTION_LIMIT && questionStart.test(stem) ? stem + '?' : '';
}
