import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import capacitor from '../../capacitor.config';
import { buildDemoWorkspace } from '../../src/lib/demo-workspace';
import { isKnownNoesisPath } from '../../src/lib/noesis-routes';
import { REVIEW_ACCOUNT_EMAIL } from '../../src/lib/review-workspace-config';
import { noesisUserError } from '../../src/lib/user-facing-errors';

test('the Android app shows its own page with a way back when Noesis cannot load', () => {
  const page = capacitor.server?.errorPath;
  assert.ok(page);
  const html = readFileSync(join(capacitor.webDir!, page), 'utf8');
  assert.match(html, /<button[^>]*>\s*Try again/);
  // Retry has to open the same address the app starts at.
  assert.ok(html.includes(`'${capacitor.server!.url}'`));
});

test('error messages never name the services Noesis runs on or ask people to configure them', () => {
  for (const cause of ['app check failed', 'missing api key', 'permission-denied', 'network request failed', 'quota exceeded']) {
    assert.doesNotMatch(noesisUserError(new Error(cause), 'Try again.'), /firebase|firestore|server environment|app check|provider setup|rollout/i, cause);
  }
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? files(join(dir, entry.name)) : entry.name.endsWith('.tsx') ? [join(dir, entry.name)] : []);
  // The setup screen is for developers running Noesis without a configuration.
  const allowed = /NoesisProviders\.tsx$|app[\\/]privacy[\\/]page\.tsx$/;
  const shown = [...files('src/components'), ...files('src/app')].filter((file) => !allowed.test(file)).flatMap((file) =>
    readFileSync(file, 'utf8').split('\n').flatMap((line, index) =>
      /^\s*(import|\/\/|\*|\/\*)/.test(line) || !/(description|title|nextStep|return|\?|:)\s*[=:]?\s*[`'"][^`'"]*\b(Firebase|Firestore)\b\s|>[^<{]*\b(Firebase|Firestore)\b/.test(line) ? [] : [`${file}:${index + 1}`]));
  assert.deepEqual(shown, []);
});

test('unknown addresses are not quietly shown as My Desk', () => {
  for (const path of ['/demo', '/demo/home', '/demo/concepts/abc', '/review/atlas', '/demo/exercises/forge/concept/x']) assert.equal(isKnownNoesisPath(path), true, path);
  for (const path of ['/demo/nothing-here', '/review/xyz/abc']) assert.equal(isKnownNoesisPath(path), false, path);
});

test('the public demo does not show a real mailbox', () => {
  assert.equal(JSON.stringify(buildDemoWorkspace('demo')).includes(REVIEW_ACCOUNT_EMAIL), false);
});
