import { ApiError } from '../api-error';

/**
 * Minimal Notion REST client.
 *
 * Credentials are injected by the caller rather than read here, matching
 * contextual-ai-provider: the route reads the environment, this module stays
 * testable with a mock fetch and never owns a secret.
 *
 * Behaviour follows the documented contract for Notion-Version 2026-12-01:
 *  - 429 and 529 carry Retry-After, which is honoured rather than guessed at.
 *  - 409/500/502/504 are transient and retried with jittered backoff.
 *  - 503 is special for writes: the change may already be saved, so a write is
 *    never retried blindly. `retryGuidance` and `committedResourceId` are
 *    surfaced so the caller reads the object instead of writing twice.
 *  - 400/401/403/404 are permanent and fail fast.
 *
 * The token never appears in an error, a log line or a thrown message.
 */

export const NOTION_API_BASE = 'https://api.notion.com/v1';

const MAX_ATTEMPTS = 4;
const BASE_BACKOFF_MS = 500;
const MAX_BACKOFF_MS = 15_000;
const REQUEST_TIMEOUT_MS = 30_000;

const RETRYABLE_STATUSES = new Set([409, 429, 500, 502, 504, 529]);

export interface NotionAuth {
  token: string;
  version: string;
  /** Injected for tests. */
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
  /** Overridable so tests do not actually wait out a backoff. */
  sleepImpl?: (ms: number) => Promise<void>;
}

export interface NotionErrorBody {
  object?: string;
  status?: number;
  code?: string;
  message?: string;
  request_id?: string;
  additional_data?: {
    retry_guidance?: string[];
    committed_resource_id?: string;
    committed_child_ids?: string[];
    rate_limit_reason?: string;
  };
}

export class NotionApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly retryGuidance?: string[];
  readonly committedResourceId?: string;
  /** True when a write may have been applied despite the error (503). */
  readonly possiblyCommitted: boolean;

  constructor(status: number, body: NotionErrorBody, possiblyCommitted = false) {
    super(body.message || `Notion request failed with status ${status}.`);
    this.name = 'NotionApiError';
    this.status = status;
    this.code = body.code || 'notion_error';
    this.requestId = body.request_id;
    this.retryGuidance = body.additional_data?.retry_guidance;
    this.committedResourceId = body.additional_data?.committed_resource_id;
    this.possiblyCommitted = possiblyCommitted;
  }
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

export function backoffDelay(attempt: number, retryAfterHeader: string | null, random = Math.random) {
  const retryAfter = Number(retryAfterHeader);
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1_000, 60_000);
  const exponential = Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
  // Jitter keeps concurrent syncs from retrying in lockstep.
  return exponential / 2 + random() * (exponential / 2);
}

export interface NotionRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Writes are not retried on 503, because the change may already be saved. */
  isWrite?: boolean;
}

export async function notionRequest<T = unknown>(
  auth: NotionAuth,
  path: string,
  options: NotionRequestOptions = {},
): Promise<T> {
  const method = options.method || 'GET';
  const isWrite = options.isWrite ?? method !== 'GET';
  const call = auth.fetchImpl || fetch;
  const sleep = auth.sleepImpl || defaultSleep;
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await call(`${NOTION_API_BASE}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${auth.token}`,
          'notion-version': auth.version,
          ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: auth.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        redirect: 'error',
      });
    } catch (error) {
      // A write that never got a response may still have landed, so it is
      // retried only when repeating it is safe.
      lastError = error;
      if (isWrite || attempt === MAX_ATTEMPTS - 1) break;
      await sleep(backoffDelay(attempt, null));
      continue;
    }

    if (response.ok) return (await response.json()) as T;

    let body: NotionErrorBody = {};
    try { body = (await response.json()) as NotionErrorBody; } catch { /* non-JSON error body */ }

    if (response.status === 503) {
      // The change may be saved. Never repeat the write; hand the guidance up.
      throw new NotionApiError(503, body, isWrite);
    }

    if (RETRYABLE_STATUSES.has(response.status) && attempt < MAX_ATTEMPTS - 1) {
      await sleep(backoffDelay(attempt, response.headers.get('retry-after')));
      lastError = new NotionApiError(response.status, body);
      continue;
    }

    throw new NotionApiError(response.status, body);
  }

  if (lastError instanceof NotionApiError) throw lastError;
  throw new ApiError(502, 'Notion could not be reached.', 'notion_unreachable');
}

/* ------------------------------------------------------------- pagination */

export interface NotionList<T> {
  object: 'list';
  results: T[];
  has_more: boolean;
  next_cursor: string | null;
}

/**
 * Walk every page of a data source query.
 *
 * `page_size` caps at 100 per the pagination reference. Filters and sorts are
 * held identical across pages, as that reference requires. A page ceiling
 * guards against an unbounded loop if a cursor ever fails to advance.
 */
export async function* queryDataSource<T = NotionPage>(
  auth: NotionAuth,
  dataSourceId: string,
  body: Record<string, unknown> = {},
  options: { pageSize?: number; maxPages?: number } = {},
): AsyncGenerator<T> {
  const pageSize = Math.min(Math.max(options.pageSize ?? 100, 1), 100);
  const maxPages = options.maxPages ?? 200;
  let cursor: string | null = null;

  for (let page = 0; page < maxPages; page += 1) {
    const result: NotionList<T> = await notionRequest<NotionList<T>>(
      auth,
      `/data_sources/${dataSourceId}/query`,
      {
        method: 'POST',
        body: { ...body, page_size: pageSize, ...(cursor ? { start_cursor: cursor } : {}) },
        isWrite: false,
      },
    );

    for (const item of result.results) yield item;

    if (!result.has_more || !result.next_cursor || result.next_cursor === cursor) return;
    cursor = result.next_cursor;
  }

  console.warn('[notion] query stopped at the page ceiling', { dataSourceId });
}

/* ----------------------------------------------------------------- objects */

export interface NotionPage {
  object: 'page';
  id: string;
  created_time: string;
  last_edited_time: string;
  archived?: boolean;
  in_trash?: boolean;
  properties: Record<string, unknown>;
  url?: string;
}

export interface NotionDataSource {
  object: 'data_source';
  id: string;
  properties: Record<string, { id: string; name: string; type: string; [key: string]: unknown }>;
  title?: unknown;
}

export function retrieveDataSource(auth: NotionAuth, id: string) {
  return notionRequest<NotionDataSource>(auth, `/data_sources/${id}`, { method: 'GET' });
}

export function retrievePage(auth: NotionAuth, id: string) {
  return notionRequest<NotionPage>(auth, `/pages/${id}`, { method: 'GET' });
}

export function createPage(
  auth: NotionAuth,
  body: { parent: { data_source_id: string }; properties: Record<string, unknown>; children?: unknown[] },
) {
  return notionRequest<NotionPage>(auth, '/pages', { method: 'POST', body, isWrite: true });
}

export function updatePage(
  auth: NotionAuth,
  pageId: string,
  // `in_trash`, not `archived`: API version 2026-12-01 rejects `archived` on a
  // write ("body.archived should be not present"), though it still returns it
  // on a read, which is why NotionPage accepts both.
  body: { properties?: Record<string, unknown>; in_trash?: boolean },
) {
  return notionRequest<NotionPage>(auth, `/pages/${pageId}`, { method: 'PATCH', body, isWrite: true });
}

export interface NotionSelf {
  object: 'user';
  id: string;
  name?: string;
  type?: string;
  bot?: { owner?: { type?: string }; workspace_name?: string; workspace_id?: string };
}

/** Identifies the bot the token belongs to. Used by the connection test. */
export function retrieveSelf(auth: NotionAuth) {
  return notionRequest<NotionSelf>(auth, '/users/me', { method: 'GET' });
}
