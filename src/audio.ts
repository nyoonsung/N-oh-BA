type SfxName = 'dribble' | 'swish' | 'rim' | 'board' | 'dunk' | 'buzzer' | 'pass' | 'steal' | 'block' | 'score';

let context: AudioContext | null = null;
let master: GainNode | null = null;
let unlocked = false;

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const BrowserAudioContext = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!BrowserAudioContext) return null;
  if (!context) {
    context = new BrowserAudioContext();
    master = context.createGain();
    master.gain.value = 0.22;
    master.connect(context.destination);
  }
  return context;
}

let primed = false;

/**
 * Resumes the audio context from a user gesture. iOS / iPadOS Safari only
 * allows this from gestures such as touchend, click or keydown, and can put a
 * running context into the non-standard 'interrupted' state (calls, Siri,
 * switching apps), so any state other than 'running' is resumed again.
 */
export async function unlockAudio(): Promise<void> {
  const ctx = audioContext();
  if (!ctx) return;
  if (!primed) {
    // Playing a silent one-sample buffer inside the gesture fully unlocks
    // output on older iOS versions.
    primed = true;
    try {
      const source = ctx.createBufferSource();
      source.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      primed = false;
    }
  }
  if ((ctx.state as string) !== 'running') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }
  unlocked = true;
}

function tone(frequency: number, duration: number, wave: OscillatorType, volume: number, endFrequency = frequency, delay = 0): void {
  const ctx = audioContext();
  if (!ctx || !master || (!unlocked && ctx.state === 'suspended')) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(Math.max(1, frequency), start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function noise(duration: number, volume: number, filterFrequency: number): void {
  const ctx = audioContext();
  if (!ctx || !master || (!unlocked && ctx.state === 'suspended')) return;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = 'lowpass';
  filter.frequency.value = filterFrequency;
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
}

let sfxMuted = false;
/** Silences effects while online PVP replays frames that were already heard once. */
export function setSfxMuted(muted: boolean): void {
  sfxMuted = muted;
}

export function playSfx(name: SfxName, intensity = 1): void {
  if (sfxMuted) return;
  const v = Math.max(0.25, Math.min(1.5, intensity));
  switch (name) {
    case 'dribble':
      tone(112, 0.07, 'square', 0.11 * v, 66);
      tone(58, 0.09, 'triangle', 0.07 * v, 38, 0.025);
      break;
    case 'swish':
      noise(0.28, 0.18 * v, 5200);
      tone(650, 0.18, 'sine', 0.09 * v, 1050, 0.05);
      break;
    case 'rim':
      tone(420, 0.16, 'square', 0.13 * v, 180);
      tone(730, 0.11, 'triangle', 0.07 * v, 410, 0.03);
      break;
    case 'board':
      tone(170, 0.13, 'square', 0.16 * v, 90);
      noise(0.06, 0.08 * v, 900);
      break;
    case 'dunk':
      tone(95, 0.24, 'sawtooth', 0.24 * v, 38);
      tone(48, 0.3, 'square', 0.15 * v, 28, 0.02);
      noise(0.12, 0.16 * v, 600);
      break;
    case 'buzzer':
      tone(390, 0.7, 'sawtooth', 0.2 * v, 340);
      tone(520, 0.7, 'square', 0.12 * v, 440);
      break;
    case 'pass':
      tone(520, 0.08, 'square', 0.09 * v, 760);
      break;
    case 'steal':
      tone(240, 0.12, 'square', 0.13 * v, 90);
      noise(0.09, 0.08 * v, 1500);
      break;
    case 'block':
      tone(820, 0.09, 'square', 0.18 * v, 240);
      noise(0.1, 0.14 * v, 1300);
      break;
    case 'score':
      tone(540, 0.16, 'square', 0.12 * v, 780);
      tone(740, 0.22, 'square', 0.11 * v, 1050, 0.14);
      break;
  }
}
