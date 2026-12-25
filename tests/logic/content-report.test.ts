import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { addressBlock, clientAddress, contentReportSchema } from '../../src/lib/content-report';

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

test('addresses in one IPv6 block count as one visitor', () => {
  assert.equal(addressBlock('2001:db8:1:2:aaaa::1'), addressBlock('2001:0db8:0001:0002:ffff:1:2:3'));
  assert.notEqual(addressBlock('2001:db8:1:2::1'), addressBlock('2001:db8:1:3::1'));
  assert.equal(addressBlock('::1'), '0:0:0:0::/64');
  assert.equal(addressBlock('203.0.113.7'), '203.0.113.7');
  assert.equal(addressBlock('unknown'), 'unknown');
});

test('another website cannot send reports through its visitors, and each reported response gets its own control', () => {
  const route = readFileSync('src/app/api/report/route.ts', 'utf8');
  assert.ok(route.indexOf("startsWith('application/json')") < route.indexOf('enforceUsageLimit('));
  assert.match(route, /publicPageExists/);
  assert.match(readFileSync('src/components/ai/ReportAiResponse.tsx', 'utf8'), /key=\{content\}/);
});
