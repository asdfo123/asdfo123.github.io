/** Procedural Web Audio: forest bed plus combat one-shots. Starts on gesture. */

export function createAudio() {
  let ctx = null;
  let master = null;
  let started = false;
  let noiseBuf = null;

  function allowed() {
    const u = navigator.userActivation;
    if (!u) return true;
    return u.isActive || u.hasBeenActive;
  }

  function ensure() {
    if (!allowed()) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.8;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 20;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.004;
      comp.release.value = 0.18;
      master.connect(comp);
      comp.connect(ctx.destination);
      const len = ctx.sampleRate * 1.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.96 + white * 0.04;
        data[i] = last * 3.2;
      }
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function envGain(duration, peak, attack = 0.01) {
    const g = ctx.createGain();
    g.connect(master);
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    return g;
  }

  function tone(freq, dur, type, peak, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, ctx.currentTime);
    o.connect(g);
    g.connect(dest || master);
    o.start();
    o.stop(ctx.currentTime + dur);
    return o;
  }

  function noiseBurst(dur, peak, freq, q = 0.8) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = envGain(dur, peak, 0.008);
    src.connect(filter);
    filter.connect(g);
    src.start();
    src.stop(ctx.currentTime + dur + 0.02);
  }

  function startAmbience() {
    if (!ensure() || started) return;
    started = true;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0.22;
    src.connect(lp);
    lp.connect(g);
    g.connect(master);
    src.start();

    const bed = ctx.createOscillator();
    bed.type = "sine";
    bed.frequency.value = 73;
    const bedG = ctx.createGain();
    bedG.gain.value = 0.018;
    bed.connect(bedG);
    bedG.connect(master);
    bed.start();

    const fifth = ctx.createOscillator();
    fifth.type = "triangle";
    fifth.frequency.value = 110;
    const fG = ctx.createGain();
    fG.gain.value = 0.008;
    fifth.connect(fG);
    fG.connect(master);
    fifth.start();
  }

  function whoosh() {
    if (!ensure()) return;
    noiseBurst(0.18, 0.18, 900, 0.6);
  }

  function hit(heavy) {
    if (!ensure()) return;
    noiseBurst(heavy ? 0.22 : 0.09, heavy ? 0.45 : 0.28, heavy ? 240 : 680, heavy ? 0.5 : 1.4);
    const g = envGain(heavy ? 0.28 : 0.12, heavy ? 0.28 : 0.16, 0.004);
    const o = ctx.createOscillator();
    o.type = heavy ? "triangle" : "square";
    o.frequency.setValueAtTime(heavy ? 140 : 320, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(heavy ? 48 : 120, ctx.currentTime + (heavy ? 0.22 : 0.08));
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + 0.3);
    const ping = ctx.createOscillator();
    ping.type = "sine";
    ping.frequency.value = heavy ? 540 : 880;
    const pg = envGain(0.08, heavy ? 0.08 : 0.05, 0.002);
    ping.connect(pg);
    ping.start();
    ping.stop(ctx.currentTime + 0.1);
  }

  function slam() {
    if (!ensure()) return;
    noiseBurst(0.4, 0.5, 120, 0.4);
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(90, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(32, ctx.currentTime + 0.35);
    const g = envGain(0.4, 0.4, 0.01);
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + 0.42);
  }

  function roar() {
    if (!ensure()) return;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(78, ctx.currentTime);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 14;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 12;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const g = envGain(0.7, 0.16, 0.05);
    o.connect(filter);
    filter.connect(g);
    o.start();
    lfo.start();
    o.stop(ctx.currentTime + 0.72);
    lfo.stop(ctx.currentTime + 0.72);
  }

  function dodge() {
    if (!ensure()) return;
    noiseBurst(0.14, 0.14, 1400, 0.7);
  }

  function heal() {
    if (!ensure()) return;
    [523, 784, 1046].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      const g = envGain(0.35, 0.06, 0.02 + i * 0.03);
      o.connect(g);
      o.start(ctx.currentTime + i * 0.05);
      o.stop(ctx.currentTime + 0.4);
    });
  }

  function spell() {
    if (!ensure()) return;
    [660, 880, 1174, 1568].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      const g = envGain(0.45, 0.05, 0.01);
      o.connect(g);
      o.start(ctx.currentTime + i * 0.06);
      o.stop(ctx.currentTime + 0.55);
    });
    noiseBurst(0.3, 0.08, 2000, 2);
  }

  function hurt() {
    if (!ensure()) return;
    noiseBurst(0.18, 0.3, 200, 0.6);
    tone(96, 0.2, "triangle", 0.12);
  }

  function foot() {
    if (!ensure()) return;
    noiseBurst(0.05, 0.06, 180, 0.8);
  }

  function victory() {
    if (!ensure()) return;
    [392, 494, 587, 784].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = f;
      const g = envGain(0.6, 0.07, 0.02);
      o.connect(g);
      o.start(ctx.currentTime + i * 0.14);
      o.stop(ctx.currentTime + 0.9);
    });
  }

  function defeat() {
    if (!ensure()) return;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(180, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.8);
    const g = envGain(0.9, 0.12, 0.02);
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + 0.9);
  }

  function tell() {
    if (!ensure()) return;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(220, ctx.currentTime);
    o.frequency.linearRampToValueAtTime(140, ctx.currentTime + 0.25);
    const g = envGain(0.28, 0.04, 0.02);
    o.connect(g);
    o.start();
    o.stop(ctx.currentTime + 0.3);
  }

  return {
    resume() {
      startAmbience();
    },
    whoosh,
    hit,
    slam,
    roar,
    dodge,
    heal,
    spell,
    hurt,
    foot,
    victory,
    defeat,
    tell,
  };
}
