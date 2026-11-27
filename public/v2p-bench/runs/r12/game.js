import * as T from '../../_shared/three.module.js'
import { canvasTexture, makeWorld, rng, surface } from './world.js'
import { makeWarrior } from './warrior.js'
import { makeRitual } from './ritual.js'

const viewport=document.querySelector('#viewport'), error=document.querySelector('#error')
const title=document.querySelector('#objective-title'), hint=document.querySelector('#hint')
const actionButton=document.querySelector('#action'), soundButton=document.querySelector('#sound')
const count=document.querySelector('#count'), steps=[...document.querySelector('#steps').children]
const V=(x,y,z)=>new T.Vector3(x,y,z)
const {sin,cos,PI,exp,hypot}=Math

function createRenderer(){
  try{
    return new T.WebGLRenderer({antialias:false,alpha:false,powerPreference:'high-performance'})
  }catch{
    error.hidden=false
    error.textContent='WebGL 2 is required to enter the Winter Grove.'
    return null
  }
}

function makeSnow(scene){
  const random=rng(217617),positions=[]
  for(let i=0;i<700;i++)positions.push(random()*22-11,random()*10,random()*27-13.5)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const material=new T.ShaderMaterial({
    uniforms:{clock:{value:0},center:{value:V(0,0,0)},pixels:{value:1}},
    vertexShader:`
      uniform float clock,pixels;
      uniform vec3 center;
      varying float fade;
      void main(){
        vec3 p=position;
        float phase=p.x*4.9+p.z*2.8;
        p.x=mod(p.x+11.+clock*.49+sin(phase+clock*.82)*.41,22.)-11.;
        p.z=mod(p.z+13.5+clock*.16+cos(phase+clock*.94)*.45,27.)-13.5;
        p.y=mod(p.y-clock*(.26+.19*fract(position.x*49.1)),10.);
        vec4 mv=modelViewMatrix*vec4(p+center,1.);
        float dist=max(1.,-mv.z);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(pixels*(.011+.019*fract(position.y*73.2))/dist,1.,5.5);
        fade=smoothstep(1.4,3.2,dist)*(1.-smoothstep(16.,30.,dist))*smoothstep(.16,1.0,p.y)*(.33+.4*fract(phase));
      }`,
    fragmentShader:`
      varying float fade;
      void main(){
        vec2 p=(gl_PointCoord-.5)*2.;
        float r=dot(p,p);
        if(r>1.)discard;
        gl_FragColor=vec4(.74,.81,.9,fade*(1.-r)*(1.-r));
      }`,
    transparent:true,depthWrite:false
  })
  const flakes=new T.Points(geo,material)
  flakes.frustumCulled=false
  scene.add(flakes)
  return (time,x,z,pixels)=>{
    material.uniforms.clock.value=time
    material.uniforms.center.value.set(x,-.35,z-4)
    material.uniforms.pixels.value=pixels
  }
}

function makeAudio(){
  let ctx, master, sourceBuffer, muted=false
  function start(){
    const Context=window.AudioContext||window.webkitAudioContext
    if(!Context)return
    if(!ctx){
      const random=rng(334)
      ctx=new Context()
      master=ctx.createGain()
      master.gain.value=muted?0:.44
      master.connect(ctx.destination)
      sourceBuffer=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
      const data=sourceBuffer.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=random()*2-1
      const wind=ctx.createBufferSource(), color=ctx.createBiquadFilter(), level=ctx.createGain()
      wind.buffer=sourceBuffer
      wind.loop=true
      color.type='lowpass'
      color.frequency.value=288
      color.Q.value=.25
      level.gain.value=.16
      wind.connect(color).connect(level).connect(master)
      const swell=ctx.createOscillator(), depth=ctx.createGain()
      swell.frequency.value=.17
      depth.gain.value=.057
      swell.connect(depth).connect(level.gain)
      wind.start()
      swell.start()
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function noise(duration,startFreq,endFreq,volume,offset=0){
    if(!ctx||muted)return
    const when=ctx.currentTime+offset, source=ctx.createBufferSource()
    source.buffer=sourceBuffer
    const filter=ctx.createBiquadFilter(), level=ctx.createGain()
    filter.type='bandpass'
    filter.frequency.setValueAtTime(startFreq,when)
    filter.frequency.exponentialRampToValueAtTime(endFreq,when+duration)
    filter.Q.value=.52
    level.gain.setValueAtTime(.001,when)
    level.gain.exponentialRampToValueAtTime(volume,when+Math.min(.085,duration*.28))
    level.gain.exponentialRampToValueAtTime(.0001,when+duration)
    source.connect(filter).connect(level).connect(master)
    source.start(when,.04+Math.random()*1.1)
    source.stop(when+duration+.015)
  }
  function tone(from,to,length,volume,delay=0,type='sine'){
    if(!ctx||muted)return
    const when=ctx.currentTime+delay, osc=ctx.createOscillator(), env=ctx.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(from,when)
    osc.frequency.exponentialRampToValueAtTime(to,when+length)
    env.gain.setValueAtTime(.001,when)
    env.gain.exponentialRampToValueAtTime(volume,when+Math.min(length*.23,.24))
    env.gain.exponentialRampToValueAtTime(.0001,when+length)
    osc.connect(env).connect(master)
    osc.start(when)
    osc.stop(when+length+.01)
  }
  function fire(action){
    if(action==='kindle'){
      noise(.71,1380,330,.48)
      tone(145,69,.54,.21)
      tone(535,320,.37,.046,.10,'triangle')
    }else if(action==='sweep'){
      noise(.69,470,1670,.49,.05)
      noise(.61,730,250,.51,.47)
      tone(98,44,.85,.20,.43)
    }else if(action==='focus'){
      noise(1.25,280,1185,.34)
      for(const [i,hz] of [132,198,264,396].entries())tone(hz,hz*1.03,1.47,.10,i*.13,'triangle')
      tone(115,46,.62,.19,.64)
    }else if(action==='summon'){
      noise(1.18,591,153,.42,.21)
      tone(119,46,1.62,.25,.24)
      for(const [i,hz] of [196,294,392,587,784].entries())tone(hz*1.04,hz,1.83,.095,.25+i*.115,'triangle')
      noise(.52,519,251,.24,1.43)
      noise(.60,533,192,.22,2.36)
    }
  }
  function toggle(){
    start()
    muted=!muted
    if(ctx)master.gain.setTargetAtTime(muted?0:.44,ctx.currentTime,.035)
    soundButton.setAttribute('aria-pressed',String(muted))
    soundButton.setAttribute('aria-label',muted?'Unmute sound':'Mute sound')
    soundButton.querySelector('span').textContent=muted?'Muted':'Sound'
  }
  return {start,fire,toggle,step(){noise(.18,310+Math.random()*85,95,.29)}}
}

const prompts=[
  ['Kindle the staff','F','Ignite','KeyF'],
  ['Sweep a ring of fire','Space','Sweep','Space'],
  ['Gather the flame','R','Focus','KeyR'],
  ['Call the fire spirit','E','Summon','KeyE'],
  ['The rite is complete','Enter','Begin again','Enter']
]
const durations={kindle:.74,sweep:1.01,focus:1.67,summon:2.20}
const controls=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','KeyF','Space','KeyR','KeyE','Enter'])
const movement=['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight']
const actionCodes=['KeyF','Space','KeyR','KeyE']
const castNames=['kindle','sweep','focus','summon']

function play(renderer){
  const scene=new T.Scene()
  scene.background=new T.Color(0x8396a6)
  scene.fog=new T.FogExp2(0x718598,.044)
  const camera=new T.PerspectiveCamera(43,1,.08,95)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  const gl=renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info')
  const economy=debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  renderer.shadowMap.enabled=!economy
  renderer.shadowMap.type=T.PCFSoftShadowMap
  viewport.append(renderer.domElement)

  scene.add(new T.HemisphereLight(0xbacedf,0x667181,1.60))
  const fill=new T.DirectionalLight(0x90b0d4,.43)
  fill.position.set(-6,4,9)
  scene.add(fill)
  const sun=new T.DirectionalLight(0xf0edf0,1.4)
  sun.position.set(7,9,-5)
  sun.castShadow=true
  sun.shadow.camera.left=-11
  sun.shadow.camera.right=11
  sun.shadow.camera.top=10
  sun.shadow.camera.bottom=-10
  sun.shadow.camera.near=.3
  sun.shadow.camera.far=27
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.normalBias=.033
  sun.shadow.bias=-.00008
  sun.target.position.set(0,0,-2)
  scene.add(sun,sun.target)

  const world=makeWorld(scene,economy), hero=makeWarrior()
  scene.add(hero.root)
  const ritual=makeRitual(scene,camera,renderer), audio=makeAudio(), snow=makeSnow(scene)
  const shadowTex=canvasTexture(64,(ctx)=>{
    const shade=ctx.createRadialGradient(32,32,1,32,32,31)
    shade.addColorStop(0,'rgba(16,23,37,.70)')
    shade.addColorStop(.47,'rgba(23,32,47,.40)')
    shade.addColorStop(1,'rgba(23,32,47,0)')
    ctx.fillStyle=shade
    ctx.fillRect(0,0,64,64)
  })
  const contact=new T.Mesh(new T.PlaneGeometry(.94,.68),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,opacity:.81}))
  contact.rotation.x=-PI*.5
  scene.add(contact)
  const keys=new Set(), target=V(0,0,0), eye=V(0,0,0), follow=V(0,0,0)
  const startZ=1.05
  const state={x:.02,y:surface(.02,startZ),z:startZ,stage:0,action:'',elapsed:0}
  let facing=0, orbit=0, gait=0, speed=0, stepStride=0, side=-1, time=0, queued=null, hintTime=0
  let triggered=false, last=performance.now(), mobileFactor=1, outside=false, resolution=1, slowTime=0
  function resize(){
    const w=viewport.clientWidth,h=viewport.clientHeight
    if(!w||!h)return
    mobileFactor=w/h<1.02?1.18:1
    camera.aspect=w/h
    camera.fov=w/h<1.02?50:43
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(economy?Math.min(.84,670/w,490/h):Math.min(window.devicePixelRatio,1.4)*resolution)
    renderer.setSize(w,h,false)
  }
  function setStage(stage){
    state.stage=stage
    const [text,key,label]=prompts[stage]
    title.textContent=text
    actionButton.querySelector('kbd').textContent=key
    actionButton.querySelector('span').textContent=label
    count.textContent=stage+' / 4'
    steps.forEach((li,index)=>{
      li.classList.toggle('complete',index<stage)
      li.classList.toggle('current',index===stage)
      if(index===stage)li.setAttribute('aria-current','step')
      else li.removeAttribute('aria-current')
    })
    hint.hidden=true
    outside=false
  }
  function showHint(text,seconds=2.1){
    hint.textContent=text
    hint.hidden=false
    hintTime=time+seconds
  }
  function reset(){
    Object.assign(state,{x:.02,y:surface(.02,startZ),z:startZ,stage:0,action:'',elapsed:0})
    facing=orbit=gait=speed=stepStride=0
    side=-1;queued=null;triggered=false
    follow.set(state.x,state.y,state.z)
    ritual.reset()
    world.resetPrints()
    setStage(0)
    actionButton.disabled=false
  }
  function cast(code){
    if(code==='Enter' && state.stage===4 && !state.action){
      reset()
      return
    }
    const requested=actionCodes.indexOf(code)
    if(requested===-1)return
    if(state.action){
      const completing=castNames.indexOf(state.action)
      if(requested===completing+1)queued=code
      return
    }
    if(requested===3 && state.stage===4){
      state.action='summon'
      state.elapsed=0
      triggered=false
      audio.fire('summon')
      return
    }
    if(requested!==state.stage){
      if(state.stage<4)showHint('Use '+prompts[state.stage][1]+' to '+prompts[state.stage][2].toLowerCase()+'.')
      return
    }
    if(requested===2 && hypot(state.x-ritual.ring.position.x,state.z-ritual.ring.position.z)>ritual.ring.rad-.30){
      showHint('Step inside the ring of fire.')
      return
    }
    state.action=castNames[requested]
    state.elapsed=0
    triggered=false
    hint.hidden=true
    actionButton.disabled=true
    if(requested===0){
      audio.fire('kindle')
      setStage(1)
    }else audio.fire(state.action)
  }

  function finishAction(dt){
    if(!state.action)return
    state.elapsed+=dt
    if(state.action==='kindle' && !triggered && state.elapsed>.16){
      triggered=true
      const tip=hero.tip.getWorldPosition(target)
      ritual.burst(tip.x,tip.y,tip.z,'kindle')
    }else if(state.action==='sweep' && !triggered && state.elapsed>.56){
      triggered=true
      ritual.activateRing(state.x,state.z)
      setStage(2)
    }else if(state.action==='summon' && !triggered && state.elapsed>.24){
      triggered=true
      ritual.summon()
      ritual.burst(state.x,state.y+1.53,state.z,'summon')
    }
    if(state.elapsed>=durations[state.action]){
      if(state.action==='focus')setStage(3)
      if(state.action==='summon' && state.stage!==4)setStage(4)
      state.action=''
      state.elapsed=0
      actionButton.disabled=false
      if(queued){
        const next=queued
        queued=null
        cast(next)
      }
    }
  }
  function walk(dt){
    const turn=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
    orbit-=turn*dt*1.06
    const z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'))
    const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
    const mag=hypot(x,z)
    const pace=state.action==='sweep'?.33:state.action==='focus'?.31:state.action==='summon'?.42:1
    if(mag){
      const dx=(x*cos(orbit)+z*sin(orbit))/mag,dz=(z*cos(orbit)-x*sin(orbit))/mag
      const angle=Math.atan2(dx,dz)
      const delta=Math.atan2(sin(angle-facing),cos(angle-facing))
      facing+=delta*(1-exp(-dt*13))
      const stride=2.8*dt*pace
      let nextX=state.x+dx*stride,nextZ=state.z+dz*stride
      const boundary=hypot(nextX,nextZ*.85)
      if(boundary>26){nextX*=26/boundary;nextZ*=26/boundary}
      for(const ob of world.obstacles){
        const ox=nextX-ob.x,oz=nextZ-ob.z,r=ob.r+.29
        const q=ox*ox+oz*oz
        if(q<r*r && q>.0001){
          const scale=r/Math.sqrt(q)
          nextX=ob.x+ox*scale
          nextZ=ob.z+oz*scale
        }
      }
      const covered=hypot(nextX-state.x,nextZ-state.z)
      state.x=nextX
      state.z=nextZ
      stepStride+=covered
      if(stepStride>.43){
        stepStride=0
        side*=-1
        world.step(state.x,state.z,facing,side)
        ritual.step(state.x+cos(facing)*side*.15,state.y,state.z-sin(facing)*side*.15)
        audio.step()
      }
    }
    speed=T.MathUtils.lerp(speed,mag?pace:0,1-exp(-dt*13))
    gait+=dt*(7+speed*4.7)
    state.y=surface(state.x,state.z)
    hero.root.position.set(state.x,state.y-.032,state.z)
    hero.root.rotation.y=facing
    contact.position.set(state.x,state.y+.042,state.z)
    contact.rotation.z=-facing
    if(state.stage===2 && (!state.action||state.action==='sweep')){
      const beyond=hypot(state.x-ritual.ring.position.x,state.z-ritual.ring.position.z)>ritual.ring.rad-.30
      if(beyond!==outside){
        outside=beyond
        if(beyond)showHint('Step inside the ring of fire.',Infinity)
        else hint.hidden=true
      }
    }
  }
  function view(dt){
    const smooth=1-exp(-dt*7)
    follow.lerp(target.set(state.x,state.y,state.z),smooth)
    const range=6.45*mobileFactor
    let distance=range
    for(const ob of world.obstacles){
      const dx=ob.x-follow.x,dz=ob.z-follow.z
      const along=sin(orbit)*dx+cos(orbit)*dz
      if(along<=1.7 || along>=distance)continue
      const sideGap=cos(orbit)*dx-sin(orbit)*dz
      const pad=ob.r+.35
      if(Math.abs(sideGap)<pad)distance=Math.max(2.45,along-Math.sqrt(pad*pad-sideGap*sideGap))
    }
    eye.set(follow.x+sin(orbit)*distance,follow.y+2.95+(1-distance/range)*.18,follow.z+cos(orbit)*distance)
    camera.position.lerp(eye,1-exp(-dt*12))
    target.set(follow.x-sin(orbit)*2.76,follow.y+1.00,follow.z-cos(orbit)*2.76)
    camera.lookAt(target)
  }

  window.addEventListener('resize',resize)
  window.addEventListener('keydown',event=>{
    if(!controls.has(event.code)||event.altKey||event.ctrlKey||event.metaKey)return
    if(event.target instanceof HTMLButtonElement && (event.code==='Enter'||event.code==='Space'))return
    event.preventDefault()
    if(!event.repeat)audio.start()
    if(movement.includes(event.code))keys.add(event.code)
    else if(!event.repeat)cast(event.code)
  })
  window.addEventListener('keyup',event=>keys.delete(event.code))
  window.addEventListener('blur',()=>keys.clear())
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)keys.clear()
    last=performance.now()
  })
  actionButton.addEventListener('click',()=>{
    audio.start()
    cast(prompts[state.stage][3])
    actionButton.blur()
  })
  soundButton.addEventListener('click',()=>{audio.toggle();soundButton.blur()})

  resize()
  reset()
  camera.position.set(0,state.y+2.95,startZ+6.45*mobileFactor)
  function frame(stamp){
    requestAnimationFrame(frame)
    const realDt=(stamp-last)/1000
    last=stamp
    const dt=T.MathUtils.clamp(realDt,.001,.14)
    time+=dt
    if(!economy && time>3 && time<14 && resolution===1 && (window.devicePixelRatio>1 || renderer.domElement.width>1100)){
      slowTime=realDt>.035?slowTime+dt:Math.max(0,slowTime-dt*.65)
      if(slowTime>1.12){
        resolution=.82
        resize()
      }
    }
    walk(dt)
    finishAction(dt)
    view(dt)
    const elapsed=state.elapsed
    const aura=state.action==='focus'?sin(T.MathUtils.clamp(elapsed/1.65,0,1)*PI)**1.06*1.25:state.action==='summon'?Math.max(0,1-elapsed/1.38)*.49:0
    hero.pose(time,gait,speed,state.action,elapsed,aura)
    snow(time,state.x,state.z,renderer.domElement.height)
    ritual.update(dt,time,state,hero)
    if(!hint.hidden && time>hintTime)hint.hidden=true
    renderer.render(scene,camera)
  }
  frame(last)
}

const renderer=createRenderer()
if(renderer)play(renderer)
