/**
 * Notion property value construction and reading.
 *
 * Shapes and limits here were verified against the live API and the current
 * reference (Notion-Version 2026-12-01), not recalled:
 *   - rich_text / title: array of rich text items, max 100 items
 *   - text.content: max 2000 characters
 *   - any URL: max 2000 characters
 *   - select: { name } | null, number: number | null, date: { start, end? } | null
 */

/** Notion's documented per-rich-text-item content limit. */
export const RICH_TEXT_ITEM_LIMIT = 2_000;
/** Notion's documented max items in a rich text array. */
export const RICH_TEXT_ARRAY_LIMIT = 100;
export const URL_LIMIT = 2_000;

/**
 * A property can hold 100 items x 2000 chars, but filling that is abusive and
 * makes the Notion row unreadable. Past this, text belongs in page content —
 * which is what spec §4 asks for ("use page content for longer records").
 */
export const PROPERTY_TEXT_BUDGET = 4_000;

export interface RichTextItem {
  type: 'text';
  text: { content: string };
}

export type NotionPropertyValue =
  | { title: RichTextItem[] }
  | { rich_text: RichTextItem[] }
  | { number: number | null }
  | { url: string | null }
  | { select: { name: string } | null }
  | { date: { start: string; end?: string | null } | null };

/**
 * Split text into rich text items that each respect the 2000-character limit.
 *
 * Splits on a character boundary rather than a word boundary on purpose: this
 * carries user-authored quotations, and dropping or moving whitespace to make a
 * tidier break would alter what the user wrote (spec §11, acceptance test 11).
 */
export function richText(value: string): RichTextItem[] {
  const text = value ?? '';
  if (!text) return [];
  const items: RichTextItem[] = [];
  for (let index = 0; index < text.length; index += RICH_TEXT_ITEM_LIMIT) {
    if (items.length >= RICH_TEXT_ARRAY_LIMIT) break;
    items.push({ type: 'text', text: { content: text.slice(index, index + RICH_TEXT_ITEM_LIMIT) } });
  }
  return items;
}

/**
 * Divide text into the part that fits in a property and the remainder.
 * The remainder is never discarded; callers write it to page content.
 */
export function splitForProperty(value: string, budget = PROPERTY_TEXT_BUDGET) {
  const text = (value ?? '').trim();
  if (text.length <= budget) return { head: text, overflow: '' };
  return { head: text.slice(0, budget), overflow: text.slice(budget) };
}

export function titleProperty(value: string): NotionPropertyValue {
  return { title: richText(value.slice(0, RICH_TEXT_ITEM_LIMIT)) };
}

export function textProperty(value: string): NotionPropertyValue {
  return { rich_text: richText(value) };
}

export function numberProperty(value: number | null | undefined): NotionPropertyValue {
  return { number: Number.isFinite(value) ? Number(value) : null };
}

export function urlProperty(value: string | null | undefined): NotionPropertyValue {
  const url = (value ?? '').trim();
  if (!url || url.length > URL_LIMIT) return { url: null };
  return { url };
}

export function selectProperty(value: string | null | undefined): NotionPropertyValue {
  const name = (value ?? '').trim();
  return { select: name ? { name } : null };
}

/** Accepts a full ISO timestamp or a bare date; Notion wants YYYY-MM-DD for a date-only value. */
export function dateProperty(value: string | null | undefined): NotionPropertyValue {
  const raw = (value ?? '').trim();
  if (!raw) return { date: null };
  const start = raw.length > 10 && raw.includes('T') ? raw.slice(0, 10) : raw;
  return /^\d{4}-\d{2}-\d{2}$/.test(start) ? { date: { start } } : { date: null };
}

/* ------------------------------------------------------------------ reading */

type UnknownRecord = Record<string, unknown>;

function asArray(value: unknown): UnknownRecord[] {
  return Array.isArray(value) ? (value as UnknownRecord[]) : [];
}

/** Read a title or rich_text property back to a plain string. */
export function readText(property: unknown): string {
  if (!property || typeof property !== 'object') return '';
  const record = property as UnknownRecord;
  const items = asArray(record.rich_text).length ? asArray(record.rich_text) : asArray(record.title);
  return items
    .map((item) => {
      const plain = item.plain_text;
      if (typeof plain === 'string') return plain;
      const text = item.text as UnknownRecord | undefined;
      return typeof text?.content === 'string' ? text.content : '';
    })
    .join('');
}

export function readSelect(property: unknown): string {
  if (!property || typeof property !== 'object') return '';
  const select = (property as UnknownRecord).select as UnknownRecord | null | undefined;
  return typeof select?.name === 'string' ? select.name : '';
}

export function readNumber(property: unknown): number | null {
  if (!property || typeof property !== 'object') return null;
  const value = (property as UnknownRecord).number;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function readUrl(property: unknown): string {
  if (!property || typeof property !== 'object') return '';
  const value = (property as UnknownRecord).url;
  return typeof value === 'string' ? value : '';
}

export function readDate(property: unknown): string {
  if (!property || typeof property !== 'object') return '';
  const date = (property as UnknownRecord).date as UnknownRecord | null | undefined;
  return typeof date?.start === 'string' ? date.start : '';
}

/** Paragraph blocks for text that did not fit in a property. */
export function paragraphBlocks(body: string) {
  return richText(body).map((item) => ({
    object: 'block' as const,
    type: 'paragraph' as const,
    paragraph: { rich_text: [item] },
  }));
}

export function headingBlock(text: string) {
  return {
    object: 'block' as const,
    type: 'heading_3' as const,
    heading_3: { rich_text: richText(text.slice(0, RICH_TEXT_ITEM_LIMIT)) },
  };
}
