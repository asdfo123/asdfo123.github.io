import * as THREE from '../../_shared/three.module.js';
import { makeCity, randomStream } from './city.js';
import { createHero, makeWake } from './hero.js';
import { Flight, FixedClock, COURSE, LIMIT, STEP } from './flight.js';
import { FlightAudio } from './audio.js';

const $ = id => document.getElementById(id);
const vec = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
const clamp=THREE.MathUtils.clamp;
const params=new URLSearchParams(location.search);

function makeGate(scene){
  const group=new THREE.Group();
  const bright=new THREE.MeshBasicMaterial({color:0xffcf91,transparent:true,opacity:.84,depthWrite:false});
  const muted=new THREE.MeshBasicMaterial({color:0xffc887,transparent:true,opacity:.26,depthWrite:false});
  const mist=new THREE.MeshBasicMaterial({color:0xffab61,transparent:true,opacity:.13,
    depthWrite:false,blending:THREE.AdditiveBlending});
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const emitter=new THREE.Mesh(new THREE.TorusGeometry(1,.013,5,12,.42),bright);
    const halo=new THREE.Mesh(new THREE.TorusGeometry(1,.045,5,12,.42),mist);
    const mark=new THREE.Mesh(new THREE.BoxGeometry(.073,.021,.031),bright);
    emitter.rotation.z=halo.rotation.z=a-.21;
    mark.rotation.z=a;mark.position.set(Math.cos(a)*1.09,Math.sin(a)*1.09,0);
    group.add(halo,emitter,mark);
  }
  const full=new THREE.Mesh(new THREE.TorusGeometry(1,.006,5,64),muted);
  group.add(full);
  group.children.forEach(child=>child.material.side=THREE.DoubleSide);
  scene.add(group);
  return (g,t)=>{
    group.visible=!!g;
    if(!g)return;
    group.position.set(g.x,g.y,g.z);
    group.scale.setScalar(g.r);
    group.rotation.z=.11+Math.sin(t*.5)*.10;
    bright.opacity=.64+Math.sin(t*3.1)*.12;
    mist.opacity=.10+Math.sin(t*3.1)*.045;
  };
}

function makeCable(scene){
  const count=18, geometry=new THREE.BufferGeometry();
  const positions=new Float32Array(count*3),under=new Float32Array(count*3);
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0xebf3f8,transparent:true,opacity:.93}));
  const shadowGeo=new THREE.BufferGeometry();
  shadowGeo.setAttribute('position',new THREE.BufferAttribute(under,3).setUsage(THREE.DynamicDrawUsage));
  const shadow=new THREE.Line(shadowGeo,new THREE.LineBasicMaterial({color:0xa3bdd7,transparent:true,opacity:.45}));
  const endpoint=new THREE.Mesh(new THREE.SphereGeometry(.33,8,8),new THREE.MeshBasicMaterial({color:0xffd093}));
  for(const item of [line,shadow,endpoint]){
    item.frustumCulled=false;item.visible=false;scene.add(item);
  }
  return (on,hand,anchor,t)=>{
    line.visible=shadow.visible=endpoint.visible=!!on;
    if(!on)return;
    endpoint.position.copy(anchor);
    for(let i=0;i<count;i++){
      const f=i/(count-1),swing=Math.sin(Math.PI*f)*(.38+Math.sin(f*19-t*16)*.11);
      const x=THREE.MathUtils.lerp(hand.x,anchor.x,f),z=THREE.MathUtils.lerp(hand.z,anchor.z,f);
      const y=THREE.MathUtils.lerp(hand.y,anchor.y,f)-swing;
      positions.set([x,y,z],i*3);
      under.set([x+.13,y-.14,z+.07],i*3);
    }
    geometry.attributes.position.needsUpdate=shadowGeo.attributes.position.needsUpdate=true;
  };
}

function makeBurst(scene){
  const cap=148, particle=[];
  const geometry=new THREE.BufferGeometry();
  const position=new Float32Array(cap*6), color=new Float32Array(cap*6);
  geometry.setAttribute('position',new THREE.BufferAttribute(position,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(color,3).setUsage(THREE.DynamicDrawUsage));
  const sparks=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
    vertexColors:true,transparent:true,opacity:.86,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  sparks.frustumCulled=false;
  scene.add(sparks);
  let random=randomStream(22119);
  return {
    reset(){particle.length=0; random=randomStream(22119); geometry.setDrawRange(0,0);},
    spawn(center,velocity,kind,gate){
      const count=kind==='gate'?48:kind==='impact'?30:14;
      for(let i=0;i<count;i++){
        if(particle.length>=cap)particle.shift();
        const a=random()*Math.PI*2, amp=3+random()*18;
        const offset=kind==='gate'?(gate?.r??4):0;
        const life=.29+random()*.58;
        const p=vec(center.x+Math.cos(a)*offset,center.y+Math.sin(a)*offset,center.z+(random()-.5));
        const v=vec(Math.cos(a)*amp,Math.sin(a)*amp,velocity.z*.23+(random()-.5)*17);
        particle.push({p,v,age:0,life,reach:.018+random()*.051,blue:kind==='attach'});
      }
    },
    draw(dt){
      let i=0;
      for(let j=particle.length-1;j>=0;j--){
        const s=particle[j];
        s.age+=dt;
        if(s.age>s.life){particle.splice(j,1);continue;}
        s.p.addScaledVector(s.v,dt);s.v.y-=dt*12.4;
        const gain=(1-s.age/s.life)**1.25;
        const {x,y,z}=s.p;
        position.set([x,y,z,x-s.v.x*s.reach,y-s.v.y*s.reach,z-s.v.z*s.reach],i*6);
        color.set([gain,gain*(s.blue?.91:.57),gain*(s.blue?.80:.22),gain*.1,gain*.035,gain*.01],i*6);
        i++;
      }
      geometry.setDrawRange(0,i*2);
      geometry.attributes.position.needsUpdate=geometry.attributes.color.needsUpdate=true;
    }
  };
}

function makeSpeedLines(camera){
  const count=38, arr = new Float32Array(count*6);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(arr,3).setUsage(THREE.DynamicDrawUsage));
  const mat=new THREE.LineBasicMaterial({color:0xdbe7fa,transparent:true,opacity:0,
    depthWrite:false,blending:THREE.AdditiveBlending});
  const streaks=new THREE.LineSegments(g,mat);
  streaks.frustumCulled=false;
  camera.add(streaks);
  const r=randomStream(22);
  const motes=Array.from({length:count},()=>{
    const a=r()*Math.PI*2;
    return {x:Math.cos(a),y:Math.sin(a),offset:r(),s:r()};
  });
  return (t,speed,live)=>{
    mat.opacity=live?clamp((speed-43)*.009,0,.22):0;
    streaks.visible=mat.opacity>.005;
    if (!streaks.visible) return;
    for(let i=0;i<count;i++){
      const p=motes[i], phase=(p.offset+t*(.64+p.s*.41))%1;
      const d=25-phase*22;
      const y=p.y*d*(.51+p.s*.22),x=p.x*d*camera.aspect*(.51+p.s*.24);
      const len=1.04+phase*(.05+p.s*.08);
      arr.set([x/len,y/len,-d-.20,x,y,-d],i*6);
    }
    g.attributes.position.needsUpdate=true;
  };
}

function makeMap(city) {
  const canvas=$('minimap'), ctx=canvas.getContext('2d');
  const w=422,h=276,ratio=.83;
  canvas.width=w;canvas.height=h;
  const cx=w*.5,cy=h*.64;
  const b=city.bounds;
  const buildings=city.mapBuildings;
  const colors=['#58647f','#61647d','#617795','#747487','#585d79','#637e97','#6d657f'];
  return (p,heading,index)=>{
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle='#172036';ctx.fillRect(0,0,w,h);
    ctx.translate(cx,cy);
    ctx.rotate(-heading);ctx.scale(ratio,ratio);ctx.translate(-p.x,-p.z);
    ctx.fillStyle='#323e57';ctx.fillRect(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ);
    ctx.fillStyle='#3c5656';ctx.fillRect(72,72,120,120);
    ctx.fillStyle='#233b50';ctx.fillRect(116,105,46,59);
    for(const m of buildings) {
      if(Math.abs(m.x-p.x)>305||Math.abs(m.z-p.z)>315)continue;
      ctx.fillStyle=colors[m.style];
      ctx.fillRect(m.x-m.w/2,m.z-m.d/2,m.w,m.d);
    }
    ctx.strokeStyle='#d4a5757a';ctx.lineWidth=1.7;ctx.setLineDash([6,7]);ctx.beginPath();
    ctx.moveTo(p.x,p.z);
    for(let i=index;i<COURSE.length;i++)ctx.lineTo(COURSE[i].x,COURSE[i].z);
    ctx.stroke();ctx.setLineDash([]);
    ctx.setTransform(1,0,0,1,0,0);
    ctx.strokeStyle='#b1cbe132';ctx.lineWidth=1;
    for(const r of [45,85,127]){
      ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.stroke();
    }
    for(let i=index;i<COURSE.length;i++){
      const m=COURSE[i], x=(m.x-p.x)*ratio, z=(m.z-p.z)*ratio;
      const sn=Math.sin(-heading),cs=Math.cos(-heading);
      const xx=x*cs-z*sn+cx, yy=x*sn+z*cs+cy;
      if(i===index||xx>0&&xx<w&&yy>0&&yy<h){
        ctx.save();ctx.translate(clamp(xx,11,w-11),clamp(yy,11,h-11));ctx.rotate(Math.PI/4);
        ctx.fillStyle=i===index?'#ffd195':'#7c6b70';
        ctx.fillRect(-5,-5,10,10);
        if(i===index){ctx.fillStyle='#92705e';ctx.fillRect(-2,-2,4,4);}
        ctx.restore();
      }
    }
    ctx.beginPath();ctx.moveTo(cx,cy-10);ctx.lineTo(cx+8,cy+7);ctx.lineTo(cx,cy+4);ctx.lineTo(cx-8,cy+7);ctx.closePath();
    ctx.fillStyle='#b2fff4';ctx.strokeStyle='#153f49';ctx.lineWidth=2;ctx.stroke();ctx.fill();
  };
}

function getShadowFloor(city,p) {
  let floor=0;
  for(const b of city.collisions){
    if(p.y>=b.h&&b.h>floor&&Math.abs(b.x-p.x)<b.w/2&&Math.abs(b.z-p.z)<b.d/2)floor=b.h;
  }
  return floor;
}

function clockString(t) {
  const s=Math.max(0,Math.ceil(t));
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}

function boot(){
  const viewport=$('viewport');
  const renderer=new THREE.WebGLRenderer({
    antialias:true,alpha:false,powerPreference:'high-performance',stencil:false
  });
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.11;
  renderer.domElement.setAttribute('aria-label','Third-person view of the Northbank skyline');
  viewport.append(renderer.domElement);

  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(61,1,.44,6500);
  scene.add(camera);
  const city=makeCity(scene), hero=createHero(scene);
  const leftWake=makeWake(scene),rightWake=makeWake(scene);
  const drawGate=makeGate(scene), drawCable=makeCable(scene);
  const streaks=makeSpeedLines(camera), burst=makeBurst(scene), drawMap=makeMap(city);
  const audio=new FlightAudio();

  const result=$('result'),marker=$('marker'),touchInputs=new Map(), keys=new Set();
  const segments=Array.from($('segments').children),suit=Array.from($('integrity').children);
  const controlled=new Set([
    'KeyA','KeyD','KeyS','KeyW','ArrowLeft','ArrowRight','ArrowUp','ArrowDown',
    'Space','ShiftLeft','ShiftRight'
  ]);
  const data={
    count:$('count'),clock:$('clock'),objective:$('objective-text'),
    mode:$('mode'),speed:$('speed'),altitude:$('altitude'),heading:$('heading'),
    distance:$('distance'),gateName:$('gate-name'),toast:$('toast'),
    launch:$('launch'),impact:$('impact')
  };
  const clock=new FixedClock();
  let lastTime=performance.now(),ambient=0,uiTimer=0,toast=0,shake=0,flash=0;
  let mouse=false,cameraReset=true,displayIndex=-1,displayIntegrity=-1,renderFrames=0;
  let width=0,height=0,mouseLast=-10;
  let camHeading=0,camPitch=-.35,camRoll=0;
  const center=vec(),target=vec(),desired=vec(),up=vec(),look=vec(),worldMarker=vec();
  const flight=new Flight(city,onEvent);
  const shoot=vec();

  function start(){
    if(flight.phase!=='ready')return;
    flight.phase='flight';
    data.launch.hidden=true;
  }

  function restart(){
    flight.reset(true);clock.remaining=0;cameraReset=true;shake=flash=toast=0;
    leftWake.clear();rightWake.clear();burst.reset();hero.reset();
    result.hidden=true;data.toast.classList.remove('show');data.launch.hidden=true;
    data.impact.style.opacity='0';
    displayIndex=displayIntegrity=-1;
    uiTimer=0;
    if(document.activeElement!==document.body)document.activeElement.blur();
  }

  function onEvent(kind){
    audio.play(kind);
    if(kind==='gate'){
      const g=COURSE[flight.index-1];
      shoot.set(g.x,g.y,g.z);
      burst.spawn(shoot,flight.v,kind,g);
      toast=1.2;data.toast.textContent='Gate '+String(flight.index).padStart(2,'0')+' cleared';
      data.toast.classList.add('show');
    }
    if(kind==='attach')burst.spawn(flight.anchor,flight.v,kind);
    if(kind==='impact'){
      shake=1;flash=1;
      burst.spawn(flight.p,flight.v,kind);
    }
    if(kind==='won'||kind==='lost'){
      if(kind==='lost'&&flight.p.y<3){
        flash=1;shake=1;
        burst.spawn(flight.p,flight.v,'impact');
      }
      setResult(kind);
    }
  }

  function setResult(kind){
    const won=kind==='won', time=flight.tick*STEP;
    $('result-title').textContent=won?'Relay complete':'Run ended';
    $('result-detail').textContent=flight.reason;
    $('result-gates').textContent=flight.index+' / '+COURSE.length;
    $('result-time').textContent=time.toFixed(2)+' s';
    $('result-speed').textContent=Math.round(flight.best*3.6)+' km/h';
    result.hidden=false;
  }

  function readControls(){
    const active=(touch,...codes)=>codes.some(code=>keys.has(code)) || Array.from(touchInputs.values()).includes(touch);
    return {
      steer:Number(active('right','ArrowRight','KeyD'))-Number(active('left','ArrowLeft','KeyA')),
      pitch:active('pitch','ArrowUp','KeyW'),
      flare:active('flare','ArrowDown','KeyS'),
      dive:active('dive','ShiftLeft','ShiftRight'),
      swing:mouse||active('swing','Space')
    };
  }

  function setSound(){
    audio.activate();
    const muted=audio.toggle();
    $('sound').setAttribute('aria-pressed',String(!muted));
    $('sound-state').textContent=muted?'Sound off':'Sound on';
  }

  window.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    const {code}=event;
    if(controlled.has(code)&&!((code==='Space')&&event.target instanceof HTMLButtonElement)){
      event.preventDefault();
      keys.add(code);audio.activate();start();
    } else if(!event.repeat){
      if(code==='Enter' && !(event.target instanceof HTMLButtonElement)){
        audio.activate();start();
      } else if(code==='KeyR'){
        event.preventDefault();audio.activate();restart();
      } else if(code==='KeyM')setSound();
    }
  });
  window.addEventListener('keyup',event=>keys.delete(event.code));
  window.addEventListener('blur',()=>{keys.clear();touchInputs.clear();mouse=false;});
  viewport.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    event.preventDefault();
    mouse=true;mouseLast=ambient;audio.activate();start();
    viewport.setPointerCapture(event.pointerId);
  });
  window.addEventListener('pointerup',()=>mouse=false);
  window.addEventListener('pointercancel',()=>mouse=false);
  viewport.addEventListener('contextmenu',event=>event.preventDefault());
  $('sound').addEventListener('click',setSound);
  $('restart').addEventListener('click',()=>{audio.activate();restart();});
  document.querySelectorAll('.touch button').forEach(button=>{
    button.addEventListener('pointerdown',event=>{
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      touchInputs.set(event.pointerId,button.dataset.input);
      audio.activate();start();
    });
    const release=event=>touchInputs.delete(event.pointerId);
    button.addEventListener('pointerup',release);
    button.addEventListener('pointercancel',release);
    button.addEventListener('lostpointercapture',release);
  });

  function resize(){
    width=viewport.clientWidth;
    height=viewport.clientHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
    renderer.setSize(width,height,false);
    camera.aspect=width/Math.max(1,height);
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize',resize);
  resize();

  function cameraTick(dt,speed){
    const heading=flight.heading;
    const delta=THREE.MathUtils.euclideanModulo(heading-camHeading+Math.PI,Math.PI*2)-Math.PI;
    camHeading+=cameraReset?delta:delta*(1-Math.exp(-dt*5.8));
    const swing=!!flight.rope;
    const angle=Math.atan2(flight.v.y,Math.hypot(flight.v.x,flight.v.z));
    const pitch=clamp(-.245+angle*.55,-.82,.12);
    const roll=-flight.bank*.165+(flight.phase==='ready'?-.048:0);
    camPitch=cameraReset?pitch:THREE.MathUtils.damp(camPitch,pitch,4.1,dt);
    camRoll=cameraReset?roll:THREE.MathUtils.damp(camRoll,roll,5.4,dt);
    const sx=Math.sin(camHeading),sz=-Math.cos(camHeading),rx=-sz,rz=sx;
    const narrow=width<580;
    const back=(narrow?16.8:13.6)+Math.max(0,speed-31)*.087+(swing?1.4:0);
    const lift=(narrow?7.1:5.9)+Math.max(0,-camPitch-.42)*6.5+(swing?.1:0);
    const offset=narrow?.43:.91;
    desired.set(center.x-sx*back+rx*offset,center.y+lift,center.z-sz*back+rz*offset);
    if(cameraReset)camera.position.copy(desired);
    else camera.position.lerp(desired,1-Math.exp(-dt*14));
    // Keep the chase camera on the flyer's side when its spring crosses a nearby wall.
    for(const b of city.collisions){
      const c=camera.position;
      if(c.y>b.h+.6||c.y<b.y-.6||Math.abs(c.x-b.x)>b.w/2+.6||Math.abs(c.z-b.z)>b.d/2+.6)continue;
      if(center.y>b.h+.4)c.y=b.h+.8;
      else c.lerp(center,.62);
    }
    const wobble=shake*(.23+Math.sin(ambient*61)*.18);
    camera.position.x+=Math.sin(ambient*38)*wobble;
    camera.position.y+=Math.cos(ambient*55)*wobble;
    const framing=narrow?0:.008;
    look.set(sx+rx*framing,Math.tan(camPitch),sz+rz*framing);
    up.set(rx*Math.sin(camRoll),Math.cos(camRoll),rz*Math.sin(camRoll));
    camera.up.copy(up);
    camera.lookAt(target.copy(camera.position).add(look));
    const fov=(narrow?70:60)+clamp((speed-28)*.24,0,11);
    camera.fov=cameraReset?fov:THREE.MathUtils.damp(camera.fov,fov,5,dt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    cameraReset=false;
  }

  function layoutMarker(g){
    marker.hidden=!g || flight.phase==='lost' || flight.phase==='won';
    if(marker.hidden)return;
    worldMarker.set(g.x,g.y,g.z).project(camera);
    let nx=worldMarker.x,ny=-worldMarker.y;
    const behind=worldMarker.z>1;
    if(behind){nx=-nx;ny=-ny;}
    const outside=behind||Math.abs(nx)>.86||Math.abs(ny)>.79;
    const x=clamp(nx,-.87,.87)*width*.5+width*.5;
    const y=clamp(ny,-.77,.77)*height*.5+height*.5;
    marker.style.transform='translate('+x+'px,'+y+'px)';
    marker.classList.toggle('offscreen',outside);
    if(outside)marker.style.setProperty('--arrow',(Math.atan2(ny*height,nx*width)+Math.PI/4)+'rad');
  }

  function updateHud(g,speed,input){
    const index=flight.index, remaining=LIMIT-flight.tick*STEP;
    if(displayIndex!==index) {
      displayIndex=index;
      data.count.firstChild.nodeValue=String(index).padStart(2,'0')+' ';
      segments.forEach((s,i)=>{
        s.classList.toggle('done',i<index);
        s.classList.toggle('active',i===index);
      });
      data.gateName.textContent=g?.name||'';
      data.objective.textContent=flight.phase==='ready'?'Fly through the amber gates':g?.name||'Route complete';
    }
    if(displayIntegrity!==flight.integrity){
      displayIntegrity=flight.integrity;
      suit.forEach((s,i)=>s.classList.toggle('empty',i>=flight.integrity));
      $('integrity').setAttribute('aria-label','Suit integrity '+flight.integrity+' of 3');
    }
    if(flight.tick===1&&g)data.objective.textContent=g.name;
    data.clock.textContent=clockString(remaining);
    data.clock.classList.toggle('urgent',remaining<=12);
    data.speed.textContent=String(Math.round(speed*3.6)).padStart(2,'0');
    data.altitude.textContent=Math.max(0,Math.round(center.y));
    const heading=(Math.round(THREE.MathUtils.radToDeg(flight.heading))+360)%360;
    const dir=['N','NE','E','SE','S','SW','W','NW'][Math.round(heading/45)%8];
    data.heading.textContent=String(heading).padStart(3,'0')+'° '+dir;
    data.mode.textContent=input.swing&&!flight.rope&&!flight.latch&&ambient-mouseLast>.18&&flight.phase==='flight'
      ? 'Seeking anchor' : flight.mode;
    if(g)data.distance.textContent=Math.round(Math.hypot(g.x-center.x,g.y-center.y,g.z-center.z))+' m';
    drawMap(center,flight.heading,flight.index);
  }

  function frame(ms){
    const raw=Math.max(0,(ms-lastTime)/1000);
    const dt=clamp(raw,0,.1);
    lastTime=ms;
    ambient+=dt;
    const input=readControls();
    const alpha=clock.advance(raw,()=>flight.update(input));
    center.lerpVectors(flight.prev,flight.p,alpha);
    if(flight.phase==='ready')center.y+=Math.sin(ambient*1.7)*.23;
    const speed=flight.v.length();
    const gate=COURSE[flight.index];
    cameraTick(dt,speed);
    const surface=getShadowFloor(city,center);
    hero.animate(center,flight.v,flight.heading,flight.bank,flight.mode,ambient,dt,flight.rope?flight.anchor:null,surface);
    const spread=flight.phase==='flight'?(flight.mode==='DIVING'?.32:flight.rope?.17:1):flight.phase==='ready'?.24:0;
    leftWake.draw(hero.leftHand,camera,dt,ambient,speed,spread);
    rightWake.draw(hero.rightHand,camera,dt,ambient,speed,spread);
    drawGate(gate,ambient);
    drawCable(flight.rope,hero.rightHand,flight.anchor,ambient);
    burst.draw(dt);
    city.update(ambient);
    streaks(ambient,speed,flight.phase==='flight');
    audio.update(speed,flight.phase==='flight',flight.mode==='DIVING');
    layoutMarker(gate);
    if((uiTimer-=dt)<=0){uiTimer=.055;updateHud(gate,speed,input);}
    if(toast>0&&(toast-=dt)<=0)data.toast.classList.remove('show');
    if(flash>0){flash=Math.max(0,flash-dt*2.6);data.impact.style.opacity=flash.toFixed(3);}
    shake=Math.max(0,shake-dt*3.1);
    renderer.render(scene,camera);
    renderFrames++;
    requestAnimationFrame(frame);
  }

  if(params.has('debug')) {
    window.flightStatus=()=>({
      phase:flight.phase, mode:flight.mode, tick:flight.tick, time:flight.tick*STEP,
      step:STEP, index:flight.index, p:flight.p.toArray(), v:flight.v.toArray(),
      heading:flight.heading, integrity:flight.integrity, rope:flight.rope,
      reason:flight.reason, frames:renderFrames, draws:renderer.info.render.calls,
      triangles:renderer.info.render.triangles
    });
  }
  if(params.has('autostart'))start();
  requestAnimationFrame(frame);
}

try {
  boot();
} catch (error) {
  console.error(error);
  $('ui').hidden=true;
  const text=document.createElement('div');
  text.className='error';
  text.textContent='Afterlight needs a browser with WebGL 2 enabled.';
  $('viewport').append(text);
}
