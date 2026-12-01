import {View} from './renderer.js';
import {RADIUS,contactMaze} from './courses.js';
import {Sound} from './audio.js';
import {TAU,clamp} from './art.js';

const $=id=>document.getElementById(id);
const screen=$('screen'),overlay=$('overlay'),hud=$('hud'),notice=$('notice'),tag=$('cameraTag');
const view=new View(screen),sound=new Sound(),keys=new Set();
const preferences='neverball.challenge.v1.';
function load(key,def){try{return JSON.parse(localStorage.getItem(preferences+key))??def;}catch{return def;}}
function save(key,value){try{localStorage.setItem(preferences+key,JSON.stringify(value));return true;}catch{return false;}}
let board,mode='play',phaseTime=0,elapsed=0,camTagTime=0,noticeTime=0,accumulator=0;
let points=314,balls=5,coins=0,clock=0,unlockedAt=null,hasMoved=false,autoCam=true;
let startScore=314,startBalls=5,rankMode='Best Times',runRecord=null,rankList=[],tally=-1,replay=null,replayTime=0,replayIndex=0;
let rollSpeed=0,replayReturn=null,lastDrawnClock='',currentRun,timeInRun=0,nextSample=0;
let name=String(load('name','Player')).slice(0,12),savedRun=load('replay',null),pauseOrigin='play';
const s={ball:{x:0,y:RADIUS,z:0,vx:0,vy:0,vz:0,falling:false},yaw:0,tiltX:0,tiltZ:0,overview:0};
const touch={id:null,x:0,y:0,dx:0,dy:0};
const clockParts=t=>{
  const cs=Math.max(0,Math.floor(t*100+.00001));
  return [Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0'),String(cs%100).padStart(2,'0')];
};
function showNotice(text,kind='fire',seconds=.65){
  notice.replaceChildren();const b=document.createElement('b');b.className=kind;b.textContent=text;
  notice.append(b);notice.hidden=false;noticeTime=seconds;
}
function cameraTag(){camTagTime=2.3;tag.textContent=autoCam?'Chase Camera':'Manual Camera';tag.hidden=false;}
function clearUI(){overlay.hidden=true;overlay.replaceChildren();overlay.className='';notice.hidden=true;tag.hidden=true;noticeTime=camTagTime=0;}
function hudUpdate(){
  $('balls').textContent=balls;$('score').textContent=points;$('coins').textContent=coins;$('goal').textContent=Math.max(0,50-coins);
  const [sec,frac]=clockParts(clock);
  if(lastDrawnClock!==sec){$('seconds').textContent=sec;lastDrawnClock=sec;}
  $('hundredths').textContent=frac;
}
function bump(id){const e=$(id);e.classList.remove('bump');void e.offsetWidth;e.classList.add('bump');}
function snapshot(){
  let initial=12;
  for(const c of board.coins){
    if(c.value===1&&initial>0&&c.z<0){c.taken=true;initial--;}
  }
}
function sample(){
  const b=s.ball;
  currentRun.frames.push([timeInRun,b.x,b.y,b.z,s.yaw,s.tiltX,s.tiltZ,coins,clock].map(n=>Math.round(n*1000)/1000));
}
function begin(level,opening=false,brief=true){
  clearUI();keys.clear();touch.id=null;touch.dx=touch.dy=0;
  board=view.use(level);startScore=points;startBalls=balls;
  for(const c of board.coins)c.taken=false;
  const spawn=board.spawn;
  Object.assign(s.ball,{x:spawn.x,y:board.height(spawn.x,spawn.z)+RADIUS,z:spawn.z,vx:0,vz:0,vy:0,falling:false});
  s.yaw=spawn.yaw;s.tiltX=opening?-.062:0;s.tiltZ=opening?.137:0;
  coins=opening?12:0;clock=opening?167.95:board.limit;
  if(opening)snapshot();
  elapsed=board.limit-clock;unlockedAt=null;rollSpeed=0;hasMoved=false;accumulator=0;timeInRun=0;nextSample=.08;
  runRecord=null;tally=-1;s.overview=brief?1:0;
  currentRun={version:1,level,opening,points,balls,frames:[],events:[]};sample();
  hud.hidden=brief;hudUpdate();phaseTime=0;mode=brief?'brief':'play';replay=null;
  if(brief)briefUI();
}
function briefUI(){
  overlay.hidden=false;overlay.className='shaded';
  overlay.innerHTML='<div class="brief"><h1 class="fire">Level '+board.level+'</h1><h2>Neverball Easy: Challenge Mode</h2><p></p></div>';
  overlay.querySelector('p').innerHTML=board.level===13?'Half-pipes can be fun,<br>but they make it easy to fall out.<br>Don’t over accelerate and you will<br>be able to stay in control.':'Collect 50 coins to open the goal.<br>Roll through the gaps in the rings<br>and find the striped target.';
}
function ready(){
  mode='ready';phaseTime=0;clearUI();cameraTag();showNotice('Ready?','fire',2);sound.ready();
}
function go(){
  mode='play';phaseTime=0;s.overview=0;hud.hidden=false;showNotice('GO!','go',.68);sound.go();cameraTag();
}
function pickup(index){
  const c=board.coins[index];c.taken=true;coins+=c.value;
  currentRun.events.push([Math.round(timeInRun*1000)/1000,index]);
  sound.coin(c.value);view.pickup(c);bump('coins');if(coins-c.value<50)bump('goal');
  if(unlockedAt===null && coins>=50){
    unlockedAt=elapsed;board.setOpen(true);view.flashGoal();sound.unlocked();
  }
}
function lose(reason){
  if(mode!=='play')return;
  balls--;mode=balls?'lose':'over';phaseTime=0;keys.clear();rollSpeed=0;sound.fail();hudUpdate();
  if(balls){showNotice(reason,'fire',2);return;}
  clearUI();hud.hidden=true;
  basic('Game Over','Your last ball is gone.',[['Play Again',newChallenge]]);
}
function newChallenge(){points=314;balls=5;begin(12,true,false);screen.focus({preventScroll:true});}
function win(){
  if(mode!=='play')return;
  sample();mode='won';phaseTime=0;hud.hidden=true;keys.clear();clearUI();sound.win();view.flashGoal();rollSpeed=0;
  runRecord={id:Date.now()+'-'+Math.round(Math.random()*1e5),name,level:board.level,time:elapsed,unlock:unlockedAt,coins};
  rankList=load('records'+board.level,[]);if(!Array.isArray(rankList))rankList=[];
  const isRecord=!rankList.length||rankList.every(r=>r.time>elapsed)||rankList.every(r=>r.coins<coins)||rankList.every(r=>r.unlock>unlockedAt);
  runRecord.title=isRecord?'New Record':'Goal!';
  rankList.push(runRecord);rankList=rankList.slice(-160);save('records'+board.level,rankList);
  rankMode='Best Times';tally=-1;recordUI();
}
function retry(){points=startScore;begin(board.level,false,true);}
function bank(){points=startScore+coins;balls=startBalls+Math.floor(points/100)-Math.floor(startScore/100);}
function nextLevel(){
  bank();
  if(board.level===12){begin(13,false,true);return;}
  mode='complete';phaseTime=0;clearUI();hud.hidden=true;
  basic('Challenge Complete','Two courses cleared · Score '+points+' · Balls '+balls,[['Play Again',newChallenge]]);
}
function node(tagName,cls,txt){
  const e=document.createElement(tagName);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;
}
function button(title,handler,cls=''){
  const el=node('button','menuButton '+cls,title);el.type='button';el.onclick=()=>{sound.unlock();handler();};return el;
}
function basic(title,info,actions){
  overlay.replaceChildren();overlay.hidden=false;overlay.className='shaded';
  const c=node('section','basic card');c.append(node('h1','',title));if(info)c.append(node('p','',info));
  const row=node('div','actions');for(const [label,fn] of actions)row.append(button(label,fn));
  c.append(row);overlay.append(c);return c;
}
function recordUI(){
  clearUI();overlay.hidden=false;
  const card=node('section','card record');
  card.innerHTML='<h1 class="plate"></h1><div class="plate"><div class="statline"><span>Coins</span><b class="fire" id="wonCoins"></b><span>Score</span><b class="fire" id="wonScore"></b><span>Balls</span><b class="fire" id="wonBalls"></b></div><div class="lives" aria-label="Balls remaining"></div></div><div class="ranks"><div class="tablebox plate"><h2 class="fire"></h2><table><tbody></tbody></table></div><div class="tabs"></div></div><div class="actions"></div>';
  card.querySelector('h1').textContent=runRecord.title;
  const tabs=card.querySelector('.tabs');
  for(const cat of ['Most Coins','Best Times','Fast Unlock']){
    tabs.append(button(cat,()=>{rankMode=cat;recordUI();},cat===rankMode?'active':''));
  }
  tabs.append(button('Change Name',changeName,'name'));
  const actions=card.querySelector('.actions');
  actions.append(button('Save Replay',saveReplay),button('Retry Level',retry),button('Next Level',nextLevel,'actionDefault'));
  card.querySelector('h2').textContent=rankMode;
  const sorted=[...rankList].sort((a,b)=>rankMode==='Most Coins'?b.coins-a.coins||a.time-b.time:rankMode==='Fast Unlock'?a.unlock-b.unlock:a.time-b.time);
  const tbody=card.querySelector('tbody');
  for(const [i,r] of [sorted[0],sorted[1],sorted[2],runRecord].entries()){
    const tr=node('tr',i===3?'separate':'');if(r){
      const t=clockParts(rankMode==='Fast Unlock'?r.unlock:r.time);
      const left=node('td','fire',t[0]);left.append(node('small','',t[1]));
      tr.append(left,node('td',r.id===runRecord.id?'current':'',r.name),node('td','fire',r.coins));
    }else{tr.append(node('td','','—'),node('td','','—'),node('td','','—'));}
    tbody.append(tr);
  }
  overlay.append(card);tally=-1;updateTally();
}
function updateTally(){
  const count=Math.min(coins,Math.floor(Math.max(0,phaseTime-.95)*36));
  if(tally===count||!$('wonCoins'))return;
  tally=count;const total=startScore+count,remain=startBalls+Math.floor(total/100)-Math.floor(startScore/100);
  $('wonCoins').textContent=coins-count;$('wonScore').textContent=total;$('wonBalls').textContent=remain;
  const life=overlay.querySelector('.lives');life.replaceChildren();
  for(const [i,label] of ['I','II','III','IV','V'].entries())life.append(node('span',i<remain?'':'gone',label));
}
function changeName(){
  mode='name';
  const box=basic('Change Name','',[]);
  const form=node('form','nameForm'),input=node('input','');
  input.value=name;input.maxLength=12;input.setAttribute('aria-label','Player name');
  const ok=node('button','menuButton','OK');form.append(input,ok);box.append(form);
  form.onsubmit=e=>{e.preventDefault();name=input.value.trim()||'Player';save('name',name);runRecord.name=name;save('records'+board.level,rankList);mode='won';recordUI();};
  input.focus();input.select();
}
function saveReplay(){
  if(!runRecord)return;
  savedRun={...currentRun,record:{...runRecord}};save('replay',savedRun);
  const url=URL.createObjectURL(new Blob([JSON.stringify(savedRun)],{type:'application/json'}));
  const a=node('a','');a.href=url;a.download='neverball-level-'+board.level+'-replay.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  const el=overlay.querySelector('.actions button');el.textContent='Watch Replay';el.onclick=()=>playReplay(savedRun);
}
function pause(){
  if(!['play','replay'].includes(mode))return;
  pauseOrigin=mode;mode='pause';keys.clear();touch.dx=touch.dy=0;clearUI();
  const box=basic('Paused','Level '+board.level+' · Neverball Easy',[]);
  const guide=node('div','controls');
  for(const [key,fun] of [['W A S D / Arrows','Tilt the floor'],['Space','Brake'],['Q / E','Rotate camera'],['C','Switch camera'],['R','Retry level'],['Esc / P','Resume']]){
    const r=node('div','');r.append(node('b','',key),node('span','',fun));guide.append(r);
  }
  const row=box.querySelector('.actions');box.insertBefore(guide,row);
  row.append(button('Resume',resume,'actionDefault'));
  if(pauseOrigin==='replay')row.append(button('End Replay',finishReplay));
  else row.append(button('Retry Level',retry));
  const sub=node('div','subactions');
  const mute=button(sound.muted?'Sound Off':'Sound On',()=>{sound.mute();mute.textContent=sound.muted?'Sound Off':'Sound On';});
  sub.append(mute);
  if(savedRun && pauseOrigin==='play')sub.append(button('Watch Replay',()=>playReplay(savedRun)));
  box.append(sub);sound.motion(0);
}
function resume(){mode=pauseOrigin;clearUI();hud.hidden=false;keys.clear();screen.focus({preventScroll:true});}
function playReplay(run){
  if(!run||!run.frames?.length)return;
  replayReturn={mode,boardLevel:board.level,s:{...s,ball:{...s.ball}},coins,clock,points,balls,unlockedAt,
    taken:board.coins.map(c=>c.taken),phaseTime,rot:view.ball.quaternion.clone()};
  clearUI();board=view.use(run.level);board.coins.forEach(c=>c.taken=false);if(run.opening)snapshot();
  replay=run;replayTime=0;replayIndex=0;mode='replay';hud.hidden=false;points=run.points;balls=run.balls;unlockedAt=null;s.overview=0;
  showNotice('Replay','fire',.65);tag.textContent='Replay';tag.hidden=false;camTagTime=Infinity;
}
function finishReplay(){
  if(!replayReturn)return;
  const r=replayReturn;replay=null;replayReturn=null;board=view.use(r.boardLevel);
  r.taken.forEach((on,i)=>board.coins[i].taken=on);Object.assign(s,r.s);view.ball.quaternion.copy(r.rot);
  coins=r.coins;clock=r.clock;points=r.points;balls=r.balls;unlockedAt=r.unlockedAt;phaseTime=r.phaseTime;board.setOpen(unlockedAt!==null);
  clearUI();mode=r.mode;hudUpdate();
  if(mode==='won'){hud.hidden=true;recordUI();}else{mode='play';pause();}
}
function replayStep(dt){
  replayTime+=dt;const frames=replay.frames;
  while(replayIndex+1<frames.length && frames[replayIndex+1][0]<=replayTime)replayIndex++;
  const a=frames[replayIndex],b=frames[Math.min(frames.length-1,replayIndex+1)],f=clamp((replayTime-a[0])/(b[0]-a[0]||1),0,1);
  const v=i=>a[i]+(b[i]-a[i])*f;
  view.roll(v(1)-s.ball.x,v(3)-s.ball.z);
  Object.assign(s.ball,{x:v(1),y:v(2),z:v(3)});s.yaw=v(4);s.tiltX=v(5);s.tiltZ=v(6);coins=a[7];clock=v(8);
  for(const [when,index] of replay.events){
    if(when>replayTime)break;
    const c=board.coins[index];if(!c.taken){c.taken=true;view.pickup(c);sound.coin(c.value);}
  }
  board.setOpen(coins>=50);hudUpdate();if(replayTime>frames.at(-1)[0]+.65)finishReplay();
}
const angleDifference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function physics(dt){
  const b=s.ball,oldX=b.x,oldZ=b.z;
  const k=(a,b)=>keys.has(a)||keys.has(b)?1:0;
  let lateral=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+touch.dx;
  let forward=k('KeyW','ArrowUp')-k('KeyS','ArrowDown')-touch.dy;
  const len=Math.hypot(lateral,forward);if(len>1){lateral/=len;forward/=len;}
  const orbit=(Number(keys.has('KeyE'))-Number(keys.has('KeyQ')));
  if(orbit)s.yaw+=orbit*dt*1.9;
  if(len>.01||keys.has('Space'))hasMoved=true;
  if(b.falling){
    b.vy-=15*dt;b.y+=b.vy*dt;b.x+=b.vx*dt;b.z+=b.vz*dt;
    if(b.y<-6)lose('Fall-out!');return;
  }
  if(!hasMoved)return;
  const sn=Math.sin(s.yaw),cs=Math.cos(s.yaw);
  const ax=sn*forward+cs*lateral,az=-cs*forward+sn*lateral;
  const smooth=1-Math.exp(-dt*7.4);
  s.tiltX+=(ax*.315-s.tiltX)*smooth;s.tiltZ+=(az*.315-s.tiltZ)*smooth;
  const gx=Math.sin(s.tiltX)*39,gz=Math.sin(s.tiltZ)*39;
  let sx=0,sz=0;
  if(board.level===13){
    sx=(board.height(b.x+.008,b.z)-board.height(b.x-.008,b.z))/.016;
    sz=(board.height(b.x,b.z+.008)-board.height(b.x,b.z-.008))/.016;
  }
  const normalForce=(gx*sx+gz*sz+10.8)/(1+sx*sx+sz*sz);
  b.vx+=(gx-sx*normalForce)*dt;b.vz+=(gz-sz*normalForce)*dt;
  const friction=Math.exp(-dt*(keys.has('Space')?9.8:.46));
  b.vx*=friction;b.vz*=friction;
  const speed=Math.hypot(b.vx,b.vz);
  if(speed>10.3){b.vx*=10.3/speed;b.vz*=10.3/speed;}
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  if(board.level===12)contactMaze(board,b,v=>sound.hit(v));
  if(!board.inside(b.x,b.z)){
    b.falling=true;b.vy=board.level===13?clamp(sx*b.vx+sz*b.vz,-2,5):0;return;
  }
  b.y=board.height(b.x,b.z)+RADIUS;
  view.roll(b.x-oldX,b.z-oldZ);
  rollSpeed=Math.hypot(b.vx,b.vz);
  if(autoCam&&!orbit&&forward>=0 && rollSpeed>1.1 && Math.abs(lateral)<.42){
    const target=Math.atan2(b.vx,-b.vz),delta=angleDifference(target,s.yaw);
    s.yaw+=clamp(delta,-1.55,1.55)*dt*2.25;
  }
  for(let i=0;i<board.coins.length;i++){
    const c=board.coins[i];
    if(!c.taken&&(b.x-c.x)**2+(b.z-c.z)**2+(b.y-c.y-.37)**2<.77**2)pickup(i);
  }
  const g=board.goal;
  if(unlockedAt!==null && Math.hypot(b.x-g.x,b.z-g.z)<.93)win();
}
function keydown(e){
  if(mode==='name'){
    if(e.code==='Escape'){mode='won';recordUI();}return;
  }
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].includes(e.code) && (e.code!=='Tab'||overlay.hidden))e.preventDefault();
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  sound.unlock();const was=keys.has(e.code);keys.add(e.code);if(e.repeat||was)return;
  if(mode==='won'&&e.code==='Enter'&&document.activeElement?.tagName!=='BUTTON'){nextLevel();return;}
  if(mode==='complete'||mode==='over'){if(e.code==='Enter')newChallenge();return;}
  if(mode==='brief'||mode==='ready'){
    if(e.code==='Enter'||e.code==='Space'){if(mode==='brief')ready();else go();}return;
  }
  if(mode==='replay'&&e.code==='Escape'){finishReplay();return;}
  if(['Escape','KeyP','Slash','F1'].includes(e.code)){e.preventDefault();if(mode==='pause')resume();else pause();return;}
  if(mode==='pause')return;
  if(e.code==='KeyR'&&['play','won','lose'].includes(mode)){retry();return;}
  if(mode!=='play')return;
  if(e.code==='KeyC'){autoCam=!autoCam;cameraTag();}
  if(e.code==='KeyM')sound.mute();
}
window.addEventListener('keydown',keydown);
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();touch.dx=touch.dy=0;});
document.addEventListener('visibilitychange',()=>{if(document.hidden && mode==='play')pause();});
$('clock').onclick=()=>{sound.unlock();pause();};
screen.addEventListener('pointerdown',e=>{
  sound.unlock();if(mode!=='play')return;touch.id=e.pointerId;touch.x=e.clientX;touch.y=e.clientY;
  screen.setPointerCapture(e.pointerId);screen.focus({preventScroll:true});
});
screen.addEventListener('pointermove',e=>{
  if(e.pointerId!==touch.id)return;const span=Math.min(innerWidth,innerHeight)*.13;
  touch.dx=clamp((e.clientX-touch.x)/span,-1,1);touch.dy=clamp((e.clientY-touch.y)/span,-1,1);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])screen.addEventListener(event,()=>{touch.id=null;touch.dx=touch.dy=0;});
begin(12,true,false);
let last=null;
function animate(ts){
  const dt=last===null?0:Math.min(.5,(ts-last)/1000);last=ts;
  if(mode!=='pause'&&mode!=='name'){
    phaseTime+=dt;
    if(noticeTime>0 && (noticeTime-=dt)<=0)notice.hidden=true;
    if(camTagTime>0 && (camTagTime-=dt)<=0)tag.hidden=true;
  }
  if(mode==='play'){
    clock=Math.max(0,clock-dt);elapsed=board.limit-clock;timeInRun+=dt;
    if(clock<=0)lose('Time’s Up!');
    accumulator+=dt;
    while(accumulator>=1/120 && mode==='play'){physics(1/120);accumulator-=1/120;}
    if(mode==='play'&&timeInRun>=nextSample){sample();nextSample=timeInRun+.075;}
    hudUpdate();
  }else if(mode==='brief'){
    if(phaseTime>=1.1)ready();
  }else if(mode==='ready'){
    s.overview=clamp(1-phaseTime/.93,0,1)**1.6;
    if(phaseTime>.93)go();
  }else if(mode==='lose'){
    if(phaseTime>1.18)begin(board.level,false,true);
  }else if(mode==='won'){
    updateTally();s.yaw+=dt*.18;
  }else if(mode==='replay')replayStep(dt);
  const visualDt=(mode==='pause'||mode==='name')?0:dt;
  sound.motion(mode==='play'&&!s.ball.falling?rollSpeed:0);
  view.pose(s,visualDt);view.draw();requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
