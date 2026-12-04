export class MotorAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  async unlock() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      const c = (this.ctx = new C());
      this.gain = c.createGain();
      this.gain.gain.value = this.muted ? 0 : 0.19;
      this.gain.connect(c.destination);
      const makeOsc = (type, vol) => {
        const o = c.createOscillator(),
          g = c.createGain();
        o.type = type;
        g.gain.value = vol;
        o.connect(g);
        o.start();
        return [o, g];
      };
      this.filter = c.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 400;
      this.filter.Q.value = 0.85;
      this.filter.connect(this.gain);
      [this.o, this.og] = makeOsc('sawtooth', 0.32);
      this.og.connect(this.filter);
      [this.sub, this.sg] = makeOsc('triangle', 0.58);
      this.sg.connect(this.filter);
      [this.harm, this.hg] = makeOsc('sawtooth', 0.08);
      this.hg.connect(this.filter);
      const noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      let data = noise.getChannelData(0),
        prev = 0;
      for (let i = 0; i < data.length; i++) {
        prev = prev * 0.52 + (Math.random() * 2 - 1) * 0.48;
        data[i] = prev;
      }
      this.noise = c.createBufferSource();
      this.noise.buffer = noise;
      this.noise.loop = true;
      this.noise.start();
      this.wind = c.createBiquadFilter();
      this.wind.type = 'bandpass';
      this.wind.frequency.value = 1100;
      this.wg = c.createGain();
      this.wg.gain.value = 0;
      this.noise.connect(this.wind).connect(this.wg).connect(this.gain);
      this.tires = c.createBiquadFilter();
      this.tires.type = 'bandpass';
      this.tires.Q.value = 2.5;
      this.tg = c.createGain();
      this.tg.gain.value = 0;
      this.noise.connect(this.tires).connect(this.tg).connect(this.gain);
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }
  setMuted(v) {
    this.muted = v;
    if (this.ctx) this.gain.gain.setTargetAtTime(v ? 0 : 0.19, this.ctx.currentTime, 0.035);
  }
  update(v, rpm, gas, slip, dirt, paused) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime;
    const freq = paused ? 30 : 26 + rpm * 104;
    this.o.frequency.setTargetAtTime(freq * 1.503, t, 0.033);
    this.harm.frequency.setTargetAtTime(freq * 3.02, t, 0.038);
    this.sub.frequency.setTargetAtTime(freq * 0.751, t, 0.04);
    this.filter.frequency.setTargetAtTime(paused ? 90 : 190 + rpm * 1000 + (gas ? 400 : 0), t, 0.06);
    this.og.gain.setTargetAtTime(paused ? 0.04 : gas ? 0.35 : 0.18, t, 0.06);
    this.wg.gain.setTargetAtTime(paused ? 0 : 0.014 + v * 0.006 + dirt * 0.35, t, 0.08);
    this.tires.frequency.setTargetAtTime(dirt ? 510 : 1550 + slip * 550, t, 0.09);
    this.tg.gain.setTargetAtTime(paused ? 0 : dirt * 0.43 + Math.max(0, slip - 0.42) * 0.6, t, 0.06);
  }
  play(name) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = c.currentTime;
    const tone = (freq, at, dur, level, type = 'sine', to = freq) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, at);
      o.frequency.exponentialRampToValueAtTime(to, at + dur);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(level, at + 0.009);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g).connect(this.gain);
      o.start(at);
      o.stop(at + dur + 0.01);
    };
    if (name === 'gate' || name === 'pass') {
      tone(name === 'gate' ? 570 : 840, t, 0.09, 0.18);
      tone(name === 'gate' ? 855 : 1070, t + 0.065, 0.16, 0.17);
    }
    if (name === 'bump' || name === 'shift')
      tone(name === 'bump' ? 110 : 95, t, 0.115, name === 'bump' ? 0.65 : 0.28, 'triangle', 33);
    if (name === 'finish') {
      [440, 554, 659, 880].forEach((f, i) => tone(f, t + i * 0.1, 0.3, 0.24));
    }
  }
}
