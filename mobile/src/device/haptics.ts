// Vibration for game events. Unlike the web app (where iPhones can't vibrate), the native app gets real
// haptics on both platforms: patterned vibration on Android, Taptic Engine pulses on iPhone.
import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';
import { VIBRATION, type PingLevel } from '../lib/feedback.ts';

let enabled = true;
export function setHapticsEnabled(on: boolean) { enabled = on; }

export function buzz(level: PingLevel) {
  if (!enabled) return;
  try {
    if (Platform.OS === 'android') { Vibration.vibrate(VIBRATION[level]); return; }
    // iOS: one strong pulse per "on" segment of the pattern.
    const pattern = VIBRATION[level];
    const style = level === 'big' ? Haptics.ImpactFeedbackStyle.Heavy : level === 'mid' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light;
    let t = 0;
    for (let i = 1; i < pattern.length; i += 2) {
      setTimeout(() => { void Haptics.impactAsync(style).catch(() => {}); }, t);
      t += pattern[i] + (pattern[i + 1] ?? 0);
    }
    if (level === 'big') setTimeout(() => { void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); }, t);
  } catch {}
}

/** A soft tick for the runner's heartbeat warning. */
export function heartbeatTap(level: number) {
  if (!enabled || !level) return;
  void Haptics.impactAsync(level >= 3 ? Haptics.ImpactFeedbackStyle.Heavy : level === 2 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}
