import {random} from './materials.js';

export function makeSound(onMute) {
  let context, master, buffer;
  let muted=false;
  const rand=random(42311);
  const now=()=>context.currentTime;

  function tone(type,frequency,end,volume,length,delay=0) {
    const oscillator=context.createOscillator();
    const gain=context.createGain();
    const start=now()+delay;
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(frequency,start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(14,end),start+length);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,start+length);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start+length+.027);
  }

  function noise(frequency,end,volume,length,type='lowpass',delay=0) {
    const source=context.createBufferSource();
    const filter=context.createBiquadFilter();
    const gain=context.createGain();
    const start=now()+delay;
    source.buffer=buffer;
    filter.type=type;
    filter.Q.value=type==='bandpass' ? 1.4 : .54;
    filter.frequency.setValueAtTime(frequency,start);
    filter.frequency.exponentialRampToValueAtTime(end,start+length);
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(volume,start+.022);
    gain.gain.exponentialRampToValueAtTime(.0001,start+length);
    source.connect(filter).connect(gain).connect(master);
    source.start(start,rand()*3,length+.035);
    source.stop(start+length+.046);
  }

  function start() {
    if(context) {
      if(context.state==='suspended') context.resume().catch(()=>{});
      return;
    }
    const Audio=window.AudioContext ?? window.webkitAudioContext;
    if(!Audio) return;
    context=new Audio();
    context.resume().catch(()=>{});
    master=context.createGain();
    master.gain.value=muted ? 0 : .62;
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-16;
    limiter.knee.value=16;
    limiter.ratio.value=7;
    master.connect(limiter).connect(context.destination);
    buffer=context.createBuffer(1,context.sampleRate*7,context.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=rand()*2-1;
    const breeze=context.createBufferSource();
    const filter=context.createBiquadFilter();
    const gain=context.createGain();
    const mod=context.createOscillator();
    const depth=context.createGain();
    breeze.buffer=buffer;
    breeze.loop=true;
    filter.type='lowpass';filter.frequency.value=340;filter.Q.value=.84;
    gain.gain.value=.12;
    mod.frequency.value=.19;depth.gain.value=.042;
    mod.connect(depth).connect(gain.gain);
    breeze.connect(filter).connect(gain).connect(master);
    breeze.start();mod.start();
    const drone=context.createOscillator();
    const overtone=context.createOscillator();
    const droneGain=context.createGain();
    droneGain.gain.value=.014;
    drone.type=overtone.type='sine';
    drone.frequency.value=55;overtone.frequency.value=83.2;
    drone.connect(droneGain);overtone.connect(droneGain);droneGain.connect(master);
    drone.start();overtone.start();
  }

  function play(event,weight=1) {
    if(!context || muted) return;
    switch(event) {
      case 'step': noise(570+rand()*280,145,.07*weight,.105,'bandpass');break;
      case 'roll': noise(1140,160,.15,.27,'bandpass');break;
      case 'swing':
        noise(weight>1?1550:2020,326,.14*weight,.24,'bandpass');
        tone('triangle',170,61,.07,.13);
        break;
      case 'hit':
        noise(2920,470,.31*weight,.21);
        tone('triangle',183,38,.21*weight,.19);
        tone('sine',1028,613,.035*weight,.22);
        break;
      case 'hurt':
        noise(584,83,.47,.33);
        tone('triangle',110,34,.25,.30);
        break;
      case 'wind':
        tone('sawtooth',51,39,.11,.73);
        noise(415,145,.20,.65,'bandpass');
        tone('sine',660,370,.032,.49,.08);
        break;
      case 'slam':
        tone('sine',62,18,.77,.59);
        noise(1480,49,.64,.59);
        noise(4100,338,.22,.38,'bandpass',.032);
        break;
      case 'sweep':
        noise(813,129,.40,.38,'bandpass');
        tone('triangle',89,26,.27,.35);
        break;
      case 'bind':
      case 'heal':
      case 'evade': {
        const notes=event==='heal' ? [330,440,659,880] : event==='evade' ? [582,873] : [262,393,527,786];
        notes.forEach((pitch,i)=>tone('sine',pitch,pitch*.982,event==='evade'?.085:.125,.4+i*.11,.045*i));
        if(event==='bind') noise(2210,1300,.10,.66,'bandpass');
        break;
      }
      case 'phase':
        noise(160,80,.48,.9);
        [70,102,142].forEach((pitch,i)=>tone('triangle',pitch,pitch*.87,.17,.8,.11*i));
        break;
      case 'win':
      case 'loss':
        (event==='win'?[196,294,392,494,588]:[174,138,103]).forEach((pitch,i)=>{
          tone('sine',pitch,pitch*.998,.14,1.48,.145*i);
          tone('triangle',pitch,pitch*.995,.034,1.08,.145*i);
        });
        break;
    }
  }

  return {
    start,play,
    toggle() {
      start();muted=!muted;
      master?.gain.setTargetAtTime(muted?0:.62,now(),.058);
      onMute(muted);
    }
  };
}
