/**
 * VoltBrick Procedural Tactile Sound Engine (Web Audio API — zero external assets!)
 * Reproduces authentic ABS LEGO brick snaps, mechanical toggle switches,
 * electric burnout sizzles, mission success chimes, and live DC Rover motor hum.
 */

class VoltBrickSfxEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private motorOsc1: OscillatorNode | null = null;
  private motorOsc2: OscillatorNode | null = null;
  private motorGain: GainNode | null = null;
  private motorActive = false;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    if (!next) {
      this.setMotorHum(false);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  /** Hollow ABS plastic LEGO click/clack: two tight resonant bursts 17ms apart */
  public playLegoSnap(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const triggerHit = (offset: number, amp: number, f1: number, f2: number, dur: number) => {
      const t0 = now + offset;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, t0);
      master.gain.linearRampToValueAtTime(amp, t0 + 0.003);
      master.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      master.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(f1, t0);
      osc1.frequency.exponentialRampToValueAtTime(f1 * 0.72, t0 + dur);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(f2, t0);

      const g2 = ctx.createGain();
      g2.gain.value = 0.45;

      osc1.connect(master);
      osc2.connect(g2);
      g2.connect(master);

      osc1.start(t0);
      osc2.start(t0);
      osc1.stop(t0 + dur + 0.01);
      osc2.stop(t0 + dur + 0.01);
    };

    triggerHit(0.0, 0.22, 1650, 3200, 0.045);
    triggerHit(0.017, 0.34, 1180, 2650, 0.065);
  }

  /** Crisp mechanical toggle switch / rotate click */
  public playSwitchClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2400, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2800;
    filter.Q.value = 1.4;

    osc.connect(filter);
    filter.connect(gain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Soft modern UI tap */
  public playUiClick(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.045);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** Electric pop + short high-passed sizzle for LED burnout or short circuit */
  public playBurnSizzle(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Initial low pop
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.28, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    popGain.connect(ctx.destination);

    const popOsc = ctx.createOscillator();
    popOsc.type = 'sawtooth';
    popOsc.frequency.setValueAtTime(210, now);
    popOsc.frequency.exponentialRampToValueAtTime(65, now + 0.08);
    popOsc.connect(popGain);
    popOsc.start(now);
    popOsc.stop(now + 0.09);

    // Filtered noise crackle/sizzle
    const dur = 0.55;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const env = Math.exp((-i / ctx.sampleRate) * 4.5);
      const crackle = Math.random() > 0.95 ? 1.0 : 0.35;
      data[i] = (Math.random() * 2 - 1) * env * crackle;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3200;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.22;

    noise.connect(hp);
    hp.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
  }

  /** Warm ascending C-E-G-C major triad chime when a mission passes */
  public playSuccessChime(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.085;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      gain.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      osc.connect(gain);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
  }

  /** Continuous smooth miniature DC gear-motor hum for driving Rover Car */
  public setMotorHum(active: boolean, speedScale = 1): void {
    if (!active || !this.enabled) {
      if (this.motorActive && this.motorGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.motorGain.gain.cancelScheduledValues(now);
        this.motorGain.gain.setTargetAtTime(0.0001, now, 0.08);
        const o1 = this.motorOsc1;
        const o2 = this.motorOsc2;
        setTimeout(() => {
          try {
            o1?.stop();
            o2?.stop();
          } catch {
            // already stopped
          }
        }, 320);
        this.motorOsc1 = null;
        this.motorOsc2 = null;
        this.motorGain = null;
        this.motorActive = false;
      }
      return;
    }

    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const mult = Math.max(0.7, Math.min(1.35, speedScale));

    if (this.motorActive && this.motorOsc1 && this.motorOsc2) {
      this.motorOsc1.frequency.setTargetAtTime(150 * mult, now, 0.08);
      this.motorOsc2.frequency.setTargetAtTime(450 * mult, now, 0.08);
      return;
    }

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.22);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 820;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(120 * mult, now);
    osc1.frequency.linearRampToValueAtTime(150 * mult, now + 0.22);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(360 * mult, now);
    osc2.frequency.linearRampToValueAtTime(450 * mult, now + 0.22);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);

    this.motorOsc1 = osc1;
    this.motorOsc2 = osc2;
    this.motorGain = gain;
    this.motorActive = true;
  }
}

export const sfx = new VoltBrickSfxEngine();
