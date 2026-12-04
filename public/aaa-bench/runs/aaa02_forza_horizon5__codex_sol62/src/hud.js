import {bend, clamp, finish, gates, road, start} from './course.js';
import {cars} from './car.js';
import {TIME_LIMIT} from './race.js';

const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
function svg(tag, parent, attrs) {
  const node = document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.append(node);
  return node;
}
const pad = (number,n=2) => String(number).padStart(n,'0');
function timeParts(value){
  const ms=Math.floor(value*1000+.001);
  return [pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60),pad(ms%1000,3)];
}
function fullTime(value){
  if(!Number.isFinite(value)) return '—';
  return timeParts(value).join('.');
}
const arcs = (a,r) => [122+Math.cos(a*Math.PI/180)*r,96+Math.sin(a*Math.PI/180)*r];
const startAngle=149,endAngle=391;
const outline = 'M'+arcs(startAngle,77).join(' ')+' A77 77 0 1 1 '+arcs(endAngle,77).join(' ');
const ordinal = value => [null,'1ST','2ND','3RD','4TH','5TH','6TH','7TH'][value];

export class HUD{
  constructor(){
    this.clock=$('clock');this.progress=$('progress-fill');this.progressLabel=$('progress-label');
    this.gate=$('gate-distance');this.gateLabel=$('gate-label');this.turn=$('turn-mark');
    this.speed=$('speed');this.speedArc=$('speed-arc');this.gear=$('gear');
    this.hint=$('drive-hint');this.position=$('position');this.leaders=$('leaders');
    this.surface=$('surface');this.notice=$('notice');this.flash=$('flash');this.result=$('result');
    this.revs=Array.from($('rev-lights').children);
    this.touch=matchMedia('(pointer:coarse)').matches;
    if(this.touch)this.hint.querySelector('strong').textContent='Hold Gas to drive';
    this.marks=gates.slice(0,-1).map(s=>{
      const tick=document.createElement('i');
      tick.style.left=((s-start)/(finish-start)*100)+'%';
      $('progress-marks').append(tick);return tick;
    });
    $('time-limit').textContent='LIMIT '+Math.floor(TIME_LIMIT/60)+':'+pad(TIME_LIMIT%60);
    $('speed-rail').setAttribute('d',outline);this.speedArc.setAttribute('d',outline);
    for(let i=0;i<=28;i++){
      const theta=startAngle+i/28*(endAngle-startAngle);
      const [x1,y1]=arcs(theta,i%4===0?62:66),[x2,y2]=arcs(theta,71);
      svg('line',$('speed-ticks'),{x1,y1,x2,y2,stroke:'#fff8df','stroke-width':i%4===0?1.35:.75,'stroke-opacity':i%4===0?.70:.39});
    }
    this.map=$('map');
    const mapPoints=[];
    for(let s=start-8;s<finish;s+=7)mapPoints.push(this.rawPoint(s));
    mapPoints.push(this.rawPoint(finish));
    const xs=mapPoints.map(p=>p[0]),ys=mapPoints.map(p=>p[1]);
    const x0=Math.min(...xs)-25,x1=Math.max(...xs)+25,y0=Math.min(...ys)-25,y1=Math.max(...ys)+25;
    const scale=Math.min(158/(x1-x0),99/(y1-y0));
    this.project=([x,y])=>[(x-(x0+x1)/2)*scale+96.5,(y-(y0+y1)/2)*scale+58];
    for(let i=1;i<8;i++)svg('path',this.map,{d:'M9 '+(i*14+4)+'H184 M'+(i*22+8)+' 9V113',stroke:'#daeacc','stroke-opacity':.07,'stroke-width':.55});
    const poly=mapPoints.map(p=>this.project(p).map(v=>v.toFixed(2)).join(',')).join(' ');
    svg('polyline',this.map,{points:poly,fill:'none',stroke:'#15201d','stroke-width':7,'stroke-linejoin':'round','stroke-linecap':'round'});
    svg('polyline',this.map,{points:poly,fill:'none',stroke:'#edeee1','stroke-opacity':.68,'stroke-width':2.5,'stroke-linejoin':'round'});
    this.gateDots=gates.map(s=>{
      const [x,y]=this.project(this.rawPoint(s));
      return svg('rect',this.map,{x:x-2.05,y:y-2.05,width:4.1,height:4.1,fill:'#e9f0df',transform:`rotate(45 ${x} ${y})`});
    });
    this.rivalDots=cars.slice(1).map(()=>svg('circle',this.map,{r:2.05,fill:'#ead1a6',stroke:'#37443c','stroke-width':.68}));
    this.me=svg('circle',this.map,{r:4.15,fill:'#e5fa81',stroke:'#15201d','stroke-width':1.4});
    this.lastUpdate=-1;
    this.timeForNotice=0;
    try {this.best=Number(localStorage.getItem('mesaSprintBest'))||Infinity;}catch{this.best=Infinity;}
  }
  rawPoint(s){
    const p=road(s);
    return [p.x*.72-p.z*.69,p.z*.72+p.x*.69];
  }
  update(race,gas){
    const p=race.player;
    const km=Math.round(p.v*3.6);
    const shifts=[0,33,70,112,149,189,228,244];
    let gear=1;
    while(gear<7&&km>=shifts[gear])gear++;
    const rpm=clamp(.28 + .72*(km-shifts[gear-1])/(shifts[gear]-shifts[gear-1]) + gas*.05,.21,1);
    this.speed.textContent=km;
    this.gear.textContent=gear;
    this.speedArc.setAttribute('stroke-dasharray',(km/2.45).toFixed(1)+' 100');
    this.revs.forEach((el,i)=>el.classList.toggle('on',i<Math.round(rpm*8)));
    this.flash.style.opacity=Math.min(.65,race.impact*.53);
    if(race.tick!==this.lastUpdate && (race.tick%3===0 || Math.abs(race.tick-this.lastUpdate)>=3 || race.status==='finished')){
      this.lastUpdate=race.tick;
      const [whole,ms]=timeParts(race.time);
      this.clock.innerHTML=whole+'.<i>'+ms+'</i>';
      const progress=Math.round(clamp((p.s-start)/(finish-start),0,1)*100);
      this.progress.style.width=progress+'%';this.progressLabel.textContent=progress+'% COMPLETE';
      this.position.textContent=race.place;
      const rank=race.all.map((c,i)=>[i,c.s]).sort((a,b)=>b[1]-a[1]);
      const offset=clamp(race.place-2,0,4);
      const rows=rank.slice(offset,offset+3).map(([id,s],i)=>{
        const gap=Math.round(s-p.s);
        return `<div class="leader" data-you="${id===0}"><mark>${offset+i+1}</mark><span>${cars[id].name}</span><span class="gap">${id===0?'—':(gap>=0?'+':'−')+Math.abs(gap)+' m'}</span></div>`;
      }).join('');
      if(rows!==this.rowCache){this.leaders.innerHTML=rows;this.rowCache=rows;}
      const index=Math.min(gates.length-1,race.next),distance=Math.max(0,Math.ceil(gates[index]-p.s));
      this.gate.innerHTML=distance+' <small>M</small>';
      this.gateLabel.innerHTML=index===gates.length-1?'FINISH':'CHECKPOINT <span>'+pad(index+1)+' / '+pad(gates.length-1)+'</span>';
      const count=bend(p.s+37);
      this.turn.setAttribute('d',Math.abs(count)<.0035?'M14 23V5m-6 6 6-6 6 6':
        count>0?'M9 23V16q0-6 6-6h9m-6-6 6 6-6 6':'M19 23V16q0-6-6-6H4m6-6-6 6 6 6');
      this.marks.forEach((m,i)=>{m.dataset.passed=i<race.next;});
      this.gateDots.forEach((dot,i)=>dot.setAttribute('fill',i===race.next?'#e5fa81':i<race.next?'#a9c96e':'#e9f0df'));
      this.rivalDots.forEach((dot,i)=>this.placeDot(dot,race.rivals[i].s));
      this.placeDot(this.me,p.s);
      const off=race.sand>.22;
      this.surface.textContent=off?'LOOSE SAND':'TARMAC';this.surface.classList.toggle('offroad',off);
      this.notice.classList.toggle('live',race.time<this.timeForNotice);
    }
    this.hint.classList.toggle('gone',race.status!=='ready');
    return rpm;
  }
  placeDot(dot,s) {
    const [x,y]=this.project(this.rawPoint(clamp(s,start-8,finish)));
    dot.setAttribute('cx',x.toFixed(2));dot.setAttribute('cy',y.toFixed(2));
  }
  notify(event,race){
    if(event.type!=='gate'&&event.type!=='miss')return;
    this.notice.textContent=event.type==='gate'?'CHECKPOINT '+pad(event.number)+' CLEARED':'MISSED CHECKPOINT '+pad(event.number);
    this.notice.dataset.warning=event.type==='miss';
    this.timeForNotice=race.time+2.15;
  }
  reset(){
    this.result.hidden=true;
    this.lastUpdate=-1;this.timeForNotice=0;
  }
  end(r){
    if(r.win&&r.time<this.best){
      this.best=r.time;
      try{localStorage.setItem('mesaSprintBest',String(r.time));}catch{}
    }
    $('result-kicker').textContent=r.win?'MESA SPRINT · RACE COMPLETE':'MESA SPRINT · RACE RESULT';
    $('result-title').textContent=r.win?r.place===1?'VICTORY':'PODIUM':r.reason==='timeout'?'TIME’S UP':r.reason==='miss'?'GATE MISSED':'RACE COMPLETE';
    $('result-detail').textContent=r.win?'All checkpoints cleared.':r.reason==='timeout'?'Reach the finish before the race clock expires.':
      r.reason==='miss'?'Pass between both flags at every checkpoint.':'Finish in the top three to earn a podium.';
    $('result-place').textContent=ordinal(r.place)+' / 7';
    $('result-time').textContent=fullTime(r.time);
    $('result-best').textContent=fullTime(this.best);
    this.result.hidden=false;
    $('retry').focus({preventScroll:true});
  }
}
