import { Pacenote, SurfaceType } from '../types';

export class RallyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private turboOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private turboGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;

  private muted = false;
  private speechEnabled = true;
  private lastSpokenNoteId = -1;
  private initialized = false;

  public init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.38;
      this.masterGain.connect(this.ctx.destination);

      // Engine harmonic synth
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 340;
      this.engineFilter.Q.value = 3.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 55;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 110;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      // Turbocharger whine
      this.turboOsc = this.ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 1400;
      this.turboGain = this.ctx.createGain();
      this.turboGain.gain.value = 0;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.masterGain);

      // Surface gravel/tire noise loop
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      this.surfaceFilter = this.ctx.createBiquadFilter();
      this.surfaceFilter.type = 'bandpass';
      this.surfaceFilter.frequency.value = 950;
      this.surfaceFilter.Q.value = 0.8;

      this.surfaceGain = this.ctx.createGain();
      this.surfaceGain.gain.value = 0;

      noiseSource.connect(this.surfaceFilter);
      this.surfaceFilter.connect(this.surfaceGain);
      this.surfaceGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.turboOsc.start();
      noiseSource.start();

      this.initialized = true;
    } catch {
      // Audio unavailable
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.38, this.ctx.currentTime, 0.05);
    }
  }

  public setSpeechEnabled(enabled: boolean) {
    this.speechEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public updateTelemetryAudio(
    rpm: number,
    maxRpm: number,
    throttle: number,
    speedKmh: number,
    surface: SurfaceType,
    isAirborne: boolean,
    isRacing: boolean,
  ) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!isRacing) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.turboGain?.gain.setTargetAtTime(0, now, 0.08);
      this.surfaceGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const rpmRatio = Math.max(0.1, Math.min(1.05, rpm / maxRpm));
    const baseFreq = 38 + rpmRatio * 145;

    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.03);
    this.engineFilter?.frequency.setTargetAtTime(240 + rpmRatio * 1650 + throttle * 550, now, 0.04);
    this.engineGain?.gain.setTargetAtTime(0.16 + throttle * 0.16 + rpmRatio * 0.08, now, 0.04);

    // Turbo spool
    this.turboOsc?.frequency.setTargetAtTime(1100 + rpmRatio * 2900, now, 0.05);
    const turboVol = throttle > 0.35 && rpmRatio > 0.48 ? (rpmRatio - 0.45) * 0.055 : 0;
    this.turboGain?.gain.setTargetAtTime(turboVol, now, 0.06);

    // Surface noise
    if (isAirborne || speedKmh < 5) {
      this.surfaceGain?.gain.setTargetAtTime(0, now, 0.05);
    } else {
      const speedNorm = Math.min(1, speedKmh / 140);
      const isGravel =
        surface === 'loose_gravel' || surface === 'compact_dirt' || surface === 'deep_mud';
      const freq = isGravel ? 1350 : surface === 'snow' || surface === 'ice' ? 2100 : 620;
      const gain = isGravel ? speedNorm * 0.22 : surface === 'snow' ? speedNorm * 0.14 : speedNorm * 0.08;
      this.surfaceFilter?.frequency.setTargetAtTime(freq, now, 0.08);
      this.surfaceGain?.gain.setTargetAtTime(gain, now, 0.06);
    }
  }

  public playShiftBov() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2400, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.12);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playImpact(intensity: number) {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    g.gain.setValueAtTime(Math.min(0.45, intensity * 0.4), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public announcePacenote(note: Pacenote | null) {
    if (!note || note.id === this.lastSpokenNoteId) return;
    this.lastSpokenNoteId = note.id;

    // Radio click cue
    if (this.initialized && this.ctx && this.masterGain && !this.muted) {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.severity <= 2 ? 1280 : 940, now);
      g.gain.setValueAtTime(0.04, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.07);
    }

    if (
      this.speechEnabled &&
      !this.muted &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(note.labelEs.replace(/·/g, ','));
        utter.lang = 'es-ES';
        utter.rate = 1.25;
        utter.pitch = 1.02;
        utter.volume = 0.85;
        window.speechSynthesis.speak(utter);
      } catch {
        // Speech synthesis ignored if blocked
      }
    }
  }

  public resetPacenoteSpeech() {
    this.lastSpokenNoteId = -1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}
