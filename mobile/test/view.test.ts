// State-transition checks: scripted games through the real server rules → which screen the app shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { screenFor, gameViewFor, overlaysFor, dangerLevel, startBlock, effectivePhase, heartbeatMs, beatStrength } from '../src/lib/view.ts';
import { scripted } from './fixtures.ts';
import type { GameState } from '../src/lib/protocol.ts';

const base = { booted: true, rejoining: false, kicked: false, hasProfile: true, editingProfile: false };
const screen = (s: GameState | null, o: Partial<typeof base> = {}) => screenFor({ ...base, ...o, state: s });

test('no game: loading → character (first run) → home; kicked and rejoining', () => {
  assert.equal(screenFor({ ...base, booted: false, state: null }), 'loading');
  assert.equal(screen(null, { hasProfile: false }), 'character');
  assert.equal(screen(null), 'home');
  assert.equal(screen(null, { editingProfile: true }), 'character');
  assert.equal(screen(null, { kicked: true }), 'kicked');
  assert.equal(screen(null, { rejoining: true }), 'rejoining');
});

test('full game: lobby → role reveal/head start → active → paused → caught → ended', () => {
  const g = scripted(3, { headStart: { enabled: true, seconds: 30 }, catching: { radiusM: 30, autoAcceptSec: 30 } });
  const [r1, r2] = g.runners;
  for (const p of g.players) g.at(p.id, 0);

  let s = g.state(g.chaser.id);
  assert.equal(screen(s), 'lobby');
  assert.equal(startBlock(s), null);

  g.game.handle(g.host.id, { type: 'start_game' });
  s = g.state(g.chaser.id);
  assert.equal(screen(s), 'game');
  assert.equal(gameViewFor(s), 'chaser-headstart');
  assert.equal(gameViewFor(g.state(r1.id)), 'runner-headstart');
  assert.equal(dangerLevel(g.state(r1.id)), 0, 'no heartbeat during head start');

  g.advance(31);
  s = g.state(g.chaser.id);
  assert.equal(s.phase, 'active');
  assert.equal(gameViewFor(s), 'chaser');
  assert.equal(gameViewFor(g.state(r1.id)), 'runner');

  g.game.handle(g.host.id, { type: 'pause' });
  s = g.state(r1.id);
  assert.equal(s.phase, 'paused');
  assert.equal(effectivePhase(s), 'active');
  assert.equal(screen(s), 'game');
  assert.ok(overlaysFor(s).includes('paused'));
  g.game.handle(g.host.id, { type: 'resume' });

  // Catch request → runner sees the confirm takeover; chaser waits.
  for (const p of g.players) g.at(p.id, 0);
  g.game.handle(g.chaser.id, { type: 'catch', runnerId: r1.id });
  assert.deepEqual(overlaysFor(g.state(r1.id)).slice(0, 1), ['catch_request']);
  assert.ok(g.state(g.chaser.id).pendingCatch);
  g.game.handle(r1.id, { type: 'catch_response', catchId: g.state(r1.id).pendingCatch!.catchId, accept: true });
  assert.equal(gameViewFor(g.state(r1.id)), 'spectator');
  assert.equal(overlaysFor(g.state(r1.id)).length, 0);

  g.game.handle(g.chaser.id, { type: 'catch', runnerId: r2.id });
  g.game.handle(r2.id, { type: 'catch_response', catchId: g.state(r2.id).pendingCatch!.catchId, accept: true });
  s = g.state(g.chaser.id);
  assert.equal(s.phase, 'ended');
  assert.equal(screen(s), 'ended');
  assert.equal(s.results?.winner, 'chasers');

  g.game.handle(g.host.id, { type: 'rematch' });
  assert.equal(screen(g.state(r1.id)), 'lobby');
});

test('jail mode: caught runner sees the jailed view', () => {
  const g = scripted(3, { caughtMode: 'jail', headStart: { enabled: false } });
  for (const p of g.players) g.at(p.id, 0);
  g.game.handle(g.host.id, { type: 'start_game' });
  const r1 = g.runners[0];
  g.game.handle(g.chaser.id, { type: 'catch', runnerId: r1.id });
  g.game.handle(r1.id, { type: 'catch_response', catchId: g.state(r1.id).pendingCatch!.catchId, accept: true });
  assert.equal(gameViewFor(g.state(r1.id)), 'jailed');
});

test('runner outside the zone gets the out-of-zone takeover; heartbeat rises as a chaser closes in', () => {
  const g = scripted(2, { headStart: { enabled: false }, heartbeat: { enabled: true, distancesM: [100, 50, 20] } });
  const r = g.runners[0];
  g.at(g.chaser.id, 0); g.at(r.id, 250);
  g.game.handle(g.host.id, { type: 'start_game' });
  g.advance(1);
  assert.equal(dangerLevel(g.state(r.id)), 0);
  g.at(g.chaser.id, 240); g.advance(1);
  assert.ok(dangerLevel(g.state(r.id)) >= 2, 'chaser close → high danger');
  g.at(r.id, 400); g.advance(1);
  assert.ok(overlaysFor(g.state(r.id)).includes('out_of_zone'));
});

test('lobby start is blocked without a zone or with one player', () => {
  const g = scripted(1);
  assert.equal(startBlock(g.state(g.host.id)), 'Need at least 2 players');
  const s = g.state(g.host.id); s.zone.center = null;
  assert.equal(startBlock(s), 'Draw the play zone first');
});

test('heartbeat sound: faster as a chaser closes in, and while outside the zone, speeding up toward elimination', () => {
  const g = scripted(2, { headStart: { enabled: false }, heartbeat: { enabled: true, distancesM: [100, 50, 20] }, outOfZone: { graceSec: 3, eliminate: true, eliminateSec: 15 } });
  const r = g.runners[0];
  g.at(g.chaser.id, 0); g.at(r.id, 200);
  g.game.handle(g.host.id, { type: 'start_game' });
  g.advance(1);
  assert.equal(heartbeatMs(g.state(r.id)), 0, 'safe and inside: silent');

  g.at(g.chaser.id, 160); g.advance(1); // 40 m away → level 2
  const near = heartbeatMs(g.state(r.id));
  g.at(g.chaser.id, 190); g.advance(1); // 10 m away → level 3
  const nearer = heartbeatMs(g.state(r.id));
  assert.ok(near > 0 && nearer < near, `closer chaser beats faster (${near} → ${nearer})`);

  g.at(g.chaser.id, 0); g.at(r.id, 400); g.advance(1); // chaser far away, runner outside the 300 m zone
  const justLeft = heartbeatMs(g.state(r.id));
  assert.ok(justLeft > 0, 'outside the zone beats even with no chaser nearby');
  g.advance(10);
  const later = heartbeatMs(g.state(r.id));
  assert.ok(later < justLeft, `speeds up as the countdown runs (${justLeft} → ${later})`);
  assert.ok(later >= 300);
  assert.equal(beatStrength(later), 3);

  g.at(r.id, 200); g.advance(1);
  assert.equal(heartbeatMs(g.state(r.id)), 0, 'back inside: silent again');
});

test('heartbeat sound: out of zone with elimination off beats at a steady rate', () => {
  const g = scripted(2, { headStart: { enabled: false }, outOfZone: { graceSec: 3, eliminate: false } });
  const r = g.runners[0];
  g.at(g.chaser.id, 0); g.at(r.id, 400);
  g.game.handle(g.host.id, { type: 'start_game' });
  g.advance(1);
  assert.equal(heartbeatMs(g.state(r.id)), 700);
  g.advance(5); // grace over → chasers can see the runner
  assert.equal(heartbeatMs(g.state(r.id)), 450);
});
