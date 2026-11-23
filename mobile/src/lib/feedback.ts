// Event → feedback mapping (ported from frontend/lib/game.tsx onEvent). Pure: the app layer turns the
// result into a toast/flash (visual), a sound + speech (audio) and haptics/vibration.
import type { EventName, GameState } from './protocol.ts';

export type Sound = 'ping' | 'alarm' | 'clear' | 'beat' | 'catch' | 'fanfare' | 'reveal' | 'out' | 'blip' | 'go';
export type PingLevel = 'big' | 'mid' | 'low';
export type ToastKind = 'info' | 'warn' | 'danger';
export type FlashKind = 'revealed' | 'chasers' | 'jailbreak' | 'caught' | 'infected' | 'go' | 'zone_out' | 'back';

export interface Feedback {
  sound?: Sound;
  /** Screen-edge flash + haptic pattern; how important the event is. */
  ping?: PingLevel;
  toast?: { text: string; kind: ToastKind };
  say?: string;
  flash?: { kind: FlashKind; text: string; ms: number };
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function feedbackFor(ev: EventName | string, d: Record<string, unknown> = {}, st: GameState | null): Feedback | null {
  const me = st?.you;
  const nameOf = (id: unknown) => (id === me?.id ? 'you' : st?.players.find((p) => p.id === id)?.name ?? 'Someone');
  const plural = (n: unknown) => `${n} minute${n === 1 ? '' : 's'} left`;
  switch (ev) {
    case 'player_joined': return { ping: 'low', toast: { text: `${d.name ?? nameOf(d.playerId)} joined`, kind: 'info' } };
    case 'player_left': return { ping: 'low', toast: { text: `${d.name ?? nameOf(d.playerId)} left`, kind: 'info' } };
    case 'player_kicked': return { ping: 'low', toast: { text: `${d.name ?? nameOf(d.playerId)} was kicked`, kind: 'warn' } };
    case 'host_changed': return { ping: 'low', toast: { text: cap(`${nameOf(d.playerId)} ${d.playerId === me?.id ? 'are' : 'is'} now the host`), kind: 'info' } };
    // Roles are in the event itself; the state with the new roles arrives right after.
    case 'game_started': return { sound: 'go', ping: 'big', say: (d.chaserIds as string[] | undefined)?.includes(me?.id ?? '') ? "You're a chaser" : "You're a runner. Go!" };
    case 'head_start_over': return { sound: 'go', ping: 'big', toast: { text: 'Ready or not, here they come!', kind: 'warn' }, say: 'Ready or not, here they come!' };
    case 'paused': return { sound: 'blip', ping: 'mid', toast: { text: 'Game paused', kind: 'warn' }, say: 'Game paused' };
    case 'resumed': return { sound: 'blip', ping: 'mid', toast: { text: 'Game resumed', kind: 'info' }, say: 'Game resumed' };
    case 'locations_updated': return { sound: 'ping', ping: 'mid', toast: { text: d.exact ? 'Exact locations updated' : 'Runner locations updated', kind: 'info' } };
    case 'chasers_revealed': {
      const showSec = Number(d.showSec) || 0;
      return { sound: 'reveal', ping: 'big', say: 'Chasers revealed', flash: { kind: 'chasers', text: `📡 CHASERS REVEALED · look at your map now${showSec ? ` (${showSec} s)` : ''}`, ms: Math.min(15000, Math.max(4000, showSec * 1000)) } };
    }
    case 'you_were_revealed': return { sound: 'alarm', ping: 'mid', flash: { kind: 'revealed', text: 'Your location was just sent to the chasers', ms: 2500 } };
    case 'final_countdown': return { sound: 'alarm', ping: 'mid', toast: { text: 'Final countdown! Updates are faster', kind: 'danger' }, say: 'Final countdown' };
    case 'zone_shrinking': return { sound: 'alarm', ping: 'mid', toast: { text: d.stages ? `The zone is shrinking! (${d.stage} of ${d.stages})` : 'The zone is shrinking!', kind: 'warn' }, say: 'The zone is shrinking' };
    case 'anti_camping': return { sound: 'ping', ping: 'mid', toast: { text: "Nobody's been caught. Exact locations next!", kind: 'danger' }, say: 'Exact locations next' };
    case 'time_warning': return { sound: 'ping', ping: 'mid', toast: { text: plural(d.minutesLeft), kind: 'warn' }, say: plural(d.minutesLeft) };
    case 'out_of_zone': return { sound: 'alarm', ping: 'big', say: 'Get back in the zone' };
    case 'back_in_zone': return { sound: 'clear', ping: 'low', toast: { text: 'Back in the zone', kind: 'info' } };
    case 'signal_lost': return { sound: 'ping', ping: 'mid', toast: { text: cap(`${nameOf(d.playerId)}'s phone went dark. Last spot revealed!`), kind: 'danger' } };
    case 'revealed_for_leaving_zone': return { sound: 'ping', ping: 'mid', toast: { text: cap(`${nameOf(d.playerId)} left the zone. Location revealed!`), kind: 'danger' } };
    case 'eliminated_by_zone':
      return d.playerId === me?.id
        ? { sound: 'out', ping: 'big', say: "You're out", flash: { kind: 'caught', text: 'You stayed out of the zone too long. You’re out!', ms: 4000 } }
        : { sound: 'catch', ping: 'mid', toast: { text: cap(`${nameOf(d.playerId)} stayed out of the zone too long. Out!`), kind: 'danger' } };
    case 'catch_request': return d.runnerId === me?.id ? { sound: 'alarm', ping: 'big' } : null;
    case 'catch_disputed': return { sound: 'blip', ping: 'low', toast: { text: cap(`${nameOf(d.runnerId)} disputed the catch`), kind: 'warn' } };
    case 'catch_rejected': return { sound: 'blip', ping: 'low', toast: { text: `Too far (${Math.round(Number(d.distanceM))} m). Get closer`, kind: 'warn' } };
    case 'player_caught': {
      const mine = d.runnerId === me?.id;
      return {
        sound: 'catch', ping: mine || d.chaserId === me?.id ? 'big' : 'mid',
        toast: { text: cap(`${nameOf(d.chaserId)} caught ${nameOf(d.runnerId)}!${d.auto ? ' (auto-catch)' : ''}`), kind: 'danger' },
        say: mine ? "You've been caught" : `${nameOf(d.runnerId)} was caught`,
        flash: mine ? { kind: 'caught', text: 'You were caught', ms: 3000 } : undefined,
      };
    }
    case 'player_infected': {
      const mine = d.playerId === me?.id;
      return { ping: mine ? 'big' : 'mid', toast: { text: mine ? "You're infected!" : `${nameOf(d.playerId)} is infected!`, kind: 'danger' }, flash: mine ? { kind: 'infected', text: "You're infected! You're a chaser now", ms: 3500 } : undefined };
    }
    case 'player_jailed': return { ping: 'low', toast: { text: d.playerId === me?.id ? "You're in jail" : `${nameOf(d.playerId)} is in jail`, kind: 'warn' } };
    case 'jailbreak': {
      const freed = d.freedIds as string[] | undefined;
      return { sound: 'fanfare', ping: 'big', say: 'Jailbreak!', flash: { kind: 'jailbreak', text: `JAILBREAK! ${cap(nameOf(d.byId))} freed ${freed?.includes(me?.id ?? '') ? 'you' : freed?.length ?? 0}`, ms: 3500 } };
    }
    case 'game_over': return { sound: 'fanfare', ping: 'big', say: d.winner === 'runners' ? 'Runners win' : d.winner === 'chasers' ? 'Chasers win' : 'Game over' };
    default: return null;
  }
}

/** Haptic/vibration patterns per importance (ms on/off, like the web app's navigator.vibrate). */
export const VIBRATION: Record<PingLevel, number[]> = { big: [0, 300, 100, 300, 100, 300], mid: [0, 180, 80, 180], low: [0, 60] };
