const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0, // A6
];

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled: boolean;
  private lastCollideAt = 0;

  constructor(enabled = true) {
    this.enabled = enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playDrop(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.048);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.052);
  }

  public playCollide(intensity: number, level: number): void {
    if (!this.enabled) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCollideAt < 50) return;
    const clampedIntensity = Math.min(1, Math.max(0, intensity));
    if (clampedIntensity < 0.08) return;
    this.lastCollideAt = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    const baseFreq = Math.max(72, 190 - level * 20);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.15, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.045);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(260 + clampedIntensity * 220, now);
    filter.Q.setValueAtTime(1.1, now);

    const peakGain = 0.03 + clampedIntensity * 0.11;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playMerge(level: number, combo: number): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // 1. Juicy elastic pop
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    const popStart = 210 + level * 24;
    popOsc.type = 'sine';
    popOsc.frequency.setValueAtTime(popStart, now);
    popOsc.frequency.exponentialRampToValueAtTime(popStart * 2.15, now + 0.065);

    popGain.gain.setValueAtTime(0.001, now);
    popGain.gain.linearRampToValueAtTime(0.16, now + 0.008);
    popGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

    popOsc.connect(popGain);
    popGain.connect(ctx.destination);
    popOsc.start(now);
    popOsc.stop(now + 0.09);

    // 2. Pentatonic bell harmonic climbing up with combo
    const noteIdx = Math.min(
      PENTATONIC_HZ.length - 1,
      Math.max(0, level + Math.max(0, combo - 1))
    );
    const freq = PENTATONIC_HZ[noteIdx];

    const bellOsc = ctx.createOscillator();
    const overtoneOsc = ctx.createOscillator();
    const bellGain = ctx.createGain();
    const overtoneGain = ctx.createGain();

    bellOsc.type = 'triangle';
    bellOsc.frequency.setValueAtTime(freq, now + 0.012);

    overtoneOsc.type = 'sine';
    overtoneOsc.frequency.setValueAtTime(freq * 2, now + 0.012);

    bellGain.gain.setValueAtTime(0.0008, now + 0.012);
    bellGain.gain.linearRampToValueAtTime(0.13, now + 0.022);
    bellGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

    overtoneGain.gain.setValueAtTime(0.0008, now + 0.012);
    overtoneGain.gain.linearRampToValueAtTime(0.045, now + 0.022);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

    bellOsc.connect(bellGain);
    bellGain.connect(ctx.destination);
    overtoneOsc.connect(overtoneGain);
    overtoneGain.connect(ctx.destination);

    bellOsc.start(now + 0.012);
    bellOsc.stop(now + 0.3);
    overtoneOsc.start(now + 0.012);
    overtoneOsc.stop(now + 0.18);
  }

  public playHelicopterUnlock(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Stylish 3-note OP-1 synthesizer chord (F4, A4, C5 -> bright lush fifth/major)
    const chord = [349.23, 440.0, 523.25];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.72);
    filter.connect(ctx.destination);

    chord.forEach((freq, idx) => {
      const start = now + idx * 0.055;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const gain = ctx.createGain();

      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(freq, start);

      oscB.type = 'sawtooth';
      oscB.frequency.setValueAtTime(freq * 1.004, start);

      const sawGain = ctx.createGain();
      sawGain.gain.setValueAtTime(0.28, start);

      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(0.095, start + 0.028);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.68);

      oscA.connect(gain);
      oscB.connect(sawGain);
      sawGain.connect(gain);
      gain.connect(filter);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + 0.72);
      oscB.stop(start + 0.72);
    });
  }

  public playPs5Unlock(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Triumphant 4-note OP-1 arpeggio + warm fifth shimmer for PS5 unlock
    const notes = [392.0, 493.88, 587.33, 783.99];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.92);
    filter.connect(ctx.destination);

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.06;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const gain = ctx.createGain();

      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(freq, start);

      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(freq * 1.5, start);

      const shimmerGain = ctx.createGain();
      shimmerGain.gain.setValueAtTime(0.24, start);

      gain.gain.setValueAtTime(0.0008, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.86);

      oscA.connect(gain);
      oscB.connect(shimmerGain);
      shimmerGain.connect(gain);
      gain.connect(filter);

      oscA.start(start);
      oscB.start(start);
      oscA.stop(start + 0.9);
      oscB.stop(start + 0.9);
    });
  }

  public playDoubleHeliSalute(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Bright celebratory arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.13, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });

    // Soft celebratory noise burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.32));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1800, now + 0.06);
    bandpass.Q.setValueAtTime(0.9, now + 0.06);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now + 0.06);
    nGain.gain.linearRampToValueAtTime(0.08, now + 0.09);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.3);

    noise.connect(bandpass);
    bandpass.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now + 0.06);
    noise.stop(now + 0.32);
  }

  public playShake(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.13);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playUiClick(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(1900, now);
    osc.frequency.exponentialRampToValueAtTime(750, now + 0.012);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.012);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.014);
  }

  public playDangerTick(urgency: number): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(2, Math.round(urgency)));
    const freq = clamped === 0 ? 660 : clamped === 1 ? 820 : 1046;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const gain = ctx.createGain();

    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(freq, now);
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq * 1.5, now);

    const triGain = ctx.createGain();
    triGain.gain.setValueAtTime(0.25, now);

    const peak = 0.055 + clamped * 0.018;
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.042);

    oscA.connect(gain);
    oscB.connect(triGain);
    triGain.connect(gain);
    gain.connect(ctx.destination);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + 0.048);
    oscB.stop(now + 0.048);
  }

  public destroy(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
