// Procedural Web Audio synthesis — everything starts on first user gesture.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.master = null;
  }
  init() {
    if (this.ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.ready = true;

    // --- Engine: two detuned saw oscillators through lowpass + subtle noise ---
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    const engineFilter = this.ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    this.engineOsc1 = this.ctx.createOscillator(); this.engineOsc1.type = 'sawtooth'; this.engineOsc1.frequency.value = 60;
    this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square'; this.engineOsc2.frequency.value = 61;
    const o2g = this.ctx.createGain(); o2g.gain.value = 0.35;
    this.engineOsc1.connect(this.engineGain); this.engineOsc2.connect(o2g); o2g.connect(this.engineGain);
    this.engineGain.connect(engineFilter); engineFilter.connect(this.master);
    this.engineFilter = engineFilter;
    this.engineOsc1.start(); this.engineOsc2.start();

    // --- Wind / road noise ---
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const dat = buf.getChannelData(0);
    for (let i = 0; i < dat.length; i++) dat[i] = (Math.random() * 2 - 1) * 0.5;
    this.noiseBuf = buf;
    this.windSrc = this.ctx.createBufferSource(); this.windSrc.buffer = buf; this.windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter(); this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 600; this.windFilter.Q.value = 0.7;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0.0;
    this.windSrc.connect(this.windFilter); this.windFilter.connect(this.windGain); this.windGain.connect(this.master);
    this.windSrc.start();

    // --- Tire squeal (bandpassed noise, gated) ---
    this.squealSrc = this.ctx.createBufferSource(); this.squealSrc.buffer = buf; this.squealSrc.loop = true;
    this.squealFilter = this.ctx.createBiquadFilter(); this.squealFilter.type = 'bandpass'; this.squealFilter.frequency.value = 2200; this.squealFilter.Q.value = 6;
    this.squealGain = this.ctx.createGain(); this.squealGain.gain.value = 0.0;
    this.squealSrc.connect(this.squealFilter); this.squealFilter.connect(this.squealGain); this.squealGain.connect(this.master);
    this.squealSrc.start();

    // --- Ambient desert bed (very quiet filtered noise) ---
    this.ambSrc = this.ctx.createBufferSource(); this.ambSrc.buffer = buf; this.ambSrc.loop = true;
    this.ambFilter = this.ctx.createBiquadFilter(); this.ambFilter.type = 'lowpass'; this.ambFilter.frequency.value = 400;
    this.ambGain = this.ctx.createGain(); this.ambGain.gain.value = 0.06;
    this.ambSrc.connect(this.ambFilter); this.ambFilter.connect(this.ambGain); this.ambGain.connect(this.master);
    this.ambSrc.start();
  }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  // speed01 0..1, throttle, drift amount, boosting, offroad
  update(speed01, throttle, drift, boosting, offroad) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const rpm = 55 + speed01 * 170 + throttle * 25;
    this.engineOsc1.frequency.setTargetAtTime(rpm, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.01, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speed01 * 1600 + throttle * 400, t, 0.08);
    const eg = 0.05 + throttle * 0.10 + speed01 * 0.06 + (boosting ? 0.05 : 0);
    this.engineGain.gain.setTargetAtTime(eg, t, 0.08);
    this.windGain.gain.setTargetAtTime(0.015 + speed01 * 0.09 + (offroad ? 0.05 : 0), t, 0.1);
    this.windFilter.frequency.setTargetAtTime(400 + speed01 * 900, t, 0.1);
    this.squealGain.gain.setTargetAtTime(drift > 0.4 ? Math.min(0.12, (drift - 0.4) * 0.28) : 0, t, 0.04);
  }

  blip(freq = 660, dur = 0.08, type = 'square', vol = 0.18, slide = 0) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  chime() { this.blip(880, 0.12, 'sine', 0.2); setTimeout(() => this.blip(1320, 0.18, 'sine', 0.18), 70); }
  countdown(final = false) { this.blip(final ? 990 : 440, final ? 0.3 : 0.12, 'square', 0.2); }
  crash() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.4);
  }
  boost() { this.blip(180, 0.4, 'sawtooth', 0.1, 500); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'triangle', 0.2), i * 110));
  }
  fail() { [400, 330, 260, 180].forEach((f, i) => setTimeout(() => this.blip(f, 0.3, 'sawtooth', 0.16), i * 130)); }
}
