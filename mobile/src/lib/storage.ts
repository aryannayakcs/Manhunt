// Local persistence for the player's profile, the current game session (for rejoining) and preferences.
// Storage-agnostic: the app passes AsyncStorage, tests pass an in-memory map.

export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface Profile { name: string; color: string; avatar: string }
export interface Session { code: string; playerId: string; token: string }
export interface Prefs {
  /** Override for the game server URL (testing); null = use the build's default. */
  serverUrl: string | null;
  /** Haptics on top of sound (the server's "announcements" setting controls sound). */
  haptics: boolean;
}
export const DEFAULT_PREFS: Prefs = { serverUrl: null, haptics: true };

const K = { profile: 'manhunt.profile', session: 'manhunt.session', prefs: 'manhunt.prefs' } as const;

async function getJson<T>(kv: KV, key: string): Promise<T | null> {
  try { const v = await kv.getItem(key); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
async function setJson(kv: KV, key: string, v: unknown) { try { await kv.setItem(key, JSON.stringify(v)); } catch {} }
async function del(kv: KV, key: string) { try { await kv.removeItem(key); } catch {} }

const isProfile = (p: unknown): p is Profile => !!p && typeof (p as Profile).name === 'string' && typeof (p as Profile).color === 'string';
const isSession = (s: unknown): s is Session => !!s && typeof (s as Session).code === 'string' && typeof (s as Session).playerId === 'string' && typeof (s as Session).token === 'string';

export function createPersistence(kv: KV) {
  return {
    async loadProfile(): Promise<Profile | null> { const p = await getJson<Profile>(kv, K.profile); return isProfile(p) ? { ...p, avatar: p.avatar ?? '' } : null; },
    saveProfile: (p: Profile) => setJson(kv, K.profile, p),
    async loadSession(): Promise<Session | null> { const s = await getJson<Session>(kv, K.session); return isSession(s) ? s : null; },
    saveSession: (s: Session) => setJson(kv, K.session, s),
    clearSession: () => del(kv, K.session),
    async loadPrefs(): Promise<Prefs> { return { ...DEFAULT_PREFS, ...((await getJson<Partial<Prefs>>(kv, K.prefs)) ?? {}) }; },
    savePrefs: (p: Prefs) => setJson(kv, K.prefs, p),
  };
}
export type Persistence = ReturnType<typeof createPersistence>;

export function memoryKV(seed: Record<string, string> = {}): KV & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return {
    data,
    async getItem(k) { return data.get(k) ?? null; },
    async setItem(k, v) { data.set(k, v); },
    async removeItem(k) { data.delete(k); },
  };
}

/**
 * What the app shows at launch, before the server answers:
 *  - a saved session → "rejoining" (the connection sends `rejoin`; on failure it falls back to home)
 *  - a saved profile → home
 *  - nothing → character setup
 */
export type Landing = 'rejoining' | 'home' | 'character';
export function landingFor(profile: Profile | null, session: Session | null): Landing {
  if (session) return 'rejoining';
  return profile ? 'home' : 'character';
}
