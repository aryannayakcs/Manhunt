import { useEffect, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import QRCode from 'react-native-qrcode-svg';
import { useGame } from '../game/GameProvider.tsx';
import type { GameState, LatLng } from '../lib/protocol.ts';
import { joinLink } from '../lib/deeplink.ts';
import { geoMessage } from '../lib/geoStatus.ts';
import { startBlock } from '../lib/view.ts';
import { distM, eastOf, fmtTime } from '../lib/util.ts';
import { WEB_URL } from '../config.ts';
import { openSettings, currentPosition } from '../device/location.ts';
import { MapView } from '../components/MapView.tsx';
import { T } from '../theme.ts';
import {
  Avatar, Banner, Btn, Card, CodeBoxes, Disp, Grow, Hint, Lbl, Mut, Pill, PlayerRow, Pulse, Row, Screen, Seg, SetRow, Sheet, Slider, Stepper, Switch, Tag, TagText,
} from '../components/ui.tsx';
import { inputStyle } from './Entry.tsx';

export type View_ = 'main' | 'settings' | 'zone';

const meMk = (s: GameState) => (s.you.location ? [{ id: 'you', lat: s.you.location.lat, lng: s.you.location.lng, color: T.runner, kind: 'you' as const }] : []);

export function Lobby({ s, onEditProfile }: { s: GameState; onEditProfile?: () => void }) {
  const { send, leave, ready, makeReady, geo, accuracy, error, clearError, profile, notify } = useGame();
  const [view, setView] = useState<View_>('main');
  const [showQr, setShowQr] = useState(false);
  const [tips, setTips] = useState(false);
  const [menuFor, setMenuFor] = useState<{ id: string; name: string } | null>(null);
  const host = s.you.isHost;
  const link = joinLink(s.code, WEB_URL);
  const manual = s.settings.chasers.selection === 'host';

  if (view === 'settings') return <Settings s={s} back={() => setView('main')} openZone={() => setView('zone')} />;
  if (view === 'zone') return <ZoneEditor s={s} back={() => setView('main')} />;

  const block = startBlock(s);
  const st = s.settings;
  const gm = geoMessage(geo, accuracy);
  const share = () => Share.share({ message: `Join my Manhunt game: ${s.code}\n${link}` }).catch(() => {});

  return (
    <Screen scroll>
      <Row style={{ justifyContent: 'space-between' }}>
        <Lbl>Join code</Lbl>
        <Row>
          {host && <Pill small="Host">You</Pill>}
          {onEditProfile && profile && <Pill onPress={onEditProfile} label="Edit character">{`${profile.avatar} Edit`}</Pill>}
        </Row>
      </Row>
      <CodeBoxes code={s.code} big />
      <Row>
        <Btn size="sm" tone="ghost" style={{ flex: 1 }} title="Copy link" onPress={() => { void Clipboard.setStringAsync(link).then(() => notify('Link copied')); }} />
        <Btn size="sm" tone="ghost" style={{ flex: 1 }} title="Share" onPress={share} />
        <Btn size="sm" tone="ghost" style={{ flex: 1 }} title="QR" onPress={() => setShowQr((v) => !v)} />
      </Row>
      {showQr && <View style={{ alignItems: 'center' }}><View style={{ padding: 12, backgroundColor: '#fff', borderRadius: 12 }}><QRCode value={link} size={180} /></View></View>}

      {!ready ? <ReadyCard onReady={makeReady} blocked={gm?.action ? gm : null} /> : (
        <>
          {gm && <Banner kind={gm.kind} onPress={gm.action === 'settings' ? openSettings : undefined}>{gm.text}</Banner>}
          <Hint>✅ Ready · keep Manhunt open with the screen on and brightness down</Hint>
        </>
      )}
      <Btn size="sm" tone="ghost" title="🔒 Keep your phone in the game" onPress={() => setTips(true)} />

      {s.zone.center
        ? <View style={{ height: 150 }}><MapView zone={s.zone} finalRadiusM={s.zone.nextRadiusM} jail={s.jail} fit markers={meMk(s)} interactive={false} /></View>
        : <Card><Mut center>{host ? 'No play zone yet' : 'Host is setting up the play zone…'}</Mut></Card>}

      <Row wrap style={{ justifyContent: 'space-between' }}>
        {[`⏱ ${st.durationMin} min`, `🏃 ${st.headStart.enabled ? fmtTime(st.headStart.seconds) : 'No head start'}`, `🎯 ${st.runnerView === 'map' ? 'Map' : 'Blind'}`, `⛓ ${st.caughtMode === 'jail' ? 'Jail' : st.caughtMode === 'infection' ? 'Infection' : 'Out'}`]
          .map((t) => <Text key={t} style={{ color: T.tx2, fontSize: 13 }}>{t}</Text>)}
      </Row>

      <Lbl>{`Players · ${s.players.length}`}</Lbl>
      {s.players.map((p) => (
        <PlayerRow key={p.id} off={!p.connected} label={p.name}
          onPress={host && manual ? () => send({ type: 'set_role', playerId: p.id, role: p.role === 'chaser' ? 'runner' : 'chaser' }) : undefined}>
          <Avatar p={p} crown={p.isHost} />
          <Text style={{ flex: 1, color: T.tx, fontFamily: T.uiBold, fontSize: 16 }} numberOfLines={1}>{p.name}{p.id === s.you.id ? ' (you)' : ''}</Text>
          {!p.connected && <TagText text="Offline" />}
          {manual && <Tag p={{ role: p.role, status: 'free' }} />}
          {host && p.id !== s.you.id && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Options for ${p.name}`} hitSlop={10} onPress={() => setMenuFor({ id: p.id, name: p.name })} style={{ paddingHorizontal: 6, paddingVertical: 8 }}>
              <Text style={{ color: T.tx, fontSize: 20 }}>⋯</Text>
            </Pressable>
          )}
        </PlayerRow>
      ))}
      <Hint>{manual ? (host ? 'Tap a player to toggle chaser / runner' : 'Host is picking chasers') : 'Chasers will be picked randomly'}</Hint>

      {error && <Banner kind="danger" onPress={clearError}>{error}</Banner>}
      <Grow />
      {host ? (
        <>
          <Row>
            <Btn size="sm" style={{ flex: 1 }} title="Settings" onPress={() => setView('settings')} />
            <Btn size="sm" style={{ flex: 1.4 }} title={s.zone.center ? 'Edit zone' : 'Draw zone'} onPress={() => setView('zone')} />
          </Row>
          <Btn title="Start game" tone="runner" disabled={!!block} onPress={() => send({ type: 'start_game' })} />
          {block && <Hint>{block}</Hint>}
        </>
      ) : (
        <>
          <Card style={{ alignItems: 'center' }}><Pulse><Text style={{ color: T.tx, fontSize: 15 }}>Waiting for host to start…</Text></Pulse></Card>
          <Hint>Signed in as {profile?.name}</Hint>
        </>
      )}
      <Btn title="Leave" tone="ghost" onPress={leave} />

      {tips && <KeepOpenTips onClose={() => setTips(false)} />}
      {menuFor && (
        <Sheet z={60}>
          <Disp size={32}>{menuFor.name}</Disp>
          <Btn title="Make host" onPress={() => { send({ type: 'transfer_host', playerId: menuFor.id }); setMenuFor(null); }} />
          <Btn title="Kick" tone="danger" onPress={() => confirm(`Kick ${menuFor.name}?`, () => { send({ type: 'kick', playerId: menuFor.id }); setMenuFor(null); })} />
          <Btn title="Cancel" tone="ghost" onPress={() => setMenuFor(null)} />
        </Sheet>
      )}
    </Screen>
  );
}

export function confirm(msg: string, yes: () => void) {
  Alert.alert(msg, undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'OK', style: 'destructive', onPress: yes }]);
}

/** v1 app-open expectation, plus how to stop the phone leaving the game (Guided Access / App pinning). */
export function KeepOpenTips({ onClose }: { onClose: () => void }) {
  return (
    <Sheet z={60}>
      <Disp size={34}>Keep your phone in the game</Disp>
      <Mut style={{ fontSize: 14 }}>Manhunt only shares your location while the app is open on screen. If you lock your phone or switch apps, it stops, and if a runner&apos;s phone goes dark for 30 seconds, chasers see their last spot. Manhunt keeps your screen on during a game; to make sure you can&apos;t leave it by accident:</Mut>
      <Card>
        <Text style={{ color: T.tx, fontFamily: T.uiBold }}>iPhone: Guided Access</Text>
        {['Settings → Accessibility → Guided Access → turn it on.', 'Back in Manhunt, triple-click the side button, tap Options, turn off Side Button, then tap Start. The first time, it asks you to set a passcode.', 'After the game: triple-click the side button again to exit.']
          .map((t, i) => <Text key={i} style={{ color: T.tx, fontSize: 14, marginTop: 4 }}>{i + 1}. {t}</Text>)}
      </Card>
      <Card>
        <Text style={{ color: T.tx, fontFamily: T.uiBold }}>Android: App pinning</Text>
        {['Settings → search "pin" → turn on App pinning (the name varies by phone).', 'Open recent apps, tap the Manhunt icon, tap Pin.', 'After the game: hold Back + Overview, or swipe up and hold, to unpin.']
          .map((t, i) => <Text key={i} style={{ color: T.tx, fontSize: 14, marginTop: 4 }}>{i + 1}. {t}</Text>)}
      </Card>
      <Hint>Also turn brightness down, and bring a battery pack for long games.</Hint>
      <Btn title="Got it" tone="runner" onPress={onClose} />
    </Sheet>
  );
}

function ReadyCard({ onReady, blocked }: { onReady: () => Promise<void>; blocked: { text: string } | null }) {
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <Disp size={28} style={{ marginBottom: 6 }}>Get ready</Disp>
      <Mut style={{ fontSize: 13, marginBottom: 10 }}>One tap turns on location (so the game can referee), sound and keep-screen-on. Location is only used while Manhunt is open.</Mut>
      {blocked && (
        <View style={{ gap: 8, marginBottom: 10 }}>
          <Banner kind="danger">{blocked.text}</Banner>
          <Btn size="sm" title="Open Settings" onPress={openSettings} />
        </View>
      )}
      <Btn title="I'm ready" tone="runner" size="xl" disabled={busy} onPress={() => { setBusy(true); void onReady().finally(() => setBusy(false)); }} />
    </Card>
  );
}

/* ---------------- Settings ---------------- */
function Settings({ s, back, openZone }: { s: GameState; back: () => void; openZone: () => void }) {
  const { send, error, clearError } = useGame();
  const st = s.settings;
  const host = s.you.isHost;
  const up = (p: Record<string, unknown>) => { if (host) send({ type: 'update_settings', settings: p }); };
  const dis = !host;
  const [adv, setAdv] = useState(false);
  const min = (v: number) => `${v} min`;
  const sec = (v: number) => (v >= 60 ? fmtTime(v) : `${v} s`);
  const steps = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180];
  const sz = st.shrinkingZone;
  const times = sz.style === 'stages' ? Array.from({ length: sz.stages }, (_, i) => sz.startAfterMin + i * sz.intervalMin) : [];
  const late = times.filter((x) => x >= st.durationMin).length;

  return (
    <Screen scroll>
      <Row style={{ justifyContent: 'space-between' }}><Disp size={36}>Settings</Disp><Pill onPress={back} label="Done">Done</Pill></Row>
      {dis && <Banner kind="info">Only the host can change settings</Banner>}
      {error && <Banner kind="danger" onPress={clearError}>{error}</Banner>}
      <View style={{ gap: 14, opacity: dis ? 0.7 : 1 }} pointerEvents={dis ? 'none' : 'auto'}>
        <Lbl>Players</Lbl>
        <Card>
          <SetRow first label="Chasers"><Stepper value={st.chasers.count} min={1} max={Math.max(1, s.players.length - 1)} set={(v) => up({ chasers: { count: v } })} /></SetRow>
          <Seg value={st.chasers.selection} opts={[['random', 'Random'], ['host', 'Host picks']]} set={(v) => up({ chasers: { selection: v } })} />
        </Card>

        <Lbl>Time</Lbl>
        <Card>
          <SetRow first label="Duration"><Text style={{ fontFamily: T.monoBold, color: T.runner, fontSize: 16 }}>{min(st.durationMin)}</Text></SetRow>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, backgroundColor: T.s2, borderRadius: 14, padding: 4 }}>
            {steps.map((m) => (
              <Pressable key={m} accessibilityRole="radio" accessibilityState={{ checked: st.durationMin === m }} onPress={() => up({ durationMin: m })}
                style={{ width: '18.6%', minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: st.durationMin === m ? T.s3 : 'transparent' }}>
                <Text style={{ color: st.durationMin === m ? T.tx : T.tx2, fontFamily: T.uiSemi }}>{m >= 60 ? `${m / 60}h` : `${m}m`}</Text>
              </Pressable>
            ))}
          </View>
          <SetRow label="Head start"><Switch label="Head start" on={st.headStart.enabled} set={(v) => up({ headStart: { enabled: v } })} /></SetRow>
          {st.headStart.enabled && <Slider label="Length" value={st.headStart.seconds} min={10} max={1800} step={10} fmt={sec} set={(v) => up({ headStart: { seconds: v } })} />}
        </Card>

        <Lbl>Location updates (what chasers see)</Lbl>
        <Card>
          <Seg value={st.locationUpdates.mode} opts={[['interval', 'Every X'], ['live', 'Live'], ['off', 'Off']]} set={(v) => up({ locationUpdates: { mode: v } })} />
          {st.locationUpdates.mode === 'interval' && (
            <>
              <Slider label="Update every" value={st.locationUpdates.intervalSec} min={10} max={1800} step={10} fmt={sec} set={(v) => up({ locationUpdates: { intervalSec: v } })} />
              <Slider label="Chasers see each update for" value={Math.min(st.locationUpdates.showSec, st.locationUpdates.intervalSec)} min={0} max={st.locationUpdates.intervalSec} step={5} fmt={(v) => (v === 0 ? 'until the next one' : sec(v))} set={(v) => up({ locationUpdates: { showSec: v } })} />
              <SetRow label="Fuzzy updates"><Switch label="Fuzzy updates" on={st.fuzzy.enabled} set={(v) => up({ fuzzy: { enabled: v } })} /></SetRow>
              {st.fuzzy.enabled && <Slider label="Circle size" value={st.fuzzy.radiusM} min={10} max={500} step={10} fmt={(v) => `${v} m`} set={(v) => up({ fuzzy: { radiusM: v } })} />}
            </>
          )}
          <SetRow label="Final countdown"><Switch label="Final countdown" on={st.finalCountdown.enabled} set={(v) => up({ finalCountdown: { enabled: v } })} /></SetRow>
          {st.finalCountdown.enabled && (
            <>
              <Slider label="Starts with" value={st.finalCountdown.lastMin} min={1} max={60} fmt={(v) => `${v} min left`} set={(v) => up({ finalCountdown: { lastMin: v } })} />
              <Slider label="Updates every" value={st.finalCountdown.intervalSec} min={5} max={600} step={5} fmt={sec} set={(v) => up({ finalCountdown: { intervalSec: v } })} />
            </>
          )}
          {st.locationUpdates.mode === 'interval' && <SetRow label="Anti-camping" sub="If nobody's caught for a while, the next update is exact"><Switch label="Anti-camping" on={st.antiCamping.enabled} set={(v) => up({ antiCamping: { enabled: v } })} /></SetRow>}
          {st.locationUpdates.mode === 'interval' && st.antiCamping.enabled && <Slider label="If nobody caught for" value={st.antiCamping.afterMin} min={1} max={60} fmt={min} set={(v) => up({ antiCamping: { afterMin: v } })} />}
        </Card>

        <Lbl>Runners see</Lbl>
        <Seg value={st.runnerView} opts={[['map', 'Their map'], ['none', 'Nothing']]} set={(v) => up({ runnerView: v })} />
        <Card><SetRow first label="Heartbeat warning"><Switch label="Heartbeat warning" on={st.heartbeat.enabled} set={(v) => up({ heartbeat: { enabled: v } })} /></SetRow></Card>

        <Lbl>Who can see who</Lbl>
        <Card>
          <SetRow first label="Runners see chasers" sub={`On the runner's map${st.runnerView === 'none' ? ' (needs "Their map")' : ''}`}>
            <Switch label="Runners see chasers" on={st.visibility.runnersSeeChasers} set={(v) => up({ visibility: { runnersSeeChasers: v }, ...(v && st.runnerView === 'none' ? { runnerView: 'map' } : {}) })} />
          </SetRow>
          {st.visibility.runnersSeeChasers && (
            <>
              <Seg value={st.visibility.chaserUpdates} opts={[['interval', 'Every X'], ['live', 'Live']]} set={(v) => up({ visibility: { chaserUpdates: v } })} />
              {st.visibility.chaserUpdates === 'interval' && (
                <>
                  <Slider label="Show runners the chasers every" value={st.visibility.chaserIntervalSec} min={10} max={1800} step={10} fmt={sec} set={(v) => up({ visibility: { chaserIntervalSec: v } })} />
                  <Slider label="Keep them on screen for" value={Math.min(st.visibility.chaserShowSec, st.visibility.chaserIntervalSec)} min={0} max={st.visibility.chaserIntervalSec} step={5} fmt={(v) => (v === 0 ? 'until the next one' : sec(v))} set={(v) => up({ visibility: { chaserShowSec: v } })} />
                </>
              )}
            </>
          )}
          <SetRow label="Runners see each other" sub="Teammates live on the runner's map">
            <Switch label="Runners see each other" on={st.visibility.runnersSeeRunners} set={(v) => up({ visibility: { runnersSeeRunners: v }, ...(v && st.runnerView === 'none' ? { runnerView: 'map' } : {}) })} />
          </SetRow>
          <SetRow label="Chasers see each other" sub="Teammates on the chaser map">
            <Switch label="Chasers see each other" on={st.visibility.chasersSeeChasers} set={(v) => up({ visibility: { chasersSeeChasers: v } })} />
          </SetRow>
        </Card>

        <Lbl>Play zone</Lbl>
        <Card>
          <SetRow first label="Zone"><Pill onPress={openZone} label="Edit zone">{st.zone.center ? `${st.zone.radiusM} m · edit` : 'Draw'}</Pill></SetRow>
          <Slider label="Leave the zone: chasers see you after" value={st.outOfZone.graceSec} min={0} max={60} fmt={(v) => (v === 0 ? 'instantly' : `${v} s`)} set={(v) => up({ outOfZone: { graceSec: v } })} />
          <SetRow label="Out if outside too long" sub="Runners who don't get back in are out"><Switch label="Out if outside too long" on={st.outOfZone.eliminate} set={(v) => up({ outOfZone: { eliminate: v } })} /></SetRow>
          {st.outOfZone.eliminate && <Slider label="Out after" value={st.outOfZone.eliminateSec} min={3} max={120} fmt={(v) => `${v} s outside`} set={(v) => up({ outOfZone: { eliminateSec: v } })} />}
          <SetRow label="Shrinking zone"><Switch label="Shrinking zone" on={sz.enabled} set={(v) => up({ shrinkingZone: { enabled: v } })} /></SetRow>
          {sz.enabled && (
            <>
              <Seg value={sz.style} opts={[['stages', 'In stages'], ['smooth', 'Continuously']]} set={(v) => up({ shrinkingZone: { style: v } })} />
              <Slider label={sz.style === 'stages' ? 'First shrink at' : 'Starts shrinking at'} value={Math.min(sz.startAfterMin, st.durationMin)} min={0} max={st.durationMin} fmt={(v) => `${v} min`} set={(v) => up({ shrinkingZone: { startAfterMin: v } })} />
              {sz.style === 'stages' && (
                <>
                  <SetRow label="Number of shrinks"><Stepper value={sz.stages} min={1} max={10} set={(v) => up({ shrinkingZone: { stages: v } })} /></SetRow>
                  <Slider label="Time between shrinks" value={sz.intervalMin} min={1} max={60} fmt={min} set={(v) => up({ shrinkingZone: { intervalMin: v } })} />
                  <Slider label="Each shrink takes" value={Math.min(sz.shrinkSec, sz.intervalMin * 60)} min={10} max={Math.min(600, sz.intervalMin * 60)} step={10} fmt={sec} set={(v) => up({ shrinkingZone: { shrinkSec: v } })} />
                </>
              )}
              <Slider label="Final size" value={Math.min(sz.finalRadiusM, st.zone.radiusM)} min={10} max={Math.max(20, st.zone.radiusM)} fmt={(v) => `${v} m`} set={(v) => up({ shrinkingZone: { finalRadiusM: v } })} />
              <Hint left>
                {sz.style === 'stages'
                  ? `Holds still, then shrinks at ${times.join(', ')} min into a ${st.durationMin}-min game, ending at ${Math.min(sz.finalRadiusM, st.zone.radiusM)} m.`
                  : `Shrinks steadily from ${sz.startAfterMin} min until the end of the game.`}
                {late > 0 ? <Text style={{ color: T.warn, fontWeight: '700' }}>{` ${late} shrink${late > 1 ? 's' : ''} would come after the game ends.`}</Text> : null}
              </Hint>
            </>
          )}
        </Card>

        <Lbl>When a runner is caught</Lbl>
        <Card>
          <SetRow first label="Infection (becomes chaser)"><Switch label="Infection" on={st.caughtMode === 'infection'} set={(v) => up({ caughtMode: v ? 'infection' : 'out' })} /></SetRow>
          <SetRow label="Jailbreak"><Switch label="Jailbreak" on={st.caughtMode === 'jail'} set={(v) => up({ caughtMode: v ? 'jail' : 'out' })} /></SetRow>
          {st.caughtMode === 'jail' && (
            <>
              <SetRow label="Jail location"><Pill onPress={openZone} label="Place jail">{st.jail.location ? 'Custom pin' : 'Zone center'}</Pill></SetRow>
              <Slider label="Jail size" value={st.jail.radiusM} min={5} max={100} fmt={(v) => `${v} m`} set={(v) => up({ jail: { radiusM: v } })} />
              <Slider label="Seconds to free" value={st.jail.holdSec} min={1} max={60} fmt={(v) => `${v} s`} set={(v) => up({ jail: { holdSec: v } })} />
              <Slider label="Immunity after" value={st.jail.immunitySec} min={0} max={120} fmt={(v) => `${v} s`} set={(v) => up({ jail: { immunitySec: v } })} />
            </>
          )}
        </Card>

        <Lbl>Catching</Lbl>
        <Card>
          <SetRow first label="Auto-catch when close" sub="No tag or confirm needed: get close enough and they're caught">
            <Switch label="Auto-catch" on={st.catching.auto} set={(v) => up({ catching: { auto: v } })} />
          </SetRow>
          {st.catching.auto && (
            <>
              <Slider label="Catch distance" value={st.catching.autoRadiusM} min={2} max={30} fmt={(v) => `${v} m (${Math.round(v * 3.28)} ft)`} set={(v) => up({ catching: { autoRadiusM: v } })} />
              <Slider label="Must stay that close for" value={st.catching.autoHoldSec} min={0} max={10} fmt={(v) => (v === 0 ? 'instantly' : `${v} s`)} set={(v) => up({ catching: { autoHoldSec: v } })} />
              <Hint left>Phone GPS is only accurate to about 5–10 m, so very short distances can trigger a little early or late. It only fires when both phones have a good GPS fix. The Catch button still works too.</Hint>
            </>
          )}
        </Card>

        <Card><SetRow first label="Sounds & announcements"><Switch label="Sounds and announcements" on={st.announcements} set={(v) => up({ announcements: v })} /></SetRow></Card>

        <Pressable accessibilityRole="button" onPress={() => setAdv((a) => !a)} style={{ backgroundColor: T.s1, borderColor: T.line, borderWidth: 1, borderRadius: 18, padding: 14, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ color: T.tx }}>Advanced {adv ? '▴' : '▾'}</Text><Text style={{ color: T.tx2 }}>Catch distance, heartbeat…</Text>
        </Pressable>
        {adv && (
          <Card>
            <Slider label="Catch distance" value={st.catching.radiusM} min={5} max={100} fmt={(v) => `${v} m`} set={(v) => up({ catching: { radiusM: v } })} />
            <Slider label="Auto-confirm catch after" value={st.catching.autoAcceptSec} min={5} max={120} fmt={(v) => `${v} s`} set={(v) => up({ catching: { autoAcceptSec: v } })} />
            {(['Far', 'Close', 'Very close'] as const).map((l, i) => (
              <Slider key={l} label={`Heartbeat: ${l}`} value={st.heartbeat.distancesM[i]} min={5} max={200} fmt={(v) => `${v} m`}
                set={(v) => { const d = [...st.heartbeat.distancesM] as [number, number, number]; d[i] = v; up({ heartbeat: { distancesM: d } }); }} />
            ))}
          </Card>
        )}
      </View>
      <Btn title="Done" tone="runner" onPress={back} />
    </Screen>
  );
}

/* ---------------- Zone editor ---------------- */
interface Place { name: string; detail: string; lat: number; lng: number }

function ZoneEditor({ s, back }: { s: GameState; back: () => void }) {
  const { send, error, clearError } = useGame();
  const st = s.settings;
  const [mode, setMode] = useState<'zone' | 'jail'>('zone');
  const [radius, setRadius] = useState(st.zone.radiusM);
  // First time only: start the zone where you are. You can move it anywhere after.
  const [center, setCenter] = useState<LatLng | null>(st.zone.center ?? (s.you.location ? { lat: s.you.location.lat, lng: s.you.location.lng } : null));
  const [jail, setJail] = useState<LatLng | null>(st.jail.location);
  const [focus, setFocus] = useState<{ p: LatLng; key: number } | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const host = s.you.isHost;
  const jailOn = st.caughtMode === 'jail';

  const moveTo = (c: LatLng) => { setCenter(c); setFocus({ p: c, key: Date.now() }); };
  const gps = () => { void currentPosition().then((p) => p && moveTo(p)); };
  useEffect(() => { if (!st.zone.center && host) gps(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Place search (OpenStreetMap Nominatim). Runs only when you press Search, never while typing.
  const search = async () => {
    Keyboard.dismiss();
    if (!q.trim()) return;
    setSearching(true);
    try {
      const near = center ? `&viewbox=${center.lng - 1},${center.lat + 1},${center.lng + 1},${center.lat - 1}` : '';
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6${near}&q=${encodeURIComponent(q.trim())}`, { headers: { 'User-Agent': 'Manhunt-mobile/1.0' } });
      const j = (await r.json()) as { display_name: string; lat: string; lon: string }[];
      setResults(j.map((x) => { const [name, ...rest] = x.display_name.split(', '); return { name, detail: rest.slice(0, 3).join(', '), lat: Number(x.lat), lng: Number(x.lon) }; }));
    } catch { setResults([]); } finally { setSearching(false); }
  };

  const pick = (p: LatLng) => { if (!host) return; setResults(null); if (mode === 'zone') setCenter(p); else setJail(p); };
  const resize = (p: LatLng) => { if (center) setRadius(Math.min(20000, Math.max(20, Math.round(distM(center, p) / 5) * 5))); };
  const save = () => {
    if (host && center) send({ type: 'update_settings', settings: { zone: { center, radiusM: radius }, ...(jailOn && jail ? { jail: { location: jail } } : {}) } });
    back();
  };
  const you = s.you.location;
  const youInside = !!(you && center && distM(you, center) <= radius);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}><Disp size={30}>Play zone</Disp><Pill>{radius >= 1000 ? `${(radius / 1000).toFixed(2)} km` : `${radius} m`}</Pill></Row>
      {!host && <Banner kind="info">Only the host can edit the zone</Banner>}
      {host && (
        <View style={{ zIndex: 20 }}>
          <Row>
            <TextInput value={q} onChangeText={setQ} placeholder="Search a park, school, street…" placeholderTextColor={T.tx3} returnKeyType="search" onSubmitEditing={() => void search()}
              accessibilityLabel="Search for a place" style={[inputStyle, { flex: 1, fontSize: 16, padding: 12, fontFamily: T.uiSemi }]} />
            <Btn size="sm" title={searching ? '…' : 'Search'} disabled={searching} onPress={() => void search()} style={{ width: 96 }} />
          </Row>
          {results && (
            <ScrollView style={{ position: 'absolute', top: 58, left: 0, right: 0, maxHeight: 260, backgroundColor: T.s2, borderColor: T.line, borderWidth: 1, borderRadius: 14, padding: 4 }} keyboardShouldPersistTaps="handled">
              {results.length === 0 ? <Text style={{ color: T.tx2, padding: 10 }}>No places found</Text> : results.map((r, i) => (
                <Pressable key={i} accessibilityRole="button" onPress={() => { moveTo({ lat: r.lat, lng: r.lng }); setResults(null); setQ(r.name); }} style={{ padding: 10, borderRadius: 10 }}>
                  <Text style={{ color: T.tx, fontSize: 14 }}>{r.name}</Text><Text style={{ color: T.tx2, fontSize: 12 }}>{r.detail}</Text>
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>
      )}
      <MapView zone={center ? { center, radiusM: radius } : null} finalRadiusM={st.shrinkingZone.enabled ? Math.min(st.shrinkingZone.finalRadiusM, radius) : null}
        jail={jailOn ? { location: jail ?? center ?? { lat: 0, lng: 0 }, radiusM: st.jail.radiusM } : null}
        fit={!!center} focus={focus} draggable={host ? (mode === 'zone' ? center : jail) : null} onPick={pick}
        radiusHandle={host && mode === 'zone' && center ? eastOf(center, radius) : null} onRadiusDrag={resize} markers={meMk(s)} />
      <Hint>{mode === 'zone'
        ? `Tap anywhere to move the zone. It doesn't have to be around you. Drag the ring on the edge to resize.${you && center && !youInside ? "\nYou're currently outside the zone. That's fine if you're walking there." : ''}`
        : 'Tap the map to drop the jail pin.'}</Hint>
      <Slider label="Size" value={radius} min={20} max={Math.max(3000, radius)} step={10} fmt={(v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} km` : `${v} m`)} set={setRadius} disabled={!host} />
      {error && <Banner kind="danger" onPress={clearError}>{error}</Banner>}
      <Row>
        <Btn size="sm" style={{ flex: 1 }} title="📍 Center on me" onPress={gps} />
        {jailOn && <Btn size="sm" style={{ flex: 1 }} title={mode === 'zone' ? '⛓ Place jail' : '◎ Edit zone'} onPress={() => setMode(mode === 'zone' ? 'jail' : 'zone')} />}
      </Row>
      <Btn title={host ? 'Save zone' : 'Back'} tone="runner" disabled={!center && host} onPress={save} />
    </Screen>
  );
}
