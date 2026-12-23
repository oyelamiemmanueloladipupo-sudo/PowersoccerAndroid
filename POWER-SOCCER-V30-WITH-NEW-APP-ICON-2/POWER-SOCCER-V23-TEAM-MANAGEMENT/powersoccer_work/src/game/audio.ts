class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AC =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        const resumePromise = this.ctx.resume();
        if (resumePromise && typeof resumePromise.catch === 'function') {
          resumePromise.catch(() => {});
        }
      }
      return this.ctx;
    } catch {
      this.ctx = null;
      return null;
    }
  }

  private safeRun(fn: (ctx: AudioContext) => void) {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      fn(ctx);
    } catch {
      // Ignore audio playback errors in restricted/sandboxed browsers
    }
  }

  private makeNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  public playClick() {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.055);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    });
  }

  public playCoin() {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      [880, 1320].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.075);
        gain.gain.setValueAtTime(0.001, now + i * 0.075);
        gain.gain.linearRampToValueAtTime(0.12, now + i * 0.075 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.25);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.075);
        osc.stop(now + i * 0.075 + 0.27);
      });
    });
  }

  public playKick(power = 0.6) {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const startFreq = 135 + power * 60;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      gain.gain.setValueAtTime(0.22 + power * 0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);

      // Subtle leather thwack
      const noise = ctx.createBufferSource();
      noise.buffer = this.makeNoiseBuffer(ctx, 0.07);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(900 + power * 600, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.14 + power * 0.12, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      noise.connect(filter).connect(ng).connect(ctx.destination);
      noise.start(now);
    });
  }

  public playFireWhoosh() {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = this.makeNoiseBuffer(ctx, 0.9);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(1400, now + 0.28);
      filter.frequency.exponentialRampToValueAtTime(360, now + 0.85);
      filter.Q.value = 1.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.88);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
    });
  }

  public playWhistle(pattern: 'short' | 'double' | 'fulltime' = 'short') {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      const blasts =
        pattern === 'short'
          ? [{ t: 0, d: 0.22 }]
          : pattern === 'double'
            ? [{ t: 0, d: 0.18 }, { t: 0.26, d: 0.25 }]
            : [{ t: 0, d: 0.2 }, { t: 0.26, d: 0.2 }, { t: 0.54, d: 0.6 }];

      blasts.forEach(({ t, d }) => {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(2750, now + t);
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(34, now + t);
        lfoGain.gain.setValueAtTime(160, now + t);

        lfo.connect(lfoGain).connect(osc.frequency);
        gain.gain.setValueAtTime(0.001, now + t);
        gain.gain.linearRampToValueAtTime(0.11, now + t + 0.02);
        gain.gain.setValueAtTime(0.1, now + t + d - 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);

        osc.connect(gain).connect(ctx.destination);
        osc.start(now + t);
        lfo.start(now + t);
        osc.stop(now + t + d + 0.02);
        lfo.stop(now + t + d + 0.02);
      });
    });
  }

  public playCrowdRoar(durationSec = 1.8, volume = 0.18) {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = this.makeNoiseBuffer(ctx, durationSec);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.linearRampToValueAtTime(980, now + 0.35);
      filter.frequency.linearRampToValueAtTime(640, now + durationSec);
      filter.Q.value = 0.7;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.25);
      gain.gain.setValueAtTime(volume * 0.9, now + durationSec * 0.55);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(now);
    });
  }

  public playPostClang() {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      [320, 610, 990].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.08 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.36);
      });
    });
  }

  public playCardSting(isRed: boolean) {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      const notes = isRed ? [220, 196, 146] : [440, 392];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + i * 0.14);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1100;
        gain.gain.setValueAtTime(0.08, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.25);
        osc.connect(filter).connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.27);
      });
    });
  }

  public playTrophyFanfare() {
    this.safeRun((ctx) => {
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.12);
        gain.gain.setValueAtTime(0.001, now + i * 0.12);
        gain.gain.linearRampToValueAtTime(0.12, now + i * 0.12 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.9);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.92);
      });
      this.playCrowdRoar(2.6, 0.22);
    });
  }
}

export const soundEngine = new SoundEngine();
