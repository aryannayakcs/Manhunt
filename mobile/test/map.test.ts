// Map acceptance checks: fuzzy circles, exact markers, aging/fading, replay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chaserMap, hintOpacity, posAt, replayDuration, replayFrame, replayTicks, runnerMap, spectatorMap, catchCandidates } from '../src/lib/mapModel.ts';
import { circlePolygon, distM } from '../src/lib/util.ts';
import { scripted, CENTER } from './fixtures.ts';
import type { GameState } from '../src/lib/protocol.ts';

test('scheduled fuzzy hints render as a circle + name label, not an exact dot', () => {
  const g = scripted(2, { headStart: { enabled: false }, locationUpdates: { mode: 'interval', intervalSec: 10 }, fuzzy: { enabled: true, radiusM: 50 } });
  g.at(g.chaser.id, 0); g.at(g.runners[0].id, 100);
  g.game.handle(g.host.id, { type: 'start_game' });
  g.advance(11);
  const s = g.state(g.chaser.id);
  assert.ok(s.map.runners.length === 1 && !s.map.runners[0].exact, 'server sent a fuzzy hint');
  const { markers, circles } = chaserMap(s);
  assert.equal(circles.length, 1);
  assert.equal(circles[0].radiusM, 50);
  const label = markers.find((m) => m.id === `rf-${g.runners[0].id}`)!;
  assert.equal(label.kind, 'label');
  assert.match(label.sub!, /s ago/);
  assert.ok(!markers.some((m) => m.id.startsWith('rx-')));
  // The real runner is somewhere inside the circle.
  const real = g.state(g.runners[0].id).you.location!;
  assert.ok(distM(real, circles[0]) <= circles[0].radiusM + 1);
});

test('exact reveals render as a dot; leaving the zone is flagged', () => {
  const g = scripted(2, { headStart: { enabled: false }, outOfZone: { graceSec: 0, eliminate: false } });
  g.at(g.chaser.id, 0); g.at(g.runners[0].id, 100);
  g.game.handle(g.host.id, { type: 'start_game' });
  g.at(g.runners[0].id, 400); g.advance(2);
  const { markers, circles } = chaserMap(g.state(g.chaser.id));
  const dot = markers.find((m) => m.id === `rx-${g.runners[0].id}`)!;
  assert.ok(dot, 'exact marker');
  assert.equal(dot.kind, 'dot');
  assert.equal(dot.sub, 'LEFT ZONE');
  assert.equal(dot.subBad, true);
  assert.equal(dot.opacity, 1, 'flagged reveals never fade');
  assert.equal(circles.length, 0);
});

test('hints fade with age down to a 30% floor', () => {
  assert.equal(hintOpacity(0), 1);
  assert.equal(hintOpacity(150), 0.5);
  assert.equal(hintOpacity(299), Math.max(0.3, 1 - 299 / 300));
  assert.equal(hintOpacity(10_000), 0.3);
  const s = { you: { id: 'c', location: null }, players: [{ id: 'r', name: 'R', color: '#abcdef' }],
    map: { chasers: [], runners: [{ playerId: 'r', lat: 1, lng: 1, radiusM: 40, exact: false, reason: 'scheduled', ageSec: 150 }] } } as unknown as GameState;
  const { circles, markers } = chaserMap(s);
  assert.equal(circles[0].opacity, 0.5);
  assert.equal(markers[0].opacity, 0.5);
  assert.equal(markers[0].sub, '2m 30s ago');
});

test('own position is always the "you" marker; runners see chasers only when allowed', () => {
  const g = scripted(2, { headStart: { enabled: false }, visibility: { runnersSeeChasers: true, chaserUpdates: 'live' } });
  g.at(g.chaser.id, 0); g.at(g.runners[0].id, 50);
  g.game.handle(g.host.id, { type: 'start_game' });
  g.advance(1);
  const mk = runnerMap(g.state(g.runners[0].id));
  assert.equal(mk.filter((m) => m.kind === 'you').length, 1);
  assert.ok(mk.some((m) => m.kind === 'tri' && m.id === `c-${g.chaser.id}`), 'chaser triangle visible');

  const g2 = scripted(2, { headStart: { enabled: false }, visibility: { runnersSeeChasers: false } });
  g2.at(g2.chaser.id, 0); g2.at(g2.runners[0].id, 50);
  g2.game.handle(g2.host.id, { type: 'start_game' }); g2.advance(1);
  assert.ok(!runnerMap(g2.state(g2.runners[0].id)).some((m) => m.kind === 'tri'));
});

test('spectators see everyone; catch picker sorts by last-seen distance', () => {
  const s = {
    you: { id: 'c', location: { lat: CENTER.lat, lng: CENTER.lng } },
    players: [{ id: 'c', name: 'C', role: 'chaser', status: 'free', color: '#f00' }, { id: 'a', name: 'A', role: 'runner', status: 'free', color: '#0f0' }, { id: 'b', name: 'B', role: 'runner', status: 'free', color: '#00f' }],
    map: {
      chasers: [], teammates: [],
      everyone: [{ playerId: 'c', lat: 0, lng: 0, accuracy: 5 }, { playerId: 'a', lat: 0, lng: 0, accuracy: 5 }],
      runners: [{ playerId: 'a', lat: CENTER.lat + 0.002, lng: CENTER.lng, radiusM: 0, exact: true, reason: 'live', ageSec: 0 }, { playerId: 'b', lat: CENTER.lat + 0.0005, lng: CENTER.lng, radiusM: 10, exact: false, reason: 'scheduled', ageSec: 0 }],
    },
  } as unknown as GameState;
  assert.deepEqual(catchCandidates(s).map((x) => x.p.id), ['b', 'a']);
  const sp = spectatorMap(s);
  assert.deepEqual(sp.markers.map((m) => m.kind), ['tri', 'dot']);
  assert.equal(sp.circles.length, 1);
});

test('circle polygons are closed rings at the right radius', () => {
  const poly = circlePolygon(CENTER, 200);
  const ring = poly.geometry.coordinates[0];
  assert.deepEqual(ring[0], ring[ring.length - 1]);
  for (const [lng, lat] of ring) assert.ok(Math.abs(distM(CENTER, { lat, lng }) - 200) < 2);
});

test('route replay: interpolation, growing polylines, and event ticks', () => {
  const g = scripted(2, { headStart: { enabled: false }, catching: { radiusM: 100 } });
  const r = g.runners[0];
  g.at(g.chaser.id, 0); g.at(r.id, 50);
  g.game.handle(g.host.id, { type: 'start_game' });
  for (let i = 1; i <= 6; i++) { g.at(r.id, 50 + i * 10); g.at(g.chaser.id, i * 10); g.advance(5); }
  g.game.handle(g.chaser.id, { type: 'catch', runnerId: r.id });
  g.game.handle(r.id, { type: 'catch_response', catchId: g.state(r.id).pendingCatch!.catchId, accept: true });
  const res = g.state(r.id).results!;
  assert.ok(res, 'game ended with results');
  const maxT = replayDuration(res);
  assert.ok(maxT >= 25);

  const early = replayFrame(res, 0), late = replayFrame(res, maxT);
  const lineLen = (f: typeof late, id: string) => f.lines.find((l) => l.id === id)?.coords.length ?? 0;
  assert.ok(lineLen(late, r.id) > lineLen(early, r.id), 'route grows as the slider moves');
  assert.equal(late.markers.length, 2);

  const route: Array<[number, number, number]> = [[0, 0, 0], [10, 20, 10]];
  assert.deepEqual(posAt(route, 5), [5, 10]);
  assert.deepEqual(posAt(route, 99), [10, 20]);
  assert.equal(posAt([[1, 1, 5]], 2), null);

  const ticks = replayTicks(res, maxT);
  assert.ok(ticks.some((t) => t.kind === 'catch'));
  assert.ok(ticks.every((t) => t.at >= 0 && t.at <= 1));
});
