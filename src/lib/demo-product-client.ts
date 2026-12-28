import type { z } from 'zod';
import type { capsuleInput, echoInput, reflectionInput, worldDecisionInput } from './product-records';
import type { worldScenario } from './worlds';

export type SavedRecord = { id: string; recordRevision: number; dateCreated: string; dateUpdated: string };

export type DemoReflection = Omit<z.infer<typeof reflectionInput>, 'expectedRevision'> & SavedRecord;
export type DemoEcho = Omit<z.infer<typeof echoInput>, 'expectedRevision'> & SavedRecord & { occurredAt: string; summary: string };
export type DemoCapsule = Omit<z.infer<typeof capsuleInput>, 'expectedRevision'> & SavedRecord;
export type DemoWorldDecision = Omit<z.infer<typeof worldDecisionInput>, 'expectedRevision'> & SavedRecord & {
  scenarioId: typeof worldScenario.id;
  result: { label: string; consequence: string };
};

/** A refused request. `code` says why, for a caller that can do something about it. */
export class ProductRequestError extends Error {
  constructor(message: string, public code?: string) { super(message); }
}

export async function requestDemoProduct<T>(
  resource: string,
  options: { method?: 'PUT' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; signal?: AbortSignal; missing?: 'return-null' } = {},
): Promise<T> {
  const { authenticatedFetch } = await import('./authenticated-fetch');
  const { method = 'GET', body, signal, missing } = options;
  const response = await authenticatedFetch(`/api/product/${resource}`, {
    method, signal,
    ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (response.status === 404 && missing === 'return-null' && data.code === 'record_unavailable') return data.result ?? null;
  if (!response.ok) throw new ProductRequestError(data.error || 'The demo action could not be completed.', data.code);
  return data.result;
}
