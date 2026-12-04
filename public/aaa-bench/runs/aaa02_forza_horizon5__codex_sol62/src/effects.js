import * as T from '../../../_shared/three.module.js';
import {clamp,road,roadPoint,seeded} from './course.js';

export class Effects {
  constructor(scene,renderer){
    const count=420;
    this.rng=seeded(9062);this.cursor=0;this.grid=Array.from({length:count},()=>({left:0}));
    this.positions=new Float32Array(count*3);this.payload=new Float32Array(count*4);
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.BufferAttribute(this.positions,3).setUsage(T.DynamicDrawUsage));
    geom.setAttribute('payload',new T.BufferAttribute(this.payload,4).setUsage(T.DynamicDrawUsage));
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{pixel:{value:renderer.getPixelRatio()}},
      vertexShader:`
        attribute vec4 payload;
        uniform float pixel;
        varying vec4 vData;
        void main(){
          vData=payload;
          vec4 view=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*view;
          gl_PointSize=clamp(payload.y*410.*pixel/max(1.,-view.z),1.2,126.);
        }`,
      fragmentShader:`
        varying vec4 vData;
        void main(){
          vec2 p=gl_PointCoord-.5;
          float dust=1.-smoothstep(.04,.53,length(p));
          dust*=dust*(.82+.18*sin(p.x*11.+p.y*7.));
          float ang=vData.w;
          vec2 q=vec2(cos(ang)*p.x-sin(ang)*p.y,sin(ang)*p.x+cos(ang)*p.y);
          float flare=(1.-smoothstep(.005,.17,abs(q.y)))*(1.-smoothstep(.10,.50,abs(q.x)));
          vec3 color=mix(vec3(.72,.55,.34),vec3(.55,.58,.57),step(.4,vData.z));
          if(vData.z>.8) color=mix(vec3(1.,.37,.07),vec3(1.,1.,.68),flare);
          gl_FragColor=vec4(color,vData.x*mix(dust,flare,step(.8,vData.z)));
          #include <colorspace_fragment>
        }`,
    });
    this.points=new T.Points(geom,material);this.points.frustumCulled=false;this.points.renderOrder=4;
    scene.add(this.points);
    this.dustMeter=0;this.smokeMeter=0;this.lastTrace=null;this.traceIndex=0;
    const marks=224;
    const tires=new T.BufferGeometry();
    this.tirePositions=new Float32Array(marks*18);
    tires.setAttribute('position',new T.BufferAttribute(this.tirePositions,3).setUsage(T.DynamicDrawUsage));
    this.traces=new T.Mesh(tires,new T.MeshBasicMaterial({color:0x302c28,transparent:true,opacity:.32,depthWrite:false,
      side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));
    this.traces.frustumCulled=false;this.traces.renderOrder=2;scene.add(this.traces);
  }
  reset(){
    for(const p of this.grid)p.left=0;
    this.lastTrace=null;this.traceIndex=0;
    this.tirePositions.fill(0);
    this.traces.geometry.attributes.position.needsUpdate=true;
  }
  spawn(point,kind,side=1){
    const rng=this.rng, slot=this.grid[this.cursor];
    this.cursor=(this.cursor+1)%this.grid.length;
    const life=kind===1?.14+rng()*.27:kind===.5?.32+rng()*.42:.66+rng()*.8;
    Object.assign(slot,{x:point.x+(rng()-.5)*.28,y:point.y+.015,z:point.z+(rng()-.5)*.35,
      vx:(rng()-.5)*(kind===1?13:2.8)+side*(kind===1?3.2:0),
      vy:kind===1?.4+rng()*4.8:.42+rng()*1.32,
      vz:kind===1?2.5+rng()*9:rng()*2.5,
      left:life,life,size:kind===1?.16+rng()*.29:.26+rng()*.32,kind,angle:rng()*6.28});
  }
  contact(event,race){
    if(!['wall','stone','bump'].includes(event.type))return;
    const p=race.player,amount=event.type==='wall'?19:event.type==='bump'?11:6;
    const kind=event.type==='stone'?0:1;
    for(let i=0;i<amount;i++){
      const pos=roadPoint(p.s+(this.rng()-.5)*3,p.x+event.side*.97,.28+this.rng()*.22);
      this.spawn(pos,kind,event.side);
    }
  }
  update(dt,race){
    const p=race.player;
    if(race.status==='racing') {
      this.dustMeter+=race.sand*dt*124;
      this.smokeMeter+=Math.max(0,race.skid-.47)*(1-race.sand)*dt*115;
      while(this.dustMeter>=1){
        this.dustMeter--;
        this.spawn(roadPoint(p.s-1.29,p.x+(this.rng()<.5?-.89:.89),.14),0);
      }
      while(this.smokeMeter>=1){
        this.smokeMeter--;
        this.spawn(roadPoint(p.s-1.34,p.x+(this.rng()<.5?-.89:.89),.07),.5);
      }
      if(race.skid>.60 && race.sand<.13 && p.v>13) {
        const points=[-1,1].map(side=>roadPoint(p.s-1.36,p.x+side*.86,.031));
        if(!this.lastTrace || this.lastTrace.s<p.s-.75) {
          if(this.lastTrace && p.s-this.lastTrace.s<4){
            points.forEach((point,i)=>this.trace(this.lastTrace.points[i],point,road(p.s),.158));
          }
          this.lastTrace={s:p.s,points};
        }
      } else this.lastTrace=null;
    }
    for(let i=0;i<this.grid.length;i++){
      const mote=this.grid[i];
      this.payload[i*4]=0;
      if(mote.left<=0)continue;
      mote.left-=dt;
      const age=1-clamp(mote.left/mote.life,0,1);
      mote.x+=mote.vx*dt;mote.y+=mote.vy*dt;mote.z+=mote.vz*dt;
      if(mote.kind===1)mote.vy-=dt*19;
      else{mote.vy*=1-dt*1.2;mote.vz*=1-dt*.56;}
      this.positions[i*3]=mote.x;this.positions[i*3+1]=mote.y;this.positions[i*3+2]=mote.z;
      this.payload[i*4]=(1-age)**.82*(mote.kind===1?.87:mote.kind===.5?.23:.29);
      this.payload[i*4+1]=mote.size*(1+(mote.kind===1?-.44:2.7)*age);
      this.payload[i*4+2]=mote.kind;this.payload[i*4+3]=mote.angle;
    }
    this.points.geometry.attributes.position.needsUpdate=true;
    this.points.geometry.attributes.payload.needsUpdate=true;
  }
  trace(a,b,direction,width){
    const dx=direction.rx*width*.5,dz=direction.rz*width*.5,i=this.traceIndex*18;
    this.tirePositions.set([a.x-dx,a.y,a.z-dz,a.x+dx,a.y,a.z+dz,b.x-dx,b.y,b.z-dz,
      b.x-dx,b.y,b.z-dz,a.x+dx,a.y,a.z+dz,b.x+dx,b.y,b.z+dz],i);
    this.traceIndex=(this.traceIndex+1)%(this.tirePositions.length/18);
    this.traces.geometry.attributes.position.needsUpdate=true;
  }
}
