import type { CommandPaletteItem } from '@/components/Shell';

const recordTypes = new Set(['source', 'annotation', 'concept', 'inquiry', 'position', 'work', 'practice']);
const stopWords = new Set('about after again also among and any are because been before being between but can could did does from had has have how into just might more most one only other our out over said should some than that the their them then there these they thing things this those through too under use very was were what when where which who why will with would you your workspace'.split(' '));
const tokens = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

export function findQuickAskContext(question: string, items: readonly CommandPaletteItem[]) {
  const terms = [...new Set(tokens(question).filter((term) => !stopWords.has(term)))];
  if (!terms.length) return [];
  return items.flatMap((item) => {
    const type = item.targetType;
    if (item.kind !== 'object' || !type || !recordTypes.has(type) || !item.targetId || item.section === 'Next Action') return [];
    const title = new Set(tokens(item.label));
    const excerpt = (item.summary || item.description).trim().slice(0, 900);
    const related = new Set(tokens([...(item.connectedConcepts ?? []), ...(item.aliases ?? [])].join(' ')));
    const body = new Set(tokens(excerpt));
    const score = terms.reduce((sum, term) => sum + (title.has(term) ? 4 : related.has(term) ? 2 : body.has(term) ? 1 : 0), 0);
    return score ? [{ id: item.id, type, label: item.label.slice(0, 240), excerpt, score }] : [];
  }).sort((a, b) => b.score - a.score || a.label.localeCompare(b.label) || a.id.localeCompare(b.id)).slice(0, 6);
}
