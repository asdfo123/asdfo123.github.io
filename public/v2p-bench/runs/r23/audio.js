let ctx,music,gain,master,buffer,loading;
let muted=false;
const data=fetch('./assets/midnight.ogg').then(r=>r.arrayBuffer());
export const isMuted=()=>muted;
export async function unlock(){
  if(!ctx){
    ctx=new AudioContext({latencyHint:'interactive'});
    master=ctx.createGain();master.gain.value=muted?0:.78;master.connect(ctx.destination);
    gain=ctx.createGain();gain.gain.value=.92;gain.connect(master);
    loading=data.then(bytes=>ctx.decodeAudioData(bytes)).then(decoded=>{buffer=decoded;});
  }
  await Promise.all([ctx.resume(),loading]);
}
export function stopMusic(){
  if(music){music.stop();music.disconnect();music=undefined;}
}
export function playMusic(t){
  stopMusic();if(!ctx||!buffer||t>=buffer.duration)return;
  music=ctx.createBufferSource();music.buffer=buffer;music.connect(gain);
  music.start(ctx.currentTime+Math.max(0,-t),Math.max(0,t));
}
export function toggleMute(){
  muted=!muted;
  if(master)master.gain.setTargetAtTime(muted?0:.78,ctx.currentTime,.016);
}
function tone(hz,end,duration,volume,type='sine',delay=0) {
  if(!ctx||ctx.state!=='running'||muted)return;
  const o=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime+delay;
  o.type=type;o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(end,at+duration);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.003);g.gain.exponentialRampToValueAtTime(.0001,at+duration);
  o.connect(g);g.connect(master);o.start(at);o.stop(at+duration+.01);
  o.onended=()=>{o.disconnect();g.disconnect();};
}
export function tick(lane){tone([630,770,910,1080][lane],220,.046,.078,'triangle');}
export function releaseTone(){tone(770,1290,.105,.065);}
export function missTone(){tone(120,46,.12,.055,'triangle');}
export function countTone(final){tone(final?950:600,final?720:510,.09,.11);}
export function endTone(won){
  (won?[523,659,784,1046]:[330,247,196]).forEach((f,i)=>tone(f,f*.995,.27,.12,'sine',i*.102));
}
