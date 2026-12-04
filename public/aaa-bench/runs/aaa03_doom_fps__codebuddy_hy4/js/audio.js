// audio.js — procedural Web Audio SFX + ambience (created on user gesture)
let ctx = null;
let master = null;
let ambienceNodes = [];
let started = false;

function now() { return ctx.currentTime; }

export function initAudio() {
  if (started) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    started = true;
    startAmbience();
  } catch (e) { /* audio optional */ }
}

function noiseBuffer(dur = 1) {
  const len = Math.floor(ctx.sampleRate * dur);
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function env(g, t, a, d, peak = 1) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(freq, type, dur, vol, t0, slideTo, filter) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  let node = o;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = filter.type || 'lowpass';
    f.frequency.value = filter.freq || 1000;
    o.connect(f); node = f;
  }
  node.connect(g); g.connect(master);
  env(g, t0, 0.005, dur, vol);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

function noise(dur, vol, t0, filterFreq, filterType = 'lowpass', q = 1) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(dur + 0.05);
  const g = ctx.createGain();
  const f = ctx.createBiquadFilter();
  f.type = filterType; f.frequency.value = filterFreq; f.Q.value = q;
  src.connect(f); f.connect(g); g.connect(master);
  env(g, t0, 0.004, dur, vol);
  src.start(t0); src.stop(t0 + dur + 0.05);
}

// ---- SFX -------------------------------------------------------------------
export function sfx(name, opt = {}) {
  if (!started || !ctx) return;
  const t = now();
  switch (name) {
    case 'shotgun': {
      // big noise crack + low boom + metallic ring
      noise(0.28, 0.9, t, 1400, 'lowpass');
      noise(0.12, 0.5, t, 3500, 'highpass');
      tone(140, 'sawtooth', 0.3, 0.7, t, 45, { type: 'lowpass', freq: 600 });
      tone(90, 'sine', 0.35, 0.8, t, 30);
      tone(2200, 'square', 0.08, 0.06, t, 900);
      break;
    }
    case 'hit': {
      noise(0.09, 0.5, t, 2200, 'bandpass', 1.5);
      tone(180, 'triangle', 0.12, 0.4, t, 80);
      break;
    }
    case 'kill': {
      tone(300, 'sawtooth', 0.35, 0.5, t, 90, { type: 'lowpass', freq: 900 });
      noise(0.3, 0.4, t, 900, 'lowpass');
      tone(60, 'sine', 0.45, 0.6, t, 30);
      break;
    }
    case 'glory': {
      // fleshy crunch + triumphant stab
      noise(0.25, 0.6, t, 800, 'lowpass');
      noise(0.15, 0.4, t + 0.05, 3000, 'bandpass', 2);
      tone(120, 'sawtooth', 0.4, 0.5, t, 50, { type: 'lowpass', freq: 700 });
      tone(440, 'triangle', 0.5, 0.25, t + 0.1, 660);
      break;
    }
    case 'pickup': {
      tone(520, 'sine', 0.16, 0.35, t, 880);
      tone(780, 'sine', 0.2, 0.25, t + 0.06, 1200);
      break;
    }
    case 'dash': {
      noise(0.25, 0.4, t, 1800, 'bandpass', 0.8);
      tone(300, 'sawtooth', 0.22, 0.2, t, 700, { type: 'bandpass', freq: 900 });
      break;
    }
    case 'jump': {
      tone(220, 'sine', 0.14, 0.2, t, 380);
      break;
    }
    case 'hurt': {
      noise(0.2, 0.5, t, 600, 'lowpass');
      tone(140, 'sawtooth', 0.25, 0.4, t, 60, { type: 'lowpass', freq: 500 });
      break;
    }
    case 'demon': {
      // guttural growl
      tone(70, 'sawtooth', 0.5, 0.3, t, 45, { type: 'lowpass', freq: 300 });
      tone(105, 'square', 0.45, 0.12, t, 60, { type: 'lowpass', freq: 400 });
      noise(0.4, 0.15, t, 400, 'lowpass');
      break;
    }
    case 'fireball': {
      noise(0.3, 0.3, t, 1200, 'bandpass', 0.6);
      tone(400, 'sawtooth', 0.3, 0.15, t, 120, { type: 'lowpass', freq: 800 });
      break;
    }
    case 'empty': {
      tone(900, 'square', 0.05, 0.15, t, 700);
      break;
    }
    case 'wave': {
      tone(110, 'sawtooth', 0.6, 0.3, t, 55, { type: 'lowpass', freq: 500 });
      tone(220, 'triangle', 0.7, 0.2, t + 0.1, 330);
      noise(0.5, 0.2, t, 700, 'lowpass');
      break;
    }
    case 'win': {
      [330, 440, 550, 660].forEach((f, i) => tone(f, 'triangle', 0.6, 0.25, t + i * 0.13, f * 1.5));
      break;
    }
    case 'lose': {
      [300, 240, 180, 110].forEach((f, i) => tone(f, 'sawtooth', 0.6, 0.3, t + i * 0.16, f * 0.6, { type: 'lowpass', freq: 700 }));
      break;
    }
    case 'boss': {
      tone(55, 'sawtooth', 1.2, 0.5, t, 40, { type: 'lowpass', freq: 250 });
      noise(0.8, 0.3, t, 300, 'lowpass');
      tone(82, 'square', 1.0, 0.15, t, 55, { type: 'lowpass', freq: 300 });
      break;
    }
  }
}

// ---- Ambience: low hellish drone + wind + occasional rumble ----------------
function startAmbience() {
  const t = now();
  // drone oscillators
  const droneGain = ctx.createGain();
  droneGain.gain.value = 0.12;
  droneGain.connect(master);
  [42, 55, 63.5].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = i === 2 ? 'sawtooth' : 'sine';
    o.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 180;
    o.connect(lp); lp.connect(droneGain);
    o.start(t);
    ambienceNodes.push(o);
  });
  // slow LFO on drone gain
  const lfo = ctx.createOscillator();
  const lfoG = ctx.createGain();
  lfo.frequency.value = 0.08; lfoG.gain.value = 0.05;
  lfo.connect(lfoG); lfoG.connect(droneGain.gain);
  lfo.start(t); ambienceNodes.push(lfo);

  // filtered noise "wind/fire" bed
  const wind = ctx.createBufferSource();
  wind.buffer = noiseBuffer(4);
  wind.loop = true;
  const wf = ctx.createBiquadFilter();
  wf.type = 'lowpass'; wf.frequency.value = 260;
  const wg = ctx.createGain(); wg.gain.value = 0.06;
  wind.connect(wf); wf.connect(wg); wg.connect(master);
  wind.start(t); ambienceNodes.push(wind);
}

export function setAmbienceIntensity(v) {
  // could duck drone during menus; kept simple
}
