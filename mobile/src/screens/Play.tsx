import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '../game/GameProvider.tsx';
import type { GameState, PublicPlayer } from '../lib/protocol.ts';
import { catchCandidates, chaserMap, freeRunners, runnerMap, spectatorMap } from '../lib/mapModel.ts';
import { BEAT_MS, beatStrength, dangerLevel, effectivePhase, gameViewFor, heartbeatMs, overlaysFor } from '../lib/view.ts';
import { geoMessage } from '../lib/geoStatus.ts';
import { distM, fmtAge, fmtM, fmtTime } from '../lib/util.ts';
import { play } from '../device/sound.ts';
import { heartbeatTap } from '../device/haptics.ts';
import { openSettings } from '../device/location.ts';
import { MapView } from '../components/MapView.tsx';
import { T } from '../theme.ts';
import { Avatar, Banner, Big, Btn, Card, Disp, Grow, Hint, Lbl, Mut, Pill, PlayerRow, Pulse, Ring, Row, Screen, Sheet, TagText, Take, Timer } from '../components/ui.tsx';
import { confirm } from './Lobby.tsx';

const byId = (s: GameState, id: string) => s.players.find((p) => p.id === id);

export function Game({ s }: { s: GameState }) {
  const { geo, accuracy, ready, makeReady } = useGame();
  const ins = useSafeAreaInsets();
  const phase = effectivePhase(s);
  const [reveal, setReveal] = useState(false);
  const seen = useRef<string | null>(null);

  // Show the role reveal once per game, right after it starts.
  useEffect(() => {
    if (seen.current === null && (phase === 'headstart' || phase === 'active')) { seen.current = s.code; setReveal(true); }
  }, [phase, s.code]);
  const hideReveal = useCallback(() => setReveal(false), []);

  const v = gameViewFor(s);
  const view = v === 'jailed' ? <JailedView s={s} />
    : v === 'spectator' ? <SpectatorView s={s} />
    : v.startsWith('chaser') ? <ChaserView s={s} headStart={v === 'chaser-headstart'} />
    : <RunnerView s={s} headStart={v === 'runner-headstart'} />;
  const gm = geoMessage(geo, accuracy);

  return (
    <View style={{ flex: 1 }}>
      {view}
      {reveal && <RoleReveal role={s.you.role} headStartSec={s.timers.headStartLeftSec} onDone={hideReveal} />}
      {s.phase === 'paused' && <Paused s={s} />}
      {s.you.isHost && <HostMenu s={s} />}
      {/* Relaunched mid-game: sound and keep-awake need the tap again. */}
      {!ready && (
        <View style={[st.sysTop, { top: ins.top + 66, zIndex: 66 }]}>
          <Btn size="sm" tone="default" title="🔈 Tap to turn sound, location & keep-awake back on" onPress={() => void makeReady()} style={{ backgroundColor: T.warnD, borderWidth: 0 }} />
        </View>
      )}
      {gm?.action && <View style={[st.sysBottom, { bottom: ins.bottom + 12 }]}><Banner kind="danger" onPress={openSettings}>{gm.text} Tap to open Settings.</Banner></View>}
    </View>
  );
}

export function RoleReveal({ role, headStartSec, onDone }: { role: 'chaser' | 'runner'; headStartSec: number | null; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 4500); return () => clearTimeout(t); }, [onDone]);
  const c = role === 'chaser';
  const col = c ? T.chaser : T.runner;
  return (
    <Take bg={c ? T.chaserD : T.runnerD} onPress={onDone} z={45} label="Continue">
      <Lbl center color={col}>You are a</Lbl>
      <Big color={col} size={92}>{c ? 'Chaser' : 'Runner'}</Big>
      <Mut center style={{ color: T.tx }}>{c ? 'Stay at the start. Close your eyes.' : 'Run and hide!'}</Mut>
      {headStartSec != null && <Text style={{ color: T.tx, textAlign: 'center', fontFamily: T.uiBold }}>{c ? 'Release' : 'Chasers released'} in {fmtTime(headStartSec)}</Text>}
      <Hint>Tap to continue</Hint>
    </Take>
  );
}

/* ---------------- Chaser ---------------- */
export function ChaserView({ s, headStart }: { s: GameState; headStart: boolean }) {
  const { send } = useGame();
  const [pick, setPick] = useState(false);
  const t = s.timers;
  const pc = s.pendingCatch && s.pendingCatch.chaserId === s.you.id ? s.pendingCatch : null;

  if (headStart) {
    return (
      <Screen bg="#000">
        <View style={{ flex: 1, justifyContent: 'center', gap: 12 }}>
          <Lbl center color={T.chaser}>Chasers released in</Lbl>
          <Timer sec={fmtTime(t.headStartLeftSec)} size={110} color={T.chaser} />
          <Disp size={36} center>Don&apos;t peek.</Disp>
        </View>
        <Hint>Keep Manhunt open · location only works while the app is on screen</Hint>
      </Screen>
    );
  }

  const { markers, circles } = chaserMap(s);
  const free = catchCandidates(s);
  const total = s.players.filter((p) => p.role === 'runner' || p.status !== 'free').length;
  const target = pc ? byId(s, pc.runnerId) : null;

  return (
    <Screen style={{ gap: 10 }}>
      <TopBar host={s.you.isHost}>
        {t.finalCountdownActive
          ? <Pulse><Pill><Text style={{ fontFamily: T.mono, fontSize: 22, color: T.danger }}>{fmtTime(t.gameLeftSec)}</Text></Pill></Pulse>
          : <Pill><Text style={{ fontFamily: T.mono, fontSize: 22, color: T.tx }}>{fmtTime(t.gameLeftSec)}</Text></Pill>}
        <Pill small="Next">{t.nextUpdateInSec != null ? fmtTime(t.nextUpdateInSec) : s.settings.locationUpdates.mode === 'live' ? 'LIVE' : '—'}</Pill>
        <Pill small="Free">{`${free.length}/${Math.max(total, free.length)}`}</Pill>
      </TopBar>
      {t.finalCountdownActive && <Banner kind="danger">⚠ Final countdown. Updates are faster.</Banner>}
      <ZoneBar s={s} />
      <MapView zone={s.zone} finalRadiusM={s.zone.nextRadiusM} jail={s.jail} markers={markers} circles={circles} fit />
      <HuntList s={s} />
      {pc && <Card style={{ alignItems: 'center' }}><Lbl>Waiting for {target?.name} to confirm…</Lbl><Timer sec={`auto in ${pc.autoAcceptInSec} s`} size={26} /></Card>}
      <Btn title="Catch" tone="chaser" style={{ minHeight: 68 }} disabled={!!pc || free.length === 0} onPress={() => setPick(true)} />
      {s.settings.catching.auto && <Hint>⚡ Auto-catch on: stay within {s.settings.catching.autoRadiusM} m ({Math.round(s.settings.catching.autoRadiusM * 3.28)} ft) of a runner{s.settings.catching.autoHoldSec ? ` for ${s.settings.catching.autoHoldSec} s` : ''} to catch them</Hint>}
      {pick && !pc && (
        <Sheet>
          <Disp size={36}>Who did you catch?</Disp>
          {free.map(({ p, d }) => (
            <PlayerRow key={p.id} style={{ minHeight: 72 }} disabled={p.immuneSec > 0} label={`Catch ${p.name}`} onPress={() => { send({ type: 'catch', runnerId: p.id }); setPick(false); }}>
              <Avatar p={p} /><Text style={{ flex: 1, color: T.tx, fontFamily: T.uiBold, fontSize: 20 }}>{p.name}</Text>
              {p.immuneSec > 0 ? <ImmuneBadge sec={p.immuneSec} /> : d != null && <Text style={{ color: T.tx2, fontSize: 13 }}>~{Math.round(d)} m</Text>}
            </PlayerRow>
          ))}
          <Hint>Tap who you tagged. They confirm on their phone.</Hint>
          <Btn title="Cancel" tone="ghost" onPress={() => setPick(false)} />
        </Sheet>
      )}
    </Screen>
  );
}

const ImmuneBadge = ({ sec, long }: { sec: number; long?: boolean }) => (
  <View style={{ backgroundColor: T.runnerD, borderColor: T.runner, borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 }}>
    <Text style={{ color: T.runner, fontFamily: T.uiBold, fontSize: 13 }}>🛡 {long ? 'Immune ' : ''}{Math.ceil(sec)}{long ? ' s' : 's'}</Text>
  </View>
);

/** Leaves room on the right for the host menu button. */
const TopBar = ({ children, host }: { children: React.ReactNode; host: boolean }) => (
  <Row style={{ justifyContent: 'space-between', paddingRight: host ? 54 : 0 }}>{children}</Row>
);

/** Shrinking zone: countdown to the next shrink, or "shrinking now". Dashed circle on the map = next size. */
function ZoneBar({ s }: { s: GameState }) {
  const z = s.zone;
  if (!s.settings.shrinkingZone.enabled || z.nextRadiusM == null || z.nextShrinkInSec == null) return null;
  const stage = z.stage && z.stages ? ` · ${z.stage}/${z.stages}` : '';
  const text = z.shrinking ? `◎ Zone shrinking to ${fmtM(z.nextRadiusM)}${stage}` : `◎ Zone shrinks to ${fmtM(z.nextRadiusM)} in ${fmtTime(z.nextShrinkInSec)}${stage}`;
  const body = <View style={{ backgroundColor: z.shrinking ? T.warn : T.warnD, borderRadius: 12, paddingVertical: 7, paddingHorizontal: 10 }}><Text style={{ color: z.shrinking ? '#000' : T.warn, textAlign: 'center', fontFamily: T.uiBold, fontSize: 13 }}>{text}</Text></View>;
  return z.shrinking ? <Pulse>{body}</Pulse> : body;
}

/** Everyone the chaser is hunting, with when each was last seen. */
function HuntList({ s }: { s: GameState }) {
  const list = freeRunners(s);
  if (!list.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6 }} accessibilityLabel="Runners still free">
      {list.map((p) => {
        const r = s.map.runners.find((x) => x.playerId === p.id);
        const bad = p.gpsLost || r?.reason === 'out_of_zone';
        const label = p.gpsLost ? '📵 phone off' : r?.reason === 'out_of_zone' ? 'left zone' : r ? fmtAge(r.ageSec) : 'not seen yet';
        return (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: T.s1, borderColor: T.line, borderWidth: 1, borderLeftWidth: 3, borderLeftColor: p.color, borderRadius: 12, paddingVertical: 4, paddingLeft: 4, paddingRight: 10 }}>
            <Avatar p={p} size={32} /><Text style={{ color: T.tx, fontFamily: T.uiBold, fontSize: 14 }}>{p.name}</Text>
            <Text style={{ color: bad ? T.danger : T.tx2, fontSize: 11, fontFamily: bad ? T.uiBold : T.ui }}>{label}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

/* ---------------- Runner ---------------- */
const DANGER = ['All quiet', 'A chaser is nearby', 'A chaser is close', 'A chaser is very, very near'];
const DANGER_COL = [T.tx3, T.warn, '#ff7a2c', T.danger];
/** Pulsing danger warning. Says how close, never where. */
function Danger({ level, big = false }: { level: number; big?: boolean }) {
  const text = <Text accessibilityRole="text" accessibilityLiveRegion="polite" style={{ fontFamily: T.disp, textTransform: 'uppercase', textAlign: 'center', color: DANGER_COL[level], fontSize: big ? (level === 3 ? 58 : 46) : 28, lineHeight: big ? (level === 3 ? 58 : 46) : 28 }}>{DANGER[level]}</Text>;
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'center', gap: 8 }}>
        {[1, 2, 3].map((i) => <View key={i} style={{ width: 54, height: 14, borderRadius: 7, backgroundColor: level >= i ? DANGER_COL[i] : T.s3 }} />)}
      </Row>
      {level ? <Pulse speed={BEAT_MS[level]} min={0.35}>{text}</Pulse> : text}
      {big && level === 3 && <Mut center>Stay hidden. Don&apos;t move.</Mut>}
    </View>
  );
}

function useHeartbeat(ms: number) {
  // The rate can change every second (zone countdown), so each beat schedules the next with the latest
  // rate instead of restarting an interval, which would skip or double beats.
  const rate = useRef(ms);
  useEffect(() => { rate.current = ms; }, [ms]);
  const on = ms > 0;
  useEffect(() => {
    rate.current = ms;
    if (!on) return;
    let id: ReturnType<typeof setTimeout>;
    const beat = () => {
      if (!rate.current) return;
      play('beat'); heartbeatTap(beatStrength(rate.current));
      id = setTimeout(beat, rate.current);
    };
    beat();
    return () => clearTimeout(id);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps -- the latest rate comes from the ref
}

/** Red glow around the screen edge that beats with the heartbeat (web: .vig). */
function Vignette({ level }: { level: number }) {
  const [v] = useState(() => new Animated.Value(0.35));
  useEffect(() => {
    if (!level) return;
    const ms = BEAT_MS[level];
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: ms * 0.3, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.4, duration: ms * 0.7, useNativeDriver: true }),
    ]));
    a.start(); return () => a.stop();
  }, [level, v]);
  if (!level) return null;
  const w = [0, 6, 14, 26][level];
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 20, opacity: v, borderWidth: w, borderColor: `rgba(255,45,79,${[0, 0.3, 0.55, 0.85][level]})` }]} />;
}

export function RunnerView({ s, headStart }: { s: GameState; headStart: boolean }) {
  const { send } = useGame();
  const y = s.you; const t = s.timers;
  const level = dangerLevel(s);
  useHeartbeat(heartbeatMs(s));
  const view = s.settings.runnerView;
  const me = byId(s, y.id);
  const pc = s.pendingCatch && s.pendingCatch.runnerId === y.id ? s.pendingCatch : null;
  const chaser = pc ? byId(s, pc.chaserId) : null;
  const overlays = overlaysFor(s);

  return (
    <View style={{ flex: 1 }}>
      <Screen style={{ gap: 10 }} dim>
        <TopBar host={y.isHost}>
          <Timer sec={headStart ? fmtTime(t.headStartLeftSec) : fmtTime(t.gameLeftSec)} size={30} color={T.runner} />
          <Row>
            {me && me.immuneSec > 0 && <ImmuneBadge sec={me.immuneSec} long />}
            {t.chaserRevealInSec != null && <Pill small="Chasers">{s.map.chasers.length ? 'NOW' : fmtTime(t.chaserRevealInSec)}</Pill>}
            <Pill small="Free">{String(freeRunners(s).length)}</Pill>
          </Row>
        </TopBar>
        {headStart && <Banner kind="info" center>Run and hide! Chasers released in {fmtTime(t.headStartLeftSec)}</Banner>}
        <ZoneBar s={s} />
        {view === 'map' && <MapView zone={s.zone} finalRadiusM={s.zone.nextRadiusM} jail={s.jail} markers={runnerMap(s)} dim fit />}
        {view === 'none' ? <View style={{ flex: 1, justifyContent: 'center' }}><Danger level={level} big /></View> : <Danger level={level} />}
        <Hint>{s.settings.catching.auto ? `⚡ Auto-catch: a chaser within ${Math.round(s.settings.catching.autoRadiusM * 3.28)} ft catches you · ` : ''}Keep Manhunt open on screen · lower your brightness</Hint>
      </Screen>
      <Vignette level={level} />

      {overlays.includes('jailbreak_progress') && s.jail && y.jailbreakProgressSec != null && (
        <Take bg="#000c">
          <Ring value={y.jailbreakProgressSec} max={s.settings.jail.holdSec} text={`${Math.floor(y.jailbreakProgressSec)}/${s.settings.jail.holdSec}`} />
          <Disp size={36} center>Freeing your team…</Disp>
        </Take>
      )}

      {overlays.includes('out_of_zone') && (
        <Take bg={T.dangerD}>
          {y.revealedForLeavingZone
            ? <><Big color="#fff" size={62}>Chasers can see you!</Big>{y.outOfZoneOutInSec != null && <Pulse><Timer sec={`${y.outOfZoneOutInSec} s`} color={T.danger} /></Pulse>}</>
            : <><Big color={T.danger} size={76}>Get back in!</Big><Pulse><Timer sec={`${y.outOfZoneRevealInSec ?? 0} s`} color={T.danger} /></Pulse><Mut center style={{ color: T.tx }}>Chasers see you in {y.outOfZoneRevealInSec ?? 0} s</Mut></>}
          {y.outOfZoneOutInSec != null && <Text style={{ color: T.tx, textAlign: 'center', fontFamily: T.uiHeavy, fontSize: 20 }}>You&apos;re OUT in {y.outOfZoneOutInSec} s</Text>}
          <Hint>Return inside the play zone</Hint>
        </Take>
      )}

      {pc && (
        <Take bg={T.chaserD} z={50}>
          <Lbl center>Catch request</Lbl>
          <Big size={54}>{`${chaser?.name ?? 'A chaser'} says\nthey caught you`}</Big>
          <Timer sec={`auto-yes in ${pc.autoAcceptInSec} s`} size={26} />
          <Grow />
          <Btn title="Yes, caught" tone="runner" size="xl" onPress={() => send({ type: 'catch_response', catchId: pc.catchId, accept: true })} />
          <Btn title="No, they didn't" tone="danger" size="xl" onPress={() => send({ type: 'catch_response', catchId: pc.catchId, accept: false })} />
        </Take>
      )}
    </View>
  );
}

/* ---------------- Jailed ---------------- */
export function JailedView({ s }: { s: GameState }) {
  const mates = s.players.filter((p) => p.role === 'runner' && p.id !== s.you.id);
  return (
    <Screen style={{ gap: 10 }} dim>
      <Disp size={44} color={T.warn} style={{ paddingRight: s.you.isHost ? 54 : 0 }}>You&apos;re in jail</Disp>
      <Mut>Walk to the jail and wait for a teammate to free you.</Mut>
      {s.jail && s.you.location && <Banner kind="warn" center>⛓ Jail is {Math.round(distM(s.you.location, s.jail.location))} m away</Banner>}
      <ZoneBar s={s} />
      <MapView zone={s.zone} finalRadiusM={s.zone.nextRadiusM} jail={s.jail} markers={runnerMap(s)} dim fit />
      <Row wrap>
        {mates.map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: T.s1, borderColor: T.line, borderWidth: 1, borderRadius: 16, paddingVertical: 4, paddingHorizontal: 10 }}>
            <Avatar p={p} size={32} /><Text style={{ color: T.tx }}>{p.name}</Text><StatusTag p={p} />
          </View>
        ))}
      </Row>
      <Timer sec={fmtTime(s.timers.gameLeftSec)} size={30} />
    </Screen>
  );
}
const StatusTag = ({ p }: { p: PublicPlayer }) => p.status === 'free' ? <TagText text="free" bg={T.runnerD} fg={T.runner} /> : p.status === 'jailed' ? <TagText text="jailed" bg={T.warnD} fg={T.warn} /> : <TagText text="out" />;

/* ---------------- Spectator ---------------- */
export function SpectatorView({ s }: { s: GameState }) {
  const { markers, circles } = spectatorMap(s);
  const free = freeRunners(s);
  return (
    <Screen style={{ gap: 10 }}>
      <TopBar host={s.you.isHost}><TagText text="Spectating" /><Pill><Text style={{ fontFamily: T.mono, fontSize: 20, color: T.tx }}>{fmtTime(s.timers.gameLeftSec)}</Text></Pill></TopBar>
      <MapView zone={s.zone} finalRadiusM={s.zone.nextRadiusM} jail={s.jail} markers={markers} circles={circles} fit />
      <Row wrap>
        <Lbl>Still free:</Lbl>
        {free.length === 0 ? <Text style={{ color: T.tx2 }}>nobody</Text> : free.map((p) => <Pill key={p.id}>{`${p.avatar ?? ''} ${p.name}`}</Pill>)}
      </Row>
    </Screen>
  );
}

/* ---------------- Paused / host ---------------- */
export function Paused({ s }: { s: GameState }) {
  const { send } = useGame();
  return (
    <Take z={48}>
      <Big>Paused</Big>
      <Mut center>Game paused by host</Mut>
      {s.you.isHost && <Btn title="Resume" tone="runner" size="xl" onPress={() => send({ type: 'resume' })} />}
    </Take>
  );
}

export function HostMenu({ s }: { s: GameState }) {
  const { send } = useGame();
  const [open, setOpen] = useState(false);
  const ins = useSafeAreaInsets();
  const paused = s.phase === 'paused';
  return (
    <>
      <View style={[st.menuBtn, { top: ins.top + 10 }]} pointerEvents="box-none">
        <Btn size="sm" title="⋯" label="Host menu" onPress={() => setOpen(true)} style={{ width: 44, minHeight: 44, paddingHorizontal: 0, borderRadius: 14 }} />
      </View>
      {open && (
        <Sheet z={52}>
          <Disp size={34}>Host controls</Disp>
          <Btn title={paused ? 'Resume' : 'Pause'} onPress={() => { send({ type: paused ? 'resume' : 'pause' }); setOpen(false); }} />
          <Btn title="End game" tone="danger" onPress={() => confirm('End the game for everyone?', () => { send({ type: 'end_game' }); setOpen(false); })} />
          {s.players.filter((p) => p.id !== s.you.id).map((p) => (
            <PlayerRow key={p.id} label={`Kick ${p.name}`} onPress={() => confirm(`Kick ${p.name}?`, () => send({ type: 'kick', playerId: p.id }))}>
              <Text style={{ flex: 1, color: T.tx, fontFamily: T.uiBold }}>{p.name}</Text><TagText text="Kick" />
            </PlayerRow>
          ))}
          <Btn title="Close" tone="ghost" onPress={() => setOpen(false)} />
        </Sheet>
      )}
    </>
  );
}

const st = StyleSheet.create({
  sysTop: { position: 'absolute', top: 100, left: 12, right: 12 },
  sysBottom: { position: 'absolute', bottom: 30, left: 12, right: 12, zIndex: 55 },
  menuBtn: { position: 'absolute', top: 58, right: 12, zIndex: 49, elevation: 49 },
});
