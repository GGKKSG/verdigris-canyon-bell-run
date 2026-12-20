// Synthesised sound: a puttering radial engine, wind over the canopy,
// a bronze bell for each gate, and the stall horn. No audio files.

export class SoundDeck {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: sawtooth through a low-pass, pitch follows the throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();

    // Wind: filtered noise, louder with airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = buffer;
    this.wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.0;
    this.wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.wind.start();
  }

  update(flight, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = flying && !this.muted;
    this.engineOsc.frequency.setTargetAtTime(52 + flight.throttle * 88, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + flight.throttle * 640, t, 0.1);
    this.engineGain.gain.setTargetAtTime(on ? 0.05 + flight.throttle * 0.075 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(on ? Math.min(0.14, flight.speed / 700) : 0, t, 0.15);
    this.windFilter.frequency.setTargetAtTime(480 + flight.speed * 9, t, 0.2);
  }

  bell(step = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const base = 523.25 * Math.pow(2, step / 12);
    for (const [mult, gain] of [[1, 0.22], [2.76, 0.1], [5.4, 0.04]]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = base * mult;
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
      osc.connect(g).connect(this.master);
      osc.start();
      osc.stop(ctx.currentTime + 1.7);
    }
  }

  thud() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(90, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.35);
    g.gain.setValueAtTime(0.4, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.connect(g).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  }

  horn() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 392;
    g.gain.setValueAtTime(0.045, ctx.currentTime);
    g.gain.setValueAtTime(0.045, ctx.currentTime + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.2);
    osc.connect(g).connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  }
}
