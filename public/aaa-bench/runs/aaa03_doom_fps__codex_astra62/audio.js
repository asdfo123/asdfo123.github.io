export class Sound {
 constructor(){this.ctx=null;this.gain=null;this.air=null;this.active=false}
 start(){
  if(!this.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;this.ctx=new C();let ctx=this.ctx;this.gain=ctx.createGain();this.gain.gain.value=.43;let comp=ctx.createDynamicsCompressor();comp.threshold.value=-15;comp.ratio.value=5;this.gain.connect(comp).connect(ctx.destination);
   this.buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);let data=this.buffer.getChannelData(0),seed=933;for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed/2147483648-1}
   let wind=ctx.createBufferSource();wind.buffer=this.buffer;wind.loop=true;let lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=310;this.air=ctx.createGain();this.air.gain.value=.048;wind.connect(lp).connect(this.air).connect(this.gain);wind.start();
   for(let hz of [48.99,73.415]){let osc=ctx.createOscillator(),g=ctx.createGain();osc.frequency.value=hz;osc.type='sine';g.gain.value=.11;osc.connect(g).connect(this.air);osc.start()}}
  this.active=true;this.ctx.resume().catch(()=>{});this.air.gain.setTargetAtTime(.055,this.ctx.currentTime,.12)
 }
 pause(){this.active=false;if(this.ctx)this.air.gain.setTargetAtTime(.009,this.ctx.currentTime,.14)}
 tone(wave,a,b,len,volume,delay=0){if(!this.active)return;let c=this.ctx,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=wave;o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(Math.max(1,b),t+len);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(Math.max(.002,volume),t+.005);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(this.gain);o.start(t);o.stop(t+len+.015)}
 noise(freq,end,len,amp,delay=0,type='lowpass'){if(!this.active)return;let c=this.ctx,t=c.currentTime+delay,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.buffer;f.type=type;f.frequency.setValueAtTime(freq,t);f.frequency.exponentialRampToValueAtTime(end,t+len);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(amp,t+.004);g.gain.exponentialRampToValueAtTime(.001,t+len);s.connect(f).connect(g).connect(this.gain);s.start(t);s.stop(t+len+.012)}
 shot(){this.noise(8500,340,.23,.95);this.tone('triangle',145,33,.29,.92);this.noise(1500,380,.36,.32,.025);this.noise(3800,1800,.055,.23,.245,'highpass');this.tone('triangle',300,87,.07,.13,.26)}
 shell(){this.noise(4800,1600,.055,.25,0,'highpass');this.tone('triangle',1100,380,.065,.13)}
 hit(){this.noise(1770,380,.14,.29);this.tone('sawtooth',94,42,.19,.15)}
 hurt(){this.tone('triangle',102,46,.29,.50);this.noise(1500,240,.21,.38)}
 step(){this.noise(580,140,.095,.20);this.tone('sine',84,40,.08,.09)}
 dash(){this.noise(4100,190,.33,.58);this.tone('sine',108,310,.14,.14)}
 slash(){this.noise(6900,500,.22,.63,0,'bandpass');this.noise(1800,165,.3,.56,.11);this.tone('triangle',166,40,.22,.51,.10)}
 collect(){this.tone('sine',550,825,.115,.17);this.tone('sine',825,1100,.13,.1,.07)}
 enemy(){this.tone('sawtooth',125,65,.22,.16);this.noise(965,390,.21,.23)}
 wave(){for(let i=0;i<3;i++)this.tone('triangle',220*1.26**i,220*1.26**i,.25,.12,i*.095)}
}
