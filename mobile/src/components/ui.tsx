// Native versions of the web app's UI pieces (frontend/components/ui.tsx + globals.css).
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import RNSlider from '@react-native-community/slider';
import Svg, { Circle as SvgCircle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PublicPlayer } from '../lib/protocol.ts';
import { T } from '../theme.ts';

type Tone = 'default' | 'chaser' | 'runner' | 'danger' | 'ghost';

export function Btn({ title, onPress, tone = 'default', size = 'md', disabled, style, label }: {
  title: ReactNode; onPress?: () => void; tone?: Tone; size?: 'sm' | 'md' | 'xl'; disabled?: boolean; style?: StyleProp<ViewStyle>; label?: string;
}) {
  const bg = tone === 'chaser' ? T.chaser : tone === 'runner' ? T.runner : tone === 'danger' ? T.danger : tone === 'ghost' ? 'transparent' : T.s3;
  const fg = tone === 'chaser' || tone === 'runner' ? '#000' : tone === 'danger' ? '#fff' : T.tx;
  const h = size === 'xl' ? 84 : size === 'sm' ? 52 : 60;
  const fs = size === 'xl' ? 30 : size === 'sm' ? 17 : 22;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? (typeof title === 'string' ? title : undefined)} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, { minHeight: h, backgroundColor: bg, borderWidth: tone === 'default' || tone === 'ghost' ? 1 : 0, opacity: disabled ? 0.35 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}>
      {typeof title === 'string' ? <Text style={[s.btnText, { color: fg, fontSize: fs }]} numberOfLines={1} adjustsFontSizeToFit>{title}</Text> : title}
    </Pressable>
  );
}

export const Disp = ({ children, size = 40, color = T.tx, style, center }: { children: ReactNode; size?: number; color?: string; style?: StyleProp<TextStyle>; center?: boolean }) => (
  <Text style={[{ fontFamily: T.disp, fontSize: size, lineHeight: size * 0.98, color, textTransform: 'uppercase', letterSpacing: size * 0.03, textAlign: center ? 'center' : undefined }, style]}>{children}</Text>
);
export const Lbl = ({ children, color = T.tx2, center, style }: { children: ReactNode; color?: string; center?: boolean; style?: StyleProp<TextStyle> }) => (
  <Text style={[s.lbl, { color, textAlign: center ? 'center' : undefined }, style]}>{children}</Text>
);
export const Mut = ({ children, style, center }: { children: ReactNode; style?: StyleProp<TextStyle>; center?: boolean }) => (
  <Text style={[{ color: T.tx2, fontFamily: T.ui, fontSize: 15, lineHeight: 21, textAlign: center ? 'center' : undefined }, style]}>{children}</Text>
);
export const Hint = ({ children, style, left }: { children: ReactNode; style?: StyleProp<TextStyle>; left?: boolean }) => (
  <Text style={[{ color: T.tx2, fontFamily: T.ui, fontSize: 12, lineHeight: 17, textAlign: left ? 'left' : 'center' }, style]}>{children}</Text>
);
export const Timer = ({ sec, size = 84, color = T.tx, style }: { sec: string; size?: number; color?: string; style?: StyleProp<TextStyle> }) => (
  <Text style={[{ fontFamily: T.mono, fontSize: size, color, letterSpacing: -size * 0.04, textAlign: 'center', fontVariant: ['tabular-nums'] }, style]}>{sec}</Text>
);

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const Row = ({ children, style, wrap }: { children: ReactNode; style?: StyleProp<ViewStyle>; wrap?: boolean }) => (
  <View style={[{ flexDirection: 'row', gap: 10, alignItems: 'center', flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>
);
export const SetRow = ({ label, sub, children, first }: { label: ReactNode; sub?: string; children?: ReactNode; first?: boolean }) => (
  <View style={[s.setrow, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: T.line }]}>
    <View style={{ flex: 1 }}>
      {typeof label === 'string' ? <Text style={s.setLabel}>{label}</Text> : label}
      {sub ? <Text style={{ color: T.tx2, fontSize: 12, fontFamily: T.ui, marginTop: 2 }}>{sub}</Text> : null}
    </View>
    {children}
  </View>
);

export function Pill({ children, small, color, onPress, style, label }: { children: ReactNode; small?: string; color?: string; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string }) {
  const inner = (
    <>
      {small ? <Text style={s.pillSmall}>{small}</Text> : null}
      {typeof children === 'string' || typeof children === 'number' ? <Text style={[s.pillText, color ? { color } : null]}>{children}</Text> : children}
    </>
  );
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[s.pill, style]}>{inner}</Pressable>
    : <View style={[s.pill, style]}>{inner}</View>;
}

export type BannerKind = 'warn' | 'danger' | 'info' | 'reveal';
export function Banner({ kind, children, onPress, center }: { kind: BannerKind; children: ReactNode; onPress?: () => void; center?: boolean }) {
  const [bg, fg] = kind === 'warn' ? [T.warnD, T.warn] : kind === 'danger' ? [T.dangerD, T.danger] : kind === 'info' ? [T.infoD, T.info] : [T.warn, '#000'];
  const body = (
    <Text style={{ color: fg, fontFamily: kind === 'reveal' ? T.disp : T.uiBold, fontSize: kind === 'reveal' ? 18 : 14, textTransform: kind === 'reveal' ? 'uppercase' : 'none', textAlign: center || kind === 'reveal' ? 'center' : 'left' }}>
      {children}
    </Text>
  );
  const st = [s.banner, { backgroundColor: bg }];
  if (kind === 'reveal') return <Pulse style={st} speed={800}>{body}</Pulse>;
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={st}>{body}</Pressable> : <View accessibilityRole="alert" style={st}>{body}</View>;
}

export const Avatar = ({ p, size = 44, crown }: { p: Pick<PublicPlayer, 'color' | 'avatar' | 'name'>; size?: number; crown?: boolean }) => (
  <View accessibilityLabel={p.name} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: p.color || '#444', alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ fontSize: size * 0.5, color: '#000', fontFamily: T.uiHeavy }}>{p.avatar || p.name[0]?.toUpperCase()}</Text>
    {crown ? <Text style={{ position: 'absolute', top: -10, right: -6, fontSize: 14 }}>👑</Text> : null}
  </View>
);

export function Tag({ p }: { p: Pick<PublicPlayer, 'role' | 'status'> }) {
  const [t, bg, fg] = p.status === 'jailed' ? ['Jailed', T.warnD, T.warn] : p.status === 'out' ? ['Out', T.s3, T.tx2] : p.role === 'chaser' ? ['Chaser', T.chaserD, T.chaser] : ['Runner', T.runnerD, T.runner];
  return <TagText text={t} bg={bg} fg={fg} />;
}
export const TagText = ({ text, bg = T.s3, fg = T.tx2 }: { text: string; bg?: string; fg?: string }) => (
  <View style={{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 }}>
    <Text style={{ color: fg, fontFamily: T.uiBold, fontSize: 11, letterSpacing: 1.1, textTransform: 'uppercase' }}>{text}</Text>
  </View>
);

export function Switch({ on, set, label, disabled }: { on: boolean; set: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on, disabled }} disabled={disabled} onPress={() => set(!on)}
      hitSlop={8} style={[s.sw, on && { backgroundColor: T.runnerD, borderColor: T.runner }]}>
      <View style={[s.swKnob, on && { left: 28, backgroundColor: T.runner }]} />
    </Pressable>
  );
}

export function Seg<V extends string>({ value, opts, set, disabled }: { value: V; opts: [V, string][]; set: (v: V) => void; disabled?: boolean }) {
  return (
    <View style={s.seg} accessibilityRole="radiogroup">
      {opts.map(([v, l]) => (
        <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: value === v, disabled }} disabled={disabled} onPress={() => set(v)}
          style={[s.segBtn, value === v && s.segOn]}>
          <Text style={{ color: value === v ? T.tx : T.tx2, fontFamily: T.uiSemi, fontSize: 15 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Stepper({ value, min, max, set, disabled }: { value: number; min: number; max: number; set: (v: number) => void; disabled?: boolean }) {
  return (
    <Row>
      <Pressable accessibilityRole="button" accessibilityLabel="less" disabled={disabled} onPress={() => set(Math.max(min, value - 1))} style={s.stepBtn}><Text style={s.stepTxt}>−</Text></Pressable>
      <Text style={{ fontFamily: T.mono, fontSize: 28, color: T.tx, minWidth: 36, textAlign: 'center' }}>{value}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="more" disabled={disabled} onPress={() => set(Math.min(max, value + 1))} style={s.stepBtn}><Text style={s.stepTxt}>+</Text></Pressable>
    </Row>
  );
}

/** Slider that only sends to the server when released (like the web version). */
export function Slider({ label, value, min, max, step = 1, fmt, set, disabled }: {
  label: string; value: number; min: number; max: number; step?: number; fmt?: (v: number) => string; set: (v: number) => void; disabled?: boolean;
}) {
  const [local, setLocal] = useState<number | null>(null);
  const shown = local ?? value;
  return (
    <View style={{ opacity: disabled ? 0.5 : 1 }}>
      <View style={[s.setrow, { minHeight: 36 }]}>
        <Text style={s.setLabel}>{label}</Text>
        <Text style={{ fontFamily: T.monoBold, fontSize: 16, color: T.runner }}>{fmt ? fmt(shown) : shown}</Text>
      </View>
      <RNSlider accessibilityLabel={label} minimumValue={min} maximumValue={Math.max(min + step, max)} step={step} value={Math.min(Math.max(value, min), max)} disabled={disabled}
        minimumTrackTintColor={T.tx} maximumTrackTintColor={T.s3} thumbTintColor={T.tx}
        onValueChange={(v) => setLocal(v)} onSlidingComplete={(v) => { set(v); setLocal(null); }} style={{ height: 40 }} />
    </View>
  );
}

export function Ring({ value, max, text, color = T.runner }: { value: number; max: number; text: string; color?: string }) {
  const r = 58, c = 2 * Math.PI * r, k = Math.min(1, value / Math.max(1, max));
  return (
    <View style={{ width: 130, height: 130, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={130} height={130} style={StyleSheet.absoluteFill}>
        <SvgCircle cx={65} cy={65} r={r} stroke={T.s3} strokeWidth={10} fill="none" />
        <SvgCircle cx={65} cy={65} r={r} stroke={color} strokeWidth={10} fill="none" strokeDasharray={`${c * k} ${c}`} strokeLinecap="round" rotation={-90} origin="65,65" />
      </Svg>
      <Text style={{ fontFamily: T.mono, fontSize: 34, color: T.tx }}>{text}</Text>
    </View>
  );
}

export const CodeBoxes = ({ code, big, cursor }: { code: string; big?: boolean; cursor?: number }) => (
  <View accessibilityLabel={`Join code ${code.split('').join(' ')}`} style={{ flexDirection: 'row', gap: 10, justifyContent: 'center' }}>
    {[0, 1, 2, 3].map((i) => (
      <View key={i} style={[s.codeBox, big && { borderColor: T.runner, backgroundColor: T.runnerD }, cursor === i && { borderColor: T.runner }]}>
        <Text style={{ fontFamily: T.mono, fontSize: big ? 56 : 52, color: big ? T.runner : code[i] ? T.tx : T.tx3 }}>{code[i] ?? '_'}</Text>
      </View>
    ))}
  </View>
);

/** Fades in and out forever (web: .pulse). */
export function Pulse({ children, style, speed = 1200, min = 0.45 }: { children: ReactNode; style?: StyleProp<ViewStyle>; speed?: number; min?: number }) {
  const [v] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: min, duration: speed / 2, useNativeDriver: true }),
      Animated.timing(v, { toValue: 1, duration: speed / 2, useNativeDriver: true }),
    ]));
    a.start(); return () => a.stop();
  }, [v, speed, min]);
  return <Animated.View style={[style, { opacity: v }]}>{children}</Animated.View>;
}

/** Full screen with safe-area padding (web: .scr). */
export function Screen({ children, scroll, style, bg = T.bg, dim }: { children: ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle>; bg?: string; dim?: boolean }) {
  const ins = useSafeAreaInsets();
  const pad = { paddingTop: ins.top + 16, paddingBottom: ins.bottom + 20, paddingHorizontal: 20, gap: 14 };
  const inner = scroll
    ? <ScrollView style={{ flex: 1 }} contentContainerStyle={[pad, { flexGrow: 1 }, style]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
    : <View style={[{ flex: 1 }, pad, style]}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {inner}
      {/* Stealth: dim the runner's screen so it doesn't light up their hiding spot (warnings sit above this). */}
      {dim ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: 0.4 }]} /> : null}
    </View>
  );
}

/** Full-screen takeover (web: .take). */
export function Take({ children, bg = '#000e', onPress, z = 40, label }: { children: ReactNode; bg?: string; onPress?: () => void; z?: number; label?: string }) {
  const ins = useSafeAreaInsets();
  const st = [StyleSheet.absoluteFill, { zIndex: z, elevation: z, backgroundColor: bg, paddingTop: ins.top + 50, paddingBottom: ins.bottom + 28, paddingHorizontal: 24, gap: 16, justifyContent: 'center' as const }];
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={st}>{children}</Pressable>
    : <View style={st}>{children}</View>;
}
export const Big = ({ children, color = T.tx, size = 64 }: { children: ReactNode; color?: string; size?: number }) => (
  <Text style={{ fontFamily: T.disp, fontSize: size, lineHeight: size * 0.98, color, textTransform: 'uppercase', textAlign: 'center' }}>{children}</Text>
);

/** Bottom sheet over everything (web: .sheet). */
export function Sheet({ children, z = 35 }: { children: ReactNode; z?: number }) {
  const ins = useSafeAreaInsets();
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: z, elevation: z, backgroundColor: '#000d', justifyContent: 'flex-end' }]}>
      <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 10, padding: 20, paddingTop: ins.top + 20, paddingBottom: ins.bottom + 20 }}>{children}</ScrollView>
    </View>
  );
}

export function PlayerRow({ children, onPress, off, disabled, style, label }: { children: ReactNode; onPress?: () => void; off?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; label?: string }) {
  const st = [s.player, (off || disabled) && { opacity: off ? 0.4 : 0.45 }, style];
  return onPress
    ? <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={st}>{children}</Pressable>
    : <View style={st}>{children}</View>;
}

export const Grow = () => <View style={{ flex: 1, minHeight: 0 }} />;

const s = StyleSheet.create({
  btn: { borderRadius: 18, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, borderColor: T.line, paddingHorizontal: 12 },
  btnText: { fontFamily: T.disp, letterSpacing: 1.3, textTransform: 'uppercase' },
  lbl: { fontFamily: T.uiSemi, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  card: { backgroundColor: T.s1, borderColor: T.line, borderWidth: 1, borderRadius: 18, padding: 14, gap: 4 },
  setrow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, minHeight: 52 },
  setLabel: { color: T.tx, fontFamily: T.ui, fontSize: 15 },
  pill: { backgroundColor: T.s2, borderColor: T.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', gap: 6, alignItems: 'center' },
  pillText: { color: T.tx, fontFamily: T.monoBold, fontSize: 14 },
  pillSmall: { color: T.tx2, fontFamily: T.uiSemi, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase' },
  banner: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  sw: { width: 56, height: 32, borderRadius: 16, backgroundColor: T.s3, borderWidth: 1, borderColor: 'transparent' },
  swKnob: { position: 'absolute', top: 3, left: 3, width: 24, height: 24, borderRadius: 12, backgroundColor: T.tx2 },
  seg: { flexDirection: 'row', backgroundColor: T.s2, borderRadius: 14, padding: 4, gap: 4 },
  segBtn: { flex: 1, minHeight: 46, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: T.s3, borderWidth: 1, borderColor: T.line },
  stepBtn: { width: 52, height: 52, borderRadius: 16, backgroundColor: T.s3, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontFamily: T.disp, fontSize: 28, color: T.tx },
  codeBox: { width: 68, height: 88, borderRadius: 16, backgroundColor: T.s2, borderWidth: 2, borderColor: T.line, alignItems: 'center', justifyContent: 'center' },
  player: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 60, paddingVertical: 8, paddingHorizontal: 12, backgroundColor: T.s1, borderColor: T.line, borderWidth: 1, borderRadius: 16 },
});
