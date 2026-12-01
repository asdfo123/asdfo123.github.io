export function raceAudio() {
  let context, master, engine, gear, engineGain, gravel, gravelFilter, gravelGain;
  let beat = 0, nextBeat = 0;
  const tempo = 112, interval = 60 / tempo / 2;
  const melody = [69, 72, 76, 79, 76, null, 72, 74, 67, 71, 74, 77, 74, null, 71, 72,
    65, 69, 72, 76, 74, 72, 69, null, 67, 71, 74, 79, 77, 74, 71, null];
  const bass = [45, 43, 41, 43];
  const hz = midi => 440 * 2 ** ((midi - 69) / 12);
  function unlock() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      master = context.createGain(); master.gain.value = .48; master.connect(context.destination);
      const filter = context.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 260;
      engine = context.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 45;
      gear = context.createOscillator(); gear.type = 'triangle'; gear.frequency.value = 68;
      engineGain = context.createGain(); engineGain.gain.value = 0;
      engine.connect(filter); gear.connect(filter); filter.connect(engineGain); engineGain.connect(master);
      engine.start(); gear.start();
      const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        last = last * .38 + (Math.random() * 2 - 1) * .62;
        data[i] = last;
      }
      gravel = context.createBufferSource(); gravel.buffer = noise; gravel.loop = true;
      gravelFilter = context.createBiquadFilter(); gravelFilter.type = 'bandpass'; gravelFilter.frequency.value = 680;
      gravelGain = context.createGain(); gravelGain.gain.value = 0;
      gravel.connect(gravelFilter); gravelFilter.connect(gravelGain); gravelGain.connect(master); gravel.start();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }
  function tone(f, height, duration, level, type = 'sine', time = context.currentTime) {
    const o = context.createOscillator(), envelope = context.createGain();
    o.type = type; o.frequency.setValueAtTime(f, time);
    o.frequency.exponentialRampToValueAtTime(height, time + duration);
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.linearRampToValueAtTime(level, time + .013);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    o.connect(envelope); envelope.connect(master); o.start(time); o.stop(time + duration + .02);
  }
  function cue(name) {
    if (context?.state !== 'running') return;
    const t = context.currentTime;
    if (name === 'ready') tone(300, 390, .18, .19, 'triangle');
    if (name === 'go') {
      tone(440, 555, .14, .19, 'triangle');
      tone(650, 765, .24, .17, 'triangle', t + .10);
    }
    if (name === 'pickup') {
      tone(615, 930, .19, .13, 'triangle');
      tone(1060, 1380, .23, .08, 'sine', t + .061);
    }
    if (name === 'hit') {
      tone(150, 51, .27, .19, 'triangle');
      tone(95, 44, .16, .10, 'sawtooth');
    }
    if (name === 'boost') tone(135, 530, .24, .093, 'triangle');
    if (name === 'recover') tone(510, 225, .32, .13, 'triangle');
    if (name === 'finish') [60, 64, 67, 72].forEach((midi, i) => tone(hz(midi), hz(midi), .39, .13, 'triangle', t + i * .12));
  }
  function update(speed, throttle, drift, boost, surface, playing) {
    if (context?.state !== 'running') return;
    const t = context.currentTime, v = Math.abs(speed);
    engine.frequency.setTargetAtTime(40 + v * 2.4 + (boost ? 27 : 0), t, .086);
    gear.frequency.setTargetAtTime(65 + v * 3.45, t, .099);
    engineGain.gain.setTargetAtTime(playing ? .055 + (throttle ? .050 : .004) + (boost ? .025 : 0) : .027, t, .088);
    gravelFilter.frequency.setTargetAtTime(boost ? 1200 : drift ? 950 : surface === 'stone' ? 334 : 530, t, .085);
    gravelGain.gain.setTargetAtTime(v / 55 * (boost ? .22 : drift ? .16 : surface === 'grass' ? .13 : .06), t, .12);
    if (!playing) { nextBeat = 0; beat = 0; return; }
    if (nextBeat < t - .03) nextBeat = t + .04;
    while (nextBeat < t + .17) {
      const note = melody[beat % melody.length];
      if (note != null) {
        tone(hz(note), hz(note), .36, beat % 2 ? .023 : .034, 'triangle', nextBeat);
        if (beat % 4 === 0) tone(hz(note), hz(note) * .995, .40, .012, 'sine', nextBeat + .145);
      }
      if (beat % 4 === 0) {
        tone(hz(bass[Math.floor(beat / 8) % 4]), hz(bass[Math.floor(beat / 8) % 4]), .5, .068, 'sine', nextBeat);
        tone(92, 37, .13, .085, 'sine', nextBeat);
      }
      beat++; nextBeat += interval;
    }
  }
  return { unlock, cue, update };
}
