import Constants from 'expo-constants';

/**
 * Game server URL, in priority order:
 *  1. in-app override (long-press the title on the home screen; for testing)
 *  2. EXPO_PUBLIC_WS_URL baked into the build (store builds: wss://…/ws)
 *  3. development: the machine running the Expo dev server, port 8080 (works on simulators and phones on the same Wi-Fi)
 */
export function defaultServerUrl(): string {
  const env = process.env.EXPO_PUBLIC_WS_URL;
  if (env) return env;
  const hostUri = Constants.expoConfig?.hostUri ?? (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } }).manifest2?.extra?.expoGo?.debuggerHost;
  const host = hostUri?.split(':')[0] || 'localhost';
  return `ws://${host}:8080/ws`;
}

export const WEB_URL: string | null = process.env.EXPO_PUBLIC_WEB_URL || null;

// Free dark vector map, no API key (openfreemap.org), same as the web app.
export const MAP_STYLE: string = process.env.EXPO_PUBLIC_MAP_STYLE || 'https://tiles.openfreemap.org/styles/dark';
