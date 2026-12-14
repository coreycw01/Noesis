/**
 * Read-only Notion connection check.
 *
 * Exercises the same client and validation the API route uses, outside Next, so
 * the connection can be verified from a terminal before deploying.
 *
 *   NOTION_API_TOKEN=... npx tsx scripts/notion-connection-check.ts
 *
 * Writes nothing to Notion. Prints no part of the token.
 */

import { EnvHttpProxyAgent, setGlobalDispatcher } from 'undici';
import { testConnection } from '../src/lib/server/notion/resources';

// Development convenience only. Node's global fetch ignores HTTPS_PROXY, so a
// workstation or sandbox behind a proxy cannot reach Notion without this.
// App Hosting has no proxy, so nothing here runs in deployment.
if (process.env.HTTPS_PROXY || process.env.https_proxy) {
  setGlobalDispatcher(new EnvHttpProxyAgent());
}
import { dataSourceId, notionApiVersion } from '../src/lib/server/notion/resource-ids';

// The script reads the token itself rather than importing config.ts, which is
// marked server-only and therefore not loadable outside the Next runtime.
const token = process.env.NOTION_API_TOKEN?.trim() || '';
const notionConfigured = () => Boolean(token);
import { NotionApiError } from '../src/lib/server/notion/client';

async function main() {
  if (!notionConfigured()) {
    console.error('NOTION_API_TOKEN is not set.');
    process.exit(2);
  }

  try {
    const report = await testConnection({ token, version: notionApiVersion(), signal: AbortSignal.timeout(90_000) }, dataSourceId);
    console.log(`Integration : ${report.integrationName ?? '(unnamed)'}`);
    console.log(`Workspace   : ${report.workspaceName ?? '(unknown)'} [${report.workspaceId ?? '-'}]`);
    console.log('');

    for (const source of report.dataSources) {
      const status = source.ok ? 'OK    ' : 'DRIFT ';
      console.log(`${status} ${source.key.padEnd(10)} ${source.dataSourceId}`);
      if (source.missing.length) console.log(`         missing properties: ${source.missing.join(', ')}`);
      for (const entry of source.wrongType) {
        console.log(`         ${entry.property}: expected ${entry.expected}, found ${entry.actual}`);
      }
      for (const entry of source.missingOptions) {
        console.log(`         ${entry.property}: missing options ${entry.options.join(', ')}`);
      }
      if (source.extra.length) console.log(`         extra (ignored): ${source.extra.join(', ')}`);
    }

    for (const entry of report.unreachable) {
      console.log(`UNREACH ${entry.key.padEnd(10)} ${entry.dataSourceId}`);
      console.log(`         ${entry.reason}`);
    }

    console.log('');
    console.log(report.ok ? 'Connection OK: every database is reachable and matches the expected schema.' : 'Connection NOT ready. See above.');
    process.exit(report.ok ? 0 : 1);
  } catch (error) {
    if (error instanceof NotionApiError) {
      console.error(`Notion error ${error.status} (${error.code}): ${error.message}`);
      process.exit(1);
    }
    throw error;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
