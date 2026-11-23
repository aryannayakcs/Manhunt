// App-wide game state: server connection, session, location, keep-awake and event feedback.
// Native port of frontend/lib/game.tsx; protocol/session logic lives in lib/ (unit-tested in Node).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GameConnection, type ConnStatus, type SocketLike } from '../lib/connection.ts';
import { feedbackFor, type FlashKind, type PingLevel, type ToastKind } from '../lib/feedback.ts';
import type { ClientMessage, GameState } from '../lib/protocol.ts';
import { createPersistence, DEFAULT_PREFS, type Prefs, type Profile, type Session } from '../lib/storage.ts';
import type { Geo } from '../lib/geoStatus.ts';
import { defaultServerUrl } from '../config.ts';
import { initAudio, play, setSoundEnabled, speak } from '../device/sound.ts';
import { buzz, setHapticsEnabled } from '../device/haptics.ts';
import * as loc from '../device/location.ts';
import { allowSleep, keepAwake } from '../device/awake.ts';

export interface Toast { id: number; text: string; kind: ToastKind }
export interface Flash { id: number; kind: FlashKind; text: string }
export interface Ping { id: number; level: PingLevel }

export interface Ctx {
  booted: boolean;
  conn: ConnStatus;
  waking: boolean;
  state: GameState | null;
  /** A saved session is being restored (app relaunched mid-game). */
  rejoining: boolean;
  profile: Profile | null;
  setProfile: (p: Profile) => void;
  send: (m: ClientMessage) => void;
  createGame: () => void;
  joinGame: (code: string) => void;
  leave: () => void;
  error: string | null;
  clearError: () => void;
  toasts: Toast[];
  flash: Flash | null;
  clearFlash: () => void;
  geo: Geo;
  accuracy: number | null;
  /** "I'm ready" done: location permission granted, sound unlocked, screen kept awake. */
  ready: boolean;
  awake: boolean;
  makeReady: () => Promise<void>;
  kicked: boolean;
  clearKicked: () => void;
  pendingCode: string | null;
  setPendingCode: (c: string | null) => void;
  notify: (text: string, kind?: ToastKind) => void;
  replaced: boolean;
  reclaim: () => void;
  ping: Ping | null;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  serverUrl: string;
}

export const GameCtx = createContext<Ctx>(null as unknown as Ctx);
export const useGame = () => useContext(GameCtx);

const store = createPersistence(AsyncStorage);

export function GameProvider({ children }: { children: ReactNode }) {
  const [booted, setBooted] = useState(false);
  const [conn, setConn] = useState<ConnStatus>('connecting');
  const [waking, setWaking] = useState(false);
  const [state, setState] = useState<GameState | null>(null);
  const [rejoining, setRejoining] = useState(false);
  const [profile, setProfileS] = useState<Profile | null>(null);
  const [prefs, setPrefsS] = useState<Prefs>(DEFAULT_PREFS);
  const [error, setError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [flash, setFlash] = useState<Flash | null>(null);
  const [geo, setGeo] = useState<Geo>('idle');
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [awake, setAwake] = useState(false);
  const [kicked, setKicked] = useState(false);
  const [replaced, setReplaced] = useState(false);
  const [pingState, setPing] = useState<Ping | null>(null);
  const [pendingCode, setPendingCode] = useState<string | null>(null);

  const connRef = useRef<GameConnection | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const sessionRef = useRef<Session | null>(null);
  const profileRef = useRef<Profile | null>(null);
  const idc = useRef(1);
  const stopWatch = useRef<(() => void) | null>(null);
  const lastFix = useRef<loc.Fix | null>(null);
  const lastSent = useRef(0);
  const readyRef = useRef(false);

  useEffect(() => { setSoundEnabled(state?.settings.announcements ?? true); }, [state?.settings.announcements]);
  useEffect(() => { setHapticsEnabled(prefs.haptics); }, [prefs.haptics]);

  const toast = useCallback((text: string, kind: ToastKind = 'info') => {
    const id = idc.current++;
    setToasts((t) => [...t.slice(-3), { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);
  const doFlash = useCallback((kind: FlashKind, text: string, ms = 3000) => {
    const id = idc.current++;
    setFlash({ id, kind, text });
    setTimeout(() => setFlash((f) => (f?.id === id ? null : f)), ms);
  }, []);
  const ping = useCallback((level: PingLevel) => {
    const id = idc.current++;
    setPing({ id, level });
    buzz(level);
    setTimeout(() => setPing((p) => (p?.id === id ? null : p)), 900);
  }, []);

  const onEvent = useCallback((ev: string, d?: Record<string, unknown>) => {
    const f = feedbackFor(ev, d ?? {}, stateRef.current);
    if (!f) return;
    if (f.sound) play(f.sound);
    if (f.ping) ping(f.ping);
    if (f.toast) toast(f.toast.text, f.toast.kind);
    if (f.say) speak(f.say);
    if (f.flash) doFlash(f.flash.kind, f.flash.text, f.flash.ms);
  }, [ping, toast, doFlash]);

  // Device behavior that only makes sense in a game (location, keep-awake) starts with the first state
  // and stops when the game is gone. Set below, once those functions exist.
  const gameStarted = useRef<() => void>(() => {});
  const gameGone = useRef<() => void>(() => {});
  const clearGame = useCallback(() => {
    stateRef.current = null; setState(null); setRejoining(false);
    gameGone.current();
  }, []);

  // ----- Boot: load saved profile/session/prefs, then connect -----
  const serverUrl = prefs.serverUrl || defaultServerUrl();
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [p, s, pr] = await Promise.all([store.loadProfile(), store.loadSession(), store.loadPrefs()]);
      if (cancelled) return;
      profileRef.current = p; setProfileS(p);
      sessionRef.current = s; setRejoining(!!s);
      setPrefsS(pr);
      setBooted(true);
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!booted) return;
    const c = new GameConnection({
      url: () => serverUrl,
      createSocket: (u) => new WebSocket(u) as unknown as SocketLike,
      sessionStore: {
        load: () => sessionRef.current,
        save: (s) => { sessionRef.current = s; void store.saveSession(s); },
        clear: () => { sessionRef.current = null; void store.clearSession(); },
      },
      onStatus: setConn,
      onWaking: setWaking,
      onReplaced: () => setReplaced(true),
      onSessionLost: (why) => { clearGame(); if (why === 'kicked') setKicked(true); },
      onMessage: (msg) => {
        switch (msg.type) {
          case 'state': {
            const prev = stateRef.current;
            if (prev?.phase !== msg.state.phase) setError(null);
            stateRef.current = msg.state; setState(msg.state); setRejoining(false);
            if (!prev) gameStarted.current();
            break;
          }
          case 'event': onEvent(msg.event, msg.data); break;
          case 'error':
            if (msg.code === 'bad_rejoin' || msg.code === 'too_far') break; // too_far is shown via catch_rejected
            // During a game, errors are momentary: toast. In menus, a banner until dismissed.
            if (stateRef.current && stateRef.current.phase !== 'lobby') toast(msg.message, 'warn'); else setError(msg.message);
            break;
        }
      },
    });
    connRef.current = c;
    c.start();
    return () => { c.stop(); connRef.current = null; };
  }, [booted, serverUrl, onEvent, toast, clearGame]);

  const send = useCallback((m: ClientMessage) => { connRef.current?.send(m); }, []);

  // ----- Location -----
  const sendFix = useCallback(() => {
    const f = lastFix.current;
    if (!f || !stateRef.current || !connRef.current?.isOpen) return; // only while in a game
    lastSent.current = Date.now();
    connRef.current.send({ type: 'location', ...f });
  }, []);
  // Phones stop reporting GPS when you stand still. Re-send the last fix every few seconds so a
  // hiding runner still counts as "here" for heartbeat, catches and jailbreaks.
  useEffect(() => {
    const id = setInterval(() => { if (Date.now() - lastSent.current > 4000) sendFix(); }, 2000);
    return () => clearInterval(id);
  }, [sendFix]);

  const startGeo = useCallback(async () => {
    if (stopWatch.current) return true;
    const blocked = await loc.checkPermission().catch(() => 'denied' as const);
    if (blocked) { setGeo(blocked); return false; }
    stopWatch.current = await loc.watch(
      (f, g) => {
        lastFix.current = f; setAccuracy(f.accuracy); setGeo(g);
        if (Date.now() - lastSent.current >= 900) sendFix();
      },
      (g) => setGeo(g),
    );
    return true;
  }, [sendFix]);
  const stopGeo = useCallback(() => { stopWatch.current?.(); stopWatch.current = null; setGeo('idle'); setAccuracy(null); }, []);


  const makeReady = useCallback(async () => {
    await initAudio();
    const blocked = await loc.requestPermission().catch(() => 'denied' as const);
    if (blocked) { setGeo(blocked); setReady(false); readyRef.current = false; return; } // can't continue without location
    await startGeo();
    setAwake(await keepAwake());
    readyRef.current = true; setReady(true);
  }, [startGeo]);

  // Joined/rejoined a game and permission is already granted (e.g. after relaunch): resume location
  // without prompting. Leaving (or being removed) ends the game's device behavior.
  useEffect(() => {
    gameStarted.current = () => { void startGeo(); };
    gameGone.current = () => { stopGeo(); allowSleep(); setAwake(false); setReady(false); readyRef.current = false; };
  }, [startGeo, stopGeo]);

  // ----- App lifecycle (v1 is foreground-only) -----
  const backgroundAt = useRef<number | null>(null);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st: AppStateStatus) => {
      if (st !== 'active') { if (backgroundAt.current == null) backgroundAt.current = Date.now(); return; }
      const away = backgroundAt.current ? Date.now() - backgroundAt.current : 0;
      backgroundAt.current = null;
      connRef.current?.reconnectNow();
      sendFix();
      if (readyRef.current) void keepAwake().then(setAwake);
      // Re-check location permission: the player may have changed it in Settings.
      if (stateRef.current) void loc.checkPermission().then((b) => { if (b) { setGeo(b); stopWatch.current?.(); stopWatch.current = null; } else void startGeo(); });
      const s = stateRef.current;
      if (away > 25000 && s?.phase === 'active' && s.you.role === 'runner' && s.you.status === 'free') {
        doFlash('revealed', 'Manhunt was closed, so it stopped sharing your location and chasers saw your last spot. Keep the app open!', 7000);
      }
    });
    return () => sub.remove();
  }, [sendFix, doFlash, startGeo]);

  // ----- Actions -----
  const setProfile = useCallback((p: Profile) => {
    profileRef.current = p; setProfileS(p); void store.saveProfile(p);
    if (stateRef.current) connRef.current?.send({ type: 'update_profile', ...p });
  }, []);
  const createGame = useCallback(() => {
    const p = profileRef.current; if (!p) return;
    setError(null);
    connRef.current?.sendNewGame({ type: 'create_game', name: p.name, color: p.color, avatar: p.avatar || undefined });
  }, []);
  const joinGame = useCallback((code: string) => {
    const p = profileRef.current; if (!p) return;
    setError(null);
    connRef.current?.sendNewGame({ type: 'join_game', code: code.toUpperCase(), name: p.name, color: p.color, avatar: p.avatar || undefined });
    setPendingCode(null);
  }, []);
  const leave = useCallback(() => {
    connRef.current?.leave();
    sessionRef.current = null;
    clearGame();
  }, [clearGame]);
  const reclaim = useCallback(() => { setReplaced(false); connRef.current?.reclaim(); }, []);
  const setPrefs = useCallback((p: Prefs) => { setPrefsS(p); void store.savePrefs(p); }, []);

  const value = useMemo<Ctx>(() => ({
    booted, conn, waking, state, rejoining, profile, setProfile, send, createGame, joinGame, leave,
    error, clearError: () => setError(null), toasts, flash, clearFlash: () => setFlash(null),
    geo, accuracy, ready, awake, makeReady, kicked, clearKicked: () => setKicked(false), pendingCode, setPendingCode,
    notify: toast, replaced, reclaim, ping: pingState, prefs, setPrefs, serverUrl,
  }), [booted, conn, waking, state, rejoining, profile, setProfile, send, createGame, joinGame, leave, error, toasts, flash,
    geo, accuracy, ready, awake, makeReady, kicked, pendingCode, toast, replaced, reclaim, pingState, prefs, setPrefs, serverUrl]);

  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>;
}
