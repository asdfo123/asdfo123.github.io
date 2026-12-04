import {clamp} from './course.js';

export class RaceAudio {
  constructor() {
    this.enabled = true;
  }
  open() {
    if(this.context) {
      if(this.context.state === 'suspended') this.context.resume().catch(()=>{});
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if(!Audio) return;
    const ctx = this.context = new Audio();
    const output = this.output = ctx.createGain();
    output.gain.value = this.enabled ? .54 : 0;
    const compressor = ctx.createDynamicsCompressor();
    output.connect(compressor).connect(ctx.destination);
    this.motor = ctx.createOscillator();
    this.motor.type = 'sawtooth';
    this.octave = ctx.createOscillator(); this.octave.type = 'triangle';
    this.motorGain = ctx.createGain();
    this.motorFilter = ctx.createBiquadFilter(); this.motorFilter.type = 'lowpass';
    this.motorFilter.frequency.value = 335;
    this.motor.connect(this.motorFilter);
    this.octave.connect(this.motorFilter);
    this.motorFilter.connect(this.motorGain).connect(output);
    this.motorGain.gain.value = .018;
    this.motor.start();this.octave.start();

    const frames = ctx.sampleRate*2, band = ctx.createBuffer(1,frames,ctx.sampleRate);
    const signal = band.getChannelData(0);
    let last=0;
    for(let i=0;i<frames;i++){
      last = (last+(Math.random()-.5)*.046)/1.036;
      signal[i] = Math.random()*.47-.235 + last*3.25;
    }
    this.noiseBuffer = band;
    const wind = ctx.createBufferSource();
    wind.buffer = band;wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();this.windFilter.type = 'bandpass';
    this.windFilter.Q.value = .54;this.windFilter.frequency.value = 675;
    this.windGain = ctx.createGain();this.windGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(output);
    wind.start();
  }
  toggle() {
    this.enabled = !this.enabled;
    this.open();
    if(this.context)this.output.gain.setTargetAtTime(this.enabled ? .54 : 0,this.context.currentTime,.045);
    return this.enabled;
  }
  drive(rpm,speed,gas,slide,sand,stopped) {
    if(!this.context || this.context.state!=='running')return;
    const t = this.context.currentTime;
    const f = 25 + rpm*67;
    this.motor.frequency.setTargetAtTime(stopped?26:f,t,.052);
    this.octave.frequency.setTargetAtTime(stopped?39:f*1.503,t,.052);
    this.motorFilter.frequency.setTargetAtTime(310+rpm*631+gas*185,t,.105);
    this.motorGain.gain.setTargetAtTime(stopped?.012:.039+gas*.064+rpm*.034,t,.11);
    this.windFilter.frequency.setTargetAtTime(280 + speed*7 + slide*790,t,.13);
    this.windGain.gain.setTargetAtTime(stopped?0:.012+speed*.0028+slide*.175+sand*.15,t,.084);
  }
  note(f,delay,duration,volume=.13,type='sine') {
    const ctx=this.context,t=ctx.currentTime+delay;
    const o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.019);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(this.output);o.start(t);o.stop(t+duration+.012);
  }
  event(event) {
    if(!this.context || this.context.state!=='running')return;
    if(event.type==='gate' || event.type==='start'){
      this.note(424,0,.19,.13,'triangle');this.note(639,.093,.27,.105,'triangle');return;
    }
    if(event.type==='win' || event.type==='loss' || event.type==='miss'){
      const sequence=event.type==='win'?[392,494,587,784]:[358,278,209];
      sequence.forEach((n,i)=>this.note(n,i*.105,.33,.106,'triangle'));
      return;
    }
    const ctx=this.context,t=ctx.currentTime;
    const source=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    source.buffer=this.noiseBuffer;filter.type='lowpass';
    filter.frequency.setValueAtTime(event.type==='wall'?2060:470,t);
    filter.frequency.exponentialRampToValueAtTime(105,t+.20);
    const volume=clamp(event.strength*.78,.14,.63);
    gain.gain.setValueAtTime(volume,t);gain.gain.exponentialRampToValueAtTime(.001,t+.23);
    source.connect(filter).connect(gain).connect(this.output);source.start(t);source.stop(t+.24);
  }
}
