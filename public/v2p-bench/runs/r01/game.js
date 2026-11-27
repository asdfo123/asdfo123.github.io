import * as T from '../../_shared/three.module.js';
import {main,routes,at,place,height,width,closest,landmark,woodStart,woodEnd,stoneStart,stoneEnd,farmStart,farmEnd,clamp,mix,TAU,rng} from './course.js';
import {buildWorld,obstacles} from './world.js';
import {makeKart,starter,banana,canister} from './models.js';
import {drawHUD,resizeHud,formatTime} from './hud.js';
import {glow,canvas,texture} from './art.js';
import {ValleyAudio} from './audio.js';

const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.11,1400);
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#scene'),antialias:false,powerPreference:'high-performance'});
const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info');
const software=info&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
renderer.setPixelRatio(software?Math.min(.82,960/innerWidth):Math.min(1.5,devicePixelRatio));renderer.outputColorSpace=T.SRGBColorSpace;
renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFShadowMap;
const ambient=new T.HemisphereLight(0xfff4e4,0x9a9bb4,1.25);scene.add(ambient);
const sun=new T.DirectionalLight(0xffe3a7,2.12);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-43,right:43,top:43,bottom:-43,near:1,far:150});sun.shadow.bias=-.00042;sun.shadow.normalBias=.025;
scene.add(sun,sun.target);
buildWorld(scene);
const kart=makeKart(),startBird=starter();scene.add(kart.g,startBird.g);
const glowMap=glow(), audio=new ValleyAudio();
const skidShadow=canvas(128),sh=skidShadow.createRadialGradient(64,64,22,64,64,62);sh.addColorStop(0,'rgba(9,9,17,.58)');sh.addColorStop(.65,'rgba(11,12,17,.40)');sh.addColorStop(1,'rgba(10,10,16,0)');skidShadow.fillStyle=sh;skidShadow.fillRect(0,0,128,128);
const contact=new T.Mesh(new T.PlaneGeometry(3.45,3.85),new T.MeshBasicMaterial({map:texture(skidShadow),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));contact.rotation.x=-Math.PI*.5;scene.add(contact);
const engineGlow=new T.PointLight(0xff9c26,0,5,2);scene.add(engineGlow);
const glowExhaust=[];
for(let side of [-1,1]){let f=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xffce50,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));f.position.set(side*.53,.31,1.39);kart.g.add(f);glowExhaust.push(f);}
const random=rng(191),pickups=[],bananaModel=banana(),nitroModel=canister();
function spawnItem(d,lat,type,r=main){
 const p=place(d,lat,r),g=(type==='banana'?bananaModel:nitroModel).clone(true);g.position.set(p.x,p.y+.29,p.z);g.rotation.y=random()*TAU;
 g.scale.setScalar(type==='banana'?1.22:1.06);scene.add(g);pickups.push({g,x:p.x,z:p.z,y:p.y+.29,type,cool:0,seed:random()*6});
}
for(const [d,l,t] of [[woodStart-18,-4,'nitro'],[woodStart-18,.45,'nitro'],[woodStart-18,4.5,'nitro'],[woodEnd+28,-2.8,'banana'],[woodEnd+34,2.5,'banana'],[farmStart-36,-3.8,'nitro'],[farmStart-36,2,'banana'],[farmStart+32,3.4,'nitro'],[farmStart+29,-1.2,'banana'],[farmEnd-45,3.2,'banana'],[farmEnd-41,-2.5,'nitro'],[stoneStart+14,-3.0,'banana'],[stoneStart+17,3.4,'nitro'],[stoneEnd-8,-.2,'nitro'],[stoneEnd-6,4.1,'nitro']])spawnItem(d,l,t);
for(let d=stoneEnd+36;d<main.length-26;d+=65){spawnItem(d,2.5*Math.sin(d),'banana');spawnItem(d+8,-3*Math.cos(d),'nitro');}
for(let r of routes.slice(1))for(let d=29;d<r.length-15;d+=63)spawnItem(d,Math.sin(d)*2,d%2?'nitro':'banana',r);
const branches=routes.slice(1).map(r=>{const a=r.samples[0],b=r.samples[r.n];return {r,start:closest(a.x,a.z,false).d,end:closest(b.x,b.z,false).d};});
const dustCount=460,particlePos=new Float32Array(dustCount*3),particleColor=new Float32Array(dustCount*3),particleSize=new Float32Array(dustCount),particleAlpha=new Float32Array(dustCount),particles=Array.from({length:dustCount},()=>({life:0}));
const pg=new T.BufferGeometry();for(const [name,arr,k] of [['position',particlePos,3],['tint',particleColor,3],['size',particleSize,1],['opacity',particleAlpha,1]])pg.setAttribute(name,new T.BufferAttribute(arr,k).setUsage(T.DynamicDrawUsage));
const particleMat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`attribute float size;attribute float opacity;attribute vec3 tint;varying vec3 col;varying float fade;uniform float scale;void main(){col=tint;fade=opacity;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size*scale/-p.z,1.,96.);}`,fragmentShader:`varying vec3 col;varying float fade;void main(){float r=length(gl_PointCoord-.5)*2.;float a=1.-smoothstep(.10,1.,r);if(a<.015||fade<.001)discard;gl_FragColor=vec4(col,a*fade);}`,uniforms:{scale:{value:600}}});
const points=new T.Points(pg,particleMat);points.frustumCulled=false;scene.add(points);
let pi=0,emission=0;function particle(x,y,z,vx,vy,vz,col,life,size){let i=pi++%dustCount,p=particles[i];Object.assign(p,{life,total:life,vx,vy,vz,size});particlePos.set([x,y,z],i*3);particleColor.set(col,i*3);}
document.fonts.load('900 28px Race');
const traceN=108,tracePos=new Float32Array(traceN*6*3),traceColors=new Float32Array(traceN*6*4),traceAges=new Float32Array(traceN).fill(-20);
const traceGeo=new T.BufferGeometry();traceGeo.setAttribute('position',new T.BufferAttribute(tracePos,3).setUsage(T.DynamicDrawUsage));traceGeo.setAttribute('color',new T.BufferAttribute(traceColors,4).setUsage(T.DynamicDrawUsage));
const streak=new T.Mesh(traceGeo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));streak.frustumCulled=false;scene.add(streak);
let lastTrace=null,traceIndex=0;
function trace(){
 if(s.speed<27||s.spin>0){lastTrace=null;return;}
 let p={x:s.x,y:s.y+.14,z:s.z,rx:-s.dz,rz:s.dx};
 if(lastTrace&&Math.hypot(p.x-lastTrace.x,p.z-lastTrace.z)<.36)return;
 if(lastTrace&&Math.hypot(p.x-lastTrace.x,p.z-lastTrace.z)<3){
   const w=s.usingNitro?.14:.04+random()*.065;
   for(let sign of [-1,1]){
     const id=traceIndex++%traceN;traceAges[id]=clock;
     for(let [j,corner] of [[0,[lastTrace,-w]],[1,[lastTrace,w]],[2,[p,w]],[3,[lastTrace,-w]],[4,[p,w]],[5,[p,-w]]]){
       const [v,b]=corner,off=sign*.53+b,idx=id*6+j;
       tracePos.set([v.x+off*v.rx,v.y,v.z+off*v.rz],idx*3);traceColors.set(s.usingNitro?[.15,.8,1,.6]:[1,s.drift?.32:.76,.075,.56],idx*4);
     }
   }
 }
 lastTrace=p;
}
const s={},keys=new Set(),stats={fps:0,min:0,max:0,tri:0,ping:0};
let paused=false,clock=0,phasePrev='',steerValue=0,camReady=false,camDir=new T.Vector3(),frames=[],lastFrame=0,lastStats=0;
let lastShadowX=Infinity,lastShadowZ=Infinity,lastShadowT=-1;
let previousBranch=-1,checkpoint=0,wallCooldown=0,stepWheel=0,lastSoundCount=5;
const $=id=>document.getElementById(id);
function reset(){
 Object.assign(s,{phase:'grid',count:2.38,time:0,route:main,d:0,lat:0,lateral:0,speed:0,heading:0,slide:0,drift:0,charge:0,boost:0,usingNitro:false,nitro:0,spin:0,invuln:0,noticeTime:0,notice:'',position:1,lap:1,laps:1,moved:false,arrow:0,progress:0,lapArmed:false,musicAge:0,musicActive:false});
 lastTrace=null;traceAges.fill(-20);let p=place(0);Object.assign(s,{x:p.x,y:p.y+.19,z:p.z,dx:p.dx,dz:p.dz});startBird.g.visible=true;lastSoundCount=5;checkpoint=0;previousBranch=-1;steerValue=0;phasePrev='';paused=false;camReady=false;wallCooldown=0;audio.reset();emission=0;
 for(let p of particles)p.life=0;for(let i of pickups){i.cool=0;i.g.visible=true;}for(const k of ['help','finish'])$(k).hidden=true;$('controls').classList.remove('hidden');updateVisual(0);
}
function message(msg,color='#ffd971',t=.9){s.notice=msg;s.noticeColor=color;s.noticeTime=t;}
function recover(){if(s.phase!=='running'||paused)return;s.lat=0;s.lateral=s.heading=s.slide=s.spin=s.boost=s.charge=0;s.speed=Math.min(Math.max(s.speed,0),14);s.invuln=1.1;camReady=false;message('Zurück auf der Strecke', '#f2f0ff');}
function pause(){if(s.phase==='finished')return;paused=!paused;$('help').hidden=!paused;keys.clear();audio.start();if(!paused)lastFrame=performance.now();}
function finish(){s.phase='finished';s.boost=0;s.usingNitro=false;audio.fx('finish');let best=s.time;try{let saved=Number(localStorage.getItem('valley-one-lap-best'));if(saved>0)best=Math.min(saved,s.time);localStorage.setItem('valley-one-lap-best',String(best));}catch{}
 $('resultTime').textContent=formatTime(s.time);$('best').textContent=(s.time<=best?'Personal best':'Best lap · '+formatTime(best));$('finish').hidden=false;$('controls').classList.add('hidden');}
function press(code){audio.start();if(['KeyH','Escape','KeyP','Slash'].includes(code)){pause();return;}if(code==='KeyM'){audio.mute();$('soundLabel').textContent='M · '+(audio.enabled?'On':'Off');return;}if(code==='Enter'&&s.phase==='finished'){reset();return;}if(code==='KeyR'){recover();return;}if(!paused)keys.add(code);}
const codes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space','ShiftLeft','ShiftRight','KeyH','KeyR','KeyP','KeyM','Escape','Enter','Slash'];
addEventListener('keydown',e=>{if(codes.includes(e.code)){e.preventDefault();if(!e.repeat)press(e.code);}});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
for(const btn of document.querySelectorAll('[data-key]')){btn.onpointerdown=e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);press(btn.dataset.key);};btn.onpointerup=btn.onpointercancel=()=>keys.delete(btn.dataset.key);}
$('hint').onclick=pause;$('resume').onclick=pause;$('restart').onclick=$('again').onclick=()=>{audio.start();reset();};
const held=(...k)=>k.some(a=>keys.has(a));
function simulate(dt){
 clock+=dt;s.noticeTime=Math.max(0,s.noticeTime-dt);
 if(s.phase==='grid'){
  s.count-=dt;const beat=s.count>1.17?2:s.count>0?1:0;if(beat!==lastSoundCount){audio.fx(['go','amber','red'][beat]);lastSoundCount=beat;}
  if(s.count<=0){s.phase='running';if(held('KeyW','ArrowUp'))s.speed=7;}return;
 }
 if(s.phase==='finished')return;s.time+=dt;s.invuln=Math.max(0,s.invuln-dt);wallCooldown=Math.max(0,wallCooldown-dt);
 const throttle=held('ArrowUp','KeyW'),brake=held('ArrowDown','KeyS');
 const input=Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft'));
 steerValue=mix(steerValue,input,1-Math.exp(-dt*8));const wasDrift=s.drift;
 s.spin=Math.max(0,s.spin-dt);s.drift=held('Space')&&Math.abs(steerValue)>.28&&s.speed>12&&s.spin<=0;
 if(s.drift)s.charge=Math.min(2.4,s.charge+dt);
 if(wasDrift&&!s.drift){if(s.charge>.47){s.boost=Math.max(s.boost,.52+s.charge*.48);audio.fx('boost');}s.charge=0;}
 const wasNitro=s.usingNitro;s.usingNitro=held('ShiftLeft','ShiftRight')&&s.nitro>0&&s.speed>1&&s.spin<=0;
 if(s.usingNitro){s.nitro=Math.max(0,s.nitro-dt*.24);s.boost=.16;if(!wasNitro)audio.fx('boost');}
 else s.boost=Math.max(0,s.boost-dt);
 const p=at(s.d,s.route),curve=at(s.d+3.0,s.route),curvature=(p.dx*curve.dz-p.dz*curve.dx)/3;
 let w=width(s.d,s.route);const grass=Math.abs(s.lat)>w-.2,boost=s.boost>0;
 let incline=(height(p.x+2*p.dx,p.z+2*p.dz)-height(p.x,p.z))/2;
 const top=grass?24:boost?61:s.drift?43:46.5,drive=boost?40:28;
 if(throttle||boost)s.speed+=drive*(1-.75*clamp(s.speed/top,0,1))*dt;
 if(brake)s.speed-=dt*(s.speed>0?44:13);
 if(!throttle&&!boost&&!brake)s.speed-=Math.sign(s.speed)*Math.min(Math.abs(s.speed),(4+Math.abs(s.speed)*.12)*dt);
 if(Math.abs(s.speed)>1)s.speed-=clamp(incline,-.4,.4)*9*dt;
 if(s.speed>top)s.speed=Math.max(top,s.speed-(grass?34:13)*dt);s.speed=clamp(s.speed,-8.5,64);
 const speedFraction=clamp(Math.abs(s.speed)/22,0,1);
 const steer=steerValue*(s.drift?.54:.37)*speedFraction;
 s.heading=mix(s.heading,steer,1-Math.exp(-dt*(s.drift?3.2:7)));
 let targetLat=Math.sin(s.heading)*s.speed-clamp(curvature*s.speed*s.speed*.024,-1.5,1.5);
 if(s.spin>0)targetLat+=Math.sin(s.spin*7)*4;
 s.lateral=mix(s.lateral,targetLat,1-Math.exp(-dt*(grass?3:s.drift?3.8:6.5)));
 s.lat+=s.lateral*dt;
 const prev=s.d;s.d+=s.speed*Math.cos(s.heading)*dt;s.moved||=Math.abs(s.speed)>1;
 if(s.route===main) {
   if(!s.lapArmed&&s.d>main.length*.10)s.lapArmed=true;
   for(let k=0;k<branches.length;k++){const b=branches[k];
     if(s.speed>0&&prev<b.start&&s.d>=b.start){let dest=at(8,b.r),base=at(b.start,main),side=Math.sign((dest.x-base.x)*base.rx+(dest.z-base.z)*base.rz);
       if(s.lat*side>1.75&&steerValue*side>.15){s.route=b.r;s.d-=b.start;s.lat*=.53;previousBranch=k;break;}}
   }
   if(s.route===main){if(s.d<0)s.d=0;if(s.d>=main.length+5&&s.lapArmed&&checkpoint>=3){finish();return;}}
 }else{const b=branches[previousBranch];if(s.d>=s.route.length){s.d=b.end+(s.d-s.route.length);s.route=main;}else if(s.d<0){s.d=b.start+s.d;s.route=main;}}
 s.progress=s.route===main?s.d:mix(branches[previousBranch].start,branches[previousBranch].end,s.d/s.route.length);
 if(s.progress>(checkpoint+1)*main.length/4&&checkpoint<3)checkpoint++;
 let barrier=(s.route===main&&((s.d>=woodStart&&s.d<woodEnd)||(s.d>=stoneStart&&s.d<stoneEnd)))?width(s.d)+.05:16.4;
 if(s.route===main&&((s.d>farmStart-12&&s.d<farmStart+67&&s.lat>0)||(s.d>farmEnd-77&&s.d<farmEnd-11&&s.lat<0)||(s.d>stoneEnd+13&&s.d<stoneEnd+106&&s.lat>0)))barrier=8.5;
 if(Math.abs(s.lat)>barrier){s.lat=Math.sign(s.lat)*barrier;s.lateral*=-.30;s.heading*=-.3;if(wallCooldown===0&&Math.abs(s.speed)>8){s.speed*=.66;wallCooldown=.65;audio.fx('hit');}}
 let loc=place(s.d,s.lat,s.route);s.x=loc.x;s.z=loc.z;s.y=loc.y+.205;s.dx=loc.dx;s.dz=loc.dz;
 if(s.route===main&&((s.d>woodStart&&s.d<woodEnd)||(s.d>stoneStart&&s.d<stoneEnd)))s.y+=.10;
 if(s.invuln<=0){for(const o of obstacles){let dx=s.x-o.x,dz=s.z-o.z;if(dx*dx+dz*dz<(o.radius+.66)**2){s.speed*=.44;s.lat-=Math.sign(s.lat||1)*1.15;s.lateral=-Math.sign(s.lat)*3;s.invuln=1;audio.fx('hit');break;}}}
 for(const item of pickups){if(item.cool>0){item.cool-=dt;item.g.visible=item.cool<=0;continue;}
   const dx=item.x-s.x,dz=item.z-s.z;if(dx*dx+dz*dz<(item.type==='nitro'?2.2:1.65)&&s.invuln<=0){
     item.cool=9;item.g.visible=false;
     if(item.type==='nitro'){s.nitro=clamp(s.nitro+.34,0,1);audio.fx('pickup');message('Nitro +','#96eaff',.67);}
     else{s.spin=1.06;s.speed*=.48;s.boost=s.charge=0;s.invuln=1.19;audio.fx('hit');}
   }
 }
 s.slide=mix(s.slide,s.drift?steerValue*.38:0,1-Math.exp(-dt*5.5));stepWheel+=s.speed*dt/.36;trace();
}
function visualParticles(dt,trail){
 if(trail){emission+=dt*(s.boost>0?122:Math.abs(s.speed)*1.56);let max=22;
  while(emission>=1&&max--){emission--;const side=random()>.5?1:-1,p=new T.Vector3(side*.53,.31,1.25);kart.g.localToWorld(p);
   const hot=s.boost>0||s.drift||s.speed>29;const shade=random();
   let col=s.usingNitro?[.25+shade*.4,.82,1]:s.drift?[1,.37+shade*.30,.07]:hot?[1,.62+shade*.36,.11+shade*.23]:[.67+shade*.1,.51+shade*.15,.33+shade*.15];
   particle(p.x,p.y,p.z,-s.dx*(2+random()*4)+(random()-.5)*1.6,.19+random()*.8,-s.dz*(2+random()*4)+(random()-.5)*1.6,col,(hot?.26:.4)+random()*.42,(hot?.11:.24)+random()*.26);
  }}
 for(let i=0;i<dustCount;i++){
  let p=particles[i];if(p.life<=0){particleAlpha[i]=0;continue;}p.life-=dt;let f=clamp(p.life/p.total,0,1);
  particlePos[i*3]+=p.vx*dt;particlePos[i*3+1]+=p.vy*dt;particlePos[i*3+2]+=p.vz*dt;particleSize[i]=p.size*(1.5-f*.6);particleAlpha[i]=f*.85;
 }for(let a of Object.values(pg.attributes))a.needsUpdate=true;
}
function updateVisual(dt){
 let v=clamp(Math.abs(s.speed)/46,0,1),p=place(s.d,s.lat,s.route),yaw=Math.atan2(-p.dx,-p.dz),spin=s.spin>0?TAU*(1-s.spin/1.06):0;
 kart.g.position.set(s.x,s.y+.017*Math.sin(clock*43)*v,s.z);kart.g.rotation.order='YXZ';
 kart.g.rotation.y=yaw-s.heading-s.slide+spin;
 const ahead=place(s.d+1.35,s.lat,s.route),behind=place(s.d-1.35,s.lat,s.route);
 kart.g.rotation.x=Math.atan2(ahead.y-behind.y,2.7);
 const sideRise=height(s.x+p.rx*.8,s.z+p.rz*.8)-height(s.x-p.rx*.8,s.z-p.rz*.8);
 kart.g.rotation.z=clamp(Math.atan2(sideRise,1.6),-.24,.24)+steerValue*.067*v;
 kart.driver.rotation.z=steerValue*.13*v;kart.driver.position.y=.88+.013*Math.sin(clock*(7+v*9));
 for(let w of kart.wheels)w.rotation.x=-stepWheel;for(let wh of kart.steer)wh.rotation.y=-steerValue*.37;
 contact.position.set(s.x,s.y+.025,s.z);contact.rotation.order='YXZ';contact.rotation.y=kart.g.rotation.y;contact.rotation.x=kart.g.rotation.x-Math.PI/2;
 let blazing=s.phase==='running'&&(s.boost>0||s.drift||s.speed>28);for(let e of glowExhaust){e.visible=blazing;e.material.color.set(s.usingNitro?0x64e7ff:s.drift?0xff6923:0xffd351);let sz=(s.boost>0?1.35:.80)*(.85+.17*Math.sin(clock*57));e.scale.set(sz,sz*.68,1);}
 engineGlow.intensity=blazing?4.5:0;engineGlow.color.set(s.usingNitro?0x57d9ff:0xffad3c);engineGlow.position.set(s.x-p.dx,s.y+.55,s.z-p.dz);
 if(startBird.g.visible){const b=place(6.2,-2.5);let lift=s.phase==='grid'?0:Math.min(12,s.time*3.6);
 startBird.g.position.set(b.x-2.3*lift*p.rx,b.y+5.10+lift+.12*Math.sin(clock*3.8),b.z-2.3*lift*p.rz);startBird.g.rotation.y=Math.atan2(-b.dx,-b.dz);startBird.g.scale.setScalar(1.66);
 for(let j=0;j<2;j++)startBird.wings[j].rotation.z=(j?1:-1)*(.20+.25*Math.sin(clock*5.8));
 const bulb=s.phase==='grid'?(s.count>1.17?0xff1b17:0xff9815):0x58ff22;startBird.lens.color.setHex(bulb);startBird.lens.emissive.setHex(bulb);startBird.halo.material.color.setHex(bulb);if(lift>=11)startBird.g.visible=false;}
 for(let item of pickups)if(item.type==='nitro'&&item.g.visible){item.g.rotation.y=clock*1.6+item.seed;item.g.position.y=item.y+.18+.15*Math.sin(clock*3.5+item.seed);}
 const look=at(s.d+Math.max(2,8*v),s.route),targetDir=new T.Vector3(p.dx*.78+look.dx*.22,0,p.dz*.78+look.dz*.22).normalize();
 if(!camReady)camDir.copy(targetDir);else camDir.lerp(targetDir,1-Math.exp(-dt*8)).normalize();
 const dist=7.7+v*6.2+(s.boost>0?1.1:0),up=2.89+v*1.09,eye=new T.Vector3(s.x-camDir.x*dist,s.y+up,s.z-camDir.z*dist);
 eye.y=Math.max(eye.y,height(eye.x,eye.z)+1.0);
 if(!camReady)camera.position.copy(eye);else camera.position.lerp(eye,1-Math.exp(-dt*(v>0?15:9)));
 let lookDist=15+v*5;let rise=clamp((ahead.y-behind.y)/2.7,-.18,.23);
 camera.up.set(0,1,0);camera.lookAt(s.x+camDir.x*lookDist,s.y+.68+rise*lookDist*.61,s.z+camDir.z*lookDist);
 const targetFov=61+v*10+(s.boost>0?3.2:0);camera.fov=mix(camera.fov,targetFov,camReady?1-Math.exp(-dt*4):1);camera.updateProjectionMatrix();camReady=true;
 const guide=at(s.d+11+v*10,s.route);s.arrow=Math.atan2(p.dx*guide.dz-p.dz*guide.dx,p.dx*guide.dx+p.dz*guide.dz)*.71-s.heading;
 sun.target.position.set(s.x+p.dx*12,s.y,s.z+p.dz*12);sun.position.copy(sun.target.position).add(new T.Vector3(35,52,-42));
 if(Math.hypot(s.x-lastShadowX,s.z-lastShadowZ)>2.1||clock-lastShadowT>.38){renderer.shadowMap.needsUpdate=true;lastShadowX=s.x;lastShadowZ=s.z;lastShadowT=clock;}
 for(let i=0;i<traceN;i++){let alpha=.64*clamp(1-(clock-traceAges[i])/.38,0,1)**1.4;for(let j=0;j<6;j++)traceColors[(i*6+j)*4+3]=alpha;}
 traceGeo.attributes.position.needsUpdate=true;traceGeo.attributes.color.needsUpdate=true;
 kart.g.updateMatrixWorld();visualParticles(dt,(s.moved&&Math.abs(s.speed)>2&&s.phase==='running'));
}
function resize(){renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();resizeHud();particleMat.uniforms.scale.value=innerHeight*renderer.getPixelRatio()*.82;}
addEventListener('resize',resize);resize();reset();
function frame(now){
 const raw=lastFrame?(now-lastFrame)/1000:0,dt=clamp(raw,0,document.hidden?.1:.65);lastFrame=now;
 if(!paused){let remaining=dt;while(remaining>.00001){let h=Math.min(1/90,remaining);simulate(h);remaining-=h;}updateVisual(dt);}
 audio.update(dt,s,paused);s.musicActive=audio.playing&&audio.enabled;s.musicAge=audio.musicAge;
 if(frames.length===8&&frames.filter(f=>f<20).length>=5&&renderer.getPixelRatio()>.70){renderer.setPixelRatio(.7);renderer.setSize(innerWidth,innerHeight,false);particleMat.uniforms.scale.value=innerHeight*.7*.82;}
 renderer.render(scene,camera);if(raw>0){frames.push(Math.round(1/raw));if(frames.length>120)frames.shift();}
 if(now-lastStats>475){stats.fps=frames.length?Math.round(frames.slice(-12).reduce((a,b)=>a+b,0)/Math.min(12,frames.length)):0;stats.min=frames.length?Math.min(...frames):0;stats.max=frames.length?Math.max(...frames):0;stats.tri=renderer.info.render.triangles;lastStats=now;}
 drawHUD(s,stats);$('controls').classList.toggle('hidden',s.moved||paused||s.phase==='finished');requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
