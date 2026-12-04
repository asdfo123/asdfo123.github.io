import * as T from '../../_shared/three.module.js';
import {artMaterials,haloTexture,random} from './art.js';
import {createWorld,bounds,breach} from './world.js';
import {createEnemy,createWeapon,createPickup} from './entities.js';
import {effects,makeProjectile} from './effects.js';
import {soundscape} from './audio.js';

const STEP=1/60;
const MOBILE_DPR_CAP=1.75;
const clamp=T.MathUtils.clamp;
const blend=T.MathUtils.lerp;
const search=new URLSearchParams(location.search);
const startImmediately=search.has('autostart');
const labels={health:'INTEGRITY',armor:'SHIELD',ammo:'ROUNDS'};
const $=id=>document.getElementById(id);
const ui=Object.fromEntries([
  'view','damage','flash','dash-fx','objective-label','objective-text','wave','remaining','health','armor','ammo',
  'health-bar','armor-bar','ammo-bar','dash-one','dash-two','pulse-bar','reticle','hit-marker','target','warning',
  'notice','interact','aim-label','end','end-title','end-copy','end-kicker','end-stats','restart-button'
].map(id=>[id,$(id)]));
const waveBars=[...$('wave-bars').children];
const interactionText=ui.interact.lastElementChild;
const scene=new T.Scene(), handsScene=new T.Scene();
const camera=new T.PerspectiveCamera(61,innerWidth/innerHeight,.065,143);
const viewCamera=new T.PerspectiveCamera(53,innerWidth/innerHeight,.045,14);
camera.rotation.order='YXZ';
let renderer,lite=false;
try{
  const canvas=document.createElement('canvas');
  const options={alpha:false,antialias:false,depth:true,stencil:false,powerPreference:'high-performance'};
  const context=canvas.getContext('webgl2',options);
  if(!context) throw new Error('WebGL 2 is unavailable');
  const debug=context.getExtension('WEBGL_debug_renderer_info');
  const gpuName=debug?context.getParameter(debug.UNMASKED_RENDERER_WEBGL):'';
  lite=/swiftshader|llvmpipe|softpipe|software raster/i.test(gpuName) && search.get('quality')!=='high';
  renderer=lite?new T.WebGLRenderer({canvas,context,...options}):new T.WebGLRenderer({...options,antialias:true});
}catch{
  ui['end-kicker'].textContent='CINDER VAULT';
  ui['end-title'].textContent='WEBGL UNAVAILABLE';
  ui['end-copy'].textContent='Enable WebGL 2 and reload the vault in a supported browser.';
  ui['restart-button'].hidden=true;ui.end.hidden=false;
  throw new Error('Cinder Vault requires WebGL 2.');
}
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=!lite;
renderer.shadowMap.type=T.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.needsUpdate=true;
renderer.autoClear=false;
renderer.info.autoReset=false;
renderer.domElement.tabIndex=0;
renderer.domElement.setAttribute('aria-label','Cinder Vault 3D game view');
ui.view.append(renderer.domElement);
const materials=artMaterials(lite), halo=haloTexture(), audio=soundscape();
const world=createWorld(scene,materials,halo,lite);
const weapon=createWeapon(handsScene,materials,halo);
const fx=effects(scene,halo);
const shotLight=new T.PointLight(0xffb76c,0,7,2);
scene.add(shotLight);

const waves=[
  [['husk',0,6.3],['lancer',-5.55,-3.75],['husk',4.53,.18],['husk',-9.3,-8.3]],
  [['lancer',-13.8,13.8],['husk',14.7,8.6],['husk',-13.2,-11.9],['lancer',6.3,-14.15],['husk',1.1,-19.5],['lancer',11.9,-14.0]],
  [['warden',0,-9.4],['husk',-6.25,-13.5],['husk',6.55,-7.6],['lancer',-13.75,-2.6],['lancer',13.4,-11.7]]
];
const wells=[
  ['health',-4.15,10.7],['armor',5.72,13.8],['ammo',4.1,10.55],
  ['ammo',-14.8,2.9],['health',14.25,-3.15],['ammo',-11.65,-16.0],['armor',12.3,-15.85]
];
const enemies=[],projectiles=[],pickups=[];
const keys=new Set(), pressed=new Set(), buttons=new Set(), clicks=new Set();
const player={
  position:new T.Vector3(),previous:new T.Vector3(),vx:0,vz:0,vy:0,yaw:0,pitch:0,
  hp:100,armor:25,ammo:28,dashes:2,dashTimer:0,dashAge:0,dashX:0,dashZ:0,grounded:true
};
let state='live',waveIndex=0,waveWait=0,waveStage='active',kills=0,finishes=0,nextId=0;
let tick=0,elapsed=0,simTime=0,awake=false,arming=0,lastTime=0,accumulator=0,frameDelta=0;
let gameplayRandom=random(3177),action=null,damageFx=0,recoil=0,recoilStyle=false,hitFx=0,pulseCooldown=0;
let fireCooldown=0,fireCount=0,notice='',noticeTimer=0,footStep=0,viewKick=0,lookDrag=false,canLock=true;
let humanAiming=false,shakeX=0,shakeY=0,pixelRatio=1,failAge=0,lastDamageTime=-100,flashFx=0;
let rasterScale=1,slowFrames=0,fastFrames=0,nextResolutionChange=0;
const adaptiveResolution=lite&&search.get('quality')!=='native';
const temp=new T.Vector3();
const UP=new T.Vector3(0,1,0);

function markNotice(text,seconds=1.6){
  notice=text;noticeTimer=seconds;
}
function enemyRemaining(){
  return enemies.filter(e=>!e.dead).length;
}
function pushStart(){
  if(!awake){
    awake=true;arming=1.55;
    markNotice('ASSAULT 01',1.45);
  }
}

function sizeRaster(){
  pixelRatio=Math.min(devicePixelRatio||1,MOBILE_DPR_CAP)*rasterScale;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(innerWidth,innerHeight,false);
}

function paceRaster(now){
  if(!adaptiveResolution || !awake || state!=='live') return;
  if(frameDelta>.09){slowFrames++;fastFrames=0;}
  else if(frameDelta<.035){fastFrames++;slowFrames=0;}
  else{slowFrames=fastFrames=0;}
  if(now<nextResolutionChange) return;
  if(slowFrames>=5&&rasterScale>.61){
    rasterScale=Math.max(.61,rasterScale-.13);
  }else if(fastFrames>=55&&rasterScale<1){
    rasterScale=Math.min(1,rasterScale+.065);
  }else return;
  slowFrames=fastFrames=0;nextResolutionChange=now+1150;
  sizeRaster();
}

function resize(){
  sizeRaster();
  camera.aspect=viewCamera.aspect=innerWidth/innerHeight;
  camera.fov=clamp(61+(1.55-camera.aspect)*11,57,74);
  viewCamera.fov=clamp(53+(1.55-camera.aspect)*10,49,69);
  camera.updateProjectionMatrix();viewCamera.updateProjectionMatrix();
}
addEventListener('resize',resize);
resize();

function reset(immediate){
  for(const group of [enemies,projectiles,pickups]){
    for(const item of group) item.dispose();
    group.length=0;
  }
  state='live';waveIndex=0;waveWait=0;waveStage='active';kills=0;finishes=0;nextId=0;
  tick=0;elapsed=0;simTime=0;awake=false;arming=0;accumulator=0;
  gameplayRandom=random(3177);action=null;damageFx=0;recoil=0;recoilStyle=false;hitFx=0;
  pulseCooldown=0;fireCooldown=0;fireCount=0;notice='';noticeTimer=0;footStep=0;viewKick=0;
  shakeX=0;shakeY=0;failAge=0;lastDamageTime=-100;flashFx=0;
  player.position.set(0,0,15.32);player.previous.copy(player.position);
  Object.assign(player,{vx:0,vz:0,vy:0,yaw:0,pitch:-.021,hp:100,armor:25,ammo:28,dashes:2,dashTimer:0,dashAge:0,dashX:0,dashZ:0,grounded:true});
  keys.clear();pressed.clear();buttons.clear();clicks.clear();
  fx.reset();ui.end.hidden=true;
  spawnWave();
  for(const [type,x,z] of wells) spawnPickup(type,x,z,true);
  if(immediate) pushStart();
  drawHud();
}

function spawnWave(){
  const entries=waves[waveIndex];
  for(let i=0;i<entries.length;i++){
    const [type,gx,gz]=entries[i];
    let x=gx,z=gz;
    if(Math.hypot(x-player.position.x,z-player.position.z)<4.5){
      x=-Math.sign(player.position.x||1)*(7.0+i*1.2);
      z=player.position.z>0?-11.3:-.1+i*2.4;
    }
    for(let n=0; n<10 && blocks(x,z,type==='warden'?1.04:.53);n++){
      x+=x>0?-.62:.62;z+=z>0?-.58:.58;
    }
    const e=createEnemy(scene,type,materials,halo,x,z,++nextId);
    e.yaw=Math.atan2(player.position.x-x,player.position.z-z);
    e.root.rotation.y=e.yaw;enemies.push(e);
    if(waveIndex>0) fx.burst(new T.Vector3(x,1,z),'ash',16);
  }
  waveStage='active';
}

function spawnPickup(type,x,z,alwaysOn=false){
  const p=createPickup(scene,type,materials,halo,x,z,alwaysOn);
  p.phase=gameplayRandom()*6.3;
  if(!alwaysOn){
    const direction=gameplayRandom()*Math.PI*2;
    p.vx=Math.cos(direction)*1.53;p.vz=Math.sin(direction)*1.53;
  }
  pickups.push(p);
}

function blocks(x,z,radius){
  if(x-radius<bounds.left||x+radius>bounds.right||z-radius<bounds.far||z+radius>bounds.near) return true;
  for(const wall of world.walls){
    const dx=Math.max(0,Math.abs(x-wall.x)-wall.hw),dz=Math.max(0,Math.abs(z-wall.z)-wall.hd);
    if(dx*dx+dz*dz<radius*radius) return true;
  }
  return false;
}

function moveBy(p,dx,dz,radius){
  if(!blocks(p.x+dx,p.z+dz,radius)){p.x+=dx;p.z+=dz;return true;}
  let moved=false;
  if(dx&&!blocks(p.x+dx,p.z,radius)){p.x+=dx;moved=true;}
  if(dz&&!blocks(p.x,p.z+dz,radius)){p.z+=dz;moved=true;}
  return moved;
}

function wallDistance(origin,direction,max=64){
  let far=max;
  if(direction.y<-.00001) far=Math.min(far,-origin.y/direction.y);
  const axes=['x','y','z'];
  for(const wall of world.walls){
    const lows=[wall.x-wall.hw,0,wall.z-wall.hd], highs=[wall.x+wall.hw,wall.height,wall.z+wall.hd];
    let t0=0,t1=far;
    for(let i=0;i<3;i++){
      const start=origin[axes[i]], dir=direction[axes[i]];
      if(Math.abs(dir)<.00001){
        if(start<lows[i]||start>highs[i]){t1=-1;break;}
      }else{
        const a=(lows[i]-start)/dir,b=(highs[i]-start)/dir;
        t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b));
        if(t1<t0) break;
      }
    }
    if(t1>=t0) far=Math.min(far,t0);
  }
  for(const [axis,edge] of [['x',direction.x>0?bounds.right:bounds.left],['z',direction.z>0?bounds.near:bounds.far]]){
    if(Math.abs(direction[axis])>.00001){
      const d=(edge-origin[axis])/direction[axis];
      if(d>=0) far=Math.min(far,d);
    }
  }
  return far;
}

function visibleBetween(from,to){
  const dir=temp.subVectors(to,from);
  const distance=dir.length();
  return distance<.001||wallDistance(from,dir.divideScalar(distance),distance)>=distance-.025;
}

function aimDirection(yaw=player.yaw,pitch=player.pitch){
  const flat=Math.cos(pitch);
  return new T.Vector3(-Math.sin(yaw)*flat,Math.sin(pitch),-Math.cos(yaw)*flat);
}
function eye(height=1.75){
  return new T.Vector3(player.position.x,player.position.y+height,player.position.z);
}
function raySphere(origin,dir,x,y,z,radius){
  const dx=x-origin.x,dy=y-origin.y,dz=z-origin.z;
  const t=dx*dir.x+dy*dir.y+dz*dir.z;
  const sq=radius*radius-(dx*dx+dy*dy+dz*dz-t*t);
  if(sq<0) return Infinity;
  const a=t-Math.sqrt(sq),b=t+Math.sqrt(sq);
  return a>=0?a:b>=0?b:Infinity;
}

function rayEnemy(origin,dir,max=63){
  let distance=wallDistance(origin,dir,max),target=null,weak=false;
  for(const foe of enemies){
    if(foe.dead) continue;
    const x=foe.position.x,z=foe.position.z;
    const height=foe.height*(foe.stagger?.88:1), r=foe.radius;
    const head=raySphere(origin,dir,x,height*.89,z,r*.63);
    const chest=raySphere(origin,dir,x,height*.69,z,r*1.08);
    const legs=raySphere(origin,dir,x,height*.34,z,r*.90);
    const t=Math.min(head,chest,legs);
    if(t<distance){
      distance=t;target=foe;weak=t===head;
    }
  }
  return {target,weak,distance};
}

function shoot(slug){
  if(fireCooldown>0 || action || state!=='live') return;
  const cost=slug?2:1;
  if(player.ammo<cost){fireCooldown=.27;audio.play('dry');markNotice('LOW AMMUNITION',.78);return;}
  player.ammo-=cost;
  fireCooldown=slug?.49:.345;
  fireCount++;recoil=1;recoilStyle=slug;flashFx=slug?.56:.4;viewKick=slug?.021:.013;
  audio.play(slug?'slug':'shot');
  const origin=eye(),forward=aimDirection(),right=new T.Vector3().crossVectors(forward,UP).normalize();
  const localUp=new T.Vector3().crossVectors(right,forward).normalize();
  const muzzle=origin.clone().addScaledVector(forward,1.10).addScaledVector(right,.18).addScaledVector(localUp,-.18);
  shotLight.position.copy(muzzle);
  fx.burst(muzzle,'stone',slug?10:6,forward);
  const counts=new Map();
  const pellets=slug?1:9;
  for(let i=0;i<pellets;i++){
    const direction=forward.clone();
    if(i!==0){
      const phi=gameplayRandom()*Math.PI*2,cone=.029+.047*Math.sqrt(gameplayRandom());
      direction.addScaledVector(right,Math.cos(phi)*cone).addScaledVector(localUp,Math.sin(phi)*cone).normalize();
    }
    const ray=rayEnemy(origin,direction,slug?60:48);
    const position=origin.clone().addScaledVector(direction,ray.distance);
    if(i<3 || slug) fx.tracer(muzzle,position,slug);
    if(ray.target){
      const last=counts.get(ray.target)??{damage:0,point:position};
      const falloff=slug?clamp(1-ray.distance*.004,.76,1):clamp(1.13-ray.distance*.040,.23,1);
      last.damage+=(slug?58:6.55)*falloff*(ray.weak?1.27:1);
      counts.set(ray.target,last);
    }else if(i<5 && ray.distance<46){
      fx.burst(position,'stone',slug?12:4,new T.Vector3(-direction.x,.4,-direction.z));
    }
  }
  for(const [e,hit] of counts) takeHit(e,hit.damage,hit.point);
}

function takeHit(e,amount,where,shock=false){
  if(e.dead) return;
  const wasStaggered=e.stagger>0;
  e.hp-=amount;e.hit=.18;hitFx=.155;
  fx.burst(where,shock?'ion':'strike',shock?10:6);
  if(e.hp<=0){
    defeat(e,false);
    return;
  }
  const level=e.type==='warden'?.27:.38;
  if(e.hp<=e.maxHp*level && (!e.injured || shock)){
    e.injured=true;e.stagger=e.type==='warden'?4.4:3.8;e.wind=0;e.cooldown=.68;
    if(!wasStaggered){
      audio.play('stagger');
      fx.burst(e.position.clone().add(new T.Vector3(0,e.height*.61,0)),'ion',14);
    }
  }
}

function defeat(e,executed){
  if(e.dead) return;
  e.hp=0;e.dead=STEP;e.wind=0;e.stagger=0;e.walk=0;
  kills++;hitFx=.24;
  const at=e.position.clone().add(new T.Vector3(0,e.height*.54,0));
  fx.burst(at,executed?'finish':'ash',executed?33:19);
  if(executed){
    finishes++;
    const health=Math.min(100-player.hp,e.type==='warden'?36:26);
    const rounds=Math.min(48-player.ammo,5);
    player.hp+=health;player.ammo+=rounds;
    flashFx=.37;
    audio.play('finish');
    const rewards=[health&&`+${health} INTEGRITY`,rounds&&`+${rounds} ROUNDS`].filter(Boolean).join('  ');
    const title=e.type==='warden'?'WARDEN DOWN':'FINISHER';
    markNotice(rewards?`${title}  /  ${rewards}`:title,1.65);
    spawnPickup('armor',e.position.x-.35,e.position.z+.42);
  }else if(e.type==='warden'){
    spawnPickup('health',e.position.x-.6,e.position.z+.90);
    spawnPickup('ammo',e.position.x+.6,e.position.z+.90);
    fx.bloom(at,true,1.43);
    markNotice('WARDEN DOWN',1.9);
  }else{
    spawnPickup(e.id%3===0?'health':'ammo',e.position.x,e.position.z);
  }
}

function finishTarget(){
  const direction=aimDirection(player.yaw,0);
  let best=null,score=0;
  for(const e of enemies){
    if(e.dead || e.stagger<=0) continue;
    const dx=e.position.x-player.position.x,dz=e.position.z-player.position.z,distance=Math.hypot(dx,dz);
    if(distance<.001 || distance>2.88+e.radius*.55) continue;
    const facing=(direction.x*dx+direction.z*dz)/distance;
    if(facing<.69) continue;
    const a=eye(), b=e.position.clone().add(new T.Vector3(0,e.height*.55,0));
    if(!visibleBetween(a,b)) continue;
    const candidate=facing*2.4-distance*.22;
    if(candidate>score){score=candidate;best=e;}
  }
  return best;
}

function interact(){
  if(action || state!=='live') return;
  if(waveStage==='clear'&&Math.hypot(player.position.x-breach.x,player.position.z-breach.z)<4.05){
    state='won';waveStage='sealed';audio.play('win');
    player.vx=player.vz=0;
    fx.wave(breach.x,breach.z,10.6,true,.42);
    fx.burst(new T.Vector3(breach.x,3.5,breach.z),'finish',55);
    endGame(true);
    return;
  }
  const foe=finishTarget();
  if(foe){
    foe.stagger=Math.max(foe.stagger,.72);
    action={foe,time:0,done:false};
    player.dashAge=0;fireCooldown=.32;
  }
}

function usePulse(){
  if(pulseCooldown>0 || action) return;
  pulseCooldown=8.0;
  fx.wave(player.position.x,player.position.z,6.0,true,player.position.y+.13);
  fx.burst(eye(.85),'ion',26);
  audio.play('pulse');
  flashFx=.34;viewKick=.014;
  const origin=eye(1.11);
  for(const e of enemies){
    const target=e.position.clone().add(new T.Vector3(0,e.height*.5,0));
    const dx=target.x-origin.x,dz=target.z-origin.z,range=Math.hypot(dx,dz);
    if(e.dead||range>5.75||!visibleBetween(origin,target)) continue;
    e.wind=0;
    e.cooldown=Math.max(.95,e.cooldown);
    if(e.type!=='warden') e.stagger=Math.max(e.stagger,1.44);
    takeHit(e,e.type==='warden'?30:24,target,true);
    if(range>.001&&!e.dead) moveBy(e.position,dx/range*.63,dz/range*.63,e.radius);
  }
}

function hitPlayer(damage,x,z){
  if(state!=='live' || player.dashAge>.08 || action || simTime-lastDamageTime<.095) return;
  lastDamageTime=simTime;
  const shieldLoss=Math.min(player.armor,Math.ceil(damage*.61));
  player.armor-=shieldLoss;player.hp=Math.max(0,player.hp-(damage-shieldLoss));
  damageFx=Math.min(1,.33+damage*.019);
  shakeX=(gameplayRandom()-.5)*.034;shakeY=.026;
  const dx=player.position.x-x,dz=player.position.z-z,dist=Math.hypot(dx,dz)||1;
  player.vx+=dx/dist*2.9;player.vz+=dz/dist*2.9;
  audio.play(player.hp>0?'hurt':'fail');
  if(player.hp===0){
    state='lost';failAge=0;endGame(false);
  }
}

function endGame(win){
  document.exitPointerLock?.();
  buttons.clear();keys.clear();clicks.clear();pressed.clear();
  ui['end-kicker'].textContent=win?'CONTAINMENT RESTORED':'CONTAINMENT LOST';
  ui['end-title'].textContent=win?'VAULT SEALED':'SIGNAL LOST';
  ui['end-copy'].textContent=win?'The breach has collapsed. Sector 09 is secure.':'The breach is still active. Get back in and seal it.';
  const seconds=Math.floor(elapsed);
  ui['end-stats'].textContent=`${kills} ELIMINATED  /  ${finishes} FINISHER${finishes===1?'':'S'}  /  ${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  ui.end.hidden=false;
  ui['restart-button'].focus({preventScroll:true});
}

function updatePlayer(){
  const moveZ=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
  const moveX=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
  const yaw=player.yaw, sx=Math.sin(yaw),cx=Math.cos(yaw);
  const quantity=Math.hypot(moveX,moveZ)||1;
  const mx=(cx*moveX-sx*moveZ)/quantity,mz=(-sx*moveX-cx*moveZ)/quantity;
  if(keys.has('ArrowLeft')) player.yaw+=STEP*1.87;
  if(keys.has('ArrowRight')) player.yaw-=STEP*1.87;
  if(pressed.has('KeyE')) interact();
  if(state!=='live') return;
  if(pressed.has('KeyQ')) usePulse();
  if(player.dashes<2){
    player.dashTimer=Math.max(0,player.dashTimer-STEP);
    if(player.dashTimer<=0){player.dashes++;player.dashTimer=2.55;}
  }
  if(!action && (pressed.has('ShiftLeft')||pressed.has('ShiftRight')) && player.dashes>0){
    if(player.dashes===2) player.dashTimer=2.55;
    player.dashes--;player.dashAge=.207;
    player.dashX=moveX||moveZ?mx:-sx;player.dashZ=moveX||moveZ?mz:-cx;
    audio.play('dash');fx.burst(eye(.09),'dust',15);
  }
  if(!action && pressed.has('Space')&&player.grounded){
    player.vy=7.1;player.grounded=false;audio.play('step');
  }
  const maxSpeed=7.12;
  const steering=player.grounded?.34:.155;
  player.vx=blend(player.vx,mx*maxSpeed,steering);
  player.vz=blend(player.vz,mz*maxSpeed,steering);
  if(player.dashAge>0){
    const speed=16.0+player.dashAge*22;
    player.vx=player.dashX*speed;player.vz=player.dashZ*speed;
    player.dashAge=Math.max(0,player.dashAge-STEP);
  }
  if(action){
    const a=action, f=a.foe;
    a.time+=STEP;
    if(a.time<.19){
      const dX=f.position.x-player.position.x,dZ=f.position.z-player.position.z,distance=Math.hypot(dX,dZ)||1;
      const speed=clamp((distance-(.88+f.radius*.56))*12,0,13);
      player.vx=dX/distance*speed;player.vz=dZ/distance*speed;
      const angle=Math.atan2(-dX,-dZ);
      player.yaw+=Math.atan2(Math.sin(angle-player.yaw),Math.cos(angle-player.yaw))*.34;
      player.pitch=blend(player.pitch,f.type==='warden'?.18:-.058,.24);
    }else{
      player.vx*=.55;player.vz*=.55;
      if(!a.done){a.done=true;defeat(f,true);viewKick=.049;fx.wave(f.position.x,f.position.z,2.1);}
    }
    if(a.time>=.465) action=null;
  }
  moveBy(player.position,player.vx*STEP,player.vz*STEP,.34);
  if(!player.grounded){
    player.vy-=STEP*23;
    player.position.y+=player.vy*STEP;
    if(player.position.y<=0){
      if(player.vy<-4){audio.play('land');viewKick=-.014;}
      player.position.y=0;player.vy=0;player.grounded=true;
    }
  }
  if(player.grounded&&Math.hypot(player.vx,player.vz)>2.6){
    footStep-=STEP;
    if(footStep<=0){audio.play('step');footStep=player.dashAge>.01?.23:.34;}
  }
  if(buttons.has(2)||clicks.has(2)||keys.has('KeyC')||pressed.has('KeyC')) shoot(true);
  else if(buttons.has(0)||clicks.has(0)||keys.has('KeyX')||pressed.has('KeyX')) shoot(false);
}

function projectileBlast(p,x,z,damage){
  const point=p.position;
  fx.burst(point,p.cyan?'ion':'plasma',p.heavy?24:13);
  fx.bloom(point,p.cyan,p.heavy?1.1:.54);
  if(p.heavy){
    fx.wave(point.x,point.z,2.35,false,Math.max(.063,point.y-.2));
    if(Math.hypot(player.position.x-x,player.position.z-z)<2.2 && visibleBetween(point,eye(1))) hitPlayer(damage,x,z);
  }
}
function updateProjectiles(){
  for(let i=projectiles.length-1;i>=0;i--){
    const p=projectiles[i];
    p.previous.copy(p.position);p.life-=STEP;
    const distance=p.velocity.length()*STEP,direction=p.velocity.clone().normalize();
    const wall=wallDistance(p.position,direction,distance+.001);
    const r=p.heavy?.74:.49;
    const feet=player.position.y,x=player.position.x,z=player.position.z;
    const hit=Math.min(raySphere(p.position,direction,x,feet+.65,z,r),raySphere(p.position,direction,x,feet+1.24,z,r));
    if(state==='live' && hit<=Math.min(wall,distance)){
      p.position.addScaledVector(direction,hit);
      hitPlayer(p.heavy?25:15,p.position.x-p.velocity.x,p.position.z-p.velocity.z);
      projectileBlast(p,p.position.x,p.position.z,14);
      p.life=0;
    }else if(wall<=distance){
      p.position.addScaledVector(direction,wall);
      projectileBlast(p,p.position.x,p.position.z,13);
      p.life=0;
    }else{
      p.position.addScaledVector(direction,distance);
      p.pass+=STEP;
      if(p.pass>.08){p.pass=0;fx.burst(p.position,p.cyan?'ion':'plasma',1);}
    }
    if(p.life<=0){p.dispose();projectiles.splice(i,1);}
  }
}

function monsterAttack(e,distance,line){
  const playerPos=player.position;
  if(e.attackKind==='strike'){
    if(distance<1.66+e.radius && playerPos.y<1.12 && line) hitPlayer(e.type==='warden'?32:18,e.position.x,e.position.z);
    if(e.type==='warden'){
      fx.wave(e.position.x,e.position.z,3.38,false);
      fx.burst(e.position.clone().add(new T.Vector3(0,.24,0)),'ash',27);
      if(distance<3.31 && playerPos.y<.58 && line) hitPlayer(21,e.position.x,e.position.z);
    }
  }else if(line){
    const heavy=e.type==='warden',x=e.position.x,z=e.position.z;
    const from=new T.Vector3(x,e.height*.61,z);
    const to=eye(.94);
    to.x+=player.vx*(heavy?.118:.096);to.z+=player.vz*(heavy?.118:.096);
    const direction=to.sub(from).normalize(),side=new T.Vector3().crossVectors(direction,UP);
    const pattern=heavy&&e.attackCount%2===0?[-1,0,1]:[0];
    for(const index of pattern){
      const velocity=direction.clone().addScaledVector(side,index*.15).normalize().multiplyScalar(heavy?11.0:10.15);
      const origin=from.clone().addScaledVector(direction,e.radius+.15).addScaledVector(side,index*.35);
      projectiles.push(makeProjectile(scene,materials,halo,origin,velocity,heavy,heavy));
    }
    fx.burst(from,heavy?'ion':'plasma',10);
    audio.play('plasma');
  }
}

function monsterStep(e){
  e.previous.copy(e.position);
  if(e.dead){
    e.dead+=STEP;
    return;
  }
  if(e.hit>0) e.hit=Math.max(0,e.hit-STEP);
  e.stagger=Math.max(0,e.stagger-STEP);
  const x=player.position.x-e.position.x,z=player.position.z-e.position.z,d=Math.hypot(x,z)||.001;
  const vx=x/d,vz=z/d;
  e.yaw=Math.atan2(x,z);
  if(!awake||arming>0||e.stagger>0){
    e.walk=blend(e.walk,0,.29);
    return;
  }
  e.cooldown=Math.max(0,e.cooldown-STEP);
  const from=e.position.clone().add(new T.Vector3(0,e.height*.63,0)),eyeLine=eye(1.10);
  const line=visibleBetween(from,eyeLine);
  if(e.wind>0){
    e.wind=Math.max(0,e.wind-STEP);e.walk=blend(e.walk,0,.29);
    if(e.wind===0){
      monsterAttack(e,d,line);
      e.cooldown=e.type==='husk'?1.22:e.type==='warden'?1.18:1.73;
    }
    return;
  }
  if(!e.cooldown && line){
    const reach=e.type==='warden'?3.1:1.84;
    if(d<reach && e.type!=='lancer'){
      e.attackKind='strike';e.wind=e.type==='warden'?.63:.43;e.attackCount++;return;
    }
    if(e.type!=='husk' && d<18){
      e.attackKind='plasma';e.wind=e.type==='warden'?.71:.53;e.attackCount++;return;
    }
  }
  let tx=vx,tz=vz;
  const preferred=e.type==='lancer'?8.15:e.type==='warden'?5.9:1.24;
  if(e.type!=='husk'&&line&&d<preferred+1.4){
    const strafe=e.id%2===0?1:-1;
    const ease=clamp((d-preferred)*.52,-.85,.56);
    tx=vx*ease+vz*strafe*.72;tz=vz*ease-vx*strafe*.72;
  }else if(e.type==='husk'&&d<1.12){
    tx=tz=0;
  }
  for(const other of enemies){
    if(other===e || other.dead) continue;
    const dx=e.position.x-other.position.x,dz=e.position.z-other.position.z;
    const spacing=e.radius+other.radius+.22, sq=dx*dx+dz*dz;
    if(sq>0.0001 && sq<spacing*spacing){
      const mag=Math.sqrt(sq),f=(spacing-mag)*.99;
      tx+=dx/mag*f;tz+=dz/mag*f;
    }
  }
  const heading=Math.atan2(tx,tz),mag=Math.min(1,Math.hypot(tx,tz));
  const step=STEP*e.speed*mag;
  if(step>0){
    const side=e.id%2===0?1:-1;
    for(const deviation of [0,.53*side,-.53*side,1.1*side,-1.1*side,1.58*side,-1.58*side,2.2*side]){
      const angle=heading+deviation,dx=Math.sin(angle)*step,dz=Math.cos(angle)*step;
      if(!blocks(e.position.x+Math.sin(angle)*step*5,e.position.z+Math.cos(angle)*step*5,e.radius)){
        moveBy(e.position,dx,dz,e.radius);break;
      }
    }
  }
  const advanced=e.position.distanceToSquared(e.previous)>.000015;
  e.walk=blend(e.walk,advanced?mag:0,.26);
}

function updatePickups(){
  for(let i=pickups.length-1;i>=0;i--){
    const p=pickups[i];p.age+=STEP;
    if(p.hidden>0){
      p.hidden-=STEP;
      if(p.hidden<=0) fx.burst(new T.Vector3(p.x,.69,p.z),'ready',7);
      continue;
    }
    if(!p.anchor){
      const nextX=p.x+p.vx*STEP,nextZ=p.z+p.vz*STEP;
      p.vx*=.94;p.vz*=.94;
      if(!blocks(nextX,nextZ,.13)){p.x=nextX;p.z=nextZ;}
      if(p.age>27){p.dispose();pickups.splice(i,1);continue;}
    }
    if(p.age<.19||player.position.y>1.2||Math.hypot(player.position.x-p.x,player.position.z-p.z)>.91) continue;
    const key=p.type==='health'?'hp':p.type,cap={health:100,armor:50,ammo:48}[p.type],amount={health:25,armor:22,ammo:9}[p.type];
    const gain=Math.min(cap-player[key],amount);
    if(gain<=0) continue;
    player[key]+=gain;
    fx.burst(new T.Vector3(p.x,.71,p.z),'ready',12);
    audio.play('pickup');markNotice(`+${gain} ${labels[p.type]}`,.98);
    if(p.anchor) p.hidden=p.type==='ammo'?14:19;
    else{p.dispose();pickups.splice(i,1);}
  }
}

function tickGame(){
  tick++;simTime=tick*STEP;
  player.previous.copy(player.position);
  recoil=Math.max(0,recoil-STEP*3.36);
  flashFx=Math.max(0,flashFx-STEP*3.92);
  damageFx=Math.max(0,damageFx-STEP*1.42);
  hitFx=Math.max(0,hitFx-STEP);
  shakeX*=.87;shakeY*=.87;viewKick*=.80;
  if(noticeTimer>0) noticeTimer=Math.max(0,noticeTimer-STEP);
  if(state==='live'){
    fireCooldown=Math.max(0,fireCooldown-STEP);
    pulseCooldown=Math.max(0,pulseCooldown-STEP);
    if(awake){elapsed+=STEP;arming=Math.max(0,arming-STEP);}
    updatePlayer();
    if(state==='live'){
      for(let i=enemies.length-1;i>=0;i--){
        const e=enemies[i];monsterStep(e);
        if(e.dead>2.3){e.dispose();enemies.splice(i,1);}
      }
      updateProjectiles();
      if(state==='live') updatePickups();
      if(state==='live'&&waveStage==='active'&&enemyRemaining()===0){
        if(waveIndex===waves.length-1){
          waveStage='clear';audio.play('wave');
          markNotice('BREACH EXPOSED  /  SEAL IT AT THE DAIS',3.1);
        }else{
          waveStage='break';waveWait=3.5;audio.play('wave');
          markNotice('ASSAULT CLEARED',2.0);
        }
      }else if(state==='live'&&waveStage==='break'){
        waveWait-=STEP;
        if(waveWait<=0){
          waveIndex++;arming=.74;
          spawnWave();audio.play('wave');markNotice(`ASSAULT ${String(waveIndex+1).padStart(2,'0')}`,1.8);
        }
      }
    }
  }else if(state==='lost') failAge=Math.min(1,failAge+STEP*1.86);
  fx.step(STEP);
  clicks.clear();pressed.clear();
}

function drawHud(){
  ui.health.textContent=String(player.hp).padStart(3,'0');
  ui.armor.textContent=String(player.armor).padStart(3,'0');
  ui.ammo.textContent=String(player.ammo).padStart(2,'0');
  ui['health-bar'].style.width=player.hp+'%';
  ui['armor-bar'].style.width=(player.armor*2)+'%';
  ui['ammo-bar'].style.width=(player.ammo/48*100)+'%';
  ui['dash-one'].classList.toggle('full',player.dashes>0);
  ui['dash-two'].classList.toggle('full',player.dashes>1);
  ui['pulse-bar'].style.setProperty('--charge',((1-pulseCooldown/8)*100)+'%');
  ui.wave.textContent=`0${waveIndex+1} / 03`;
  for(let i=0;i<waveBars.length;i++){
    waveBars[i].classList.toggle('active',i===waveIndex&&waveStage==='active');
    waveBars[i].classList.toggle('complete',i<waveIndex||(i===waveIndex&&waveStage!=='active'));
  }
  const label={
    active:['BREACH ACTIVE','Repel the assault',String(enemyRemaining()).padStart(2,'0')+' HOSTILES'],
    break:['ASSAULT CLEARED','Resupply and regroup','NEXT IN '+Math.ceil(waveWait)+'S'],
    clear:['BREACH EXPOSED','Reach the vault dais','SEAL WITH E'],
    sealed:['BREACH SEALED','Sector 09 secure','']
  }[waveStage];
  ui['objective-label'].textContent=label[0];
  if(ui['objective-text'].firstChild) ui['objective-text'].firstChild.nodeValue=label[1]+' ';
  ui.remaining.textContent=label[2];
  const noticeText=state==='live'&&noticeTimer>0?notice:'';
  if(ui.notice.textContent!==noticeText) ui.notice.textContent=noticeText;
  ui.notice.style.opacity=String(Math.min(1,noticeTimer*2.7));
  ui.warning.hidden=state!=='live'||player.hp>27;
  ui['aim-label'].textContent=document.pointerLockElement===renderer.domElement?'AIM CAPTURED':lookDrag||humanAiming?'DRAG TO AIM':'CLICK TO AIM';
  const target=state==='live'?rayEnemy(eye(),aimDirection(),34).target:null;
  ui.reticle.classList.toggle('hostile',!!target);
  ui.reticle.style.setProperty('--spread',(recoil*6.2+player.dashAge*6)+'px');
  ui['hit-marker'].style.opacity=hitFx>0?String(Math.min(1,hitFx*8)):0;
  ui.target.hidden=!target;
  if(target) ui.target.textContent=target.stagger>0?`${target.name} / EXPOSED`:target.name;
  const nearby=state==='live'&&!action&&finishTarget();
  const seal=state==='live'&&waveStage==='clear'&&Math.hypot(player.position.x-breach.x,player.position.z-breach.z)<4.05;
  ui.interact.hidden=!nearby&&!seal;
  if(nearby||seal) interactionText.textContent=seal?'SEAL THE BREACH':'FINISH';
  ui.damage.style.opacity=String(clamp(damageFx+(player.hp<=27?.25+(1-player.hp/27)*.43+Math.sin(simTime*7)*.12:0),0,1));
  ui.flash.style.opacity=String(flashFx);
  ui['dash-fx'].style.opacity=String(player.dashAge*2.9);
}

function frame(now){
  requestAnimationFrame(frame);
  if(lastTime===0) lastTime=now;
  frameDelta=clamp((now-lastTime)/1000,0,.55);lastTime=now;
  accumulator+=frameDelta;
  while(accumulator+1e-9>=STEP){
    tickGame();accumulator=Math.max(0,accumulator-STEP);
  }
  paceRaster(now);
  const alpha=accumulator/STEP,time=simTime+accumulator;
  const strafe=clamp((player.vx*Math.cos(player.yaw)-player.vz*Math.sin(player.yaw))/8,-1,1);
  const speed=Math.hypot(player.vx,player.vz);
  const movement=Math.min(1,speed/7);
  camera.position.lerpVectors(player.previous,player.position,alpha);
  camera.position.y+=1.75+Math.sin(time*13.7)*movement*.020-failAge*.70;
  camera.rotation.set(player.pitch+viewKick+shakeY-failAge*.32,player.yaw+shakeX,-strafe*.018+player.dashAge*.075+failAge*.32,'YXZ');
  const baseFov=clamp(61+(1.55-camera.aspect)*11,57,74);
  camera.fov=baseFov+player.dashAge*35;
  camera.updateProjectionMatrix();
  const scale=1+(1-viewCamera.aspect/1.78)*.20;
  viewCamera.position.x=viewCamera.aspect<1.45?.06*scale:0;
  viewCamera.position.y=viewCamera.aspect<1.2?.025:0;
  shotLight.intensity=105*recoil**4;
  world.update(time,camera,waveStage==='clear'||waveStage==='sealed',waveStage==='sealed',pixelRatio);
  for(const e of enemies) e.animate(time,alpha,frameDelta,awake);
  for(const p of projectiles) p.draw(alpha,time);
  for(const p of pickups) p.update(time);
  fx.draw(pixelRatio);
  weapon.update(time,{speed,strafe,recoil,action:action?action.time/.465:0,dash:player.dashAge*4,pitch:player.pitch,damage:damageFx,slug:recoilStyle,swap:fireCount,fall:failAge});
  renderer.info.reset();
  renderer.clear();
  renderer.render(scene,camera);
  renderer.clearDepth();
  renderer.render(handsScene,viewCamera);
  drawHud();
}

const gameKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','KeyQ','KeyE','KeyX','KeyC']);
addEventListener('keydown',event=>{
  const code=event.code;
  if(code==='KeyR'&&!event.repeat){
    event.preventDefault();audio.unlock();reset(true);renderer.domElement.focus({preventScroll:true});return;
  }
  if(code==='KeyM'&&!event.repeat){
    audio.unlock();markNotice(audio.toggle()?'AUDIO MUTED':'AUDIO ENABLED',1.05);return;
  }
  if(!gameKeys.has(code)||state!=='live') return;
  event.preventDefault();audio.unlock();pushStart();
  if(!keys.has(code)) pressed.add(code);
  keys.add(code);
});
addEventListener('keyup',event=>keys.delete(event.code));
addEventListener('blur',()=>{keys.clear();pressed.clear();buttons.clear();clicks.clear();lookDrag=false;});
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement!==renderer.domElement){buttons.clear();lookDrag=false;}
  else humanAiming=true;
});
document.addEventListener('pointerlockerror',()=>{canLock=false;});
renderer.domElement.addEventListener('contextmenu',event=>event.preventDefault());
renderer.domElement.addEventListener('pointerdown',event=>{
  if(state!=='live'||![0,1,2].includes(event.button)) return;
  event.preventDefault();audio.unlock();pushStart();
  renderer.domElement.focus({preventScroll:true});
  lookDrag=true;humanAiming=true;
  if(canLock&&event.button===0&&document.pointerLockElement!==renderer.domElement && renderer.domElement.requestPointerLock){
    try{
      const result=renderer.domElement.requestPointerLock();
      if(result instanceof Promise) result.catch(()=>{canLock=false;});
    }catch{canLock=false;}
  }
  if(event.button!==1){buttons.add(event.button);clicks.add(event.button);}
});
addEventListener('pointerup',event=>{buttons.delete(event.button);lookDrag=false;});
addEventListener('mousemove',event=>{
  if(state!=='live'||action||(!lookDrag&&document.pointerLockElement!==renderer.domElement)) return;
  player.yaw-=event.movementX*.00245;
  player.pitch=clamp(player.pitch-event.movementY*.00236,-1.33,1.28);
});
ui['restart-button'].addEventListener('click',()=>{audio.unlock();reset(true);renderer.domElement.focus({preventScroll:true});});
document.addEventListener('visibilitychange',()=>{
  lastTime=0;accumulator=0;
  if(document.hidden){keys.clear();pressed.clear();buttons.clear();clicks.clear();}
});

if(search.has('diagnostics')){
  Object.defineProperty(window,'cinderVault',{value:()=>({
    stepSeconds:STEP,tick,simTime,elapsed,awake,state,waveIndex,waveStage,kills,finishes,projectiles:projectiles.length,
    player:{...player,position:player.position.toArray(),previous:player.previous.toArray()},
    enemies:enemies.filter(e=>!e.dead).map(e=>({id:e.id,type:e.type,position:e.position.toArray(),height:e.height,hp:e.hp,stagger:e.stagger})),
    pickups:pickups.map(p=>({type:p.type,x:p.x,z:p.z,hidden:p.hidden})),
    canvas:[renderer.domElement.width,renderer.domElement.height],
    calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,lite,rasterScale,frameDelta,locked:document.pointerLockElement===renderer.domElement
  })});
}

reset(startImmediately);
requestAnimationFrame(frame);
