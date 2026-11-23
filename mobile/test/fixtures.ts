// Real server states for screen/map tests: a scripted game driven through the actual server rules.
import { Game } from '../../server/src/game.ts';
import { offsetPoint } from '../../server/src/geo.ts';
import type { ServerMessage } from '../../server/src/protocol.ts';
import type { GameState } from '../src/lib/protocol.ts';

export const CENTER = { lat: 40.7829, lng: -73.9654 };

export function scripted(n = 3, settings: Record<string, unknown> = {}) {
  let now = 1_000_000;
  const inbox = new Map<string, ServerMessage[]>();
  const game = new Game('TEST', (id, msg) => { if (!inbox.has(id)) inbox.set(id, []); inbox.get(id)!.push(msg); }, { now: () => now });
  const players = Array.from({ length: n }, (_, i) => game.addPlayer({ name: `P${i}`, color: '#112233' }));
  const host = players[0];
  game.handle(host.id, { type: 'update_settings', settings: { zone: { center: CENTER, radiusM: 300 }, chasers: { count: 1, selection: 'host' }, ...settings } });
  game.handle(host.id, { type: 'set_role', playerId: host.id, role: 'chaser' });
  const at = (id: string, meters: number, bearing = 0) => {
    const p = offsetPoint(CENTER, meters, bearing);
    game.handle(id, { type: 'location', lat: p.lat, lng: p.lng, accuracy: 5 });
  };
  const advance = (sec: number) => { for (let i = 0; i < sec; i++) { now += 1000; game.tick(); } };
  const state = (id: string) => JSON.parse(JSON.stringify(game.stateFor(id))) as GameState;
  const events = (id: string) => (inbox.get(id) ?? []).filter((m) => m.type === 'event') as Array<{ type: 'event'; event: string; data?: Record<string, unknown> }>;
  return { game, players, host, chaser: host, runners: players.slice(1), at, advance, state, events };
}
