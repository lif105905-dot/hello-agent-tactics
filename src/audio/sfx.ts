export type BgmMode = 'calm' | 'combat';

const CALM_BASS = [130.81, 110.0, 87.31, 98.0]; // C3 -> A2 -> F2 -> G2
const CALM_MELODY: (number | null)[] = [
  523.25, 659.25, 783.99, null, 659.25, 587.33, 523.25, null,
  440.0, 523.25, 659.25, null, 587.33, 523.25, 440.0, null,
  349.23, 440.0, 523.25, 659.25, 587.33, null, 523.25, null,
  392.0, 493.88, 587.33, 783.99, 659.25, 587.33, 523.25, null,
];

const COMBAT_BASS = [130.81, 130.81, 146.83, 146.83, 164.81, 164.81, 196.0, 146.83];
const COMBAT_MELODY: (number | null)[] = [
  523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 523.25,
  587.33, 698.46, 880.0, 698.46, 1046.5, 880.0, 698.46, 587.33,
  659.25, 783.99, 987.77, 783.99, 1046.5, 987.77, 783.99, 659.25,
  783.99, 659.25, 587.33, 659.25, 783.99, 880.0, 783.99, null,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmMode: BgmMode = 'calm';
  private unlocked = false;
  public muted = false;
  public bgmMuted = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopBgmLoop();
        } else if (this.unlocked && !this.bgmMuted) {
          this.startBgmLoop();
        }
      });
    }
  }

  private createOrGetCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.bgmGain && this.ctx) {
      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.setValueAtTime(this.bgmMuted ? 0.0001 : 0.72, this.ctx.currentTime);
      this.bgmGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    return this.createOrGetCtx();
  }

  unlock() {
    this.unlocked = true;
    const ctx = this.createOrGetCtx();
    if (!ctx) return;
    if (!this.bgmMuted && typeof document !== 'undefined' && !document.hidden) {
      this.startBgmLoop();
    }
  }

  setBgmMode(mode: BgmMode) {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    this.bgmStep = 0;
    if (this.bgmTimer !== null) {
      this.stopBgmLoop();
      if (this.unlocked && !this.bgmMuted) {
        this.startBgmLoop();
      }
    }
  }

  setBgmMuted(muted: boolean) {
    this.bgmMuted = muted;
    if (this.ctx && this.bgmGain) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(muted ? 0.0001 : 0.72, now, 0.04);
    }
    if (muted) {
      this.stopBgmLoop();
    } else if (this.unlocked) {
      this.startBgmLoop();
    }
  }

  private startBgmLoop() {
    if (this.bgmTimer !== null || this.bgmMuted || typeof window === 'undefined') return;
    const stepMs = this.bgmMode === 'combat' ? 235 : 310;
    this.playBgmTick();
    this.bgmTimer = window.setInterval(() => this.playBgmTick(), stepMs);
  }

  private stopBgmLoop() {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private bgmVoice(
    freq: number,
    dur: number,
    type: OscillatorType,
    peakGain: number,
    cutoffHz: number,
    attackSec = 0.02,
  ) {
    if (this.bgmMuted) return;
    const ctx = this.createOrGetCtx();
    if (!ctx || !this.bgmGain || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peakGain, now + attackSec);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.bgmGain);

    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  private playBgmTick() {
    if (this.bgmMuted) return;
    const step = this.bgmStep;
    this.bgmStep = (this.bgmStep + 1) % 32;

    if (this.bgmMode === 'combat') {
      const note = COMBAT_MELODY[step];
      if (note) {
        this.bgmVoice(note, 0.21, 'triangle', 0.038, 2100, 0.012);
      }
      if (step % 4 === 0) {
        const bass = COMBAT_BASS[Math.floor(step / 4) % COMBAT_BASS.length];
        this.bgmVoice(bass, 0.42, 'triangle', 0.042, 460, 0.015);
      } else if (step % 2 === 1) {
        // Light percussive pulse
        this.bgmVoice(1960, 0.035, 'sine', 0.009, 3200, 0.003);
      }
    } else {
      const note = CALM_MELODY[step];
      if (note) {
        this.bgmVoice(note, 0.44, 'triangle', 0.034, 1350, 0.02);
      }
      if (step % 8 === 0) {
        const bass = CALM_BASS[Math.floor(step / 8) % CALM_BASS.length];
        this.bgmVoice(bass, 1.35, 'sine', 0.032, 420, 0.08);
        // Warm sunlit fifth pad
        this.bgmVoice(bass * 1.5, 1.15, 'sine', 0.016, 750, 0.1);
      }
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'triangle', gainVal = 0.08, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playBuy() {
    this.tone(520, 0.08, 'triangle', 0.07);
    this.tone(740, 0.09, 'sine', 0.06, 0.04);
  }

  playRoll() {
    this.tone(360, 0.06, 'sine', 0.05);
    this.tone(440, 0.07, 'sine', 0.05, 0.04);
  }

  playPlace() {
    this.tone(290, 0.07, 'triangle', 0.06);
  }

  playBusWire() {
    this.tone(660, 0.09, 'sine', 0.05);
    this.tone(990, 0.12, 'sine', 0.05, 0.05);
  }

  playCraft() {
    this.tone(440, 0.1, 'triangle', 0.07);
    this.tone(660, 0.12, 'triangle', 0.08, 0.06);
    this.tone(880, 0.18, 'sine', 0.08, 0.12);
  }

  playStarUp(star: 2 | 3) {
    const notes = star === 3 ? [523, 659, 784, 1046, 1318] : [440, 554, 659, 880];
    notes.forEach((n, idx) => this.tone(n, 0.16, 'triangle', 0.09, idx * 0.065));
  }

  playStartBattle() {
    this.tone(260, 0.14, 'sawtooth', 0.05);
    this.tone(390, 0.2, 'triangle', 0.07, 0.09);
  }

  playSkill() {
    this.tone(720, 0.08, 'sine', 0.04);
  }

  playVictory() {
    [523, 659, 784, 1046].forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.08, i * 0.09));
  }

  playDefeat() {
    [340, 290, 230].forEach((n, i) => this.tone(n, 0.24, 'sawtooth', 0.05, i * 0.12));
  }
}

export const sfx = new SoundEngine();
