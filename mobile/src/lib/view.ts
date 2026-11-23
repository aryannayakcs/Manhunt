// Which screen to show for a given server state (ported from frontend/components/App.tsx).
import type { GameState, Phase } from './protocol.ts';

export type Screen = 'loading' | 'rejoining' | 'kicked' | 'character' | 'home' | 'lobby' | 'game' | 'ended';

export function screenFor(o: { state: GameState | null; booted: boolean; rejoining: boolean; kicked: boolean; hasProfile: boolean; editingProfile: boolean }): Screen {
  if (!o.booted) return 'loading';
  const s = o.state;
  if (!s) {
    if (o.kicked) return 'kicked';
    if (o.rejoining) return 'rejoining';
    return o.editingProfile || !o.hasProfile ? 'character' : 'home';
  }
  if (s.phase === 'lobby') return 'lobby';
  if (s.phase === 'ended') return 'ended';
  return 'game';
}

/** While paused, show the view of the phase we paused from (with a Paused overlay on top). */
export const effectivePhase = (s: GameState): Phase => (s.phase === 'paused' ? s.pausedFrom ?? 'active' : s.phase);

export type GameView = 'jailed' | 'spectator' | 'chaser-headstart' | 'chaser' | 'runner-headstart' | 'runner';
export function gameViewFor(s: GameState): GameView {
  const head = effectivePhase(s) === 'headstart';
  if (s.you.status === 'jailed') return 'jailed';
  if (s.you.status === 'out') return 'spectator';
  if (s.you.role === 'chaser') return head ? 'chaser-headstart' : 'chaser';
  return head ? 'runner-headstart' : 'runner';
}

/** Full-screen overlays during play, top-most first. */
export type Overlay = 'catch_request' | 'out_of_zone' | 'jailbreak_progress' | 'paused';
export function overlaysFor(s: GameState): Overlay[] {
  const out: Overlay[] = [];
  const y = s.you;
  const pc = s.pendingCatch && s.pendingCatch.runnerId === y.id ? s.pendingCatch : null;
  const runnerView = y.role === 'runner' && y.status === 'free';
  if (runnerView && pc) out.push('catch_request');
  if (runnerView && y.inZone === false && !pc) out.push('out_of_zone');
  if (runnerView && y.jailbreakProgressSec != null && y.jailbreakProgressSec > 0 && s.jail) out.push('jailbreak_progress');
  if (s.phase === 'paused') out.push('paused');
  return out;
}

/** Runner danger level 0-3 (heartbeat), silenced during the head start or when the setting is off. */
export const dangerLevel = (s: GameState) =>
  effectivePhase(s) === 'headstart' || !s.settings.heartbeat.enabled ? 0 : s.you.heartbeat ?? 0;

/** Lobby: why Start is disabled (host), or null. */
export const startBlock = (s: GameState) =>
  !s.zone.center ? 'Draw the play zone first' : s.players.length < 2 ? 'Need at least 2 players' : null;
