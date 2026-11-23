import type { LatLng } from './protocol.ts';

export function fmtTime(sec: number | null | undefined): string {
  if (sec == null) return '--:--';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0'), ss = String(r).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function fmtAge(sec: number): string {
  if (sec < 60) return `${Math.round(sec)}s ago`;
  return `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}s ago`;
}

export const fmtM = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`);

/** GeoJSON polygon approximating a circle (meters). */
export function circlePolygon(c: LatLng, radiusM: number, steps = 64): GeoJSON.Feature<GeoJSON.Polygon> {
  const coords: [number, number][] = [];
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.cos((c.lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    coords.push([c.lng + dLng * Math.cos(a), c.lat + dLat * Math.sin(a)]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coords] } };
}

export function distM(a: LatLng, b: LatLng): number {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const eastOf = (c: LatLng, m: number): LatLng => ({ lat: c.lat, lng: c.lng + m / (111320 * Math.cos((c.lat * Math.PI) / 180)) });

/** [sw, ne] bounds around a circle, padded, as [lng, lat] pairs. */
export function circleBounds(c: LatLng, radiusM: number, pad = 1.25): [number, number, number, number] {
  const d = radiusM * pad, dLat = d / 111320, dLng = d / (111320 * Math.cos((c.lat * Math.PI) / 180));
  return [c.lng - dLng, c.lat - dLat, c.lng + dLng, c.lat + dLat];
}
