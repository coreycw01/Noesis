import 'server-only';

import { ApiError } from '../api-error';
import { notionApiVersion } from './resource-ids';

/**
 * Notion credentials.
 *
 * The token is read only here and only at request time. It is never logged,
 * never returned in a response body, and its variable carries no NEXT_PUBLIC_
 * prefix, so Next cannot inline it into the browser bundle (acceptance test 12).
 * Resource IDs live in resource-ids.ts, which holds no secret.
 */

export function notionToken() {
  const token = process.env.NOTION_API_TOKEN?.trim();
  if (!token) {
    throw new ApiError(503, 'The Notion connection is not configured.', 'notion_not_configured');
  }
  return token;
}

export function notionConfigured() {
  return Boolean(process.env.NOTION_API_TOKEN?.trim());
}

/**
 * Builds the credentials the client needs. The token is read here and nowhere
 * else, and is passed by value so no other module reaches for the environment.
 */
export function notionAuth(signal?: AbortSignal) {
  return { token: notionToken(), version: notionApiVersion(), signal };
}

export { dataSourceId, appOrigin, notionApiVersion, NOTION_PAGES, type NotionDataSourceKey } from './resource-ids';
