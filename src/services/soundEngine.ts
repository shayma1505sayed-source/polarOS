// Web Audio API engine for OS chimes, synthesized Polar Bear Roar, welcome voice TTS, and POLAR Music

let audioCtx: AudioContext | null = null;
let cachedWelcomeAudioBase64: string | null = null;
let cachedWelcomeVoiceKey = '';

export const WELCOME_VOICE_SCRIPT =
  "Welcome to POLAR OS. A new world of technology awaits you. Let's get everything ready.";

function getCtx(createIfMissing = true): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx && createIfMissing) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  return audioCtx;
}

export function isAudioUnlocked(): boolean {
  const ctx = getCtx(false);
  return Boolean(ctx && ctx.state === 'running');
}

export async function unlockAudioContext(): Promise<boolean> {
  const ctx = getCtx(true);
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

export function playSystemChime(type: 'boot' | 'click' | 'notify' | 'alarm', volume = 0.6) {
  const ctx = getCtx(true);
  if (!ctx || volume <= 0) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = Math.min(1, Math.max(0, volume)) * 0.18;
  master.connect(ctx.destination);

  if (type === 'click') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    g.gain.setValueAtTime(0.4, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + 0.05);
  } else if (type === 'notify') {
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      g.gain.setValueAtTime(0.001, now + idx * 0.09);
      g.gain.linearRampToValueAtTime(0.5, now + idx * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(g);
      g.connect(master);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  } else if (type === 'boot') {
    [261.63, 329.63, 392.0, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);
      g.gain.setValueAtTime(0.001, now + idx * 0.12);
      g.gain.linearRampToValueAtTime(0.4, now + idx * 0.12 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.9);
      osc.connect(g);
      g.connect(master);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.95);
    });
  } else if (type === 'alarm') {
    [784, 987.77, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.15);
      g.gain.setValueAtTime(0.6, now + idx * 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.35);
      osc.connect(g);
      g.connect(master);
      osc.start(now + idx * 0.15);
      osc.stop(now + idx * 0.15 + 0.4);
    });
  }
}

/**
 * Original synthesized multi-layered cinematic Polar Bear roar (1.55s) with subtle arctic shimmer tail.
 * Requires AudioContext unlocked by user gesture; gracefully returns false if muted/suspended.
 */
export function playPolarBearRoar(volume = 0.8): boolean {
  const ctx = getCtx(true);
  if (!ctx || volume <= 0 || ctx.state !== 'running') return false;

  const now = ctx.currentTime;
  const duration = 1.65;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.ratio.value = 6;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, now);
  master.gain.linearRampToValueAtTime(Math.min(1, volume) * 0.52, now + 0.14);
  master.gain.exponentialRampToValueAtTime(Math.min(1, volume) * 0.42, now + 0.85);
  master.gain.exponentialRampToValueAtTime(0.001, now + duration);

  compressor.connect(master);
  master.connect(ctx.destination);

  // Layer 1: Deep vocal chest growl (sawtooth -> formant lowpass)
  const osc1 = ctx.createOscillator();
  osc1.type = 'sawtooth';
  osc1.frequency.setValueAtTime(84, now);
  osc1.frequency.exponentialRampToValueAtTime(118, now + 0.22);
  osc1.frequency.exponentialRampToValueAtTime(64, now + 1.35);

  // Layer 2: Sub-harmonic chest resonance
  const osc2 = ctx.createOscillator();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(52, now);
  osc2.frequency.exponentialRampToValueAtTime(72, now + 0.25);
  osc2.frequency.exponentialRampToValueAtTime(41, now + 1.4);

  // Vocal-fold modulation LFO (~24Hz growl texture)
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(26, now);
  lfo.frequency.linearRampToValueAtTime(16, now + 1.3);
  lfoGain.gain.value = 14;
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.frequency);

  const vocalFilter = ctx.createBiquadFilter();
  vocalFilter.type = 'lowpass';
  vocalFilter.frequency.setValueAtTime(260, now);
  vocalFilter.frequency.exponentialRampToValueAtTime(540, now + 0.28);
  vocalFilter.frequency.exponentialRampToValueAtTime(190, now + 1.5);
  vocalFilter.Q.value = 2.4;

  const growlGain = ctx.createGain();
  growlGain.gain.setValueAtTime(0.75, now);

  osc1.connect(vocalFilter);
  osc2.connect(vocalFilter);
  vocalFilter.connect(growlGain);
  growlGain.connect(compressor);

  // Layer 3: Breath / air friction noise burst
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    lastOut = (lastOut + 0.04 * white) / 1.04; // pink-ish warm rumble noise
    data[i] = lastOut * 3.2;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const noiseBand = ctx.createBiquadFilter();
  noiseBand.type = 'bandpass';
  noiseBand.frequency.setValueAtTime(420, now);
  noiseBand.frequency.exponentialRampToValueAtTime(680, now + 0.25);
  noiseBand.frequency.exponentialRampToValueAtTime(220, now + 1.45);
  noiseBand.Q.value = 1.2;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.01, now);
  noiseGain.gain.linearRampToValueAtTime(0.65, now + 0.2);
  noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 1.55);

  noise.connect(noiseBand);
  noiseBand.connect(noiseGain);
  noiseGain.connect(compressor);

  // Layer 4: Subtle crystalline ice-blue OS harmonic chime at end of roar
  [392, 587.33].forEach((freq, idx) => {
    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(freq, now + 1.05 + idx * 0.14);
    cg.gain.setValueAtTime(0.001, now + 1.05 + idx * 0.14);
    cg.gain.linearRampToValueAtTime(0.14, now + 1.15 + idx * 0.14);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    chime.connect(cg);
    cg.connect(master);
    chime.start(now + 1.05 + idx * 0.14);
    chime.stop(now + 2.15);
  });

  osc1.start(now);
  osc2.start(now);
  lfo.start(now);
  noise.start(now);

  osc1.stop(now + duration);
  osc2.stop(now + duration);
  lfo.stop(now + duration);
  noise.stop(now + duration);

  return true;
}

export async function prefetchWelcomeVoice(voiceName = 'Kore'): Promise<string | null> {
  if (cachedWelcomeAudioBase64 && cachedWelcomeVoiceKey === voiceName) {
    return cachedWelcomeAudioBase64;
  }
  try {
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: WELCOME_VOICE_SCRIPT,
        voiceName,
        style: 'Warm, confident, futuristic flagship operating system welcome voice with calm pacing',
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { audioBase64?: string };
    if (data.audioBase64) {
      cachedWelcomeAudioBase64 = data.audioBase64;
      cachedWelcomeVoiceKey = voiceName;
      return data.audioBase64;
    }
    return null;
  } catch {
    return null;
  }
}

export function playWelcomeVoiceClip(
  audioBase64: string,
  volume = 0.85
): { stop: () => void; finished: Promise<void> } {
  const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
  audio.volume = Math.min(1, Math.max(0, volume));

  const finished = new Promise<void>((resolve) => {
    audio.onended = () => resolve();
    audio.onerror = () => resolve();
    audio.play().catch(() => resolve());
  });

  return {
    stop: () => {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore stop failure
      }
    },
    finished,
  };
}

export interface SynthTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  bpm: number;
  scale: number[];
  waveform: OscillatorType;
}

export const ARCTIC_TRACKS: SynthTrack[] = [
  {
    id: 'arctic-dawn',
    title: 'Arctic Dawn',
    artist: 'POLAR Studio',
    album: 'Glacier Soundscapes',
    duration: 180,
    bpm: 78,
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    waveform: 'sine',
  },
  {
    id: 'silver-horizon',
    title: 'Silver Horizon',
    artist: 'Hamdan Sayed Audio Lab',
    album: 'Crystal Minimal',
    duration: 210,
    bpm: 92,
    scale: [220.0, 261.63, 293.66, 329.63, 392.0, 493.88],
    waveform: 'triangle',
  },
  {
    id: 'midnight-aurora',
    title: 'Midnight Aurora',
    artist: 'POLAR Studio',
    album: 'Northern Lights',
    duration: 240,
    bpm: 68,
    scale: [196.0, 246.94, 293.66, 369.99, 440.0, 587.33],
    waveform: 'sine',
  },
  {
    id: 'ice-crystal-pulse',
    title: 'Ice Crystal Pulse',
    artist: 'POLAR Synth',
    album: 'Beyond Limits',
    duration: 165,
    bpm: 108,
    scale: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33],
    waveform: 'triangle',
  },
];
