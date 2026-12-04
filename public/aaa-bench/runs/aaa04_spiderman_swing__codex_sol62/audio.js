export class FlightAudio {
  constructor(){
    this.muted=false;
    this.context=null;
  }

  activate(){
    if(this.context) {
      if(this.context.state==='suspended')this.context.resume().catch(()=>{});
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if(!Audio)return;
    try {
      const ctx = this.context = new Audio();
      const total = this.total = ctx.createGain();
      total.gain.value=this.muted?0:.34;
      total.connect(ctx.destination);
      const samples=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const data=samples.getChannelData(0);
      let gust=0,seed=97123;
      for(let i=0;i<data.length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        gust=gust*.70+(seed/4294967296-.5)*.41;
        data[i]=gust;
      }
      this.noise=samples;
      const source=ctx.createBufferSource();
      source.buffer=samples;source.loop=true;
      const filter=this.filter=ctx.createBiquadFilter();
      filter.type='lowpass';filter.frequency.value=550;filter.Q.value=.7;
      const wind=this.wind=ctx.createGain();
      wind.gain.value=0;
      source.connect(filter).connect(wind).connect(total);
      source.start();
      const hum=this.hum=ctx.createGain();
      hum.gain.value=.052;
      hum.connect(total);
      for(const freq of [47,70.5]){
        const osc=ctx.createOscillator();
        osc.type='sine';osc.frequency.value=freq;
        osc.connect(hum);osc.start();
      }
      ctx.resume().catch(()=>{});
    } catch {
      this.context=null;
    }
  }

  toggle(){
    this.muted=!this.muted;
    if(this.context)this.total.gain.setTargetAtTime(this.muted?0:.34,this.context.currentTime,.03);
    return this.muted;
  }

  update(speed, live, diving){
    if(!this.context)return;
    const now=this.context.currentTime;
    this.wind.gain.setTargetAtTime(live ? .21+speed*.012+(diving?.17:0):0,now,.23);
    this.filter.frequency.setTargetAtTime(370+speed*29,now,.22);
    this.hum.gain.setTargetAtTime(live?.036:.016,now,.3);
  }

  note(freq, final, at, length, loudness, type='sine'){
    const ctx=this.context;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(freq,at);
    osc.frequency.exponentialRampToValueAtTime(final,at+length);
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(loudness,at+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,at+length);
    osc.connect(gain).connect(this.total);
    osc.start(at);osc.stop(at+length+.025);
  }

  sweep(freq,final,at,length,loudness){
    const ctx=this.context,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=this.noise;
    filter.type='bandpass';filter.Q.value=.84;
    filter.frequency.setValueAtTime(freq,at);filter.frequency.exponentialRampToValueAtTime(final,at+length);
    gain.gain.setValueAtTime(.001,at);gain.gain.exponentialRampToValueAtTime(loudness,at+.032);
    gain.gain.exponentialRampToValueAtTime(.001,at+length);
    source.connect(filter).connect(gain).connect(this.total);source.start(at);source.stop(at+length+.015);
  }

  play(kind) {
    if(!this.context)return;
    const t=this.context.currentTime;
    if(kind==='gate'){
      this.note(554,554,t,.25,.18,'triangle');
      this.note(831,829,t+.068,.43,.19);
      this.note(1108,1107,t+.124,.54,.13);
    } else if(kind==='attach'){
      this.sweep(5700,880,t,.22,.8);
      this.note(215,480,t+.04,.22,.16,'triangle');
    } else if(kind==='release'||kind==='wings'){
      this.sweep(290,1800,t,.47,.66);
    } else if(kind==='dive'){
      this.sweep(2100,340,t,.48,.68);
    } else if(kind==='impact'||kind==='lost'){
      this.sweep(890,160,t,.46,.97);
      this.note(kind==='lost'?144:69,43,t,.62,.29,'triangle');
    } else if(kind==='won'){
      [440,554,659,880].forEach((f,i)=>this.note(f,f,t+.085*i,1.16-i*.11,.2,'triangle'));
    }
  }
}
