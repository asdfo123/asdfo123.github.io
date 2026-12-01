export class Sound {
  constructor(){this.ctx=null;this.lastHit=-1;this.muted=false;}
  unlock(){
    if(!this.ctx){
      const Ctx=window.AudioContext||window.webkitAudioContext;
      if(!Ctx)return;
      this.ctx=new Ctx();
      const c=this.ctx;this.master=c.createGain();this.master.gain.value=this.muted?0:.36;this.master.connect(c.destination);
      const noise=c.createBuffer(1,c.sampleRate*1.5,c.sampleRate),arr=noise.getChannelData(0);
      let last=0;
      for(let i=0;i<arr.length;i++){last=(last+.13*(Math.random()*2-1))/1.13;arr[i]=last;}
      const src=c.createBufferSource();src.buffer=noise;src.loop=true;
      this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.9;
      this.roll=c.createGain();this.roll.gain.value=0;
      src.connect(this.filter).connect(this.roll).connect(this.master);src.start();
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }
  mute(){this.muted=!this.muted;if(this.ctx)this.master.gain.setTargetAtTime(this.muted?0:.36,this.ctx.currentTime,.02);}
  tone(frequency,duration,delay=0,gain=.2,type='sine',end=frequency){
    if(!this.ctx)return;
    const c=this.ctx,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();
    o.type=type;o.frequency.setValueAtTime(frequency,t);o.frequency.exponentialRampToValueAtTime(end,t+duration);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+.008);
    g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    o.connect(g).connect(this.master);o.start(t);o.stop(t+duration+.02);
  }
  coin(v){const base=v===1?1046:v===5?1319:1568;this.tone(base,.12,0,.23);this.tone(base*1.5,.26,.05,.16);this.tone(base*2,.14,.03,.038);}
  hit(v){if(!this.ctx||this.ctx.currentTime-this.lastHit<.15)return;this.lastHit=this.ctx.currentTime;this.tone(145,.09,0,Math.min(.33,.045*v),'triangle',54);}
  motion(speed){if(!this.ctx)return;this.roll.gain.setTargetAtTime(Math.min(.38,speed*.04),this.ctx.currentTime,.09);this.filter.frequency.setTargetAtTime(140+speed*78,this.ctx.currentTime,.07);}
  unlocked(){[660,880,1109,1320].forEach((f,i)=>this.tone(f,.27,i*.085,.12,'triangle'));}
  win(){[523,659,784,1046,1318].forEach((f,i)=>this.tone(f,.46,i*.11,.17,'triangle'));}
  fail(){this.tone(330,.36,0,.27,'triangle',88);this.tone(192,.41,.19,.15,'sine',55);}
  ready(){this.tone(600,.17,0,.14);}
  go(){this.tone(1000,.32,0,.18);}
}
