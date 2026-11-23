// Renders the game's sound effects to WAV files (assets/sounds). Same recipes as frontend/lib/sound.ts,
// which synthesizes them live with WebAudio; native apps play files instead. Run: node scripts/gen-sounds.ts
import { writeFileSync, mkdirSync } from 'node:fs';

const RATE = 22050;
type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle';
type Tone = [freq: number, dur: number, vol?: number, type?: Wave, at?: number];

function osc(type: Wave, ph: number) {
  const x = ph % 1;
  switch (type) {
    case 'sine': return Math.sin(2 * Math.PI * x);
    case 'square': return x < 0.5 ? 1 : -1;
    case 'sawtooth': return 2 * x - 1;
    case 'triangle': return 1 - 4 * Math.abs(x - 0.5);
  }
}

function render(tones: Tone[]): Float32Array {
  const end = Math.max(...tones.map(([, d, , , at = 0]) => at + d + 0.06));
  const buf = new Float32Array(Math.ceil(end * RATE));
  for (const [f, dur, vol = 0.25, type = 'sine', at = 0] of tones) {
    const s0 = Math.floor(at * RATE), n = Math.floor((dur + 0.05) * RATE);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      // linear attack 10 ms, then exponential decay to ~0 at `dur` (as in the WebAudio version)
      const env = t < 0.01 ? (t / 0.01) * vol : t <= dur ? vol * Math.pow(0.0001 / vol, (t - 0.01) / Math.max(0.001, dur - 0.01)) : 0;
      buf[s0 + i] += env * osc(type, f * t) * 0.9;
    }
  }
  return buf;
}

function wav(samples: Float32Array): Buffer {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}

const SOUNDS: Record<string, Tone[]> = {
  ping: [[880, 0.25, 0.2], [1320, 0.3, 0.15, 'sine', 0.12]],
  alarm: [0, 1, 2].flatMap((i): Tone[] => [[520, 0.15, 0.3, 'square', i * 0.3], [380, 0.15, 0.3, 'square', i * 0.3 + 0.15]]),
  clear: [[660, 0.15, 0.2], [990, 0.25, 0.2, 'sine', 0.15]],
  beat: [[70, 0.14, 0.5], [60, 0.16, 0.4, 'sine', 0.18]],
  catch: [[300, 0.2, 0.3, 'sawtooth'], [200, 0.35, 0.3, 'sawtooth', 0.15]],
  fanfare: [523, 659, 784, 1047].map((f, i): Tone => [f, 0.25, 0.25, 'triangle', i * 0.12]),
  reveal: [0, 0.45].flatMap((at): Tone[] => [[600, 0.18, 0.35, 'square', at], [900, 0.18, 0.35, 'square', at + 0.15], [1200, 0.25, 0.3, 'square', at + 0.3]]),
  out: [[500, 0.25, 0.35, 'sawtooth'], [350, 0.3, 0.35, 'sawtooth', 0.25], [200, 0.5, 0.35, 'sawtooth', 0.55]],
  blip: [[1000, 0.08, 0.12]],
  go: [[440, 0.2, 0.3, 'square'], [880, 0.4, 0.3, 'square', 0.22]],
};

const dir = new URL('../assets/sounds/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [name, tones] of Object.entries(SOUNDS)) writeFileSync(new URL(`${name}.wav`, dir), wav(render(tones)));
console.log(`wrote ${Object.keys(SOUNDS).length} sounds to assets/sounds`);
