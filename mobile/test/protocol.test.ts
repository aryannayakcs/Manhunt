// Contract tests: the mobile client's protocol module against the real server code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ClientMessageSchema } from '../../server/src/protocol.ts';
import { Game } from '../../server/src/game.ts';
import type { ServerMessage as ServerSideMessage } from '../../server/src/protocol.ts';
import {
  encodeClientMessage, parseServerMessage, normalizeCode, isValidCode, EVENT_NAMES,
  type ClientMessage, type GameState,
} from '../src/lib/protocol.ts';

const CLIENT_SAMPLES: ClientMessage[] = [
  { type: 'create_game', name: 'Ana', color: '#1fe3b4', avatar: '🦊' },
  { type: 'join_game', code: 'ABCD', name: 'Ben', color: '#ff5a2c', avatar: '🐺' },
  { type: 'rejoin', code: 'ABCD', playerId: 'p1', token: 't1' },
  { type: 'leave' },
  { type: 'update_profile', name: 'Ana', color: '#5aa9ff', avatar: '🦉' },
  { type: 'update_settings', settings: { durationMin: 30, zone: { center: { lat: 1, lng: 2 }, radiusM: 300 } } },
  { type: 'set_role', playerId: 'p2', role: 'chaser' },
  { type: 'kick', playerId: 'p2' },
  { type: 'transfer_host', playerId: 'p2' },
  { type: 'start_game' }, { type: 'pause' }, { type: 'resume' }, { type: 'end_game' }, { type: 'rematch' },
  { type: 'location', lat: 40.78, lng: -73.96, accuracy: 6, heading: null },
  { type: 'catch', runnerId: 'p3' },
  { type: 'catch_response', catchId: 'c1', accept: false },
  { type: 'ping' },
];

test('every client message the app sends is accepted by the server schema', () => {
  for (const m of CLIENT_SAMPLES) {
    const r = ClientMessageSchema.safeParse(JSON.parse(encodeClientMessage(m)));
    assert.ok(r.success, `${m.type}: ${r.success ? '' : JSON.stringify(r.error.issues)}`);
  }
});

test('the samples cover every client message type the server knows', () => {
  const serverTypes = ClientMessageSchema.options.map((o) => o.shape.type.value).sort();
  const ours = [...new Set(CLIENT_SAMPLES.map((m) => m.type))].sort();
  assert.deepEqual(ours, serverTypes);
});

function realMessages() {
  const inbox: ServerSideMessage[] = [];
  const game = new Game('TEST', (_id, msg) => inbox.push(msg), { now: () => 1_000_000 });
  const a = game.addPlayer({ name: 'A', color: '#112233' });
  const b = game.addPlayer({ name: 'B', color: '#445566' });
  game.handle(a.id, { type: 'update_settings', settings: { zone: { center: { lat: 40.78, lng: -73.96 }, radiusM: 200 } } });
  game.handle(a.id, { type: 'start_game' });
  return { inbox, game, a, b };
}

test('parses joined, state, event, error, kicked and pong frames', () => {
  const joined = parseServerMessage(JSON.stringify({ type: 'joined', code: 'ABCD', playerId: 'p1', token: 'tok' }));
  assert.deepEqual(joined, { type: 'joined', code: 'ABCD', playerId: 'p1', token: 'tok' });

  const { inbox, game, a } = realMessages();
  const state = parseServerMessage(JSON.stringify({ type: 'state', state: game.stateFor(a.id) }));
  assert.equal(state?.type, 'state');
  const s = (state as { state: GameState }).state;
  assert.equal(s.code, 'TEST');
  assert.equal(s.phase, 'headstart');
  assert.equal(s.players.length, 2);

  // Every frame the server actually emitted for this game parses.
  assert.ok(inbox.length > 0);
  for (const m of inbox) assert.notEqual(parseServerMessage(JSON.stringify(m)), null, `failed: ${m.type}`);
  const started = inbox.find((m) => m.type === 'event' && m.event === 'game_started');
  assert.ok(started, 'server emitted game_started');
  const ev = parseServerMessage(JSON.stringify(started));
  assert.equal(ev?.type, 'event');

  assert.deepEqual(parseServerMessage('{"type":"error","code":"no_game","message":"No game with code ABCD."}'),
    { type: 'error', code: 'no_game', message: 'No game with code ABCD.' });
  assert.deepEqual(parseServerMessage('{"type":"kicked"}'), { type: 'kicked' });
  assert.deepEqual(parseServerMessage('{"type":"pong"}'), { type: 'pong' });
});

test('rejects malformed frames instead of throwing', () => {
  for (const bad of ['', 'not json', '[]', '{"no":"type"}', '{"type":"state","state":{}}', '{"type":"joined","code":1}', '{"type":"mystery"}']) {
    assert.equal(parseServerMessage(bad), null, bad);
  }
});

test('error frames without fields get safe defaults', () => {
  assert.deepEqual(parseServerMessage('{"type":"error"}'), { type: 'error', code: 'unknown', message: 'Something went wrong.' });
});

test('event names match the server union', async () => {
  const src = await import('node:fs').then((fs) => fs.readFileSync(new URL('../../server/src/protocol.ts', import.meta.url), 'utf8'));
  const block = src.slice(src.indexOf('export type EventName'), src.indexOf('export type ServerMessage'));
  const serverEvents = [...block.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual([...EVENT_NAMES].sort(), serverEvents);
});

test('join codes are normalized like the web app', () => {
  assert.equal(normalizeCode('ab-cd'), 'ABCD');
  assert.equal(normalizeCode('oiab12cdef'), 'ABCD'); // no I or O, max 4
  assert.ok(isValidCode('WXYZ'));
  assert.ok(!isValidCode('ABC'));
  assert.ok(!isValidCode('ABCO'));
});
