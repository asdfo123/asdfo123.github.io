import * as T from '../../_shared/three.module.js';
import {random,glowSprite,mesh} from './art.js';

export function effects(scene,texture){
  const capacity=340, positions=new Float32Array(capacity*3), colors=new Float32Array(capacity*3);
  const sizes=new Float32Array(capacity),alphas=new Float32Array(capacity),softness=new Float32Array(capacity);
  const geo=new T.BufferGeometry();
  for(const [name,array,components] of [['position',positions,3],['tint',colors,3],['size',sizes,1],['aLife',alphas,1],['softness',softness,1]]){
    geo.setAttribute(name,new T.BufferAttribute(array,components).setUsage(T.DynamicDrawUsage));
  }
  const points=new T.Points(geo,new T.ShaderMaterial({
    uniforms:{pixelRatio:{value:1},map:{value:texture}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float pixelRatio;
      attribute vec3 tint;attribute float size,aLife,softness;
      varying vec3 color;varying float life,soft;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(size*410./max(1.,-p.z),1.,106.)*pixelRatio;
        color=tint;life=aLife;soft=softness;
      }`,
    fragmentShader:`
      uniform sampler2D map;
      varying vec3 color;varying float life,soft;
      void main(){
        vec2 d=gl_PointCoord-.5;
        float core=1.-smoothstep(.13,.52,length(d));
        float haze=texture2D(map,gl_PointCoord).a;
        float alpha=mix(core,haze,soft)*life;
        if(alpha<.005) discard;
        gl_FragColor=vec4(color*(.83+core*.19*(1.-soft)),alpha);
        #include <colorspace_fragment>
      }`
  }));
  points.frustumCulled=false;points.renderOrder=4;scene.add(points);
  const particles=Array.from({length:capacity},()=>({life:0}));
  const lines=Array.from({length:18},()=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3));
    const mat=new T.LineBasicMaterial({color:0xffcb86,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
    const line=new T.Line(g,mat);
    line.frustumCulled=false;line.visible=false;scene.add(line);
    return {line,life:0};
  });
  const rings=Array.from({length:5},()=>{
    const material=new T.MeshBasicMaterial({
      color:0x62d9ff,transparent:true,depthWrite:false,opacity:0,toneMapped:false,blending:T.AdditiveBlending,side:T.DoubleSide
    });
    const ring=mesh(scene,new T.RingGeometry(.88,1,52),material);
    ring.rotation.x=-Math.PI/2;ring.visible=false;
    return {ring,life:0,length:.43};
  });
  const streaks=Array.from({length:6},()=>{
    const light=glowSprite(scene,texture,0xffaa57,0,0,0,3.15,3.15,0);
    return {light,life:0};
  });
  let cursor=0,lineCursor=0,ringCursor=0,streakCursor=0,visualRandom=random(741);
  const color=new T.Color();
  function burst(origin,kind,count,normal){
    const profile={
      stone:[0xe5c099,0x71868d,3.5,.39,.15],
      strike:[0xffa273,0x6e342d,5.9,.49,.07],
      finish:[0x87f1fb,0xffb06a,6.1,.63,.07],
      plasma:[0xff9e49,0xff502c,4.9,.49,.10],
      ion:[0x82ebff,0x237485,5.2,.57,.13],
      dust:[0x8d9e96,0x526e71,2.5,.79,.70],
      ash:[0xedc487,0x6a6461,5.4,.82,.14],
      ready:[0x73ebf3,0x80ffc4,3.3,.54,.12]
    }[kind];
    for(let i=0;i<count;i++){
      const p=particles[cursor++%capacity],r=visualRandom;
      const az=r()*Math.PI*2,dy=r()*2-1,radial=Math.sqrt(1-dy*dy);
      const speed=(.24+r()*.77)*profile[2];
      const smoke=r()<profile[4];
      color.setHex(profile[(smoke||r()<.22)?1:0]).multiplyScalar(.72+r()*.42);
      Object.assign(p,{
        x:origin.x+(r()-.5)*.13,y:origin.y+(r()-.5)*.13,z:origin.z+(r()-.5)*.13,
        vx:(Math.cos(az)*radial*.74+(normal?.x??0)*.60)*speed,
        vy:(dy*.71+.31+(normal?.y??0)*.36)*speed,
        vz:(Math.sin(az)*radial*.74+(normal?.z??0)*.60)*speed,
        life:profile[3]*(.49+r()*.74),smoke:smoke?1:0,
        size:smoke?.17+r()*.28:.018+r()*.047, r:color.r,g:color.g,b:color.b
      });
      p.total=p.life;
    }
  }
  return {
    burst,
    tracer(start,end,slug){
      const o=lines[lineCursor++%lines.length],a=o.line.geometry.attributes.position;
      a.setXYZ(0,start.x,start.y,start.z);a.setXYZ(1,end.x,end.y,end.z);a.needsUpdate=true;
      o.life=o.total=slug?.12:.061;o.line.visible=true;
      o.line.material.color.setHex(slug?0xfff0cb:0xffbe79);
    },
    bloom(where,ion=false,strength=1){
      const s=streaks[streakCursor++%streaks.length];
      s.life=s.total=.23*strength;s.light.position.copy(where);
      s.light.scale.setScalar(3.1*strength);
      s.light.material.color.setHex(ion?0x61d7ff:0xff973e);
    },
    wave(x,z,maxRadius,ion=true,y=.068){
      const r=rings[ringCursor++%rings.length];
      r.life=r.length=.40;r.radius=maxRadius;r.ring.visible=true;
      r.ring.position.set(x,y,z);r.ring.material.color.setHex(ion?0x7ae9ff:0xff9460);
    },
    step(dt){
      for(const p of particles){
        if(p.life<=0) continue;
        p.life-=dt;
        p.vy-=(p.smoke?-.61:8.9)*dt;
        p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
        if(p.y<.05){p.y=.05;p.vy=Math.abs(p.vy)*.28;p.vx*=.81;p.vz*=.81;}
      }
      for(const item of [...lines,...rings,...streaks]) if(item.life>0) item.life-=dt;
    },
    draw(ratio){
      let n=0;
      for(const p of particles) if(p.life>0){
        positions[n*3]=p.x;positions[n*3+1]=p.y;positions[n*3+2]=p.z;
        colors[n*3]=p.r;colors[n*3+1]=p.g;colors[n*3+2]=p.b;
        sizes[n]=p.size*(p.smoke?1+(1-p.life/p.total)*1.6:1);
        softness[n]=p.smoke;alphas[n]=Math.min(1,p.life/p.total*1.6)*(p.smoke?.42:.96);
        n++;
      }
      geo.setDrawRange(0,n);
      for(const attribute of Object.values(geo.attributes)) attribute.needsUpdate=true;
      points.material.uniforms.pixelRatio.value=ratio;
      for(const {line,life,total} of lines){
        line.visible=life>0;if(line.visible) line.material.opacity=life/total*.78;
      }
      for(const {ring,life,length,radius} of rings){
        ring.visible=life>0;
        if(ring.visible){
          ring.scale.setScalar(.25+radius*(1-life/length));
          ring.material.opacity=.68*(life/length)**.74;
        }
      }
      for(const {light,life,total} of streaks) light.material.opacity=life>0?life/total*.72:0;
    },
    reset(){
      for(const item of [...particles,...lines,...rings,...streaks]) item.life=0;
      visualRandom=random(741);
    }
  };
}

export function makeProjectile(scene,m,texture,origin,velocity,cyan=false,heavy=false){
  const group=new T.Group();group.position.copy(origin);scene.add(group);
  const core=mesh(group,new T.IcosahedronGeometry(heavy?.19:.11,1),cyan?m.ice:m.hot);
  const outer=glowSprite(group,texture,cyan?0x48ceff:0xff612b,0,0,0,heavy?1.85:1.13,heavy?1.85:1.13,.92);
  const wake=glowSprite(group,texture,cyan?0x48ceff:0xff611c,0,0,0,heavy?.91:.57,heavy?.91:.57,.49);
  const p={group,position:origin.clone(),previous:origin.clone(),velocity,cyan,heavy,life:5,pass:0,
    draw(alpha,time){
      group.position.lerpVectors(p.previous,p.position,alpha);
      wake.position.copy(velocity).normalize().multiplyScalar(-.30);
      core.rotation.y=time*4.7;
      outer.material.opacity=.73+.22*Math.sin(time*19+p.life);
    },
    dispose(){group.removeFromParent();core.geometry.dispose();outer.material.dispose();wake.material.dispose();}
  };
  return p;
}
