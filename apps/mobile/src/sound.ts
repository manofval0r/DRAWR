/**
 * Procedural Tabletop Sound Engine for Deepcut:
 * - Web: zero-latency Web Audio API synthesis (mechanical brass tick/tock escapement,
 *   visceral sub-bass "lub-dub" heartbeat, rising urgency ticks, Loki clock-siphon snap,
 *   pentatonic streak accept chimes, buzzer-beater relief triad, wax-seal stamp, school bell).
 * - iOS / Android: synthesizes cached 16-bit mono WAV data URIs and plays via a fixed
 *   pre-allocated `expo-audio` player pool (`seekTo(0); play()`) to prevent Android
 *   AudioTrack exhaustion during fast typing and 240 BPM countdown escalation.
 */
export type SoundEffect =
  | 'key'
  | 'tick'
  | 'tock'
  | 'heartbeat'
  | 'urgentTick'
  | 'wrong'
  | 'accept'
  | 'acceptHigh'
  | 'buzzerBeater'
  | 'clockSiphon'
  | 'rareStamp'
  | 'bell'
  | 'reaction';

export type BgmTrack = 'study_desk' | 'chalkboard_groove' | 'clock_sprint';

let soundEnabled = true;
let bgmEnabled = true;
let activeBgmTrack: BgmTrack = 'study_desk';
let bgmPlaying = false;
let bgmTimer: ReturnType<typeof setInterval> | null = null;
let bgmStep = 0;
let bgmMasterGain: GainNode | null = null;

const soundListeners = new Set<() => void>();
export function subscribeSound(fn: () => void): () => void {
  soundListeners.add(fn);
  return () => soundListeners.delete(fn);
}

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
  soundListeners.forEach((fn) => fn());
  if (!enabled) {
    stopBgm();
  }
}

export function isSoundEnabled(): boolean {
  return soundEnabled;
}

export function isBgmEnabled(): boolean {
  return bgmEnabled;
}

export function getBgmTrack(): BgmTrack {
  return activeBgmTrack;
}

export function isBgmPlaying(): boolean {
  return bgmPlaying;
}

// --- Web Audio API Synthesizer (zero latency in browser) ---
let webAudioCtx: AudioContext | null = null;
let webAudioUnlockInstalled = false;

function getWebAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
      .AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!webAudioCtx) {
    webAudioCtx = new Ctx();
  }
  if (webAudioCtx.state === 'suspended') {
    void webAudioCtx.resume().catch(() => {});
  }
  return webAudioCtx;
}

/**
 * Installs idempotent one-time passive gesture listeners on web so browsers
 * (Chrome, Safari, Firefox) create and resume the Web AudioContext cleanly
 * on the first user interaction.
 */
export function installWebAudioUnlock(): void {
  if (webAudioUnlockInstalled) return;
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

  webAudioUnlockInstalled = true;
  const events = ['pointerdown', 'keydown', 'touchstart'] as const;

  const cleanup = () => {
    for (const evt of events) {
      window.removeEventListener(evt, unlock);
    }
  };

  const unlock = () => {
    try {
      const ctx = getWebAudioContext();
      if (!ctx) {
        cleanup();
        return;
      }
      if (ctx.state === 'running') {
        cleanup();
      } else if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => {
            if (ctx.state === 'running') cleanup();
          })
          .catch(() => {});
      }
    } catch {
      // Never interrupt interaction on restricted audio devices
    }
  };

  for (const evt of events) {
    window.addEventListener(evt, unlock, { passive: true });
  }
}

const STREAK_PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5] as const;

function playWebEffect(effect: SoundEffect, streak = 1): void {
  const ctx = getWebAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    gainPeak: number,
    delay = 0,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now + delay);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(36, freqEnd), now + delay + duration);
    }
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration + 0.02);
  };

  switch (effect) {
    case 'key':
      tone(640, 310, 0.028, 'triangle', 0.06);
      break;
    case 'tick':
      // Crisp high brass escapement click
      tone(1320, 760, 0.024, 'triangle', 0.055);
      tone(2400, 1400, 0.012, 'sine', 0.025);
      break;
    case 'tock':
      // Slightly deeper paired escapement tock
      tone(920, 540, 0.028, 'triangle', 0.052);
      tone(1750, 980, 0.012, 'sine', 0.02);
      break;
    case 'heartbeat':
      // Visceral "lub-dub" pump-pump: warm low fundamental + audible phone-speaker overtone
      tone(98, 46, 0.115, 'sine', 0.22, 0);
      tone(196, 92, 0.085, 'triangle', 0.07, 0);
      tone(128, 62, 0.09, 'sine', 0.16, 0.145);
      tone(240, 118, 0.065, 'triangle', 0.055, 0.145);
      break;
    case 'urgentTick':
      tone(1880, 1120, 0.038, 'triangle', 0.11);
      tone(2850, 1900, 0.02, 'sine', 0.055);
      break;
    case 'clockSiphon':
      // Metallic spring-rewind snap when Loki steals clock time
      tone(940, 260, 0.19, 'sawtooth', 0.09);
      tone(1420, 480, 0.14, 'triangle', 0.075, 0.03);
      break;
    case 'wrong':
      tone(190, 110, 0.14, 'sawtooth', 0.09);
      tone(140, 88, 0.14, 'triangle', 0.08, 0.03);
      break;
    case 'accept':
    case 'acceptHigh': {
      const idx = Math.min(STREAK_PENTATONIC_HZ.length - 1, Math.max(0, streak - 1));
      const root = effect === 'acceptHigh' ? STREAK_PENTATONIC_HZ[Math.min(5, Math.max(2, idx))]! : STREAK_PENTATONIC_HZ[idx]!;
      tone(root, root, 0.11, 'triangle', 0.095);
      tone(root * 1.25, root * 1.25, 0.16, 'triangle', 0.095, 0.05);
      break;
    }
    case 'buzzerBeater':
      // Dramatic last-second rescue chord
      tone(140, 72, 0.14, 'sine', 0.18, 0);
      tone(523.25, 523.25, 0.2, 'triangle', 0.11, 0.02);
      tone(783.99, 783.99, 0.24, 'triangle', 0.11, 0.075);
      tone(1046.5, 1046.5, 0.34, 'sine', 0.11, 0.13);
      break;
    case 'rareStamp':
      tone(160, 72, 0.16, 'sine', 0.16);
      tone(587.33, 587.33, 0.22, 'triangle', 0.1, 0.04);
      tone(880, 880, 0.28, 'sine', 0.1, 0.1);
      tone(1174.66, 1174.66, 0.34, 'sine', 0.08, 0.16);
      break;
    case 'bell':
      tone(784, 780, 0.42, 'sine', 0.12);
      tone(1568, 1560, 0.32, 'sine', 0.06);
      tone(1174.66, 1170, 0.36, 'triangle', 0.05, 0.04);
      break;
    case 'reaction':
      tone(680, 920, 0.09, 'sine', 0.07);
      break;
  }
}

// --- Native iOS / Android PCM WAV Synthesizer + Fixed Player Pool (via expo-audio) ---
const nativeWavCache = new Map<SoundEffect, string>();

function encodeWavBase64(samples: Float32Array, sampleRate = 16000): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : '';
  return `data:audio/wav;base64,${b64}`;
}

function buildNativeWav(effect: SoundEffect): string {
  const cached = nativeWavCache.get(effect);
  if (cached) return cached;

  const sr = 16000;
  let samples: Float32Array;

  if (effect === 'heartbeat') {
    // Double-thump "lub-dub" (S1 at 0ms + S2 at 145ms) with warm 2nd harmonic for phone speakers
    const dur = 0.27;
    const len = Math.floor(sr * dur);
    samples = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      let val = 0;
      if (t < 0.12) {
        const f = 98 * Math.exp(-t * 6.2);
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 28);
        val += (Math.sin(2 * Math.PI * f * t) * 0.78 + Math.sin(4 * Math.PI * f * t) * 0.28) * env * 0.62;
      }
      if (t >= 0.145 && t < 0.255) {
        const dt = t - 0.145;
        const f = 132 * Math.exp(-dt * 6.8);
        const env = Math.min(1, dt / 0.007) * Math.exp(-dt * 34);
        val += (Math.sin(2 * Math.PI * f * dt) * 0.75 + Math.sin(4 * Math.PI * f * dt) * 0.25) * env * 0.48;
      }
      samples[i] = Math.max(-0.95, Math.min(0.95, val));
    }
  } else if (effect === 'tick' || effect === 'tock' || effect === 'urgentTick') {
    // Crisp percussive escapement click (damped resonant body + micro-click transient)
    const dur = effect === 'urgentTick' ? 0.042 : 0.03;
    const baseFreq = effect === 'urgentTick' ? 1960 : effect === 'tick' ? 1280 : 880;
    const amp = effect === 'urgentTick' ? 0.44 : effect === 'tick' ? 0.28 : 0.25;
    const len = Math.floor(sr * dur);
    samples = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const clickEnv = Math.exp(-t * 240);
      const bodyEnv = Math.min(1, t / 0.002) * Math.exp(-t * 110);
      // Deterministic pseudo-noise click burst in first 3ms
      const noise = Math.sin(i * 12.9898) * 43758.5453;
      const frac = (noise - Math.floor(noise)) * 2 - 1;
      const body = Math.sin(2 * Math.PI * baseFreq * t) + 0.35 * Math.sin(2 * Math.PI * baseFreq * 1.62 * t);
      samples[i] = Math.max(-0.95, Math.min(0.95, (body * bodyEnv * 0.78 + frac * clickEnv * 0.45) * amp));
    }
  } else if (effect === 'clockSiphon') {
    // Descending brass spring-rewind ratchet
    const dur = 0.22;
    const len = Math.floor(sr * dur);
    samples = new Float32Array(len);
    let phase = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const freq = 960 * Math.exp(-t * 5.8);
      phase += (2 * Math.PI * freq) / sr;
      const ratchet = 0.75 + 0.25 * Math.sin(2 * Math.PI * 38 * t);
      const env = Math.min(1, t / 0.008) * Math.exp(-t * 11);
      samples[i] = Math.max(-0.9, Math.min(0.9, Math.sin(phase) * ratchet * env * 0.4));
    }
  } else {
    const spec: Record<
      Exclude<SoundEffect, 'heartbeat' | 'tick' | 'tock' | 'urgentTick' | 'clockSiphon'>,
      { dur: number; freqs: number[]; amp: number }
    > = {
      key: { dur: 0.032, freqs: [560, 840], amp: 0.24 },
      wrong: { dur: 0.14, freqs: [175, 128], amp: 0.34 },
      accept: { dur: 0.16, freqs: [523, 659], amp: 0.32 },
      acceptHigh: { dur: 0.18, freqs: [784, 1046], amp: 0.34 },
      buzzerBeater: { dur: 0.34, freqs: [523, 784, 1046], amp: 0.42 },
      rareStamp: { dur: 0.3, freqs: [587, 880, 1175], amp: 0.38 },
      bell: { dur: 0.36, freqs: [784, 1568], amp: 0.36 },
      reaction: { dur: 0.09, freqs: [740, 920], amp: 0.24 },
    };
    const { dur, freqs, amp } = spec[effect];
    const len = Math.floor(sr * dur);
    samples = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.006) * Math.exp((-t / dur) * 5.2);
      let val = 0;
      for (let fIdx = 0; fIdx < freqs.length; fIdx++) {
        val += Math.sin(2 * Math.PI * freqs[fIdx]! * t) / freqs.length;
      }
      samples[i] = val * env * amp;
    }
  }

  const uri = encodeWavBase64(samples, sr);
  nativeWavCache.set(effect, uri);
  return uri;
}

interface NativeAudioPlayerLike {
  play: () => void;
  pause?: () => void;
  release?: () => void;
  seekTo?: (seconds: number) => void;
  loop?: boolean;
}

let nativeAudioMod: {
  createAudioPlayer?: (source: { uri: string }) => NativeAudioPlayerLike;
} | null = null;

// Fixed pre-allocated native player pool (prevents Android AudioTrack exhaustion)
const nativePlayerPool = new Map<SoundEffect, NativeAudioPlayerLike[]>();
const nativePoolCursor = new Map<SoundEffect, number>();
const FAST_POLY_EFFECTS = new Set<SoundEffect>(['key', 'tick', 'tock', 'urgentTick', 'heartbeat']);

function playNativeEffect(effect: SoundEffect): void {
  try {
    if (!nativeAudioMod) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      nativeAudioMod = require('expo-audio') as typeof nativeAudioMod;
    }
    if (!nativeAudioMod?.createAudioPlayer) return;

    const poolSize = FAST_POLY_EFFECTS.has(effect) ? 2 : 1;
    let pool = nativePlayerPool.get(effect);
    if (!pool) {
      const uri = buildNativeWav(effect);
      pool = [];
      for (let i = 0; i < poolSize; i++) {
        pool.push(nativeAudioMod.createAudioPlayer({ uri }));
      }
      nativePlayerPool.set(effect, pool);
    }

    const idx = (nativePoolCursor.get(effect) ?? 0) % pool.length;
    nativePoolCursor.set(effect, idx + 1);
    const player = pool[idx]!;
    player.seekTo?.(0);
    player.play();
  } catch {
    // Graceful no-op in tests or unsupported environments
  }
}

export function playSound(effect: SoundEffect): void {
  if (!soundEnabled) return;
  try {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      playWebEffect(effect);
    } else if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
      playNativeEffect(effect);
    }
  } catch {
    // Never interrupt gameplay on audio device errors
  }
}

/**
 * Plays a streak-escalating accept chime (climbs a pentatonic scale on web;
 * steps up to a brighter harmonic chime on native once streak >= 3).
 */
export function playAcceptChime(streak = 1): void {
  if (!soundEnabled) return;
  try {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      playWebEffect(streak >= 3 ? 'acceptHigh' : 'accept', streak);
    } else if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
      playNativeEffect(streak >= 3 ? 'acceptHigh' : 'accept');
    }
  } catch {
    // Never interrupt gameplay
  }
}

// --- Procedural Tabletop Ambient BGM Loop Controller ---
const BGM_PATTERNS: Record<
  BgmTrack,
  {
    stepMs: number;
    gainPeak: number;
    chords: readonly (readonly number[])[];
    pulseNote?: readonly number[];
    wave: OscillatorType;
  }
> = {
  study_desk: {
    stepMs: 2200,
    gainPeak: 0.026,
    wave: 'sine',
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 329.63],
    ],
  },
  chalkboard_groove: {
    stepMs: 920,
    gainPeak: 0.024,
    wave: 'triangle',
    chords: [
      [293.66, 349.23, 440.0],
      [261.63, 329.63, 392.0],
      [220.0, 261.63, 329.63],
      [246.94, 293.66, 392.0],
    ],
    pulseNote: [587.33, 523.25, 440.0, 493.88],
  },
  clock_sprint: {
    stepMs: 560,
    gainPeak: 0.022,
    wave: 'triangle',
    chords: [
      [220.0, 329.63],
      [261.63, 392.0],
      [293.66, 440.0],
      [246.94, 369.99],
    ],
    pulseNote: [659.25, 587.33, 659.25, 783.99],
  },
};

function scheduleWebBgmStep(track: BgmTrack, stepIndex: number): void {
  const ctx = getWebAudioContext();
  if (!ctx) return;

  if (!bgmMasterGain) {
    bgmMasterGain = ctx.createGain();
    bgmMasterGain.gain.setValueAtTime(0.85, ctx.currentTime);
    bgmMasterGain.connect(ctx.destination);
  }

  const pattern = BGM_PATTERNS[track];
  const chord = pattern.chords[stepIndex % pattern.chords.length]!;
  const now = ctx.currentTime;
  const durationSec = Math.min(2.6, (pattern.stepMs / 1000) * 1.15);

  for (const freq of chord) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = pattern.wave;
    osc.frequency.setValueAtTime(freq, now);

    const perVoiceGain = pattern.gainPeak / Math.max(1, chord.length);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(perVoiceGain, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(bgmMasterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.04);
  }

  if (pattern.pulseNote && pattern.pulseNote.length > 0) {
    const pulseFreq = pattern.pulseNote[stepIndex % pattern.pulseNote.length]!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pulseFreq, now + 0.04);
    gain.gain.setValueAtTime(0.0001, now + 0.04);
    gain.gain.linearRampToValueAtTime(pattern.gainPeak * 0.45, now + 0.065);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(bgmMasterGain);
    osc.start(now + 0.04);
    osc.stop(now + 0.27);
  }
}

let nativeBgmPlayer: NativeAudioPlayerLike | null = null;
const nativeBgmWavCache = new Map<BgmTrack, string>();

function buildNativeBgmLoopWav(track: BgmTrack): string {
  const cached = nativeBgmWavCache.get(track);
  if (cached) return cached;

  const pattern = BGM_PATTERNS[track];
  const sr = 12000;
  const stepSec = Math.min(1.4, Math.max(0.5, pattern.stepMs / 1000));
  const totalSec = stepSec * pattern.chords.length;
  const totalSamples = Math.floor(sr * totalSec);
  const samples = new Float32Array(totalSamples);
  const stepSamples = Math.floor(sr * stepSec);

  for (let cIdx = 0; cIdx < pattern.chords.length; cIdx++) {
    const chord = pattern.chords[cIdx]!;
    const bassFreq = (chord[0] ?? 220) * 0.5;
    const pulse = pattern.pulseNote?.[cIdx % (pattern.pulseNote?.length || 1)];
    const startSample = cIdx * stepSamples;
    for (let i = 0; i < stepSamples && startSample + i < totalSamples; i++) {
      const t = i / sr;
      const attack = Math.min(1, t / 0.06);
      const release = Math.min(1, (stepSamples - i) / (sr * 0.08));
      const env = attack * release * Math.exp(-t * 1.45);
      let v = 0.34 * Math.sin(2 * Math.PI * bassFreq * t);
      for (const f of chord) {
        v += (0.66 / chord.length) * (Math.sin(2 * Math.PI * f * t) + 0.14 * Math.sin(4 * Math.PI * f * t));
      }
      if (pulse && t < 0.32) {
        v += 0.28 * Math.sin(2 * Math.PI * pulse * t) * Math.exp(-t * 8.5);
      }
      samples[startSample + i] = Math.max(-0.9, Math.min(0.9, v * env * 0.28));
    }
  }

  const uri = encodeWavBase64(samples, sr);
  nativeBgmWavCache.set(track, uri);
  return uri;
}

function clearBgmTimer(): void {
  if (bgmTimer !== null) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
  if (nativeBgmPlayer) {
    try {
      nativeBgmPlayer.pause?.();
      nativeBgmPlayer.release?.();
    } catch {
      // ignore native player teardown errors
    }
    nativeBgmPlayer = null;
  }
  if (bgmMasterGain && webAudioCtx) {
    try {
      const now = webAudioCtx.currentTime;
      bgmMasterGain.gain.cancelScheduledValues(now);
      bgmMasterGain.gain.setTargetAtTime(0.0001, now, 0.05);
    } catch {
      // ignore audio teardown errors
    }
  }
}

export function stopBgm(): void {
  bgmPlaying = false;
  clearBgmTimer();
}

export function startBgm(track?: BgmTrack): void {
  if (track) {
    activeBgmTrack = track;
  }
  if (!bgmEnabled || !soundEnabled) {
    stopBgm();
    return;
  }

  clearBgmTimer();
  bgmPlaying = true;
  bgmStep = 0;

  try {
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      if (bgmMasterGain && webAudioCtx) {
        bgmMasterGain.gain.setTargetAtTime(0.85, webAudioCtx.currentTime, 0.08);
      }
      const pattern = BGM_PATTERNS[activeBgmTrack];
      scheduleWebBgmStep(activeBgmTrack, bgmStep++);
      bgmTimer = setInterval(() => {
        if (!bgmEnabled || !soundEnabled || !bgmPlaying) {
          stopBgm();
          return;
        }
        try {
          scheduleWebBgmStep(activeBgmTrack, bgmStep++);
        } catch {
          // Never interrupt gameplay on audio device errors
        }
      }, pattern.stepMs);
    } else if (typeof navigator !== 'undefined' && navigator.product === 'ReactNative') {
      if (!nativeAudioMod) {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        nativeAudioMod = require('expo-audio') as typeof nativeAudioMod;
      }
      if (nativeAudioMod?.createAudioPlayer) {
        const uri = buildNativeBgmLoopWav(activeBgmTrack);
        const player = nativeAudioMod.createAudioPlayer({ uri });
        player.loop = true;
        player.play();
        nativeBgmPlayer = player;
      }
    }
  } catch {
    // Safe no-op on native or unsupported environments
  }
}

export function setBgmEnabled(enabled: boolean): void {
  bgmEnabled = enabled;
  if (!enabled) {
    stopBgm();
  } else if (bgmPlaying && soundEnabled) {
    startBgm(activeBgmTrack);
  }
}

export function setBgmTrack(track: BgmTrack): void {
  activeBgmTrack = track;
  if (bgmPlaying && bgmEnabled && soundEnabled) {
    startBgm(track);
  }
}
