import * as THREE from '../../_shared/three.module.js';

// Forest Sprint: a complete, offline kart race built from procedural geometry.
const canvas = document.querySelector('#world');
const hud = document.querySelector('#hud');
const ctx = hud.getContext('2d');
const clockEl = document.querySelector('#clock');
const lapEl = document.querySelector('#lap');
const countdownEl = document.querySelector('#countdown');
const toastEl = document.querySelector('#toast');
const finishEl = document.querySelector('#finish');
const resultEl = document.querySelector('#result');
const helpEl = document.querySelector('#help');
const debugEl = document.querySelector('#debug');
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
let seed = 88317;
function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function rr(a,b){return a+(b-a)*rand();}
function pick(a){return a[Math.floor(rand()*a.length)];}

const renderer = new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
const quickPreview = new URLSearchParams(location.search).has('preview');
renderer.setPixelRatio(quickPreview?.65:Math.min(devicePixelRatio||1,1.35));
renderer.setSize(innerWidth,innerHeight,false);
renderer.shadowMap.enabled = !quickPreview;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#72b3ed');
scene.fog = new THREE.FogExp2('#a4c3d0',0.0027);
const camera = new THREE.PerspectiveCamera(69,innerWidth/innerHeight,0.1,900);
const hemi = new THREE.HemisphereLight('#cfe8ff','#827451',2.0);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff2d1',3.0);
sun.position.set(-68,100,-65);
sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-65;sun.shadow.camera.right=65;sun.shadow.camera.top=65;sun.shadow.camera.bottom=-65;
sun.shadow.camera.near=1;sun.shadow.camera.far=310;
sun.shadow.bias=-0.00016;
sun.shadow.normalBias=0.045;
scene.add(sun,sun.target);

function terrainHeight(x,z){
  return 0.026*z + 1.35*Math.sin(x*0.026+z*0.012) + .88*Math.cos(z*.044-x*.019)
    + .42*Math.sin(x*.095+z*.069)
    + 13*clamp((-x-14)/45,0,1)*Math.exp(-Math.pow((z+5)/70,2));
}
const points = [
  [0,0],[0,-55],[-15,-94],[-44,-114],[-59,-146],[-38,-168],[-8,-154],
  [2,-121],[24,-112],[35,-144],[64,-164],[93,-150],[106,-116],
  [88,-88],[55,-82],[42,-60],[64,-37],[70,-9],[50,16],[20,35],
  [-11,38],[-23,21],[-10,10]
].map(p=>V(p[0],0,p[1]));
const curve = new THREE.CatmullRomCurve3(points,true,'centripetal',.42);
const TRACK_STEPS=760, ROAD_W=17.5, SHOULDER_W=22.5;
const samples=[];
for(let i=0;i<TRACK_STEPS;i++){
  const q=curve.getPoint(i/TRACK_STEPS), t=curve.getTangent(i/TRACK_STEPS).normalize();
  samples.push({x:q.x,z:q.z,y:terrainHeight(q.x,q.z),nx:-t.z,nz:t.x,tx:t.x,tz:t.z});
}
function nearest(x,z){
  let best=Infinity, idx=0;
  for(let i=0;i<samples.length;i++){
    const s=samples[i],dx=s.x-x,dz=s.z-z,d=dx*dx+dz*dz;
    if(d<best){best=d;idx=i;}
  }
  const s=samples[idx];
  return {index:idx,dist:Math.sqrt(best),side:(x-s.x)*s.nx+(z-s.z)*s.nz,progress:idx/TRACK_STEPS,sample:s};
}
function trackPoint(t,offset=0){
  const s=samples[((Math.floor(t*TRACK_STEPS)%TRACK_STEPS)+TRACK_STEPS)%TRACK_STEPS];
  return V(s.x+s.nx*offset,terrainHeight(s.x+s.nx*offset,s.z+s.nz*offset),s.z+s.nz*offset);
}
const mat = (color,roughness=1,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const barkMat=mat('#6a5541'), pineDark=mat('#174537'), pineMid=mat('#265b3d'), pineLight=mat('#376743');
const rockMat=mat('#77756c'), dryGrass=mat('#a49a49'), leafGold=mat('#b98736'), leafOrange=mat('#bf672a');
const black=mat('#1b1c1d'), white=mat('#e1dccd'), wood=mat('#735039'), roofMat=mat('#8b3a24');

function texture(kind){
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d'), im=g.createImageData(512,512), d=im.data;
  for(let y=0;y<512;y++) for(let x=0;x<512;x++){
    const p=4*(y*512+x), n=rand(), waves=Math.sin(x*.042+y*.028)*.5+.5;
    if(kind==='dirt'){
      const v=40*n+18*waves+9*Math.sin(y*.017+x*.008);
      d[p]=129+v;d[p+1]=101+v*.8;d[p+2]=70+v*.68;
    } else if(kind==='grass'){
      const v=37*n+16*waves;
      d[p]=74+v;d[p+1]=89+v*.9;d[p+2]=34+v*.56;
    } else {
      const v=50*n+18*waves;
      d[p]=75+v;d[p+1]=61+v*.78;d[p+2]=43+v*.52;
    }
    d[p+3]=255;
  }
  g.putImageData(im,0,0);
  if(kind==='dirt'){
    for(let i=0;i<2900;i++){
      const x=rr(0,512),y=rr(0,512),r=rr(.3,2.6);
      g.fillStyle=rand()<.6?'#baa17e':'#786149';g.globalAlpha=rr(.15,.55);
      g.beginPath();g.ellipse(x,y,r*1.6,r,rr(0,6),0,Math.PI*2);g.fill();
    }
    g.globalAlpha=.12;g.fillStyle='#544537';
    g.fillRect(143,0,19,512);g.fillRect(351,0,23,512);
    for(let i=0;i<150;i++){
      g.fillStyle=rand()<.55?'#d7b47d':'#86674d';g.globalAlpha=rr(.12,.32);
      g.beginPath();g.ellipse(rr(0,512),rr(0,512),rr(4,25),rr(2,13),rr(0,7),0,7);g.fill();
    }
  } else if(kind==='grass'){
    for(let i=0;i<4100;i++){
      g.fillStyle=pick(['#bcb15a','#625938','#405f2d','#c58a3a']);g.globalAlpha=rr(.1,.36);
      g.fillRect(rr(0,512),rr(0,512),rr(1,4),rr(1,4));
    }
  }
  g.globalAlpha=1;
  const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
  return tex;
}
const dirtTex=texture('dirt'), grassTex=texture('grass'), barkTex=texture('bark');
grassTex.repeat.set(17,18);
const groundMat=new THREE.MeshStandardMaterial({map:grassTex,roughness:1,vertexColors:true});
const trackMat=new THREE.MeshStandardMaterial({map:dirtTex,color:'#e7d8c7',roughness:1,side:THREE.DoubleSide});
const shoulderMat=mat('#805e39');

function buildGround(){
  const verts=[],cols=[],uv=[],ix=[];
  const nx=95,nz=106,xmin=-190,xmax=220,zmin=-230,zmax=125;
  const green=new THREE.Color(),brown=new THREE.Color('#af8550');
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++){
    const x=lerp(xmin,xmax,i/nx),z=lerp(zmin,zmax,j/nz);
    verts.push(x,terrainHeight(x,z)-.11,z);uv.push(i/nx,j/nz);
    const ds=nearest(x,z).dist;
    green.setRGB(.61+rr(-.1,.07),.69+rr(-.1,.07),.31+rr(-.06,.06));
    green.lerp(brown,clamp((27-ds)/24,0,.84));
    cols.push(green.r,green.g,green.b);
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;ix.push(a,c,b,b,c,d);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(verts.length),3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.setIndex(ix);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,groundMat);mesh.receiveShadow=true;scene.add(mesh);
}
function buildRibbon(width,yoffset,material,uvScale){
  const verts=[],uv=[],ix=[];let distance=0;
  for(let k=0;k<=TRACK_STEPS;k++){
    const s=samples[k%TRACK_STEPS],prev=samples[(k-1+TRACK_STEPS)%TRACK_STEPS];
    if(k>0)distance+=Math.hypot(s.x-prev.x,s.z-prev.z);
    for(const side of [-1,1]){
      const x=s.x+s.nx*width*side/2,z=s.z+s.nz*width*side/2;
      verts.push(x,terrainHeight(x,z)+yoffset,z);
      uv.push(side<0?0:1,distance/uvScale);
    }
    if(k<TRACK_STEPS){const a=k*2;ix.push(a,a+2,a+1,a+1,a+2,a+3);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material);mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
buildGround();buildRibbon(SHOULDER_W,.005,shoulderMat,28);buildRibbon(ROAD_W,.043,trackMat,26);

// Dark banks make the edge of the course easier to read at racing speed.
const edgeGeo=new THREE.BoxGeometry(.46,.23,1);
const edgeMats=[mat('#9c7544'),mat('#6e5036')];
for(let side of [-1,1]){
  for(let i=0;i<TRACK_STEPS;i+=8){
    const s=samples[i],next=samples[(i+1)%TRACK_STEPS],x=s.x+s.nx*10.8*side,z=s.z+s.nz*10.8*side;
    if((i>25&&i<430)&&i%24!==0)continue;
    const m=new THREE.Mesh(edgeGeo,edgeMats[(i/8)&1]);
    m.position.set(x,terrainHeight(x,z)+.11,z);m.rotation.y=Math.atan2(next.x-s.x,next.z-s.z);
    m.scale.z=Math.hypot(next.x-s.x,next.z-s.z)*8.3;m.receiveShadow=true;scene.add(m);
  }
}

// Checkered start line across the near straight.
const startS=samples[8];
for(let row=0;row<2;row++)for(let col=0;col<18;col++){
  const u=-8.5+(col+.5)*17/18, v=(row-.5)*1.28;
  const x=startS.x+startS.nx*u+startS.tx*v,z=startS.z+startS.nz*u+startS.tz*v;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(17/18,1.3),((row+col)%2)?black:white);
  m.rotation.x=-Math.PI/2;m.rotation.z=-Math.atan2(startS.tx,startS.tz);
  m.position.set(x,terrainHeight(x,z)+.09,z);m.receiveShadow=true;scene.add(m);
}

function box(parent,w,h,d,material,x,y,z,cast=true){
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);o.position.set(x,y,z);
  o.castShadow=cast;o.receiveShadow=true;parent.add(o);return o;
}
function cyl(parent,r1,r2,h,material,x,y,z,segments=8){
  const o=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,segments),material);
  o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function addMountain(cx,cz,radius,height,color,snow){
  const verts=[],ix=[];const n=14;
  verts.push(cx,terrainHeight(cx,cz)+height,cz);
  for(let i=0;i<n;i++){
    const a=i/n*2*Math.PI,r=radius*(.83+.2*Math.sin(i*7.7));
    verts.push(cx+Math.cos(a)*r,-7+terrainHeight(cx,cz),cz+Math.sin(a)*r);
  }
  for(let i=0;i<n;i++)ix.push(0,i+1,(i+1)%n+1);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(ix);g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide,flatShading:true}));scene.add(m);
  if(snow){
    const tip=V(cx,terrainHeight(cx,cz)+height+.3,cz),snowVerts=[];
    for(let i=0;i<n;i++){
      const a=i/n*2*Math.PI, b=(i+1)/n*2*Math.PI;
      const h=terrainHeight(cx,cz)+height*(.68+.08*Math.sin(i*4.7));
      snowVerts.push(tip.x,tip.y,tip.z,cx+Math.cos(a)*radius*.25,h,cz+Math.sin(a)*radius*.25,cx+Math.cos(b)*radius*.25,h,cz+Math.sin(b)*radius*.25);
    }
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.Float32BufferAttribute(snowVerts,3));sg.computeVertexNormals();
    scene.add(new THREE.Mesh(sg,new THREE.MeshLambertMaterial({color:'#e6e0c5',side:THREE.DoubleSide,flatShading:true})));
  }
}
addMountain(-235,-465,240,74,'#53746c',false);
addMountain(135,-510,225,93,'#667c74',true);
addMountain(360,-520,235,61,'#577c68',false);

// Instanced firs and autumn trees keep a densely wooded course inexpensive to draw.
const treeCount=530, decidCount=130;
const trunkG=new THREE.CylinderGeometry(.22,.36,1,7), foliageG=new THREE.ConeGeometry(1,1,9),leafG=new THREE.IcosahedronGeometry(1,1);
const pineTrunks=new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({map:barkTex,roughness:1}),treeCount);
const foliage=[pineDark,pineMid,pineLight].map(m=>new THREE.InstancedMesh(foliageG,m,treeCount));
const decidTrunks=new THREE.InstancedMesh(trunkG,barkMat,decidCount);
const autumn=[new THREE.InstancedMesh(leafG,leafGold,decidCount),new THREE.InstancedMesh(leafG,leafOrange,decidCount)];
const dummy=new THREE.Object3D();let usedPines=0,usedDecid=0;
function treeAt(x,z,type='pine',size=1){
  const y=terrainHeight(x,z),height=rr(10,18)*size;
  if(type==='pine'){
    if(usedPines>=treeCount)return;const id=usedPines++;
    dummy.position.set(x,y+height*.36,z);dummy.scale.set(size,height*.72,size);dummy.rotation.y=rr(0,6.28);dummy.updateMatrix();pineTrunks.setMatrixAt(id,dummy.matrix);
    for(let j=0;j<3;j++){
      dummy.position.set(x,y+height*(.47+j*.18),z);
      dummy.scale.set(height*(.21-j*.042),height*(.40-j*.08),height*(.21-j*.042));
      dummy.rotation.y=rr(0,6.28);dummy.updateMatrix();foliage[j].setMatrixAt(id,dummy.matrix);
    }
  }else{
    if(usedDecid>=decidCount)return;const id=usedDecid++;
    dummy.position.set(x,y+height*.38,z);dummy.scale.set(size*.72,height*.76,size*.72);dummy.rotation.y=0;dummy.updateMatrix();decidTrunks.setMatrixAt(id,dummy.matrix);
    for(let j=0;j<2;j++){
      dummy.position.set(x+(j?-.8:.7)*size,y+height*(j?.83:.7),z+(j?.4:-.2)*size);
      dummy.scale.set(height*.26,height*.23,height*.25);dummy.rotation.y=rr(0,6);dummy.updateMatrix();autumn[j].setMatrixAt(id,dummy.matrix);
    }
  }
}
for(let i=0;i<1050&&(usedPines<treeCount||usedDecid<decidCount);i++){
  const x=rr(-185,210),z=rr(-225,112),distance=nearest(x,z).dist;
  if(distance<12.5||x*x+(z-7)*(z-7)<195)continue;
  if(usedDecid<decidCount && rand()<.19 && !(x>0&&x<60&&z>-35&&z<35))treeAt(x,z,'decid',rr(.8,1.25));
  else if(usedPines<treeCount)treeAt(x,z,'pine',rr(.7,1.35));
}
treeAt(-18,-16,'pine',1.55);treeAt(20,-14,'pine',1.5);
const startRock=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),rockMat);
startRock.position.set(23,terrainHeight(23,-53)+2.7,-53);startRock.scale.set(5,5.3,6.1);
startRock.rotation.set(.2,.42,.16);startRock.castShadow=true;startRock.receiveShadow=true;scene.add(startRock);
for(let i=0;i<7;i++){
  const m=new THREE.Mesh(new THREE.DodecahedronGeometry(1,0),rockMat);
  const x=rr(17,29),z=rr(-64,-46);m.position.set(x,terrainHeight(x,z)+rr(.6,1.6),z);
  m.scale.set(rr(1.5,3.0),rr(.9,2.0),rr(1.4,2.8));m.rotation.set(rr(0,1),rr(0,6),rr(0,1));m.castShadow=true;scene.add(m);
}
pineTrunks.count=usedPines;decidTrunks.count=usedDecid;
pineTrunks.castShadow=false;pineTrunks.receiveShadow=true;decidTrunks.castShadow=false;
scene.add(pineTrunks,decidTrunks);
for(const m of foliage){m.count=usedPines;m.castShadow=false;m.receiveShadow=true;scene.add(m);}
for(const m of autumn){m.count=usedDecid;m.castShadow=false;scene.add(m);}

const shrubG=new THREE.IcosahedronGeometry(1,0), shrubMat=[mat('#46653d'),mat('#677b36'),mat('#827c38')];
const shrubs=shrubMat.map(m=>new THREE.InstancedMesh(shrubG,m,120));let shrubCounts=[0,0,0];
for(let i=0;i<440;i++){
  const x=rr(-170,200),z=rr(-220,105),distance=nearest(x,z).dist;
  if(distance<11.5)continue;
  const k=Math.floor(rand()*3);if(shrubCounts[k]>=120)continue;
  dummy.position.set(x,terrainHeight(x,z)+.5,z);dummy.scale.set(rr(.4,1.25),rr(.35,1.1),rr(.4,1.25));dummy.rotation.y=rr(0,6);dummy.updateMatrix();
  shrubs[k].setMatrixAt(shrubCounts[k]++,dummy.matrix);
}
shrubs.forEach((m,i)=>{m.count=shrubCounts[i];m.receiveShadow=true;scene.add(m);});

// Rocks, wildflowers and the lake add small landmarks seen around the road.
const stones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),rockMat,150);let stoneCount=0;
for(let i=0;i<420&&stoneCount<150;i++){
  const x=rr(-175,205),z=rr(-225,105);if(nearest(x,z).dist<11)continue;
  dummy.position.set(x,terrainHeight(x,z)+.4,z);dummy.rotation.set(rr(0,1),rr(0,6),rr(0,1));
  dummy.scale.set(rr(.3,1.6),rr(.2,.75),rr(.4,1.5));dummy.updateMatrix();stones.setMatrixAt(stoneCount++,dummy.matrix);
}stones.count=stoneCount;stones.castShadow=true;stones.receiveShadow=true;scene.add(stones);
const flowerMat=[mat('#e4cb64'),mat('#f9eee5'),mat('#ae83b4')];
const flowers=flowerMat.map(m=>new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.13,0),m,100));let flowerCounts=[0,0,0];
for(let i=0;i<360;i++){
  const x=rr(-170,200),z=rr(-220,105);if(nearest(x,z).dist<10.5)continue;
  const k=Math.floor(rand()*3);if(flowerCounts[k]>=100)continue;
  dummy.position.set(x,terrainHeight(x,z)+.2,z);dummy.scale.setScalar(rr(.7,1.8));dummy.updateMatrix();flowers[k].setMatrixAt(flowerCounts[k]++,dummy.matrix);
}flowers.forEach((m,i)=>{m.count=flowerCounts[i];scene.add(m);});

function makeLake(){
  const x=47,z=-95,rX=24,rZ=48,verts=[x,terrainHeight(x,z)-.2,z],ids=[];
  for(let i=0;i<40;i++){
    const a=i/40*2*Math.PI,xx=x+Math.cos(a)*rX,zz=z+Math.sin(a)*rZ;
    verts.push(xx,terrainHeight(xx,zz)+.08,zz);if(i>0)ids.push(0,i,i+1);
  }ids.push(0,40,1);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:'#347e9c',roughness:.24,metalness:.28,transparent:true,opacity:.78,side:THREE.DoubleSide}));scene.add(m);
}
makeLake();

function cottage(x,z,angle=0,scale=1){
  const root=new THREE.Group();root.position.set(x,terrainHeight(x,z),z);root.rotation.y=angle;root.scale.setScalar(scale);scene.add(root);
  box(root,11,5,8,wood,0,2.5,0);
  for(let h of [-1,1]){
    const roof=box(root,8.1,.38,10.4,roofMat,h*3.15,6.65,0);
    roof.rotation.z=h*.65;
  }
  for(let side of [-1,1])for(let j=0;j<7;j++){
    box(root,.13,.13,8.2,mat('#9c7045'),side*5.56,.35+j*.72,0,false);
  }
  box(root,1.9,3.2,.2,mat('#402e22'),-3.05,1.6,-4.13);
  for(let k of [-1,1]){
    box(root,1.4,1.4,.12,mat('#e3c16a'),k*2.6,3.25,-4.16);
    box(root,1.6,.12,.2,black,k*2.6,3.25,-4.28,false);
    box(root,.12,1.6,.2,black,k*2.6,3.25,-4.28,false);
  }
  cyl(root,.55,.55,2,mat('#755c50'),2.8,7.7,1.5,6);
}
cottage(-86,-105,.4,1.1);cottage(128,-106,-.6,1.3);cottage(16,64,1.2,1);

// Lantern signals and flying purple raven at the start.
const signal=new THREE.Group();signal.position.set(-5.5,terrainHeight(-5.5,-26),-26);scene.add(signal);
cyl(signal,.12,.16,8,black,0,4,0);
box(signal,1.25,3.6,.7,black,0,6.8,0);
const lamps=[new THREE.MeshBasicMaterial({color:'#fd1a09'}),new THREE.MeshBasicMaterial({color:'#e89510'}),new THREE.MeshBasicMaterial({color:'#31f836'})];
const lampDisks=[];
for(let i=0;i<3;i++){
  const c=new THREE.Mesh(new THREE.SphereGeometry(.29,12,8),lamps[i]);c.position.set(0,7.85-i*.96,.42);signal.add(c);lampDisks.push(c);
}
const raven=new THREE.Group();raven.position.set(-5.5,terrainHeight(-5.5,-26)+10,-26);scene.add(raven);
const ravenMat=mat('#352583'),wingMat=mat('#292a8c'),billMat=mat('#c89b34');
const body=new THREE.Mesh(new THREE.IcosahedronGeometry(.65,1),ravenMat);body.scale.set(.7,.65,1.5);raven.add(body);
const head=new THREE.Mesh(new THREE.IcosahedronGeometry(.38,1),ravenMat);head.position.set(0,.18,-.75);raven.add(head);
const beak=new THREE.Mesh(new THREE.ConeGeometry(.2,.58,4),billMat);beak.rotation.x=-Math.PI/2;beak.position.set(0,.1,-1.16);raven.add(beak);
const birdWings=[];
for(let side of [-1,1]){
  const pivot=new THREE.Group();pivot.position.x=side*.4;raven.add(pivot);birdWings.push({pivot,side});
  const wing=new THREE.Mesh(new THREE.ConeGeometry(.72,3.5,3),wingMat);wing.rotation.z=side*Math.PI/2;wing.position.x=side*1.7;wing.scale.z=.3;pivot.add(wing);
  for(let j=0;j<4;j++){
    const feather=new THREE.Mesh(new THREE.ConeGeometry(.22,1.1,3),ravenMat);
    feather.rotation.z=side*1.12;feather.position.set(side*(1.1+j*.5),-.4,0);pivot.add(feather);
  }
}

// Nitro bottles, gold stars, and fallen logs are tied to real gameplay effects.
const pickups=[], hazards=[];
const bottleMat=new THREE.MeshStandardMaterial({color:'#23c8f1',metalness:.22,roughness:.28,emissive:'#0064a0',emissiveIntensity:.6});
const starMat=new THREE.MeshStandardMaterial({color:'#fbc52d',metalness:.4,roughness:.2,emissive:'#8f4e04',emissiveIntensity:.36});
function starGeometry(){
  const shape=new THREE.Shape();
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5-Math.PI/2,r=i%2?.48:1;
    if(i===0)shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);
    else shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);
  }shape.closePath();return new THREE.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:true,bevelSize:.08,bevelThickness:.07,bevelSegments:1});
}
const starG=starGeometry();
function addPickup(t,kind,off=0){
  const p=trackPoint(t,off),group=new THREE.Group();group.position.set(p.x,p.y+1.25,p.z);
  if(kind==='nitro'){
    cyl(group,.32,.32,1.0,bottleMat,0,0,0,8);
    cyl(group,.14,.14,.24,white,0,.6,0,8);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.56,.055,5,20),bottleMat);ring.rotation.x=Math.PI/2;group.add(ring);
  }else{const star=new THREE.Mesh(starG,starMat);star.position.set(0,0,-.1);group.add(star);}
  scene.add(group);pickups.push({group,p,kind,active:true,respawn:0,baseY:p.y+1.25});
}
for(const [t,k,o] of [[.085,'nitro',-1],[.18,'star',2],[.30,'nitro',1],[.40,'star',-2],[.54,'nitro',-1],[.69,'star',2],[.79,'nitro',2],[.91,'star',0]])addPickup(t,k,o);
function addHazard(t,off=0){
  const p=trackPoint(t,off),g=new THREE.Group();g.position.copy(p);g.position.y+=.45;
  const trunk=cyl(g,.34,.42,2.8,barkMat,0,0,0,10);trunk.rotation.z=Math.PI/2;
  g.rotation.y=rr(-1,1);scene.add(g);hazards.push({g,p,r:1.7});
}
addHazard(.24,4);addHazard(.47,-3);addHazard(.72,3.5);

// Purple raven kart, modeled so that its rear and broad blue wings fill the chase view.
const kart=new THREE.Group();scene.add(kart);
const kartBody=mat('#65417e',.65,.12),kartTop=mat('#7c4e94',.48,.12),metal=mat('#adb1b0',.35,.62),red=mat('#db3326',.33),blueWing=mat('#292f99',.68),tire=mat('#202226',1);
const chassis=box(kart,2.2,.48,3.35,kartBody,0,.75,0);chassis.geometry.computeVertexNormals();
box(kart,2.03,.24,2.0,kartTop,0,1.04,-.28);
box(kart,2.55,.16,.34,blueWing,0,.9,1.53);
box(kart,.36,.42,1.3,metal,-1.02,.85,0);
box(kart,.36,.42,1.3,metal,1.02,.85,0);
const nose=box(kart,1.64,.25,.73,kartTop,0,.72,-1.62);nose.rotation.x=-.08;
for(let x of [-1.12,1.12])for(let z of [-1.03,1.08]){
  const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.54,.54,.42,16),tire);
  wheel.rotation.z=Math.PI/2;wheel.position.set(x,.54,z);wheel.castShadow=true;wheel.receiveShadow=true;kart.add(wheel);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.44,12),metal);
  hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);kart.add(hub);
}
box(kart,.34,.23,.12,red,-.73,1.0,1.64);box(kart,.34,.23,.12,red,.73,1.0,1.64);
box(kart,.83,.22,.11,white,0,.7,1.73);
box(kart,.33,.17,.11,mat('#6c3574'),0,.7,1.82,false);
const driver=new THREE.Group();driver.position.set(0,1.17,.15);kart.add(driver);
const purple=mat('#7551ae'),purpleLight=mat('#9162bd');
const torso=new THREE.Mesh(new THREE.ConeGeometry(.55,1.2,7),purple);torso.rotation.x=Math.PI;torso.position.y=.43;driver.add(torso);
const dhead=new THREE.Mesh(new THREE.IcosahedronGeometry(.43,1),purpleLight);dhead.position.y=1.1;driver.add(dhead);
for(let side of [-1,1]){
  const wing=new THREE.Mesh(new THREE.ConeGeometry(.63,1.95,4),blueWing);
  wing.rotation.z=side*Math.PI/2;wing.rotation.x=.1;wing.position.set(side*.98,.68,.23);wing.scale.z=.24;driver.add(wing);
  for(let j=0;j<3;j++){
    const f=new THREE.Mesh(new THREE.ConeGeometry(.13,.55,3),purpleLight);
    f.rotation.z=side*1.24;f.position.set(side*(.85+j*.43),.37,.4);driver.add(f);
  }
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),white);eye.position.set(side*.19,1.16,-.36);driver.add(eye);
}
const cap=new THREE.Mesh(new THREE.ConeGeometry(.32,.64,6),purple);cap.position.y=1.55;driver.add(cap);

const smokeG=new THREE.SphereGeometry(.14,5,4),smokeMat=new THREE.MeshBasicMaterial({color:'#bda487',transparent:true,opacity:.5,depthWrite:false});
const particles=[];
for(let i=0;i<70;i++){
  const mesh=new THREE.Mesh(smokeG,smokeMat.clone());mesh.visible=false;scene.add(mesh);
  particles.push({mesh,life:0,vx:0,vy:0,vz:0});
}
let partCursor=0;
function puff(x,y,z,color='#bda487',size=.18){
  const p=particles[partCursor++%particles.length];p.life=rr(.35,.8);p.mesh.visible=true;
  p.mesh.position.set(x,y,z);p.mesh.scale.setScalar(size*rr(.7,1.4)/.14);
  p.mesh.material.color.set(color);p.mesh.material.opacity=.55;
  p.vx=rr(-1.5,1.5);p.vy=rr(.4,1.8);p.vz=rr(-1.5,1.5);
}

// Sound is synthesized locally; the browser enables it on the first key press.
let audio=null,engineOsc=null,engineGain=null;
function unlockAudio(){
  if(audio)return;
  try{
    audio=new (window.AudioContext||window.webkitAudioContext)();
    engineOsc=audio.createOscillator();engineOsc.type='sawtooth';engineOsc.frequency.value=42;
    engineGain=audio.createGain();engineGain.gain.value=0;
    const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=210;
    engineOsc.connect(filter);filter.connect(engineGain);engineGain.connect(audio.destination);engineOsc.start();
  }catch{audio=null;}
}
function tone(freq=.5,duration=.12,type='sine',volume=.12){
  if(!audio)return;
  const o=audio.createOscillator(),g=audio.createGain(),now=audio.currentTime;
  o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(Math.max(50,freq*.75),now+duration);
  g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.001,now+duration);
  o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+duration+.01);
}
const keys=new Set();
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
  if(!e.repeat&&k==='r')restart();
  if(!e.repeat&&k==='h')helpEl.style.display=helpEl.style.display==='none'?'block':'none';
  keys.add(k);unlockAudio();if(audio?.state==='suspended')audio.resume();
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>keys.clear());
const down=(...names)=>names.some(n=>keys.has(n));
const state={phase:'ready',startTime:performance.now(),raceTime:0,lap:1,laps:3,checkpoint:0,routeDistance:0,
  x:0,z:4,heading:0,speed:0,steer:0,progress:0,boost:22,boosting:false,drifting:false,
  driftCharge:0,offroad:false,score:0,lastPickup:0,damage:0,toastUntil:0,lastCross:-100};
let previousProgress=0,frame=0,fpsTime=performance.now(),last=performance.now();
function message(textValue,sec=1.7){toastEl.textContent=textValue;toastEl.style.opacity='1';state.toastUntil=performance.now()+sec*1000;}
function restart(){
  Object.assign(state,{phase:'ready',startTime:performance.now(),raceTime:0,lap:1,checkpoint:0,routeDistance:0,
    x:0,z:4,heading:0,speed:0,steer:0,progress:0,boost:22,boosting:false,drifting:false,
    driftCharge:0,offroad:false,score:0,lastPickup:0,damage:0,toastUntil:0,lastCross:-100});
  previousProgress=0;clockEl.hidden=true;lapEl.hidden=true;finishEl.style.display='none';toastEl.style.opacity='0';
  for(const p of pickups){p.active=true;p.group.visible=true;p.respawn=0;}
  kart.position.set(0,terrainHeight(0,4),4);camera.position.set(0,terrainHeight(0,4)+5,12);
}
restart();

function updatePhysics(dt,now){
  const elapsed=(now-state.startTime)/1000;
  if(state.phase==='ready'){
    if(elapsed<.78){countdownEl.textContent='Auf die Plätze!';lampDisks.forEach((o,i)=>o.material.color.set(i===0?'#ed170e':'#2d251f'));}
    else if(elapsed<1.62){countdownEl.textContent='Fertig?';lampDisks.forEach((o,i)=>o.material.color.set(i===1?'#f5a21d':'#2d251f'));}
    else if(elapsed<2.22){countdownEl.textContent='Los!';lampDisks.forEach((o,i)=>o.material.color.set(i===2?'#4fff19':'#2d251f'));}
    else {state.phase='racing';state.startTime=now;clockEl.hidden=false;lapEl.hidden=false;countdownEl.textContent='';tone(580,.17,'triangle',.14);}
  }
  if(state.phase==='racing'){
    state.raceTime=(now-state.startTime)/1000;
    const throttle=down('w','arrowup')?1:0,brake=down('s','arrowdown')?1:0;
    const turn=(down('a','arrowleft')?1:0)-(down('d','arrowright')?1:0);
    const road=nearest(state.x,state.z);state.offroad=road.dist>ROAD_W*.51;
    const maxSpeed=state.offroad?17:33;
    state.drifting=down(' ')&&Math.abs(turn)>0&&state.speed>10&&!state.offroad;
    state.boosting=down('shift')&&state.boost>0&&state.speed>4;
    if(state.boosting)state.boost=Math.max(0,state.boost-26*dt);
    const accel=state.boosting?31:19;
    if(throttle)state.speed+=accel*dt;
    else state.speed-=6.2*dt;
    if(brake)state.speed-=state.speed>1?29*dt:12*dt;
    if(state.offroad)state.speed-=8*dt;
    state.speed=clamp(state.speed,-7,state.boosting?48:maxSpeed);
    if(state.speed<0&&!brake)state.speed=Math.min(0,state.speed+8*dt);
    const steerTarget=turn*(state.drifting?1.25:1);
    state.steer=lerp(state.steer,steerTarget,1-Math.exp(-7*dt));
    state.heading+=state.steer*state.speed*dt*(state.drifting?.032:.023);
    if(state.drifting){
      state.driftCharge=Math.min(100,state.driftCharge+29*dt);
      if(frame%5===0){puff(state.x+rr(-.8,.8),terrainHeight(state.x,state.z)+.26,state.z+rr(-.8,.8),'#aaa3a3',.25);}
    }else if(state.driftCharge>0){
      if(state.driftCharge>15){state.boost=clamp(state.boost+state.driftCharge*.36,0,100);tone(550,.11,'triangle',.08);message('Drift-Turbo!');}
      state.driftCharge=0;
    }
    const vx=-Math.sin(state.heading)*state.speed,vz=-Math.cos(state.heading)*state.speed;
    state.x+=vx*dt;state.z+=vz*dt;
    state.x=clamp(state.x,-180,207);state.z=clamp(state.z,-222,108);
    const route=nearest(state.x,state.z);state.progress=route.progress;
    let progressStep=state.progress-previousProgress;
    if(progressStep<-.5)progressStep+=1;
    if(progressStep>.5)progressStep-=1;
    const forward=route.dist<ROAD_W*.8&&progressStep>0&&progressStep<.04&&state.speed>1;
    if(forward)state.routeDistance+=progressStep;
    if(forward&&state.routeDistance>.23&&state.progress>.24&&state.progress<.43&&state.checkpoint===0)state.checkpoint=1;
    if(forward&&state.routeDistance>.48&&state.progress>.49&&state.progress<.69&&state.checkpoint===1)state.checkpoint=2;
    if(forward&&state.routeDistance>.73&&state.progress>.74&&state.progress<.94&&state.checkpoint===2)state.checkpoint=3;
    if(previousProgress>.94&&state.progress<.06&&state.checkpoint===3&&state.routeDistance>.94&&state.raceTime-state.lastCross>12){
      state.lastCross=state.raceTime;state.checkpoint=0;
      state.routeDistance=0;
      if(state.lap>=state.laps){
        state.phase='finished';state.speed=0;finishEl.style.display='block';
        resultEl.textContent=`${timeString(state.raceTime)} · ${state.score} stars`;
        tone(630,.3,'triangle',.18);setTimeout(()=>tone(840,.5,'triangle',.16),180);
      }else{state.lap++;message(`Runde ${state.lap}!`,2);tone(740,.28,'triangle',.13);}
    }
    previousProgress=state.progress;
    for(const p of pickups){
      if(!p.active){if(state.raceTime>p.respawn){p.active=true;p.group.visible=true;}continue;}
      if(Math.hypot(state.x-p.p.x,state.z-p.p.z)<2.15){
        p.active=false;p.group.visible=false;p.respawn=state.raceTime+13;
        if(p.kind==='nitro'){state.boost=clamp(state.boost+40,0,100);message('Nitro +40');tone(860,.18,'sine',.14);}
        else{state.score++;state.boost=clamp(state.boost+12,0,100);message('Stern eingesammelt!');tone(1050,.2,'triangle',.13);}
      }
    }
    state.damage=Math.max(0,state.damage-dt);
    if(state.damage===0)for(const h of hazards){
      if(Math.hypot(state.x-h.p.x,state.z-h.p.z)<h.r+1){
        state.speed*=.42;state.damage=1.4;message('Achtung, Hindernis!');tone(110,.2,'sawtooth',.2);
        for(let i=0;i<11;i++)puff(state.x,terrainHeight(state.x,state.z)+.7,state.z,'#a47a4c',.25);
        break;
      }
    }
    if(frame%4===0&&state.speed>10){
      puff(state.x+rr(-.75,.75),terrainHeight(state.x,state.z)+.23,state.z+rr(-.75,.75),state.boosting?'#57d9fc':'#a98764',state.boosting?.22:.15);
    }
    if(engineOsc&&engineGain){
      engineOsc.frequency.setTargetAtTime(41+Math.abs(state.speed)*2.65,audio.currentTime,.08);
      engineGain.gain.setTargetAtTime(.012+Math.abs(state.speed)*.0009,audio.currentTime,.08);
    }
  }else if(engineGain&&audio)engineGain.gain.setTargetAtTime(0,audio.currentTime,.12);
  if(now>state.toastUntil)toastEl.style.opacity='0';
  kart.position.set(state.x,terrainHeight(state.x,state.z)+.02+Math.sin(now*.017)*.018,state.z);
  kart.rotation.y=state.heading;kart.rotation.z=-state.steer*clamp(state.speed/30,0,1)*.08;
  driver.rotation.z=state.steer*.14;
  const rear=V(Math.sin(state.heading),0,Math.cos(state.heading));
  const target=V(state.x,terrainHeight(state.x,state.z)+1.8,state.z).addScaledVector(rear,0);
  const desired=V(state.x,terrainHeight(state.x,state.z)+4.0,state.z).addScaledVector(rear,7.5);
  camera.position.lerp(desired,1-Math.exp(-4.5*dt));
  camera.lookAt(target.clone().addScaledVector(rear,-11));
  sun.position.set(state.x-68,terrainHeight(state.x,state.z)+100,state.z-65);
  sun.target.position.set(state.x,terrainHeight(state.x,state.z),state.z);
  sun.target.updateMatrixWorld();
}
function timeString(t){const m=Math.floor(t/60).toString().padStart(2,'0'),s=Math.floor(t%60).toString().padStart(2,'0'),ms=Math.floor(t%1*1000).toString().padStart(3,'0');return `${m}:${s}.${ms}`;}

function resize(){
  renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  const pixelRatio=Math.min(devicePixelRatio||1,2);hud.width=Math.round(innerWidth*pixelRatio);hud.height=Math.round(innerHeight*pixelRatio);
  hud.style.width=innerWidth+'px';hud.style.height=innerHeight+'px';ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
}
window.addEventListener('resize',resize);resize();

function drawHud(now){
  const w=innerWidth,h=innerHeight;ctx.clearRect(0,0,w,h);
  ctx.save();
  // World shaped minimap: pale line with a bright marker just as in the race recording.
  const scale=Math.min(w/1280,h/720),mapW=155*scale,mapH=126*scale;
  const mapX=16*scale,mapY=h-mapH-12*scale;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const s of samples){minX=Math.min(minX,s.x);maxX=Math.max(maxX,s.x);minZ=Math.min(minZ,s.z);maxZ=Math.max(maxZ,s.z);}
  const tr=(s)=>({x:mapX+8*scale+(s.x-minX)/(maxX-minX)*(mapW-16*scale),y:mapY+5*scale+(s.z-minZ)/(maxZ-minZ)*(mapH-10*scale)});
  ctx.beginPath();samples.forEach((s,i)=>{const q=tr(s);if(i===0)ctx.moveTo(q.x,q.y);else ctx.lineTo(q.x,q.y);});ctx.closePath();
  ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#2c2c2a9c';ctx.lineWidth=4.4*scale;ctx.stroke();
  ctx.strokeStyle='#d0d1cddd';ctx.lineWidth=1.7*scale;ctx.stroke();
  const kartMark=tr(nearest(state.x,state.z).sample);
  ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(kartMark.x,kartMark.y,3.2*scale,0,7);ctx.fill();
  ctx.fillStyle='#db238e';ctx.beginPath();ctx.arc(kartMark.x,kartMark.y,1.9*scale,0,7);ctx.fill();

  if(state.phase!=='ready'){
    // Steering arrow at the top and a larger turn cue as the next bend approaches.
    const future=samples[(Math.floor(state.progress*TRACK_STEPS)+32)%TRACK_STEPS];
    const desiredHeading=Math.atan2(-future.tx,-future.tz);
    let diff=desiredHeading-state.heading;while(diff>Math.PI)diff-=Math.PI*2;while(diff< -Math.PI)diff+=Math.PI*2;
    const ax=w/2+clamp(diff,-.85,.85)*55*scale,ay=29*scale;
    ctx.save();ctx.translate(ax,ay);ctx.rotate(-clamp(diff,-.7,.7)*.22);
    ctx.beginPath();ctx.moveTo(0,-19*scale);ctx.lineTo(20*scale,14*scale);ctx.lineTo(0,4*scale);ctx.lineTo(-20*scale,14*scale);ctx.closePath();
    const grad=ctx.createLinearGradient(0,-20*scale,0,15*scale);grad.addColorStop(0,'#f9440c');grad.addColorStop(.55,'#ffbf12');grad.addColorStop(1,'#fff16b');
    ctx.fillStyle=grad;ctx.fill();ctx.strokeStyle='#432938';ctx.lineWidth=1.2*scale;ctx.stroke();ctx.restore();
    // Open arc speed and nitro gauge with current place in the center.
    const cx=w-76*scale,cy=h-72*scale,r=54*scale;
    ctx.lineWidth=17*scale;ctx.strokeStyle='#343236a4';ctx.beginPath();ctx.arc(cx,cy,r,.68*Math.PI,2.34*Math.PI);ctx.stroke();
    ctx.lineWidth=14*scale;const gauge=ctx.createLinearGradient(cx-r,cy+r,cx+r,cy-r);gauge.addColorStop(0,'#f8eb2c');gauge.addColorStop(.55,'#f3a313');gauge.addColorStop(1,'#e64a14');
    ctx.strokeStyle=gauge;ctx.beginPath();ctx.arc(cx,cy,r,.68*Math.PI,(.68+1.66*clamp(Math.abs(state.speed)/43,0,1))*Math.PI);ctx.stroke();
    for(let i=0;i<12;i++){
      const a=(.68+i*1.66/11)*Math.PI;const inner=r-11*scale,outer=r+9*scale;
      ctx.strokeStyle='#4d3926af';ctx.lineWidth=.8*scale;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*inner,cy+Math.sin(a)*inner);ctx.lineTo(cx+Math.cos(a)*outer,cy+Math.sin(a)*outer);ctx.stroke();
    }
    ctx.fillStyle='white';ctx.font=`bold ${30*scale}px Arial`;ctx.textAlign='center';ctx.shadowColor='#30251d';ctx.shadowBlur=3;ctx.fillText('1',cx,cy+10*scale);
    ctx.shadowBlur=0;ctx.font=`bold ${11*scale}px Arial`;ctx.fillText(Math.round(Math.abs(state.speed)*3.2)+' km/h',cx,cy+31*scale);
    ctx.strokeStyle='#52d6ed';ctx.lineWidth=4*scale;ctx.beginPath();ctx.arc(cx,cy,r+14*scale,.72*Math.PI,(.72+1.55*state.boost/100)*Math.PI);ctx.stroke();
    ctx.fillStyle='#8bdffc';ctx.font=`bold ${11*scale}px Arial`;ctx.fillText('NITRO',cx,cy-r-18*scale);
    if(state.drifting){ctx.fillStyle='#fce471';ctx.font=`bold ${13*scale}px Arial`;ctx.fillText('DRIFT',cx,cy+r+20*scale);}
    if(audio){ctx.fillStyle='#ee992b';ctx.font=`${17*scale}px Arial`;ctx.textAlign='left';ctx.fillText('♫',cx-110*scale,cy+44*scale);}
    clockEl.textContent=timeString(state.raceTime);
    lapEl.innerHTML=`1&nbsp; ${state.lap} <span id="flag"></span>`;
  }
  ctx.restore();
}
function tick(now){
  const dt=Math.min((now-last)/1000,.05);last=now;frame++;
  updatePhysics(dt,now);
  for(const p of pickups)if(p.active){p.group.rotation.y+=dt*1.5;p.group.position.y=p.baseY+.2*Math.sin(now*.004+p.p.x);}
  raven.position.y=terrainHeight(-5.5,-26)+10+Math.sin(now*.002)*.5;
  birdWings.forEach(({pivot,side})=>pivot.rotation.z=side*(.2+Math.sin(now*.009)*.38));
  for(const p of particles){if(p.life<=0)continue;p.life-=dt;p.mesh.position.x+=p.vx*dt;p.mesh.position.y+=p.vy*dt;p.mesh.position.z+=p.vz*dt;
    p.mesh.scale.multiplyScalar(1+dt*.9);p.mesh.material.opacity=Math.max(0,p.life*.52);if(p.life<=0)p.mesh.visible=false;}
  renderer.render(scene,camera);drawHud(now);
  if(now-fpsTime>1000){debugEl.textContent=`FPS: ${Math.round(frame*1000/(now-fpsTime))} — ${Math.round(renderer.info.render.triangles/1000)} Tsd. Dreiecke, Ping: 0 ms`;frame=0;fpsTime=now;}
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
