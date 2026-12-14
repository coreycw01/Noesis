/**
 * Notion resource identifiers. No credentials live here, so this module stays
 * importable from scripts and tests. The token is handled only in config.ts,
 * which carries the `server-only` marker.
 */

/**
 * The data sources created for this workspace (integration spec §2).
 * Resolved from the environment where present, so a second workspace can be
 * pointed at different databases later (spec §10) without a code change.
 */
export const NOTION_DATA_SOURCES = {
  concepts: '42e715ba-27de-818f-9e7a-000bfc9d7c63',
  inquiries: '42e715ba-27de-81e6-8c19-000b29bc21f9',
  positions: '42e715ba-27de-8182-9ead-000bc9a609ef',
  practices: '42e715ba-27de-8116-aefa-000b8f1d166e',
  evolution: '42e715ba-27de-81cf-ab5c-000b38a11635',
  attention: '42e715ba-27de-81cd-ba11-000bf822ba5b',
  /**
   * One row per candidate answer, related to Inquiries. Added because the
   * Inquiries database had no structured place for candidate answers, so an
   * assistant writing them had to flatten several answers, each with its own
   * support and objection, into one prose property — which no import could
   * reliably take apart again.
   */
  candidateAnswers: '42f715ba-27de-81b1-ba6c-000b5422bba5',
} as const;

export const NOTION_PAGES = {
  workspace: '42e715ba-27de-815a-93d2-fa2766a30577',
  philosophicalProfile: '42e715ba-27de-81d8-a4ec-fe3182857b78',
} as const;

export type NotionDataSourceKey = keyof typeof NOTION_DATA_SOURCES;

export function dataSourceId(key: NotionDataSourceKey) {
  const override = process.env[`NOTION_DATA_SOURCE_${key.toUpperCase()}`]?.trim();
  return override || NOTION_DATA_SOURCES[key];
}

/**
 * Verified against the live API: a bad version header is rejected with the
 * supported set, which as of 2026-12-06 ends at 2026-12-01.
 */
export const DEFAULT_NOTION_API_VERSION = '2026-12-01';

export function notionApiVersion() {
  return process.env.NOTION_API_VERSION?.trim() || DEFAULT_NOTION_API_VERSION;
}

/** The origin used to build deep links back into the app from Notion rows. */
export function appOrigin() {
  const configured = process.env.NOESIS_APP_ORIGIN?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  return project ? `https://noesis-0--${project}.us-east4.hosted.app` : '';
}
