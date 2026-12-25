import assert from 'node:assert/strict';
import test from 'node:test';
import { clientAddress, contentReportSchema } from '../../src/lib/content-report';

test('a report needs a known reason and a matching subject', () => {
  assert.equal(contentReportSchema.safeParse({ kind: 'ai', reason: 'harmful', content: 'text' }).success, true);
  assert.equal(contentReportSchema.safeParse({ kind: 'ai', reason: 'harmful' }).success, false);
  assert.equal(contentReportSchema.safeParse({ kind: 'public', reason: 'spam', target: '/p/some-slug/' }).success, true);
  assert.equal(contentReportSchema.safeParse({ kind: 'public', reason: 'spam', target: 'https://elsewhere.test/p/x/' }).success, false);
  assert.equal(contentReportSchema.safeParse({ kind: 'public', reason: 'spam', target: '/settings/' }).success, false);
  assert.equal(contentReportSchema.safeParse({ kind: 'public', reason: 'nope', target: '/p/some-slug/' }).success, false);
});

test('the visitor limit uses the address the host added, not one the visitor sent', () => {
  assert.equal(clientAddress('9.9.9.9, 203.0.113.7, 35.0.0.1'), '203.0.113.7');
  assert.equal(clientAddress('203.0.113.7'), '203.0.113.7');
  assert.equal(clientAddress(null), 'unknown');
});
