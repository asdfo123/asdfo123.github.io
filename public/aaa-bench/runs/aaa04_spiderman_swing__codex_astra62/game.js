import * as T from '../../_shared/three.module.js';
import {createCity} from './city.js';
import {makeHero} from './hero.js';
import {Flight,HZ} from './flight.js';
import {skyAndLight,effects} from './atmosphere.js';
import {awaken,setSound,wind,sound} from './audio.js';
import {start,gates,clamp,mix} from './course.js';

const $=id=>document.getElementById(id),view=$('view');
const renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;
const scene=new T.Scene();scene.background=new T.Color(0xa8a1b3);
const camera=new T.PerspectiveCamera(61,1,.18,7000);
const sky=skyAndLight(scene),city=createCity(scene,sky.material.uniforms.dusk.value),hero=makeHero(),fx=effects(scene);
scene.add(hero.object);
const flight=new Flight(city.buildings,onEvent);
const pos=new T.Vector3(),cameraOffset=new T.Vector3(),aim=new T.Vector3(),relative=new T.Vector3(),offset=new T.Vector3(),markerPos=new T.Vector3();
let accumulator=0,last=0,visualTime=0,elapsedFrame=0,forceCamera=true,feedbackLeft=0,muted=false,dialog='',draws=0;
const down=new Set(),touch=new Set();
let drag=null,mouseX=0,mouseY=0,desktopSwing=false,best=0;
try{best=Number(localStorage.getItem('webline-midtown-best'))||0;}catch{}
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.65));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
resize();addEventListener('resize',resize);
for(let i=0;i<23;i++)$('tach').append(document.createElement('i'));
for(let i=-24;i<=24;i++){
  const b=document.createElement('b');b.style.left=(i*18)+'px';const deg=((i*5)%360+360)%360;
  if(i%3)b.className='minor';else b.textContent=({0:'N',45:'NE',90:'E',270:'W',315:'NW'})[deg]??String(deg);
  $('compassTape').append(b);
}
function pretty(t,withFraction=false){
  const sec=Math.floor(t+1e-5);
  const core=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
  return withFraction?core+'.'+String(Math.floor((t*100+.0001)%100)).padStart(2,'0'):core;
}
function message(s){$('feedback').textContent=s;$('feedback').classList.add('show');feedbackLeft=2.15;}
function clearInputs(){down.clear();touch.clear();drag=null;desktopSwing=false;mouseX=mouseY=0;}
function reset(live=false){
  clearInputs();flight.reset(live);forceCamera=true;accumulator=0;visualTime=0;feedbackLeft=0;$('feedback').classList.remove('show');
  $('overlay').hidden=true;dialog='';pos.set(start.x,start.y,start.z);refreshHud();if(live)sound('start');
}
function onEvent(type,detail){
  sound(type);
  if(type==='recover'){forceCamera=true;message(detail+'  /  +3.00 s');}
  if(type==='gate'){fx.burst(gates[flight.gate-1]);message((detail?'Perfect pass':'Relay cleared')+'  /  '+String(flight.gate).padStart(2,'0')+' of 06');}
  if(type==='won'||type==='lost'){
    if(type==='won'&&(!best||flight.time<best)){best=flight.time;try{localStorage.setItem('webline-midtown-best',String(best));}catch{}}
    openDialog(type);
  }
}
const controlRows=[
 ['Bank left / right','A · D / ← · →'],['Pitch down / up','W · S / ↑ · ↓'],['Web swing','Hold Space / Mouse 1'],['Mouse steering','Drag while attached'],['Power dive','Hold Shift'],['Pause / restart','P / R']
];
function stats(rows){$('dialog-body').replaceChildren(...rows.map(([a,b])=>{const row=document.createElement('div'),l=document.createElement('span'),v=document.createElement('strong');row.className='ctrlrow';l.textContent=a;v.textContent=b;row.append(l,v);return row;}));}
function openDialog(type){
  if(type==='help'||type==='pause')flight.pause();
  clearInputs();dialog=type;$('overlay').hidden=false;
  const result=type==='won'||type==='lost';$('secondary').hidden=result;
  if(type==='help'){
    $('dialog-title').textContent='Flight controls';$('dialog-text').textContent='Pass six gold relays in 90 seconds. Release your web to carry momentum into the next glide.';
    stats(controlRows);$('primary').textContent='Return to flight';
  }else if(type==='pause'){
    $('dialog-title').textContent='Flight paused';$('dialog-text').textContent='Midtown Run · Relay '+String(Math.min(6,flight.gate+1)).padStart(2,'0')+' of 06';
    stats([['Elapsed time',pretty(flight.time,true)],['Personal best',best?pretty(best,true):'—']]);$('primary').textContent='Resume flight';
  }else{
    $('dialog-title').textContent=type==='won'?'Route complete':'Time expired';
    $('dialog-text').textContent=type==='won'?'All six Midtown relays cleared.':'The 90-second relay window has closed.';
    stats([['Run time',pretty(flight.time,true)],['Relays cleared',flight.gate+' / 6'],['Perfect passes',String(flight.perfect)],['Personal best',best?pretty(best,true):'—']]);$('primary').textContent='Fly again';
  }
  $('primary').focus({preventScroll:true});
}
function closeDialog(){$('overlay').hidden=true;dialog='';flight.resume();last=0;accumulator=0;document.activeElement?.blur();}
function startInput(){awaken();if(flight.state==='ready')flight.begin();}
function toggleSound(){
  awaken();muted=!muted;setSound(!muted);$('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M15 8q4 4 0 8m3-11q7 7 0 14');$('sound').setAttribute('aria-pressed',String(muted));
}
$('sound').onclick=toggleSound;$('pause').onclick=()=>{awaken();openDialog('pause');};$('help').onclick=()=>{awaken();openDialog('help');};
$('primary').onclick=()=>{awaken();if(dialog==='won'||dialog==='lost')reset(true);else closeDialog();};$('secondary').onclick=()=>reset(true);
const playKeys=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight','Enter']);
addEventListener('keydown',e=>{
  if(playKeys.has(e.code)||e.code==='Escape')e.preventDefault();
  if(e.repeat)return;
  if(e.code==='KeyM'){toggleSound();return;}
  if(e.code==='KeyR'){awaken();reset(true);return;}
  if(e.code==='KeyH'){awaken();if(dialog==='help')closeDialog();else if(!dialog)openDialog('help');return;}
  if(e.code==='Escape'||e.code==='KeyP'){awaken();if(dialog==='help'||dialog==='pause')closeDialog();else if(!dialog)openDialog('pause');return;}
  if(dialog){if(['Enter','Space'].includes(e.code)){e.preventDefault();$('primary').click();}return;}
  if(playKeys.has(e.code)){startInput();down.add(e.code);}
});
addEventListener('keyup',e=>down.delete(e.code));
view.addEventListener('pointerdown',e=>{
  if(dialog||e.button!==0)return;e.preventDefault();startInput();drag={id:e.pointerId,x:e.clientX,y:e.clientY};desktopSwing=true;view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id){mouseX=clamp((e.clientX-drag.x)/105,-1,1);mouseY=clamp((e.clientY-drag.y)/100,-1,1);}});
function releasePointer(e){if(drag&&drag.id===e.pointerId){drag=null;mouseX=mouseY=0;desktopSwing=false;}}
view.addEventListener('pointerup',releasePointer);view.addEventListener('pointercancel',releasePointer);view.addEventListener('lostpointercapture',releasePointer);
view.addEventListener('contextmenu',e=>e.preventDefault());
for(const b of document.querySelectorAll('#touch button')){
  b.onpointerdown=e=>{e.preventDefault();startInput();touch.add(b.dataset.act);b.setPointerCapture(e.pointerId);};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>touch.delete(b.dataset.act);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&flight.state==='running')openDialog('pause');last=0;accumulator=0;});
addEventListener('blur',()=>{clearInputs();if(flight.state==='running')openDialog('pause');});
function readInput(){
  return {steer:Number(down.has('KeyD')||down.has('ArrowRight')||touch.has('right'))-Number(down.has('KeyA')||down.has('ArrowLeft')||touch.has('left'))+mouseX,
    lift:Number(down.has('KeyS')||down.has('ArrowDown')||touch.has('climb'))-Number(down.has('KeyW')||down.has('ArrowUp'))+mouseY,
    dive:down.has('ShiftLeft')||down.has('ShiftRight')||touch.has('dive'),swing:down.has('Space')||desktopSwing||touch.has('swing')};
}
const map=$('map'),mg=map.getContext('2d');
const mapBuildings=city.buildings.filter(b=>b.b===0);
function drawMap(){
  const w=map.width,h=map.height,scale=.48,x=flight.pos.x,z=flight.pos.z,camx=w*.50,camy=h*.68;
  mg.fillStyle='#1f2639';mg.fillRect(0,0,w,h);mg.save();mg.translate(camx,camy);mg.rotate(-flight.yaw*.34-.17);mg.scale(scale,scale);mg.translate(-x,-z);
  mg.fillStyle='#334642';mg.fillRect(81,-500,219,550);
  for(const b of mapBuildings){
    if(Math.abs(b.x-x)>550||Math.abs(b.z-z)>420)continue;
    mg.fillStyle=b.h>125?'#6b7088':b.h>80?'#555d76':'#44506b';
    mg.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,b.d);mg.fillStyle='rgba(194,203,224,.17)';mg.fillRect(b.x-b.w/2,b.z-b.d/2,b.w,2.5);
  }
  mg.lineWidth=4;mg.setLineDash([10,10]);mg.strokeStyle='#eabc72';mg.beginPath();mg.moveTo(start.x,start.z);for(const g of gates)mg.lineTo(g.x,g.z);mg.stroke();mg.setLineDash([]);
  const g=gates[flight.gate];if(g){mg.save();mg.translate(g.x,g.z);mg.rotate(Math.PI/4);mg.fillStyle='#ffd48d';mg.fillRect(-7,-7,14,14);mg.strokeStyle='#ffd48d';mg.lineWidth=2;mg.strokeRect(-11,-11,22,22);mg.restore();}
  mg.translate(x,z);mg.rotate(flight.yaw);mg.beginPath();mg.moveTo(0,-22);mg.lineTo(15,13);mg.lineTo(0,8);mg.lineTo(-15,13);mg.closePath();mg.fillStyle='#ff676a';mg.strokeStyle='#fff4da';mg.lineWidth=4;mg.fill();mg.stroke();mg.restore();
  const gg=mg.createLinearGradient(0,0,w,0);gg.addColorStop(0,'#10192955');gg.addColorStop(.25,'#10192900');gg.addColorStop(.8,'#10192900');gg.addColorStop(1,'#10192955');mg.fillStyle=gg;mg.fillRect(0,0,w,h);
  mg.fillStyle='#171d2cb0';mg.fillRect(w-31,7,23,23);mg.fillStyle='#e9e7f1';mg.font='bold 16px monospace';mg.textAlign='center';mg.fillText('N',w-19,24);
}
function refreshHud(){
  $('passed').innerHTML=String(flight.gate).padStart(2,'0')+' <i>/ 06</i>';
  Array.from($('progress').children).forEach((b,i)=>b.className=i<flight.gate?'hit':i===flight.gate?'current':'');
  $('clock').innerHTML=pretty(flight.time)+'<span>.'+String(Math.floor((flight.time*100+.0001)%100)).padStart(2,'0')+'</span>';
  $('speed').textContent=Math.round(flight.speed*3.6);$('altitude').textContent=Math.round(flight.pos.y)+' M';
  const diving=readInput().dive;
  $('mode').textContent=flight.web?'WEB ATTACHED':'WEB WINGS';$('flightState').textContent=flight.web?'SWING':diving?'DIVE':flight.vy>3?'CLIMB':'GLIDE';$('swingKey').textContent=flight.web?'Release':'Hold to swing';
  $('compassTape').style.transform='translateX('+(-flight.yaw*180/Math.PI*3.6)+'px)';
  const bars=$('tach').children,n=clamp(Math.round(flight.speed/65*bars.length),2,bars.length);
  for(let i=0;i<bars.length;i++)bars[i].className=i<n?(i>=n-3?'hot':'on'):'';
  const gate=gates[flight.gate];if(gate){
    $('markName').textContent='RELAY '+String(flight.gate+1).padStart(2,'0');const dist=Math.hypot(pos.x-gate.x,pos.y-gate.y,pos.z-gate.z);
    $('distance').innerHTML=Math.round(dist)+'<span> M</span>';
  }
  drawMap();wind(flight.speed,flight.state==='running');
}
function render(alpha,dt){
  const running=flight.state==='running',ready=flight.state==='ready';
  if(running||ready)visualTime+=dt;
  const time=visualTime;pos.set(mix(flight.prev.x,flight.pos.x,alpha),mix(flight.prev.y,flight.pos.y,alpha),mix(flight.prev.z,flight.pos.z,alpha));
  const sway=ready?Math.sin(time*.58)*.074:0;
  hero.object.position.copy(pos);hero.object.position.y+=sway;
  hero.object.rotation.y=-flight.yaw*.91;
  hero.update(time,flight.bank+(ready?-.19:0),flight.pitch,flight.swingBlend,flight.side,flight.vy>2?1:0);
  const f=forceCamera?1:1-Math.exp(-dt*6.8);
  const portrait=camera.aspect<.85;
  const heading=flight.yaw*.84;
  const sideOffset=portrait?.65:2.60;
  const cameraPitch=flight.pitch*1.15,cp=Math.cos(cameraPitch),sp=Math.sin(cameraPitch);
  relative.set(Math.sin(heading)*cp,sp,-Math.cos(heading)*cp);
  // Orbit above a dive and drop below a climb, keeping the player inside the shot at every pitch.
  const follow=(portrait?13.4:9.65)+clamp((flight.speed-30)*.016,0,.55),clearance=portrait?1.9:2.1;
  offset.set(Math.sin(heading)*(-cp*follow-sp*clearance)+sideOffset*Math.cos(heading),-sp*follow+cp*clearance,Math.cos(heading)*(cp*follow+sp*clearance)+sideOffset*Math.sin(heading));
  cameraOffset.lerp(offset,f);camera.position.copy(pos).add(cameraOffset);
  aim.copy(pos).addScaledVector(relative,4.5);aim.y+=portrait?.70:.55;
  const shoulder=portrait?.65:2.85;aim.x+=Math.cos(heading)*shoulder;aim.z+=Math.sin(heading)*shoulder;
  camera.up.set(-flight.bank*.115,1,0).normalize();camera.lookAt(aim);
  const fov=60.5+clamp((flight.speed-31)*.22,0,8.5)+flight.kick*.7;
  if(Math.abs(camera.fov-fov)>.015){camera.fov=mix(camera.fov,fov,forceCamera?1:1-Math.exp(-dt*4));camera.updateProjectionMatrix();}
  camera.updateMatrixWorld();sky.position.copy(camera.position);hero.object.updateMatrixWorld(true);
  fx.update({flight,hero,pos,time,dt,reset:forceCamera,live:running});
  if(draws%5===0||forceCamera)city.update(time,pos);forceCamera=false;
  const gate=gates[flight.gate],marker=$('marker');marker.hidden=!gate;
  if(gate){
    markerPos.set(gate.x,gate.y+29,gate.z).project(camera);
    const nx=clamp(markerPos.x,-.89,.89),ny=clamp(markerPos.y,-.56,.57);
    marker.style.left=(nx*.5+0.5)*100+'%';marker.style.top=(.5-ny*.5)*100+'%';
    marker.style.opacity=clamp((Math.abs(pos.z-gate.z)-10)/55,.15,1);
  }
  $('damage').style.opacity=flight.flash;
  if(running&&feedbackLeft>0){feedbackLeft-=dt;if(feedbackLeft<=0)$('feedback').classList.remove('show');}
  if(draws%4===0||flight.state!=='running')refreshHud();
  renderer.render(scene,camera);draws++;
}

function frame(now){
  const delta=last?clamp((now-last)/1000,0,.25):HZ;last=now;
  if(flight.state==='running'){
    accumulator+=delta;const input=readInput();
    while(accumulator+1e-10>=HZ){flight.step(input);accumulator-=HZ;if(flight.state!=='running'){accumulator=0;break;}}
  }else accumulator=0;
  render(flight.state==='running'?clamp(accumulator/HZ,0,1):1,delta);
  requestAnimationFrame(frame);
}
reset(new URLSearchParams(location.search).has('autostart'));
if(new URLSearchParams(location.search).has('inspect'))Object.defineProperty(window,'webline',{get:()=>({state:flight.state,pos:{...flight.pos},time:flight.time,gate:flight.gate,attached:!!flight.web,speed:flight.speed,bank:flight.bank,vx:flight.vx,vy:flight.vy,draws,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,step:HZ})});
requestAnimationFrame(frame);
