/**
 * Procedural Tabletop Sound Engine for Deepcut:
 * - Web: zero-latency Web Audio API synthesis (brass clock ticks, chalk key taps,
 *   wooden thud on miss, harmonic chime on accept, wax-seal stamp on Phantom/Drawn Once,
 *   warm classroom school bell on wave clear / timeout).
 * - iOS / Android Expo Go: generates tiny cached 16-bit mono WAV data URIs in pure TS
 *   and plays via `expo-audio` with zero external MP3 bloat.
 */
export type SoundEffect =
  | 'key'
  | 'tick'
  | 'urgentTick'
  | 'wrong'
  | 'accept'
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

export function setSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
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

function playWebEffect(effect: SoundEffect): void {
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
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + duration);
    }
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration + 0.02);
  };

  switch (effect) {
    case 'key':
      tone(620, 320, 0.032, 'triangle', 0.06);
      break;
    case 'tick':
      tone(1150, 740, 0.028, 'sine', 0.045);
      break;
    case 'urgentTick':
      tone(1520, 980, 0.045, 'triangle', 0.09);
      break;
    case 'wrong':
      tone(190, 110, 0.14, 'sawtooth', 0.09);
      tone(140, 88, 0.14, 'triangle', 0.08, 0.03);
      break;
    case 'accept':
      tone(523.25, 523.25, 0.12, 'triangle', 0.09);
      tone(659.25, 659.25, 0.16, 'triangle', 0.09, 0.055);
      break;
    case 'rareStamp':
      // Wax seal thump + brass harmonic shimmer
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

// --- Native iOS / Android PCM WAV Synthesizer (via expo-audio) ---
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
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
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
  const spec: Record<SoundEffect, { dur: number; freqs: number[]; amp: number }> = {
    key: { dur: 0.035, freqs: [520], amp: 0.25 },
    tick: { dur: 0.03, freqs: [1050], amp: 0.2 },
    urgentTick: { dur: 0.05, freqs: [1480], amp: 0.35 },
    wrong: { dur: 0.14, freqs: [170, 125], amp: 0.32 },
    accept: { dur: 0.16, freqs: [523, 659], amp: 0.3 },
    rareStamp: { dur: 0.3, freqs: [587, 880, 1175], amp: 0.36 },
    bell: { dur: 0.35, freqs: [784, 1568], amp: 0.34 },
    reaction: { dur: 0.09, freqs: [740, 920], amp: 0.24 },
  };

  const { dur, freqs, amp } = spec[effect];
  const len = Math.floor(sr * dur);
  const samples = new Float32Array(len);

  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.006) * Math.exp((-t / dur) * 5.2);
    let val = 0;
    for (let fIdx = 0; fIdx < freqs.length; fIdx++) {
      const f = freqs[fIdx]!;
      val += Math.sin(2 * Math.PI * f * t) / freqs.length;
    }
    samples[i] = val * env * amp;
  }

  const uri = encodeWavBase64(samples, sr);
  nativeWavCache.set(effect, uri);
  return uri;
}

let nativeAudioMod: {
  createAudioPlayer?: (source: { uri: string }) => { play: () => void; release?: () => void };
} | null = null;

function playNativeEffect(effect: SoundEffect): void {
  try {
    if (!nativeAudioMod) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      nativeAudioMod = require('expo-audio') as typeof nativeAudioMod;
    }
    if (!nativeAudioMod?.createAudioPlayer) return;
    const uri = buildNativeWav(effect);
    const player = nativeAudioMod.createAudioPlayer({ uri });
    player.play();
    setTimeout(() => {
      try {
        player.release?.();
      } catch {
        // ignore release errors
      }
    }, 650);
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

// --- Procedural Tabletop Ambient BGM Loop Controller ---
// Soft, non-intrusive Web Audio chord & pulse patterns on web; safe state toggle on native.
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
  // Warm Rhodes-like study chords: Cmaj7 -> Am7 -> Fmaj7 -> G6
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
  // Gentle tabletop lo-fi chord groove with soft marimba-like pulse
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
  // Crisp, focused tabletop clock sprint pulse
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

let nativeBgmPlayer: { play: () => void; pause?: () => void; release?: () => void; loop?: boolean } | null = null;
const nativeBgmWavCache = new Map<BgmTrack, string>();

function buildNativeBgmLoopWav(track: BgmTrack): string {
  const cached = nativeBgmWavCache.get(track);
  if (cached) return cached;

  const pattern = BGM_PATTERNS[track];
  const sr = 12000; // Crisp 12kHz mono PCM with smooth zero-click loop boundaries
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
        const player = nativeAudioMod.createAudioPlayer({ uri }) as unknown as {
          play: () => void;
          pause?: () => void;
          release?: () => void;
          loop?: boolean;
        };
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
