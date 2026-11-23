// Location readiness, shared by the lobby "I'm ready" card and in-game banners.
export type Geo = 'idle' | 'ok' | 'weak' | 'denied' | 'off';
/** Fixes worse than this (meters) count as weak GPS, same threshold as the web app. */
export const WEAK_ACCURACY_M = 30;

export const geoFromAccuracy = (accuracy: number | null | undefined): Geo =>
  accuracy == null ? 'weak' : accuracy > WEAK_ACCURACY_M ? 'weak' : 'ok';

/** Map an OS permission answer (+ whether location services are on) to what the app shows. */
export function geoFromPermission(p: { granted: boolean; canAskAgain?: boolean }, servicesEnabled: boolean): Geo | null {
  if (!servicesEnabled) return 'off';
  if (!p.granted) return 'denied';
  return null; // granted: status comes from the next fix
}

export function geoMessage(g: Geo, accuracy: number | null): { text: string; kind: 'warn' | 'danger'; action?: 'settings' | 'retry' } | null {
  switch (g) {
    case 'denied': return { text: '📍 Location is required to play. Allow "While Using the App" location for Manhunt in Settings.', kind: 'danger', action: 'settings' };
    case 'off': return { text: '📍 Location Services are off. Turn them on in Settings to play.', kind: 'danger', action: 'settings' };
    case 'weak': return { text: `GPS weak${accuracy ? ` (±${Math.round(accuracy)} m)` : ''}. Move to open sky.`, kind: 'warn' };
    default: return null;
  }
}
