export class RaceAudio{
 constructor(){this.muted=false;this.nextNote=0;this.beat=0}
 start(){if(this.ctx){if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});return}
 const ctx=this.ctx=new AudioContext();this.master=ctx.createGain();this.master.gain.value=this.muted?0:.48;this.master.connect(ctx.destination);
 this.motor=ctx.createOscillator();this.motor.type='sawtooth';this.filter=ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.6;
 this.engineGain=ctx.createGain();this.engineGain.gain.value=.015;this.motor.connect(this.filter).connect(this.engineGain).connect(this.master);this.motor.start();
 const buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 const noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;this.road=ctx.createGain();this.road.gain.value=.001;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=1150;noise.connect(f).connect(this.road).connect(this.master);noise.start();
 }
 tone(f,d=.13,type='sine',gain=.12,to=f,delay=0){if(!this.ctx)return;const o=this.ctx.createOscillator(),v=this.ctx.createGain(),t=this.ctx.currentTime+delay;o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+d);v.gain.setValueAtTime(.001,t);v.gain.exponentialRampToValueAtTime(gain,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(v).connect(this.master);o.start(t);o.stop(t+d+.02)}
 effect(name){if(name==='pickup'){this.tone(850,.15,'sine',.20,1230);this.tone(1400,.22,'sine',.16,1750,.09)}else if(name==='spin'){this.tone(330,.55,'sawtooth',.10,60)}else if(name==='hit'){this.tone(110,.16,'triangle',.22,32)}else if(name==='boost'){this.tone(180,.38,'sawtooth',.058,620)}else if(name==='finish'){[523,659,784,1046].forEach((n,i)=>this.tone(n,.45,'triangle',.16,n,i*.12))}else this.tone(name==='go'?880:470,.18,'sine',.15)}
 mute(){this.muted=!this.muted;if(this.master)this.master.gain.setTargetAtTime(this.muted?0:.48,this.ctx.currentTime,.03)}
 update(s){if(!this.ctx)return;const t=this.ctx.currentTime,v=Math.abs(s.speed),on=s.phase==='racing';this.motor.frequency.setTargetAtTime(31+(v%13)*1.1+v*1.6+(s.boost?17:0),t,.06);this.engineGain.gain.setTargetAtTime(on?.024+v*.00065:.008,t,.07);this.filter.frequency.setTargetAtTime(150+v*9,t,.10);this.road.gain.setTargetAtTime(on?v*(s.drift?.0013:.00033):.0001,t,.08);
 if(on&&!this.muted&&t>=this.nextNote){const melody=[67,0,71,74,72,71,69,67,64,0,67,71,69,0,66,62,67,71,74,78,76,74,71,69,67,64,62,66,67,0,0,0],n=melody[this.beat%melody.length];
 if(n){let f=440*2**((n-69)/12);this.tone(f,.22,'triangle',.054);this.tone(f*2,.10,'sine',.015)}
 if(this.beat%4===0)this.tone([98,82.4,110,73.4][(this.beat>>2)%4],.45,'sine',.10);this.beat++;this.nextNote=t+.225}
 }
}
