// Key events produce user-noticeable feedback on every channel (visual + audio + haptics).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feedbackFor, VIBRATION } from '../src/lib/feedback.ts';
import { EVENT_NAMES } from '../src/lib/protocol.ts';
import { scripted } from './fixtures.ts';
import { existsSync } from 'node:fs';

test('every event the server emits during a full game maps to feedback the app can present', () => {
  const g = scripted(3, { headStart: { enabled: true, seconds: 10 }, caughtMode: 'out' });
  const [r1, r2] = g.runners;
  for (const p of g.players) g.at(p.id, 0);
  g.game.handle(g.host.id, { type: 'start_game' });
  g.advance(11);
  g.game.handle(g.chaser.id, { type: 'catch', runnerId: r1.id });
  g.game.handle(r1.id, { type: 'catch_response', catchId: g.state(r1.id).pendingCatch!.catchId, accept: true });
  g.game.handle(g.chaser.id, { type: 'catch', runnerId: r2.id });
  g.game.handle(r2.id, { type: 'catch_response', catchId: g.state(r2.id).pendingCatch!.catchId, accept: true });

  const seen = new Set<string>();
  for (const p of g.players) {
    const st = g.state(p.id);
    for (const e of g.events(p.id)) {
      seen.add(e.event);
      const f = feedbackFor(e.event, e.data ?? {}, st);
      if (e.event === 'catch_request' && p.id !== (e.data?.runnerId as string)) continue; // only the runner is alerted
      assert.ok(f, `${e.event} has feedback`);
    }
  }
  for (const ev of ['game_started', 'head_start_over', 'catch_request', 'player_caught', 'game_over']) assert.ok(seen.has(ev), `server emitted ${ev}`);
});

test('key events (join/start/reveal/catch/end) use visual + audio + haptic channels', () => {
  const st = { you: { id: 'me' }, players: [{ id: 'me', name: 'Me' }, { id: 'x', name: 'Xan' }] } as never;
  const join = feedbackFor('player_joined', { playerId: 'x', name: 'Xan' }, st)!;
  assert.equal(join.toast?.text, 'Xan joined'); assert.equal(join.ping, 'low');

  const start = feedbackFor('game_started', { chaserIds: ['me'] }, st)!;
  assert.equal(start.sound, 'go'); assert.equal(start.ping, 'big'); assert.equal(start.say, "You're a chaser");
  assert.equal(feedbackFor('game_started', { chaserIds: ['x'] }, st)!.say, "You're a runner. Go!");

  const reveal = feedbackFor('chasers_revealed', { showSec: 10 }, st)!;
  assert.equal(reveal.sound, 'reveal'); assert.equal(reveal.ping, 'big'); assert.equal(reveal.flash?.kind, 'chasers'); assert.equal(reveal.flash?.ms, 10000);
  assert.equal(feedbackFor('you_were_revealed', {}, st)!.flash?.kind, 'revealed');

  const caughtMe = feedbackFor('player_caught', { chaserId: 'x', runnerId: 'me' }, st)!;
  assert.equal(caughtMe.sound, 'catch'); assert.equal(caughtMe.ping, 'big'); assert.equal(caughtMe.flash?.text, 'You were caught');
  assert.equal(caughtMe.toast?.text, 'Xan caught you!');
  const caughtOther = feedbackFor('player_caught', { chaserId: 'me', runnerId: 'x', auto: true }, st)!;
  assert.equal(caughtOther.toast?.text, 'You caught Xan! (auto-catch)');
  assert.equal(caughtOther.flash, undefined);

  const end = feedbackFor('game_over', { winner: 'runners' }, st)!;
  assert.equal(end.sound, 'fanfare'); assert.equal(end.ping, 'big'); assert.equal(end.say, 'Runners win');
});

test('all event names are handled (except back_to_lobby, which only changes state)', () => {
  const st = { you: { id: 'me' }, players: [] } as never;
  for (const ev of EVENT_NAMES) {
    if (ev === 'back_to_lobby' || ev === 'catch_request') continue;
    assert.ok(feedbackFor(ev, {}, st), ev);
  }
  assert.equal(feedbackFor('some_future_event', {}, st), null);
});

test('every sound and vibration pattern referenced exists', () => {
  const st = { you: { id: 'me' }, players: [] } as never;
  for (const ev of EVENT_NAMES) {
    const f = feedbackFor(ev, { runnerId: 'me', playerId: 'me' }, st);
    if (f?.sound) assert.ok(existsSync(new URL(`../assets/sounds/${f.sound}.wav`, import.meta.url)), f.sound);
    if (f?.ping) assert.ok(VIBRATION[f.ping].length >= 2);
  }
  assert.ok(existsSync(new URL('../assets/sounds/beat.wav', import.meta.url)), 'heartbeat sound');
});
