// Join links: manhunt://join/ABCD (custom scheme) and https://<web host>/join/ABCD (universal/app links,
// same URL the web app shares, so one link works with or without the app installed).
import { isValidCode, normalizeCode } from './protocol.ts';

export function joinCodeFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/^[a-z][a-z0-9+.-]*:\/\/(?:[^/?#]*\/)*?join\/([A-Za-z]{4})(?:[/?#]|$)/i)
    ?? url.match(/^[a-z][a-z0-9+.-]*:\/?join\/([A-Za-z]{4})(?:[/?#]|$)/i);
  if (!m) return null;
  const code = normalizeCode(m[1]);
  return isValidCode(code) ? code : null;
}

/** The link players share. Uses the hosted web app when configured (works without the app), else the app scheme. */
export function joinLink(code: string, webUrl: string | null | undefined): string {
  const base = (webUrl ?? '').replace(/\/+$/, '');
  return base ? `${base}/join/${code}` : `manhunt://join/${code}`;
}
