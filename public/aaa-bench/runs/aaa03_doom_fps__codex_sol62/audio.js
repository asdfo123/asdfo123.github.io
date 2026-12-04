export function soundscape(){
  let audio,master,noise,ambient,muted=false;
  const AudioClass=window.AudioContext||window.webkitAudioContext;
  function unlock(){
    if(!AudioClass) return;
    if(!audio){
      audio=new AudioClass();
      master=audio.createGain();master.gain.value=.46;master.connect(audio.destination);
      const length=Math.floor(audio.sampleRate*1.2);
      noise=audio.createBuffer(1,length,audio.sampleRate);
      const wave=noise.getChannelData(0);
      let seed=87529;
      for(let i=0;i<length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;wave[i]=seed/2147483648-1;
      }
      ambient=audio.createGain();ambient.gain.value=.14;ambient.connect(master);
      for(const [freq,amp] of [[36.6,.055],[58.8,.027],[73.4,.018]]){
        const osc=audio.createOscillator(),g=audio.createGain();
        osc.type='sine';osc.frequency.value=freq;g.gain.value=amp;
        osc.connect(g);g.connect(ambient);osc.start();
      }
      const wind=audio.createBufferSource(), filter=audio.createBiquadFilter(), level=audio.createGain();
      wind.buffer=noise;wind.loop=true;filter.type='bandpass';filter.frequency.value=250;filter.Q.value=.39;level.gain.value=.059;
      wind.connect(filter);filter.connect(level);level.connect(ambient);wind.start();
    }
    if(audio.state==='suspended') audio.resume().catch(()=>{});
  }
  function oscillator(type,from,to,length,gain,offset=0){
    const start=audio.currentTime+offset;
    const source=audio.createOscillator(),env=audio.createGain();
    source.type=type;source.frequency.setValueAtTime(from,start);source.frequency.exponentialRampToValueAtTime(to,start+length);
    env.gain.setValueAtTime(.0001,start);env.gain.exponentialRampToValueAtTime(gain,start+.007);
    env.gain.exponentialRampToValueAtTime(.0001,start+length);
    source.connect(env);env.connect(master);source.start(start);source.stop(start+length+.007);
  }
  function grain(freq,end,length,gain,type='lowpass',offset=0,Q=.7){
    const start=audio.currentTime+offset;
    const source=audio.createBufferSource(),env=audio.createGain(),filter=audio.createBiquadFilter();
    source.buffer=noise;filter.type=type;filter.Q.value=Q;
    filter.frequency.setValueAtTime(freq,start);filter.frequency.exponentialRampToValueAtTime(end,start+length);
    env.gain.setValueAtTime(.0001,start);env.gain.exponentialRampToValueAtTime(gain,start+.004);
    env.gain.exponentialRampToValueAtTime(.0001,start+length);
    source.connect(filter);filter.connect(env);env.connect(master);source.start(start,.10,length+.004);
  }
  return {
    unlock,
    play(name){
      if(!audio || audio.state!=='running' || muted) return;
      switch(name){
        case 'shot':
          grain(4300,410,.255,.76);
          grain(1800,320,.14,.34,'bandpass');
          oscillator('triangle',124,44,.20,.60);
          grain(4840,720,.14,.14,'bandpass',.15);break;
        case 'slug':
          grain(6500,305,.31,.77);oscillator('triangle',152,38,.285,.65);oscillator('sawtooth',67,32,.20,.09);break;
        case 'dry':
          grain(2900,950,.056,.17,'bandpass');break;
        case 'hurt':
          grain(985,240,.19,.32);oscillator('sine',114,46,.18,.34);break;
        case 'dash':
          grain(730,2700,.21,.42,'bandpass',0,.33);oscillator('sine',84,208,.15,.11);break;
        case 'pulse':
          grain(2600,160,.38,.45);oscillator('sine',370,42,.37,.33);oscillator('triangle',91,52,.32,.25,.05);break;
        case 'finish':
          grain(1400,410,.26,.53);oscillator('triangle',150,41,.24,.42);grain(3100,970,.12,.21,'bandpass',.14);break;
        case 'pickup':
          oscillator('sine',494,675,.12,.16);oscillator('triangle',740,990,.18,.11,.06);break;
        case 'plasma':
          oscillator('triangle',370,96,.22,.17);grain(1100,680,.16,.14,'bandpass');break;
        case 'stagger':
          oscillator('triangle',438,211,.15,.105);oscillator('sine',640,810,.11,.08,.04);break;
        case 'step':
          grain(260,124,.13,.11,'bandpass');break;
        case 'land':
          grain(355,104,.15,.18);break;
        case 'warn':
          oscillator('sine',216,188,.17,.19);oscillator('triangle',172,138,.23,.12,.13);break;
        case 'wave':
          oscillator('triangle',155,223,.25,.13);oscillator('sine',250,398,.38,.12,.12);break;
        case 'win':
          for(const [i,n] of [196,261.6,329.6,392,523.2].entries()) oscillator('triangle',n,n,.76,.11,i*.108);
          grain(660,330,.68,.22);break;
        case 'fail':
          oscillator('triangle',143,33,.91,.35);grain(1100,103,.69,.22);break;
      }
    },
    toggle(){
      muted=!muted;
      if(master) master.gain.setTargetAtTime(muted?0:.46,audio.currentTime,.05);
      return muted;
    }
  };
}
