import * as THREE from '../../_shared/three.module.js';
import {routes,main,at,place,nodeS,nearest,ground,bridgeAt,width,clamp,lerp,smooth} from './course.js';
import {buildWorld} from './world.js';
import {makeKart,makeMarshal,makeItems} from './actors.js';
import {createHUD,format} from './hud.js';
import {RaceAudio} from './audio.js';
import {canvasTexture} from './materials.js';

const $=id=>document.getElementById(id),gfx=new THREE.WebGLRenderer({canvas:$('game'),antialias:false,alpha:false,powerPreference:'high-performance'});
const gl=gfx.getContext(),diag=gl.getExtension('WEBGL_debug_renderer_info');
const software=diag&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(diag.UNMASKED_RENDERER_WEBGL));
gfx.setPixelRatio(software?Math.min(.76,850/innerWidth):Math.min(devicePixelRatio,1.55));gfx.setSize(innerWidth,innerHeight,false);gfx.shadowMap.enabled=!software;gfx.shadowMap.type=THREE.PCFSoftShadowMap;gfx.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.11,2200);
scene.background=new THREE.Color(0x9dbbe1);
const world=await buildWorld(scene,software),actor=makeKart(scene),marshal=makeMarshal(scene),items=makeItems(scene),drawHUD=createHUD($('hud')),audio=new RaceAudio();
const keys=new Set(),has=(...names)=>names.some(k=>keys.has(k)),wrap=(a)=>Math.atan2(Math.sin(a),Math.cos(a)),tau=Math.PI*2;
const forks=[{id:1,begin:nodeS(19),end:nodeS(38)},{id:2,begin:nodeS(56),end:nodeS(74)}];
let best=Infinity;try{best=Number(localStorage.getItem('valley-pidgin-best-v1'))||Infinity}catch{}
const game={};
let yawCam=0,camFresh=true,clock=0,accumulator=0,fxCursor=0,fxBudget=0,dtStats=0,fpsList=[],checkpoint=0,previousPhase='racing';
const camGoal=new THREE.Vector3(),aim=new THREE.Vector3(),cameraTarget=new THREE.Vector3();
const particleCount=620,fx=new Float32Array(particleCount*3),rgb=new Float32Array(particleCount*3),sizes=new Float32Array(particleCount),alphas=new Float32Array(particleCount);
const particles=Array.from({length:particleCount},()=>({life:0})),pg=new THREE.BufferGeometry();
for(const [name,array,size] of [['position',fx,3],['tint',rgb,3],['size',sizes,1],['opacity',alphas,1]])pg.setAttribute(name,new THREE.BufferAttribute(array,size).setUsage(THREE.DynamicDrawUsage));
const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{pixel:{value:innerHeight*gfx.getPixelRatio()}},vertexShader:`
 attribute vec3 tint;attribute float size;attribute float opacity;varying vec3 v;varying float a;uniform float pixel;void main(){v=tint;a=opacity;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*pixel/max(.5,-p.z),1.,68.);}`,fragmentShader:`varying vec3 v;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v,a*pow(max(0.,1.-r),1.55));}`});
const points=new THREE.Points(pg,pm);points.frustumCulled=false;scene.add(points);
const glowTex=canvasTexture(64,64,c=>{let g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'white');g.addColorStop(.19,'rgba(255,248,210,.85)');g.addColorStop(.48,'rgba(255,233,164,.31)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,64,64)});
const exhaust=Array.from({length:2},(_,i)=>{let f=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0xffaa1a,blending:THREE.AdditiveBlending,depthWrite:false}));actor.kart.add(f);f.position.set((i-.5)*1.04,.32,-1.39);return f});
const tireShadow=new THREE.Mesh(new THREE.PlaneGeometry(3.35,3.65),new THREE.MeshBasicMaterial({map:glowTex,color:0x17101b,transparent:true,opacity:.70,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));scene.add(tireShadow);tireShadow.rotation.order='YXZ';
 const boostLight=new THREE.PointLight(0xffae31,0,6);actor.kart.add(boostLight);boostLight.position.set(0,.63,-1.5);

// Store paired rear-wheel samples at the physics rate so long frames still draw a continuous wake.
const trailCount=55,trailHistory=[],trailPos=new Float32Array(trailCount*4*3),trailCol=new Float32Array(trailCount*4*3),trailIdx=[];
for(let i=0;i<trailCount-1;i++)for(const side of [0,2]){const k=i*4+side;trailIdx.push(k,k+1,k+4,k+1,k+5,k+4)}
const trailGeometry=new THREE.BufferGeometry();trailGeometry.setIndex(trailIdx);
trailGeometry.setAttribute('position',new THREE.BufferAttribute(trailPos,3).setUsage(THREE.DynamicDrawUsage));trailGeometry.setAttribute('color',new THREE.BufferAttribute(trailCol,3).setUsage(THREE.DynamicDrawUsage));
const trail=new THREE.Mesh(trailGeometry,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.72,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));trail.frustumCulled=false;scene.add(trail);
function sampleTrail(){const g=game;trailHistory.unshift({x:g.x-Math.sin(g.yaw)*1.32,y:actor.kart.position.y+.26,z:g.z-Math.cos(g.yaw)*1.32,yaw:g.yaw,hot:g.boost>0,drift:g.drift,v:g.speed});if(trailHistory.length>trailCount)trailHistory.pop()}
function drawTrail(){const count=trailHistory.length;trailGeometry.setDrawRange(0,Math.max(0,count-1)*12);
 for(let i=0;i<count;i++){const p=trailHistory[i],a=(1-i/trailCount)**1.7*clamp((p.v-11)/19,0,1),jitter=.65+.35*Math.sin(i*2.3+p.x*13);
 for(let j=0;j<4;j++){const side=(j<2?-1:1)*.54+(j%2?1:-1)*(.023+.075*a)*jitter,k=(i*4+j)*3;
 trailPos[k]=p.x+side*Math.cos(p.yaw);trailPos[k+1]=p.y+.06*Math.sin(i*.77);trailPos[k+2]=p.z-side*Math.sin(p.yaw);
 trailCol[k]=a*(p.hot?.14:1);trailCol[k+1]=a*(p.hot?.85:p.drift?.19:.72);trailCol[k+2]=a*(p.hot?1:.027)}
 }trailGeometry.attributes.position.needsUpdate=true;trailGeometry.attributes.color.needsUpdate=true;
}
function spawnFX(x,y,z,color,strength){
 const k=fxCursor++%particleCount,ii=k*3,p=particles[k];p.life=p.max=(.16+Math.random()*.40)*strength;p.vx=(Math.random()-.5)*1.75;p.vy=.35+Math.random()*1.25;p.vz=(Math.random()-.5)*1.75;p.size=.07+Math.random()*.25*strength;fx[ii]=x;fx[ii+1]=y;fx[ii+2]=z;rgb[ii]=color[0];rgb[ii+1]=color[1];rgb[ii+2]=color[2];sizes[k]=p.size;alphas[k]=1;
}
function updateFX(dt){
 drawTrail();const g=game,active=g.phase==='racing'&&g.speed>8,hot=g.boost>0,skid=g.drift||g.spin>0;
 const color=hot?[.23,.81,1]:skid?[1,.32,.025]:[1,.81,.10],dy=actor.kart.position.y;
 if(active){fxBudget+=dt*(hot?195:skid?155:92);while(fxBudget>=1){fxBudget--;const side=(Math.random()>.5?1:-1)*(.53+Math.random()*.16),back=-1.32-Math.random()*.78;
 spawnFX(g.x+Math.sin(g.yaw)*back+Math.cos(g.yaw)*side,dy+.28+Math.random()*.10,g.z+Math.cos(g.yaw)*back-Math.sin(g.yaw)*side,color,hot?1.55:1);
 }}
 for(let k=0;k<particleCount;k++){const p=particles[k];if(p.life<=0){alphas[k]=0;continue}p.life-=dt;const i=k*3;fx[i]+=p.vx*dt;fx[i+1]+=p.vy*dt;fx[i+2]+=p.vz*dt;alphas[k]=Math.max(0,p.life/p.max)*.98;sizes[k]=p.size*(1.45-p.life/p.max*.5)}
 for(const name of ['position','tint','size','opacity'])pg.attributes[name].needsUpdate=true;
 for(const f of exhaust){f.visible=active;f.material.color.setHex(hot?0x72efff:skid?0xff761b:0xffb32f);f.scale.setScalar((hot?1.45:.70)*(.86+.16*Math.sin(clock*48)));f.material.opacity=hot?.96:.64}
 boostLight.intensity=active?(hot?9:3):0;boostLight.color.setHex(hot?0x4bd9ff:0xffa034);
}
function reset(){
 Object.assign(game,{phase:'countdown',age:0,time:0,route:0,s:0,offset:0,speed:0,slip:0,sideV:0,steer:0,spin:0,spinAngle:0,drift:false,charge:0,boost:0,nitro:0,hit:0,lap:1,rank:1,arrow:0,travel:0,fps:'–/–/–',tri:0,message:'',messageTime:0,travelled:false,lastLight:0,vertical:0,hop:0,pitch:0,roll:0,lastFork:-1,startTurbo:false});
 checkpoint=0;camFresh=true;accumulator=0;trailHistory.length=0;for(const p of particles)p.life=0;
 for(const item of items){item.cd=0;item.o.visible=true}
 $('menu').hidden=true;$('hint').hidden=true;syncPose(1);updateCamera(1);updateFX(0);
}
function notice(message,duration=1.1){game.message=message;game.messageTime=duration}
function rescue(){if(game.phase!=='racing')return;game.travel+=checkpoint-canonical();trailHistory.length=0;game.s=checkpoint;game.route=0;game.offset=game.speed=game.slip=game.sideV=game.spin=game.spinAngle=game.boost=game.vertical=game.hop=0;game.hit=.6;game.time+=1.5;camFresh=true;syncPose(1);notice('Zurück auf der Strecke')}
function pause(help=false){
 if(game.phase==='finished')return;
 if(game.phase==='paused'){game.phase=previousPhase;$('menu').hidden=true;return}
 previousPhase=game.phase;game.phase='paused';$('heading').textContent=help?'Steuerung':'Pause';$('results').hidden=true;$('controls').hidden=false;$('resume').hidden=false;$('restart').textContent='Neustart';$('menu').hidden=false;keys.clear();audio.update(game);
}
function finish(){
 game.phase='finished';game.boost=0;audio.effect('finish');const isBest=game.time<best;
 if(isBest){best=game.time;try{localStorage.setItem('valley-pidgin-best-v1',String(best))}catch{}}
 $('heading').textContent='Ziel erreicht!';$('results').hidden=false;$('resultTime').textContent=format(game.time);$('bestTime').textContent=(isBest?'Neue Bestzeit':'Bestzeit · '+format(best))+'  ·  Platz '+game.rank+' / 1';
 $('controls').hidden=true;$('resume').hidden=true;$('restart').textContent='Noch einmal fahren';$('menu').hidden=false;$('hint').hidden=true;
}
function press(code){audio.start();if(keys.has(code))return;keys.add(code);
 if(code==='KeyR'){reset();return}if(code==='KeyM'){audio.mute();return}
 if(['KeyH','Escape','KeyP'].includes(code)){pause(code==='KeyH');return}if(code==='Backspace'){rescue();return}
 if(game.phase==='countdown'&&game.age>1.45&&['KeyW','ArrowUp'].includes(code))game.startTurbo=true;
 if(game.phase==='racing'&&code==='Space'&&game.speed>8&&game.hop<=0)game.vertical=2.9;
 if(game.phase==='racing'&&['ShiftLeft','ShiftRight'].includes(code)&&game.nitro<1)notice('Blaue Nitroflaschen sammeln');
}
const controls=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD','KeyR','KeyP','KeyM','KeyH','Escape','Backspace','Space','ShiftLeft','ShiftRight'];
addEventListener('keydown',e=>{if(controls.includes(e.code)){e.preventDefault();if(!e.repeat)press(e.code)}});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.key)});for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,()=>keys.delete(b.dataset.key))}
$('resume').onclick=()=>pause();$('restart').onclick=()=>{audio.start();reset()};
function canonical(){const g=game;if(!g.route)return g.s;const f=forks[g.route-1];return lerp(f.begin,f.end,g.s/routes[g.route].length)}
function syncPose(dt){
 const g=game,p=place(g.s,g.offset,routes[g.route]);g.x=p.x;g.z=p.z;
 const courseYaw=Math.atan2(p.tx,p.tz);g.yaw=courseYaw-g.slip;const kart=actor.kart;
 const outside=smooth(width(p)-.2,width(p)+1.25,Math.abs(g.offset));
 const surface=outside?lerp(p.y+.20,ground(p.x,p.z,{...at(routes[g.route],g.s),d:Math.abs(g.offset),offset:g.offset}),outside):p.y+.20;
 kart.position.set(p.x,surface+g.hop+.012*Math.sin(g.s*2.2)*Math.min(1,Math.abs(g.speed)/12),p.z);
 g.pitch=lerp(g.pitch,-Math.atan(p.dy),Math.min(1,dt*8));g.roll=lerp(g.roll,g.steer*Math.min(1,Math.abs(g.speed)/25)*.085,Math.min(1,dt*8));kart.rotation.order='YXZ';kart.rotation.set(g.pitch,g.yaw+g.spinAngle,g.roll);
 tireShadow.position.set(p.x,surface+.036,p.z);tireShadow.rotation.set(-Math.PI/2-Math.atan(p.dy),g.yaw,0);
 for(const wheel of actor.wheels)wheel.rotation.x+=g.speed*dt/.41;for(const a of actor.steerWheels)a.rotation.y=-g.steer*.41;
 actor.driver.rotation.z=g.steer*.09;actor.driver.rotation.x=.035*Math.sin(g.s*1.1);
}
function updateCamera(dt){
 const g=game,p=at(routes[g.route],g.s),ahead=at(routes[g.route],g.s+5),f=smooth(1,30,Math.abs(g.speed));
 const desired=Math.atan2(ahead.tx*.32+p.tx*.68,ahead.tz*.32+p.tz*.68)-g.slip*.26;
 yawCam=camFresh?desired:yawCam+wrap(desired-yawCam)*(1-Math.exp(-dt*(5.8+f*1.3)));
 const dist=6.60+7.4*f+(g.boost>0?.9:0),height=2.70+1.65*f,k=actor.kart.position;
 const tx=Math.sin(yawCam),tz=Math.cos(yawCam);
 camGoal.set(k.x-tx*dist,k.y+height-g.hop*.62-p.dy*dist*.78,k.z-tz*dist);
 aim.set(k.x+tx*(15+f*2),k.y+.58-f*.50+p.dy*(9+3*f)-g.hop*.7,k.z+tz*(15+f*2));
 if(camFresh){camera.position.copy(camGoal);cameraTarget.copy(aim)}else{
 camera.position.lerp(camGoal,1-Math.exp(-dt*15));cameraTarget.lerp(aim,1-Math.exp(-dt*13));
 }
 camFresh=false;camera.fov=62+f*10+(g.boost>0?3.3:0);camera.updateProjectionMatrix();camera.lookAt(cameraTarget);world.update(g.x,k.y,g.z,camera.position);
 const future=at(routes[g.route],g.s+Math.max(5,g.speed*.37));g.arrow=lerp(g.arrow,-wrap(Math.atan2(future.tx,future.tz)-desired)*.72,Math.min(1,dt*8));
}
function transfer(id,s){
 const g=game,old=place(g.s,g.offset,routes[g.route]),p=at(routes[id],s);
 g.offset=clamp(-(old.x-p.x)*p.tz+(old.z-p.z)*p.tx,-9.5,9.5);g.route=id;g.s=s;
}
function physics(dt){
 const g=game;if(g.phase==='paused'||g.phase==='finished')return;
 g.age+=dt;g.messageTime-=dt;
 if(g.phase==='countdown'){
 if(g.age>1.38&&!g.lastLight){g.lastLight=1;audio.effect('ready')}
 if(g.age>=2.4){g.phase='racing';audio.effect('go');if(g.startTurbo&&has('ArrowUp','KeyW')){g.boost=.95;g.speed=10}}
 return;
 }
 g.time+=dt;g.hit=Math.max(0,g.hit-dt);g.boost=Math.max(0,g.boost-dt);
 const gas=has('ArrowUp','KeyW'),brake=has('ArrowDown','KeyS'),turn=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA'));
 const route=routes[g.route],p=at(route,g.s),roadW=width(p),off=Math.abs(g.offset)>roadW, prevCanon=canonical();
 g.steer=lerp(g.steer,turn,1-Math.exp(-dt*9));const drifting=has('Space')&&Math.abs(g.steer)>.2&&g.speed>9&&g.spin<=0;
 if(drifting){g.charge=Math.min(2.7,g.charge+dt*(.8+Math.abs(g.steer)*.27))}
 if(g.drift&&!drifting){if(g.charge>.55){g.boost=Math.max(g.boost,Math.min(1.7,g.charge*.7));audio.effect('boost')}g.charge=0}
 g.drift=drifting;
 const nitro=has('ShiftLeft','ShiftRight')&&g.nitro>.02&&g.spin<=0&&g.speed>1;
 if(nitro){if(g.boost===0)audio.effect('boost');g.nitro=Math.max(0,g.nitro-25*dt);g.boost=.14}
 const cap=off?18:g.boost>0?49:38;
 let force=(gas?25:0)+(g.boost>0?21:0)-g.speed*.10-(g.speed>0?1.5:g.speed<0?-1.5:0)-p.dy*6;
 if(brake)force=g.speed>1?-45:-13;
 if(g.spin>0)force=-g.speed*1.25;
 if(!gas&&!brake&&g.boost===0&&Math.abs(g.speed)<.26)g.speed=0;else g.speed=clamp(g.speed+force*dt,-9.5,52);
 if(g.speed>cap)g.speed=lerp(g.speed,cap,1-Math.exp(-dt*(off?3.25:4.4)));
 if(Math.abs(g.speed)>2)g.travelled=true;
 const next=at(route,g.s+2),bend=wrap(Math.atan2(next.tx,next.tz)-Math.atan2(p.tx,p.tz))/2;
 const targetSlip=g.spin>0?0:g.steer*(g.drift?.94:.73);
 g.slip=lerp(g.slip,targetSlip,1-Math.exp(-dt*(g.drift?3.0:6.6)));
 const centrifugal=clamp(bend*g.speed*g.speed*.10,-5.7,5.7);
 g.sideV=lerp(g.sideV,Math.sin(g.slip)*g.speed+centrifugal,1-Math.exp(-dt*(g.drift?3.7:8.7)));
 if(!turn&&!off)g.sideV-=g.offset*.20*dt;
 g.offset=clamp(g.offset+g.sideV*dt,-25,25);
 const oldS=g.s;g.s+=g.speed*Math.cos(g.slip*.85)*dt;
 if(!g.route){
 for(const f of forks){if(oldS<f.begin&&g.s>=f.begin){
 const q=at(routes[f.id],12),junction=at(main,f.begin),side=Math.sign(-(q.x-junction.x)*p.tz+(q.z-junction.z)*p.tx);
 if(g.offset*side>1.2||turn*side>.5){transfer(f.id,g.s-f.begin);break}
 }}
 if(!g.route)g.s=((g.s%main.length)+main.length)%main.length;
 }else{const f=forks[g.route-1];if(g.s>=route.length)transfer(0,f.end+g.s-route.length);else if(g.s<0)transfer(0,f.begin+g.s)}
 if(bridgeAt(p)&&Math.abs(g.offset)>roadW-.24){g.offset=Math.sign(g.offset)*(roadW-.26);g.sideV*=-.33;if(g.hit<=0&&Math.abs(g.steer)>.36){g.speed*=.68;g.hit=.65;audio.effect('hit')}}
 if(g.hop>0||g.vertical>0){g.vertical-=12*dt;g.hop=Math.max(0,g.hop+g.vertical*dt);if(!g.hop)g.vertical=0}
 if(g.spin>0){g.spin-=dt;g.spinAngle+=tau*dt/1.07;if(g.spin<=0)g.spinAngle=0}
 syncPose(dt);sampleTrail();
 if(g.hit<=0&&Math.abs(g.offset)>roadW-.7){
 const hit=world.obstacles.some(a=>(a.x-g.x)**2+(a.z-g.z)**2<(a.r+.76)**2)||world.houseBounds.some(h=>{const x=g.x-h.x,z=g.z-h.z,c=Math.cos(h.yaw),s=Math.sin(h.yaw);return Math.abs(x*c-z*s)<h.w+.7&&Math.abs(x*s+z*c)<h.h+.7});
 if(hit){g.speed*=-.18;g.sideV=-Math.sign(g.offset)*5;g.offset-=Math.sign(g.offset)*1.4;g.hit=.95;audio.effect('hit')}
 }
 for(const item of items){if(item.cd>0){item.cd-=dt;if(item.cd<=0)item.o.visible=true;continue}
 if(g.spin<=0&&Math.abs(g.speed)>.6&&(g.x-item.x)**2+(g.z-item.z)**2<(item.type==='nitro'?1.63:1.37)**2){
 item.cd=9;item.o.visible=false;
 if(item.type==='nitro'){g.nitro=Math.min(100,g.nitro+30);audio.effect('pickup');for(let j=0;j<24;j++)spawnFX(g.x+(Math.random()-.5)*1.8,actor.kart.position.y+Math.random()*1.4,g.z+(Math.random()-.5)*1.8,[.12,.83,1],1.25)}
 else{g.spin=1.07;g.spinAngle=0;g.boost=0;g.speed*=.50;g.sideV*=.2;g.charge=0;audio.effect('spin')}
 }}
 const now=canonical();let change=now-prevCanon;if(change>main.length*.5)change-=main.length;if(change< -main.length*.5)change+=main.length;g.travel+=change;
 if(g.route===0&&Math.abs(g.offset)<roadW*.7&&g.speed>0&&g.s-checkpoint>14)checkpoint=g.s;
 if(prevCanon>main.length-5&&now<5&&g.speed>0&&g.travel>=main.length-5)finish();
}
reset();$('loading').hidden=true;
addEventListener('resize',()=>{gfx.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();pm.uniforms.pixel.value=innerHeight*gfx.getPixelRatio()});
let last=performance.now();
function frame(t){
 const real=Math.max(.001,(t-last)/1000);last=t;
 const dt=Math.min(real,1.5);if(game.phase!=='paused'&&game.phase!=='finished'){
 clock+=dt;accumulator+=dt;while(accumulator>=1/90){physics(1/90);accumulator-=1/90}
 updateCamera(dt);updateFX(dt);marshal(game.age,game.phase==='countdown'?game.lastLight:2);
 for(const item of items){item.o.visible=item.cd<=0&&Math.abs(item.x-game.x)+Math.abs(item.z-game.z)<170;if(item.o.visible&&item.type==='nitro'){item.o.rotation.y=clock*1.6+item.phase;item.o.position.y=item.y+Math.sin(clock*3.2+item.phase)*.095}}
 }
 audio.update(game);gfx.render(scene,camera);game.tri=gfx.info.render.triangles;
 dtStats+=real;fpsList.push(1/real);if(dtStats>.7){const mean=fpsList.reduce((a,b)=>a+b,0)/fpsList.length;game.fps=[Math.min(...fpsList),mean,Math.max(...fpsList)].map(Math.round).join('/');dtStats=0;fpsList=[]}
 drawHUD(game);$('hint').hidden=game.phase!=='racing'||game.travelled||game.time<2||game.time<7.6&&game.time>.28;
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
