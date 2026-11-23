// Toasts, event pings (screen-edge flash), takeovers, and connection/GPS status bars.
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '../game/GameProvider.tsx';
import type { GameState } from '../lib/protocol.ts';
import { T } from '../theme.ts';
import { Banner, Big, Btn, Mut, Take } from '../components/ui.tsx';

const TOAST = { info: [T.s3, T.tx], warn: [T.warnD, T.warn], danger: [T.dangerD, T.danger] } as const;
const PING = { big: [10, T.danger], mid: [6, T.warn], low: [3, T.tx2] } as const;

function PingFlash({ id, level }: { id: number; level: 'big' | 'mid' | 'low' }) {
  const [v] = useState(() => new Animated.Value(1));
  useEffect(() => { v.setValue(1); Animated.timing(v, { toValue: 0, duration: 900, useNativeDriver: true }).start(); }, [id, v]);
  const [w, c] = PING[level];
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex: 75, elevation: 75, opacity: v, borderWidth: w, borderColor: c }]} />;
}

export function Overlays({ s }: { s: GameState | null }) {
  const { toasts, flash, conn, geo, accuracy, clearFlash, replaced, reclaim, ping } = useGame();
  const ins = useSafeAreaInsets();
  const playing = !!s && s.phase !== 'lobby' && s.phase !== 'ended';
  const topBar = { position: 'absolute' as const, top: ins.top + 66, left: 12, right: 12, gap: 6 };
  return (
    <>
      <View pointerEvents="none" style={[topBar, { zIndex: 60, elevation: 60 }]} accessibilityLiveRegion="polite">
        {toasts.map((t) => (
          <View key={t.id} style={{ backgroundColor: TOAST[t.kind][0], borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, borderWidth: t.kind === 'info' ? 1 : 0, borderColor: T.line }}>
            <Text style={{ color: TOAST[t.kind][1], fontFamily: T.uiSemi, fontSize: 14 }}>{t.text}</Text>
          </View>
        ))}
      </View>
      {ping && <PingFlash id={ping.id} level={ping.level} />}
      {flash?.kind === 'chasers' && <View style={[topBar, { zIndex: 66, elevation: 66 }]}><Banner kind="reveal">{flash.text}</Banner></View>}
      {flash?.kind === 'revealed' && <View style={[topBar, { zIndex: 65, elevation: 65 }]}><Banner kind="danger" center>📡 {flash.text}</Banner></View>}
      {flash && flash.kind !== 'revealed' && flash.kind !== 'chasers' && (
        <Take bg={flash.kind === 'jailbreak' ? T.runnerD : flash.kind === 'infected' ? T.chaserD : T.dangerD} z={70} onPress={clearFlash} label="Dismiss">
          <Big size={56}>{flash.text}</Big>
        </Take>
      )}
      {replaced && (
        <Take z={80}>
          <Big size={44}>Open somewhere else</Big>
          <Mut center>You opened this game on another device or in the web app, so this one stopped. Use only one at a time.</Mut>
          <Btn title="Use this phone instead" tone="runner" onPress={reclaim} />
        </Take>
      )}
      <View pointerEvents="none" style={{ position: 'absolute', bottom: ins.bottom + 8, left: 12, right: 12, gap: 6, zIndex: 55, elevation: 55 }}>
        {conn !== 'open' && s && !replaced && <Banner kind="warn">📶 Reconnecting…</Banner>}
        {playing && geo === 'weak' && <Banner kind="warn">GPS weak{accuracy ? ` (±${Math.round(accuracy)} m)` : ''}</Banner>}
      </View>
    </>
  );
}
