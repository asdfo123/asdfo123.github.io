// Procedural Web Audio. Context is created on the first user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let swingGain = null;
  let noiseBuf = null;
  let ready = false;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);

    const len = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const wind = ctx.createBufferSource();
    wind.buffer = noiseBuf;
    wind.loop = true;
    const windF = ctx.createBiquadFilter();
    windF.type = 'bandpass';
    windF.frequency.value = 520;
    windF.Q.value = 0.7;
    windGain = ctx.createGain();
    windGain.gain.value = 0.0;
    wind.connect(windF); windF.connect(windGain); windGain.connect(master);
    wind.start();

    const swing = ctx.createBufferSource();
    swing.buffer = noiseBuf;
    swing.loop = true;
    const swingF = ctx.createBiquadFilter();
    swingF.type = 'bandpass';
    swingF.frequency.value = 240;
    swingF.Q.value = 0.85;
    swingGain = ctx.createGain();
    swingGain.gain.value = 0.0;
    swing.connect(swingF); swingF.connect(swingGain); swingGain.connect(master);
    swing.start();
    swingGain._filter = swingF;

    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 62;
    const droneG = ctx.createGain();
    droneG.gain.value = 0.02;
    drone.connect(droneG); droneG.connect(master);
    drone.start();

    const bed = ctx.createBufferSource();
    bed.buffer = noiseBuf;
    bed.loop = true;
    const bedF = ctx.createBiquadFilter();
    bedF.type = 'lowpass';
    bedF.frequency.value = 180;
    const bedG = ctx.createGain();
    bedG.gain.value = 0.03;
    bed.connect(bedF); bedF.connect(bedG); bedG.connect(master);
    bed.start();

    ready = true;
    return true;
  }

  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
  }

  function burst(freq, q, dur, vol, shape) {
    if (!ready) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = shape || 'bandpass';
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function tone(freq, dur, vol, type) {
    if (!ready) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
    return o;
  }

  return {
    unlock,
    setMotion(speed, swinging, diving) {
      if (!ready) return;
      const now = ctx.currentTime;
      const wg = Math.min(0.22, speed * 0.0022);
      windGain.gain.setTargetAtTime(wg, now, 0.08);
      const sg = swinging ? Math.min(0.16, 0.04 + speed * 0.0014) : (diving ? 0.06 : 0);
      swingGain.gain.setTargetAtTime(sg, now, 0.05);
      if (swingGain._filter) {
        swingGain._filter.frequency.setTargetAtTime(180 + speed * 9, now, 0.08);
      }
    },
    thwip() { burst(1400, 4.5, 0.14, 0.28); tone(520, 0.08, 0.05, 'triangle'); },
    release() { burst(700, 1.2, 0.18, 0.12); },
    zip() { burst(1800, 6, 0.12, 0.22); tone(880, 0.1, 0.06, 'sawtooth'); },
    dive() { tone(420, 0.25, 0.05, 'sine'); burst(300, 0.6, 0.3, 0.1, 'lowpass'); },
    ring() { tone(880, 0.08, 0.07, 'square'); tone(1320, 0.12, 0.05, 'sine'); },
    land(impact) { burst(120, 0.7, 0.22, Math.min(0.4, impact * 0.008), 'lowpass'); },
    crash() { burst(90, 0.5, 0.45, 0.5, 'lowpass'); tone(70, 0.4, 0.12, 'sawtooth'); },
    splash() { burst(400, 0.8, 0.35, 0.3); burst(180, 0.4, 0.4, 0.25, 'lowpass'); },
    win() {
      [523, 659, 784, 1046].forEach((f, i) => {
        setTimeout(() => tone(f, 0.22, 0.07, 'triangle'), i * 90);
      });
    },
  };
}
