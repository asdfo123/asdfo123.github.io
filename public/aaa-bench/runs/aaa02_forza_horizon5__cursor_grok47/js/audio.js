export function createAudio() {
  let ctx = null;
  let engine = null;
  let wind = null;
  let screech = null;
  let started = false;

  function unlock() {
    if (started) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    started = true;

    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    noise.start();

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    const master = ctx.createGain();
    master.gain.value = 0.22;
    gain.connect(master);
    master.connect(ctx.destination);
    osc.start();
    osc2.start();

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 700;
    const windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ctx.destination);

    const screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1600;
    screechFilter.Q.value = 3.2;
    const screechGain = ctx.createGain();
    screechGain.gain.value = 0;
    noise.connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(ctx.destination);

    engine = { osc, osc2, filter, gain };
    wind = windGain;
    screech = screechGain;
  }

  function blip(freq, dur, vol) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  return {
    unlock,
    countdown(n) {
      unlock();
      if (n > 0) blip(520 + (3 - n) * 40, 0.12, 0.05);
      else blip(740, 0.22, 0.07);
    },
    update(speed, throttle, slip, boost) {
      if (!engine || !ctx) return;
      const t = ctx.currentTime;
      const spd = Math.abs(speed);
      const rpm = 42 + spd * 1.55 + throttle * 38 + (boost ? 28 : 0);
      engine.osc.frequency.setTargetAtTime(rpm, t, 0.04);
      engine.osc2.frequency.setTargetAtTime(rpm * 0.5, t, 0.05);
      engine.filter.frequency.setTargetAtTime(380 + throttle * 1600 + spd * 9 + (boost ? 600 : 0), t, 0.05);
      engine.gain.gain.setTargetAtTime(0.05 + throttle * 0.09 + Math.min(0.06, spd * 0.001), t, 0.05);
      wind.gain.setTargetAtTime(Math.min(0.12, spd * 0.0016), t, 0.08);
      screech.gain.setTargetAtTime(Math.min(0.09, slip * 0.045), t, 0.04);
    },
  };
}
