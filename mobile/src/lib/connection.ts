// WebSocket connection to the game server: auto-reconnect, keepalive pings, and session restore.
// No React or React Native imports, so it runs unchanged in Node tests against the real server.
import { encodeClientMessage, parseServerMessage, type ClientMessage, type ServerMessage } from './protocol.ts';
import type { Session } from './storage.ts';

export type ConnStatus = 'connecting' | 'open' | 'closed';

/** The subset of the WebSocket API we use (browser, React Native and Node all provide it). */
export interface SocketLike {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
}
export type SocketFactory = (url: string) => SocketLike;

export interface ConnectionOptions {
  url: () => string;
  createSocket: SocketFactory;
  /** Session persistence (rejoin after a dropped connection or an app restart). */
  sessionStore: { load(): Session | null; save(s: Session): void; clear(): void };
  onStatus?: (s: ConnStatus) => void;
  /** True while a connect attempt has taken long enough that the (free-tier) server is probably waking up. */
  onWaking?: (waking: boolean) => void;
  onMessage?: (m: ServerMessage) => void;
  /** The same player connected from another device/app instance; this one stops reconnecting. */
  onReplaced?: () => void;
  /** The saved session no longer exists on the server (game over/expired, or kicked). */
  onSessionLost?: (reason: 'no_game' | 'bad_rejoin' | 'kicked') => void;
  reconnectMs?: number;
  pingMs?: number;
  wakeMs?: number;
}

const OPEN = 1;
/** Close code the server uses when a newer connection for the same player replaces this one. */
export const REPLACED_CLOSE_CODE = 4000;

export class GameConnection {
  private o: Required<Omit<ConnectionOptions, 'onStatus' | 'onWaking' | 'onMessage' | 'onReplaced' | 'onSessionLost'>> & ConnectionOptions;
  private sock: SocketLike | null = null;
  private stopped = true;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private wakeTimer: ReturnType<typeof setTimeout> | undefined;
  private pinger: ReturnType<typeof setInterval> | undefined;
  /** Rejoin the saved session on (re)connect. Off while creating/joining a new game. */
  private wantRejoin = true;
  status: ConnStatus = 'closed';
  replaced = false;

  constructor(opts: ConnectionOptions) {
    this.o = { reconnectMs: 2000, pingMs: 25000, wakeMs: 4000, ...opts };
  }

  get socket() { return this.sock; }
  get isOpen() { return this.sock?.readyState === OPEN; }

  start() {
    if (!this.stopped) return;
    this.stopped = false; this.replaced = false;
    this.connect();
  }

  stop() {
    this.stopped = true;
    this.clearTimers();
    const s = this.sock; this.sock = null;
    if (s) { s.onclose = null; s.onerror = null; s.onmessage = null; try { s.close(); } catch {} }
    this.setStatus('closed');
  }

  /** Reconnect right away (e.g. the app came back to the foreground) instead of waiting for the retry timer. */
  reconnectNow() {
    if (this.stopped || this.replaced) return;
    if (this.sock && (this.sock.readyState === 0 || this.sock.readyState === OPEN)) return;
    clearTimeout(this.retryTimer);
    this.connect();
  }

  /** Take over after "open somewhere else": reconnect and rejoin from this device. */
  reclaim() { this.stop(); this.wantRejoin = true; this.start(); }

  send(m: ClientMessage): boolean {
    if (this.sock?.readyState !== OPEN) return false;
    this.sock.send(encodeClientMessage(m));
    return true;
  }

  /** Creating or joining a game: don't rejoin the previous session if the socket drops mid-request. */
  sendNewGame(m: Extract<ClientMessage, { type: 'create_game' | 'join_game' }>) {
    this.wantRejoin = false;
    return this.send(m);
  }

  leave() {
    this.send({ type: 'leave' });
    this.o.sessionStore.clear();
  }

  private setStatus(s: ConnStatus) { if (this.status !== s) { this.status = s; this.o.onStatus?.(s); } }

  private clearTimers() {
    clearTimeout(this.retryTimer); clearTimeout(this.wakeTimer); clearInterval(this.pinger);
    this.o.onWaking?.(false);
  }

  private connect() {
    this.clearTimers();
    this.setStatus('connecting');
    this.wakeTimer = setTimeout(() => this.o.onWaking?.(true), this.o.wakeMs);
    let sock: SocketLike;
    try { sock = this.o.createSocket(this.o.url()); } catch { this.scheduleRetry(); return; }
    this.sock = sock;

    sock.onopen = () => {
      if (this.sock !== sock) return;
      clearTimeout(this.wakeTimer); this.o.onWaking?.(false);
      this.setStatus('open');
      const s = this.o.sessionStore.load();
      if (s && this.wantRejoin) sock.send(encodeClientMessage({ type: 'rejoin', ...s }));
      this.pinger = setInterval(() => { if (sock.readyState === OPEN) sock.send('{"type":"ping"}'); }, this.o.pingMs);
    };
    sock.onmessage = (e) => {
      if (this.sock !== sock) return;
      const msg = parseServerMessage(typeof e.data === 'string' ? e.data : String(e.data));
      if (!msg) return;
      switch (msg.type) {
        case 'joined':
          this.o.sessionStore.save({ code: msg.code, playerId: msg.playerId, token: msg.token });
          this.wantRejoin = true; // a dropped connection should put us back in this game
          break;
        case 'error':
          if (msg.code === 'no_game' || msg.code === 'bad_rejoin') {
            // Only a failed rejoin invalidates the session; "no game with code X" on join leaves it alone
            // (there is none anyway, since joining requires not being in a game).
            this.o.sessionStore.clear();
            this.o.onSessionLost?.(msg.code);
          }
          break;
        case 'kicked':
          this.o.sessionStore.clear();
          this.o.onSessionLost?.('kicked');
          break;
      }
      this.o.onMessage?.(msg);
    };
    sock.onclose = (ev) => {
      if (this.sock !== sock) return;
      this.sock = null;
      clearTimeout(this.wakeTimer); clearInterval(this.pinger); this.o.onWaking?.(false);
      this.setStatus('closed');
      // 4000 = this player connected from somewhere else. Don't reconnect, or both would keep kicking each other off.
      if (ev?.code === REPLACED_CLOSE_CODE) { this.replaced = true; this.o.onReplaced?.(); return; }
      this.scheduleRetry();
    };
    sock.onerror = () => { try { sock.close(); } catch {} };
  }

  private scheduleRetry() {
    if (this.stopped) return;
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.connect(), this.o.reconnectMs);
  }
}
