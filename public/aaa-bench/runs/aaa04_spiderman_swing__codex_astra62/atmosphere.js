import * as T from '../../_shared/three.module.js';
import {gates,gateRadius,seeded,clamp} from './course.js';
export function skyAndLight(scene) {
  const skyTex=new T.TextureLoader().load('./assets/dusk.jpg');skyTex.colorSpace=T.SRGBColorSpace;skyTex.wrapS=T.RepeatWrapping;
  const sky=new T.Mesh(new T.SphereGeometry(4500,36,24),new T.ShaderMaterial({
    uniforms:{dusk:{value:skyTex}},depthWrite:false,side:T.BackSide,
    vertexShader:'varying vec3 ray; void main(){ ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform sampler2D dusk;varying vec3 ray;void main(){vec3 d=normalize(ray);vec2 uv=vec2(.5+atan(d.x,-d.z)/6.2831853,.5+asin(d.y)/3.14159265);gl_FragColor=texture2D(dusk,uv);
    #include <colorspace_fragment>
    }`
  }));sky.renderOrder=-100;scene.add(sky);
  scene.fog=new T.FogExp2(0xb69fac,.00117);
  scene.add(new T.HemisphereLight(0xf1e3ed,0x6a637f,1.34));
  const sun=new T.DirectionalLight(0xffce9d,2.45);sun.position.set(430,260,-680);scene.add(sun);
  const bounce=new T.DirectionalLight(0x9bb4e1,.6);bounce.position.set(-400,200,410);scene.add(bounce);
  return sky;
}
export function effects(scene) {
  const r=seeded(1273),gold=new T.MeshBasicMaterial({color:0xffda83,toneMapped:false});
  const group=new T.Group();scene.add(group);
  const core=new T.Mesh(new T.TorusGeometry(gateRadius,.24,8,128),gold);group.add(core);
  const glow=new T.Mesh(new T.TorusGeometry(gateRadius,.83,8,128),new T.MeshBasicMaterial({color:0xffb45d,transparent:true,opacity:.15,depthWrite:false,blending:T.AdditiveBlending}));group.add(glow);
  const frame=new T.Group();group.add(frame);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,sz=gateRadius;
    const seg=new T.Mesh(new T.TorusGeometry(sz+1.6,.23,6,26,.78),gold);seg.rotation.z=a-.39;frame.add(seg);
    const pts=[new T.Vector3(sz+3.5,-1.2,.1),new T.Vector3(sz+1.8,0,.1),new T.Vector3(sz+3.5,1.2,.1)];
    const line=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xffe6ae}));line.rotation.z=a;frame.add(line);
  }
  const particles=Array.from({length:96},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}));
  const arr=new Float32Array(particles.length*3), colors=new Float32Array(arr.length);
  const bg=new T.BufferGeometry();bg.setAttribute('position',new T.BufferAttribute(arr,3));bg.setAttribute('color',new T.BufferAttribute(colors,3));
  const sparks=new T.Points(bg,new T.PointsMaterial({size:.38,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));sparks.frustumCulled=false;scene.add(sparks);
  function burst(p){
    particles.forEach(b=>{const a=r()*Math.PI*2,rad=5+r()*18;b.p.set(p.x+Math.cos(a)*rad,p.y+Math.sin(a)*rad,p.z-2);b.v.set(Math.cos(a)*(6+r()*14),Math.sin(a)*(6+r()*14),4+r()*18);b.life=.5+r()*.9;});
  }
  const ropeGeo=new T.BufferGeometry(),ropeArr=new Float32Array(17*3);ropeGeo.setAttribute('position',new T.BufferAttribute(ropeArr,3));
  const rope=new T.Line(ropeGeo,new T.LineBasicMaterial({color:0xf5edf6,transparent:true,opacity:.91}));rope.frustumCulled=false;scene.add(rope);
  const streakCount=32,lines=new Float32Array(streakCount*6),lineCol=new Float32Array(lines.length);
  const lg=new T.BufferGeometry();lg.setAttribute('position',new T.BufferAttribute(lines,3));lg.setAttribute('color',new T.BufferAttribute(lineCol,3));
  const streak=new T.LineSegments(lg,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.31,depthWrite:false,blending:T.AdditiveBlending}));streak.frustumCulled=false;scene.add(streak);
  const motes=Array.from({length:streakCount},()=>({x:(r()-.5)*62,y:(r()-.46)*35,phase:r()*100,sz:r()*.9+.15}));
  const trails=[];
  for(let k=0;k<2;k++){
    const coords=new Float32Array(32*3),col=new Float32Array(32*3);
    for(let i=0;i<32;i++){col[i*3]=.63*(1-i/31);col[i*3+1]=.63*(1-i/31);col[i*3+2]=.7*(1-i/31);}
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(coords,3));geo.setAttribute('color',new T.BufferAttribute(col,3));
    const ln=new T.Line(geo,new T.LineBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.69}));ln.frustumCulled=false;scene.add(ln);
    trails.push({geo,coords,ln});
  }
  const hand=new T.Vector3(),wp=new T.Vector3(),tmp=new T.Vector3();
  return {burst,update({flight,hero,pos,time,dt,reset,live}){
    const gate=gates[flight.gate];group.visible=!!gate;
    if(gate)group.position.set(gate.x,gate.y,gate.z);frame.rotation.z=time*.105;glow.material.opacity=.16+.055*Math.sin(time*3);
    rope.visible=!!flight.web;
    if(flight.web){
      hero.hands[flight.side>0?1:0].getWorldPosition(hand);const a=flight.web;wp.set(a.x,a.y,a.z);
      for(let i=0;i<=16;i++){
        const f=i/16;tmp.copy(hand).lerp(wp,f);tmp.y-=Math.sin(f*Math.PI)*(.24+Math.max(0,.14-a.age)*8);
        tmp.toArray(ropeArr,i*3);
      }
      ropeGeo.attributes.position.needsUpdate=true;
    }
    particles.forEach((b,i)=>{if(live)b.life-=dt;if(b.life>0){b.p.addScaledVector(b.v,dt);b.p.toArray(arr,i*3);colors[i*3]=Math.min(1,b.life*2);colors[i*3+1]=b.life*.66;colors[i*3+2]=b.life*.28;}else arr[i*3+1]=-500;});
    bg.attributes.position.needsUpdate=bg.attributes.color.needsUpdate=true;
    const strength=clamp((flight.speed-17)/35,.13,1.8);
    motes.forEach((m,i)=>{
      const z=pos.z-80+((time*(live?flight.speed:3)+m.phase)%100);
      const x=pos.x+m.x, y=pos.y+m.y;
      lines.set([x,y,z,x-flight.vx*.027,y-flight.vy*.018,z+strength*m.sz*2.2],i*6);
      lineCol.set([.37,.42,.50,.06,.08,.10],i*6);
    });lg.attributes.position.needsUpdate=lg.attributes.color.needsUpdate=true;
    for(let i=0;i<2;i++){
      const tr=trails[i];hero.hands[i].getWorldPosition(hand);
      if(reset||!live){
        for(let j=0;j<32;j++){
          tmp.copy(hand);tmp.z+=j*.34;tmp.y-=j*.023;tmp.x+=(i===0?-1:1)*Math.sin(j/31*1.9)*.45;tmp.toArray(tr.coords,j*3);
        }
      }else{
        const lag=1-Math.exp(-dt*68);
        for(let j=31;j>=1;j--)for(let a=0;a<3;a++)tr.coords[j*3+a]+=(tr.coords[(j-1)*3+a]-tr.coords[j*3+a])*lag;
        hand.toArray(tr.coords,0);
      }
      tr.geo.attributes.position.needsUpdate=true;tr.ln.material.opacity=(1-flight.swingBlend)*(.35+strength*.4);
    }
  }};
}
