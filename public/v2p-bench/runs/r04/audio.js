export function createAudio() {
  let ctx, vol, motor, motor2, motorFilter, motorGain, skid, skidGain;
  let muted = false;
  let lastMusic = 0;
  let noteIndex = 0;
  const melody = [57, 64, 69, 67, 64, 62, 55, 62, 67, 64, 62, 60, 53, 60, 65, 64, 60, 57, 55, 62, 67, 69, 67, 64];

  function connect() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return;
    }
    ctx = new Audio();
    vol = ctx.createGain();
    vol.gain.value = muted ? 0 : .47;
    vol.connect(ctx.destination);
    motor = ctx.createOscillator();
    motor.type = 'triangle';
    motor2 = ctx.createOscillator();
    motor2.type = 'sawtooth';
    motorFilter = ctx.createBiquadFilter();
    motorFilter.type = 'lowpass';
    motorFilter.frequency.value = 350;
    motorFilter.Q.value = .68;
    motorGain = ctx.createGain();
    motorGain.gain.value = 0;
    motor.connect(motorFilter); motor2.connect(motorFilter);
    motorFilter.connect(motorGain); motorGain.connect(vol);
    motor.start(); motor2.start();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * .75, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let running = 0;
    for (let i = 0; i < samples.length; i++) {
      running = running * .64 + (Math.random() - .5) * .65;
      samples[i] = running;
    }
    skid = ctx.createBufferSource();
    skid.buffer = buffer;
    skid.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 450;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skid.connect(filter); filter.connect(skidGain); skidGain.connect(vol);
    skid.start();
  }

  function tone(hz, end, length, strength, type = 'triangle', delay = 0) {
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, start);
    osc.frequency.exponentialRampToValueAtTime(end, start + length);
    gain.gain.setValueAtTime(.001, start);
    gain.gain.linearRampToValueAtTime(strength, start + .015);
    gain.gain.exponentialRampToValueAtTime(.001, start + length);
    osc.connect(gain); gain.connect(vol);
    osc.start(start); osc.stop(start + length + .02);
  }

  function cue(name) {
    switch (name) {
      case 'mark': tone(330, 315, .15, .20, 'square'); break;
      case 'set': tone(460, 460, .19, .19, 'square'); break;
      case 'go': tone(760, 980, .37, .20); break;
      case 'cell': tone(550, 840, .18, .19); tone(930, 1160, .17, .14, 'sine', .08); break;
      case 'boost': tone(126, 330, .33, .18, 'sawtooth'); break;
      case 'hazard': tone(225, 48, .34, .29, 'triangle'); break;
      case 'bump': tone(95, 31, .20, .19, 'sine'); break;
      case 'finish':
        for (const [i, hz] of [392, 494, 587, 784].entries()) tone(hz, hz, .48, .15, 'triangle', i * .12);
        break;
    }
  }

  function update(state, phase) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const moving = phase === 'running';
    const speed = Math.abs(state.speed);
    const pitch = 33 + speed * 3.05 + (state.throttle ? 7.5 : 0);
    motor.frequency.setTargetAtTime(pitch, t, .06);
    motor2.frequency.setTargetAtTime(pitch * 1.98, t, .06);
    motorFilter.frequency.setTargetAtTime(160 + speed * 11, t, .10);
    motorGain.gain.setTargetAtTime(moving ? .041 + speed * .00145 : .014, t, .15);
    skidGain.gain.setTargetAtTime(moving ? state.drifting ? .20 : state.boosting ? .13 : state.offroad && speed > 4 ? .13 : .022 : 0, t, .12);
    if (moving && !muted && t - lastMusic >= .30) {
      lastMusic = t;
      const n = melody[noteIndex++ % melody.length];
      const hz = 440 * 2 ** ((n - 69) / 12);
      tone(hz, hz * .999, .49, .028, 'sine');
      if (noteIndex % 3 === 1) tone(hz / 4, hz / 4, .55, .039, 'triangle');
    }
  }

  function toggle() {
    connect();
    muted = !muted;
    if (vol) vol.gain.setTargetAtTime(muted ? 0 : .47, ctx.currentTime, .04);
    return muted;
  }

  return { connect, update, cue, toggle };
}
