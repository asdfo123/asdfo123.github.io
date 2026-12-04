import * as T from '../../_shared/three.module.js';
import {TAU, clamp, mix, smooth} from './materials.js';
import {ARENA, groundY, makeWorld} from './world.js';
import {makeActors, poseHero, poseBoss} from './actors.js';
import {makeEffects} from './effects.js';
import {makeSound} from './sound.js';

const DT=1/60;
const HMAX=100, BMAX=372, STAMINA=100;
const FOCUS_PIP=32, FOCUS_MAX=FOCUS_PIP*3;
const $=id=>document.getElementById(id);
const view=$('view');
const query=new URLSearchParams(location.search);
const debug=query.has('debug'), manual=debug && query.has('manual');

try {
  launch();
} catch(error) {
  $('fatal').hidden=false;
  console.error(error);
}

function launch() {
  const renderer=new T.WebGLRenderer({canvas:view,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(47,1,.12,150);
  const world=makeWorld(scene);
  const actors=makeActors(scene);
  const fx=makeEffects(scene);

  const sound=makeSound(muted=>{
    $('sound').setAttribute('aria-pressed',String(muted));
    $('sound').lastChild.textContent=muted ? ' Muted' : ' Sound';
  });

  const bindings={
    KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',
    KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',
    Space:'dodge',ShiftLeft:'dodge',ShiftRight:'dodge',
    KeyJ:'light',KeyK:'heavy',KeyF:'bind',KeyE:'heal'
  };
  const durations={dodge:.51,heavy:.89,bind:.58,heal:.69,hurt:.36};
  const lights=[.43,.47,.58];
  const patterns={
    sweep:{cue:'Sweeping arm',windup:.89,strike:.40,recover:.88,hit:.49,radius:4.45,arc:2.84,damage:19},
    reverse:{cue:'Returning sweep',windup:.76,strike:.38,recover:.85,hit:.47,radius:4.70,arc:2.95,damage:20},
    slam:{cue:'Earthbreaker',windup:1.27,strike:.34,recover:1.30,hit:.54,radius:5.05,damage:28},
    echo:{cue:'Echoing earthbreaker',windup:1.06,strike:1.06,recover:1.41,hit:.25,radius:4.55,damage:27},
    fracture:{cue:'Jade fracture',windup:1.07,strike:.37,recover:1.18,hit:.49,radius:13.8,width:2.88,damage:23}
  };

  const input={keys:new Set(),heldMouse:false,pending:new Map(),yaw:0,pitch:0,orbitAge:0};
  const state={time:0,ticks:0,end:'',endTime:0,pause:false,shake:0,kick:0,damage:0,
    result:false,cue:'',cueUntil:0,bannerUntil:0,accumulator:0};
  const stats={hits:0,evades:0,bossStrikes:0,heals:0,damage:0};
  let player,boss,bossBar,heroBar;
  const meters=Object.fromEntries(['hero-health','hero-stamina','hero-focus','boss-health'].map(id=>{
    const node=$(id);
    node.setAttribute('aria-valuemin','0');
    node.setAttribute('aria-valuemax',id==='boss-health' ? BMAX : id==='hero-focus' ? FOCUS_MAX : 100);
    return [id,{node,fill:node.querySelector('b'),ghost:node.querySelector('i'),last:-1}];
  }));

  const pos=new T.Vector3(), aim=new T.Vector3(), desiredCam=new T.Vector3(), desiredAim=new T.Vector3();
  const proj=new T.Vector3();
  let frameTime=0, snapCamera=true, visualYaw=0, cameraYaw=0;
  let viewW=1,viewH=1,frameAverage=16.7,frameCount=0;
  let quality=1, sinceQuality=0;

  function entity(x,z,yaw) {
    return {x,z,yaw,prevX:x,prevZ:z,prevYaw:yaw,prevY:groundY(x,z),vx:0,vz:0,speed:0,gait:0,dead:false,endTime:0};
  }
  function reset() {
    player=Object.assign(entity(.14,5.2,Math.PI),{
      hp:HMAX,stamina:STAMINA,focus:0,heals:3,action:null,combo:0,comboUntil:0,
      grace:0,regen:0,staminaWarn:0,fxStep:0,bindCD:0
    });
    boss=Object.assign(entity(-.34,-4.65,.05),{
      hp:BMAX,phase:1,mode:'idle',timer:0,duration:1.85,q:0,moveName:'sweep',
      beat:0,stagger:0,stun:0,fired:0,hit:0,telegraph:null,drift:1
    });
    Object.assign(state,{time:0,ticks:0,end:'',endTime:0,pause:false,shake:0,kick:0,
      damage:0,result:false,cue:'',cueUntil:0,bannerUntil:0,accumulator:0});
    Object.assign(stats,{hits:0,evades:0,bossStrikes:0,heals:0,damage:0});
    bossBar=BMAX;
    heroBar=HMAX;
    input.keys.clear();
    input.pending.clear();
    input.heldMouse=false;
    input.yaw=input.pitch=input.orbitAge=0;
    snapCamera=true;
    frameTime=0;
    cameraYaw=visualYaw=.145;
    $('end-layer').hidden=true;
    $('help-layer').hidden=true;
    $('help').setAttribute('aria-expanded','false');
    $('announcement').classList.remove('show');
    $('cue').classList.remove('show');
    $('boss-health').classList.remove('enraged');
    fx.clear();
    hud();
    view.focus({preventScroll:true});
  }

  function announce(message,duration=1.55) {
    $('announcement').textContent=message;
    $('announcement').classList.add('show');
    state.bannerUntil=state.time+duration;
  }
  function cue(message,duration=.91) {
    state.cue=message;
    state.cueUntil=state.time+duration;
  }

  function bar(id,value,max,ghost=value) {
    const m=meters[id], v=clamp(value/max), g=clamp(ghost/max);
    m.fill.style.transform='scaleX('+v.toFixed(4)+')';
    m.ghost.style.transform='scaleX('+g.toFixed(4)+')';
    const actual=Math.round(value);
    if(actual!==m.last) {
      m.last=actual;
      m.node.setAttribute('aria-valuenow',String(actual));
    }
  }
  function hud() {
    bar('hero-health',player.hp,HMAX,heroBar);
    bar('hero-stamina',player.stamina,STAMINA);
    bar('hero-focus',player.focus,FOCUS_MAX);
    bar('boss-health',boss.hp,BMAX,bossBar);
    $('hp-text').textContent=Math.ceil(player.hp)+' / 100';
    $('draught-count').textContent=player.heals;
    $('hero-stamina').classList.toggle('exhausted',player.staminaWarn>0);
    $('binding').classList.toggle('ready',player.focus>=FOCUS_PIP && player.bindCD<=0);
    [...$('focus-pips').children].forEach((pip,i)=>pip.classList.toggle('ready',player.focus>=(i+1)*FOCUS_PIP));
    $('boss-health').classList.toggle('enraged',boss.phase===2);
    $('damage').style.opacity=state.damage.toFixed(3);
    let label='';
    if(state.time<state.cueUntil) label=state.cue;
    else if(boss.mode==='windup' && !state.end) label=patterns[boss.moveName].cue;
    else if(boss.mode==='strike' && boss.moveName==='echo' && boss.fired===1 && !state.end) label='Second pulse';
    if($('cue').textContent!==label) $('cue').textContent=label;
    $('cue').classList.toggle('show',!!label);
    if(state.time>state.bannerUntil) $('announcement').classList.remove('show');
  }

  function showHelp(open) {
    if(state.end && open) return;
    state.pause=open;
    state.accumulator=0;
    input.keys.clear();
    input.pending.clear();
    input.heldMouse=false;
    $('help-layer').hidden=!open;
    $('help').setAttribute('aria-expanded',String(open));
    (open ? $('resume') : view).focus({preventScroll:true});
  }
  function queue(kind) {
    if(!state.pause && !state.end) input.pending.set(kind,state.time+.34);
  }
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyM' && !e.repeat) { sound.toggle(); return; }
    if(e.code==='Escape' && !e.repeat) { if(state.pause) showHelp(false); return; }
    if(e.code==='KeyR') {
      e.preventDefault();
      if(!e.repeat) {sound.start(); reset();}
      return;
    }
    const kind=bindings[e.code];
    if(!kind || state.pause || state.end || e.target instanceof HTMLButtonElement && e.code==='Space') return;
    e.preventDefault();
    if(e.repeat) return;
    sound.start();
    input.keys.add(e.code);
    if(!['forward','back','left','right'].includes(kind)) queue(kind);
  });
  window.addEventListener('keyup',e=>input.keys.delete(e.code));
  window.addEventListener('blur',()=>{
    input.keys.clear();input.pending.clear();input.heldMouse=false;
  });
  view.addEventListener('pointerdown',e=>{
    if(e.button!==0 && e.button!==2) return;
    e.preventDefault();
    view.focus({preventScroll:true});
    sound.start();
    input.heldMouse=e.button===0;
    queue(e.button===0?'light':'heavy');
  });
  window.addEventListener('pointerup',e=>{if(e.button===0) input.heldMouse=false;});
  view.addEventListener('pointermove',e=>{
    if(state.end || state.pause || e.pointerType==='touch') return;
    if(Math.abs(e.movementX)>170 || Math.abs(e.movementY)>160) return;
    input.yaw=clamp(input.yaw-e.movementX*.0044,-1.38,1.38);
    input.pitch=clamp(input.pitch+e.movementY*.0027,-.21,.57);
    input.orbitAge=0;
  });
  view.addEventListener('contextmenu',e=>e.preventDefault());
  $('sound').addEventListener('click',()=>sound.toggle());
  $('help').addEventListener('click',()=>showHelp(!state.pause));
  $('resume').addEventListener('click',()=>showHelp(false));
  $('retry').addEventListener('click',()=>{sound.start();reset();});

  function resize() {
    viewW=view.clientWidth;viewH=view.clientHeight;
    camera.aspect=viewW/Math.max(1,viewH);
    camera.fov=47+14*(1-smooth(.61,1.25,camera.aspect));
    camera.updateProjectionMatrix();
    const device=Math.min(1.75,window.devicePixelRatio||1);
    const budget=Math.min(device, 2250/viewW, 1450/viewH);
    renderer.setPixelRatio(Math.max(.7,budget*quality));
    renderer.setSize(viewW,viewH,false);
  }
  window.addEventListener('resize',resize);

  function angleDiff(a,b) {return ((b-a+Math.PI)%TAU+TAU)%TAU-Math.PI;}
  function turn(current,target,rate) {return current+angleDiff(current,target)*Math.min(1,rate*DT);}
  function direction(from,to) {return Math.atan2(to.x-from.x,to.z-from.z);}
  function distance(a,b) {return Math.hypot(a.x-b.x,a.z-b.z);}
  function axes() {
    let x=0,z=0;
    for(const code of input.keys) {
      switch(bindings[code]) {
        case 'forward': z-=1;break;
        case 'back': z+=1;break;
        case 'left': x-=1;break;
        case 'right': x+=1;break;
      }
    }
    x=Math.sign(x);z=Math.sign(z);
    const mag=Math.hypot(x,z);
    if(!mag) return {x:0,z:0,mag:0};
    const c=Math.cos(cameraYaw), s=Math.sin(cameraYaw);
    return {x:(c*x+s*z)/mag,z:(-s*x+c*z)/mag,mag:1};
  }

  function move(who,vx,vz,other,minDistance) {
    const startX=who.x,startZ=who.z;
    let x=who.x+vx*DT, z=who.z+vz*DT;
    const length=Math.hypot(x,z);
    const bound=who===player ? ARENA : ARENA-.75;
    if(length>bound) {x*=bound/length;z*=bound/length;}
    const radius=who===player ? .355 : .82;
    for(const o of world.obstacles) {
      const dx=x-o.x,dz=z-o.z,r=o.r+radius;
      if(Math.abs(dx)>r || Math.abs(dz)>r) continue;
      const d=Math.hypot(dx,dz);
      if(d<r && d>.0001) {x=o.x+dx*r/d;z=o.z+dz*r/d;}
    }
    const dx=x-other.x,dz=z-other.z;
    const d=Math.hypot(dx,dz);
    if(d<minDistance && d>.0001) {
      x=other.x+dx*minDistance/d;
      z=other.z+dz*minDistance/d;
    }
    who.x=x;who.z=z;
    who.speed=Math.hypot(x-startX,z-startZ)/DT;
  }

  function action(kind,travel) {
    const heavy=kind==='heavy', light=kind==='light';
    const cost={light:10,heavy:24,dodge:21,bind:0,heal:0}[kind];
    if(player.stamina<cost) {
      player.staminaWarn=.5;
      cue('Low stamina',.63);
      return false;
    }
    if(kind==='heal' && (!player.heals || player.hp>=HMAX)) {
      cue(player.heals?'Vitality full':'No draughts remaining',.67);
      return false;
    }
    if(kind==='bind' && (player.focus<FOCUS_PIP || player.bindCD>0 || distance(player,boss)>11.75)) {
      cue(player.focus<FOCUS_PIP?'Binding needs focus':player.bindCD>0?'Seal is recovering':'Warden is out of reach',.75);
      return false;
    }
    const combo=light && state.time<=player.comboUntil ? player.combo : 0;
    const charged=heavy && player.focus>=FOCUS_MAX;
    if(charged) player.focus=0;
    if(kind==='bind') {
      player.focus-=FOCUS_PIP;
      player.bindCD=3.7;
    }
    if(kind==='heal') player.heals--;
    player.stamina-=cost;
    if(cost) player.regen=kind==='dodge'?.36:.31;
    player.action={kind,t:0,q:0,combo,charged,duration:light ? lights[combo] : durations[kind],fired:false,
      dx:travel.mag ? travel.x : Math.sin(player.yaw+Math.PI),
      dz:travel.mag ? travel.z : Math.cos(player.yaw+Math.PI)};
    if(light) {
      player.combo=(combo+1)%3;
      player.comboUntil=state.time+.96;
    } else if(kind==='dodge' || heavy) {
      player.combo=0;player.comboUntil=0;
    }
    if(light || heavy) {
      player.yaw=direction(player,boss);
      sound.play('swing',heavy ? 1.42 : .81+combo*.11);
    }
    if(kind==='dodge') {
      sound.play('roll');
      fx.scatter('dust',player.x,groundY(player.x,player.z)+.06,player.z,5,.7,fx.colors.dirt);
    }
    return true;
  }

  function processInput(travel) {
    for(const [kind,expiry] of input.pending) if(expiry<state.time) input.pending.delete(kind);
    const current=player.action;
    if(current?.kind!=='dodge' && input.pending.has('dodge') &&
      (!current || (current.kind==='light' && current.q>.36) || (current.kind==='heavy' && current.q>.79))) {
      input.pending.delete('dodge');
      if(action('dodge',travel)) return;
    }
    if(current && !(current.kind==='light' && current.q>.72 && input.pending.has('light'))) return;
    for(const kind of ['heal','bind','heavy','light']) {
      if(!input.pending.has(kind) && !(kind==='light' && !current && input.heldMouse)) continue;
      input.pending.delete(kind);
      if(action(kind,travel)) return;
    }
  }

  function hurtBoss(amount,heavy,charge) {
    const d=distance(player,boss);
    if(boss.dead || d>(heavy ? 3.38 : 2.86)) return false;
    const opening=boss.mode==='recover' || boss.mode==='stunned';
    const damage=amount*(opening ? 1.17 : boss.mode==='windup' ? .88 : 1);
    boss.hp=Math.max(0,boss.hp-damage);
    boss.hit=1;
    boss.stagger+=damage*(heavy ? 1.34 : 1.0);
    stats.hits++;
    if(!charge) player.focus=Math.min(FOCUS_MAX,player.focus+(heavy ? 23 : 13));
    const toward=direction(boss,player), contact=Math.max(.91,d*.36);
    const side=(player.action.combo===1 ? -1 : 1)*(heavy ? .27 : .32);
    const x=boss.x+Math.sin(toward)*contact+Math.cos(toward)*side;
    const z=boss.z+Math.cos(toward)*contact-Math.sin(toward)*side;
    const y=groundY(x,z)+(heavy ? 1.58 : 1.32)+(player.action.combo??0)*.23;
    fx.strike(x,y,z,heavy,charge);
    if(heavy) fx.ring(boss.x,boss.z,3.4,charge ? fx.colors.cool : fx.colors.warm,.39);
    sound.play('hit',heavy ? 1.57 : 1);
    state.shake=Math.max(state.shake,heavy ? .204 : .097);
    state.kick=Math.max(state.kick,heavy ? .19 : .11);
    if(charge) cue('Empowered strike',.92);
    if(boss.hp<=0) finish('win');
    else if(boss.phase===1 && boss.hp<=BMAX*.5) enrage();
    else if((boss.stagger>=81 || charge) && boss.mode!=='stunned') {
      boss.stagger=0;
      bossMode('stunned',charge?1.47:1.13);
      cue('Warden staggered',1);
    }
    return true;
  }

  function updatePlayer() {
    if(player.grace>0) player.grace-=DT;
    if(player.bindCD>0) player.bindCD-=DT;
    if(player.staminaWarn>0) player.staminaWarn-=DT;
    if(player.regen>0) player.regen-=DT;
    else player.stamina=Math.min(STAMINA,player.stamina+33*DT);
    const travel=axes();
    processInput(travel);
    const a=player.action;
    const facing=direction(player,boss);
    let vx=travel.x*5.45,vz=travel.z*5.45;
    if(a) {
      a.t+=DT;
      a.q=clamp(a.t/a.duration);
      if(a.kind==='dodge') {
        const accel=10.77*(1-smooth(.42,.99,a.q));
        vx=a.dx*accel;vz=a.dz*accel;
        player.yaw=turn(player.yaw,Math.atan2(a.dx,a.dz),29);
      } else if(a.kind==='light' || a.kind==='heavy') {
        const h=a.kind==='heavy', snap=h ? .655 : [.37,.37,.43][a.combo];
        player.yaw=turn(player.yaw,facing,36);
        const lunge=(h ? 4.6 : 4.15)*(1-smooth(.25,.7,a.q))*
          smooth(.03,.19,a.q)*smooth(1.47,2.36,distance(player,boss));
        vx=vx*.13+Math.sin(player.yaw)*lunge;
        vz=vz*.13+Math.cos(player.yaw)*lunge;
        if(a.q>=snap && !a.fired) {
          a.fired=true;
          const damage=h ? (a.charged ? 67 : 36) : [14,17,24][a.combo];
          hurtBoss(damage,h,a.charged);
        }
      } else {
        vx*=.135;vz*=.135;
        player.yaw=turn(player.yaw,facing,16);
        if(!a.fired && a.q>=.44) {
          a.fired=true;
          if(a.kind==='bind') {
            boss.stagger=0;
            bossMode('stunned',2.35);
            fx.ring(boss.x,boss.z,3.68,fx.colors.cool,.66);
            fx.flash(boss.x,groundY(boss.x,boss.z)+2.56,boss.z,5.3,fx.colors.cool,.48);
            fx.scatter('spark',boss.x,groundY(boss.x,boss.z)+1.85,boss.z,61,.95,fx.colors.cool);
            cue('Warden bound',1.3);
            sound.play('bind');
          }
          if(a.kind==='heal') {
            player.hp=Math.min(HMAX,player.hp+39);
            heroBar=player.hp;
            stats.heals++;
            fx.flash(player.x,groundY(player.x,player.z)+.95,player.z,2.55,fx.colors.cyan,.48);
            fx.scatter('spark',player.x,groundY(player.x,player.z)+.51,player.z,27,.58,fx.colors.cyan);
            cue('Vitality restored',.96);
            sound.play('heal');
          }
        }
      }
      if(a.t>=a.duration) player.action=null;
    } else {
      player.yaw=turn(player.yaw,facing,14);
    }
    player.vx=mix(player.vx,vx,1-Math.exp(-DT*(a?.kind==='dodge' ? 33 : 22)));
    player.vz=mix(player.vz,vz,1-Math.exp(-DT*(a?.kind==='dodge' ? 33 : 22)));
    move(player,player.vx,player.vz,boss,1.45);
    player.gait+=player.speed*DT*2.63;
    player.fxStep+=player.speed*DT;
    if(player.fxStep>.99 && player.speed>2.8 && !a) {
      player.fxStep=0;
      sound.play('step',.72);
      fx.scatter('dust',player.x,groundY(player.x,player.z)+.023,player.z,2,.38,fx.colors.dirt);
    }
  }

  function bossMode(mode,duration) {
    boss.mode=mode;boss.timer=0;boss.duration=duration;boss.q=0;
    if(mode!=='windup' && mode!=='strike') boss.telegraph=null;
  }

  function beginAttack(moveName) {
    const spec=patterns[moveName];
    boss.moveName=moveName;boss.fired=0;
    bossMode('windup',spec.windup*(boss.phase===2 && moveName!=='echo' ? .85 : 1));
    boss.telegraph={x:boss.x,z:boss.z,yaw:boss.yaw,radius:spec.radius,width:spec.width,arc:spec.arc};
    sound.play('wind');
  }

  function enrage() {
    boss.phase=2;
    boss.stagger=0;
    boss.moveName='echo';
    bossMode('stunned',1.6);
    boss.beat=0;
    announce('The shrine awakens',2.15);
    fx.ring(boss.x,boss.z,5.6,fx.colors.cool,.73);
    fx.flash(boss.x,groundY(boss.x,boss.z)+3.4,boss.z,7.1,fx.colors.warm,.56);
    fx.scatter('spark',boss.x,groundY(boss.x,boss.z)+2.05,boss.z,103,1.25,fx.colors.warm);
    sound.play('phase');
  }

  function inMark(mark) {
    const dx=player.x-mark.x,dz=player.z-mark.z,d=Math.hypot(dx,dz);
    if(mark.width) {
      const cos=Math.cos(mark.yaw),sin=Math.sin(mark.yaw);
      const ahead=dx*sin+dz*cos,lateral=dx*cos-dz*sin;
      return ahead>=-.2 && ahead<mark.radius+.15 && Math.abs(lateral)<mark.width*.5+.1;
    }
    if(d>mark.radius+.12 || d<(mark.inner??0)-.15) return false;
    return !mark.arc || Math.abs(angleDiff(mark.yaw,Math.atan2(dx,dz)))<mark.arc*.5+.055;
  }

  function hurtPlayer(damage) {
    if(player.grace>0 || player.dead || state.end) return;
    const a=player.action;
    if(a?.kind==='dodge' && a.q>=.07 && a.q<=.71) {
      player.focus=Math.min(FOCUS_MAX,player.focus+26);
      player.grace=.14;
      stats.evades++;
      cue('Perfect dodge',1.07);
      sound.play('evade');
      fx.flash(player.x,groundY(player.x,player.z)+.62,player.z,2.1,fx.colors.cool,.22);
      return;
    }
    player.hp=Math.max(0,player.hp-damage);
    stats.damage+=damage;
    const yaw=direction(boss,player);
    player.vx=Math.sin(yaw)*6.2;
    player.vz=Math.cos(yaw)*6.2;
    player.grace=.68;
    player.action={kind:'hurt',duration:durations.hurt,q:0,t:0,fired:true};
    state.shake=Math.max(state.shake,.33);
    state.kick=.26;
    state.damage=.97;
    fx.strike(player.x,groundY(player.x,player.z)+.83,player.z,false,false);
    sound.play('hurt');
    if(player.hp<=0) finish('loss');
  }

  function secondPulse() {
    return {...boss.telegraph,inner:2.2,radius:7.25};
  }

  function executeAttack(spec,echo) {
    const mark=echo?secondPulse():boss.telegraph;
    const {x,z}=mark;
    boss.fired++;
    stats.bossStrikes++;
    if(inMark(mark)) hurtPlayer(Math.round(spec.damage*(boss.phase===2?1.12:1)));
    const d=distance({x,z},player);
    if(boss.moveName==='sweep' || boss.moveName==='reverse') {
      const nx=x+Math.sin(mark.yaw)*1.95,nz=z+Math.cos(mark.yaw)*1.95;
      fx.scatter('dust',nx,groundY(nx,nz)+.11,nz,21,1.06,fx.colors.ochre);
      fx.scatter('spark',nx,groundY(nx,nz)+.72,nz,32,.91,fx.colors.warm);
      sound.play('sweep');
    } else if(boss.moveName==='fracture') {
      for(let i=1;i<=8;i++) {
        const r=i*1.58, px=x+Math.sin(mark.yaw)*r,pz=z+Math.cos(mark.yaw)*r;
        fx.scatter('spark',px,groundY(px,pz)+.16,pz,12,.93,fx.colors.warm);
        fx.scatter('dust',px,groundY(px,pz)+.1,pz,6,.88,fx.colors.dirt);
        if(i%2) fx.flash(px,groundY(px,pz)+.52,pz,3.05,fx.colors.warm,.22+i*.024);
      }
      sound.play('slam');
    } else {
      fx.stomp(x,z,mark.radius,echo||boss.phase===2);
      sound.play('slam');
    }
    state.shake=Math.max(state.shake,clamp(.29-d*.015,.058,.29));
    state.kick=Math.max(state.kick,.12);
  }

  function updateBoss() {
    const toward=direction(boss,player), d=distance(player,boss);
    boss.timer+=DT;
    boss.q=clamp(boss.timer/boss.duration);
    boss.hit=Math.max(0,boss.hit-DT*4.15);
    boss.stagger=Math.max(0,boss.stagger-DT*(boss.mode==='stunned'?33:6.5));
    let vx=0,vz=0;
    if(boss.mode==='idle') {
      boss.yaw=turn(boss.yaw,toward,6);
      if(boss.q>=1) bossMode('approach',1.45);
    } else if(boss.mode==='approach') {
      boss.yaw=turn(boss.yaw,toward,6.5);
      const close=d<5.09, interval=boss.timer>(boss.beat===0?2.35:2.95);
      if(close || (interval && d<13.4)) {
        const sequence=boss.phase===1?['sweep','slam','reverse','fracture','slam']:['echo','reverse','fracture','echo','sweep'];
        const kind=(!close && boss.beat%2===1) || d>8.0 ? 'fracture' : sequence[boss.beat%sequence.length];
        boss.beat++;
        beginAttack(kind);
      } else {
        let moveYaw=toward;
        const ahead={x:boss.x+Math.sin(toward)*2.5,z:boss.z+Math.cos(toward)*2.5};
        for(const obstacle of world.obstacles) {
          if(distance(ahead,obstacle)<obstacle.r+.91 && distance(boss,obstacle)<obstacle.r+3.0) {
            const off=angleDiff(toward,direction(boss,obstacle));
            moveYaw+=off<0 ? .78 : -.78;
            break;
          }
        }
        const speed=boss.phase===2?3.44:2.92;
        vx=Math.sin(moveYaw)*speed;vz=Math.cos(moveYaw)*speed;
      }
    } else if(boss.mode==='windup') {
      const spec=patterns[boss.moveName];
      if(boss.q<.53) {
        boss.yaw=turn(boss.yaw,toward,8.3);
        if(spec.arc && d>2.7) {
          vx=Math.sin(boss.yaw)*1.45;
          vz=Math.cos(boss.yaw)*1.45;
        }
      }
      if(boss.q>=1) {
        boss.telegraph={...boss.telegraph,x:boss.x,z:boss.z,yaw:boss.yaw};
        bossMode('strike',spec.strike);
      }
    } else if(boss.mode==='strike') {
      const spec=patterns[boss.moveName];
      if(boss.q>=spec.hit && boss.fired===0) executeAttack(spec,false);
      if(boss.moveName==='echo' && boss.q>=.79 && boss.fired===1) executeAttack(spec,true);
      if(!state.end && boss.q>=1) bossMode('recover',spec.recover);
    } else if(boss.mode==='recover' || boss.mode==='stunned') {
      if(boss.mode==='recover' && boss.q>.54) boss.yaw=turn(boss.yaw,toward,3.4);
      if(boss.q>=1) bossMode('approach',1.45);
    }
    boss.vx=mix(boss.vx,vx,1-Math.exp(-DT*13));
    boss.vz=mix(boss.vz,vz,1-Math.exp(-DT*13));
    move(boss,boss.vx,boss.vz,player,1.45);
    boss.gait+=boss.speed*DT*1.79;
    if(boss.mode==='windup') {
      if(boss.moveName==='fracture' && boss.q>.36 && state.ticks%5===0) {
        const px=boss.x+Math.sin(boss.yaw)*.81,pz=boss.z+Math.cos(boss.yaw)*.81;
        const y=groundY(px,pz)+3.42+boss.q*.36;
        fx.scatter('spark',px,y,pz,7,.44,fx.colors.warm);
        fx.flash(px,y,pz,1.24+boss.q*1.31,fx.colors.warm,.14);
      }
      boss.telegraph.x=boss.x;boss.telegraph.z=boss.z;
      boss.telegraph.yaw=boss.yaw;
    }
    if(boss.mode==='approach' && ((boss.gait%Math.PI)<boss.speed*DT*1.79)) {
      sound.play('step',2.05);
      fx.scatter('dust',boss.x,groundY(boss.x,boss.z)+.065,boss.z,6,.55,fx.colors.dirt);
    }
  }

  function finish(outcome) {
    if(state.end) return;
    state.end=outcome;
    state.endTime=0;
    player.dead=outcome==='loss';
    boss.dead=outcome==='win';
    input.pending.clear();input.keys.clear();input.heldMouse=false;
    fx.warning.hide();
    if(outcome==='win') {
      fx.stomp(boss.x,boss.z,5.6,true);
      state.shake=.46;
    }
    sound.play(outcome);
  }
  function showResult() {
    state.result=true;
    const won=state.end==='win';
    $('end-kicker').textContent=won?'THE FORGOTTEN SHRINE':'THE HOLLOW WARDEN';
    $('end-title').textContent=won?'Warden felled':'Pilgrim fallen';
    $('end-note').textContent=won?'The forgotten shrine is quiet again.':'Watch for the Warden’s windup, then strike as it recovers.';
    $('end-summary').textContent=Math.round(state.time-state.endTime)+'s  ·  '+stats.hits+' strikes  ·  '+stats.evades+' perfect dodges';
    $('end-layer').hidden=false;
    $('retry').focus({preventScroll:true});
  }

  function snapshot(who) {
    who.prevX=who.x;who.prevZ=who.z;who.prevYaw=who.yaw;who.prevY=groundY(who.x,who.z);
  }
  function tick() {
    state.time+=DT;state.ticks++;
    snapshot(player);snapshot(boss);
    input.orbitAge+=DT;
    if(input.orbitAge>3.4) input.yaw*=Math.exp(-DT*.29);
    if(input.orbitAge>4.8) input.pitch*=Math.exp(-DT*.26);
    cameraYaw=turn(cameraYaw,direction(boss,player)+input.yaw+.075,11);
    state.shake*=Math.exp(-DT*8.6);
    state.kick*=Math.exp(-DT*6.6);
    state.damage*=Math.exp(-DT*3.7);
    if(!state.end) {
      updatePlayer();
      if(!state.end) updateBoss();
    } else {
      state.endTime+=DT;
      player.endTime=boss.endTime=state.endTime;
      player.speed*=.86;boss.speed*=.84;
      if(player.action) {
        player.action.q=clamp(player.action.q+DT/player.action.duration);
        if(player.action.q>=1) player.action=null;
      }
      if(!state.result && state.endTime>(state.end==='win'?1.68:1.10)) showResult();
    }
    bossBar=Math.max(boss.hp,bossBar-DT*39);
    heroBar=Math.max(player.hp,heroBar-DT*45);
    fx.tick(DT);
  }

  function advance(elapsed) {
    if(state.pause) return 0;
    state.accumulator+=Math.min(.25,Math.max(0,elapsed));
    while(state.accumulator+1e-9>=DT) {
      tick();
      state.accumulator=Math.max(0,state.accumulator-DT);
    }
    return state.accumulator/DT;
  }

  function place(who,object,alpha) {
    const x=mix(who.prevX,who.x,alpha),z=mix(who.prevZ,who.z,alpha);
    object.position.set(x,mix(who.prevY,groundY(who.x,who.z),alpha),z);
    object.rotation.y=who.prevYaw+angleDiff(who.prevYaw,who.yaw)*alpha;
  }

  function render(alpha,dt) {
    place(player,actors.hero.root,alpha);
    place(boss,actors.boss.root,alpha);
    const a=actors.hero.root.position, b=actors.boss.root.position;
    const time=state.time-DT+alpha*DT;
    const separation=distance(a,b);
    const damping=1-Math.exp(-dt*12);
    visualYaw=snapCamera ? cameraYaw : visualYaw+angleDiff(visualYaw,cameraYaw)*damping;
    const distanceCam=6.32+1.10*(1-smooth(1.6,6.6,separation))+state.kick+
      .72*smooth(0,1.7,state.endTime);
    const height=2.83+input.pitch*3.6+.42*(1-smooth(2.0,7.1,separation));
    const offset=.77;
    const side=Math.cos(visualYaw),front=Math.sin(visualYaw);
    desiredCam.set(a.x+front*distanceCam+side*offset,a.y+height,a.z+side*distanceCam-front*offset);
    const relative=Math.min(.415,3.65/Math.max(1,separation));
    desiredAim.set(mix(a.x,b.x,relative),a.y+1.62+.70*(1-smooth(1.5,8.0,separation))+input.pitch*.38,
      mix(a.z,b.z,relative));
    for(const obstacle of world.obstacles) {
      const dx=desiredCam.x-obstacle.x,dz=desiredCam.z-obstacle.z;
      const r=obstacle.r+.42;
      if(Math.abs(dx)>r || Math.abs(dz)>r || Math.hypot(dx,dz)>r) continue;
      desiredCam.lerp(a,.18);
      desiredCam.y=a.y+height+.18;
    }
    desiredCam.y=Math.max(desiredCam.y,groundY(desiredCam.x,desiredCam.z)+.92);
    if(snapCamera) {
      pos.copy(desiredCam);aim.copy(desiredAim);
      snapCamera=false;
    } else {
      pos.lerp(desiredCam,damping);
      aim.lerp(desiredAim,1-Math.exp(-dt*14));
    }
    camera.position.copy(pos);
    camera.position.x+=state.shake*Math.sin(time*78.6)*.49;
    camera.position.y+=state.shake*Math.sin(time*62.1)*.42;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    poseHero(actors.hero,player,time);
    poseBoss(actors.boss,boss,time);
    fx.contactHero(a.x,a.z,player.action?.kind==='dodge'?.36:.52);
    fx.contactBoss(b.x,b.z,boss.dead?.24:.57);
    const attack=player.action;
    const active=attack?.kind==='light' && attack.q>.19 && attack.q<.77 ||
      attack?.kind==='heavy' && attack.q>.43 && attack.q<.88;
    fx.trail.update(time,active,actors.hero.tip,actors.hero.heel,attack?.kind==='heavy',dt);
    if(boss.telegraph && !state.end) {
      if(boss.mode==='windup') fx.warning.draw(boss.telegraph,boss.q,.78);
      else if(boss.moveName==='echo' && boss.fired===1) fx.warning.draw(secondPulse(),clamp((boss.q-.25)/.53),.95);
      else fx.warning.draw(boss.telegraph,1,.82*(1-boss.q));
    } else fx.warning.hide();
    fx.render(camera,time);
    world.update(time,camera);
    proj.set(b.x,b.y+3.02,b.z).project(camera);
    $('target').style.transform='translate('+(viewW*(proj.x*.5+.5)-6).toFixed(1)+'px,'+
      (viewH*(.5-proj.y*.5)-6).toFixed(1)+'px)';
    $('target').style.opacity=state.end || Math.abs(proj.x)>1 || Math.abs(proj.y)>1 ? '0' : '.76';
    hud();
    renderer.render(scene,camera);
  }

  function frame(timestamp) {
    const delta=frameTime ? (timestamp-frameTime)/1000 : DT;
    frameTime=timestamp;
    frameAverage=mix(frameAverage,Math.min(.24,delta)*1000,.08);
    const alpha=advance(delta);
    render(alpha,clamp(delta,1/240,.095));
    frameCount++;
    sinceQuality+=delta;
    if(frameCount>12 && sinceQuality>1.8 && !debug) {
      sinceQuality=0;
      const minimum=frameAverage>92 ? .66 : .80;
      if(frameAverage>39 && quality>minimum) {
        quality=Math.max(minimum,quality-(frameAverage>92 ? .14 : .075));
        resize();
      }
    }
    requestAnimationFrame(frame);
  }

  reset();
  resize();
  render(1,DT);
  if(debug) {
    const read=()=>({
      dt:DT,ticks:state.ticks,time:state.time,end:state.end,paused:state.pause,
      player:{x:player.x,z:player.z,yaw:player.yaw,hp:player.hp,stamina:player.stamina,
        focus:player.focus,heals:player.heals,action:player.action?.kind??null,q:player.action?.q??0},
      boss:{x:boss.x,z:boss.z,yaw:boss.yaw,hp:boss.hp,mode:boss.mode,attack:boss.moveName,q:boss.q,phase:boss.phase,fired:boss.fired},
      camera:{x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:visualYaw},
      stats:{...stats},render:{...renderer.info.render},frameAverage,resolution:[view.width,view.height]
    });
    window.gloamwood=Object.freeze({
      read,
      ...(manual?{advance(seconds,rate=60,draw=true) {
        const count=Math.ceil(seconds*rate);
        for(let i=0;i<count;i++) advance(Math.min(1/rate,seconds-i/rate));
        if(draw) render(state.accumulator/DT,Math.min(.081,Math.max(DT,seconds)));
        return read();
      }}:{})
    });
  }
  if(!manual) requestAnimationFrame(frame);
}
