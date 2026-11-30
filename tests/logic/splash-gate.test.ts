import test from 'node:test';
import assert from 'node:assert/strict';
import { SPLASH_INTERVAL_MS, splashIsDue, markSplashShown } from '../../src/lib/splash-gate';

const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, value); },
  },
};

test('the opening plays on a device that has never seen it', () => {
  store.clear();
  assert.equal(splashIsDue(1_000_000), true);
});

test('it does not play again within the interval', () => {
  store.clear();
  markSplashShown(1_000_000);
  assert.equal(splashIsDue(1_000_000 + SPLASH_INTERVAL_MS - 1), false);
});

test('it plays again once the interval has passed', () => {
  store.clear();
  markSplashShown(1_000_000);
  assert.equal(splashIsDue(1_000_000 + SPLASH_INTERVAL_MS), true);
});

test('a clock that moved backwards does not lock it out until it catches up', () => {
  store.clear();
  markSplashShown(5_000_000);
  assert.equal(splashIsDue(1_000_000), true);
});
