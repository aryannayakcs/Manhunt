// What each player sees on the map, computed from server state (ported from frontend/components/Play.tsx
// and End.tsx). Pure functions so the map acceptance rules are unit-tested.
import type { GameState, Results } from './protocol.ts';
import { distM, fmtAge } from './util.ts';

export interface Mk { id: string; lat: number; lng: number; color: string; kind?: 'dot' | 'tri' | 'you' | 'label'; label?: string; sub?: string; subBad?: boolean; opacity?: number }
export interface Circle { id: string; lat: number; lng: number; radiusM: number; color: string; opacity?: number }
export interface Line { id: string; color: string; coords: [number, number][] }

export const C = { chaser: '#ff5a2c', runner: '#1fe3b4' };
/** Hints fade over 5 minutes, but never below 30% so old hints stay readable. */
export const hintOpacity = (ageSec: number) => Math.max(0.3, 1 - ageSec / 300);

const byId = (s: GameState, id: string) => s.players.find((p) => p.id === id);
export const freeRunners = (s: GameState) => s.players.filter((p) => p.role === 'runner' && p.status === 'free');

export const youMk = (s: GameState, color: string): Mk[] =>
  s.you.location ? [{ id: 'you', lat: s.you.location.lat, lng: s.you.location.lng, color, kind: 'you' }] : [];

/** Chasers the server lets this player see (other chasers, or everyone when runners may see chasers). */
export const chaserMks = (s: GameState): Mk[] => s.map.chasers.filter((c) => c.playerId !== s.you.id).map((c) => {
  const p = byId(s, c.playerId);
  return { id: `c-${c.playerId}`, lat: c.lat, lng: c.lng, color: p?.color ?? C.chaser, kind: 'tri', label: p?.name, sub: c.ageSec != null ? fmtAge(c.ageSec) : undefined };
});

/** Fellow runners (when runners see each other). Jailed ones are flagged so you know who to free. */
export const teamMks = (s: GameState): Mk[] => s.map.teammates.map((t) => {
  const p = byId(s, t.playerId);
  return { id: `t-${t.playerId}`, lat: t.lat, lng: t.lng, color: p?.color ?? C.runner, kind: 'dot', label: p?.name, sub: t.status === 'jailed' ? '⛓ IN JAIL' : undefined, subBad: t.status === 'jailed' };
});

/** Chaser map: fuzzy circles for scheduled hints, exact dots for exact reveals, both fading with age. */
export function chaserMap(s: GameState): { markers: Mk[]; circles: Circle[] } {
  const markers: Mk[] = [...youMk(s, C.chaser), ...chaserMks(s)];
  const circles: Circle[] = [];
  for (const r of s.map.runners) {
    const p = byId(s, r.playerId); const color = p?.color ?? C.runner;
    const op = hintOpacity(r.ageSec);
    const flag = r.reason === 'out_of_zone' ? 'LEFT ZONE' : r.reason === 'signal_lost' ? '📵 PHONE OFF' : null;
    if (r.exact) markers.push({ id: `rx-${r.playerId}`, lat: r.lat, lng: r.lng, color, kind: 'dot', label: p?.name, sub: flag ?? fmtAge(r.ageSec), subBad: !!flag, opacity: flag ? 1 : op });
    else {
      circles.push({ id: r.playerId, lat: r.lat, lng: r.lng, radiusM: r.radiusM, color, opacity: op });
      markers.push({ id: `rf-${r.playerId}`, lat: r.lat, lng: r.lng, color, kind: 'label', label: p?.name, sub: fmtAge(r.ageSec), opacity: op });
    }
  }
  return { markers, circles };
}

export const runnerMap = (s: GameState): Mk[] => [...youMk(s, C.runner), ...teamMks(s), ...chaserMks(s)];

export function spectatorMap(s: GameState): { markers: Mk[]; circles: Circle[] } {
  const markers: Mk[] = s.map.everyone.map((m) => {
    const p = byId(s, m.playerId);
    return { id: `e-${m.playerId}`, lat: m.lat, lng: m.lng, color: p?.color ?? '#fff', kind: p?.role === 'chaser' ? 'tri' : 'dot', label: p?.name };
  });
  const circles: Circle[] = s.map.runners.filter((r) => !r.exact).map((r) => ({
    id: r.playerId, lat: r.lat, lng: r.lng, radiusM: r.radiusM, color: byId(s, r.playerId)?.color ?? C.runner, opacity: hintOpacity(r.ageSec),
  }));
  return { markers, circles };
}

/** Catch picker: free runners sorted by how close their last revealed spot is to me. */
export function catchCandidates(s: GameState) {
  const here = s.you.location;
  const lastSeen = (id: string) => { const r = s.map.runners.find((x) => x.playerId === id); return r && here ? Math.max(0, distM(here, r) - r.radiusM) : null; };
  return freeRunners(s).map((p) => ({ p, d: lastSeen(p.id) })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9));
}

/* ---------- Route replay (end screen) ---------- */
type Route = Results['players'][number]['route'];

/** Interpolated [lat, lng] at time t (seconds into the game), or null before the first sample. */
export function posAt(route: Route, t: number): [number, number] | null {
  if (!route.length || t < route[0][2]) return null;
  let prev = route[0];
  for (const pt of route) {
    if (pt[2] > t) { const k = (t - prev[2]) / Math.max(1, pt[2] - prev[2]); return [prev[0] + (pt[0] - prev[0]) * k, prev[1] + (pt[1] - prev[1]) * k]; }
    prev = pt;
  }
  return [prev[0], prev[1]];
}

export function replayDuration(r: Results) {
  return Math.max(1, ...r.players.flatMap((p) => p.route.map((x) => x[2])), r.chaseDurationSec);
}

export function replayFrame(r: Results, t: number): { lines: Line[]; markers: Mk[] } {
  const lines: Line[] = r.players
    .map((p) => ({ id: p.playerId, color: p.color, coords: p.route.filter((x) => x[2] <= t).map((x) => [x[1], x[0]] as [number, number]) }))
    .filter((l) => l.coords.length > 1);
  const markers: Mk[] = r.players.flatMap((p) => { const pos = posAt(p.route, t); return pos ? [{ id: p.playerId, lat: pos[0], lng: pos[1], color: p.color, label: p.name }] : []; });
  return { lines, markers };
}

/** Catches (red) and jailbreaks (amber) as tick marks along the replay slider, 0..1. */
export const replayTicks = (r: Results, maxT: number) => r.timeline
  .filter((e) => /caught|jailbreak|infect/.test(e.event))
  .map((e) => ({ at: Math.min(1, e.atSec / maxT), kind: /jailbreak/.test(e.event) ? 'jailbreak' as const : 'catch' as const }));
