import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geoFromAccuracy, geoFromPermission, geoMessage } from '../src/lib/geoStatus.ts';

test('permission granted → status comes from fixes; good vs weak GPS', () => {
  assert.equal(geoFromPermission({ granted: true }, true), null);
  assert.equal(geoFromAccuracy(8), 'ok');
  assert.equal(geoFromAccuracy(30), 'ok');
  assert.equal(geoFromAccuracy(31), 'weak');
  assert.equal(geoFromAccuracy(null), 'weak');
  assert.equal(geoMessage('ok', 5), null);
  assert.match(geoMessage('weak', 42.4)!.text, /GPS weak \(±42 m\)/);
});

test('permission denied / services off → blocking message with a path to Settings', () => {
  assert.equal(geoFromPermission({ granted: false, canAskAgain: false }, true), 'denied');
  assert.equal(geoFromPermission({ granted: true }, false), 'off');
  const d = geoMessage('denied', null)!;
  assert.equal(d.kind, 'danger'); assert.equal(d.action, 'settings'); assert.match(d.text, /required/);
  assert.equal(geoMessage('off', null)!.action, 'settings');
});

test('no guidance text claims background or locked-screen tracking', () => {
  for (const g of ['denied', 'off', 'weak'] as const) assert.doesNotMatch(geoMessage(g, 10)!.text, /background|locked|always/i);
});
