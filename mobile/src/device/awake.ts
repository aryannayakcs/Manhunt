import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const TAG = 'manhunt-game';
let on = false;
/** Keep the screen on for the game (v1 needs the app open). Returns false if the platform refused. */
export async function keepAwake(): Promise<boolean> {
  try { await activateKeepAwakeAsync(TAG); on = true; return true; } catch { return false; }
}
export function allowSleep() {
  if (!on) return;
  on = false;
  void deactivateKeepAwake(TAG).catch(() => {});
}
export const isAwake = () => on;
