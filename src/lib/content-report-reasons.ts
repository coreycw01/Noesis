/** Kept apart from the checks, so public pages do not load the validator. */
export const CONTENT_REPORT_REASONS = {
  harmful: 'Harmful or dangerous',
  hateful: 'Hateful or harassing',
  sexual: 'Sexual content',
  false: 'False or misleading',
  private: 'Shares private information',
  spam: 'Spam or impersonation',
  other: 'Something else',
} as const;

export const CONTENT_REPORT_TEXT_LIMIT = 8_000;
export const CONTENT_REPORT_DETAILS_LIMIT = 1_000;
