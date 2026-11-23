import { spawn, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { GameConnection, type SocketLike } from '../src/lib/connection.ts';
import type { GameState, ServerMessage } from '../src/lib/protocol.ts';
import type { Session } from '../src/lib/storage.ts';

const SERVER = fileURLToPath(new URL('../../server/src/index.ts', import.meta.url));

/** Start the real game server on a random port. */
export async function startServer(fixedPort?: number): Promise<{ url: string; proc: ChildProcess; stop: () => Promise<void> }> {
  const port = fixedPort ?? 20000 + Math.floor(Math.random() * 20000);
  const proc = spawn(process.execPath, [SERVER], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise<void>((res, rej) => {
    const t = setTimeout(() => rej(new Error('server did not start')), 10000);
    proc.stdout!.on('data', (d: Buffer) => { if (d.toString().includes('listening')) { clearTimeout(t); res(); } });
    proc.on('exit', (c: number | null) => rej(new Error(`server exited ${c}`)));
  });
  return {
    url: `ws://127.0.0.1:${port}/ws`, proc,
    stop: () => new Promise((res) => { proc.once('exit', () => res()); proc.kill(); }),
  };
}

/** A headless app client: GameConnection + an in-memory "device storage" + a message log. */
export function client(url: string, saved: { session: Session | null } = { session: null }) {
  const log: ServerMessage[] = [];
  let state: GameState | null = null;
  const conn = new GameConnection({
    url: () => url,
    createSocket: (u) => new WebSocket(u) as unknown as SocketLike,
    sessionStore: { load: () => saved.session, save: (s) => { saved.session = s; }, clear: () => { saved.session = null; } },
    onMessage: (m) => { log.push(m); if (m.type === 'state') state = m.state; },
    reconnectMs: 100,
  });
  const waitFor = async <T>(fn: () => T | null | undefined | false, ms = 5000): Promise<T> => {
    const end = Date.now() + ms;
    for (;;) {
      const v = fn(); if (v) return v;
      if (Date.now() > end) throw new Error('timeout waiting for condition');
      await new Promise((r) => setTimeout(r, 20));
    }
  };
  return { conn, log, saved, get state() { return state; }, waitFor };
}
