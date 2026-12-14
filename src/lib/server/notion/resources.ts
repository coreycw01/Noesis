import { retrieveDataSource, retrieveSelf, type NotionAuth, type NotionDataSource } from './client';
import type { NotionDataSourceKey } from './resource-ids';

/**
 * Validates that the Notion databases match what the integration expects before
 * any record is written to them (spec §13 step 3). A schema drift — a renamed
 * property, a removed select option — is reported rather than discovered
 * halfway through a sync.
 */

/** Properties every collection database carries (spec §4). */
const COMMON_PROPERTIES: Record<string, string> = {
  Name: 'title',
  'Noesis ID': 'rich_text',
  'Workspace ID': 'rich_text',
  Stage: 'select',
  Endorsement: 'select',
  Development: 'number',
  'Source URL': 'url',
  'Review priority': 'select',
  'User words': 'rich_text',
  'AI analysis': 'rich_text',
};

const COLLECTION_SPECIFIC: Record<string, Record<string, string>> = {
  concepts: { Definition: 'rich_text' },
  inquiries: { Question: 'rich_text', Conclusion: 'rich_text' },
  positions: { Claim: 'rich_text', Evidence: 'rich_text', Challenges: 'rich_text' },
  practices: { Protocol: 'rich_text', Outcomes: 'rich_text' },
  evolution: { 'Previous position': 'rich_text', 'Revised position': 'rich_text', 'Decision date': 'date' },
};

/** Candidate answers to an inquiry, one row each (inbound import). */
const CANDIDATE_ANSWER_PROPERTIES: Record<string, string> = {
  Name: 'title',
  'Noesis ID': 'rich_text',
  'Workspace ID': 'rich_text',
  Statement: 'rich_text',
  Confidence: 'number',
  Support: 'rich_text',
  Objection: 'rich_text',
  Consequence: 'rich_text',
  Inquiry: 'relation',
};

/** The Attention Center has its own shape (spec §8). */
const ATTENTION_PROPERTIES: Record<string, string> = {
  Name: 'title',
  'Review ID': 'rich_text',
  'Workspace ID': 'rich_text',
  Kind: 'select',
  Priority: 'select',
  Decision: 'select',
  'Source URL': 'url',
  'Comparison URL': 'url',
  Evidence: 'rich_text',
  'Proposed change': 'rich_text',
  'User decision': 'rich_text',
  'Decision date': 'date',
};

const EXPECTED_OPTIONS: Record<string, string[]> = {
  Stage: ['Draft', 'Developing', 'Review ready', 'Reviewed'],
  Endorsement: ['Exploring', 'Testing', 'Endorsed', 'Rejected', 'Deferred'],
  'Review priority': ['Normal', 'High'],
  Priority: ['Normal', 'High'],
  Kind: ['Maturity', 'Contradiction', 'Extension', 'Profile proposal', 'Qualification', 'Import'],
  Decision: ['Pending', 'Discussing', 'Approved', 'Rejected', 'Deferred'],
};

export function expectedPropertiesFor(key: NotionDataSourceKey) {
  if (key === 'attention') return ATTENTION_PROPERTIES;
  if (key === 'candidateAnswers') return CANDIDATE_ANSWER_PROPERTIES;
  return { ...COMMON_PROPERTIES, ...(COLLECTION_SPECIFIC[key] || {}) };
}

export interface SchemaValidation {
  key: NotionDataSourceKey;
  dataSourceId: string;
  ok: boolean;
  missing: string[];
  wrongType: Array<{ property: string; expected: string; actual: string }>;
  missingOptions: Array<{ property: string; options: string[] }>;
  /** Properties present in Notion that the integration does not write. Not an error. */
  extra: string[];
}

function selectOptionNames(definition: Record<string, unknown>): string[] {
  const select = definition.select as { options?: Array<{ name?: string }> } | undefined;
  return (select?.options || []).map((option) => option.name || '').filter(Boolean);
}

export function validateSchema(key: NotionDataSourceKey, source: NotionDataSource): SchemaValidation {
  const expected = expectedPropertiesFor(key);
  const actual = source.properties || {};
  const missing: string[] = [];
  const wrongType: SchemaValidation['wrongType'] = [];
  const missingOptions: SchemaValidation['missingOptions'] = [];

  for (const [property, type] of Object.entries(expected)) {
    const definition = actual[property];
    if (!definition) { missing.push(property); continue; }
    if (definition.type !== type) {
      wrongType.push({ property, expected: type, actual: definition.type });
      continue;
    }
    const expectedOptions = EXPECTED_OPTIONS[property];
    if (expectedOptions && definition.type === 'select') {
      const present = new Set(selectOptionNames(definition as Record<string, unknown>));
      const absent = expectedOptions.filter((option) => !present.has(option));
      if (absent.length) missingOptions.push({ property, options: absent });
    }
  }

  const extra = Object.keys(actual).filter((property) => !(property in expected));

  return {
    key,
    dataSourceId: source.id,
    ok: missing.length === 0 && wrongType.length === 0 && missingOptions.length === 0,
    missing,
    wrongType,
    missingOptions,
    extra,
  };
}

export interface ConnectionReport {
  configured: boolean;
  /** Whether the token authenticated at all. */
  authenticated: boolean;
  integrationName?: string;
  workspaceName?: string;
  workspaceId?: string;
  dataSources: SchemaValidation[];
  /** Data sources the token cannot see — almost always a missing page share. */
  unreachable: Array<{ key: NotionDataSourceKey; dataSourceId: string; reason: string }>;
  ok: boolean;
}

const ALL_KEYS: NotionDataSourceKey[] = ['concepts', 'inquiries', 'positions', 'practices', 'evolution', 'attention'];

/**
 * Read-only connection test (spec §11: "begin with read-only connection
 * testing"). Writes nothing, creates nothing.
 */
export async function testConnection(
  auth: NotionAuth,
  resolveDataSourceId: (key: NotionDataSourceKey) => string,
): Promise<ConnectionReport> {
  const self = await retrieveSelf(auth);
  const dataSources: SchemaValidation[] = [];
  const unreachable: ConnectionReport['unreachable'] = [];

  for (const key of ALL_KEYS) {
    const id = resolveDataSourceId(key);
    try {
      const source = await retrieveDataSource(auth, id);
      dataSources.push(validateSchema(key, source));
    } catch (error) {
      unreachable.push({
        key,
        dataSourceId: id,
        reason: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return {
    configured: true,
    authenticated: true,
    integrationName: self.name,
    workspaceName: self.bot?.workspace_name,
    workspaceId: self.bot?.workspace_id,
    dataSources,
    unreachable,
    ok: unreachable.length === 0 && dataSources.every((entry) => entry.ok),
  };
}
