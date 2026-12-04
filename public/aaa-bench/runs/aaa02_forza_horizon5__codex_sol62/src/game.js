import * as T from '../../../_shared/three.module.js';
import {clamp, mix, road, roadHalf, roadPoint, terrainAt} from './course.js';
import {sky} from './materials.js';
import {makeWorld} from './world.js';
import {cars, makeCar} from './car.js';
import {DT, Race} from './race.js';
import {RaceAudio} from './audio.js';
import {Effects} from './effects.js';
import {HUD} from './hud.js';

const $=id=>document.getElementById(id);
const view=$('view');
const params=new URLSearchParams(location.search);
const scene=new T.Scene();
scene.userData.localScenery=[];
let renderer;
try {
  renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
} catch {
  $('unavailable').hidden=false;$('hud').hidden=true;
}
if(renderer)boot();

function boot(){
  renderer.setClearColor(0xb5c9d1);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.16;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  view.append(renderer.domElement);
  scene.fog=new T.FogExp2(0xbccbd1,.00093);
  const camera=new T.PerspectiveCamera(52,1,.16,3900);
  sky(scene,renderer);
  const hemi=new T.HemisphereLight(0xd6e7ff,0xb0a18b,1.33);
  const sun=new T.DirectionalLight(0xffead1,2.68);
  const sunDirection=new T.Vector3(-.52,.66,-.54).normalize();
  sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.camera.left=-22;sun.shadow.camera.right=22;
  sun.shadow.camera.top=24;sun.shadow.camera.bottom=-24;
  sun.shadow.camera.near=.1;sun.shadow.camera.far=122;
  sun.shadow.normalBias=.047;sun.shadow.bias=-.00015;
  sun.shadow.intensity=.73;
  scene.add(hemi,sun,sun.target);
  makeWorld(scene);
  const carMeshes=cars.map((car,i)=>makeCar(scene,car,i));
  const sound=new RaceAudio();
  const race=new Race(params.has('autostart'));
  const effects=new Effects(scene,renderer);
  const hud=new HUD();
  const keys=new Set(),touch=new Set();
  const mouse={gas:false,brake:false,start:0,steer:0};
  const input={gas:0,brake:0,steer:0,drift:false};
  const focus=new T.Vector3(),eye=new T.Vector3(),aim=new T.Vector3();
  let cameraAngle=0,cameraStyle=0,snap=true,accumulator=0,frame=0,lastShadow=-1,lastTime,viewDirty=true;
  let pixelRatio=1, renderScale=1, renderAverage=DT, budgetFrames=0, softwareScaled=false;
  const gl=renderer.getContext();
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  const software=debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const minimumScale=software?.63:.77;

  function resize(){
    const width=view.clientWidth,height=view.clientHeight;
    camera.aspect=width/Math.max(1,height);
    const density=renderScale*Math.min(window.devicePixelRatio||1,1.75,Math.sqrt(2830000/(width*height)));
    if(density!==pixelRatio){renderer.setPixelRatio(density);pixelRatio=density;}
    renderer.setSize(width,height,false);
    camera.updateProjectionMatrix();
    effects.points.material.uniforms.pixel.value=pixelRatio;
    viewDirty=true;
  }
  resize();
  window.addEventListener('resize',resize);
  function reset(){
    sound.open();race.restart(true);effects.reset();hud.reset();
    accumulator=0;snap=true;lastShadow=-1;viewDirty=true;
  }
  function cycleCamera(){
    cameraStyle=(cameraStyle+1)%2;
    viewDirty=true;
  }
  function toggleSound(){
    const enabled=sound.toggle();
    const button=$('sound');
    button.setAttribute('aria-pressed',String(enabled));button.querySelector('span').textContent=enabled?'Sound':'Muted';
  }
  function clearControls(){
    keys.clear();touch.clear();mouse.gas=false;mouse.brake=false;mouse.steer=0;
  }
  const handled=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','KeyC','KeyR','KeyM','Enter','ShiftLeft','ShiftRight']);
  window.addEventListener('keydown',e=>{
    if(!handled.has(e.code)||e.altKey||e.metaKey||e.ctrlKey)return;
    if(e.code==='Enter'&&e.target instanceof HTMLButtonElement)return;
    e.preventDefault();
    sound.open();
    keys.add(e.code);
    if(e.repeat)return;
    if(e.code==='KeyR'||(e.code==='Enter'&&race.status==='finished'))reset();
    else if(e.code==='KeyC')cycleCamera();
    else if(e.code==='KeyM')toggleSound();
    else if(e.code==='Enter'&&race.status==='ready'){
      race.status='racing';race.events.push({type:'start'});
    }
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',clearControls);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){clearControls();lastTime=undefined;accumulator=0;}
    else viewDirty=true;
  });
  view.addEventListener('contextmenu',e=>e.preventDefault());
  view.addEventListener('pointerdown',e=>{
    if(e.button!==0&&e.button!==2)return;
    sound.open();
    if(e.button===0){mouse.gas=true;mouse.start=e.clientX;mouse.steer=0;}
    if(e.button===2)mouse.brake=true;
    view.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  view.addEventListener('pointermove',e=>{
    if(mouse.gas)mouse.steer=clamp((e.clientX-mouse.start)/Math.min(160,view.clientWidth*.31),-1,1);
  });
  function releaseMouse(e){
    if(e.type==='pointercancel'||e.type==='lostpointercapture'){
      mouse.gas=false;mouse.brake=false;mouse.steer=0;
    }else{
      mouse.gas=Boolean(e.buttons&1);mouse.brake=Boolean(e.buttons&2);
      if(!mouse.gas)mouse.steer=0;
    }
  }
  view.addEventListener('pointerup',releaseMouse);
  view.addEventListener('pointercancel',releaseMouse);
  view.addEventListener('lostpointercapture',releaseMouse);
  for(const button of document.querySelectorAll('[data-drive]')){
    button.addEventListener('pointerdown',e=>{
      e.preventDefault();sound.open();touch.add(button.dataset.drive);button.setPointerCapture(e.pointerId);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>touch.delete(button.dataset.drive));
  }
  $('restart').addEventListener('click',reset);
  $('retry').addEventListener('click',reset);
  $('camera').addEventListener('click',()=>{sound.open();cycleCamera();});
  $('sound').addEventListener('click',toggleSound);

  function collectInput(){
    const k=(first,second)=>keys.has(first)||keys.has(second);
    input.gas=Number(k('KeyW','ArrowUp')||touch.has('gas')||mouse.gas);
    input.brake=Number(k('KeyS','ArrowDown')||touch.has('brake')||mouse.brake);
    const left=k('KeyA','ArrowLeft')||touch.has('left'),right=k('KeyD','ArrowRight')||touch.has('right');
    input.steer=clamp(Number(right)-Number(left)+mouse.steer,-1,1);
    input.drift=keys.has('Space')||keys.has('ShiftLeft')||keys.has('ShiftRight');
  }
  function moveCars(alpha){
    for(let i=0;i<carMeshes.length;i++){
      const state=race.all[i],old=race.previous[i],model=carMeshes[i];
      const s=mix(old[0],state.s,alpha),x=mix(old[1],state.x,alpha);
      const at=road(s);
      const p=roadPoint(s,x,.036);
      const off=Math.max(0,Math.abs(x)-roadHalf);
      p.y=mix(p.y,terrainAt(p.x,p.z)+.059,clamp(off/1.95,0,1));
      const time=race.time;
      if(i===0&&race.sand>.15)p.y+=Math.sin(s*9.5)*.032*race.sand;
      model.root.position.copy(p);
      const slip=mix(old[2],state.slip,alpha);
      model.root.rotation.set(at.slope,-at.a-slip,0,'YXZ');
      const steer=mix(old[4],state.steer,alpha);
      model.suspension.rotation.set(mix(old[5],state.suspension,alpha),0,steer*.045+Math.sin(time*48)*race.sand*.012*(i===0?1:0));
      model.tail.emissiveIntensity=.43+state.brake*1.55;
      model.brakeBar.visible=state.brake>.075;
      let turn=state.spin-old[3];
      if(turn<0)turn+=Math.PI*2;
      for(const w of model.wheels){
        w.spin.rotation.x=-(old[3]+turn*alpha);
        if(w.front)w.steer.rotation.y=-steer*.29-slip*.19;
      }
    }
  }
  function moveCamera(dt){
    const player=race.player,position=carMeshes[0].root.position,at=road(player.s);
    const future=road(player.s + Math.min(11,player.v*.16));
    const targetAngle=mix(at.a,future.a,.52)+player.slip*.54;
    const damp=1-Math.exp(-dt*7.5);
    cameraAngle=snap?targetAngle:mix(cameraAngle,targetAngle,damp);
    const tall=cameraStyle===1,portrait=camera.aspect<.86;
    const setback=(tall?8.8:6.50)+(portrait?1.12:0)+Math.max(0,player.v-26)*.017;
    const height=(tall?4.12:2.64)+(portrait?.19:0);
    const directionX=Math.sin(cameraAngle),directionZ=-Math.cos(cameraAngle);
    const texture=race.sand*.034*Math.sin(player.s*8.8)+race.impact*.057*Math.sin(race.time*70);
    eye.set(position.x-directionX*setback + at.rx*.09,position.y+height+texture,position.z-directionZ*setback+at.rz*.09);
    const look=10.8,lookAhead=road(player.s+look);
    aim.set(position.x+directionX*look,lookAhead.y-(tall?.18:.61),position.z+directionZ*look);
    if(snap){camera.position.copy(eye);focus.copy(aim);}
    else{
      camera.position.lerp(eye,1-Math.exp(-dt*13.5));
      focus.lerp(aim,1-Math.exp(-dt*15.8));
    }
    let fov=(tall?54:51.5)+clamp((player.v-26)*.10,0,4.25)+(portrait?18:0);
    fov=snap?fov:mix(camera.fov,fov,1-Math.exp(-dt*7));
    if(Math.abs(fov-camera.fov)>.009){camera.fov=fov;camera.updateProjectionMatrix();}
    camera.lookAt(focus);
    snap=false;
  }
  function render(now){
    const delta=lastTime===undefined?DT:clamp((now-lastTime)/1000,0,.25);
    lastTime=now;
    collectInput();
    if(race.status==='ready'&&!race.inputStarted(input)&&!viewDirty){requestAnimationFrame(render);return;}
    if(race.status==='finished'&&!viewDirty&&frame%4!==0){
      frame++;requestAnimationFrame(render);return;
    }
    if(software && !softwareScaled && (race.status==='racing'||race.inputStarted(input))){
      softwareScaled=true;renderScale=.82;
      resize();
    }
    if(race.status==='racing'){
      renderAverage=mix(renderAverage,delta,.13);
      budgetFrames++;
      if(budgetFrames>=20){
        budgetFrames=0;
        let scale=renderScale;
        if(renderAverage>.040)scale=Math.max(minimumScale,renderScale*.88);
        else if(renderAverage<.020)scale=Math.min(1,renderScale+.04);
        if(scale!==renderScale){renderScale=scale;resize();}
      }
    }
    accumulator+=delta;
    while(accumulator>=DT){
      race.step(input);accumulator-=DT;
    }
    for(const event of race.events){
      effects.contact(event,race);hud.notify(event,race);sound.event(event);
      if(event.type==='win'||event.type==='loss')hud.end(race.result);
    }
    race.events.length=0;
    const alpha=race.status==='racing'?clamp(accumulator/DT,0,1):1;
    moveCars(alpha);moveCamera(Math.max(.004,delta));
    effects.update(delta,race);
    const rpm=hud.update(race,input.gas);
    sound.drive(rpm,race.player.v,input.gas,race.skid,race.sand,race.status!=='racing');

    const target=roadPoint(race.player.s+10,race.player.x*.42,0);
    for(const {mesh,center,radius,alternate} of scene.userData.localScenery){
      mesh.visible=center.distanceToSquared(target)<radius*radius;
      if(alternate)alternate.visible=!mesh.visible;
    }
    if(viewDirty||lastShadow<0||race.tick-lastShadow>=(software?17:4)){
      sun.target.position.copy(target);
      sun.position.copy(target).addScaledVector(sunDirection,69);
      sun.target.updateMatrixWorld();
      renderer.shadowMap.needsUpdate=true;
      lastShadow=race.tick;
    }
    renderer.render(scene,camera);
    viewDirty=false;frame++;
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}
