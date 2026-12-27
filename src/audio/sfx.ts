class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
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
