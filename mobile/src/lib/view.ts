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

/** Milliseconds between heartbeats for each chaser danger level. */
export const BEAT_MS = [0, 1400, 900, 500];

/**
 * How often the runner's heartbeat sound plays, in ms, or 0 for silence.
 * Two things make it beat, and the faster one wins:
 *  - a chaser nearby: 1400 / 900 / 500 ms for danger levels 1-3;
 *  - being outside the zone: from 900 ms down to 300 ms as the "you're out" countdown runs down
 *    (a steady 700 ms, or 450 ms once chasers can see you, when leaving the zone doesn't knock you out).
 */
export function heartbeatMs(s: GameState): number {
  const level = dangerLevel(s);
  const chaser = level ? BEAT_MS[level] : 0;
  const y = s.you;
  let zone = 0;
  if (y.role === 'runner' && y.status === 'free' && y.inZone === false) {
    const total = s.settings.outOfZone.eliminateSec;
    if (y.outOfZoneOutInSec != null && total > 0) zone = Math.round(300 + 600 * Math.min(1, Math.max(0, y.outOfZoneOutInSec / total)));
    else zone = y.revealedForLeavingZone ? 450 : 700;
  }
  if (!chaser) return zone;
  if (!zone) return chaser;
  return Math.min(chaser, zone);
}

/** Haptic strength 1-3 to go with a heartbeat of `ms`. */
export const beatStrength = (ms: number) => (!ms ? 0 : ms <= 500 ? 3 : ms <= 900 ? 2 : 1);

/** Lobby: why Start is disabled (host), or null. */
export const startBlock = (s: GameState) =>
  !s.zone.center ? 'Draw the play zone first' : s.players.length < 2 ? 'Need at least 2 players' : null;
