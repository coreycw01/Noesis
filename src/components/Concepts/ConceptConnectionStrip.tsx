import type { conceptRelated } from '@/lib/readex';
import { NOESIS_ICONS } from '@/lib/noesis-icons';

const collections = [
  ['sources', 'Sources', 'source'], ['annotations', 'Annotations', 'annotation'],
  ['questions', 'Inquiries', 'inquiry'], ['beliefs', 'Positions', 'position'],
  ['drafts', 'Works', 'work'], ['practices', 'Practices', 'practice'],
] as const;

type Related = ReturnType<typeof conceptRelated>;

export function conceptConnectionCounts(related: Related) {
  return collections.map(([key, label, icon]) => ({ key, label, icon, count: related[key].length }));
}

export function ConceptConnectionStrip({ related }: { related: Related }) {
  const counts = conceptConnectionCounts(related).filter(({ count }) => count > 0);
  const total = counts.reduce((sum, row) => sum + row.count, 0);
  if (!total) return <p className="text-xs text-muted-foreground">No related records yet.</p>;

  return (
    <ul aria-label="Related records by collection" className="grid"
      style={{ gridTemplateColumns: counts.map(({ count }) => `minmax(max-content, ${count}fr)`).join(' ') }}>
      {counts.map(({ key, label, icon, count }) => {
        const Icon = NOESIS_ICONS[icon];
        return (
          <li key={key} data-tone={icon} title={`${label}: ${count} of ${total} related records`} className="group/segment min-w-0 text-tone">
            <span className="sr-only">{label}: {count}</span>
            <span aria-hidden="true" className="flex items-center justify-center gap-1 px-1 text-xs tabular-nums"><Icon className="size-3.5 shrink-0" />{count}</span>
            <span aria-hidden="true" className="mt-1.5 block h-1.5 bg-current group-first/segment:rounded-l-full group-last/segment:rounded-r-full" />
          </li>
        );
      })}
    </ul>
  );
}
