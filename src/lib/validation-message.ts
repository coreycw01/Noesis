import type { z } from 'zod';

/** Where a value sits, in the words a person would use for it: `title`,
 *  `nodes #2 position x`. */
function fieldPath(path: ReadonlyArray<PropertyKey>) {
  return path
    .map((part) => (typeof part === 'number'
      ? `#${part + 1}`
      : String(part).replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()))
    .join(' ')
    .trim();
}

/**
 * A validation failure the person can act on. Zod's own message describes the
 * type and not the field — "Too small: expected string to have >=1 characters"
 * told someone whose artifact would not save nothing about which box to fill
 * in. This names the field first, then what is wrong with it.
 */
export function describeValidationIssue(issue?: z.core.$ZodIssue) {
  if (!issue) return 'The request is invalid.';
  const where = fieldPath(issue.path);
  if (!where) return issue.message;
  const field = where.charAt(0).toUpperCase() + where.slice(1);
  if (issue.code === 'too_small') {
    const least = Number(issue.minimum);
    if (issue.origin === 'number') return `${field} must be ${least} or more.`;
    if (issue.origin === 'string' && least <= 1) return `${field} cannot be empty.`;
    return `${field} needs at least ${least} ${issue.origin === 'string' ? 'characters' : 'entries'}.`;
  }
  if (issue.code === 'too_big') {
    const most = Number(issue.maximum);
    if (issue.origin === 'number') return `${field} must be ${most} or less.`;
    return `${field} can hold at most ${most} ${issue.origin === 'string' ? 'characters' : 'entries'}.`;
  }
  if (issue.code === 'invalid_type') {
    return `${field} is missing, or is not the kind of value this field takes.`;
  }
  return `${field}: ${issue.message}`;
}
