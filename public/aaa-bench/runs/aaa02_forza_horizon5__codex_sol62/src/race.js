import {barrier, bend, clamp, finish, gates, mix, roadHalf, start} from './course.js';

export const DT = 1 / 60;
export const TIME_LIMIT = 83;
const carLimit = 67.2;
const grip = rate => 1 - Math.exp(-rate * DT);
const ranges = [
  [start + 3.8,-3.17,27,48.8], [start + 13.1,1.46,27.8,50.5], [start + 21.9,-1.02,28.2,49.5],
  [start + 33.8,2.70,29.2,49.2], [start + 46,-2.59,29.2,47.7], [start - 9.8,1.42,26,46.1],
];
const neutral = {gas:0, brake:0, steer:0, drift:false};
const makeState = (s, x, v) => ({s,x,v,slip:0, lateral:0, brake:0, spin:0, steer:0, suspension:0});
const capture = obj => [obj.s,obj.x,obj.slip,obj.spin,obj.steer,obj.suspension];

export class Race {
  constructor(auto = false) {
    this.restart(auto);
  }
  restart(auto = false) {
    this.player = makeState(start, .61, 25.2);
    this.rivals = ranges.map(([s,x,v,pace],i)=>({...makeState(s,x,v), lane:x, pace, index:i+1}));
    this.all = [this.player,...this.rivals];
    this.previous = this.all.map(capture);
    this.status = auto ? 'racing' : 'ready';
    this.time = 0;
    this.tick = 0;
    this.next = 0;
    this.missed = 0;
    this.place = this.position();
    this.events = [];
    this.impact = 0;
    this.skid = 0;
    this.sand = 0;
    this.contact = 0;
    this.result = null;
  }
  position() {
    return 1 + this.rivals.filter(r=>r.s > this.player.s).length;
  }
  inputStarted(input) {
    return Math.abs(input.steer) > .10 || input.gas > 0 || input.brake > 0 || input.drift;
  }
  step(input = neutral) {
    if(this.status === 'ready' && this.inputStarted(input)) {
      this.status='racing';
      this.events.push({type:'start'});
    }
    if(this.status === 'ready' || this.status === 'finished') return;
    this.previous = this.all.map(capture);
    this.tick++;
    this.time = this.tick * DT;
    this.impact = Math.max(0,this.impact - DT * 2.85);
    this.contact = Math.max(0,this.contact - DT);
    const p = this.player;
    const off = Math.abs(p.x);
    const dirt = clamp((off-(roadHalf-.30))/1.55,0,1);
    const drifting = input.drift && p.v > 12;
    const corner = bend(p.s);
    const motor = input.gas * (10.9 - 7.4 * (p.v / carLimit) ** 1.49);
    const resistance = .53 + .00104 * p.v * p.v + dirt * (1.26 + .066 * p.v) + (drifting ? 6.4 : 0);
    p.v = clamp(p.v + DT * (motor - resistance - input.brake * (17.8 - dirt * 4.3)), 0, carLimit);
    p.brake = Math.max(input.brake, Number(drifting) * .85);
    const steering = (drifting ? .35 : .225) * (1 - .23 * p.v / carLimit) * (1 - dirt * .29);
    const slipLimit = drifting ? .36 : .24;
    const push = corner * p.v * (.073 + .052 * (p.v / carLimit) ** 2);
    const wish = input.steer * steering - push;
    p.slip = mix(p.slip, clamp(wish,-slipLimit,slipLimit), grip(drifting ? 5.0 : 10.8 - dirt*4.4));
    p.lateral = mix(p.lateral, Math.sin(p.slip)*p.v,grip(drifting ? 4.6 : 10.2 - dirt*3.4));
    p.x += p.lateral * DT;
    p.s += Math.max(0,p.v * Math.cos(p.slip) * clamp(1 + corner*p.x,.79,1.22)) * DT;
    p.steer = mix(p.steer,input.steer,grip(13));
    p.suspension = mix(p.suspension,input.gas * .028 - p.brake *.056,grip(6));
    p.spin = (p.spin + p.v / .349 * DT) % (Math.PI*2);
    this.sand = dirt * clamp(p.v / 13,0,1);
    this.skid = clamp((Number(drifting)*.75 + Math.abs(p.lateral)*.042 + p.brake*.17)*(p.v/22),0,1);

    const wall = barrier(p.s) ? 6.72 : 12.25;
    if(Math.abs(p.x) >= wall) {
      const side = Math.sign(p.x);
      p.x = side * wall;
      const jolt = Math.max(.02,Math.abs(p.lateral)*.10);
      p.v = Math.max(0,p.v - Math.min(1.25,jolt) - (barrier(p.s) ? 6.3 : 7.75)*DT);
      p.lateral *= -.38;
      p.slip *= -.25;
      this.impact = Math.max(this.impact,.28 + jolt*.56);
      if(this.contact===0) {
        this.contact=.18;
        this.events.push({type:barrier(p.s) ? 'wall' : 'stone',strength:jolt, side});
      }
    }

    for(const r of this.rivals) {
      const severity = Math.max(Math.abs(bend(r.s + 17)), Math.abs(bend(r.s + 34)));
      const ideal = r.pace + 1.4 - Math.min(13,severity * 1100) + Math.sin(r.s*.027 + r.index)*1.55;
      let target = r.lane * .78 + Math.sin(r.s*.008 + r.index*2.32) * .86 + clamp(bend(r.s+14) * 207,-1.05,1.05);
      let yieldTo = 0;
      for(const other of this.all) {
        const gap=other.s-r.s;
        if(other===r || gap < 0 || gap > 13) continue;
        if(Math.abs(other.x-r.x)<2.2) {
          target += (other.x < r.x ? 1 : -1)*1.2;
          yieldTo = Math.max(yieldTo,(1-gap/15)*2.91);
        }
      }
      const desired = clamp(target,-4.20,4.2);
      const speedBefore = r.v;
      r.v += clamp((ideal-r.v-yieldTo)*1.4,-9,6.2)*DT;
      r.lateral = mix(r.lateral,clamp((desired-r.x)*1.09,-4.35,4.35),grip(5));
      r.x += r.lateral*DT;
      r.s += r.v*DT;
      r.slip = mix(r.slip,Math.atan2(r.lateral,r.v),grip(8));
      r.steer = mix(r.steer,clamp(r.lateral/3.7,-1,1),grip(12));
      r.brake = clamp((speedBefore-r.v)*10.2,0,1);
      r.spin=(r.spin+r.v/.349*DT)%(Math.PI*2);
    }

    for(let i=0;i<this.all.length;i++)for(let j=i+1;j<this.all.length;j++) {
      const a=this.all[i], b=this.all[j], ds=b.s-a.s, dx=b.x-a.x;
      if(Math.abs(ds)>4.22 || Math.abs(dx)>1.88) continue;
      const widthOverlap=1.88-Math.abs(dx), lengthOverlap=4.22-Math.abs(ds);
      if(widthOverlap<lengthOverlap*.73) {
        const n=Math.sign(dx)||1;
        a.x-=n*widthOverlap*.62;b.x+=n*widthOverlap*.38;
        a.lateral-=n*1.05;b.lateral+=n*.65;
        a.v=Math.max(0,a.v-.35);b.v=Math.max(0,b.v-.29);
      } else {
        const n=Math.sign(ds)||1;
        const closing=Math.max(0,(a.v-b.v)*n);
        a.s-=n*lengthOverlap*.58;b.s+=n*lengthOverlap*.42;
        a.v=Math.max(0,a.v-n*closing*.59-.34);
        b.v=Math.max(0,b.v+n*closing*.24-.24);
      }
      if(i===0) {
        this.impact=Math.max(this.impact,.25 + Math.min(.61,Math.abs(a.v-b.v)*.075));
        if(this.contact===0){
          this.events.push({type:'bump',strength:this.impact,side:Math.sign(dx)||1});
          this.contact=.19;
        }
      }
    }

    this.place = this.position();
    if(this.next < gates.length && p.s >= gates[this.next]) {
      const valid = Math.abs(p.x) < 7.08;
      this.next++;
      if(!valid) this.missed++;
      if(this.next < gates.length) this.events.push({type:valid?'gate':'miss',number:this.next});
    }
    if(p.s >= finish || this.time >= TIME_LIMIT) {
      let reason = 'finish';
      if(p.s < finish) reason = 'timeout';
      else if(this.missed) reason = 'miss';
      this.result = {win:reason==='finish' && this.place<=3,reason,time:this.time,place:this.place};
      this.status = 'finished';
      this.events.push({type:this.result.win ? 'win' : 'loss'});
    }
  }
}
