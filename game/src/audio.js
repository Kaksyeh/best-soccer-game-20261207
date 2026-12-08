// Sunset Strikers — synthesized sound effects.
// Every sound is made with the Web Audio API in code: no audio files.
// The context is created on the first user gesture, so the page stays silent
// until the player interacts. M toggles mute.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const Ctor = window.AudioContext || window.webkitAudioContext;
        if (Ctor) this.ctx = new Ctor();
      } catch (e) {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (e) {
      // Sound is garnish; never break the game.
    }
  }

  _noise(dur, vol, filterFreq) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    try {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 1200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    } catch (e) {
      // Sound is garnish; never break the game.
    }
  }

  click() {
    this._tone(660, 0.06, 'triangle', 0.1);
  }

  kick() {
    this._tone(150, 0.1, 'sine', 0.35, 55);
    this._noise(0.06, 0.12, 500);
  }

  bounce() {
    this._tone(220, 0.05, 'sine', 0.08, 140);
  }

  whistle(times) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    for (let i = 0; i < (times || 1); i++) {
      setTimeout(() => this._tone(2350, 0.28, 'square', 0.06), i * 340);
    }
  }

  cheer() {
    this._noise(1.4, 0.3, 900);
    this._noise(1.1, 0.2, 1600);
  }

  horn() {
    this._tone(392, 0.7, 'sawtooth', 0.12);
    this._tone(494, 0.7, 'sawtooth', 0.1);
    this._tone(587, 0.7, 'sawtooth', 0.08);
  }
}
