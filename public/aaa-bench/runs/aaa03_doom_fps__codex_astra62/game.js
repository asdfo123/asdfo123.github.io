import * as T from '../../_shared/three.module.js';
import {random,clamp,TAU,group,mesh,lit,basic,glowMap,optimizeSoftware} from './art.js';
import {createWorld} from './world.js';
import {createDemon} from './creatures.js';
import {createWeapon} from './weapon.js';
import {createFX} from './fx.js';
import {Sound} from './audio.js';

const hudNodes=new Map();
const $=id=>{if(!hudNodes.has(id))hudNodes.set(id,document.getElementById(id));return hudNodes.get(id)},view=$('view');
function isSoftwareGL(){
 const probe=document.createElement('canvas').getContext('webgl2',{antialias:false});
 if(!probe)return false;
 const detail=probe.getExtension('WEBGL_debug_renderer_info'),name=detail?probe.getParameter(detail.UNMASKED_RENDERER_WEBGL):'';
 probe.getExtension('WEBGL_lose_context')?.loseContext();return /SwiftShader|llvmpipe|Software Rasterizer/i.test(name)
}
const software=isSoftwareGL(),renderer=new T.WebGLRenderer({canvas:view,antialias:!software,powerPreference:'high-performance',alpha:false,stencil:false});
const bakedAssets=new Map();
const nativeRatio=Math.min(devicePixelRatio,software?1:1.7);
renderer.setPixelRatio(nativeRatio);let slowTime=0,fastTime=0,qualityScale=1;
function tuneResolution(elapsed){
 if(!software||stage!=='play')return;
 slowTime=elapsed>1/30?slowTime+Math.min(elapsed,.14):slowTime*.8;
 fastTime=elapsed<1/55?fastTime+elapsed:0;
 let target=qualityScale;
 if(slowTime>1.0){target=Math.max(.70,qualityScale-.10);slowTime=0}
 if(fastTime>2.2){target=Math.min(1,qualityScale+.10);fastTime=0}
 if(Math.abs(qualityScale-target)>.001){qualityScale=target;renderer.setPixelRatio(nativeRatio*qualityScale)}
}
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;renderer.autoClear=false;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(69,1,.075,220);camera.rotation.order='YXZ';
const world=createWorld(scene),weapon=createWeapon(),fx=createFX(scene),sound=new Sound();weapon.setEnvironment(scene.environment);if(software){optimizeSoftware(scene,bakedAssets);optimizeSoftware(weapon.scene,bakedAssets,true)}
let w=0,h=0;function resize(){w=innerWidth;h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}resize();addEventListener('resize',()=>{resize();panelNeedsPaint=true});
const STEP=1/60,keys=new Set(),edges=new Set(),enemies=[],bolts=[],drops=[],input={fire:false,pulse:false,dx:0,dy:0,drag:false},auto=new URLSearchParams(location.search).has('autostart');
const aimDir=new T.Vector3(),rayStart=new T.Vector3();
const points=[
 [[-2.30,4.60,1],[-7.2,1.35,0],[7.7,-5.6,0]],
 [[7.0,-8.2,1],[-9.2,-9.8,1],[-4.9,-18.5,0],[10.3,12.6,0]],
 [[-1.2,-17.9,1],[8.6,-13.6,1],[-9.5,8.2,0],[13.1,9,0],[1.4,-5.8,0]]
];
let p,stage,wave,waiting,portalOpen,simTime,lifetime,simTicks,killCount,executions,rand,melee,activeTime,noticeTimer,focused=null,canExecute=null,lastTime=performance.now(),acc=0,wasLocked=false;
const flareTex=glowMap(),boltMat=basic(0xffbc76),boltHalo=new T.SpriteMaterial({map:flareTex,color:0xff4d1f,blending:T.AdditiveBlending,transparent:true,depthWrite:false}),boltGeom=new T.IcosahedronGeometry(.138,1);
const cometMat=new T.LineBasicMaterial({color:0xff8b43,transparent:true,opacity:.67,blending:T.AdditiveBlending,depthWrite:false});
const cometGeometry=new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,-.76,0)]);
const gemM=lit(0x68dedb,.22,.35);gemM.emissive.setHex(0x39bdbd);gemM.emissiveIntensity=.8;const shellM=lit(0xc2894c,.45,.42),shellBand=lit(0x533b3b,.55,.43),gemG=new T.OctahedronGeometry(.24,0),shellG=new T.CylinderGeometry(.076,.076,.31,9),fulgorM=new T.SpriteMaterial({map:flareTex,color:0x64e9e6,blending:T.AdditiveBlending,transparent:true,opacity:.58,depthWrite:false});
const shadowG=new T.PlaneGeometry(1,1),headingTicks=[],waveBars=[...document.querySelectorAll('.encBars b')],shellBars=[...$('shells').children];
let lastHudWave=-1,lastHeading=Infinity,panelNeedsPaint=true;
for(let i=-15;i<=15;i++){let e=document.createElement('span');e.className='ctick';$('ticks').append(e);headingTicks.push(e)}
function say(s,t=1.7){noticeTimer=t;$('notice').textContent=s}
function format(n,width=2){return String(Math.max(0,Math.ceil(n))).padStart(width,'0')}
function clampAngle(x){return Math.atan2(Math.sin(x),Math.cos(x))}
function drawDir(yaw,pitch,out=aimDir){const c=Math.cos(pitch);return out.set(-Math.sin(yaw)*c,Math.sin(pitch),-Math.cos(yaw)*c)}
function groundShadow(x,z,w,d){let o=mesh(scene,shadowG,world.shadeMaterial,x,.041,z);o.scale.set(w,d,1);o.rotation.x=-Math.PI/2;return o}
function makeEnemy(x,z,heavy,index){let model=createDemon(!!heavy),hp=heavy?144:70;if(wave===2&&index===0)hp=185;
 const e={x,y:0,z,px:x,pz:z,angle:0,prevAngle:0,heavy:!!heavy,model,hp,maxHp:hp,stagger:0,hit:0,atk:0,atkMax:0,cool:1.8+index*.62,dead:0,executed:false,phase:rand()*TAU,walk:0,age:0,pain:0,spawnX:x,spawnZ:z};
 if(wave===2&&index===0)model.root.scale.multiplyScalar(1.16);
 e.yScale=model.root.scale.y;e.radius=heavy?.98:.67;e.height=3.72*e.yScale;e.angle=e.prevAngle=Math.atan2(p.x-x,p.z-z);scene.add(model.root);e.shadow=groundShadow(x,z,heavy?3.7:2.7,heavy?2.6:1.8);enemies.push(e)
}
function spawnWave(){for(let [i,[x,z,b]] of points[wave].entries()){makeEnemy(x,z,b,i);if(wave)fx.burst(x,.6,z,18,'spark',.65)}waiting=-1;if(wave){sound.wave();say('ENCOUNTER '+format(wave+1)+'   /   HOSTILES INBOUND',2.0)}}
function removeEnemy(e){scene.remove(e.model.root,e.shadow);e.model.dispose()}
function clearWorld(){for(let e of enemies)removeEnemy(e);for(let a of bolts)scene.remove(a.obj);for(let d of drops)scene.remove(d.obj,d.shadow);enemies.length=bolts.length=drops.length=0;fx.reset()}
function newRun(play=false){
 clearWorld();view.classList.remove('fallen');p={x:0,y:0,z:13.7,px:0,py:0,pz:13.7,vx:0,vy:0,vz:0,yaw:.209,pitch:.048,health:100,armor:25,ammo:6,reserve:36,cool:0,reload:0,reloadMax:1.1,kick:0,hurt:0,hit:0,iframes:0,dash:0,dashCD:0,dashX:0,dashZ:0,ground:true,bob:0,gait:0,stepAt:0,swayX:0,swayY:0};
 stage=play?'play':'ready';if(!play&&qualityScale!==1){qualityScale=1;renderer.setPixelRatio(nativeRatio)}slowTime=fastTime=0;wave=0;waiting=-1;portalOpen=false;simTime=lifetime=simTicks=killCount=executions=activeTime=noticeTimer=0;melee=null;rand=random(7455);focused=canExecute=null;keys.clear();edges.clear();input.fire=input.pulse=false;input.dx=input.dy=0;spawnWave();addDrop(-8.9,4.8,false,true);addDrop(8.4,-.7,true,true);addDrop(-5.3,-15.1,true,true);$('modal').hidden=true;$('deploy').hidden=play;acc=0;lastTime=performance.now();updateHud(true)
}
function lock(){if(view.requestPointerLock&&document.pointerLockElement!==view){let promise=view.requestPointerLock();if(promise?.catch)promise.catch(()=>{})}}
function engage(pointer=true){if(stage==='win'||stage==='dead')newRun(true);if(stage==='ready'||stage==='paused')stage='play';$('deploy').hidden=true;$('modal').hidden=true;sound.start();if(pointer)lock();lastTime=performance.now();acc=0}
function showModal(kind){
 panelNeedsPaint=true; if(kind==='dead'){p.hurt=1;view.classList.add('fallen')}stage=kind;keys.clear();edges.clear();input.fire=input.pulse=false;input.drag=false;$('deploy').hidden=true;$('modal').hidden=false;sound.pause();
 let paused=kind==='paused',win=kind==='win';$('modalCap').textContent=paused?'CINDER RIFT   /   SECTOR 07':win?'SECTOR 07   /   CLEARED':'SECTOR 07   /   SIGNAL LOST';
 $('modalTitle').textContent=paused?'Paused':win?'Rift sealed':'Slayer fallen';
 $('modalDesc').textContent=paused?'Stagger a demon with the shotgun, then close in and press E to recover health and shells.':win?'You broke the siege and crossed the Ashen Gate.':'The gate holds. Keep moving and finish staggered demons to replenish your supplies.';
 $('modalStats').textContent=paused?'':format(killCount)+' KILLS   ·   '+format(executions)+' EXECUTIONS   ·   '+Math.floor(activeTime/60)+':'+format(activeTime%60);
 $('resume').textContent=paused?'RESUME ENCOUNTER':'DEPLOY AGAIN';$('controls').hidden=!paused;
 if(document.pointerLockElement)document.exitPointerLock()
}
$('resume').addEventListener('click',()=>engage());$('engage').addEventListener('click',()=>engage());
view.addEventListener('mousedown',e=>{if(e.button!==0)return;if(stage==='ready')engage();else if(stage==='play'){sound.start();lock()}else return;input.drag=true;input.fire=true;input.pulse=true});
addEventListener('mouseup',e=>{if(e.button===0){input.fire=false;input.drag=false}});
document.addEventListener('pointerlockchange',()=>{let isLocked=document.pointerLockElement===view;if(!isLocked&&wasLocked&&stage==='play')showModal('paused');wasLocked=isLocked});
document.addEventListener('mousemove',e=>{if(stage==='play'&&(document.pointerLockElement===view||input.drag)){input.dx+=e.movementX;input.dy+=e.movementY}});
const controlCodes=['KeyW','KeyS','KeyD','KeyA','KeyF','KeyE','KeyC','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','ShiftLeft','ShiftRight','Space','Enter','Escape','KeyR'];
addEventListener('keydown',e=>{if(!controlCodes.includes(e.code))return;e.preventDefault();if(e.repeat)return;
 if(e.code==='KeyR'){sound.start();newRun(true);if(!document.pointerLockElement)lock();return}
 if(e.code==='Escape'){if(stage==='play')showModal('paused');else if(stage==='paused')engage();return}
 if(stage==='dead'||stage==='win'){if(e.code==='Enter'||e.code==='Space')engage();return}
 if(stage==='ready'||(stage==='paused'&&(e.code==='Enter'||e.code==='Space')))engage();
 if(stage!=='play')return;if(!sound.active)sound.start();keys.add(e.code);edges.add(e.code);if(e.code==='KeyF')input.pulse=true
});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{if(stage==='play')showModal('paused')});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&stage==='play')showModal('paused')});
view.addEventListener('contextmenu',e=>e.preventDefault());
function move(body,dx,dz,r=.40){
 body.x=clamp(body.x+dx,-22,22);for(let c of world.colliders){if(body.y>c.h||Math.abs(body.z-c.z)>=c.d+r)continue;if(Math.abs(body.x-c.x)<c.w+r)body.x=c.x+Math.sign(body.x-c.x||-dx||1)*(c.w+r)}
 body.z=clamp(body.z+dz,-24.6,21.1);for(let c of world.colliders){if(body.y>c.h||Math.abs(body.x-c.x)>=c.w+r)continue;if(Math.abs(body.z-c.z)<c.d+r)body.z=c.z+Math.sign(body.z-c.z||-dz||1)*(c.d+r)}
}
function blocked(ax,az,bx,bz,y=1.35){
 const dx=bx-ax,dz=bz-az;for(let c of world.colliders){if(y>c.h+.15)continue;let t0=0,t1=1;const pairs=[[ax,dx,c.x-c.w,c.x+c.w],[az,dz,c.z-c.d,c.z+c.d]];for(let [o,d,min,max] of pairs){if(Math.abs(d)<.000001){if(o<min||o>max){t1=-1;break}}else{let a=(min-o)/d,b=(max-o)/d;t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))}}if(t0<=t1)return true}return false
}
function wallDistance(origin,dir,max=56){let result=max;for(let c of world.colliders){let near=0,far=result;
 for(let [o,d,low,high] of [[origin.x,dir.x,c.x-c.w,c.x+c.w],[origin.y,dir.y,0,c.h],[origin.z,dir.z,c.z-c.d,c.z+c.d]]){if(Math.abs(d)<1e-7){if(o<low||o>high){far=-1;break}}else{let a=(low-o)/d,b=(high-o)/d;near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))}}if(near<=far)result=Math.min(result,near)}
 if(dir.y<-.001)result=Math.min(result,-origin.y/dir.y);for(let [o,d,min,maxi] of [[origin.x,dir.x,-23,23],[origin.z,dir.z,-26.5,22.6]]){if(Math.abs(d)>.0001)result=Math.min(result,d>0?(maxi-o)/d:(min-o)/d)}return Math.max(.1,result)
}
// Ray / ellipsoid intersection gives the skull and the torso different hit volumes.
function rayEnemy(origin,dir,e){
 let best=Infinity,s=e.yScale;for(let [cy,rx,ry,rz] of [[2.34,e.heavy?.90:.70,1.0,.55],[3.30,.41,.52,.45],[1.00,.57,.81,.46]]){
  let ox=(origin.x-e.x)/(rx*s),oy=(origin.y-cy*s)/(ry*s),oz=(origin.z-e.z)/(rz*s),dx=dir.x/(rx*s),dy=dir.y/(ry*s),dz=dir.z/(rz*s),a=dx*dx+dy*dy+dz*dz,b=ox*dx+oy*dy+oz*dz,c=ox*ox+oy*oy+oz*oz-1,delta=b*b-a*c;if(delta>=0){let t=(-b-Math.sqrt(delta))/a;if(t>=0&&t<best)best=t}
 }return best
}
function findFocus(){drawDir(p.yaw,p.pitch);rayStart.set(p.x,p.y+1.69,p.z);let focus=null,closest=45,execute=null,range=6.1;
 for(let e of enemies){if(e.dead||e.executed)continue;let d=rayEnemy(rayStart,aimDir,e);if(d<closest&&!blocked(p.x,p.z,e.x,e.z)){focus=e;closest=d}if(e.stagger>0){let dist=Math.hypot(e.x-p.x,e.z-p.z),bearing=Math.atan2(p.x-e.x,p.z-e.z);if(dist<range&&Math.abs(clampAngle(bearing-p.yaw))<.86&&!blocked(p.x,p.z,e.x,e.z)){execute=e;range=dist}}}focused=focus;canExecute=execute
}
function addDrop(x,z,ammo=false,start=false){let obj=group(scene),shadow=groundShadow(x,z,.94,.68);if(!ammo){mesh(obj,gemG,gemM);let twin=mesh(obj,gemG,gemM,0,.10,0);twin.scale.set(.57,.99,.57)}else{for(let i of [-1,1]){let shell=mesh(obj,shellG,shellM,i*.089,0,0);let band=mesh(obj,shellG,shellBand,i*.089,-.09,0);band.scale.set(1.06,.32,1.06);shell.rotation.z=band.rotation.z=-.13}}
 let halo=new T.Sprite(ammo?boltHalo:fulgorM);halo.scale.setScalar(ammo?.62:.99);obj.add(halo);drops.push({x,z,obj,shadow,ammo,age:start?2:0,phase:rand()*TAU});obj.position.set(x,.36,z)
}
function die(e,execution=false){if(e.dead)return;e.dead=.001;e.stagger=0;e.hp=0;killCount++;
 fx.burst(e.x,e.height*.65,e.z,execution?42:21,'hit',execution?1.42:1);addDrop(e.x+.3,e.z+.2,false);if(e.heavy||execution)addDrop(e.x-.5,e.z+.55,true);if(execution){executions++;p.health=Math.min(100,p.health+28);p.reserve=Math.min(90,p.reserve+6);p.ammo=Math.min(6,p.ammo+2);p.reload=0;fx.burst(e.x,1.53,e.z,22,'cyan');say('EXECUTION   +28 VITALITY',1.25)}
 if(!enemies.some(a=>!a.dead)){if(wave===2){portalOpen=true;say('GATE OPEN   /   ENTER THE RIFT',5);sound.wave()}else{waiting=2.25;say('SECTOR CLEARED',1.65);sound.wave()}}
}
function beginReload(){if(!p.reload&&p.reserve>0&&p.ammo<6){p.reload=p.reloadMax;if(!melee)say('CYCLING SHELLS',p.reloadMax*.9);sound.shell()}}
function shoot(){if(p.cool>0||p.reload>0||melee)return;if(p.ammo<=0){if(p.reserve>0)beginReload();else{say('NO SHELLS   /   E TO STRIKE',1.3);p.cool=.3}return}
 p.ammo--;p.cool=.47;p.kick=1;sound.shot();drawDir(p.yaw,p.pitch);let origin=new T.Vector3(p.x,p.y+1.69,p.z),right=new T.Vector3(Math.cos(p.yaw),0,-Math.sin(p.yaw)),up=new T.Vector3().crossVectors(right,aimDir).normalize(),hits=new Map();
 let muzzle=origin.clone().addScaledVector(aimDir,.99).addScaledVector(right,.26).addScaledVector(up,-.188);
 for(let i=0;i<9;i++){let radius=i===0?0:Math.sqrt(rand())*.062,angle=rand()*TAU,dir=aimDir.clone().addScaledVector(right,Math.cos(angle)*radius).addScaledVector(up,Math.sin(angle)*radius).normalize();let dist=wallDistance(origin,dir),target=null;
 for(let e of enemies){if(e.dead||e.executed)continue;let d=rayEnemy(origin,dir,e);if(d<dist){dist=d;target=e}}
 let at=origin.clone().addScaledVector(dir,dist);if(i%3===0)fx.tracer(muzzle,at);if(target){let dmg=(6.95+rand()*2.05)*(at.y>target.height*.82?1.24:1)*clamp(1.21-dist*.012,.55,1.12);hits.set(target,(hits.get(target)||0)+dmg);if(i%2===0)fx.burst(at.x,at.y,at.z,4,'hit',.64)}else if(i%3===0)fx.burst(at.x,at.y,at.z,5,'spark',.50)
 }
 for(let [e,damage] of hits){let vulnerable=e.stagger>0;e.hp-=damage;e.hit=1;e.pain=.20;p.hit=1;if(e.hp<=0&&(vulnerable||damage>=e.maxHp*.88)){die(e);continue}
 if(e.hp<e.maxHp*.52&&!vulnerable){e.hp=Math.max(1,e.hp);e.stagger=3.35;e.atk=0;fx.burst(e.x,e.height*.68,e.z,12,'spark',.5)}
 if(e.hp<=0)die(e);else if(!vulnerable)move(e,aimDir.x*.13,aimDir.z*.13,e.radius*.61)
 }if(hits.size)sound.hit()
}
function startMelee(){if(melee||p.dash||p.cool>.30)return;let e=canExecute;if(e){melee={e,t:0,duration:.58,fromX:p.x,fromZ:p.z,hit:false};e.executed=true;e.stagger=0;e.hit=.12;e.atk=0;p.iframes=.72;p.reload=0;sound.slash()}else{
 let target=null,dist=2.7;for(let a of enemies){let d=Math.hypot(a.x-p.x,a.z-p.z),diff=Math.abs(clampAngle(Math.atan2(p.x-a.x,p.z-a.z)-p.yaw));if(!a.dead&&d<dist&&diff<1.05&&!blocked(p.x,p.z,a.x,a.z)){target=a;dist=d}}
 melee={e:null,t:0,duration:.32,hit:false};sound.slash();if(target){target.hp-=32;target.hit=.9;target.pain=.24;p.hit=.84;if(target.hp<=0)die(target);else if(target.hp<target.maxHp*.6){target.stagger=3.0;target.atk=0}fx.burst(target.x,2,target.z,13,'hit',.65)}
 }}
function dash(){if(p.dashCD>0||melee)return;let forward=(+keys.has('KeyW')||+keys.has('ArrowUp'))-(+keys.has('KeyS')||+keys.has('ArrowDown')),strafe=+keys.has('KeyD')-+keys.has('KeyA');if(!forward&&!strafe)forward=1;
 let n=Math.hypot(forward,strafe);p.dashX=(-Math.sin(p.yaw)*forward+Math.cos(p.yaw)*strafe)/n;p.dashZ=(-Math.cos(p.yaw)*forward-Math.sin(p.yaw)*strafe)/n;p.dash=.18;p.dashCD=1.60;p.iframes=.23;sound.dash()
}
function hurt(n){if(p.iframes>0||stage!=='play')return;let soak=Math.min(p.armor,Math.ceil(n*.60));p.armor-=soak;p.health=Math.max(0,p.health-(n-soak));p.hurt=1;p.iframes=.42;sound.hurt();if(p.health===0){showModal('dead')}else if(p.health<=25)say('LOW VITALITY',1.35)}
function enemyBolt(e){let obj=group(scene),core=mesh(obj,boltGeom,boltMat);let halo=new T.Sprite(boltHalo);halo.scale.setScalar(.91);obj.add(halo);let x=e.x,y=e.height*.65,z=e.z,lead=.12,dir=new T.Vector3(p.x+p.vx*lead-x,p.y+1.18-y,p.z+p.vz*lead-z).normalize().multiplyScalar(7.4+wave*.6);let trail=new T.Line(cometGeometry,cometMat);trail.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());obj.add(trail);
 obj.position.set(x,y,z);bolts.push({obj,x,y,z,px:x,py:y,pz:z,dir,life:4.3});sound.enemy()}
function updateEnemies(dt){
 for(let i=enemies.length-1;i>=0;i--){let e=enemies[i];e.px=e.x;e.pz=e.z;e.prevAngle=e.angle;e.age+=dt;e.hit=Math.max(0,e.hit-dt*4.5);e.pain=Math.max(0,e.pain-dt);if(e.dead){e.dead+=dt;if(e.dead>1.10){removeEnemy(e);enemies.splice(i,1)}continue}if(e.executed)continue;
 let dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz)||.01;e.angle+=clamp(clampAngle(Math.atan2(dx,dz)-e.angle),-dt*4.4,dt*4.4);
 if(e.stagger>0){e.stagger=Math.max(0,e.stagger-dt);e.walk=0;if(e.stagger===0)e.cool=.64;continue}
 e.cool=Math.max(0,e.cool-dt);if(e.atk>0){e.atk-=dt;e.walk=.08;if(e.atk<=0){if(e.heavy){if(d<3.08&&p.y<2.0&&!blocked(e.x,e.z,p.x,p.z))hurt(15+wave*2)}else if(!blocked(e.x,e.z,p.x,p.z))enemyBolt(e);e.cool=(e.heavy?1.05:2.8)+rand()*.75}continue}
 let open=!blocked(e.x,e.z,p.x,p.z),canAttack=e.heavy?d<2.47:d<17;
 if(e.cool<=0&&canAttack&&open&&e.age>1.45){e.atkMax=e.heavy?.53:.73;e.atk=e.atkMax;e.walk=.1;continue}
 let vx=dx/d,vz=dz/d,speed=e.heavy?1.88:2.27;
 if(!e.heavy&&open&&d<13.3){let side=Math.sin(e.phase+simTime*.49)>.0?1:-1,close=d<6.7?-.73:d>11?.40:.03;let nx=vx*close+vz*.61*side,nz=vz*close-vx*.61*side;vx=nx;vz=nz;speed*=.83}else if(e.heavy&&d<1.84){speed=0}
 for(let other of enemies){if(other===e||other.dead)continue;let xx=e.x-other.x,zz=e.z-other.z,l=Math.hypot(xx,zz);if(l>0&&l<1.95){vx+=(xx/l)*(1-l/1.95)*1.55;vz+=(zz/l)*(1-l/1.95)*1.55}}
 let factor=e.pain>0?.24:1;speed*=factor*(1+wave*.065);let beforeX=e.x,beforeZ=e.z;move(e,vx*speed*dt,vz*speed*dt,e.radius*.60);
 if(speed>0&&Math.hypot(e.x-beforeX,e.z-beforeZ)<speed*dt*.26){const side=Math.sin(e.phase)>0?1:-1;move(e,vz*side*speed*dt,-vx*side*speed*dt,e.radius*.60)}
 e.walk=clamp(Math.hypot(beforeX-e.x,beforeZ-e.z)/(dt*1.8),0,1);
 }
}
function tick(dt){
 lifetime+=dt;if(stage!=='play')return;simTicks++;simTime+=dt;activeTime+=dt;p.px=p.x;p.py=p.y;p.pz=p.z;
 const ddx=clamp(input.dx,-660,660),ddy=clamp(input.dy,-500,500);input.dx=input.dy=0;p.yaw=clampAngle(p.yaw-ddx*.0022+(+keys.has('ArrowLeft')-+keys.has('ArrowRight'))*dt*2.15);p.pitch=clamp(p.pitch-ddy*.0021,-1.24,1.22);
 p.swayX=clamp(p.swayX*.76-ddx*.00043,-.051,.051);p.swayY=clamp(p.swayY*.75+ddy*.00028,-.032,.032);
 for(let [k,rate] of [['cool',1],['hurt',1.9],['hit',5.5],['kick',3.8],['iframes',1],['dashCD',1]])p[k]=Math.max(0,p[k]-dt*rate);noticeTimer=Math.max(0,noticeTimer-dt);
 if(p.reload>0){p.reload=Math.max(0,p.reload-dt);if(p.reload===0){let n=Math.min(6-p.ammo,p.reserve);p.ammo+=n;p.reserve-=n;sound.shell()}}
 if(edges.has('KeyC'))beginReload();findFocus();if(edges.has('KeyE'))startMelee();if(edges.has('ShiftLeft')||edges.has('ShiftRight'))dash();
 if(edges.has('Space')&&p.ground&&!melee){p.vy=7.15;p.ground=false;sound.step()}
 if(input.fire||input.pulse||keys.has('KeyF'))shoot();input.pulse=false;if(!p.ammo&&p.cool<.14)beginReload();
 let forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),side=+keys.has('KeyD')-+keys.has('KeyA'),n=Math.max(1,Math.hypot(forward,side)),speed=6.25;
 let vx=(-Math.sin(p.yaw)*forward+Math.cos(p.yaw)*side)*speed/n,vz=(-Math.cos(p.yaw)*forward-Math.sin(p.yaw)*side)*speed/n,blend=p.ground?.31:.13;p.vx+=(vx-p.vx)*blend;p.vz+=(vz-p.vz)*blend;
 if(melee){melee.t+=dt;let f=Math.min(1,melee.t/melee.duration),e=melee.e;if(e){let dx=e.x-melee.fromX,dz=e.z-melee.fromZ,l=Math.hypot(dx,dz)||1,k=1-Math.pow(1-Math.min(1,f/.40),2),reach=e.heavy?2.35:1.78,tx=e.x-dx/l*reach,tz=e.z-dz/l*reach;move(p,melee.fromX+(tx-melee.fromX)*k-p.x,melee.fromZ+(tz-melee.fromZ)*k-p.z);p.yaw+=clampAngle(Math.atan2(-dx,-dz)-p.yaw)*.39;p.pitch+=(Math.atan2(e.height*.86-p.y-1.69,Math.max(reach,l*(1-k)))-p.pitch)*.2;
 if(f>.42&&!melee.hit){die(e,true);melee.hit=true;p.hit=.9}}
 else move(p,p.vx*dt*.7,p.vz*dt*.7);if(f>=1){melee=null;p.cool=.13}
 }else if(p.dash>0){p.dash=Math.max(0,p.dash-dt);move(p,p.dashX*25*dt,p.dashZ*25*dt)}else move(p,p.vx*dt,p.vz*dt);
 p.vy-=18.7*dt;p.y+=p.vy*dt;if(p.y<=0){if(!p.ground&&p.vy< -4)sound.step();p.y=0;p.vy=0;p.ground=true}
 p.gait+=(clamp(Math.hypot(p.vx,p.vz)/speed,0,1)-p.gait)*.15;p.bob+=dt*(2.3+p.gait*9);p.stepAt+=dt*p.gait;if(p.stepAt>.38&&p.ground){p.stepAt=0;sound.step()}
 updateEnemies(dt);if(stage!=='play'){edges.clear();return}
 for(let e of enemies){if(e.dead||e.executed||melee)continue;let dx=p.x-e.x,dz=p.z-e.z,l=Math.hypot(dx,dz),min=e.radius+.30;if(l>0&&l<min&&p.y<e.height-.36)move(p,dx/l*(min-l),dz/l*(min-l))}
 for(let i=bolts.length-1;i>=0;i--){let b=bolts[i];b.px=b.x;b.py=b.y;b.pz=b.z;b.life-=dt;b.x+=b.dir.x*dt;b.y+=b.dir.y*dt;b.z+=b.dir.z*dt;
 let contact=Math.hypot(b.x-p.x,b.z-p.z)<.55&&b.y>p.y-.06&&b.y<p.y+1.94;if(contact)hurt(11+wave*2);
 if(contact||b.life<0||b.y<.1||Math.abs(b.x)>22.9||Math.abs(b.z+1)>24.7||blocked(b.px,b.pz,b.x,b.z,b.y)){fx.burst(b.x,b.y,b.z,9,'spark',.48);scene.remove(b.obj);bolts.splice(i,1)}}
 for(let i=drops.length-1;i>=0;i--){let d=drops[i];d.age+=dt;let dx=p.x-d.x,dz=p.z-d.z,l=Math.hypot(dx,dz),eligible=d.ammo?p.reserve<90:p.health<100||p.armor<25;
 if(d.age>.5&&eligible&&l<3.05&&p.y<1.8&&!blocked(d.x,d.z,p.x,p.z)){d.x+=dx*dt*4.6;d.z+=dz*dt*4.6;if(l<.76){if(d.ammo){p.reserve=Math.min(90,p.reserve+6);say('+6 SHELLS',.85)}else if(p.health<100){p.health=Math.min(100,p.health+13);say('+13 VITALITY',.8)}else{p.armor=Math.min(25,p.armor+8);say('+8 ARMOR',.8)}sound.collect();fx.burst(d.x,.61,d.z,9,d.ammo?'spark':'cyan',.5);scene.remove(d.obj,d.shadow);drops.splice(i,1)}}}
 if(waiting>=0){waiting-=dt;if(waiting<=0){wave++;spawnWave()}}
 if(portalOpen&&Math.abs(p.x)<3.40&&p.z< -23.46)showModal('win');
 fx.step(dt);edges.clear()
}
function updateHud(force=false){
 $('health').textContent=Math.ceil(p.health);$('armor').textContent=Math.ceil(p.armor);$('healthFill').style.width=p.health+'%';$('armorFill').style.width=p.armor*4+'%';$('ammo').textContent=format(p.ammo);$('reserve').textContent=format(p.reserve,3);
 for(let [i,s] of shellBars.entries())s.classList.toggle('on',i<p.ammo);
 let hostile=enemies.reduce((s,e)=>s+(!e.dead?1:0),0);$('enemyCount').textContent=format(hostile);if(wave!==lastHudWave){$('waveText').firstChild.nodeValue=format(wave+1)+' ';for(let [i,b] of waveBars.entries())b.classList.toggle('on',i<=wave);lastHudWave=wave}
 $('dashMask').style.height=(p.dashCD/1.6*100)+'%';$('dashSkill').classList.toggle('cooldown',p.dashCD>.05);$('execSkill').classList.toggle('ready',!!canExecute);
 const interactive=stage==='play'||stage==='ready';$('reticle').style.opacity=interactive?1:0;$('reticle').style.transform='scale('+(1+p.kick*.80)+')';$('reticle').classList.toggle('focus',!!focused);
 $('hitMarker').style.opacity=p.hit;$('hitVeil').style.opacity=Math.max(p.hurt*.85,p.health<25?.23:0);$('dashVeil').style.opacity=p.dash/.18*.65;
 $('actionHint').style.display=canExecute&&!melee&&stage==='play'?'block':'none';$('target').style.opacity=focused&&!canExecute&&!melee&&interactive?1:0;
 if(focused){$('targetName').textContent=focused.heavy?'RIFT WARDEN':'ASH STALKER';$('targetStatus').textContent=focused.stagger?'STAGGERED':focused.heavy?'HEAVY':'RANGED';$('targetBar').style.width=(Math.max(0,focused.hp)/focused.maxHp*100)+'%'}
 $('notice').style.opacity=noticeTimer>0&&stage==='play'?Math.min(1,noticeTimer*4):0;
 if(!force&&Math.abs(lastHeading-p.yaw)<.0005)return;lastHeading=p.yaw;
 let deg=((-p.yaw*180/Math.PI)%360+360)%360,base=Math.floor(deg/5),names=['N','NE','E','SE','S','SW','W','NW'];for(let i=-15;i<=15;i++){let t=base+i,el=headingTicks[i+15],degree=(t*5%360+360)%360;el.style.left=((t*5-deg)*2.36)+'px';let name=degree%45===0?names[degree/45]:'';el.textContent=name;el.className='ctick '+(name?'':degree%15?'minor':'medium')}
}
function render(a){
 let ready=stage==='ready',t=ready?lifetime:simTime,posx=T.MathUtils.lerp(p.px,p.x,a),posz=T.MathUtils.lerp(p.pz,p.z,a),posy=T.MathUtils.lerp(p.py,p.y,a);
 camera.position.set(posx,posy+1.69+Math.cos(p.bob)*.031*p.gait,posz);camera.rotation.set(p.pitch+p.kick*.018,p.yaw,Math.sin(p.bob*.5)*.003*p.gait,'YXZ');let fov=69+(p.dash>0?4*Math.sin(p.dash/.18*Math.PI):0);if(Math.abs(camera.fov-fov)>.005){camera.fov=fov;camera.updateProjectionMatrix()}
 for(let e of enemies){let death=clamp(e.dead/.93,0,1),x=T.MathUtils.lerp(e.px,e.x,a),z=T.MathUtils.lerp(e.pz,e.z,a);e.model.root.position.set(x,-death*1.18,z);e.model.root.rotation.y=e.prevAngle+clampAngle(e.angle-e.prevAngle)*a;e.model.animate(t,e.walk,e.atk>0?Math.sin((1-e.atk/e.atkMax)*Math.PI*.88):0,e.stagger>0,e.hit,death,e.phase);e.shadow.position.x=x;e.shadow.position.z=z}
 for(let b of bolts)b.obj.position.set(T.MathUtils.lerp(b.px,b.x,a),T.MathUtils.lerp(b.py,b.y,a),T.MathUtils.lerp(b.pz,b.z,a));
 for(let d of drops){d.obj.position.set(d.x,.39+Math.sin(t*2.8+d.phase)*.093,d.z);d.obj.rotation.y=t*1.4+d.phase;d.shadow.position.x=d.x;d.shadow.position.z=d.z}
 world.update(t,portalOpen);fx.render(h*renderer.getPixelRatio());let f=melee?melee.t/melee.duration:0;let blade=melee?Math.sin(clamp(f,0,1)*Math.PI):0;
 weapon.update({time:t,bob:p.bob,speed:p.gait,kick:p.kick,swayX:p.swayX,swayY:p.swayY,melee:blade,reload:p.reload?1-p.reload/p.reloadMax:0,aspect:w/h,dash:p.dash/.18});
 renderer.clear();renderer.render(scene,camera);renderer.clearDepth();renderer.render(weapon.scene,weapon.camera)
}
newRun(auto);findFocus();updateHud();
let frames=0;function loop(stamp){
 const elapsed=clamp((stamp-lastTime)/1000,0,.20);lastTime=stamp;
 if(stage==='play'||stage==='ready'){tuneResolution(elapsed);acc+=elapsed;while(acc+1e-9>=STEP){tick(STEP);acc-=STEP}if(stage==='ready')findFocus();render(clamp(acc/STEP,0,1));if(frames%3===0)updateHud()}
 else if(panelNeedsPaint){render(1);updateHud();panelNeedsPaint=false}
 frames++;requestAnimationFrame(loop)
}
requestAnimationFrame(loop);
