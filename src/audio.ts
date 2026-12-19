/** Tiny synthesized sound effects. Created on the first tap; muting silences everything. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  muted: boolean;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.5;
      this.out.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx && this.out) this.out.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.3, delay = 0, slide = 1): void {
    if (!this.ctx || !this.out || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  tap(): void {
    this.tone(520, 0.07, 'triangle', 0.25);
  }
  sizzle(): void {
    this.tone(200, 0.18, 'sawtooth', 0.06, 0, 0.6);
  }
  ready(): void {
    this.tone(880, 0.12, 'sine', 0.2);
    this.tone(1320, 0.16, 'sine', 0.15, 0.08);
  }
  cash(): void {
    this.tone(1046, 0.08, 'square', 0.12);
    this.tone(1568, 0.14, 'square', 0.1, 0.07);
  }
  burnt(): void {
    this.tone(160, 0.35, 'sawtooth', 0.15, 0, 0.5);
  }
  walk(): void {
    this.tone(330, 0.2, 'triangle', 0.15, 0, 0.7);
  }
  nope(): void {
    this.tone(180, 0.1, 'square', 0.1);
  }
  fanfare(): void {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.2, i * 0.11));
  }
}
