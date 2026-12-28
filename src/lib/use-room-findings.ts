'use client';

import { useCallback, useEffect, useState } from 'react';
import { requestDemoProduct, type SavedRecord } from './demo-product-client';
import { commitDemoChanges, readDemoSession } from './demo-session';
import { isRoomFinding, type RoomFinding, type RoomFindingKind } from './room-findings';
import type { CollectionReference } from './product-records';

export type RoomFindingDraft = {
  kind: RoomFindingKind;
  text: string;
  prompt: string;
  game: string;
  source?: CollectionReference;
  answers?: string;
  round?: string;
};

const findingsIn = (records: ReadonlyArray<{ form?: unknown }>): RoomFinding[] => records
  .filter((record): record is RoomFinding => isRoomFinding(record))
  .sort((a, b) => (b.dateCreated || '').localeCompare(a.dateCreated || ''));

/**
 * What the person has kept from the Thinking Room, and the two things they can
 * do with it: keep another, or let one go. The records live in
 * thoughtGameSessions, beside the contextual rounds, so nothing new is stored.
 */
export function useRoomFindings(uid: string, offline: boolean) {
  const [findings, setFindings] = useState<RoomFinding[]>([]);
  const [loading, setLoading] = useState(!offline);
  const [error, setError] = useState('');

  const readOffline = useCallback(() => setFindings(findingsIn(readDemoSession(uid).thoughtGameSessions ?? [])), [uid]);

  useEffect(() => {
    if (offline) { readOffline(); return; }
    const controller = new AbortController();
    const signal = controller.signal;
    void (async () => {
      const query = new URLSearchParams();
      const records: Array<{ form?: unknown }> = [];
      try {
        while (true) {
          const page = await requestDemoProduct<{ records: SavedRecord[]; next: string | null }>(`thoughtgames/?${query}`, { signal });
          for (const record of page.records) records.push(record as { form?: unknown });
          if (!page.next) break;
          query.set('after', page.next);
        }
        if (!signal.aborted) setFindings(findingsIn(records));
      } catch (cause) {
        if (!signal.aborted) setError(cause instanceof Error ? cause.message : 'What you kept could not be opened.');
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [offline, readOffline]);

  const keep = useCallback(async (draft: RoomFindingDraft) => {
    const id = crypto.randomUUID();
    const body = {
      id, expectedRevision: null, form: 'finding' as const, kind: draft.kind,
      text: draft.text.trim(), prompt: draft.prompt.trim(), game: draft.game.trim(),
      ...(draft.source ? { source: draft.source } : {}),
      ...(draft.answers ? { answers: draft.answers } : {}),
      ...(draft.round ? { round: draft.round } : {}),
    };
    if (offline) {
      const now = new Date().toISOString();
      commitDemoChanges(uid, [{
        path: `users/${uid}/thoughtGameSessions/${id}`, operation: 'set',
        data: { ...body, recordRevision: 1, dateCreated: now, dateUpdated: now },
      }]);
      readOffline();
      return;
    }
    const saved = await requestDemoProduct<RoomFinding>('thoughtgames/', { method: 'PUT', body });
    setFindings((current) => [saved, ...current.filter((item) => item.id !== saved.id)]);
  }, [offline, readOffline, uid]);

  const letGo = useCallback(async (finding: RoomFinding) => {
    if (offline) {
      commitDemoChanges(uid, [{ path: `users/${uid}/thoughtGameSessions/${finding.id}`, operation: 'delete' }]);
      readOffline();
      return;
    }
    await requestDemoProduct('thoughtgames/', {
      method: 'DELETE', body: { id: finding.id, expectedRevision: finding.recordRevision },
    });
    setFindings((current) => current.filter((item) => item.id !== finding.id));
  }, [offline, readOffline, uid]);

  return { findings, loading, error, keep, letGo };
}
