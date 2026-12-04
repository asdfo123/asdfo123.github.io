import { MathUtils, Vector3 } from '../../_shared/three.module.js';

export const STEP = 1/60;
export const LIMIT = 66;
export const COURSE = [
  {x:-2, y:133, z:125, r:16, name:'Alder Approach'},
  {x:6, y:109, z:-17, r:16, name:'Glass Mile'},
  {x:-4, y:120, z:-153, r:17, name:'Meridian Rise'},
  {x:7, y:81, z:-297, r:16, name:'Switchback'},
  {x:-6, y:102, z:-465, r:17, name:'Avenue Lift'},
  {x:1, y:73, z:-639, r:17, name:'Northbank Spire'}
];
const clamp = MathUtils.clamp;
const vec = (x=0,y=0,z=0) => new Vector3(x,y,z);

export class FixedClock {
  constructor(){this.remaining=0;}
  advance(seconds, step){
    this.remaining+=Math.min(.25,Math.max(0,seconds));
    while(this.remaining+1e-9>=STEP){
      step();
      this.remaining-=STEP;
    }
    return clamp(this.remaining/STEP,0,1);
  }
}

export class Flight {
  constructor(city, signal) {
    this.city=city;
    this.signal=signal;
    this.p=vec();this.prev=vec();this.v=vec();
    this.radial=vec();this.forward=vec();
    this.normal=vec();this.anchor=vec();this.candidate=vec();
    this.reset();
  }

  reset(live=false) {
    this.p.set(-1.5,151,260);
    this.prev.copy(this.p);
    this.v.set(0,-9,-34);
    this.heading=0;this.bank=0;
    this.tick=0;this.index=0;
    this.mode='GLIDING';this.phase=live?'flight':'ready';
    this.integrity=3;this.immunity=0;
    this.rope=0;this.tetherTicks=0;this.latch=false;
    this.best=0;this.splits=[];
    this.reason='';
  }

  finish(phase, reason) {
    this.phase=phase;
    this.reason=reason;
    this.rope=0;
    this.signal(phase);
  }

  findAnchor() {
    const p=this.p;
    const fx=Math.sin(this.heading),fz=-Math.cos(this.heading);
    let best=Infinity;
    for(const b of this.city.anchors){
      const dx=b.x-p.x,dz=b.z-p.z;
      if(Math.abs(dx)>104||Math.abs(dz)>126||b.y<p.y-9)continue;
      const ahead=dx*fx+dz*fz;
      if(ahead<12||ahead>104)continue;
      const x=b.x+clamp(p.x-b.x,-b.w*.46,b.w*.46);
      const z=b.z+clamp(p.z-b.z,-b.d*.46,b.d*.46);
      const y=b.y+.72;
      const distance=Math.hypot(x-p.x,y-p.y,z-p.z);
      if(distance<17||distance>124)continue;
      const score=Math.abs(ahead-42)*.76+distance*.27+Math.abs(y-p.y-24)*.56;
      if(score<best) {
        best=score;
        this.candidate.set(x,y,z);
      }
    }
    return best<Infinity;
  }

  ropeInput(input){
    if (!input.swing) {
      this.latch=false;
      if(this.rope)this.release();
      return;
    }
    if(this.rope) {
      if(this.tetherTicks>199)this.release();
      return;
    }
    if(this.latch||!this.findAnchor())return;
    this.anchor.copy(this.candidate);
    this.latch=true;
    this.tetherTicks=0;
    this.rope=this.anchor.distanceTo(this.p);
    this.v.y=Math.max(this.v.y+4.2,-10);
    this.signal('attach');
  }

  release(){
    this.rope=0;
    const direction=Math.atan2(this.v.x,-this.v.z);
    const turn=MathUtils.euclideanModulo(direction-this.heading+Math.PI,Math.PI*2)-Math.PI;
    this.heading+=turn*.72;
    this.signal('release');
  }

  travel(input){
    const current=Math.hypot(this.v.x,this.v.z);
    const bankTarget=input.steer;
    this.bank=MathUtils.damp(this.bank,bankTarget,5.5,STEP);
    this.heading+=this.bank*MathUtils.lerp(1.07,.67,clamp(current/68,0,1))*STEP;
    this.heading=MathUtils.euclideanModulo(this.heading+Math.PI,Math.PI*2)-Math.PI;
    this.forward.set(Math.sin(this.heading),0,-Math.cos(this.heading));
    const dive=input.dive, flare=!dive&&input.flare, pitch=!dive&&!flare&&input.pitch;
    const mode=this.rope?'TETHERED':dive?'DIVING':flare?'FLARING':pitch?'PITCHING':'GLIDING';
    if(mode!==this.mode && [mode,this.mode].includes('DIVING'))this.signal(mode==='DIVING'?'dive':'wings');
    this.mode=mode;
    const drag=flare ? .85 : dive ? .61 : .48;
    const targetSpeed=flare?27:dive?66:pitch?49:37;
    const speed=MathUtils.damp(current,targetSpeed,drag,STEP);
    if(this.rope) {
      this.tetherTicks++;
      this.v.x+=this.forward.x*(17+input.pitch*7)*STEP;
      this.v.z+=this.forward.z*(17+input.pitch*7)*STEP;
      this.v.y-=21.8*STEP;
      this.rope=Math.max(this.rope-(input.flare?9.8:4.1)*STEP,16);
    } else {
      const sink=dive?-43:pitch?-22:flare?12.5+clamp((current-27)*.48,0,13):-5.9+clamp((current-37)*.25,-2.4,4.8);
      this.v.y=MathUtils.damp(this.v.y,sink,dive?1.62:flare?1.86:1.19,STEP);
      this.v.x=MathUtils.damp(this.v.x,this.forward.x*speed,7.8,STEP);
      this.v.z=MathUtils.damp(this.v.z,this.forward.z*speed,7.8,STEP);
      // Preserve the longitudinal speed update after applying lateral steering.
      const h=Math.hypot(this.v.x,this.v.z);
      if(h>.01){this.v.x*=speed/h;this.v.z*=speed/h;}
    }
    if(this.v.lengthSq()>78*78)this.v.setLength(78);
    this.p.addScaledVector(this.v,STEP);
    if(this.rope) {
      this.radial.subVectors(this.p,this.anchor);
      const distance=this.radial.length();
      if(distance>this.rope) {
        this.radial.multiplyScalar(1/distance);
        this.p.addScaledVector(this.radial,this.rope-distance);
        const radialSpeed=this.v.dot(this.radial);
        if(radialSpeed>0)this.v.addScaledVector(this.radial,-radialSpeed);
      }
    }
  }

  collide() {
    const p=this.p, a=this.prev;
    let hit=1, axis=-1, sign=0;
    const padding=.62;
    for(const b of this.city.collisions){
      if(Math.abs(p.x-b.x)>b.w/2+2.2||Math.abs(p.z-b.z)>b.d/2+2.2)continue;
      if (p.y>b.h+2.2&&a.y>b.h+2.2 || p.y<b.y-2.2&&a.y<b.y-2.2) continue;
      const lows=[b.x-b.w/2-padding, Math.max(0,b.y-3.17)-padding, b.z-b.d/2-padding];
      const highs=[b.x+b.w/2+padding,b.h+padding,b.z+b.d/2+padding];
      let start=0,end=hit,side=-1,sideSign=0;
      for(let j=0;j<3;j++){
        const from=a.getComponent(j), to=p.getComponent(j), delta=to-from;
        if (Math.abs(delta)<.000001) {
          if (from<lows[j]||from>highs[j]) {end=-1;break;}
          continue;
        }
        const inv=1/delta;
        const first=((delta>0 ? lows[j] : highs[j])-from)*inv;
        const last=((delta>0 ? highs[j] : lows[j])-from)*inv;
        if(first>start){start=first;side=j;sideSign=delta>0?-1:1;}
        end=Math.min(end,last);
        if(start>end)break;
      }
      if(side!==-1&&start<=end&&start<hit){
        axis=side;sign=sideSign;hit=start;
      }
    }
    if(axis===-1)return;
    this.p.lerpVectors(a,p,hit);
    this.p.setComponent(axis,this.p.getComponent(axis)+.07*sign);
    this.normal.set(0,0,0).setComponent(axis,sign);
    const impact=this.v.dot(this.normal);
    this.v.addScaledVector(this.normal,-impact*1.42);
    this.v.y=Math.max(this.v.y,axis===1&&sign===1?8.4:4.2);
    this.rope=0;
    const soft=axis===1&&sign===1&&Math.abs(impact)<10.2;
    if(this.immunity===0 && !soft){
      this.integrity--;
      this.immunity=52;
      this.signal('impact');
      if(this.integrity<=0)this.finish('lost','Suit integrity depleted');
    }
    if(axis!==1){
      // Slide toward the street as the player regains full control.
      const newHeading=Math.atan2(this.v.x,-this.v.z);
      const delta=MathUtils.euclideanModulo(newHeading-this.heading+Math.PI,Math.PI*2)-Math.PI;
      this.heading+=delta*.81;
    }
  }

  gate() {
    const g=COURSE[this.index], a=this.prev, p=this.p;
    const crossed=(a.z-g.z)*(p.z-g.z)<=0;
    const f = crossed && a.z!==p.z ? (g.z-a.z)/(p.z-a.z) : 1;
    if(!crossed && Math.abs(p.z-g.z)>2.5)return;
    const x=MathUtils.lerp(a.x,p.x,f)-g.x,y=MathUtils.lerp(a.y,p.y,f)-g.y;
    if(x*x+y*y>g.r*g.r)return;
    this.splits.push(this.tick*STEP);
    this.index++;
    this.signal('gate');
    if(this.index===COURSE.length)this.finish('won','All relay gates cleared');
  }

  update(input){
    if(this.phase!=='flight')return;
    this.prev.copy(this.p);
    this.tick++;
    this.immunity=Math.max(0,this.immunity-1);
    this.ropeInput(input);
    this.travel(input);
    this.collide();
    this.best=Math.max(this.best,this.v.length());
    if(this.phase!=='flight')return;
    const b=this.city.bounds;
    if(this.p.y<2.15){
      const inHarbor=this.p.x<b.minX||this.p.x>b.maxX||this.p.z<b.minZ||this.p.z>b.maxZ;
      this.finish('lost',inHarbor?'Harbor impact':'Street impact');
      return;
    }
    this.gate();
    if(this.phase==='flight'&&this.tick>=LIMIT/STEP)this.finish('lost','Relay window expired');
  }
}
