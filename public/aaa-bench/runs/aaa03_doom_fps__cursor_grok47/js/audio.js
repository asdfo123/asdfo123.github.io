// Procedural WebAudio. All synthesis starts on a user gesture (or a guarded autostart).
export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let ambient = null;
  let intensity = 0;
  let heartOn = false;
  let nextHeart = 0;
  let chainGain = null;
  let chainSrc = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch (e) {
      return null;
    }
    master = ctx.createGain();
    master.gain.value = 0.42;
    master.connect(ctx.destination);
    const n = Math.floor(ctx.sampleRate * 0.8);
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    startAmbient();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }

  function envGain(t, peak, attack, dur) {
    const g = ctx.createGain();
    g.connect(master);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    return g;
  }

  function noiseBurst(t, dur, peak, freq, type) {
    if (!ctx) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type || "lowpass";
    f.frequency.setValueAtTime(freq, t);
    if (type !== "highpass") f.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.18), t + dur);
    const g = envGain(t, peak, 0.005, dur);
    src.connect(f);
    f.connect(g);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function tone(t, freq, dur, peak, wave, slide) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    o.type = wave || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    const g = envGain(t, peak, 0.008, dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function startAmbient() {
    if (!ctx || ambient) return;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 180;
    filter.Q.value = 0.6;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.value = 0.08;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
    const a = ctx.createOscillator();
    const b = ctx.createOscillator();
    a.type = "sawtooth";
    b.type = "sawtooth";
    a.frequency.value = 46;
    b.frequency.value = 55;
    const ag = ctx.createGain();
    const bg = ctx.createGain();
    ag.gain.value = 0.03;
    bg.gain.value = 0.02;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 220;
    a.connect(ag);
    b.connect(bg);
    ag.connect(lp);
    bg.connect(lp);
    lp.connect(master);
    a.start();
    b.start();
    ambient = { g, a, b, lp };
  }

  function setIntensity(v) {
    intensity = v;
    if (!ambient || !ctx) return;
    ambient.a.frequency.setTargetAtTime(46 + v * 18, ctx.currentTime, 0.3);
    ambient.b.frequency.setTargetAtTime(55 + v * 30, ctx.currentTime, 0.3);
    ambient.g.gain.setTargetAtTime(0.08 + v * 0.06, ctx.currentTime, 0.4);
  }

  function shotgun() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.22, 0.55, 1400, "lowpass");
    tone(t, 110, 0.18, 0.28, "sine", 42);
    tone(t, 680, 0.05, 0.06, "square", 200);
  }

  function plasma() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(t, 880, 0.07, 0.08, "square", 220);
    tone(t, 1760, 0.05, 0.04, "sawtooth", 400);
  }

  function chaingun(on) {
    if (!ctx) return;
    if (on && !chainSrc) {
      chainSrc = ctx.createBufferSource();
      chainSrc.buffer = noiseBuf;
      chainSrc.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = 900;
      f.Q.value = 0.7;
      chainGain = ctx.createGain();
      chainGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      chainGain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.08);
      chainSrc.connect(f);
      f.connect(chainGain);
      chainGain.connect(master);
      chainSrc.start();
    } else if (!on && chainSrc) {
      const src = chainSrc;
      const g = chainGain;
      chainSrc = null;
      chainGain = null;
      g.gain.cancelScheduledValues(ctx.currentTime);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.06);
      src.stop(ctx.currentTime + 0.08);
    }
  }

  function rocket() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.35, 0.4, 500, "lowpass");
    tone(t, 180, 0.3, 0.18, "sawtooth", 60);
  }

  function explode() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.45, 0.6, 400, "lowpass");
    tone(t, 70, 0.4, 0.3, "sine", 32);
  }

  function fireball() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.18, 0.16, 900, "bandpass");
    tone(t, 240, 0.16, 0.08, "sawtooth", 90);
  }

  function hurt() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(t, 180, 0.14, 0.12, "sawtooth", 70);
    noiseBurst(t, 0.1, 0.12, 600, "highpass");
  }

  function dash() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.12, 0.16, 2000, "highpass");
    tone(t, 320, 0.1, 0.06, "sine", 90);
  }

  function jump() {
    if (!ctx) return;
    tone(ctx.currentTime, 420, 0.07, 0.04, "square", 180);
  }

  function glory() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.28, 0.4, 700, "lowpass");
    tone(t, 90, 0.25, 0.22, "sawtooth", 40);
    tone(t + 0.05, 520, 0.12, 0.08, "square", 140);
  }

  function roar() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(t, 78, 0.7, 0.22, "sawtooth", 36);
    noiseBurst(t, 0.55, 0.2, 500, "lowpass");
    tone(t + 0.1, 140, 0.4, 0.08, "square", 50);
  }

  function pickup() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(t, 660, 0.06, 0.06, "sine", 880);
    tone(t + 0.05, 990, 0.08, 0.05, "sine");
  }

  function dry() {
    if (!ctx) return;
    tone(ctx.currentTime, 140, 0.04, 0.05, "square");
  }

  function melee() {
    if (!ctx) return;
    const t = ctx.currentTime;
    noiseBurst(t, 0.09, 0.2, 400, "lowpass");
    tone(t, 100, 0.08, 0.1, "sine", 50);
  }

  function die() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(t, 160, 0.6, 0.2, "sawtooth", 40);
    noiseBurst(t, 0.4, 0.2, 300, "lowpass");
  }

  function win() {
    if (!ctx) return;
    const t = ctx.currentTime;
    tone(t, 220, 0.2, 0.1, "square", 440);
    tone(t + 0.16, 330, 0.3, 0.1, "square", 660);
    tone(t + 0.34, 520, 0.4, 0.08, "sine");
  }

  function down() {
    if (!ctx) return;
    tone(ctx.currentTime, 90, 0.35, 0.16, "sawtooth", 40);
  }

  function update() {
    if (!ctx || !heartOn) return;
    if (ctx.currentTime >= nextHeart) {
      tone(ctx.currentTime, 58, 0.09, 0.12, "sine", 40);
      nextHeart = ctx.currentTime + (intensity > 0.6 ? 0.38 : 0.55);
    }
  }

  return {
    start: ensure,
    shotgun, plasma, chaingun, rocket, explode, fireball, hurt, dash, jump,
    glory, roar, pickup, dry, melee, die, win, down,
    setIntensity,
    lowHealth(on) { heartOn = on; },
    update,
  };
}
