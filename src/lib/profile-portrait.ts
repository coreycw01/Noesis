export type PortraitKind = 'concept' | 'position' | 'inquiry' | 'source' | 'practice' | 'work';
export interface PortraitRecord { id: string; label: string }
/** A run of plain words, or a record named in the sentence. */
export type PortraitPart = string | (PortraitRecord & { kind: PortraitKind });
export interface PortraitSentence { kind: PortraitKind; parts: PortraitPart[] }

const quoted = (text: string) => `“${text.trim().replace(/[.“”"]+$/u, '')}”`;
const listed = (kind: PortraitKind, records: readonly PortraitRecord[], quote = false): PortraitPart[] => records.flatMap((record, index) => [
  ...(index ? [index === records.length - 1 ? ' and ' : ', '] : []), { ...record, label: quote ? quoted(record.label) : record.label, kind },
]);

/**
 * A portrait in sentences, and nothing in them but the owner's own records.
 * A sentence with no records behind it is left out, so the portrait is short
 * when little has been written and never says more than was.
 */
export function writtenPortrait({ concepts, position, inquiries, sources, practices, works }: {
  concepts: readonly PortraitRecord[];
  position?: PortraitRecord & { confidence: number };
  inquiries: readonly PortraitRecord[];
  sources: readonly PortraitRecord[];
  practices: readonly PortraitRecord[];
  works: readonly PortraitRecord[];
}): PortraitSentence[] {
  const sentences: PortraitSentence[] = [];
  const say = (kind: PortraitKind, before: string, records: readonly PortraitRecord[], after = '.', quote = false) => { if (records.length) sentences.push({ kind, parts: [before, ...listed(kind, records, quote), after] }); };
  say('concept', 'You keep returning to ', concepts.slice(0, 3));
  if (position) say('position', 'What you hold most firmly is ', [position], `, at ${Math.round(position.confidence)}%.`, true);
  say('source', 'You have marked up ', sources.slice(0, 3), ' more than anything else.');
  say('inquiry', 'You are still asking ', inquiries.slice(0, 2), '.', true);
  say('practice', 'You are trying it out in ', practices.slice(0, 2));
  say('work', 'And you are writing ', works.slice(0, 2));
  return sentences;
}

export function formatShortDate(value?: string) {
  if (!value) return 'Unknown date';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
