// audio.js — fully procedural Web Audio SFX / ambience, started on first user gesture.
export function createAudio() {
  let ctx = null, master = null, started = false;
  let windGain = null, windFilter = null;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
  }

  // generic noise buffer (cached)
  let noiseBuf = null;
  function noise() {
    if (noiseBuf) return noiseBuf;
    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function start() {
    ensure();
    if (!ctx || started) return;
    if (ctx.state === 'suspended') ctx.resume();
    started = true;

    // --- wind / city ambience: filtered noise bed whose intensity tracks speed
    const src = ctx.createBufferSource();
    src.buffer = noise(); src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 480; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.04;
    src.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    src.start();

    // --- low dusk drone (two detuned oscillators)
    const drone = ctx.createGain(); drone.gain.value = 0.018; drone.connect(master);
    for (const f of [55, 82.5]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
      o.connect(lp); lp.connect(drone); o.start();
    }
  }

  // speed drives wind volume/pitch
  function setSpeed(speed) {
    if (!started || !windGain) return;
    const f = Math.min(1, speed / 160);
    windGain.gain.setTargetAtTime(0.03 + f * 0.13, ctx.currentTime, 0.2);
    windFilter.frequency.setTargetAtTime(380 + f * 900, ctx.currentTime, 0.2);
  }

  function blip({ freq = 440, freq2 = freq, dur = 0.14, type = 'sine', vol = 0.2, when = 0 }) {
    ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  function swoosh({ dur = 0.3, vol = 0.25, from = 1200, to = 200 } = {}) {
    ensure(); if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noise(); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(from, t);
    bp.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
  }

  const sfx = {
    webShoot() { blip({ freq: 900, freq2: 180, dur: 0.16, type: 'triangle', vol: 0.18 }); swoosh({ dur: 0.22, vol: 0.16, from: 2400, to: 400 }); },
    webRelease() { blip({ freq: 260, freq2: 620, dur: 0.12, type: 'sine', vol: 0.12 }); },
    zip() { swoosh({ dur: 0.45, vol: 0.28, from: 1600, to: 300 }); blip({ freq: 180, freq2: 520, dur: 0.3, type: 'sawtooth', vol: 0.10 }); },
    ring() {
      blip({ freq: 660, freq2: 990, dur: 0.18, type: 'sine', vol: 0.22 });
      blip({ freq: 990, freq2: 1320, dur: 0.22, type: 'sine', vol: 0.16, when: 0.09 });
      blip({ freq: 1320, freq2: 1760, dur: 0.26, type: 'triangle', vol: 0.12, when: 0.18 });
    },
    crash() { swoosh({ dur: 0.5, vol: 0.35, from: 600, to: 80 }); blip({ freq: 120, freq2: 40, dur: 0.4, type: 'square', vol: 0.2 }); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => blip({ freq: f, freq2: f * 1.02, dur: 0.35, type: 'triangle', vol: 0.18, when: i * 0.13 }));
    },
    fail() { [392, 330, 262, 196].forEach((f, i) => blip({ freq: f, freq2: f * 0.9, dur: 0.3, type: 'sawtooth', vol: 0.15, when: i * 0.14 })); },
    ui() { blip({ freq: 520, freq2: 780, dur: 0.09, type: 'square', vol: 0.1 }); },
  };

  return { start, setSpeed, sfx, get started() { return started; } };
}
