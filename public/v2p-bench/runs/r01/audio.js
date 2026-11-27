export class ValleyAudio {
  constructor(){this.enabled=true;this.step=0;this.musicAge=0;this.playing=false;}
  start(){
    if(!this.ctx){
      this.ctx=new AudioContext();const c=this.ctx;
      this.master=c.createGain();this.master.gain.value=this.enabled?.34:0;this.master.connect(c.destination);
      this.motor=c.createOscillator();this.motor.type='sawtooth';this.motorAmp=c.createGain();this.motorAmp.gain.value=.018;
      this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=240;
      this.motor.connect(this.filter).connect(this.motorAmp).connect(this.master);this.motor.start();
      this.next=c.currentTime+.1;
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
  }
  mute(){this.enabled=!this.enabled;if(this.ctx)this.master.gain.setTargetAtTime(this.enabled?.34:0,this.ctx.currentTime,.05);}
  tone(f,dur,amp=.15,type='sine',time=this.ctx?.currentTime,to=f){
    if(!this.ctx)return;const osc=this.ctx.createOscillator(),g=this.ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,time);osc.frequency.exponentialRampToValueAtTime(Math.max(12,to),time+dur);
    g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(amp,time+.009);g.gain.exponentialRampToValueAtTime(.0001,time+dur);
    osc.connect(g).connect(this.master);osc.start(time);osc.stop(time+dur+.02);osc.onended=()=>{osc.disconnect();g.disconnect();};
  }
  fx(name){
    if(!this.ctx)return;const t=this.ctx.currentTime;
    if(name==='amber'||name==='red')this.tone(488,.14,.28,'sine');
    if(name==='go'){this.tone(836,.32,.32);this.tone(1045,.31,.14,'sine',t+.05);}
    if(name==='pickup'){[740,988,1480].forEach((n,i)=>this.tone(n,.16,.14,'sine',t+i*.055));}
    if(name==='boost')this.tone(110,.42,.15,'sawtooth',t,690);
    if(name==='hit'){this.tone(122,.28,.23,'triangle',t,32);this.tone(360,.23,.08,'sawtooth',t,55);}
    if(name==='finish')[523,659,784,1047].forEach((n,i)=>this.tone(n,.5,.20,'triangle',t+i*.15));
  }
  reset(){this.step=0;this.musicAge=0;this.playing=false;if(this.ctx)this.next=this.ctx.currentTime+.08;}
  update(dt,s,paused){
    if(!this.ctx)return;const c=this.ctx,t=c.currentTime;
    this.motorAmp.gain.setTargetAtTime(paused?.0001:.024+.032*Math.abs(s.speed)/50,t,.08);
    this.motor.frequency.setTargetAtTime(44+Math.abs(s.speed)*1.5+(Math.abs(s.speed)*4%29)+(s.boost>0?21:0),t,.07);
    this.filter.frequency.setTargetAtTime(150+Math.abs(s.speed)*8,t,.1);
    if(paused||s.phase!=='running'||!s.moved){this.next=t+.05;return;}
    this.playing=true;this.musicAge+=dt;
    const notes=[76,0,79,83,81,79,76,0,74,78,81,0,78,74,71,0,72,76,79,83,81,79,76,74,71,74,78,81,79,78,74,0],bass=[52,50,48,47],hz=n=>440*2**((n-69)/12);
    if(this.next<t)this.next=t+.012;
    while(this.next<t+.18){let i=this.step++%32,tt=this.next;this.next+=.159;
      if(notes[i])this.tone(hz(notes[i]),i%4===0?.26:.19,.053,'triangle',tt);
      if(i%2===0)this.tone(hz(bass[Math.floor(i/8)]+(i%4===0?0:7)),.26,.093,'sine',tt);
      if(i%4===0)this.tone(105,.105,.14,'sine',tt,39);
      if(i%4===2)this.tone(184,.048,.04,'triangle',tt,80);
    }
  }
}
