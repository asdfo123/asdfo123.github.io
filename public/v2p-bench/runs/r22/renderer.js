import * as THREE from '../../_shared/three.module.js';
import {sunset,spaceSky,jupiter,distantStars,studio,marble,starTexture,clamp,TAU} from './art.js';
import {surfaceMaterials,maze,pipe} from './courses.js';

function makeParticles(root){
  const count=224,stars=[],positions=new Float32Array(count*3),colors=new Float32Array(count*3);
  const sizes=new Float32Array(count),opacity=new Float32Array(count),spin=new Float32Array(count);
  const geometry=new THREE.BufferGeometry();
  for(const [name,array,n] of [['position',positions,3],['color',colors,3],['size',sizes,1],['opacity',opacity,1],['angle',spin,1]]){
    geometry.setAttribute(name,new THREE.BufferAttribute(array,n).setUsage(THREE.DynamicDrawUsage));
  }
  const mat=new THREE.ShaderMaterial({uniforms:{sprite:{value:starTexture()},focal:{value:800}},transparent:true,depthWrite:false,
    vertexShader:`uniform float focal;attribute float size;attribute float opacity;attribute float angle;attribute vec3 color;
    varying vec3 tint;varying float alpha;varying float twist;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(size*focal/max(.1,-mv.z),1.,260.);alpha=opacity;tint=color;twist=angle;}`,
    fragmentShader:`uniform sampler2D sprite;varying vec3 tint;varying float alpha;varying float twist;
    void main(){vec2 p=gl_PointCoord-.5;float c=cos(twist),s=sin(twist);vec2 q=mat2(c,-s,s,c)*p+.5;
    if(any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1))))discard;
    float a=texture2D(sprite,q).a*alpha;if(a<.015)discard;gl_FragColor=vec4(tint,a);
    #include <colorspace_fragment>
    }`});
  const points=new THREE.Points(geometry,mat);points.frustumCulled=false;points.renderOrder=4;root.add(points);
  function add(x,y,z,color,goal=false){
    if(stars.length>=count)stars.shift();
    const a=Math.random()*TAU,s=goal?.18:.55+Math.random()*1.45,life=goal?1.75+Math.random()*.65:.63+Math.random()*.4;
    stars.push({x,y,z,vx:Math.sin(a)*s,vz:Math.cos(a)*s,vy:goal?1.7+Math.random()*.85:1+Math.random()*2.1,
      life,age:0,size:goal?.13+Math.random()*.16:.14+Math.random()*.22,spin:a,omega:(Math.random()-.5)*5,color,goal});
  }
  return {add,clear(){stars.length=0;geometry.setDrawRange(0,0);},step(dt,height){
    mat.uniforms.focal.value=height/(2*Math.tan(THREE.MathUtils.degToRad(26)));
    for(let i=stars.length-1;i>=0;i--){
      const p=stars[i];p.age+=dt;
      if(p.age>=p.life){stars.splice(i,1);continue;}
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
      if(!p.goal)p.vy-=2.2*dt;
      p.spin+=p.omega*dt;
    }
    for(let i=0;i<stars.length;i++){
      const p=stars[i];positions.set([p.x,p.y,p.z],i*3);colors.set(p.color,i*3);
      sizes[i]=p.size;opacity[i]=Math.min(1,(p.life-p.age)*3.8,.3+p.age*15);spin[i]=p.spin;
    }
    geometry.setDrawRange(0,stars.length);
    for(const att of Object.values(geometry.attributes))att.needsUpdate=true;
  }};
}
function contactShadow(){
  const c=document.createElement('canvas');c.width=c.height=96;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(48,48,1,48,48,47);
  g.addColorStop(0,'rgba(12,19,34,.95)');g.addColorStop(.43,'rgba(21,23,42,.66)');g.addColorStop(1,'rgba(24,24,37,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.44,1.44),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));
  mesh.rotation.x=-Math.PI/2;mesh.renderOrder=1;return mesh;
}
export class View {
  constructor(canvas){
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(52,1,.055,550);
    this.scene.environment=studio();this.skies=[sunset(),null];
    this.scene.background=this.skies[0];
    this.scene.add(new THREE.HemisphereLight(0xf2f4ff,0x8a8495,1.18));
    this.key=new THREE.DirectionalLight(0xfff5d8,2.20);this.key.position.set(-5,10,4);this.scene.add(this.key);
    const cooler=new THREE.DirectionalLight(0xbdd9ff,.6);cooler.position.set(4,5,-8);this.scene.add(cooler);
    this.pivot=new THREE.Group();this.world=new THREE.Group();
    this.pivot.add(this.world);this.scene.add(this.pivot);
    this.ball=marble();this.shadow=contactShadow();
    this.world.add(this.shadow,this.ball);this.particles=makeParticles(this.world);
    this.materials=surfaceMaterials();
    this.mirrorCamera=new THREE.PerspectiveCamera();
    this.mirrorTarget=new THREE.WebGLRenderTarget(768,432,{type:THREE.HalfFloatType,depthBuffer:true});
    this.mirrorVP=new THREE.Matrix4();
    const floor=new THREE.ShaderMaterial({uniforms:{reflection:{value:this.mirrorTarget.texture},mirrorVP:{value:this.mirrorVP}},
      vertexShader:`uniform mat4 mirrorVP;varying vec4 projected;varying vec2 plane;
        void main(){vec4 world=modelMatrix*vec4(position,1.);projected=mirrorVP*world;
        plane=position.xy;gl_Position=projectionMatrix*viewMatrix*world;}`,
      fragmentShader:`uniform sampler2D reflection;varying vec4 projected;varying vec2 plane;
        void main(){vec2 uv=projected.xy/projected.w*.5+.5;vec3 r=texture2D(reflection,clamp(uv,.001,.999)).rgb;
        float f=.004*sin(plane.x*1.2+sin(plane.y*.6))*cos(plane.y*.92);
        gl_FragColor=vec4(mix(vec3(.164,.139,.246)+f,r,.56),1.);
        #include <colorspace_fragment>
        }`});
    this.courses=[maze(this.materials,floor),null];
    this.normal=new THREE.Vector3();this.reflPos=new THREE.Vector3();this.reflDir=new THREE.Vector3();this.temp=new THREE.Vector3();
    this.rollQ=new THREE.Quaternion();this.rollAxis=new THREE.Vector3();this.zAxis=new THREE.Vector3(0,0,1);this.elapsed=0;this.starTime=0;
    this.use(12);this.resize();
    window.addEventListener('resize',()=>this.resize());
  }
  use(level){
    const i=level-12;
    if(this.course)this.world.remove(this.course.group);
    if(i===1 && !this.courses[1]){
      this.courses[1]=pipe(this.materials);this.skies[1]=spaceSky();this.planet=jupiter();this.starfield=distantStars();this.scene.add(this.planet,this.starfield);
    }
    this.course=this.courses[i];this.world.add(this.course.group);
    if(i===1 && !this.glassReflection){
      const material=this.ball.material.clone();
      material.transparent=true;material.opacity=.32;material.depthWrite=false;
      this.glassReflection=new THREE.Mesh(this.ball.geometry,material);
      this.glassReflection.renderOrder=-1;this.world.add(this.glassReflection);
    }
    if(this.glassReflection)this.glassReflection.visible=i===1;this.scene.background=this.skies[i];
    if(this.planet)this.planet.visible=this.starfield.visible=i===1;
    this.particles.clear();this.course.setOpen(false);this.ball.quaternion.identity();
    return this.course;
  }
  resize(){
    const w=innerWidth,h=innerHeight,pixelRatio=Math.min(devicePixelRatio||1,1.6);
    this.renderer.setPixelRatio(pixelRatio);this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    this.mirrorTarget.setSize(Math.min(1280,Math.max(2,Math.floor(w*pixelRatio*.72))),Math.min(800,Math.max(2,Math.floor(h*pixelRatio*.72))));
  }
  roll(dx,dz){const d=Math.hypot(dx,dz);if(d<.000001)return;
    this.rollAxis.set(dz/d,0,-dx/d);this.rollQ.setFromAxisAngle(this.rollAxis,d/.52);this.ball.quaternion.premultiply(this.rollQ);}
  pickup(c){
    const col=c.value===1?[1,1,.035]:c.value===5?[1,.025,.085]:[.19,.11,1];
    for(let i=0;i<14;i++)this.particles.add(c.x,c.y+.48,c.z,col);
  }
  flashGoal(){
    const g=this.course.goal;
    for(let i=0;i<26;i++)this.particles.add(g.x+Math.random()-.5,g.y+.5,g.z+Math.random()-.5,[1,1,.06],true);
  }
  pose(s,dt){
    const b=s.ball,cs=this.course,goal=cs.goal;
    this.elapsed+=dt;
    this.pivot.position.set(b.x,0,b.z);
    this.world.position.set(-b.x,0,-b.z);
    this.pivot.rotation.set(s.tiltZ,0,-s.tiltX,'ZXY');
    this.ball.position.set(b.x,b.y,b.z);
    const shY=cs.height(b.x,b.z);
    this.shadow.visible=cs.inside(b.x,b.z) && b.y-shY<3;
    this.shadow.position.set(b.x,shY+.022,b.z);
    if(cs.level===13){
      const sx=(cs.height(b.x+.01,b.z)-shY)*100,sz=(cs.height(b.x,b.z+.01)-shY)*100;
      this.normal.set(-sx,1,-sz).normalize();
      this.shadow.quaternion.setFromUnitVectors(this.zAxis,this.normal);
      this.glassReflection.visible=this.shadow.visible;
      this.glassReflection.position.copy(this.ball.position).addScaledVector(this.normal,-2*(b.y-shY)*this.normal.y);
      this.glassReflection.quaternion.copy(this.ball.quaternion);
    }else this.shadow.rotation.set(-Math.PI/2,0,0);
    cs.refreshCoins(this.elapsed);goal.beam.material.uniforms.time.value=this.elapsed;
    if(goal.beam.visible){
      this.starTime+=dt;
      while(this.starTime>.057){
        this.starTime-=.057;const a=Math.random()*TAU,r=Math.sqrt(Math.random())*.76;
        this.particles.add(goal.x+r*Math.cos(a),goal.y+.15,goal.z+r*Math.sin(a),[1,.98,.13],true);
      }
    }
    this.particles.step(dt,this.renderer.domElement.height);
    const dirX=Math.sin(s.yaw),dirZ=-Math.cos(s.yaw),intro=s.overview||0;
    const followY=Math.max(-2.0,b.y);
    const offset=this.temp.set(0,followY,0).applyQuaternion(this.pivot.quaternion);
    this.camera.position.set(b.x+offset.x-dirX*(4.72+intro*13),offset.y+2.03+intro*7,b.z+offset.z-dirZ*(4.72+intro*13));
    this.camera.up.set(0,1,0);
    this.camera.lookAt(this.camera.position.x+dirX,this.camera.position.y-.313-intro*.13,this.camera.position.z+dirZ);
    this.camera.updateMatrixWorld();
    if(this.planet?.visible){this.planet.position.copy(this.camera.position).add(this.temp.set(-9,-13,-158));this.starfield.position.copy(this.camera.position);this.planet.rotation.y=.62+this.elapsed*.003;}
    this.key.intensity=2.15+.09*Math.sin(this.elapsed*.24);
    this.scene.updateMatrixWorld(true);
  }
  reflect(){
    const cam=this.camera,mc=this.mirrorCamera;
    const normal=this.normal.set(0,1,0).applyQuaternion(this.pivot.quaternion);
    const point=this.pivot.position;
    this.reflPos.copy(cam.position).sub(point).reflect(normal).add(point);
    cam.getWorldDirection(this.reflDir).reflect(normal);
    mc.position.copy(this.reflPos);
    mc.up.set(0,1,0).applyQuaternion(cam.quaternion).reflect(normal);
    mc.lookAt(this.temp.copy(mc.position).add(this.reflDir));
    mc.projectionMatrix.copy(cam.projectionMatrix);
    mc.updateMatrixWorld();this.mirrorVP.multiplyMatrices(mc.projectionMatrix,mc.matrixWorldInverse);
    this.course.floor.visible=this.course.bottom.visible=this.shadow.visible=false;
    this.materials.side.color.setHex(0xbec1bd);
    this.renderer.setRenderTarget(this.mirrorTarget);this.renderer.render(this.scene,mc);
    this.renderer.setRenderTarget(null);
    this.materials.side.color.setHex(0x65676d);
    this.course.floor.visible=this.course.bottom.visible=true;
    this.shadow.visible=this.course.inside(this.ball.position.x,this.ball.position.z);
  }
  draw(){if(this.course.level===12)this.reflect();this.renderer.render(this.scene,this.camera);}
}
