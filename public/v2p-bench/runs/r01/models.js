import * as T from '../../_shared/three.module.js';
import {canvas,texture,glow} from './art.js';
import {rng,TAU} from './course.js';
const shiny=(color,metalness=.12,roughness=.34)=>new T.MeshStandardMaterial({color,metalness,roughness});
const body=shiny(0x30348e,.34),purple=shiny(0x6c45cb,.27),dark=shiny(0x242237,.25),metal=shiny(0xb2b5c3,.58),violet=shiny(0x9165b7),lavender=shiny(0xb68ccf),white=shiny(0xf6f4df),black=shiny(0x201e28),orange=shiny(0xf2a135),blue=shiny(0x283ea3,.32);
const sphere=new T.SphereGeometry(1,24,16),box=new T.BoxGeometry(1,1,1);
function add(g,geo,m,x=0,y=0,z=0,sx=1,sy=1,sz=1){const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;}
function oval(g,m,x,y,z,sx,sy,sz){return add(g,sphere,m,x,y,z,sx,sy,sz);}
function cube(g,m,x,y,z,sx,sy,sz){return add(g,box,m,x,y,z,sx,sy,sz);}
function cyl(g,m,x,y,z,rad,len,axis){let p=add(g,new T.CylinderGeometry(rad,rad,len,24),m,x,y,z);if(axis==='x')p.rotation.z=Math.PI*.5;else if(axis==='z')p.rotation.x=Math.PI*.5;return p;}
function shell(g,rings,m){
  let ps=[],idx=[],uv=[];
  for(let i=0;i<rings.length;i++){
    let [z,w,b,t]=rings[i];
    for(let [x,y] of [[-w*.72,b],[-w,b+.10],[-w*.96,t-.10],[-w*.70,t],[w*.70,t],[w*.96,t-.10],[w,b+.10],[w*.72,b]]){
      ps.push(x,y,z);uv.push((x+1)/2,z*.55+.5);
    }
    if(i)for(let j=0;j<8;j++){let a=(i-1)*8+j,b=(i-1)*8+(j+1)%8;idx.push(a,a+8,b+8,a,b+8,b);}
  }
  for(const off of [0,(rings.length-1)*8])for(let j=1;j<7;j++)idx.push(off,off+j,off+j+1);
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(ps,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(idx);geom.computeVertexNormals();m.side=T.DoubleSide;return add(g,geom,m);
}
function plate(){
  const c=canvas(256,68);c.fillStyle='#e6d7de';c.fillRect(0,0,256,68);c.strokeStyle='#50485d';c.lineWidth=6;c.strokeRect(1,1,254,66);c.fillStyle='#432950';c.font='bold 52px sans-serif';c.textAlign='center';c.fillText('pidgin',128,51);for(let x of [10,246]){c.beginPath();c.arc(x,31,3,0,TAU);c.fill();}return new T.MeshBasicMaterial({map:texture(c)});
}
function wingShape(g,side){
  const shape=new T.Shape();shape.moveTo(.40,.26);shape.quadraticCurveTo(.74,.19,1.03,.28);shape.lineTo(1.52,.63);shape.lineTo(1.16,.58);shape.lineTo(1.29,.67);shape.lineTo(.83,.63);shape.lineTo(.43,.55);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:true,bevelThickness:.018,bevelSize:.025,bevelSegments:2,steps:1});
  const wing=add(g,geo,body);wing.position.y=.99;wing.rotation.x=Math.PI/2;wing.scale.x=side;
  for(let i=0;i<7;i++) {
    let x=.59+i*.102,v=.30+Math.max(0,i-3)*.059;const a=[x,1.024,v,x+.058,1.024,v+.015,x+.17,1.024,.58+i*.003,x+.091,1.024,.58+i*.003];
    for(let k=0;k<a.length;k+=3)a[k]*=side;
    let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(a,3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();const m=shiny([0xf0c9c6,0xdd4e5a,0x65afd6,0xf1e6df][i%4]);m.side=T.DoubleSide;add(g,geo,m);
  }
}
function birdDriver(g) {
  const d=new T.Group();g.add(d);d.position.set(0,.88,-.1);
  oval(d,violet,0,.25,0,.35,.43,.33);oval(d,lavender,0,.68,-.03,.405,.40,.36);
  oval(d,violet,0,.72,.11,.36,.33,.24);
  for(let s of [-1,1]){
    let tuft=add(d,new T.ConeGeometry(.11,.32,9),violet,s*.10,1.03,.067);tuft.rotation.z=-s*.52;tuft.rotation.x=.56;
    const cheek=oval(d,lavender,s*.307,.60,-.056,.087,.144,.19);cheek.rotation.z=-s*.25;
    let wing=oval(d,violet,s*.29,.30,-.16,.14,.14,.32);wing.rotation.x=-.36;wing.rotation.z=s*.3;
    const e=oval(d,white,s*.18,.74,-.30,.167,.184,.108);e.rotation.y=-s*.28;
    oval(d,black,s*.17,.74,-.397,.072,.103,.048);oval(d,white,s*.186,.78,-.433,.023,.028,.015);
  }
  oval(d,orange,0,.602,-.36,.17,.095,.19);
  const tail=oval(d,violet,0,.13,.29,.13,.10,.32);tail.rotation.x=-.48;return d;
}
export function makeKart(){
  const g=new T.Group(),wheels=[],steer=[];
  const paint=canvas(256),random=rng(875);paint.fillStyle='#a6a2ec';paint.fillRect(0,0,256,256);
  for(let j=0;j<32;j++){let x=random()*255,y=random()*180;paint.beginPath();paint.moveTo(x,y);for(let k=0;k<5;k++){x+=(random()-.45)*30;y+=8+random()*22;paint.lineTo(x,y);}paint.lineWidth=random()*4+.7;paint.strokeStyle=j%3?'rgba(59,47,143,.36)':'rgba(241,216,255,.5)';paint.stroke();}
  body.map=texture(paint);body.color.set(0x5857be);
  shell(g,[[-1.36,.29,.31,.47],[-1.10,.67,.23,.59],[-.60,.79,.23,.68],[.33,.91,.23,.83],[.87,.85,.25,.82],[1.22,.67,.30,.62]],body);
  shell(g,[[-1.43,.26,.34,.46],[-1.12,.58,.41,.61],[-.74,.52,.49,.71],[-.50,.36,.53,.72]],purple);
  cube(g,dark,0,.25,.02,1.47,.16,2.22);
  for(let s of [-1,1]){
    let side=oval(g,blue,s*.78,.46,.20,.27,.24,.83);side.rotation.z=s*.2;
    let trim=oval(g,purple,s*.875,.57,.12,.105,.08,.68);trim.rotation.x=-.04;
    let lamp=cube(g,new T.MeshStandardMaterial({color:0xff392f,emissive:0xb71306,emissiveIntensity:.7}),s*.54,.555,1.19,.33,.104,.042);lamp.rotation.y=s*-.15;
    cyl(g,metal,s*.53,.298,1.19,.134,.28,'z');cyl(g,dark,s*.53,.298,1.339,.091,.017,'z');
    wingShape(g,s);
  }
  const tc=canvas(256,96),rand=rng(1238);tc.fillStyle='#28272c';tc.fillRect(0,0,256,96);
  for(let i=0;i<1200;i++){tc.fillStyle=rand()<.5?'#323036':'#222125';tc.fillRect(rand()*256,rand()*96,rand()*3,2);}
  for(let i=-1;i<22;i++){
    tc.strokeStyle='#14151b';tc.lineWidth=4;tc.beginPath();tc.moveTo(i*14,0);tc.lineTo(i*14+8,41);tc.moveTo(i*14+8,55);tc.lineTo(i*14,96);tc.stroke();
  }
  const tire=shiny(0xffffff,0,.94);tire.map=texture(tc,true);
  for(let s of [-1,1])for(let rear of [false,true]){
    const w=new T.Group();g.add(w);w.position.set(s*(rear?.87:.80),rear?.38:.34,rear?.73:-.82);
    const spin=new T.Group();w.add(spin);wheels.push(spin);if(!rear)steer.push(w);
    const rad=rear?.378:.311,depth=rear?.38:.32;cyl(spin,tire,0,0,0,rad,depth,'x');
    const edge=s*(depth*.5+.007);
    cyl(spin,dark,edge,0,0,rad*.87,.019,'x');cyl(spin,metal,edge+s*.012,0,0,rad*.64,.023,'x');cyl(spin,blue,edge+s*.034,0,0,rad*.44,.023,'x');
    for(let i=0;i<6;i++){let a=i*TAU/6;let spoke=cube(spin,white,edge+s*.05,Math.sin(a)*rad*.36,Math.cos(a)*rad*.36,.025,rad*.12,rad*.44);spoke.rotation.x=-a;}
    cyl(spin,orange,edge+s*.06,0,0,rad*.19,.037,'x');
  }
  oval(g,dark,0,.69,-.05,.48,.16,.49);
  let seat=oval(g,dark,0,.84,.29,.42,.31,.14);seat.rotation.x=.21;
  for(let j=0;j<6;j++){const l=cube(g,metal,0,.787-j*.012,.72+j*.060,.73-j*.043,.028,.025);l.rotation.x=.18;}
  for(let si of [-1,1]){
    let brace=cube(g,purple,si*.63,.88,.46,.078,.24,.12);brace.rotation.z=-si*.24;
    let lower=oval(g,blue,si*.37,.73,.83,.34,.095,.34);lower.rotation.z=si*.08;
    let pin=cube(g,metal,si*.44,.65,1.09,.29,.027,.07);pin.rotation.x=.28;
  }
  const driver=birdDriver(g);const rim=add(g,new T.TorusGeometry(.255,.042,8,28),dark,0,.95,-.49);rim.rotation.x=-.8;
  cube(g,dark,0,.41,1.23,.81,.222,.04);
  add(g,new T.PlaneGeometry(.62,.171),plate(),0,.414,1.258);
  return {g,wheels,steer,driver};
}
function plume(g,m,x,y,z,width,length,sweep){
  const shape=new T.Shape();shape.moveTo(0,0);shape.bezierCurveTo(width*.65,length*.15,width*.8,length*.58,sweep,length);shape.bezierCurveTo(-width*.56,length*.72,-width*.52,length*.28,0,0);
  const p=add(g,new T.ShapeGeometry(shape,8),m,x,y,z);p.material.side=T.DoubleSide;return p;
}
export function starter(){
  const g=new T.Group(),wings=[],feathers=[0x322060,0x4b3082,0x4d3c97,0x59409b,0x354aab,0x393c8e].map(v=>shiny(v,.12));
  oval(g,blue,0,.18,0,.32,.31,.59);oval(g,purple,0,.45,.34,.25,.26,.25);
  oval(g,orange,0,.40,.545,.115,.076,.17);
  for(const s of [-1,1]){
    oval(g,white,s*.148,.49,.50,.089,.095,.053);oval(g,black,s*.154,.49,.543,.047,.06,.025);
    cyl(g,orange,s*.15,-.12,.04,.038,.36);
    const w=new T.Group();w.position.set(s*.18,.26,.03);g.add(w);wings.push(w);
    let shoulder=oval(w,blue,s*.42,.105,0,.66,.13,.36);shoulder.rotation.z=s*.20;
    for(let i=0;i<10;i++){
      const t=i/9, f=plume(w,feathers[(10-i)%6],s*(.34+t*.84),.13+t*.08,-.21+t*.51,.24,.72+t*.63,s*.06);
      f.rotation.order='ZXY';f.rotation.z=-s*(2.06-t*.64);f.rotation.x=-.66+t*.21;
    }
  }
  cube(g,dark,0,-.59,0,.69,.73,.61);
  for(let side of [-1,1])cube(g,metal,side*.355,-.59,0,.045,.74,.64);
  const lens=new T.MeshStandardMaterial({color:0xf21415,emissive:0xff0305,emissiveIntensity:1.65});
  cyl(g,black,0,-.59,.32,.24,.07,'z');oval(g,lens,0,-.59,.375,.162,.162,.064);
  const halo=new T.Sprite(new T.SpriteMaterial({map:glow(),color:0xff2909,transparent:true,opacity:.60,depthWrite:false,blending:T.AdditiveBlending}));halo.position.set(0,-.59,.43);halo.scale.set(.79,.79,1);g.add(halo);
  return {g,wings,lens,halo};
}
const bananaYellow=shiny(0xffd61e,0,.46),bananaInside=shiny(0xffee89),bananaTip=shiny(0x6a4720);
export function banana(){
  const g=new T.Group();let stalk=add(g,new T.ConeGeometry(.24,.87,9),bananaYellow,0,.59,0);stalk.rotation.z=-.10;
  cyl(g,bananaTip,.038,1.025,0,.043,.093);
  for(let j=0;j<4;j++){
    const geo=new T.BufferGeometry(),p=[],idx=[];
    for(let i=0;i<=10;i++){
      const t=i/10,w=.02+.195*Math.sin(Math.PI*t)**.72,l=.09+t*.72,y=.055+.39*(1-t)**3+.115*t**5;
      p.push(-w,y,l,0,y+.095*Math.sin(t*Math.PI),l,w,y,l);
      if(i){let a=i*3;idx.push(a-3,a,a+1,a-3,a+1,a-2,a-2,a+1,a+2,a-2,a+2,a-1);}
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();bananaInside.side=T.DoubleSide;let sk=add(g,geo,j%2?bananaYellow:bananaInside);sk.material.side=T.DoubleSide;sk.rotation.y=j*TAU/4+.21;
  }return g;
}
export function canister(){
  const g=new T.Group(),blueShell=shiny(0x143ac5,.43),light=shiny(0xb1e5ff,.48);
  let can=cyl(g,blueShell,0,.5,0,.322,.77);can.scale.z=.83;
  oval(g,blueShell,0,.868,0,.325,.17,.272);oval(g,blueShell,0,.139,0,.323,.15,.272);cyl(g,light,0,1.052,0,.137,.15);
  const c=canvas(128);c.fillStyle='#e6fbff';c.beginPath();
  for(let i=0;i<24;i++){let a=i*TAU/24,rad=i%2?42:54;c.lineTo(64+Math.cos(a)*rad,64+Math.sin(a)*rad);}c.closePath();c.fill();c.globalCompositeOperation='destination-out';c.beginPath();c.arc(64,64,25,0,TAU);c.fill();
  const mark=new T.MeshBasicMaterial({map:texture(c),transparent:true,depthWrite:false,side:T.DoubleSide});
  for(let s of [-1,1]){const face=add(g,new T.PlaneGeometry(.456,.456),mark,0,.54,s*.278);face.rotation.y=s<0?Math.PI:0;}
  return g;
}
