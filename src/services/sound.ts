export type SoundEvent =
  | 'click'
  | 'calculate'
  | 'simStart'
  | 'simPause'
  | 'simReset'
  | 'quizCorrect'
  | 'quizIncorrect'
  | 'notify'
  | 'complete';

export interface ToneSegment {
  freqStart: number;
  freqEnd: number;
  durationSec: number;
  delaySec: number;
  type: OscillatorType;
  gainPeak: number;
}

export interface AudioConfigState {
  enabled: boolean;
  volume: number; // 0..1
}

let audioConfig: AudioConfigState = {
  enabled: false, // Disabled by default — requires user opt-in in Settings
  volume: 0.35,
};

let sharedAudioCtx: AudioContext | null = null;

export function clampVolume(v: number): number {
  if (!Number.isFinite(v)) return 0.35;
  return Math.max(0, Math.min(1, v));
}

export function configureAudio(next: Partial<AudioConfigState>): AudioConfigState {
  audioConfig = {
    enabled: next.enabled !== undefined ? Boolean(next.enabled) : audioConfig.enabled,
    volume: next.volume !== undefined ? clampVolume(next.volume) : audioConfig.volume,
  };
  return audioConfig;
}

export function getAudioConfig(): AudioConfigState {
  return { ...audioConfig };
}

/**
 * Deterministic procedural Web Audio recipes for clean, non-intrusive
 * scientific HUD/telemetry audio feedback.
 */
export function getSoundRecipe(event: SoundEvent): ToneSegment[] {
  switch (event) {
    case 'click':
      return [
        {
          freqStart: 620,
          freqEnd: 480,
          durationSec: 0.045,
          delaySec: 0,
          type: 'sine',
          gainPeak: 0.14,
        },
      ];
    case 'calculate':
      return [
        {
          freqStart: 440,
          freqEnd: 587.33,
          durationSec: 0.09,
          delaySec: 0,
          type: 'triangle',
          gainPeak: 0.18,
        },
        {
          freqStart: 659.25,
          freqEnd: 880,
          durationSec: 0.13,
          delaySec: 0.06,
          type: 'sine',
          gainPeak: 0.16,
        },
      ];
    case 'simStart':
      return [
        {
          freqStart: 392,
          freqEnd: 523.25,
          durationSec: 0.09,
          delaySec: 0,
          type: 'sine',
          gainPeak: 0.16,
        },
      ];
    case 'simPause':
      return [
        {
          freqStart: 493.88,
          freqEnd: 349.23,
          durationSec: 0.08,
          delaySec: 0,
          type: 'sine',
          gainPeak: 0.14,
        },
      ];
    case 'simReset':
      return [
        {
          freqStart: 587.33,
          freqEnd: 392,
          durationSec: 0.08,
          delaySec: 0,
          type: 'triangle',
          gainPeak: 0.14,
        },
        {
          freqStart: 392,
          freqEnd: 440,
          durationSec: 0.07,
          delaySec: 0.07,
          type: 'sine',
          gainPeak: 0.12,
        },
      ];
    case 'quizCorrect':
      return [
        {
          freqStart: 523.25,
          freqEnd: 523.25,
          durationSec: 0.08,
          delaySec: 0,
          type: 'sine',
          gainPeak: 0.2,
        },
        {
          freqStart: 659.25,
          freqEnd: 659.25,
          durationSec: 0.08,
          delaySec: 0.07,
          type: 'sine',
          gainPeak: 0.2,
        },
        {
          freqStart: 783.99,
          freqEnd: 1046.5,
          durationSec: 0.16,
          delaySec: 0.14,
          type: 'triangle',
          gainPeak: 0.22,
        },
      ];
    case 'quizIncorrect':
      return [
        {
          freqStart: 311.13,
          freqEnd: 246.94,
          durationSec: 0.14,
          delaySec: 0,
          type: 'triangle',
          gainPeak: 0.18,
        },
      ];
    case 'notify':
      return [
        {
          freqStart: 740,
          freqEnd: 880,
          durationSec: 0.09,
          delaySec: 0,
          type: 'sine',
          gainPeak: 0.14,
        },
      ];
    case 'complete':
      return [
        {
          freqStart: 587.33,
          freqEnd: 587.33,
          durationSec: 0.09,
          delaySec: 0,
          type: 'sine',
          gainPeak: 0.18,
        },
        {
          freqStart: 880,
          freqEnd: 1174.66,
          durationSec: 0.18,
          delaySec: 0.08,
          type: 'sine',
          gainPeak: 0.2,
        },
      ];
  }
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Ignore autoplay restriction silently
    });
  }
  return sharedAudioCtx;
}

function playSegments(segments: ToneSegment[], volume: number): boolean {
  if (volume <= 0.001) return false;
  const ctx = getOrCreateAudioContext();
  if (!ctx) return false;

  const baseTime = ctx.currentTime + 0.005;
  for (const seg of segments) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = seg.type;
    const t0 = baseTime + seg.delaySec;
    const tEnd = t0 + seg.durationSec;

    osc.frequency.setValueAtTime(seg.freqStart, t0);
    if (seg.freqEnd !== seg.freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, seg.freqEnd), tEnd);
    }

    const scaledPeak = Math.max(0.001, Math.min(0.35, seg.gainPeak * volume));
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(scaledPeak, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t0);
    osc.stop(tEnd + 0.015);
  }
  return true;
}

export function playSound(event: SoundEvent): boolean {
  if (!audioConfig.enabled) return false;
  return playSegments(getSoundRecipe(event), audioConfig.volume);
}

/**
 * Allows explicit previewing in Settings when the user taps a preview button.
 */
export function previewSound(event: SoundEvent, volumeOverride?: number): boolean {
  const vol = volumeOverride !== undefined ? clampVolume(volumeOverride) : Math.max(0.2, audioConfig.volume);
  return playSegments(getSoundRecipe(event), vol);
}
