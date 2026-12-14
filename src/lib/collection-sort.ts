export const COLLECTION_SORT_OPTIONS = [
  { value: 'newest', label: 'Recently updated' },
  { value: 'oldest', label: 'Oldest updated' },
  { value: 'name', label: 'Alphabetical' },
] as const;

/* Alphabetical means something for a source or a practice, whose titles are
   names. It means nothing for a question or a claim, whose titles are
   sentences: sorting them A-Z groups every inquiry that opens with "What".
   Those pages take this pair instead. */
export const RECENCY_SORT_OPTIONS = COLLECTION_SORT_OPTIONS.filter((option) => option.value !== 'name');

export type CollectionOrder = typeof COLLECTION_SORT_OPTIONS[number]['value'];

export function sortCollection<T>(items: readonly T[], order: CollectionOrder, title: (item: T) => string, date: (item: T) => string | undefined) {
  const time = (item: T) => Date.parse(date(item) || '') || 0;
  return [...items].sort((a, b) => {
    const names = title(a).localeCompare(title(b));
    if (order === 'name') return names;
    return (order === 'newest' ? time(b) - time(a) : time(a) - time(b)) || names;
  });
}
