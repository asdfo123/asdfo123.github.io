import * as T from '../../_shared/three.module.js';
import {TAU, clamp, random, canvas, texture, mesh} from './materials.js';
import {groundY} from './world.js';

const warm = new T.Color('#ffbd61');
const hot = new T.Color('#fff1b4');
const cool = new T.Color('#9fded6');
const ochre = new T.Color('#b87c43');
const crimson = new T.Color('#ff9a51');
const dirt = new T.Color('#988472');
const local = new T.Object3D();
const along = new T.Vector3(0,1,0), speed = new T.Vector3(), color = new T.Color();
const cyan = new T.Color('#afd6c5');

function softMap() {
  return texture(canvas(128, (ctx, s) => {
    const grad = ctx.createRadialGradient(64,64,3,64,64,63);
    grad.addColorStop(0,'#fffdf7ff');
    grad.addColorStop(.35,'#fffefaac');
    grad.addColorStop(.72,'#fefcf52a');
    grad.addColorStop(1,'#ede9df00');
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,s,s);
  }));
}

function flareMap() {
  return texture(canvas(256,(ctx,size)=>{
    const c=size/2;
    const radial=ctx.createRadialGradient(c,c,1,c,c,c);
    radial.addColorStop(0,'#fff9ddff');radial.addColorStop(.055,'#fff0c5eb');
    radial.addColorStop(.19,'#ffe5b67c');radial.addColorStop(.52,'#ffc68a22');
    radial.addColorStop(1,'#db8d3f00');
    ctx.fillStyle=radial;ctx.fillRect(0,0,size,size);
    const ray=random(3281);
    for(let i=0;i<15;i++) {
      const a=i*TAU/15+(ray()-.5)*.25,len=36+ray()*86,w=1+ray()*6;
      ctx.save();ctx.translate(c,c);ctx.rotate(a);
      const falloff=ctx.createLinearGradient(0,0,len,0);
      falloff.addColorStop(0,'#fff5c9a8');falloff.addColorStop(.36,'#ffce866e');
      falloff.addColorStop(1,'#e2804100');
      ctx.fillStyle=falloff;ctx.beginPath();
      ctx.moveTo(0,-w);ctx.quadraticCurveTo(len*.33,-w*.74,len,0);
      ctx.quadraticCurveTo(len*.33,w*.74,0,w);ctx.fill();ctx.restore();
    }
  }));
}

function shade(scene, width, length, map) {
  const mat = new T.MeshBasicMaterial({
    color:'#14170f', map, transparent:true, opacity:.49, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-1
  });
  const geo = new T.PlaneGeometry(width,length,12,12).rotateX(-Math.PI/2);
  const patch = mesh(scene,geo,mat,0,0,0,false);
  patch.renderOrder = 1;
  const initial = geo.attributes.position.array.slice(), p = geo.attributes.position;
  return (x,z,opacity = .46) => {
    patch.position.set(x,0,z);
    for(let i=0;i<p.count;i++) {
      const k=i*3;
      p.setY(i,groundY(x+initial[k],z+initial[k+2])+.019);
    }
    p.needsUpdate=true;
    mat.opacity=opacity;
  };
}

function aimMark(scene) {
  const n=82, positions = new Float32Array((n+1)*6), uv = [], idx = [];
  for(let i=0;i<=n;i++) {
    uv.push(i/n,0,i/n,1);
    if(i) {
      const a=i*2;
      idx.push(a-2,a-1,a,a,a-1,a+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:{progress:{value:0},alpha:{value:0},isLine:{value:0}},
    vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st; uniform float progress,alpha,isLine;
      void main(){
        float edge = (smoothstep(.94,.985,st.y) + (1.-smoothstep(.012,.05,st.y))*.49)*.61;
        if(isLine>.5) edge=(smoothstep(.94,.984,st.x)+1.-smoothstep(.012,.055,st.x))*.46;
        float v = mix(st.y,st.x,isLine);
        float thin = 1.-smoothstep(.007,.027,abs(v-progress));
        float cut = (1.-smoothstep(.0,.16,abs(fract(st.x*36.)-.5)))*smoothstep(.79,.92,st.y);
        float heat = progress*progress;
        float wave = sin(st.y*7.+st.x*112.)*.018+.055;
        float body=(edge+thin*.34+cut*.32+wave)*(0.57+heat*.51);
        vec3 c=mix(vec3(.85,.29,.075),vec3(1.,.69,.31),thin*.65+cut*.32+heat*.18);
        gl_FragColor=vec4(c,alpha*body);
      }`
  });
  const object = mesh(scene,geo,mat,0,0,0,false);
  object.frustumCulled=false;
  object.renderOrder=4;
  object.visible=false;
  function draw({x,z,yaw,radius,arc=TAU,inner=0,width=0},progress,alpha) {
    object.visible=true;
    const line=width>0;
    const sin=Math.sin(yaw), cos=Math.cos(yaw);
    for(let i=0;i<=n;i++) {
      const t=i/n;
      const angle=yaw+arc*(t-.5);
      for(let j=0;j<2;j++) {
        const r=j ? radius : inner;
        const s=(j-.5)*width;
        const px = line ? x+sin*t*radius+cos*s : x+Math.sin(angle)*r;
        const pz = line ? z+cos*t*radius-sin*s : z+Math.cos(angle)*r;
        const k=i*6+j*3;
        positions[k]=px; positions[k+1]=groundY(px,pz)+.048; positions[k+2]=pz;
      }
    }
    geo.attributes.position.needsUpdate=true;
    mat.uniforms.progress.value=progress;
    mat.uniforms.alpha.value=alpha;
    mat.uniforms.isLine.value=line ? 1 : 0;
  }
  return {draw, hide(){object.visible=false;}};
}

function ribbon(scene) {
  const count=19;
  const p = new Float32Array(count*6), uv = [], idx = [];
  for(let i=0;i<count;i++) {
    uv.push(i/(count-1),0,i/(count-1),1);
    if(i) idx.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  const mat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{flare:{value:.4},alpha:{value:0}},
    vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st; uniform float flare,alpha;
      void main(){
        float tip=pow(st.y,3.8);
        float life=pow(1.-st.x,1.75);
        vec3 c=mix(vec3(.78,.28,.076),vec3(1.,.89,.56),tip);
        float noise=.7+.3*sin(st.x*67.+st.y*13.);
        gl_FragColor=vec4(c,alpha*life*(tip*.84+pow(st.y,.7)*.21)*noise*(.72+flare*.48));
      }`
  });
  const object=mesh(scene,geo,mat,0,0,0,false);
  object.visible=false;
  object.frustumCulled=false;
  object.renderOrder=8;
  const history=Array.from({length:count},()=>new T.Vector3());
  const shaft=new T.Vector3(), end=new T.Vector3();
  let lastTime=-1, frames=0, opacity=0, write=0;
  return {
    update(t,active,weapon,heelTip,heavy,dt) {
      if(active && (lastTime<0 || t-lastTime>=1/100)) {
        if(frames===0) write=0;
        weapon.getWorldPosition(history[write]);
        write=(write+1)%count;
        frames=Math.min(count,frames+1);
        lastTime=t;
      }
      opacity = active ? 1 : Math.max(0,opacity-dt*12);
      if(opacity===0) frames=0;
      object.visible=frames>1;
      if(!object.visible) return;
      heelTip.getWorldPosition(shaft);
      weapon.getWorldPosition(end);
      const current = history[(write-1+count)%count];
      shaft.lerp(end,.28);
      for(let i=0;i<count;i++) {
        const point=history[(write-1-Math.min(i,frames-1)+count)%count];
        const k=i*6;
        p[k]=shaft.x+(point.x-current.x)*.37;
        p[k+1]=shaft.y+(point.y-current.y)*.37;
        p[k+2]=shaft.z+(point.z-current.z)*.37;
        p[k+3]=point.x; p[k+4]=point.y; p[k+5]=point.z;
      }
      geo.attributes.position.needsUpdate=true;
      mat.uniforms.alpha.value=opacity;
      mat.uniforms.flare.value=heavy ? 1.3 : .44;
    },
    clear(){frames=0;opacity=0;lastTime=-1;object.visible=false;}
  };
}

export function makeEffects(scene) {
  const rand = random(29108), map=softMap();
  const dust = new T.InstancedMesh(new T.PlaneGeometry(1,1), new T.MeshBasicMaterial({
    map, transparent:true, depthWrite:false, blending:T.NormalBlending, opacity:.36
  }), 112);
  const spark = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial({
    color:'#ffffff',depthWrite:false,transparent:true,blending:T.AdditiveBlending, opacity:.94
  }), 420);
  const flakes = new T.InstancedMesh(new T.IcosahedronGeometry(1,0), new T.MeshStandardMaterial({
    color:'#ffffff',roughness:.97
  }), 125);
  for (const [object,drawingOrder] of [[dust,5],[spark,9],[flakes,2]]) {
    object.instanceMatrix.setUsage(T.DynamicDrawUsage);
    object.frustumCulled=false;
    object.count=0;
    object.renderOrder=drawingOrder;
    scene.add(object);
  }
  const particles=[], smoke=[], chunks=[], rings=[], flashes=[];
  const contactHero=shade(scene,2.7,2.55,map);
  const contactBoss=shade(scene,5.1,4.85,map);
  const trail=ribbon(scene);
  const warning=aimMark(scene);
  const ripples=Array.from({length:8},()=> {
    const material=new T.MeshBasicMaterial({
      color:'#ffc482',transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide
    });
    const geo=new T.RingGeometry(.93,1,80).rotateX(-Math.PI/2);
    const ring=mesh(scene,geo,material,0,0,0,false);
    ring.visible=false;
    ring.renderOrder=6;
    return {ring,geo};
  });
  const flare=flareMap();
  const burstSprites=Array.from({length:5},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:flare,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    sprite.visible=false;
    sprite.renderOrder=10;
    scene.add(sprite);
    return sprite;
  });
  const light=new T.PointLight('#ffc382',0,7,2);
  scene.add(light);

  const motes=new T.Group();
  const pos=new Float32Array(330*3);
  const drift = [];
  for(let i=0;i<330;i++) {
    const x=(rand()-.5)*62, z=(rand()-.5)*58, y=groundY(x,z)+.45+rand()*7.6;
    drift.push({x,y,z,phi:rand()*TAU});
  }
  const moteGeo=new T.BufferGeometry();
  moteGeo.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
  const points=new T.Points(moteGeo,new T.PointsMaterial({
    map,color:'#ddc99a',size:.057,transparent:true,opacity:.64,depthWrite:false,blending:T.AdditiveBlending
  }));
  points.frustumCulled=false;
  motes.add(points);
  scene.add(motes);

  function put(set,limit,particle) {
    if(set.length===limit) set.shift();
    set.push(particle);
  }
  function scatter(type,x,y,z,count,strength = 1,tone = warm) {
    for(let i=0;i<count;i++) {
      const a=rand()*TAU, h=.28+rand()*.85, v=(.8+rand()*5.0)*strength;
      const p={x,y,z,vx:Math.sin(a)*v,vy:h*(1.2+rand()*3.8)*strength,vz:Math.cos(a)*v,
        age:0, max:.21+rand()*.51, size:.012+rand()*.026, tone,angle:rand()*TAU};
      if(type==='spark') put(particles,420,p);
      else if(type==='chip') {
        p.size*=2.4+rand()*2;p.max*=1.8;
        put(chunks,125,p);
      } else {
        p.x+=p.vx*.16;p.z+=p.vz*.16;
        p.vx*=.45;p.vy*=.18;p.vz*=.45;p.size=.67+rand()*1.44;p.max*=2.26;
        put(smoke,112,p);
      }
    }
  }
  function flash(x,y,z,radius,tone=warm,lifetime=.22) {
    put(flashes,5,{x,y,z,radius,tone,age:0,max:lifetime});
  }
  function ring(x,z,radius,tone=warm,time=.48,inner=.35) {
    put(rings,8,{x,z,radius,age:0,max:time,tone,inner});
  }
  function strike(x,y,z,heavy=false,counter=false) {
    const tint=counter ? cool : heavy ? hot : warm;
    scatter('spark',x,y,z,heavy ? 74 : 32,heavy ? 1.7 : 1.04,tint);
    scatter('dust',x,y-.23,z,heavy ? 12 : 5,1.05,ochre);
    flash(x,y,z,heavy ? 5.7 : 3.05,tint,heavy ? .32 : .19);
  }
  function stomp(x,z,radius=5,severe=false) {
    const y=groundY(x,z)+.12;
    scatter('spark',x,y,z,severe ? 94 : 52,1.44,severe ? hot : crimson);
    scatter('chip',x,y,z,33,1.6,dirt);
    scatter('dust',x,y,z,severe ? 33 : 22,1.78,ochre);
    flash(x,y+.35,z,severe ? 8.8 : 5.4,warm,.29);
    ring(x,z,radius,severe ? hot : warm,.53);
    ring(x,z,radius*.83,ochre,.71,.15);
  }

  return {
    strike,stomp,scatter,flash,ring,warning,trail,contactHero,contactBoss,
    colors:{warm,hot,cool,dirt,ochre,cyan},
    clear(){
      particles.length=smoke.length=chunks.length=rings.length=flashes.length=0;
      trail.clear(); warning.hide(); light.intensity=0;
      for(const object of [dust,spark,flakes]) object.count=0;
    },
    tick(dt) {
      for(const [set,gravity] of [[particles,10.5],[chunks,12],[smoke,-.08]]) {
        for(let i=set.length-1;i>=0;i--) {
          const p=set[i];
          p.age+=dt;
          if(p.age>p.max) {set.splice(i,1);continue;}
          p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
          p.vy-=gravity*dt;
          if(set===smoke) {p.vx*=.982;p.vz*=.982;continue;}
          const g=groundY(p.x,p.z)+.045;
          if(p.y<g) {
            p.y=g;p.vy=Math.max(0,-p.vy*.35);p.vx*=.78;p.vz*=.78;
          }
        }
      }
      for(const set of [rings,flashes]) {
        for(let i=set.length-1;i>=0;i--) {
          set[i].age+=dt;
          if(set[i].age>set[i].max) set.splice(i,1);
        }
      }
    },
    render(camera,time) {
      for(const [set,object] of [[particles,spark],[chunks,flakes],[smoke,dust]]) {
        object.count=set.length;
        for(let i=0;i<set.length;i++) {
          const p=set[i], life=p.age/p.max, fade=1-life;
          local.position.set(p.x,p.y,p.z);
          if(set===smoke) {
            local.quaternion.copy(camera.quaternion);
            local.rotateZ(p.angle + life*.62);
            const s=p.size*(.5+life*1.4)*Math.min(1,fade*2.6);
            local.scale.set(s,s*.61,1);
            color.copy(p.tone).multiplyScalar(fade*.6+.16);
          } else if(set===particles) {
            speed.set(p.vx,p.vy,p.vz).normalize();
            local.quaternion.setFromUnitVectors(along,speed);
            local.scale.set(p.size*fade*1.19,p.size*(4+fade*8.5),p.size*fade*1.19);
            color.copy(p.tone).multiplyScalar(.34+fade*.98);
          } else {
            local.rotation.set(p.angle+time*6,p.angle+time*4,life*8);
            local.scale.setScalar(p.size*(.5+.5*fade));
            color.copy(p.tone);
          }
          local.updateMatrix();
          object.setMatrixAt(i,local.matrix);
          object.setColorAt(i,color);
        }
        object.instanceMatrix.needsUpdate=true;
        if(object.instanceColor) object.instanceColor.needsUpdate=true;
      }
      for(let i=0;i<ripples.length;i++) {
        const {ring:object,geo}=ripples[i];
        const r=rings[i];
        object.visible=!!r;
        if(!r) continue;
        const size=r.inner+(r.radius-r.inner)*Math.pow(clamp(r.age/r.max),.70);
        const p=geo.attributes.position;
        for(let j=0;j<=80;j++) {
          const a=j/80*TAU;
          for(let k=0;k<2;k++) {
            const radius=size*(k ? 1 : .935), x=r.x+Math.cos(a)*radius,z=r.z-Math.sin(a)*radius;
            p.setXYZ(j+k*81,x,groundY(x,z)+.057,z);
          }
        }
        p.needsUpdate=true;
        object.frustumCulled=false;
        object.material.color.copy(r.tone);
        object.material.opacity=.76*(1-r.age/r.max);
      }
      light.intensity=0;
      for(let i=0;i<burstSprites.length;i++) {
        const sprite=burstSprites[i], f=flashes[i];
        sprite.visible=!!f;
        if(!f) continue;
        const life=f.age/f.max, energy=Math.pow(1-life,2);
        sprite.position.set(f.x,f.y,f.z);
        sprite.material.color.copy(f.tone);
        sprite.material.opacity=energy*.91;
        sprite.material.rotation=f.x*.83+life*.12;
        sprite.scale.setScalar(f.radius*(.44+life*.79));
        if(energy*f.radius*7>light.intensity) {
          light.intensity=energy*f.radius*7;
          light.position.copy(sprite.position);
          light.color.copy(f.tone);
        }
      }
      for(let i=0;i<drift.length;i++) {
        const {x,y,z,phi}=drift[i];
        pos[i*3]=x+Math.sin(time*.43+phi)*.86;
        pos[i*3+1]=y+Math.cos(time*.62+phi)*.31;
        pos[i*3+2]=z+Math.sin(time*.28+phi)*.72;
      }
      points.geometry.attributes.position.needsUpdate=true;
    }
  };
}
