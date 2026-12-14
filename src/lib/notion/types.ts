/**
 * Shared types for the Notion knowledge-layer integration.
 *
 * Nothing here touches the network or Firestore, so it is safe on both sides of
 * the wire and testable without either.
 */

/** The six collections §4 of the integration spec supports. */
export const NOTION_COLLECTIONS = ['concepts', 'inquiries', 'positions', 'practices', 'evolution'] as const;
export type NotionCollection = (typeof NOTION_COLLECTIONS)[number];

/**
 * The philosophical profile is deliberately NOT a member of NotionCollection.
 * Sync iterates NOTION_COLLECTIONS; keeping the profile out of that union means
 * no sync path can reach it even by accident. It moves only through the
 * approval gateway.
 */
export const NOTION_PROFILE_TARGET = 'profile' as const;

export const NOTION_STAGES = ['Draft', 'Developing', 'Review ready', 'Reviewed'] as const;
export type NotionStage = (typeof NOTION_STAGES)[number];

export const NOTION_ENDORSEMENTS = ['Exploring', 'Testing', 'Endorsed', 'Rejected', 'Deferred'] as const;
export type NotionEndorsement = (typeof NOTION_ENDORSEMENTS)[number];

export const NOTION_PRIORITIES = ['Normal', 'High'] as const;
export type NotionPriority = (typeof NOTION_PRIORITIES)[number];

export const NOTION_REVIEW_KINDS = [
  'Maturity',
  'Contradiction',
  'Extension',
  'Profile proposal',
  'Qualification',
  /** A row created in Notion, asking to become a Noesis record (inbound import). */
  'Import',
] as const;
export type NotionReviewKind = (typeof NOTION_REVIEW_KINDS)[number];

export const NOTION_DECISIONS = ['Pending', 'Discussing', 'Approved', 'Rejected', 'Deferred'] as const;
export type NotionDecision = (typeof NOTION_DECISIONS)[number];

/**
 * Which Firestore collection backs each Notion database.
 *
 * `evolution` reads positionVersions (reviewed revisions), not the timeline
 * activity feed — see the audit, §4.2.
 */
export const NOTION_SOURCE_COLLECTIONS: Record<NotionCollection, string> = {
  concepts: 'concepts',
  inquiries: 'questions',
  positions: 'vault',
  practices: 'practices',
  evolution: 'positionVersions',
};

/** The shape every collection mapper produces. Field order is irrelevant; the hash sorts keys. */
export interface NotionRecordFields {
  /** Notion title property. */
  name: string;
  /** Collection-specific text properties, keyed by the exact Notion property name. */
  specific: Record<string, string>;
  stage: NotionStage;
  endorsement: NotionEndorsement;
  /** 0–100. */
  development: number;
  reviewPriority: NotionPriority;
  sourceUrl: string;
  /** Text the user wrote. Never AI output. Preserved verbatim. */
  userWords: string;
  /** AI interpretation, kept strictly separate from userWords (spec §11). */
  aiAnalysis: string;
  /** Only Evolution uses this. ISO date (YYYY-MM-DD). */
  decisionDate?: string;
  /** Overflow that exceeded a property's size limit, written to page content instead. */
  overflow?: Array<{ heading: string; body: string }>;
}

/** A record ready to be pushed, with the identity needed to find its Notion page again. */
export interface NotionSyncRecord {
  collection: NotionCollection;
  /** Firestore document ID. */
  noesisId: string;
  /** Owning Noesis workspace. Carried from day one for the multi-workspace future (spec §10). */
  workspaceId: string;
  fields: NotionRecordFields;
  /** Content hash of `fields`; the change detector. */
  contentHash: string;
  /** The record's own dateUpdated, ISO. */
  noesisUpdatedAt: string;
}

export type SyncDirection = 'push' | 'pull' | 'none';
export type ConflictState = 'clean' | 'conflict' | 'error';

/** Persistent mapping between a Noesis record and its Notion page (spec §3). */
export interface NotionLinkRecord {
  id: string;
  collection: NotionCollection;
  noesisId: string;
  workspaceId: string;
  notionPageId: string;
  notionDataSourceId: string;
  /** Hash of the fields as they stood at the last successful sync, both sides agreeing. */
  syncedContentHash: string;
  /** Noesis dateUpdated at last sync. */
  syncedNoesisUpdatedAt: string;
  /** Notion last_edited_time at last sync. Detects an authorized Notion edit. */
  syncedNotionEditedAt: string;
  lastSyncedAt: string;
  lastDirection: SyncDirection;
  conflictState: ConflictState;
  lastError?: string;
  schemaVersion: number;
}

export interface NotionReviewItem {
  id: string;
  reviewId: string;
  workspaceId: string;
  kind: NotionReviewKind;
  priority: NotionPriority;
  decision: NotionDecision;
  name: string;
  evidence: string;
  proposedChange: string;
  sourceUrl: string;
  comparisonUrl: string;
  userDecision: string;
  decisionDate: string;
  /** Stable identity used to avoid raising the same observation twice (spec §8). */
  dedupeKey: string;
  notionPageId?: string;
  createdAt: string;
  updatedAt: string;
  /** Set when deferred; the item stays silent until this passes. */
  snoozedUntil?: string;
}

export const NOTION_SCHEMA_VERSION = 1;
