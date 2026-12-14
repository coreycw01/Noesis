/**
 * Turns mapped fields into the exact request bodies the Notion API takes, and
 * reads them back.
 */

import {
  dateProperty,
  headingBlock,
  numberProperty,
  paragraphBlocks,
  readDate,
  readNumber,
  readSelect,
  readText,
  readUrl,
  selectProperty,
  textProperty,
  titleProperty,
  urlProperty,
} from './properties';
import type { NotionRecordFields } from './types';
import { NOTION_ENDORSEMENTS, NOTION_PRIORITIES, NOTION_STAGES } from './types';

export interface RecordIdentity {
  noesisId: string;
  workspaceId: string;
}

/** Property payload for a create or update. */
export function notionProperties(fields: NotionRecordFields, identity: RecordIdentity) {
  const properties: Record<string, unknown> = {
    Name: titleProperty(fields.name),
    'Noesis ID': textProperty(identity.noesisId),
    'Workspace ID': textProperty(identity.workspaceId),
    Stage: selectProperty(fields.stage),
    Endorsement: selectProperty(fields.endorsement),
    Development: numberProperty(Math.max(0, Math.min(100, Math.round(fields.development)))),
    'Source URL': urlProperty(fields.sourceUrl),
    'Review priority': selectProperty(fields.reviewPriority),
    'User words': textProperty(fields.userWords),
    'AI analysis': textProperty(fields.aiAnalysis),
  };

  for (const [name, value] of Object.entries(fields.specific)) {
    properties[name] = name === 'Decision date' ? dateProperty(value) : textProperty(value);
  }
  if (fields.decisionDate) properties['Decision date'] = dateProperty(fields.decisionDate);

  return properties;
}

/** Page content blocks for anything that did not fit in a property. */
export function overflowBlocks(fields: NotionRecordFields) {
  const blocks: unknown[] = [];
  for (const entry of fields.overflow || []) {
    blocks.push(headingBlock(entry.heading));
    blocks.push(...paragraphBlocks(entry.body));
  }
  // Notion caps a request at 100 block elements.
  return blocks.slice(0, 100);
}

/** Reads a Notion page's properties back into the mapped-field shape. */
export function readFields(properties: Record<string, unknown>, specificNames: string[]): NotionRecordFields {
  const stage = readSelect(properties.Stage);
  const endorsement = readSelect(properties.Endorsement);
  const priority = readSelect(properties['Review priority']);
  const specific: Record<string, string> = {};
  for (const name of specificNames) {
    specific[name] = name === 'Decision date' ? readDate(properties[name]) : readText(properties[name]);
  }

  return {
    name: readText(properties.Name),
    specific,
    stage: (NOTION_STAGES as readonly string[]).includes(stage) ? (stage as NotionRecordFields['stage']) : 'Draft',
    endorsement: (NOTION_ENDORSEMENTS as readonly string[]).includes(endorsement)
      ? (endorsement as NotionRecordFields['endorsement'])
      : 'Exploring',
    development: readNumber(properties.Development) ?? 0,
    reviewPriority: (NOTION_PRIORITIES as readonly string[]).includes(priority)
      ? (priority as NotionRecordFields['reviewPriority'])
      : 'Normal',
    sourceUrl: readUrl(properties['Source URL']),
    userWords: readText(properties['User words']),
    aiAnalysis: readText(properties['AI analysis']),
    decisionDate: readDate(properties['Decision date']) || undefined,
  };
}

export function readNoesisId(properties: Record<string, unknown>) {
  return readText(properties['Noesis ID']).trim();
}

export function readWorkspaceId(properties: Record<string, unknown>) {
  return readText(properties['Workspace ID']).trim();
}

/**
 * Finds an existing row for a Noesis record, so a sync never creates a second one.
 *
 * Scoped by Workspace ID as well as Noesis ID: if a data source ever holds rows
 * from more than one workspace, a record must never adopt another workspace's
 * page just because the document IDs coincide.
 */
export function noesisIdFilter(noesisId: string, workspaceId: string) {
  return {
    and: [
      { property: 'Noesis ID', rich_text: { equals: noesisId } },
      { property: 'Workspace ID', rich_text: { equals: workspaceId } },
    ],
  };
}
