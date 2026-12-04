import {start,gates,gateRadius,clamp,mix} from './course.js';
const HZ=1/60;
export {HZ};
export class Flight {
  constructor(buildings,event=()=>{}) {this.buildings=buildings;this.event=event;this.reset();}
  reset(live=false) {
    this.state=live?'running':'ready';this.time=0;this.timeTicks=0;this.tick=0;this.gate=0;this.perfect=0;this.faults=0;
    this.pos={...start};this.prev={...start};this.vx=0;this.vy=-1.5;this.vz=-30;this.speed=30;this.bank=0;
    this.pitch=-.04;this.yaw=0;this.web=null;this.side=1;this.swingBlend=0;
    this.webCooldown=0;this.immune=0;this.chain=0;this.kick=0;this.flash=0;this.resumeState=null;
  }
  begin(){if(this.state==='ready'){this.state='running';this.event('start');}}
  pause(){if(this.state==='running'||this.state==='ready'){this.resumeState=this.state;this.state='paused';}}
  resume(){if(this.state==='paused'){this.state=this.resumeState||'running';this.resumeState=null;}}
  anchor(direction) {
    const p=this.pos;let found=null,best=Infinity;
    for(const b of this.buildings){
      const side=Math.sign(b.x-p.x)||1;
      const ax=b.x-side*(b.w*.5+.07);
      const z=clamp(p.z-78,b.z-b.d*.45,b.z+b.d*.45), ahead=p.z-z;
      if(ahead<24||ahead>190||b.h<p.y+25||Math.abs(ax-p.x)>153)continue;
      const y=Math.min(b.h-1.6,p.y+54);
      if(y<b.b)continue;
      const score=Math.abs(75-ahead)*.85+Math.abs(ax-p.x)*.62+Math.abs(y-p.y-45)*.55+(direction&&side!==direction?38:0);
      if(score<best){best=score;found={x:ax,y,z,side};}
    }
    if(found){
      this.side=found.side;
      this.web={...found,length:Math.hypot(p.x-found.x,p.y-found.y,p.z-found.z)*.987,age:0};
      this.event('attach');return true;
    }
    this.webCooldown=.25;return false;
  }
  release(boost=true) {
    if(!this.web)return;
    if(boost){this.vz=Math.max(-69,this.vz-2.6);this.vy+=1.7;this.kick=.65;this.event('release');}
    this.web=null;
  }
  expire(){
    this.timeTicks=5400;this.time=90;this.release(false);this.state='lost';this.event('lost');
  }
  recover(reason) {
    this.faults++;this.chain=0;this.timeTicks+=180;this.time=this.timeTicks*HZ;
    this.release(false);const source=this.gate?gates[this.gate-1]:start;
    this.pos.x=source.x;this.pos.y=source.y;this.pos.z=source.z-(this.gate?5:0);
    Object.assign(this.prev,this.pos);this.vx=0;this.vy=-.7;this.vz=-30;this.bank=this.yaw=0;this.pitch=-.04;
    this.immune=1.4;this.flash=1;this.speed=30;this.webCooldown=.3;this.event('recover',reason);
    if(this.time>=90)this.expire();
  }
  step(input) {
    if(this.state!=='running')return;
    const dt=HZ,p=this.pos;Object.assign(this.prev,p);
    this.tick++;this.timeTicks++;this.time=this.timeTicks*dt;
    if(this.time>=90){this.expire();return;}
    this.immune=Math.max(0,this.immune-dt);this.kick=Math.max(0,this.kick-dt);this.flash=Math.max(0,this.flash-dt*1.9);
    this.webCooldown=Math.max(0,this.webCooldown-dt);
    const steer=clamp(input.steer||0,-1,1),lift=clamp(input.lift||0,-1,1),dive=!!input.dive;
    const tether=!!input.swing;
    if(tether&&!this.web&&!this.webCooldown)this.anchor(Math.abs(steer)>.12?Math.sign(steer):0);
    if(!tether&&this.web)this.release();
    const targetV=dive?64:lift<-.08?42-lift*10:lift>.1?32-lift*7:36;
    let forward=-this.vz;
    forward+=(targetV-forward)*(dive?.65:lift>0?.40:.22)*dt;
    if(this.web)forward+=5.8*dt;
    this.vz=-clamp(forward,18,70);
    const desiredVx=steer*Math.min(33,forward*.84);
    this.vx+=(desiredVx-this.vx)*(this.web?1.15:2.5)*dt;
    if(this.web) {
      const a=this.web;a.age+=dt;
      this.vy+=(-11+lift*8-(dive?9:0))*dt;
      a.length=Math.max(24,a.length-dt*(a.age<.85?36:5.4));
      const dx=p.x-a.x,dy=p.y-a.y,dz=p.z-a.z,L=Math.hypot(dx,dy,dz);
      const radial=(this.vx*dx+this.vy*dy+this.vz*dz)/Math.max(1,L);
      const taut=Math.max(0,L-a.length)*14+Math.max(0,radial)*3.4;
      this.vx-=dx/L*taut*dt;this.vy-=dy/L*taut*dt;this.vz-=dz/L*taut*dt;
      // A short initial reel brings the winged body into the pendulum, even near its apex.
      this.vy+=(6.8+Math.max(0,a.y-p.y)*.50)*dt;
      if(a.age>3.3||p.z<a.z-27){this.release();this.webCooldown=.13;}
    } else {
      const descent=dive?-24:lift<0?-1.55+lift*15:-1.55+lift*15.5;
      this.vy+=(descent-this.vy)*(dive?1.52:1.04)*dt;
    }
    this.vy=clamp(this.vy,-29,23);this.vx=clamp(this.vx,-38,38);this.vz=Math.min(-15,this.vz);
    p.x+=this.vx*dt;p.y+=this.vy*dt;p.z+=this.vz*dt;
    if(p.y>236){p.y=236;this.vy=Math.min(0,this.vy);}
    this.speed=Math.hypot(this.vx,this.vy,this.vz);
    this.bank=mix(this.bank,clamp(-this.vx/35,-1,1),.058);
    this.pitch=mix(this.pitch,Math.atan2(this.vy,-this.vz),.068);
    this.yaw=mix(this.yaw,Math.atan2(this.vx,-this.vz),.04);
    this.swingBlend=mix(this.swingBlend,this.web?1:0,.12);
    const goal=gates[this.gate];
    if(this.prev.z>=goal.z&&p.z<=goal.z){
      const f=(this.prev.z-goal.z)/(this.prev.z-p.z);
      const err=Math.hypot(mix(this.prev.x,p.x,f)-goal.x,mix(this.prev.y,p.y,f)-goal.y);
      if(err<=gateRadius+1.5){
        this.gate++;this.chain++;if(err<gateRadius*.36)this.perfect++;
        this.event('gate',err<gateRadius*.36);
        if(this.gate===gates.length){this.release(false);this.state='won';this.event('won');}
      } else this.recover('Relay missed');
      return;
    }
    if(this.immune<=0){
      if(p.y<3||Math.abs(p.x)>540){this.recover(p.y<3?'Street impact':'Outside flight area');return;}
      for(const b of this.buildings){
        if(p.y<b.h+1.0&&p.y>b.b-1&&Math.abs(p.x-b.x)<b.w/2+.95&&Math.abs(p.z-b.z)<b.d/2+.72){this.recover('Building impact');return;}
      }
    }
  }
}
