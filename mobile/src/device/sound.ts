// Sound effects + spoken announcements. Every sound has a visual equivalent in the UI.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import type { Sound } from '../lib/feedback.ts';

const SRC: Record<Sound, number> = {
  ping: require('../../assets/sounds/ping.wav'),
  alarm: require('../../assets/sounds/alarm.wav'),
  clear: require('../../assets/sounds/clear.wav'),
  beat: require('../../assets/sounds/beat.wav'),
  catch: require('../../assets/sounds/catch.wav'),
  fanfare: require('../../assets/sounds/fanfare.wav'),
  reveal: require('../../assets/sounds/reveal.wav'),
  out: require('../../assets/sounds/out.wav'),
  blip: require('../../assets/sounds/blip.wav'),
  go: require('../../assets/sounds/go.wav'),
};

let enabled = true;
let ready = false;
const players: Partial<Record<Sound, AudioPlayer>> = {};

/** Host's "Sounds & announcements" setting. */
export function setSoundEnabled(on: boolean) { enabled = on; if (!on) Speech.stop().catch(() => {}); }

/**
 * Called from the "I'm ready" tap. Plays even with the iPhone ring/silent switch on (runners rely on the
 * heartbeat through an earbud) and mixes with other audio. Foreground only: no background audio mode.
 */
export async function initAudio() {
  if (ready) return;
  try {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false, allowsRecording: false });
    for (const k of Object.keys(SRC) as Sound[]) players[k] ??= createAudioPlayer(SRC[k]);
    ready = true;
  } catch {}
}

export function play(s: Sound) {
  if (!enabled) return;
  try {
    const p = (players[s] ??= createAudioPlayer(SRC[s]));
    void p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}

export function speak(text: string) {
  if (!enabled) return;
  try { void Speech.stop(); Speech.speak(text, { rate: 1.05 }); } catch {}
}
