import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SUPPORT_CONTACT } from '../../src/lib/support-contact';

test('people can reach support privately, without a developer account', () => {
  assert.match(SUPPORT_CONTACT.email, /^[^@\s]+@[^@\s]+\.[a-z]+$/);
  assert.ok(SUPPORT_CONTACT.name.trim());
  for (const page of ['privacy', 'account-deletion']) {
    const source = readFileSync(`src/app/${page}/page.tsx`, 'utf8');
    assert.match(source, /<SupportContact \/>/, page);
    assert.doesNotMatch(source, /github\.com/, page);
  }
});

test('the privacy page and terms both say Noesis is for adults', () => {
  for (const page of ['privacy', 'terms']) {
    assert.match(readFileSync(`src/app/${page}/page.tsx`, 'utf8'), /made for adults 18 and over/, page);
  }
});
