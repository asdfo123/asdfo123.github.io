import { laneX, sizeScene, buildNotes, flash, drawScene } from './scene.js';
import { chart, BEAT, DURATION, FIRST } from './chart.js';
import * as audio from './audio.js';

const $=id=>document.getElementById(id);
const els={};
for(const id of ['life','mode','clock','difficulty','pause','sound','soundText','progress','accuracy','offset','timingRange','timingMark','streak','combo','verdict','deck','deckAction','deckHint','dialog','dialogTitle','dialogSub','howto','primary','result'])els[id]=$(id);
const keys=new Map(Object.entries({ArrowLeft:0,KeyA:0,ArrowDown:1,KeyS:1,ArrowUp:2,KeyW:2,ArrowRight:3,KeyD:3}));
const directions=['Left','Down','Up','Right'];
const noteStates=chart.map(n=>({...n}));
const rows=[...new Set(chart.map(n=>n.tick))].map(tick=>({tick,notes:noteStates.filter(n=>n.tick===tick)}));
const rowByTick=new Map(rows.map(r=>[r.tick,r]));
const held=laneX.map(()=>new Set()),heldVisual=[false,false,false,false];
const yay=laneX.map((x,lane)=>{
  const el=document.createElement('span');el.className='yay';el.style.left=(x-47)+'px';$('holds').append(el);
  const b=document.createElement('button');b.setAttribute('aria-label',directions[lane]+' lane');b.tabIndex=-1;$('pads').append(b);
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(lane,'p'+e.pointerId);});
  b.addEventListener('pointerup',e=>lift(lane,'p'+e.pointerId));
  b.addEventListener('lostpointercapture',e=>lift(lane,'p'+e.pointerId));
  return el;
});
buildNotes(chart);
const now=()=>performance.now()/1000;
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const windowSec=.135;
const totalHolds=chart.filter(n=>n.duration>0).length;
const colors={perfect:0xffe134,great:0x72ff92,good:0x5adfff};
let mode='demo',anchor=now(),pausedAt=0,lastFrame=now(),lastCount=-1;
let stats,verdictUntil=-1,trackGeneration=0,audioReady=false;
const yayUntil=[0,0,0,0];
function time(){return mode==='paused'||mode==='clear'||mode==='failed'?pausedAt:now()-anchor;}
function clearKeys(){held.forEach(s=>s.clear());heldVisual.fill(false);}
function fresh(){
  clearKeys();
  stats={life:.77,earned:0,count:0,combo:0,max:0,perfect:0,great:0,good:0,miss:0,holds:0,drops:0,offset:null};
  noteStates.forEach((n,i)=>{
    n.state='open';n.grade=null;
    // The preview uses the same judging path as keyboard play.
    n.demoDelay=.045*Math.sin(n.tick*17.871+1.95)+.013*Math.cos(i*6.7);
  });
  rows.forEach(r=>{r.resolved=false;});
  yay.forEach(el=>el.textContent='');yayUntil.fill(-1);verdictUntil=-1;
  els.verdict.textContent='';lastCount=-1;els.dialog.hidden=true;
}
function modeUI(){
  const label={demo:'PREVIEW',playing:'ON STAGE',paused:'PAUSED',clear:'CLEARED',failed:'FAILED'};
  els.mode.lastElementChild.textContent=label[mode];
  const play=mode==='playing';
  els.pause.lastElementChild.textContent=play?'Pause':mode==='paused'?'Resume':'Play';
  els.deckAction.innerHTML=mode==='demo'?'Play chart <b>↵</b>':play?'← &nbsp; ↓ &nbsp; ↑ &nbsp; →':mode==='paused'?'Resume <b>↵</b>':'Play again <b>↵</b>';
  els.deckHint.textContent=play?'A     S     W     D':'ARROW KEYS  /  WASD';
  els.deckHint.style.whiteSpace=play?'pre':'normal';
  els.deck.title=play?'Pause chart':mode==='paused'?'Resume chart':'Start chart';
  $('pads').style.pointerEvents=els.dialog.hidden?'auto':'none';
}
function startAudio(){
  const generation=++trackGeneration;
  audio.unlock().then(()=>{
    audioReady=true;
    if(generation===trackGeneration&&mode==='playing')audio.playMusic(time());
  }).catch(()=>{els.soundText.textContent='Audio unavailable';});
}
function start(){
  audio.stopMusic();fresh();mode='playing';anchor=now()+4*BEAT;modeUI();startAudio();renderHUD(time());
}
function demo(){
  fresh();mode='demo';anchor=now()-2.97;
  // Advance the preview to a representative bar before its first drawn frame.
  for(let at=-.1;at<2.97;at+=.01)advance(at,true,true);
  modeUI();renderHUD(time());
}
function pause(){
  if(mode!=='playing')return;
  pausedAt=time();mode='paused';trackGeneration++;audio.stopMusic();clearKeys();
  els.dialogTitle.textContent='Paused';els.dialogSub.textContent='Midnight Special  /  Love Machineguns';
  els.result.replaceChildren();els.howto.hidden=false;els.primary.textContent='Resume chart   ↵';els.dialog.hidden=false;modeUI();
}
function resume(){
  if(mode!=='paused')return;
  anchor=now()-pausedAt;mode='playing';els.dialog.hidden=true;modeUI();startAudio();
  // Give the player time to re-grip an active hold after pausing.
  for(const n of noteStates)if(n.state==='holding')n.regrip=pausedAt+.16;
}
function toggle(){
  if(mode==='playing')pause();else if(mode==='paused')resume();else start();
}
function finish(won,t){
  if(mode!=='playing')return;
  pausedAt=t;mode=won?'clear':'failed';audio.stopMusic();audio.endTone(won);clearKeys();
  const accuracy=stats.count?stats.earned/stats.count*100:0;
  const rank=accuracy>=98?'S':accuracy>=90?'A':accuracy>=80?'B':accuracy>=65?'C':'D';
  els.dialogTitle.textContent=won?'Stage clear':'Stage failed';
  els.dialogSub.textContent=won?'Midnight Special   /   Rank '+rank:'Life depleted   /   Midnight Special';
  els.result.replaceChildren();
  for(const [label,value] of [['Accuracy',accuracy.toFixed(2)+'%'],['Max combo',stats.max],['Perfect',stats.perfect],['Great',stats.great],['Good',stats.good],['Miss',stats.miss],['Holds',stats.holds+' / '+totalHolds],['Rows played',rows.filter(r=>r.resolved).length+' / '+rows.length]]){
    const cell=document.createElement('div'),name=document.createElement('span'),num=document.createElement('strong');
    cell.className='stat';name.textContent=label;num.textContent=value;cell.append(name,num);els.result.append(cell);
  }
  els.primary.textContent='Play again   ↵';els.howto.hidden=true;els.dialog.hidden=false;modeUI();
}
function setVerdict(text,t){
  els.verdict.textContent=text;verdictUntil=t+.4;
}
function resolveRow(n,quiet){
  const row=rowByTick.get(n.tick);
  if(row.resolved||row.notes.some(el=>el.grade===null))return;
  row.resolved=true;
  if(row.notes.some(el=>el.grade==='miss')){stats.combo=0;return;}
  stats.combo++;stats.max=Math.max(stats.max,stats.combo);
  if(!quiet)els.combo.animate([{transform:'scale(1.065)'},{transform:'scale(1)'}],{duration:125});
}
function judge(n,delta,t,quiet){
  const abs=Math.abs(delta);
  const g=abs<=.033?'perfect':abs<=.083?'great':'good';
  n.grade=g;n.state=n.duration?'holding':'hit';n.regrip=-1;
  stats[g]++;stats.count++;stats.earned+=Math.exp(-Math.pow(delta/.077,2));stats.offset=Math.round(delta*1000);
  stats.life=limit(stats.life+(g==='perfect'?.0032:g==='great'?.0013:-.008),0,1);
  if(!quiet){flash(n.lane,colors[g]);if(mode==='playing')audio.tick(n.lane);}
  resolveRow(n,quiet);
}
function miss(n,t){
  n.grade='miss';n.state='missed';stats.count++;stats.miss++;stats.life=Math.max(0,stats.life-.076);
  stats.offset=null;stats.combo=0;setVerdict('MISS',t);audio.missTone();resolveRow(n,false);
}
function endHold(n,ok,t,quiet=false){
  n.state=ok?'complete':'dropped';stats.count++;
  if(ok){stats.holds++;stats.earned++;stats.life=Math.min(1,stats.life+.018);}
  else {stats.drops++;stats.combo=0;stats.life=Math.max(0,stats.life-.09);}
  if(!quiet){
    yay[n.lane].textContent=ok?'YAY~':'NG';yayUntil[n.lane]=t+.66;
    if(mode==='playing'){if(ok)audio.releaseTone();else audio.missTone();}
  }
}
function press(lane,id){
  if(mode==='demo'){start();return;}
  if(mode!=='playing'||held[lane].has(id))return;
  const already=held[lane].size>0;held[lane].add(id);
  if(already)return;
  const t=time();
  let best=null,near=windowSec;
  for(const n of noteStates){
    if(n.lane!==lane||n.state!=='open')continue;
    const d=Math.abs(t-n.time);if(d<=near){near=d;best=n;}
  }
  if(best){judge(best,t-best.time,t,false);renderHUD(t);}
  else flash(lane,0xd5ddff,.36);
}
function lift(lane,id){
  if(!held[lane].delete(id)||held[lane].size||mode!=='playing')return;
  const t=time(),hold=noteStates.find(n=>n.lane===lane&&n.state==='holding'&&n.time+n.duration>t-.3);
  if(hold)endHold(hold,t>=hold.time+hold.duration-.075,t);
}
function advance(t,auto,quiet=false){
  for(const n of noteStates){
    if(n.state==='open'){
      if(auto&&t>=n.time+n.demoDelay)judge(n,n.demoDelay,t,quiet);
      else if(!auto&&t>n.time+windowSec)miss(n,t);
    }
    if(n.state==='holding'){
      if(t>=n.time+n.duration)endHold(n,auto||held[n.lane].size>0,t,quiet);
      else if(!auto&&!held[n.lane].size&&t>n.regrip)endHold(n,false,t,quiet);
    }
  }
  if(!auto&&stats.life<=0)finish(false,t);
  else if(t>=DURATION+.42){if(auto)demo();else finish(true,t);}
}
function renderHUD(t){
  const pct=stats.life*100;
  els.life.firstElementChild.style.transform='scaleX('+stats.life+')';
  els.life.setAttribute('aria-valuenow',Math.round(pct));
  els.life.classList.toggle('full',pct>=99.95);els.life.classList.toggle('danger',pct<26);
  els.accuracy.textContent=stats.count?(100*stats.earned/stats.count).toFixed(2)+'%':'—';
  const offset=stats.offset;
  els.offset.textContent=offset===null?'—':offset>0?'+'+offset:String(offset).replace('-','−');
  els.offset.style.color=offset===null?'#f2f2ef':Math.abs(offset)<34?'#befff1':Math.abs(offset)<84?'#ffffa2':'#b0e9ff';
  const mark=limit((offset||0)/135,-1,1)*50;
  els.timingRange.style.left=(50+Math.min(0,mark))+'%';els.timingRange.style.width=Math.abs(mark)+'%';
  els.timingMark.style.left='50%';
  if(els.streak.dataset.value!==String(stats.combo)){
    els.streak.dataset.value=String(stats.combo);
    els.streak.setAttribute('aria-label',String(stats.combo));
    const digits=Array.from(String(stats.combo),digit=>{
      const el=document.createElement('i');el.className='digit';
      el.style.backgroundPosition=(-56*Number(digit))+'px 0';return el;
    });
    const value=document.createElement('span');value.hidden=true;value.textContent=stats.combo;
    els.streak.replaceChildren(value,...digits);
  }
  els.clock.textContent='0:'+String(limit(Math.floor(t),0,24)).padStart(2,'0')+' / 0:24';
  els.progress.firstElementChild.style.transform='scaleX('+limit(t/DURATION,0,1)+')';
  if(mode==='playing'&&t<0){
    const beat=Math.max(1,Math.ceil(-t/BEAT));
    els.verdict.textContent=String(beat);els.verdict.style.opacity='1';
    if(beat!==lastCount){if(audioReady)audio.countTone(beat===1);lastCount=beat;}
  }else els.verdict.style.opacity=String(limit((verdictUntil-t)/.12,0,1));
  yay.forEach((el,i)=>el.style.opacity=String(limit((yayUntil[i]-t)/.2,0,1)));
}
function mute(){
  audio.toggleMute();els.soundText.textContent=audio.isMuted()?'Muted':'Sound';
  els.sound.setAttribute('aria-pressed',String(!audio.isMuted()));
  if(mode==='playing'&&!audioReady)startAudio();
}
addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(keys.has(e.code)){e.preventDefault();if(!e.repeat)press(keys.get(e.code),e.code);return;}
  if(!['Space','Enter','KeyR','KeyM','Escape'].includes(e.code))return;
  e.preventDefault();if(e.repeat)return;
  if(e.code==='KeyR')start();
  else if(e.code==='KeyM')mute();
  else if(e.code==='Escape'){if(mode==='playing')pause();else if(mode==='paused')resume();}
  else if(e.code==='Enter'&&document.activeElement instanceof HTMLButtonElement&&document.activeElement.offsetWidth>0)document.activeElement.click();
  else toggle();
});
addEventListener('keyup',e=>{if(keys.has(e.code)){e.preventDefault();lift(keys.get(e.code),e.code);}});
els.deck.addEventListener('click',toggle);els.pause.addEventListener('click',toggle);els.primary.addEventListener('click',toggle);
$('retry').addEventListener('click',start);els.sound.addEventListener('click',mute);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
addEventListener('blur',pause);
function resize(){
  const w=innerWidth,h=innerHeight,logical=w/h<1.08?Math.max(525,722*w/h):1280;
  const cw=Math.min(w,h*2.2),ch=Math.min(h,cw/(logical===1280?1.1:.64));
  const stage=$('stage');stage.style.width=logical+'px';stage.style.left=(w-cw)/2+'px';stage.style.top=(h-ch)/2+'px';
  stage.style.transform='scale('+cw/logical+','+ch/722+')';
  stage.classList.toggle('narrow',logical<1000);sizeScene(cw,ch,logical);
}
resize();addEventListener('resize',resize);
demo();
function frame(){
  const stamp=now(),dt=Math.min(.2,stamp-lastFrame);lastFrame=stamp;
  if(mode==='playing'||mode==='demo')advance(time(),mode==='demo');
  const t=time();renderHUD(t);
  for(let i=0;i<4;i++)heldVisual[i]=held[i].size>0||noteStates.some(n=>n.lane===i&&n.state==='holding');
  drawScene(t,mode==='paused'?0:dt,noteStates,heldVisual,(t-FIRST)/BEAT);
  requestAnimationFrame(frame);
}
frame();
