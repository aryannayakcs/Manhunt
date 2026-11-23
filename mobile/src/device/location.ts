// Foreground-only location for v1: "While Using the App" permission, watched only while the app is open.
// No background permission, no background task, no foreground service.
import { Linking } from 'react-native';
import * as Location from 'expo-location';
import { geoFromAccuracy, geoFromPermission, type Geo } from '../lib/geoStatus.ts';

export interface Fix { lat: number; lng: number; accuracy: number; heading: number | null }

export async function checkPermission(): Promise<Geo | null> {
  const [perm, services] = await Promise.all([Location.getForegroundPermissionsAsync(), Location.hasServicesEnabledAsync()]);
  return geoFromPermission(perm, services);
}

/** Ask for foreground location. Returns null when granted, else the blocking status to show. */
export async function requestPermission(): Promise<Geo | null> {
  const services = await Location.hasServicesEnabledAsync();
  const perm = await Location.requestForegroundPermissionsAsync();
  return geoFromPermission(perm, services);
}

export const openSettings = () => Linking.openSettings();

export async function watch(onFix: (f: Fix, geo: Geo) => void, onError: (geo: Geo) => void): Promise<() => void> {
  try {
    const sub = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 0 },
      (pos) => {
        const accuracy = pos.coords.accuracy ?? 9999;
        onFix({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy, heading: pos.coords.heading ?? null }, geoFromAccuracy(accuracy));
      },
      () => onError('weak'),
    );
    return () => sub.remove();
  } catch {
    onError((await checkPermission()) ?? 'weak');
    return () => {};
  }
}

export async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  try {
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    return { lat: p.coords.latitude, lng: p.coords.longitude };
  } catch { return null; }
}
