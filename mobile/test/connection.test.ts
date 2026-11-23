// Integration: the app's connection manager against the real game server.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { client, startServer } from './helpers.ts';
import { GameConnection, type SocketLike } from '../src/lib/connection.ts';

let srv: Awaited<ReturnType<typeof startServer>>;
before(async () => { srv = await startServer(); });
after(async () => { await srv.stop(); });

test('create, join, then reconnect to the same session after a dropped connection', async () => {
  const host = client(srv.url);
  host.conn.start();
  await host.waitFor(() => host.conn.isOpen);
  host.conn.sendNewGame({ type: 'create_game', name: 'Host', color: '#1fe3b4', avatar: '🦊' });
  const st = await host.waitFor(() => host.state);
  const { code } = st; const hostId = st.you.id;
  assert.equal(st.phase, 'lobby');
  assert.ok(host.saved.session, 'session saved on joined');

  const guest = client(srv.url);
  guest.conn.start();
  await guest.waitFor(() => guest.conn.isOpen);
  guest.conn.sendNewGame({ type: 'join_game', code, name: 'Guest', color: '#ff5a2c' });
  await guest.waitFor(() => guest.state?.players.length === 2);
  const guestId = guest.state!.you.id;
  await host.waitFor(() => host.state?.players.length === 2); // host's player list updates live

  // Network drop: the socket dies without a clean leave.
  const before = guest.log.filter((m) => m.type === 'joined').length;
  guest.conn.socket!.close();
  await host.waitFor(() => host.state?.players.find((p) => p.id === guestId)?.connected === false);
  // The app reconnects on its own and rejoins the same game as the same player.
  await guest.waitFor(() => guest.log.filter((m) => m.type === 'joined').length > before);
  await guest.waitFor(() => guest.state?.players.find((p) => p.id === guestId)?.connected === true);
  assert.equal(guest.state!.code, code);
  assert.equal(guest.state!.you.id, guestId);
  await host.waitFor(() => host.state?.players.find((p) => p.id === guestId)?.connected === true);
  assert.equal(host.state!.you.id, hostId);

  host.conn.stop(); guest.conn.stop();
});

test('a fresh app instance (restart) rejoins from the saved session', async () => {
  const a = client(srv.url);
  a.conn.start();
  await a.waitFor(() => a.conn.isOpen);
  a.conn.sendNewGame({ type: 'create_game', name: 'Ana', color: '#1fe3b4' });
  const st = await a.waitFor(() => a.state);
  a.conn.stop(); // app killed

  const restarted = client(srv.url, { session: a.saved.session }); // same device storage
  restarted.conn.start();
  const st2 = await restarted.waitFor(() => restarted.state);
  assert.equal(st2.code, st.code);
  assert.equal(st2.you.id, st.you.id);
  restarted.conn.stop();
});

test('a stale saved session is cleared and reported, so the app falls back to home', async () => {
  let lost: string | null = null;
  const saved = { session: { code: 'ZZZZ', playerId: 'nope', token: 'nope' } as { code: string; playerId: string; token: string } | null };
  const conn = new GameConnection({
    url: () => srv.url,
    createSocket: (u) => new WebSocket(u) as unknown as SocketLike,
    sessionStore: { load: () => saved.session, save: (s) => { saved.session = s; }, clear: () => { saved.session = null; } },
    onSessionLost: (r) => { lost = r; },
  });
  conn.start();
  const end = Date.now() + 5000;
  while (!lost && Date.now() < end) await new Promise((r) => setTimeout(r, 20));
  assert.equal(lost, 'no_game');
  assert.equal(saved.session, null);
  conn.stop();
});

test('a second connection for the same player replaces the first, which stops reconnecting', async () => {
  const a = client(srv.url);
  let replaced = false;
  const conn = a.conn as unknown as { o: { onReplaced?: () => void } };
  conn.o.onReplaced = () => { replaced = true; };
  a.conn.start();
  await a.waitFor(() => a.conn.isOpen);
  a.conn.sendNewGame({ type: 'create_game', name: 'Ana', color: '#1fe3b4' });
  await a.waitFor(() => a.state);

  const b = client(srv.url, { session: a.saved.session });
  b.conn.start();
  await b.waitFor(() => b.state);
  await a.waitFor(() => replaced);
  assert.equal(a.conn.replaced, true);
  await new Promise((r) => setTimeout(r, 300)); // longer than the retry delay
  assert.equal(a.conn.status, 'closed');
  b.conn.stop(); a.conn.stop();
});

test('server restarts are survived: the client keeps retrying and reconnects when the server is back', async () => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const s2 = await startServer(port);
  const a = client(s2.url);
  const statuses: string[] = [];
  (a.conn as unknown as { o: { onStatus?: (s: string) => void } }).o.onStatus = (s) => statuses.push(s);
  a.conn.start();
  await a.waitFor(() => a.conn.isOpen);
  a.conn.sendNewGame({ type: 'create_game', name: 'Ana', color: '#1fe3b4' });
  await a.waitFor(() => a.state);
  await s2.stop();
  await a.waitFor(() => a.conn.status !== 'open');
  const s3 = await startServer(port); // games live in memory, so the old game is gone
  await a.waitFor(() => a.conn.isOpen);
  // The rejoin fails (no_game) and the saved session is cleared: the app shows home instead of a dead game.
  await a.waitFor(() => a.saved.session === null);
  assert.ok(statuses.filter((s) => s === 'open').length >= 2, 'reconnected after the restart');
  a.conn.stop();
  await s3.stop();
});
