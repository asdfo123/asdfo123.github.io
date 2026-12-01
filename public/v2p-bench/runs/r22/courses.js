import * as THREE from '../../_shared/three.module.js';
import {TAU, clamp, brushed, stripeTexture, goalTexture, coinsArt} from './art.js';

const polar=(r,a)=>({x:r*Math.sin(a),z:r*Math.cos(a)});
const normAngle=a=>((a%TAU)+TAU)%TAU;
export const RADIUS=.52;
const wallWidth=.43;
const wallHeight=.45;
const outerRadius=17.95;

class Surfaces {
  constructor(){this.v=[];this.uv=[];}
  quad(a,b,c,d,uv=[[0,0],[1,0],[1,1],[0,1]]){
    for(const i of [0,1,2,0,2,3]){this.v.push(...[a,b,c,d][i]);this.uv.push(...uv[i]);}
  }
  mesh(mat){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.v,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.computeVertexNormals();
    return new THREE.Mesh(g,mat);
  }
}
export function surfaceMaterials(){
  const map=brushed();
  return {
    cap:new THREE.MeshStandardMaterial({color:0xf5f4fa,map,roughness:.38,metalness:.21,envMapIntensity:.62,side:THREE.DoubleSide}),
    side:new THREE.MeshStandardMaterial({color:0x65676d,map,roughness:.48,metalness:.47,envMapIntensity:.5,side:THREE.DoubleSide}),
    foot:new THREE.MeshStandardMaterial({color:0x4d475b,roughness:.62,metalness:.2}),
    stripe:new THREE.MeshStandardMaterial({map:stripeTexture(),roughness:.48,metalness:.13,side:THREE.DoubleSide}),
    pipe:new THREE.MeshStandardMaterial({color:0x555368,roughness:.25,metalness:.45,transparent:true,opacity:.44,depthWrite:false,envMapIntensity:.49,side:THREE.DoubleSide}),
    coin:coinsArt(),target:goalTexture()
  };
}
function coinBatch(course,art){
  const coins=course.coins, mesh=new THREE.InstancedMesh(art.g,art.materials,coins.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled=false;
  const colors={1:0xfff115,5:0xe31936,10:0x2923e8};
  const obj=new THREE.Object3D();
  coins.forEach((c,i)=>{
    mesh.setColorAt(i,new THREE.Color(colors[c.value]));
    c.taken=false;
  });
  course.refreshCoins=(t)=>{
    for(let i=0;i<coins.length;i++){
      const c=coins[i];
      obj.position.set(c.x,c.y+.37,c.z);
      obj.rotation.y=t*2.75+c.phase;
      obj.scale.setScalar(c.taken?0:1);
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
  course.refreshCoins(0);course.group.add(mesh);
}
function makeGoal(course,mats,x,z,y=0){
  const stand=new THREE.Group();
  stand.position.set(x,y,z);course.group.add(stand);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(.89,.95,.09,64),mats.side);
  rim.position.y=.032;stand.add(rim);
  const target=new THREE.Mesh(new THREE.CircleGeometry(.88,64),new THREE.MeshBasicMaterial({map:mats.target}));
  target.rotation.x=-Math.PI/2;target.position.y=.083;stand.add(target);
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(.86,.86,5.9,48,1,true),
    new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthWrite:false,uniforms:{time:{value:0}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 v;uniform float time;void main(){float a=(1.-v.y)*(.21+.045*sin(v.x*37.7+time));gl_FragColor=vec4(1.,.96,.014,a);}`}));
  beam.position.y=3;beam.visible=false;stand.add(beam);
  const lamp=new THREE.PointLight(0xffdd2a,0,4);lamp.position.y=1;stand.add(lamp);
  course.goal={x,z,y,target,beam,lamp};
  course.setOpen=(on)=>{beam.visible=on;lamp.intensity=on?2:0;target.material.color.set(on?0xffdb49:0xffffff);};
}
function railArc(cap,side,r,a,b,width=wallWidth,height=wallHeight){
  const pt=(radius,theta,y)=>[radius*Math.sin(theta),y,radius*Math.cos(theta)];
  const n=Math.ceil((b-a)*r/.43),ri=r-width/2,ro=r+width/2;
  for(let i=0;i<n;i++){
    const s=a+(b-a)*i/n,t=a+(b-a)*(i+1)/n;
    cap.quad(pt(ri,s,height),pt(ro,s,height),pt(ro,t,height),pt(ri,t,height));
    side.quad(pt(ro,s,0),pt(ro,t,0),pt(ro,t,height),pt(ro,s,height));
    side.quad(pt(ri,t,0),pt(ri,s,0),pt(ri,s,height),pt(ri,t,height));
    if(i===0)side.quad(pt(ri,s,0),pt(ro,s,0),pt(ro,s,height),pt(ri,s,height));
    if(i===n-1)side.quad(pt(ro,t,0),pt(ri,t,0),pt(ri,t,height),pt(ro,t,height));
  }
}
export function maze(mats,floorMaterial){
  const group=new THREE.Group(),walls=[],coins=[],posts=[];
  const cap=new Surfaces(),side=new Surfaces();
  const course={level:12,group,walls,posts,coins,spawn:{x:0,z:11.61,yaw:-.74},limit:180,
    height:()=>0,inside:(x,z)=>x*x+z*z<=outerRadius*outerRadius};
  const radii=[1.45,3.74,5.99,8.24,10.49,12.74,14.99,17.61];
  const gaps=[
    [.45,3.42],[1.26,4.4],[.12,2.76,4.86],[.73,3.46,5.81],
    [.22,2.11,4.28,5.62],[.57,2.89,4.72,5.94],[.1,1.94,3.72,5.35],[2.58,4.26]
  ];
  radii.forEach((r,j)=>{
    const half=(j===7?1.0:1.16)/r;
    const list=gaps[j].map(v=>normAngle(v)).sort((a,b)=>a-b);
    for(let i=0;i<list.length;i++){
      const a=list[i]+half,b=list[(i+1)%list.length]+(i===list.length-1?TAU:0)-half;
      if(b<=a)continue;
      walls.push({r,a,b,start:polar(r,a),end:polar(r,b)});
      railArc(cap,side,r,a,b);
    }
    if(j>0 && j<7){
      const pt=polar(r,list[0]);
      posts.push({...pt,r:.115});
    }
  });
  group.add(cap.mesh(mats.cap),side.mesh(mats.side));
  const pg=new THREE.CylinderGeometry(.115,.125,.45,20);
  for(const p of posts){const obj=new THREE.Mesh(pg,[mats.side,mats.cap,mats.side]);obj.position.set(p.x,.225,p.z);group.add(obj);}
  const floor=new THREE.Mesh(new THREE.CircleGeometry(outerRadius,220),floorMaterial);
  floor.rotation.x=-Math.PI/2;group.add(floor);course.floor=floor;
  const bottom=new THREE.Mesh(new THREE.CylinderGeometry(outerRadius,outerRadius-.08,.45,160,1,true),mats.foot);
  bottom.position.y=-.232;group.add(bottom);course.bottom=bottom;
  const goal=polar(13.87,4.7);
  const laneR=[2.60,4.87,7.12,9.37,11.61,13.87,16.29];
  laneR.forEach((r,lane)=>{
    const n=Math.floor(TAU*r/1.28);
    for(let i=0;i<n;i++){
      const a=(i+.37+(lane%2)*.33)*TAU/n,p=polar(r,a);
      // A few open stretches between rows leave the connections visible.
      const cluster=(a+.45+lane*.83)%TAU;
      if(lane<3 && (i%5!==0 || cluster>4.35))continue;
      if(lane===3 && cluster>2.9 && cluster<5.8)continue;
      if(lane===4 && a>.65 && a<3.45)continue;
      if(lane===5 && cluster>3.6 && cluster<5.95)continue;
      if(lane===6 && cluster>2.75 && cluster<4.35)continue;
      if(Math.hypot(p.x-goal.x,p.z-goal.z)<1.55 || Math.hypot(p.x,p.z-11.61)<.95)continue;
      let value=1;
      if(i%37===8 || (lane===4 && i===n-15))value=10;
      else if((i+lane*2)%29<3 || (lane<4 && i%7===4))value=5;
      coins.push({...p,y:0,value,phase:a*.65+lane*.35});
    }
  });
  coinBatch(course,mats.coin);makeGoal(course,mats,goal.x,goal.z);
  return course;
}
export function pipe(mats){
  const group=new THREE.Group(),coins=[],skin=new Surfaces(),bands=new Surfaces(),stripes=new Surfaces(),edge=new Surfaces();
  const start=-71,end=4.9;
  const center=z=>1.9*Math.sin(z*.059)-1.1*Math.sin(z*.105);
  const base=z=>.35*Math.sin(z*.138)+.22*Math.sin(z*.309);
  const profile=x=>.036*x*x+.00131*x**4;
  const width=z=>{
    const narrow=Math.max(0,1-Math.abs(z+30)/3.4,1-Math.abs(z+49)/2.4);
    return 6.45-3.95*narrow;
  };
  const at=(x,z)=>base(z)+profile(x-center(z));
  const course={level:13,limit:120,group,coins,spawn:{x:center(3),z:3,yaw:0},height:at,
    inside:(x,z)=>z>=start&&z<=end&&Math.abs(x-center(z))<=width(z)};
  const point=(u,z,off=0)=>{const x=center(z)+u*width(z);return [x,at(x,z)+off,z];};
  const buildStrip=(surface,z1,z2,off)=>{
    for(let i=0;i<36;i++){
      const u=-1+i/18,v=-1+(i+1)/18;
      surface.quad(point(u,z1,off),point(u,z2,off),point(v,z2,off),point(v,z1,off));
    }
  };
  for(let z=start;z<end-.01;z+=.5){
    const nz=Math.min(z+.5,end);
    buildStrip(skin,z,nz,0);
    for(const dir of [-1,1]){
      const a=point(dir,z),b=point(dir,nz);
      const c=[b[0],b[1]+.32,b[2]],d=[a[0],a[1]+.32,a[2]];
      const tex=[[z/1.8,0],[nz/1.8,0],[nz/1.8,1],[z/1.8,1]];
      stripes.quad(a,b,c,d,tex);
      stripes.quad(d,c,[c[0]+dir*.09,c[1],c[2]],[d[0]+dir*.09,d[1],d[2]],tex);
    }
  }
  for(const z of [start,-60,-49,-37,-29,-18,-7,end-.24]){
    buildStrip(bands,z,z+.24,.022);
    for(let i=0;i<36;i++){
      const a=point(-1+i/18,z),b=point(-1+(i+1)/18,z);
      edge.quad(a,b,[b[0],b[1]-.16,z],[a[0],a[1]-.16,z]);
    }
  }
  group.add(skin.mesh(mats.pipe),bands.mesh(mats.cap),edge.mesh(mats.side),stripes.mesh(mats.stripe));
  for(let row=0;row<43;row++){
    const z=2.1-row*1.68;
    for(const lane of [-1,0,1]){
      const u=lane===0?.28*Math.sin(row*.72):lane*(.64+.19*Math.sin(row*.70+lane));
      const x=center(z)+u*width(z);
      if((row<2 && !lane) || (lane && (row+lane*2+17)%14>9))continue;
      const value=lane===0?(row%19===9?10:row%7===3?5:1):row%10===3?10:row%4===1?5:1;
      coins.push({x,z,y:at(x,z),value,phase:row*.22+lane*.7});
    }
  }
  coinBatch(course,mats.coin);
  makeGoal(course,mats,center(-68.5),-68.5,base(-68.5));
  return course;
}
export function contactMaze(course,ball,onImpact){
  const rr=Math.hypot(ball.x,ball.z);
  const a=normAngle(Math.atan2(ball.x,ball.z));
  const push=(dx,dz,lim,radialSign)=>{
    let d=Math.hypot(dx,dz);
    if(d>=lim)return;
    let nx,nz;
    if(d>.00001){nx=dx/d;nz=dz/d;}else{nx=Math.sin(a)*radialSign;nz=Math.cos(a)*radialSign;}
    ball.x+=nx*(lim-d);ball.z+=nz*(lim-d);
    const dot=ball.vx*nx+ball.vz*nz;
    if(dot<0){
      ball.vx-=nx*dot*1.18;ball.vz-=nz*dot*1.18;
      if(dot<-1.7)onImpact(-dot);
    }
  };
  for(const w of course.walls){
    const lim=RADIUS+wallWidth*.5;
    if(Math.abs(rr-w.r)>=lim+.02)continue;
    const t=a<w.a?a+TAU:a;
    if(t>=w.a && t<=w.b){
      const p=polar(w.r,a);push(ball.x-p.x,ball.z-p.z,lim,rr>=w.r?1:-1);
    }else{
      // Test the rectangular ends in the radial/tangential plane, preserving the full gap.
      for(const angle of [w.a,w.b]){
        const sx=Math.sin(angle),cz=Math.cos(angle);
        const r=clamp(ball.x*sx+ball.z*cz,w.r-wallWidth/2,w.r+wallWidth/2);
        push(ball.x-r*sx,ball.z-r*cz,RADIUS,1);
      }
    }
  }
  for(const p of course.posts)push(ball.x-p.x,ball.z-p.z,RADIUS+p.r,1);
}
