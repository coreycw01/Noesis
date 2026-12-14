import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NotionApiError,
  backoffDelay,
  notionRequest,
  queryDataSource,
  type NotionAuth,
} from '../../src/lib/server/notion/client';
import {
  RICH_TEXT_ITEM_LIMIT,
  dateProperty,
  numberProperty,
  readText,
  richText,
  selectProperty,
  splitForProperty,
  urlProperty,
} from '../../src/lib/notion/properties';

const noSleep = async () => {};

function auth(fetchImpl: typeof fetch): NotionAuth {
  return { token: 'test-token', version: '2026-12-01', fetchImpl, sleepImpl: noSleep, signal: undefined };
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

test('a successful request returns the parsed body and sends the verified headers', async () => {
  let seen: Request | undefined;
  const call: typeof fetch = async (input, init) => {
    seen = new Request(input as string, init);
    return json({ object: 'user', id: 'u1' });
  };
  const result = await notionRequest<{ id: string }>(auth(call), '/users/me');
  assert.equal(result.id, 'u1');
  assert.equal(seen?.headers.get('authorization'), 'Bearer test-token');
  assert.equal(seen?.headers.get('notion-version'), '2026-12-01');
});

test('a rate limited request is retried and honours Retry-After', async () => {
  let attempts = 0;
  const delays: number[] = [];
  const call: typeof fetch = async () => {
    attempts += 1;
    if (attempts === 1) {
      return json({ object: 'error', code: 'rate_limited', message: 'slow down' }, 429, { 'retry-after': '2' });
    }
    return json({ object: 'user', id: 'u1' });
  };
  const result = await notionRequest<{ id: string }>(
    { ...auth(call), sleepImpl: async (ms) => { delays.push(ms); } },
    '/users/me',
  );
  assert.equal(result.id, 'u1');
  assert.equal(attempts, 2);
  assert.deepEqual(delays, [2_000]);
});

test('Retry-After is preferred over backoff, and backoff is bounded and jittered', () => {
  assert.equal(backoffDelay(0, '5'), 5_000);
  assert.equal(backoffDelay(3, '120'), 60_000);
  // Without a header the delay grows but stays inside the ceiling.
  assert.ok(backoffDelay(0, null, () => 0) >= 250);
  assert.ok(backoffDelay(10, null, () => 1) <= 15_000);
});

test('a permanent error is not retried', async () => {
  let attempts = 0;
  const call: typeof fetch = async () => {
    attempts += 1;
    return json({ object: 'error', status: 404, code: 'object_not_found', message: 'Could not find database' }, 404);
  };
  await assert.rejects(
    notionRequest(auth(call), '/data_sources/x'),
    (error: unknown) => error instanceof NotionApiError && error.status === 404 && error.code === 'object_not_found',
  );
  assert.equal(attempts, 1);
});

test('a write that returns 503 is never repeated and carries its retry guidance', async () => {
  let attempts = 0;
  const call: typeof fetch = async () => {
    attempts += 1;
    return json({
      object: 'error',
      status: 503,
      code: 'service_unavailable',
      message: 'The change was saved, but the response could not be built in time.',
      additional_data: {
        retry_guidance: ['Read the object again to confirm the saved change.', 'Do not repeat the write.'],
        committed_resource_id: 'page-123',
      },
    }, 503);
  };

  await assert.rejects(
    notionRequest(auth(call), '/pages', { method: 'POST', body: {}, isWrite: true }),
    (error: unknown) => {
      assert.ok(error instanceof NotionApiError);
      assert.equal(error.status, 503);
      // The decisive bit: the caller is told the write may have landed.
      assert.equal(error.possiblyCommitted, true);
      assert.equal(error.committedResourceId, 'page-123');
      return true;
    },
  );
  assert.equal(attempts, 1, 'a write must not be repeated after 503');
});

test('the token never appears in a thrown error', async () => {
  const call: typeof fetch = async () =>
    json({ object: 'error', status: 401, code: 'unauthorized', message: 'API token is invalid.' }, 401);
  const error = await notionRequest(auth(call), '/users/me').catch((caught: unknown) => caught);
  const serialized = JSON.stringify({
    message: (error as Error).message,
    stack: (error as Error).stack,
    ...(error as object),
  });
  assert.ok(!serialized.includes('test-token'));
});

test('paging follows the cursor and stops when it stops advancing', async () => {
  const bodies: Array<Record<string, unknown>> = [];
  const pages = [
    { object: 'list', results: [{ id: 'a' }], has_more: true, next_cursor: 'cursor-1' },
    { object: 'list', results: [{ id: 'b' }], has_more: true, next_cursor: 'cursor-1' },
  ];
  let index = 0;
  const call: typeof fetch = async (_input, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return json(pages[Math.min(index++, pages.length - 1)]);
  };

  const seen: string[] = [];
  for await (const row of queryDataSource<{ id: string }>(auth(call), 'ds-1', { filter: { x: 1 } })) {
    seen.push(row.id);
  }

  // A repeated cursor ends the walk instead of looping forever.
  assert.deepEqual(seen, ['a', 'b']);
  assert.equal(bodies[0].start_cursor, undefined);
  assert.equal(bodies[1].start_cursor, 'cursor-1');
  // Filters are held identical across pages, as the pagination contract requires.
  assert.deepEqual(bodies[0].filter, { x: 1 });
  assert.deepEqual(bodies[1].filter, { x: 1 });
  assert.equal(bodies[0].page_size, 100);
});

test('user text survives the property round trip exactly', () => {
  const quotation = 'He wrote: "the unexamined life is not worth living" — and meant it, precisely.\n\n  Indented, with  double  spaces.';
  assert.equal(readText({ rich_text: richText(quotation) }), quotation);
});

test('text past one rich text item is split without losing or altering a character', () => {
  const long = 'x'.repeat(RICH_TEXT_ITEM_LIMIT) + 'TAIL';
  const items = richText(long);
  assert.equal(items.length, 2);
  assert.equal(items[0].text.content.length, RICH_TEXT_ITEM_LIMIT);
  assert.equal(items[1].text.content, 'TAIL');
  assert.equal(items.map((item) => item.text.content).join(''), long);
});

test('text beyond the property budget overflows rather than being truncated away', () => {
  const body = 'y'.repeat(5_000);
  const { head, overflow } = splitForProperty(body, 4_000);
  assert.equal(head.length, 4_000);
  assert.equal(overflow.length, 1_000);
  assert.equal(head + overflow, body);
});

test('scalar properties take the shapes the API documents', () => {
  assert.deepEqual(selectProperty('Review ready'), { select: { name: 'Review ready' } });
  assert.deepEqual(selectProperty(''), { select: null });
  assert.deepEqual(numberProperty(72), { number: 72 });
  assert.deepEqual(numberProperty(undefined), { number: null });
  assert.deepEqual(dateProperty('2026-12-07T13:45:00.000Z'), { date: { start: '2026-12-07' } });
  assert.deepEqual(dateProperty(''), { date: null });
  assert.deepEqual(urlProperty('https://example.test/a/'), { url: 'https://example.test/a/' });
  // Past the documented 2000-character ceiling the URL is dropped, not sent and rejected.
  assert.deepEqual(urlProperty(`https://example.test/${'a'.repeat(2_100)}`), { url: null });
});
