/** How My Desk is laid out: which sections show, in what order, and how wide. */
export const DESK_SECTIONS = ['today', 'think', 'middle', 'shelf', 'loop', 'heat', 'practice'] as const;
export type DeskSectionId = (typeof DESK_SECTIONS)[number];
export const DESK_SECTION_NAMES: Record<DeskSectionId, string> = {
  today: 'Set out for today', middle: 'In the middle of', shelf: 'On the shelf', loop: 'The loop today',
  heat: 'Positions under heat', practice: 'Practice and commitments', think: 'Think on this',
};
export const DESK_SIZES = ['third', 'half', 'full'] as const;
export type DeskSize = (typeof DESK_SIZES)[number];
export const DESK_SIZE_NAMES: Record<DeskSize, string> = { third: 'a third', half: 'half', full: 'full width' };
export interface DeskSection { id: DeskSectionId; size: DeskSize; hidden?: boolean }

/** What needs you today first and one question under it, then what you were in the middle of beside the shelf, then the three instruments. */
export const DEFAULT_DESK: readonly DeskSection[] = [
  { id: 'today', size: 'full' }, { id: 'think', size: 'full' }, { id: 'middle', size: 'half' }, { id: 'shelf', size: 'half' },
  { id: 'loop', size: 'third' }, { id: 'heat', size: 'third' }, { id: 'practice', size: 'third' },
];
/** The default before the question moved up. Saved unchanged, it was never a choice, so it reads as the default. */
const FORMER_DESK = JSON.stringify([...DEFAULT_DESK.filter((item) => item.id !== 'think'), { id: 'think', size: 'full' }]);

/** A saved layout, with anything unknown dropped and any section added since put where the default has it. */
export function readDeskLayout(value: string | null): DeskSection[] {
  let saved: DeskSection[] = [];
  try {
    const list: unknown = JSON.parse(value || '[]');
    if (Array.isArray(list)) saved = list.flatMap((item: Partial<DeskSection> | null) => item && DESK_SECTIONS.includes(item.id!) && DESK_SIZES.includes(item.size!)
      ? [{ id: item.id!, size: item.size!, ...(item.hidden === true && { hidden: true }) }] : []);
  } catch { /* A broken layout is the default one. */ }
  const layout = saved.filter((item, index) => saved.findIndex((other) => other.id === item.id) === index);
  if (!layout.length || JSON.stringify(layout) === FORMER_DESK) return DEFAULT_DESK.map((item) => ({ ...item }));
  DEFAULT_DESK.forEach((item, index) => { if (!layout.some((other) => other.id === item.id)) layout.splice(index, 0, { ...item }); });
  return layout;
}
export const isDefaultDesk = (layout: readonly DeskSection[]) => JSON.stringify(layout) === JSON.stringify(DEFAULT_DESK);

/** Moves a section past the next one showing, so a hidden section never swallows a step. */
export function stepSection(layout: readonly DeskSection[], id: DeskSectionId, by: -1 | 1): DeskSection[] {
  const showing = layout.filter((item) => !item.hidden), next = showing[showing.findIndex((item) => item.id === id) + by];
  return next && showing.some((item) => item.id === id) ? dropSection(layout, id, next.id) : [...layout];
}
/** Puts one section where another one is; the rest close up. */
export function dropSection(layout: readonly DeskSection[], id: DeskSectionId, onto: DeskSectionId): DeskSection[] {
  const from = layout.findIndex((item) => item.id === id), to = layout.findIndex((item) => item.id === onto);
  if (from < 0 || to < 0 || from === to) return [...layout];
  const next = layout.filter((item) => item.id !== id);
  next.splice(to, 0, layout[from]);
  return next;
}
export const resizeSection = (layout: readonly DeskSection[], id: DeskSectionId, size: DeskSize): DeskSection[] => layout.map((item) => item.id === id ? { ...item, size } : item);
export const showSection = (layout: readonly DeskSection[], id: DeskSectionId, show: boolean): DeskSection[] =>
  layout.map((item) => item.id === id ? { id: item.id, size: item.size, ...(!show && { hidden: true }) } : item);
