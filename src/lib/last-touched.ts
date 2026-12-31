import type { RecentlyOpenedItem } from './recently-opened';
import type { NoesisRouteTargetType } from './noesis-routes';

/** Records newest edit first, in the shape the "Last opened" strip lists. */
export function lastEdited<T extends { id: string; dateUpdated?: string; dateCreated?: string; dateAdded?: string }>(
  type: NoesisRouteTargetType, records: readonly T[], label: (record: T) => string, limit = 3,
): Pick<RecentlyOpenedItem, 'type' | 'id' | 'label'>[] {
  const at = (record: T) => Date.parse(record.dateUpdated || record.dateCreated || record.dateAdded || '') || 0;
  return records.map((record) => ({ record, time: at(record) })).filter(({ time }) => time > 0)
    .sort((a, b) => b.time - a.time).slice(0, limit)
    .map(({ record }) => ({ type, id: record.id, label: label(record).trim() || 'Untitled' }));
}

export type RecentMode = 'opened' | 'edited';
export const RECENT_MODE_KEY = 'noesis:recent-mode';
