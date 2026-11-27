import * as T from '../../_shared/three.module.js'
import { canvasTexture, rng, surface } from './world.js'

const { sin,cos,PI,exp }=Math
const random=rng(367124)
const V=(x,y,z)=>new T.Vector3(x,y,z)
const clamp=T.MathUtils.clamp
const lerp=T.MathUtils.lerp
const yellow=new T.Color(0xffeab7), orange=new T.Color(0xff8a26), red=new T.Color(0xff3b0b), ash=new T.Color(0xabc5df)
const noiseGLSL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float grain(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fireNoise(vec2 p){return grain(p)*.58+grain(p*2.07)*.29+grain(p*4.13)*.13;}
`
const vertexGLSL=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`
function fireMaterial(fragment, extra={}){
  return new T.ShaderMaterial({
    uniforms:{clock:{value:0},power:{value:0},...extra},
    vertexShader:vertexGLSL,
    fragmentShader:`varying vec2 vUv; uniform float clock,power; ${noiseGLSL} ${fragment}`,
    depthWrite:false, transparent:true, side:T.DoubleSide, blending:T.AdditiveBlending
  })
}
const stripFire=`
void main(){
  float t=vUv.x, y=vUv.y;
  vec2 p=vec2(t*53.+sin(clock*.63),y*5.2-clock*3.5);
  float flame=fireNoise(p+vec2(grain(p*.7)*2.,0.));
  float height=.17+.86*flame;
  float fade=smoothstep(.015,.12,y)*(1.-smoothstep(height-.28,height,y));
  float strand=smoothstep(.28,.83,flame+.16*sin(t*488.+y*7.));
  vec3 color=mix(vec3(.89,.09,.01),vec3(1.,.76,.32),clamp(1.15-y*2.3+flame*.3,0.,1.));
  gl_FragColor=vec4(color,power*fade*(.27+strand*.71));
}`
const wingFire=`
uniform float feather;
void main(){
  float u=vUv.x, v=vUv.y;
  float edge=clamp(1.-abs(u-.5)*2.,0.,1.);
  vec2 flow=vec2(u*(feather>0.5?3.1:11.),v*5.1-clock*2.8)+vec2(feather*2.7,0.);
  float grit=fireNoise(flow);
  float tip=1.-smoothstep(.62,.995,v+grit*.21);
  float flame=smoothstep(.13,.75,edge*.57+(grit-.27)*1.02)*tip;
  float core=pow(edge,3.)*pow(1.-v,.54);
  vec3 color=mix(vec3(.75,.09,.008),vec3(1.,.49,.095),flame);
  color=mix(color,vec3(1.,.89,.53),core*.83);
  gl_FragColor=vec4(color,flame*(.32+core*.50)*power);
}`
const flareFire=`
void main(){
  vec2 q=(vUv-.5)*vec2(2.,2.); float r=length(q);
  float noise=fireNoise(vec2(q.x*5.,q.y*4.-clock*5.));
  float l=length(vec2(q.x*1.2+(noise-.5)*.18,q.y+.12*(1.-noise)));
  float core=exp(-l*l*13.);
  float veil=exp(-r*r*4.)*(1.-smoothstep(.65,1.,r));
  vec3 color=mix(vec3(1.,.20,.025),vec3(1.,.90,.60),clamp(core*1.6,0.,1.));
  gl_FragColor=vec4(color,power*(core*.84+veil*.3));
}`
const groundFire=`
uniform float radius, ring;
void main(){
  vec2 q=(vUv-.5)*2.; float r=length(q);
  float halo=exp(-r*r*5.5)*(1.-smoothstep(.71,1.,r));
  float distanceToRing=(r-radius)*20.;
  float band=exp(-distanceToRing*distanceToRing)*.74;
  float n=grain(q*17.+clock*.6);
  gl_FragColor=vec4(1.,.29+n*.16,.10,power*(halo*(1.-ring)+band*ring)*(.46+n*.45));
}`

function pool(scene,capacity){
  const pos=new Float32Array(capacity*3), cols=new Float32Array(capacity*3), sizes=new Float32Array(capacity), alphas=new Float32Array(capacity)
  const geo=new T.BufferGeometry()
  for(const [name,array,components] of [['position',pos,3],['tint',cols,3],['radius',sizes,1],['opacity',alphas,1]]){
    geo.setAttribute(name,new T.BufferAttribute(array,components).setUsage(T.DynamicDrawUsage))
  }
  const mat=new T.ShaderMaterial({
    uniforms:{pixels:{value:1}},
    vertexShader:`
      attribute vec3 tint; attribute float radius, opacity;
      varying vec4 vTone;
      uniform float pixels;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(radius*pixels/max(1.,-p.z),1.,66.);
        vTone=vec4(tint,opacity);
      }`,
    fragmentShader:`
      varying vec4 vTone;
      void main(){
        vec2 q=gl_PointCoord-.5; float r=dot(q,q)*4.;
        if(r>1. || vTone.a<=0.)discard;
        float alpha=(exp(-r*5.5)*.49+exp(-r*16.)*.63)*(1.-r);
        gl_FragColor=vec4(vTone.rgb,alpha*vTone.a);
      }`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  })
  const cloud=new T.Points(geo,mat)
  cloud.frustumCulled=false
  scene.add(cloud)
  const entries=Array.from({length:capacity},()=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,age:0,life:0,drag:1,g:0,size:0}))
  let cursor=0
  function drop(x,y,z,vx,vy,vz,life,size,color,g=-.17,drag=.66){
    const i=cursor++%capacity,e=entries[i]
    e.x=x;e.y=y;e.z=z;e.vx=vx;e.vy=vy;e.vz=vz;e.age=0;e.life=life;e.size=size;e.g=g;e.drag=drag
    cols[i*3]=color.r
    cols[i*3+1]=color.g
    cols[i*3+2]=color.b
  }
  function update(dt,pixels){
    for(let i=0;i<capacity;i++){
      const e=entries[i]
      if(e.age>=e.life){ alphas[i]=0;continue }
      e.age+=dt
      e.x+=e.vx*dt
      e.y+=e.vy*dt
      e.z+=e.vz*dt
      e.vy+=dt*e.g
      const slow=1-dt*e.drag
      e.vx*=slow
      e.vz*=slow
      pos[i*3]=e.x
      pos[i*3+1]=e.y
      pos[i*3+2]=e.z
      const age=Math.min(1,e.age/e.life)
      alphas[i]=(1-age)**1.43*(.75+.25*sin(e.age*64+i))
      sizes[i]=e.size*(1-age*.51)
    }
    for(const prop of ['position','tint','radius','opacity'])geo.getAttribute(prop).needsUpdate=true
    mat.uniforms.pixels.value=pixels
  }
  return {drop,update,clear(){for(const e of entries)e.age=e.life}}
}

function ringSheet(radius,reverse){
  const pos=[],uv=[],idx=[],res=157
  const geo=new T.BufferGeometry()
  for(let i=0;i<=res;i++){
    const t=i/res,a=t*2*PI
    for(let j=0;j<2;j++){
      const r=radius+(j-.4)*.20+sin(a*7)*.062+cos(a*19)*.039+(reverse?.049:0)
      pos.push(cos(a)*r,j*.80,sin(a)*r)
      uv.push(t,j)
    }
    const index=i*2
    if(i)idx.push(index-2,index,index-1,index,index+1,index-1)
  }
  geo.setIndex(idx)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  return geo
}

function conform(geo,x,z,scale=1){
  const p=geo.getAttribute('position')
  const levels=geo.userData.levels ?? (geo.userData.levels=Array.from({length:p.count},(_,i)=>p.getY(i)))
  for(let i=0;i<p.count;i++)p.setY(i,surface(x+p.getX(i)*scale,z+p.getZ(i)*scale)+levels[i]+.033)
  p.needsUpdate=true
}
function makeRing(scene){
  const root=new T.Group(), materials=[]
  const rad=3.1
  const strips=Array.from({length:2},(_,i)=>{
    const mat=fireMaterial(stripFire)
    materials.push(mat)
    const mesh=new T.Mesh(ringSheet(rad,i>0),mat)
    mesh.frustumCulled=false
    root.add(mesh)
    return mesh
  })
  const glowGeo=new T.PlaneGeometry(7.8,7.8,31,31)
  glowGeo.rotateX(-PI*.5)
  const glowMat=fireMaterial(groundFire,{radius:{value:rad/3.9},ring:{value:1}})
  const glow=new T.Mesh(glowGeo,glowMat)
  root.add(glow)
  scene.add(root)
  const position=V(0,0,0)
  return {
    rad,position,root,
    place(x,z){
      position.set(x,0,z)
      root.position.copy(position)
      for(const strip of strips)conform(strip.geometry,x,z)
      conform(glowGeo,x,z)
      root.visible=true
    },
    update(clock,power){
      root.visible=power>.006
      for(let i=0;i<materials.length;i++){
        materials[i].uniforms.power.value=power*(i===0?1:.53)
        materials[i].uniforms.clock.value=clock+i*.341
      }
      glowMat.uniforms.power.value=power*.63
      glowMat.uniforms.clock.value=clock
    }
  }
}

function makeSpirit(scene){
  const root=new T.Group(), wings=[], lights=[]
  scene.add(root)
  const mats=Array.from({length:6},(_,i)=>fireMaterial(wingFire,{feather:{value:i===0?0:i+.23}}))
  function plume(parent,start,end,width,curve,index){
    const path=new T.QuadraticBezierCurve3(start,start.clone().lerp(end,.45).add(V(0,curve,.12)),end)
    const pos=[],uv=[],idx=[]
    for(let i=0;i<=15;i++){
      const t=i/15,p=path.getPoint(t),tangent=path.getTangent(t)
      const w=width*(.38+.62*sin(PI*(t*.91+.06)))*(1-t)**.5
      const perpendicular=V(-tangent.y,tangent.x,.28).normalize().multiplyScalar(w*.5)
      for(const side of [-1,0,1]){
        const q=p.clone().addScaledVector(perpendicular,side)
        q.z+=side===0?.052:0
        pos.push(q.x,q.y,q.z)
        uv.push((side+1)*.5,t)
      }
      const row=i*3
      if(i)idx.push(row-3,row,row-2,row,row+1,row-2,row-2,row+1,row-1,row+1,row+2,row-1)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx)
    const mesh=new T.Mesh(geo,mats[index])
    parent.add(mesh)
  }
  const coreMat=fireMaterial(flareFire)
  const core=new T.Sprite(new T.SpriteMaterial({map:canvasTexture(128,(ctx,s)=>{
    const halo=ctx.createRadialGradient(s*.5,s*.5,0,s*.5,s*.5,s*.49)
    halo.addColorStop(0,'rgba(255,231,166,1)')
    halo.addColorStop(.21,'rgba(255,174,72,.88)')
    halo.addColorStop(.47,'rgba(255,106,36,.35)')
    halo.addColorStop(1,'rgba(255,62,10,0)')
    ctx.fillStyle=halo
    ctx.fillRect(0,0,s,s)
  }),transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0}))
  core.position.set(0,.26,.12)
  core.scale.set(1.15,1.5,1)
  root.add(core)
  const torso=new T.Mesh(new T.PlaneGeometry(.93,1.3),coreMat)
  root.add(torso)
  for(const side of [-1,1]){
    const wing=new T.Group()
    wing.position.set(side*.13,.16,0)
    root.add(wing)
    wings.push(wing)
    plume(wing,V(0,.03,.04),V(side*2.12,.53,-.18),.56,.19,0)
    plume(wing,V(.0,-.02,.06),V(side*1.47,.19,.04),.73,.06,1)
    for(let i=0;i<14;i++){
      const t=i/13, x=.16+t*1.65
      const end=V(side*(x+.19+t*.55),-.48+.99*t**2+.10*cos(t*PI*2),-.09-.17*t)
      const start=V(side*x,-.025+t*.31,.012)
      plume(wing,start,end,.23+.15*t,.04+i*.012,(i%5)+1)
    }
    plume(root,V(side*.087,.43,0),V(side*.35,.90,-.15),.12,.07,3)
    plume(root,V(side*.08,-.32,-.013),V(side*.35,-.99,-.03),.23,-.10,5)
    const point=new T.Object3D()
    point.position.set(side*1.92,.31,-.11)
    wing.add(point)
    lights.push(point)
  }
  plume(root,V(0,-.29,-.003),V(0,-1.11,-.03),.33,-.10,2)
  return {
    root,points:lights,
    update(clock,elapsed,x,y,z){
      const enter=T.MathUtils.smoothstep(elapsed,.10,.92), rise=T.MathUtils.smoothstep(elapsed,0,1.73)
      const fade=1-T.MathUtils.smoothstep(elapsed,6.0,8.6)
      const power=enter*fade
      root.visible=power>.008
      const hover=(sin(clock*3.8)*.13+cos(clock*1.7)*.15)*rise
      root.position.set(x+sin(clock*1.4)*.12*rise,y+1.45+1.09*rise+hover+Math.max(0,elapsed-5.9)*.41,z+.22-rise*.18)
      root.scale.setScalar(.38+.76*rise+Math.max(0,elapsed-6)*.05)
      root.rotation.y=.18*sin(clock*1.5)
      for(let i=0;i<wings.length;i++){
        const side=i===0?-1:1
        wings[i].rotation.z=side*(-1.12*(1-rise)+sin(elapsed*6.4-1.5)*(.26+.22*rise))
        wings[i].rotation.y=side*(.08+.28*cos(elapsed*6.4))
      }
      for(let i=0;i<mats.length;i++){
        mats[i].uniforms.power.value=power*(1.42+.15*sin(clock*18+i))
        mats[i].uniforms.clock.value=clock+i*.43
      }
      coreMat.uniforms.power.value=power*1.49
      coreMat.uniforms.clock.value=clock
      core.material.opacity=power*.53
      return power
    }
  }
}

export function makeRitual(scene,camera,renderer){
  const particles=pool(scene,1800)
  const ring=makeRing(scene)
  const spirit=makeSpirit(scene)
  const glow=new T.PointLight(0xff9a4d,0,13,2), flash=new T.PointLight(0xffae5d,0,17,2)
  scene.add(glow,flash)
  const flareMat=fireMaterial(flareFire)
  const flare=new T.Mesh(new T.PlaneGeometry(1.3,1.5),flareMat)
  scene.add(flare)
  const groundMat=fireMaterial(groundFire,{radius:{value:.6},ring:{value:0}})
  const groundGeo=new T.PlaneGeometry(9,9,16,16)
  groundGeo.rotateX(-PI*.5)
  const groundGlow=new T.Mesh(groundGeo,groundMat)
  groundGlow.frustumCulled=false
  scene.add(groundGlow)
  const trailSize=26, tail=[]
  const tailPos=new Float32Array(trailSize*6), tailUV=[],tailIdx=[]
  for(let i=0;i<trailSize;i++){
    tailUV.push(i/(trailSize-1),0,i/(trailSize-1),1)
    const j=i*2
    if(i)tailIdx.push(j-2,j,j-1,j,j+1,j-1)
  }
  const tailGeo=new T.BufferGeometry()
  tailGeo.setAttribute('position',new T.BufferAttribute(tailPos,3))
  tailGeo.setAttribute('uv',new T.Float32BufferAttribute(tailUV,2))
  tailGeo.setIndex(tailIdx)
  const tailMat=fireMaterial(`
    void main(){
      float x=vUv.x, y=1.-abs(vUv.y*2.-1.);
      float hot=pow(y,4.)*x;
      float shimmer=.75+fireNoise(vec2(x*21.+clock*8.,vUv.y*4.))*.35;
      gl_FragColor=vec4(mix(vec3(1.,.22,.025),vec3(1.,.92,.52),pow(y,3.)),power*(y*.36+hot*.76)*x*shimmer);
    }
  `)
  const ribbon=new T.Mesh(tailGeo,tailMat)
  ribbon.frustumCulled=false
  scene.add(ribbon)

  const position=V(0,0,0), temp=V(0,0,0), direction=V(0,0,0), view=V(0,0,0), edge=V(0,0,0)
  let ringPulse=0, ringActive=false, spiritTimer=99, fire=0, prev=0, trailTick=0
  let kindleBudget=0,ringBudget=0,spiritBudget=0,focusBudget=0
  function activateRing(x,z){
    ring.place(x,z)
    ringPulse=0
    ringActive=true
    for(let i=0;i<140;i++){
      const a=random()*2*PI,r=ring.rad+random()*.16
      const x1=x+cos(a)*r,z1=z+sin(a)*r
      particles.drop(x1,surface(x1,z1)+.09,z1,cos(a)*.55,random()*1.7+.23,sin(a)*.55,.33+random()*.78,.012+random()*.048,i%6?orange:yellow,.12)
    }
  }
  function step(x,y,z){
    for(let i=0;i<11;i++){
      const a=random()*2*PI,r=random()*.11
      particles.drop(x+cos(a)*r,y+.054,z+sin(a)*r,cos(a)*.72,.26+random()*.46,sin(a)*.72,.22+random()*.47,.014+random()*.048,ash,-1.5)
    }
  }
  function burst(x,y,z,style){
    for(let i=0;i<(style==='summon'?165:90);i++){
      const a=random()*2*PI,r=random()*1.8, up=style==='sweep'?.51:2.05
      const spread=random()*.21
      particles.drop(x+cos(a)*spread,y+random()*.15,z+sin(a)*spread,cos(a)*r,random()*up+.15,sin(a)*r,.35+random()*.93,.016+random()*.062,i%4===0?yellow:i%5===0?red:orange,style==='focus'?-.23:.36)
    }
  }
  function reset(){
    spiritTimer=99;ringActive=false;ringPulse=0;fire=0;prev=0;trailTick=0
    kindleBudget=ringBudget=spiritBudget=focusBudget=0
    tail.length=0
    particles.clear()
  }
  function update(dt,time,state,hero){
    const {x,y,z,stage,action,elapsed}=state
    const focusing=action==='focus'
    const sweeping=action==='sweep'
    const lit=stage>=1
    const aura=focusing ? (sin(clamp(elapsed/1.65,0,1)*PI)**1.06)*1.25 : action==='summon' ? Math.max(0,1-elapsed/1.38)*.49 : 0
    const staffTip=hero.tip.getWorldPosition(position)
    fire=lerp(fire, lit?1:0,Math.min(1,dt*10))
    const flarePower=fire*(sweeping?1.12:action==='kindle'?1.19:stage===4?.44:.66)
    flare.visible=flarePower>.01
    flare.position.copy(staffTip)
    flare.quaternion.copy(camera.quaternion)
    flare.scale.set(.84+sin(time*33)*.065,(action==='kindle'?1.41:1.14)+cos(time*21)*.127,1)
    flareMat.uniforms.power.value=flarePower
    flareMat.uniforms.clock.value=time

    glow.position.copy(staffTip)
    glow.intensity=(5.2+sin(time*30)*.69)*flarePower
    kindleBudget+=dt*52*fire
    while(kindleBudget>=1){
      kindleBudget--
      const a=random()*2*PI,r=random()*.11
      particles.drop(staffTip.x+cos(a)*r,staffTip.y+random()*.16,staffTip.z+sin(a)*r,cos(a)*.54,.45+random()*1.22,sin(a)*.54,.24+random()*.49,.012+random()*.061,random()>.46?orange:yellow,.45)
    }

    trailTick+=dt
    if(trailTick>.022&&(sweeping||tail.length)){
      trailTick=0
      if(sweeping&&elapsed<.73){
        tail.push(staffTip.clone())
        if(tail.length>trailSize)tail.shift()
      }else tail.shift()
    }
    ribbon.visible=tail.length>2
    if(ribbon.visible){
      for(let i=0;i<trailSize;i++){
        const n=Math.floor(i/(trailSize-1)*(tail.length-1)),p=tail[n]
        direction.subVectors(tail[Math.min(n+1,tail.length-1)],tail[Math.max(0,n-1)]).normalize()
        view.subVectors(camera.position,p).normalize()
        edge.crossVectors(direction,view).normalize().multiplyScalar(.16*(.2+i/trailSize*.8))
        temp.copy(p).sub(edge).toArray(tailPos,i*6)
        temp.copy(p).add(edge).toArray(tailPos,i*6+3)
      }
      tailGeo.getAttribute('position').needsUpdate=true
      tailMat.uniforms.power.value=.98
      tailMat.uniforms.clock.value=time
    }

    ringPulse+=dt
    const gathering=focusing?1-T.MathUtils.smoothstep(elapsed,.12,1.28):1
    const ringPower=ringActive ? T.MathUtils.smoothstep(ringPulse,0,.48)*(stage===2?gathering:0) : 0
    ring.update(time,ringPower)
    const ringPos=ring.position
    ringBudget+=dt*188*ringPower
    while(ringBudget>=1){
      ringBudget--
      const a=random()*2*PI,r=ring.rad+(random()-.5)*.22
      const px=ringPos.x+cos(a)*r,pz=ringPos.z+sin(a)*r
      particles.drop(px,surface(px,pz)+.075,pz,cos(a)*.23,.4+random()*1.12,sin(a)*.23,.4+random()*.9,.012+random()*.055,random()>.4?orange:yellow,.15)
    }

    if(focusing && prev===0){
      burst(x,y+.29,z,'focus')
      for(let i=0;i<80;i++){
        const a=random()*2*PI,r=ring.rad+random()*.16,px=ringPos.x+cos(a)*r,pz=ringPos.z+sin(a)*r
        particles.drop(px,surface(px,pz)+.15,pz,(x-px)*1.1,.21+random()*.88,(z-pz)*1.1,.56+random()*.64,.017+random()*.043,i%6?orange:yellow,.09,.42)
      }
    }
    prev=focusing?1:0
    focusBudget+=dt*190*aura
    while(focusBudget>=1){
      focusBudget--
      const a=random()*2*PI,r=.30+random()*.29
      const height=random()*2.32
      particles.drop(x+cos(a)*r,y+height,z+sin(a)*r,cos(a)*.57,.42+random()*.81,sin(a)*.57,.35+random()*.66,.012+random()*.046,random()>.63?orange:yellow,.12)
    }

    spiritTimer+=dt
    const spiritPower=spirit.update(time,spiritTimer,x,y,z)
    if(spiritPower>.01){
      spirit.root.updateMatrixWorld(true)
      spiritBudget+=dt*270*spiritPower
      while(spiritBudget>=1){
        spiritBudget--
        const wing=spirit.points[Math.floor(random()*2)].getWorldPosition(temp)
        const t=random(),p=spirit.root.position
        const a=random()*2*PI,r=random()*.26
        particles.drop(lerp(p.x,wing.x,t)+cos(a)*r,lerp(p.y,wing.y,t)+(random()-.5)*.28,lerp(p.z,wing.z,t)+sin(a)*r,cos(a)*.61,.51+random()*1.03,sin(a)*.62,.29+random()*.74,.022+random()*.067,random()>.55?orange:yellow,.19)
      }
    }
    flash.position.set(x,y+.98+spiritPower*1.65,z+.25)
    flash.intensity=aura*24+spiritPower*29+ringPower*6.1
    const groundPower=(.15*fire+.22*ringPower+.56*aura+.35*spiritPower)
    groundGlow.visible=groundPower>.014
    if(groundGlow.visible){
      groundGlow.position.set(x,0,z)
      conform(groundGeo,x,z)
      groundMat.uniforms.clock.value=time
      groundMat.uniforms.power.value=groundPower
    }
    particles.update(dt,renderer.domElement.height*.97)
    return aura
  }
  return {ring,activateRing,step,burst,update,reset,summon(){spiritTimer=0}}
}
