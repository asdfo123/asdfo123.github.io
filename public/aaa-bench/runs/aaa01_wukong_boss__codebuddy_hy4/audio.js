// Procedural Web Audio SFX + ambience, all synthesized on user gesture (no files).
export class Audio {
  constructor() {
    this.ctx = null; this.master = null; this.ready = false; this.ambientNodes = [];
    this.noiseBuf = null;
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // white noise buffer (reused)
    const len = this.ctx.sampleRate * 2;
    const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = b;
    this.ready = true;
    this.startAmbience();
  }
  get t() { return this.ctx.currentTime; }

  _env(node, t, a, d, peak = 1) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    node.connect(g); g.connect(this.master);
    return g;
  }
  _tone(freq, t, a, d, type = 'sine', peak = 0.3, slideTo = null) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + a + d);
    this._env(o, t, a, d, peak);
    o.start(t); o.stop(t + a + d + 0.05);
    return o;
  }
  _noise(t, a, d, peak = 0.3, filterType = 'bandpass', freq = 1200, q = 1, sweepTo = null) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = filterType; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, sweepTo), t + a + d);
    s.connect(f);
    this._env(f, t, a, d, peak);
    s.start(t); s.stop(t + a + d + 0.05);
  }

  startAmbience() {
    if (!this.ready) return;
    // low forest drone (two detuned oscs) + gentle wind noise through lowpass LFO
    const t = this.t;
    const bus = this.ctx.createGain(); bus.gain.value = 0.16; bus.connect(this.master);
    const o1 = this.ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
    const o2 = this.ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 55.4;
    const o3 = this.ctx.createOscillator(); o3.type = 'triangle'; o3.frequency.value = 82.5;
    o1.connect(bus); o2.connect(bus); o3.connect(bus);
    o1.start(); o2.start(); o3.start();
    const wind = this.ctx.createBufferSource(); wind.buffer = this.noiseBuf; wind.loop = true;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.6;
    const wg = this.ctx.createGain(); wg.gain.value = 0.05;
    wind.connect(lp); lp.connect(wg); wg.connect(this.master);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.13;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = 180;
    lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    wind.start();
    this.ambientNodes = [o1, o2, o3, wind, lfo];
  }

  whoosh(heavy = false) {
    if (!this.ready) return;
    const t = this.t;
    this._noise(t, 0.01, heavy ? 0.32 : 0.18, heavy ? 0.3 : 0.2, 'bandpass', heavy ? 500 : 1400, 1.2, heavy ? 160 : 5000);
    this._tone(heavy ? 180 : 320, t, 0.01, heavy ? 0.3 : 0.16, 'sawtooth', 0.06, heavy ? 70 : 180);
  }
  impact(heavy = false) {
    if (!this.ready) return;
    const t = this.t;
    // low thud
    this._tone(heavy ? 90 : 130, t, 0.005, heavy ? 0.35 : 0.2, 'sine', heavy ? 0.6 : 0.4, 40);
    this._tone(heavy ? 140 : 200, t + 0.005, 0.005, 0.12, 'square', 0.15, 60);
    // metallic crack + spark sizzle
    this._noise(t, 0.002, heavy ? 0.4 : 0.22, heavy ? 0.4 : 0.28, 'highpass', heavy ? 2200 : 3200, 0.7);
    if (heavy) this._tone(760, t, 0.003, 0.25, 'triangle', 0.12, 300);
  }
  dodge() {
    if (!this.ready) return;
    const t = this.t;
    this._noise(t, 0.005, 0.24, 0.22, 'bandpass', 900, 0.8, 2600);
    this._tone(420, t, 0.005, 0.2, 'sine', 0.08, 900);
  }
  hurt() {
    if (!this.ready) return;
    const t = this.t;
    this._tone(160, t, 0.005, 0.3, 'sawtooth', 0.35, 70);
    this._noise(t, 0.002, 0.25, 0.3, 'lowpass', 700, 0.6);
  }
  bossRoar() {
    if (!this.ready) return;
    const t = this.t;
    this._tone(70, t, 0.08, 1.2, 'sawtooth', 0.5, 48);
    this._tone(105, t + 0.02, 0.1, 1.1, 'square', 0.2, 60);
    this._noise(t, 0.1, 1.1, 0.28, 'bandpass', 300, 0.4, 140);
  }
  bossSlam() {
    if (!this.ready) return;
    const t = this.t;
    this._tone(60, t, 0.005, 0.55, 'sine', 0.7, 30);
    this._noise(t, 0.005, 0.5, 0.45, 'lowpass', 500, 0.5, 150);
    this._tone(220, t, 0.005, 0.2, 'triangle', 0.1, 80);
  }
  sparkle() {
    if (!this.ready) return;
    const t = this.t;
    for (let i = 0; i < 5; i++) this._tone(1400 + Math.random() * 2200, t + i * 0.02, 0.005, 0.12, 'sine', 0.05);
  }
  enrage() {
    if (!this.ready) return;
    const t = this.t;
    this._tone(110, t, 0.2, 1.4, 'sawtooth', 0.3, 220);
    this._noise(t, 0.15, 1.2, 0.2, 'bandpass', 400, 0.5, 1800);
    this.bossRoar();
  }
  victory() {
    if (!this.ready) return;
    const t = this.t, notes = [392, 523, 659, 784];
    notes.forEach((n, i) => this._tone(n, t + i * 0.13, 0.02, 0.6, 'triangle', 0.18));
  }
  defeat() {
    if (!this.ready) return;
    const t = this.t, notes = [330, 262, 196, 147];
    notes.forEach((n, i) => this._tone(n, t + i * 0.16, 0.02, 0.55, 'sine', 0.2));
  }
}
