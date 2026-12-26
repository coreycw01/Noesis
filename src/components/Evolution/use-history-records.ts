'use client';

import { useEffect, useState } from 'react';
import { requestDemoProduct, type DemoCapsule, type DemoEcho, type SavedRecord } from '@/lib/demo-product-client';
import { commitDemoChanges, readDemoSession } from '@/lib/demo-session';

export type DemoWorkspace = { uid: string; offline: boolean };
type RecordPage<S> = { records: S[]; next: string | null };
type HistoryResource<T> = {
  area: 'echoes' | 'capsules';
  collection: 'echoes' | 'timeCapsules';
  readLocal: (uid: string) => T[];
};
export type EchoSummary = Omit<DemoEcho, 'reflection'>;
export type CapsuleSummary = Omit<DemoCapsule, 'body'>;
export const echoes = { area: 'echoes', collection: 'echoes', readLocal: (uid: string) => readDemoSession(uid).echoes } as const;
export const capsules = { area: 'capsules', collection: 'timeCapsules', readLocal: (uid: string) => readDemoSession(uid).timeCapsules } as const;

/* refreshKey lets a second reader of the same collection re-read it. The rail
   on the Timeline tab and the Echoes panel hold separate instances of this
   hook, so a capsule sealed in one is invisible to the other until it looks
   again. */
export function useHistoryRecords<S extends SavedRecord, T extends S>({ uid, offline }: DemoWorkspace, resource: HistoryResource<T>, refreshKey = 0) {
  const [page, setPage] = useState<RecordPage<S>>({ records: [], next: null });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const result = offline
          ? { records: resource.readLocal(uid).slice().reverse(), next: null }
          : await requestDemoProduct<RecordPage<S>>(`${resource.area}/`, { signal: controller.signal });
        if (!controller.signal.aborted) setPage(result);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Saved items could not be opened.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [offline, resource, uid, refreshKey]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'This action could not be completed.');
    } finally {
      setBusy(false);
    }
  }

  async function open(id: string) {
    const record = offline
      ? resource.readLocal(uid).find((item) => item.id === id)
      : await requestDemoProduct<T>(`${resource.area}/?id=${encodeURIComponent(id)}`);
    if (!record) throw new Error('This record is unavailable.');
    return record;
  }

  async function save(input: { id: string; expectedRevision: number | null }, makeLocal: (record: SavedRecord) => T) {
    let saved: T;
    if (offline) {
      const current = resource.readLocal(uid).find((item) => item.id === input.id);
      if ((current?.recordRevision ?? null) !== input.expectedRevision) throw new Error('This record changed. Reopen it before saving.');
      const now = new Date().toISOString();
      saved = makeLocal({
        id: input.id, recordRevision: (current?.recordRevision ?? 0) + 1,
        dateCreated: current?.dateCreated ?? now, dateUpdated: now,
      });
      commitDemoChanges(uid, [{ path: `users/${uid}/${resource.collection}/${input.id}`, operation: current ? 'set' : 'create', data: saved }]);
    } else {
      saved = await requestDemoProduct<T>(`${resource.area}/`, { method: 'PUT', body: input });
    }
    setPage((previous) => ({ ...previous, records: [saved, ...previous.records.filter((item) => item.id !== saved.id)] }));
    return saved;
  }

  function loadMore() {
    const cursor = page.next;
    if (!cursor) return;
    void run(async () => {
      const next = await requestDemoProduct<RecordPage<S>>(`${resource.area}/?after=${encodeURIComponent(cursor)}`);
      setPage((previous) => ({
        records: [...previous.records, ...next.records.filter(({ id }) => !previous.records.some((item) => item.id === id))],
        next: next.next,
      }));
    });
  }

  return { ...page, loading, busy, error, status, setStatus, run, open, save, loadMore };
}
