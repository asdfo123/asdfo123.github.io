let ctx,master,air,airFilter,city,enabled=true;
export function awaken() {
  if(!ctx) {
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    ctx=new AC();master=ctx.createGain();master.gain.value=enabled?.65:0;master.connect(ctx.destination);
    const buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),d=buf.getChannelData(0);
    let last=0;
    for(let i=0;i<d.length;i++){last=(last+Math.random()*.04-.02)/1.02;d[i]=last*3.8;}
    const n=ctx.createBufferSource();n.buffer=buf;n.loop=true;airFilter=ctx.createBiquadFilter();airFilter.type='bandpass';airFilter.Q.value=.65;airFilter.frequency.value=650;
    air=ctx.createGain();air.gain.value=.13;n.connect(airFilter).connect(air).connect(master);n.start();
    const drone=ctx.createOscillator();drone.type='triangle';drone.frequency.value=55;
    city=ctx.createGain();city.gain.value=.011;drone.connect(city).connect(master);drone.start();
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
}
export function setSound(on){enabled=on;if(master)master.gain.setTargetAtTime(on?.65:0,ctx.currentTime,.06);}
export function wind(speed,live){if(air){air.gain.setTargetAtTime(live?.12+speed*.003:.045,ctx.currentTime,.15);airFilter.frequency.setTargetAtTime(380+speed*14,ctx.currentTime,.18);}}
function tone(a,b,t,vol,type,delay=0){
  if(!ctx||!enabled)return;const now=ctx.currentTime+delay;
  const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(a,now);o.frequency.exponentialRampToValueAtTime(b,now+t);
  g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(vol,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+t);o.connect(g).connect(master);o.start(now);o.stop(now+t+.03);
}
export function sound(event){
  if(event==='attach'){tone(1250,210,.15,.065,'sawtooth');tone(2650,680,.11,.04,'sine');}
  if(event==='release')tone(210,620,.18,.04,'sine');
  if(event==='gate'||event==='won'){[554,740,988].forEach((hz,i)=>tone(hz,hz*1.003,.4,.085,'sine',i*.07));}
  if(event==='recover'||event==='lost'){tone(185,58,.38,.17,'triangle');tone(98,36,.4,.10,'sine',.03);}
  if(event==='start')tone(495,740,.18,.045,'sine');
}
