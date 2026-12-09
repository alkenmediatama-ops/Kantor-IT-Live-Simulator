class OfficeAudioSynth {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delay = 0,
    slideToFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playFootstep() {
    this.playTone(135 + Math.random() * 25, 0.045, 'triangle', 0.025, 0, 75);
  }

  public playClockIn() {
    this.playTone(587.33, 0.11, 'sine', 0.09, 0);
    this.playTone(880, 0.18, 'sine', 0.09, 0.09);
  }

  public playClockOut() {
    this.playTone(783.99, 0.12, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.08, 0.1);
    this.playTone(523.25, 0.25, 'sine', 0.09, 0.2);
  }

  public playTileClick() {
    this.playTone(460, 0.055, 'triangle', 0.055, 0, 540);
  }

  public playTileSwap() {
    this.playTone(520, 0.07, 'sine', 0.06, 0, 660);
  }

  public playPuzzleSolved() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, 'triangle', 0.085, idx * 0.075);
    });
  }

  public playMoneyEarned() {
    this.playTone(987.77, 0.09, 'sine', 0.08, 0);
    this.playTone(1318.51, 0.22, 'sine', 0.095, 0.08);
    this.playTone(1567.98, 0.24, 'triangle', 0.06, 0.15);
  }

  public playUiSelect() {
    this.playTone(620, 0.05, 'sine', 0.04, 0);
  }
}

export const audioSynth = new OfficeAudioSynth();
