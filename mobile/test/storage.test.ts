import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPersistence, landingFor, memoryKV, DEFAULT_PREFS } from '../src/lib/storage.ts';

test('profile, session and prefs survive an app restart (same device storage)', async () => {
  const kv = memoryKV();
  const p1 = createPersistence(kv);
  await p1.saveProfile({ name: 'Ana', color: '#1fe3b4', avatar: '🦊' });
  await p1.saveSession({ code: 'ABCD', playerId: 'p1', token: 't' });
  await p1.savePrefs({ serverUrl: 'wss://example.test/ws', haptics: false });

  const p2 = createPersistence(kv); // "restart"
  assert.deepEqual(await p2.loadProfile(), { name: 'Ana', color: '#1fe3b4', avatar: '🦊' });
  assert.deepEqual(await p2.loadSession(), { code: 'ABCD', playerId: 'p1', token: 't' });
  assert.deepEqual(await p2.loadPrefs(), { serverUrl: 'wss://example.test/ws', haptics: false });
});

test('landing screen at launch', async () => {
  const kv = memoryKV();
  const p = createPersistence(kv);
  assert.equal(landingFor(await p.loadProfile(), await p.loadSession()), 'character'); // first launch
  await p.saveProfile({ name: 'Ana', color: '#1fe3b4', avatar: '🦊' });
  assert.equal(landingFor(await p.loadProfile(), await p.loadSession()), 'home');
  await p.saveSession({ code: 'ABCD', playerId: 'p1', token: 't' });
  assert.equal(landingFor(await p.loadProfile(), await p.loadSession()), 'rejoining');
  await p.clearSession(); // left the game / session expired
  assert.equal(landingFor(await p.loadProfile(), await p.loadSession()), 'home');
});

test('corrupt or missing values fall back to safe defaults', async () => {
  const kv = memoryKV({ 'manhunt.profile': '{bad', 'manhunt.session': '{"code":1}', 'manhunt.prefs': 'null' });
  const p = createPersistence(kv);
  assert.equal(await p.loadProfile(), null);
  assert.equal(await p.loadSession(), null);
  assert.deepEqual(await p.loadPrefs(), DEFAULT_PREFS);
});
