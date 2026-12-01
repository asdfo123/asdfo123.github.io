import * as THREE from '../../_shared/three.module.js';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8bb4d3);
scene.fog = new THREE.FogExp2(0x9aa995, 0.0035);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 500);
const hemi = new THREE.HemisphereLight(0xc8e4ff, 0x51402a, 1.65); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffdfaa, 3.0); sun.position.set(-45, 75, -25); sun.castShadow = true;
sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-72; sun.shadow.camera.right=72; sun.shadow.camera.top=72; sun.shadow.camera.bottom=-72; sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.035; scene.add(sun);

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
let seed=9481; function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}

function makeNoiseTexture(base, colors, size=256, scale=1) {
  const c=document.createElement('canvas'); c.width=c.height=size; const ctx=c.getContext('2d');
  ctx.fillStyle=base;ctx.fillRect(0,0,size,size);
  for(let i=0;i<11000;i++){const col=colors[(rand()*colors.length)|0];ctx.globalAlpha=.08+rand()*.3;ctx.fillStyle=col;const s=1+rand()*scale*4;ctx.fillRect(rand()*size,rand()*size,s,s);}
  for(let i=0;i<85;i++){ctx.globalAlpha=.025+rand()*.08;ctx.fillStyle='#20180e';ctx.beginPath();ctx.ellipse(rand()*size,rand()*size,4+rand()*20,1+rand()*4,rand()*3,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1; const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=8;return tex;
}
const dirtTex=makeNoiseTexture('#79502c',['#b17938','#9e642e','#51381f','#d0944c','#302719'],256,1.2);
dirtTex.repeat.set(2.2,38);
const grassTex=makeNoiseTexture('#52643a',['#7a8542','#263d28','#9b8a49','#314d31','#baa45d'],256,1.5); grassTex.repeat.set(40,40);
const barkTex=makeNoiseTexture('#493629',['#816043','#251e1a','#aa8357'],128,1);
const trackMat=new THREE.MeshStandardMaterial({map:dirtTex,roughness:1});
const earthMat=new THREE.MeshStandardMaterial({map:grassTex,roughness:1});
const barkMat=new THREE.MeshStandardMaterial({map:barkTex,roughness:1});

// A complete alpine rally circuit: deep forest, farm lane, open valley and stone bridge.
const routePoints=[
  [0,0,0],[0,0,-24],[5,1,-51],[23,1,-73],[51,2,-80],[77,1,-66],[88,0,-40],[82,0,-13],
  [62,1,3],[54,3,26],[66,5,52],[92,4,68],[122,3,64],[144,2,44],[146,1,17],[132,1,-3],
  [115,1,-28],[121,1,-55],[145,2,-72],[170,3,-68],[193,2,-50],[206,1,-24],[200,1,0],[184,2,20],
  [174,3,43],[184,4,68],[207,3,87],[235,2,82],[255,2,61],[251,2,37],[231,1,19],[220,0,-7],
  [231,1,-31],[253,3,-48],[275,3,-39],[289,2,-16],[281,1,9],[261,1,26],[258,1,51],[276,2,72],
  [303,2,79],[329,1,65],[340,0,39],[331,0,15],[310,0,-5],[302,0,-31],[315,1,-55],[339,2,-68],
  [362,2,-56],[376,1,-30],[368,0,-4],[349,0,15],[343,1,40],[360,1,61],[385,1,70],[410,0,54],
  [420,0,27],[409,0,3],[390,0,-17],[394,0,-42],[416,1,-61],[443,1,-59],[459,0,-39],[454,0,-12],
  [435,0,7],[433,0,32],[451,0,51],[472,0,42],[479,0,17],[463,0,-1],[444,0,-10],[429,0,-1],
  [401,0,0],[370,0,2],[339,0,0],[308,0,-1],[276,0,-1],[244,0,-2],[211,0,-1],[177,0,-1],[142,0,-1],[109,0,-1],[75,0,-1],[42,0,-1],[17,0,-1]
].map(p=>new THREE.Vector3(...p));
const curve=new THREE.CatmullRomCurve3(routePoints,true,'catmullrom',0.16);
const N=900, trackWidth=12, samples=[];
for(let i=0;i<=N;i++){const u=i/N;const p=curve.getPointAt(u);const t=curve.getTangentAt(u).normalize();
  // Small elevation changes are strongest on the wooded approach and valley bridge.
  p.y += Math.sin(u*Math.PI*2*4)*1.1 + Math.sin(u*Math.PI*2*9)*.32;
  const side=new THREE.Vector3(-t.z,0,t.x).normalize();
  samples.push({u,p,t,side});
}
function at(u){const f=((u%1)+1)%1*N;const i=Math.floor(f),a=f-i,A=samples[i],B=samples[i+1];return {p:A.p.clone().lerp(B.p,a),t:A.t.clone().lerp(B.t,a).normalize(),side:A.side.clone().lerp(B.side,a).normalize(),u};}
const terrainBuckets=new Map(),terrainCell=10;
for(let j=0;j<samples.length;j+=2){const s=samples[j],x0=Math.floor((s.p.x-12)/terrainCell),x1=Math.floor((s.p.x+12)/terrainCell),z0=Math.floor((s.p.z-12)/terrainCell),z1=Math.floor((s.p.z+12)/terrainCell);for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const key=`${x},${z}`;if(!terrainBuckets.has(key))terrainBuckets.set(key,[]);terrainBuckets.get(key).push(s);}}
function terrainHeight(x,z){let y=1.3*Math.sin(x*.031+z*.014)+.9*Math.sin(z*.046-x*.022)+Math.max(0,Math.hypot(x-370,z-30)-55)*.035;const candidates=terrainBuckets.get(`${Math.floor(x/terrainCell)},${Math.floor(z/terrainCell)}`)||[];let weight=0,target=y;for(const s of candidates){const dx=x-s.p.x,dz=z-s.p.z,along=dx*s.t.x+dz*s.t.z,cross=dx*s.side.x+dz*s.side.z,ac=Math.abs(cross);if(Math.abs(along)<3.2&&ac<10){const edge=1-smooth(5,10,ac),w=edge*Math.exp(-along*along/9);if(w>weight){weight=w;target=s.p.y-.16;}}}return lerp(y,target,weight);}
const groundGeo=new THREE.PlaneGeometry(860,460,125,84);groundGeo.rotateX(-Math.PI/2);
const gp=groundGeo.attributes.position;const colors=[];const c1=new THREE.Color('#53633a'),c2=new THREE.Color('#8d7a4c');
for(let i=0;i<gp.count;i++){const x=gp.getX(i)+80,z=gp.getZ(i);const y=terrainHeight(x,z);gp.setXYZ(i,x,y,z);const n=rand()*.11;const col=c1.clone().lerp(c2,clamp(.2+n+Math.sin(x*.025+z*.02)*.11,0,1));colors.push(col.r,col.g,col.b);}
groundGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));groundGeo.computeVertexNormals();
const ground=new THREE.Mesh(groundGeo,new THREE.MeshStandardMaterial({map:grassTex,vertexColors:true,roughness:1}));ground.receiveShadow=true;scene.add(ground);

// Dirt ribbon with sculpted shoulders, banking and slightly undulating elevation.
const roadPos=[],roadUv=[],roadIdx=[];
for(let i=0;i<=N;i++){const s=samples[i],bank=Math.sin(s.u*Math.PI*2*3)*.04;for(let j=0;j<3;j++){const k=j-1;const w=k*trackWidth*.5;const x=s.p.x+s.side.x*w,y=s.p.y+Math.abs(k)*.08+bank*w,z=s.p.z+s.side.z*w;roadPos.push(x,y,z);roadUv.push(j*.5,i/N*42);}}
for(let i=0;i<N;i++)for(let j=0;j<2;j++){const a=i*3+j,b=a+3;roadIdx.push(a,b,a+1,a+1,b,b+1);}
const roadGeo=new THREE.BufferGeometry();roadGeo.setAttribute('position',new THREE.Float32BufferAttribute(roadPos,3));roadGeo.setAttribute('uv',new THREE.Float32BufferAttribute(roadUv,2));roadGeo.setIndex(roadIdx);roadGeo.computeVertexNormals();
const road=new THREE.Mesh(roadGeo,trackMat);road.receiveShadow=true;scene.add(road);

// Trackside verge ribbons make the road readable in deep shade.
for(const sign of [-1,1]){const positions=[];for(let i=0;i<=N;i++){const s=samples[i];for(const d of [trackWidth*.5+.3,trackWidth*.5+1.7])positions.push(s.p.x+s.side.x*d*sign,s.p.y+.015,s.p.z+s.side.z*d*sign);}const idx=[];for(let i=0;i<N;i++){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:sign===1?0x526936:0x4a5d32,roughness:1,side:THREE.DoubleSide})));}

const trunkGeo=new THREE.CylinderGeometry(.12,.25,1,7);const coneGeo=new THREE.ConeGeometry(1,1,7);const leafGeo=new THREE.IcosahedronGeometry(1,1);
const trunkMat=barkMat;const pineMat=new THREE.MeshStandardMaterial({color:0x24452c,roughness:1});
const leafMats=[0x777b35,0xa74d28,0xc07b27,0x526b37,0x9b702e].map(color=>new THREE.MeshStandardMaterial({color,roughness:1}));
const temp=new THREE.Object3D();
const treeTrunks=new THREE.InstancedMesh(trunkGeo,trunkMat,1050);const pineCanopies=new THREE.InstancedMesh(coneGeo,pineMat,780);const foliage=new THREE.InstancedMesh(leafGeo,leafMats[0],550);let ti=0,pi=0,fi=0;
for(let i=0;i<1700;i++){let x,z;if(i<1200){const u=rand(),s=at(u),side=(rand()<.5?-1:1)*(9+rand()*44);x=s.p.x+s.side.x*side;z=s.p.z+s.side.z*side;}else{x=(rand()-.5)*540;z=(rand()-.5)*400;}
  const dist=Math.min(...[.04,.12,.22,.34,.45,.58,.72,.86,.96].map(u=>{const p=at(u).p;return Math.hypot(x-p.x,z-p.z);}));if(dist<10)continue;
  const y=terrainHeight(x,z),h=5+rand()*9,r=.22+rand()*.38;temp.position.set(x,y+h*.42,z);temp.rotation.set((rand()-.5)*.08,rand()*Math.PI*2,(rand()-.5)*.08);temp.scale.set(r,h*.55,r);temp.updateMatrix();if(ti<1050)treeTrunks.setMatrixAt(ti++,temp.matrix);
  if(rand()<.53&&pi<780){temp.position.set(x,y+h*.8,z);temp.scale.set(2+rand()*2,h*.45,2+rand()*2);temp.rotation.set(0,rand()*6,0);temp.updateMatrix();pineCanopies.setMatrixAt(pi++,temp.matrix);}
  else if(fi<550){temp.position.set(x,y+h*.86,z);temp.scale.set(1.6+rand()*2.2,1.5+rand()*2.1,1.6+rand()*2.2);temp.rotation.set(0,rand()*6,0);temp.updateMatrix();foliage.setMatrixAt(fi++,temp.matrix);foliage.setColorAt(fi-1,new THREE.Color(leafMats[(rand()*leafMats.length)|0].color));}
}
treeTrunks.count=ti;pineCanopies.count=pi;foliage.count=fi;treeTrunks.castShadow=true;pineCanopies.castShadow=true;foliage.castShadow=false;scene.add(treeTrunks,pineCanopies,foliage);

function addTree(x,z,type='autumn',scale=1){const y=terrainHeight(x,z),g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.25,.43,5,8),barkMat);trunk.position.y=2.5;trunk.castShadow=true;g.add(trunk);
 if(type==='pine'){for(let i=0;i<3;i++){const c=new THREE.Mesh(coneGeo,pineMat);c.position.y=4.4+i*1.55;c.scale.set(2.2-i*.36,3.2-i*.35,2.2-i*.36);c.castShadow=true;g.add(c);}}
 else {const m=leafMats[(rand()*leafMats.length)|0];for(let i=0;i<6;i++){const c=new THREE.Mesh(leafGeo,m);c.position.set((rand()-.5)*3.4,5+rand()*3.1,(rand()-.5)*3.4);c.scale.set(1.8+rand(),1.3+rand(),1.8+rand());c.castShadow=true;g.add(c);}}
 scene.add(g);return g;}

// Mountain silhouettes frame the exit from the forest.
for(let i=0;i<26;i++){const a=i/26*Math.PI*2,rad=245+rand()*40,x=Math.cos(a)*rad+160,z=Math.sin(a)*rad;const m=new THREE.Mesh(new THREE.ConeGeometry(24+rand()*22,48+rand()*52,6),new THREE.MeshStandardMaterial({color:[0x536a63,0x697760,0x79836b][i%3],roughness:1}));m.position.set(x,18,z);m.rotation.y=rand()*2;m.receiveShadow=true;scene.add(m);const cap=new THREE.Mesh(new THREE.ConeGeometry(14,15,6),new THREE.MeshStandardMaterial({color:0xc2c1ac,roughness:1}));cap.position.set(x,m.position.y+22,z);scene.add(cap);}

// Farmhouse, timber fencing, bridge and rally signs along the course.
function box(parent,material,x,y,z,sx,sy,sz){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
const wood=new THREE.MeshStandardMaterial({color:0x553b25,roughness:1}),stone=new THREE.MeshStandardMaterial({color:0x777568,roughness:1}),plaster=new THREE.MeshStandardMaterial({color:0xb7a27b,roughness:.95}),roofmat=new THREE.MeshStandardMaterial({color:0x443735,roughness:.8});
{
 const h=new THREE.Group();h.position.set(218,terrainHeight(218,100),100);box(h,plaster,0,3.5,0,20,7,14);const roof=new THREE.Mesh(new THREE.ConeGeometry(13,5,4),roofmat);roof.rotation.y=Math.PI/4;roof.position.set(0,9.2,0);roof.scale.z=.74;roof.castShadow=true;h.add(roof);box(h,wood,-4,1.5,7.08,3,3,.2);for(let x of [-7,0,7])box(h,wood,x,2,-7.5,.3,4,.3);scene.add(h);
}
function fenceLine(x1,z1,x2,z2,count=16){const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz),grp=new THREE.Group();for(let i=0;i<=count;i++){const f=i/count,x=x1+dx*f,z=z1+dz*f;box(grp,wood,x,1,z,.35,2.1,.35);}
 for(const y of [.62,1.47]){const rail=box(grp,wood,(x1+x2)/2,y,(z1+z2)/2,len,.24,.25);rail.rotation.y=yaw;}scene.add(grp);}
fenceLine(186,99,254,99,20);fenceLine(185,108,256,108,20);fenceLine(252,98,252,76,8);
// Stone bridge is placed on the open valley straight.
const bridgeMat=new THREE.MeshStandardMaterial({color:0x85857a,roughness:.9});
for(let i=0;i<10;i++){const s=at(.79+i*.002);const b=box(scene,bridgeMat,s.p.x,s.p.y-1.2,s.p.z,trackWidth+1.5,2.4,3.1);b.rotation.y=Math.atan2(s.t.x,s.t.z);}
for(let side of [-1,1])for(let i=0;i<11;i++){const s=at(.785+i*.002);const xx=s.p.x+s.side.x*7.2*side,zz=s.p.z+s.side.z*7.2*side;box(scene,stone,xx,s.p.y+1,zz,.75,2,.75);if(i<10){const q=at(.786+i*.002);const rail=box(scene,stone,(xx+q.p.x+q.side.x*7.2*side)/2,s.p.y+1.7,(zz+q.p.z+q.side.z*7.2*side)/2,3, .48,.56);rail.rotation.y=Math.atan2(s.t.x,s.t.z);}}

const startLine=new THREE.Group();{const s=at(0);startLine.position.copy(s.p);startLine.rotation.y=Math.atan2(s.t.x,s.t.z);for(let i=0;i<16;i++){const tile=box(startLine,new THREE.MeshStandardMaterial({color:(i%2===0)?0xf3f0e8:0x171717,roughness:.9}),-trackWidth/2+(i+.5)*trackWidth/16,.07,0,trackWidth/16,.12,2.5);tile.castShadow=false;}}
scene.add(startLine);
// Start gantry and lamps from the reference staging scene.
{
 const s=at(.985),arch=new THREE.Group();arch.position.copy(s.p);arch.rotation.y=Math.atan2(s.t.x,s.t.z);const postmat=new THREE.MeshStandardMaterial({color:0x34383a,metalness:.25,roughness:.65});box(arch,postmat,-8,5,0,.55,10,.65);box(arch,postmat,8,5,0,.55,10,.65);box(arch,postmat,0,9.7,0,16.5,.6,.7);
 const lamp=new THREE.Mesh(new THREE.BoxGeometry(2.4,2.5,.8),new THREE.MeshStandardMaterial({color:0x272b2b,emissive:0x260700,emissiveIntensity:1}));lamp.position.set(0,7.7,0);arch.add(lamp);const orb=new THREE.Mesh(new THREE.SphereGeometry(.45,12,10),new THREE.MeshBasicMaterial({color:0xff361e}));orb.position.set(0,7.7,.48);arch.add(orb);scene.add(arch);
}

// ATV bodywork: blue plastics, white number panel, rider, suspension and four live wheels.
const vehicle=new THREE.Group();scene.add(vehicle);
const blue=new THREE.MeshStandardMaterial({color:0x123fd5,metalness:.3,roughness:.35}),blue2=new THREE.MeshStandardMaterial({color:0x1686ff,metalness:.25,roughness:.34}),black=new THREE.MeshStandardMaterial({color:0x161a20,roughness:.85}),rubber=new THREE.MeshStandardMaterial({color:0x151516,roughness:1}),silver=new THREE.MeshStandardMaterial({color:0xb4bbc0,metalness:.65,roughness:.3}),white=new THREE.MeshStandardMaterial({color:0xf3f0e5,roughness:.55}),red=new THREE.MeshStandardMaterial({color:0xc72c20,emissive:0x501008,emissiveIntensity:1.4});
box(vehicle,blue,0,.85,0,1.55,.42,2.2);box(vehicle,blue2,0,1.08,.48,1.35,.38,.92);box(vehicle,white,0,1.2,-.76,1.06,.27,.5);box(vehicle,black,0,.78,-1.15,1.85,.2,.26);box(vehicle,blue,0,1.16,-1.32,1.2,.19,.35);
for(const x of [-.54,.54]){const bar=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.1,8),silver);bar.rotation.z=Math.PI/2;bar.position.set(x,.57,.38);vehicle.add(bar);}
const rider=new THREE.Group();const suit=new THREE.MeshStandardMaterial({color:0x28346e,roughness:.8}),helmetmat=new THREE.MeshStandardMaterial({color:0x603dc6,metalness:.15,roughness:.35});
const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.3,.68,4,8),suit);torso.position.set(0,1.62,.15);torso.rotation.x=-.35;rider.add(torso);const head=new THREE.Mesh(new THREE.SphereGeometry(.3,16,12),helmetmat);head.position.set(0,2.18,.28);head.scale.set(1,1.02,1.13);rider.add(head);const visor=new THREE.Mesh(new THREE.BoxGeometry(.44,.12,.1),new THREE.MeshStandardMaterial({color:0x151923,metalness:.4,roughness:.2}));visor.position.set(0,2.2,.55);rider.add(visor);
for(const x of [-.28,.28]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.11,.62,3,7),suit);arm.position.set(x,1.5,.53);arm.rotation.x=-.85;arm.rotation.z=x<0?-.22:.22;rider.add(arm);const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.14,.58,3,7),black);leg.position.set(x*1.4,1.04,-.08);leg.rotation.x=1.2;leg.rotation.z=x<0?.38:-.38;rider.add(leg);}vehicle.add(rider);
const wheels=[];for(const x of [-.92,.92])for(const z of [-.78,.82]){const pivot=new THREE.Group();pivot.position.set(x,.42,z);const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.39,.39,.25,16,1),rubber);wheel.rotation.z=Math.PI/2;wheel.castShadow=true;pivot.add(wheel);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,.27,12),silver);hub.rotation.z=Math.PI/2;pivot.add(hub);for(let k=0;k<8;k++){const lug=new THREE.Mesh(new THREE.BoxGeometry(.5,.1,.15),black);lug.position.y=Math.sin(k*Math.PI/4)*.37;lug.position.z=Math.cos(k*Math.PI/4)*.37;wheel.add(lug);}vehicle.add(pivot);wheels.push({pivot,wheel,rear:z<0});
 const shock=new THREE.Mesh(new THREE.CylinderGeometry(.045,.065,.7,8),silver);shock.position.set(x*.78,.7,z*.72);shock.rotation.z=x>0?.28:-.28;vehicle.add(shock);}
for(const x of [-.55,.55]){const light=new THREE.Mesh(new THREE.BoxGeometry(.26,.17,.1),red);light.position.set(x,.92,-1.31);vehicle.add(light);}
const shadow=new THREE.Mesh(new THREE.CircleGeometry(1.35,24),new THREE.MeshBasicMaterial({color:0x070909,transparent:true,opacity:.48,depthWrite:false}));shadow.rotation.x=-Math.PI/2;shadow.position.y=.035;vehicle.add(shadow);

// Collectible boosts and hazards follow the course so they're part of the lap logic.
const pickups=[],hazards=[];
const ringMat=new THREE.MeshStandardMaterial({color:0x62d9ff,emissive:0x087ab3,emissiveIntensity:2.1,metalness:.48,roughness:.2});
for(const u of [.065,.145,.235,.325,.415,.505,.595,.675,.745,.825,.915]){const s=at(u),mesh=new THREE.Mesh(new THREE.TorusGeometry(.78,.13,8,20),ringMat);mesh.position.copy(s.p).add(new THREE.Vector3(0,1.45,0));mesh.rotation.x=Math.PI/2;mesh.castShadow=true;scene.add(mesh);pickups.push({u,mesh,active:true});}
const bananaMat=new THREE.MeshStandardMaterial({color:0xf4d224,roughness:.65});for(const u of [.19,.39,.57,.71,.88]){const s=at(u),m=new THREE.Mesh(new THREE.TorusGeometry(.55,.15,7,12,Math.PI*1.25),bananaMat);m.position.copy(s.p).add(s.side.clone().multiplyScalar((rand()-.5)*3));m.position.y+=.25;m.rotation.set(Math.PI*.5,rand()*3,Math.PI*.2);m.scale.set(1,.55,1);m.castShadow=true;scene.add(m);hazards.push({u,mesh:m,active:true});}
// Forest debris stones.
const rockMat=new THREE.MeshStandardMaterial({color:0x655d50,roughness:1});for(const u of [.105,.285,.48,.635,.775,.945]){const s=at(u);const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(.8+rand()*.6,0),rockMat);rock.position.copy(s.p).add(s.side.clone().multiplyScalar((rand()>.5?1:-1)*(trackWidth*.53+1.3)));rock.position.y+=.45;rock.scale.set(1.3,.8,1.1);rock.castShadow=true;scene.add(rock);hazards.push({u,mesh:rock,edge:true,active:true});}

// Lightweight rally chevrons at tighter corners.
const cueMat=new THREE.MeshStandardMaterial({color:0xd7e6e4,emissive:0x182523,roughness:.65});
for(const u of [.08,.2,.31,.43,.55,.66,.77,.89]){const s=at(u),sgn=(u>.55&&u<.75)?-1:1;for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.ConeGeometry(.75,1.9,3),cueMat);m.position.copy(s.p).add(s.side.clone().multiplyScalar(sgn*9));m.position.y+=1.7;m.rotation.z=Math.PI;m.rotation.y=Math.atan2(s.t.x,s.t.z);m.castShadow=true;scene.add(m);}}

// HUD map, route trace and player dot.
const mapCanvas=document.querySelector('#map'),mapCtx=mapCanvas.getContext('2d');
let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;for(const s of samples){minX=Math.min(minX,s.p.x);maxX=Math.max(maxX,s.p.x);minZ=Math.min(minZ,s.p.z);maxZ=Math.max(maxZ,s.p.z);}
const mapScale=Math.min(205/(maxX-minX),155/(maxZ-minZ));
function mapXY(p){return [17+(p.x-minX)*mapScale,15+(p.z-minZ)*mapScale];}
function paintMap(u,lat){mapCtx.clearRect(0,0,240,190);mapCtx.save();mapCtx.lineJoin='round';mapCtx.lineCap='round';mapCtx.strokeStyle='rgba(5,12,16,.76)';mapCtx.lineWidth=11;mapCtx.beginPath();samples.forEach((s,i)=>{const [x,y]=mapXY(s.p);if(!i)mapCtx.moveTo(x,y);else mapCtx.lineTo(x,y);});mapCtx.closePath();mapCtx.stroke();mapCtx.strokeStyle='rgba(236,235,224,.88)';mapCtx.lineWidth=3.4;mapCtx.stroke();const s=at(u),p=s.p.clone().add(s.side.clone().multiplyScalar(lat));const [x,y]=mapXY(p);mapCtx.fillStyle='#ff597b';mapCtx.beginPath();mapCtx.arc(x,y,4.5,0,Math.PI*2);mapCtx.fill();mapCtx.strokeStyle='#fff';mapCtx.lineWidth=1;mapCtx.stroke();mapCtx.restore();}
const dial=document.querySelector('#dial'),dctx=dial.getContext('2d');
function paintDial(speed,gear,boost){dctx.clearRect(0,0,220,220);dctx.save();dctx.translate(110,110);dctx.lineWidth=15;dctx.lineCap='butt';dctx.strokeStyle='rgba(19,23,23,.54)';dctx.beginPath();dctx.arc(0,0,82,Math.PI*.72,Math.PI*2.28);dctx.stroke();const max=46,angle=Math.PI*.72+clamp(speed/max,0,1)*Math.PI*1.56;const stops=dctx.createLinearGradient(-65,55,65,-55);stops.addColorStop(0,'#fff100');stops.addColorStop(.55,'#ff9a00');stops.addColorStop(1,'#e83413');dctx.strokeStyle=stops;dctx.beginPath();dctx.arc(0,0,82,Math.PI*.72,angle);dctx.stroke();for(let i=0;i<=10;i++){const a=Math.PI*.72+i/10*Math.PI*1.56;dctx.strokeStyle='rgba(24,23,20,.72)';dctx.lineWidth=2;dctx.beginPath();dctx.moveTo(Math.cos(a)*73,Math.sin(a)*73);dctx.lineTo(Math.cos(a)*89,Math.sin(a)*89);dctx.stroke();}dctx.fillStyle='#fff';dctx.textAlign='center';dctx.font='900 39px Arial';dctx.fillText(String(gear),0,13);dctx.font='bold 11px Arial';dctx.fillStyle='#ddd';dctx.fillText(`${Math.round(speed*3.6)} km/h`,0,34);dctx.strokeStyle='#39d8ff';dctx.lineWidth=5;dctx.beginPath();dctx.arc(0,0,99,Math.PI*.72,Math.PI*.72+Math.PI*1.56*boost);dctx.stroke();dctx.restore();}

const keys=new Set();let audioCtx=null,engineOsc=null,engineGain=null;
function initAudio(){if(audioCtx)return;try{audioCtx=new AudioContext();engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();engineOsc.type='sawtooth';engineOsc.frequency.value=55;engineGain.gain.value=.0001;engineOsc.connect(engineGain).connect(audioCtx.destination);engineOsc.start();}catch(e){}}
function chirp(freq=540,dur=.12,vol=.035){if(!audioCtx)return;const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.setValueAtTime(freq,audioCtx.currentTime);o.frequency.exponentialRampToValueAtTime(freq*1.6,audioCtx.currentTime+dur);g.gain.setValueAtTime(vol,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+dur);o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur);}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();keys.add(k);initAudio();if(k==='r')resetGame();if(k==='enter'&&gameState==='finished')resetGame();});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
document.querySelector('#replay').addEventListener('click',()=>resetGame());

let gameState='countdown',countdown=3.1,raceTime=0,progress=0,speed=0,lateral=0,lateralVel=0,boost=1,boosting=false,drift=0,damage=0,collectCount=0,penalty=0,toastUntil=0,lapTime=0;
const timerEl=document.querySelector('#timer'),callEl=document.querySelector('#startCall'),toastEl=document.querySelector('#toast'),finishEl=document.querySelector('#finish');
const control=(...names)=>names.some(n=>keys.has(n));
function resetGame(){gameState='countdown';countdown=3.1;raceTime=0;progress=0;speed=0;lateral=0;lateralVel=0;boost=1;boosting=false;drift=0;damage=0;collectCount=0;penalty=0;lapTime=0;for(const p of pickups){p.active=true;p.mesh.visible=true;}for(const h of hazards){h.active=true;if(h.mesh.material===bananaMat)h.mesh.visible=true;}finishEl.classList.remove('show');timerEl.textContent='00:00.000';toastEl.style.opacity='0';}
function showToast(text){toastEl.textContent=text;toastEl.style.opacity='1';toastUntil=performance.now()+1300;}
const clock=new THREE.Clock();let frames=0,lastFps=performance.now(),fps=60,lastHudPaint=0;
function update(dt,now){
 if(gameState==='countdown'){countdown-=dt;callEl.style.opacity='1';callEl.textContent=countdown>2?'Auf die Plätze!':countdown>1?'Fertig?':'Los!';if(countdown<=0){gameState='racing';raceTime=0;callEl.style.opacity='0';chirp(790,.24,.055);} }
 if(gameState==='racing'){
   raceTime+=dt;const accel=control('w','arrowup'),brake=control('s','arrowdown'),left=control('a','arrowleft'),right=control('d','arrowright'),hand=control(' '),wantBoost=control('shift');
   boosting=wantBoost&&boost>.04&&speed>4;if(boosting)boost=Math.max(0,boost-dt*.19);else boost=Math.min(1,boost+dt*(speed<4?.075:.026));
   const power=boosting?1.56:1;const maxSpeed=boosting?39:30;let drive=accel?22*power:0;if(!accel)drive-=speed>0?2.3:1.2;if(brake)drive-=speed>1?30:0;
   speed=clamp(speed+drive*dt,0,maxSpeed);if(hand){speed=Math.max(0,speed-dt*4.5);drift=clamp(drift+dt*1.5,0,1);}else drift=Math.max(0,drift-dt*1.15);
   const steer=(right?1:0)-(left?1:0);const steering=steer*(.75+Math.min(speed/24,1)*1.45)*(hand?1.55:1);lateralVel+=steering*dt*5.3;lateralVel*=Math.exp(-dt*(hand?1.2:3.2));lateral+=lateralVel*dt*Math.max(.25,speed/17);lateral*=Math.exp(-dt*.1);
   const off=Math.abs(lateral);if(off>trackWidth*.53){speed=Math.max(0,speed-dt*(11+(off-trackWidth*.53)*2.5));lateral=clamp(lateral,-trackWidth*.79,trackWidth*.79);if(off>trackWidth*.83){damage=Math.min(1,damage+dt*.12);}}
   if(off<trackWidth*.35&&damage>0)damage=Math.max(0,damage-dt*.035);
   progress+=speed*dt/curve.getLength();if(progress>=1){progress=1;gameState='finished';lapTime=raceTime+penalty;finishEl.classList.add('show');document.querySelector('#finishText').textContent=`Lap 1 complete · ${formatTime(lapTime)} · ${collectCount} boost rings`;}
   for(const p of pickups){if(!p.active)continue;const d=Math.min(Math.abs(progress-p.u),1-Math.abs(progress-p.u))*curve.getLength();if(d<2.4&&Math.abs(lateral)<5.2){p.active=false;p.mesh.visible=false;boost=Math.min(1,boost+.34);collectCount++;chirp(720+collectCount*16,.15,.045);showToast('BOOST RING  + ENERGY');}}
   for(const h of hazards){if(!h.active)continue;const d=Math.min(Math.abs(progress-h.u),1-Math.abs(progress-h.u))*curve.getLength();const hit=Math.abs(lateral)<(h.edge?trackWidth*.72:2.2);if(d<1.9&&hit){h.active=false;if(h.mesh.material===bananaMat)h.mesh.visible=false;speed*=h.edge?.58:.48;lateralVel+=(lateral>=0?-1:1)*4;damage=Math.min(1,damage+.28);penalty+=1.8;chirp(115,.3,.075);showToast(h.edge?'ROCK STRIKE  +1.8s':'SLIPPERY!  +1.8s');}}
 }
 // Animate collectible glints and hazards.
 for(const p of pickups)if(p.active){p.mesh.rotation.y+=dt*1.7;p.mesh.rotation.z+=dt*.2;p.mesh.position.y=at(p.u).p.y+1.45+Math.sin(now*.003+p.u*20)*.16;}
 const s=at(progress),forward=s.t.clone();const playerPos=s.p.clone().add(s.side.clone().multiplyScalar(lateral));const groundY=terrainHeight(playerPos.x,playerPos.z);playerPos.y=Math.max(s.p.y,groundY)+.16+Math.sin(now*.012)*Math.min(.12,speed*.003);
 vehicle.position.copy(playerPos);const yaw=Math.atan2(forward.x,forward.z)+clamp(lateralVel*.035,-.32,.32);vehicle.rotation.set(0,yaw,0);vehicle.rotation.z=clamp(-steerSafe()*0.08,-.12,.12);vehicle.rotation.x=clamp(lateralVel*.012,-.09,.09);
 const wheelSpin=speed*dt/.39;for(const w of wheels){w.wheel.rotation.x+=wheelSpin;w.pivot.rotation.y=w.rear?0:steerSafe()*.27;}
 const camBack=8.8+Math.min(speed*.035,1.2),camHeight=3.45+Math.min(speed*.018,.6);const desired=playerPos.clone().addScaledVector(forward,-camBack).add(new THREE.Vector3(0,camHeight,0)).add(s.side.clone().multiplyScalar(-lateralVel*.09));camera.position.lerp(desired,1-Math.exp(-dt*4.7));const look=playerPos.clone().addScaledVector(forward,8).add(new THREE.Vector3(0,1.1,0));camera.lookAt(look);
 sun.position.set(playerPos.x-45,playerPos.y+75,playerPos.z-25);sun.target.position.copy(playerPos);scene.add(sun.target);
 const gear=speed<8?1:speed<15?2:speed<22?3:speed<29?4:5;if(now-lastHudPaint>80){paintDial(speed,gear,boost);paintMap(progress,lateral);lastHudPaint=now;}
 if(gameState==='racing'||gameState==='finished')timerEl.textContent=formatTime((gameState==='finished'?lapTime:raceTime)+penalty);
 document.querySelector('#direction').style.transform=`translateX(-50%) rotate(${clamp(lateralVel*3,-24,24)}deg)`;
 if(toastUntil&&now>toastUntil){toastEl.style.opacity='0';toastUntil=0;}
 if(engineOsc){engineOsc.frequency.setTargetAtTime(48+speed*3.4+(boosting?35:0),audioCtx.currentTime,.08);engineGain.gain.setTargetAtTime(.012+speed*.0004,audioCtx.currentTime,.12);}
 if(boosting)vehicle.traverse(o=>{if(o.isMesh&&o.material===red)o.material.emissiveIntensity=2.1+Math.sin(now*.04)*.6;});
 frames++;if(now-lastFps>1000){fps=frames;frames=0;lastFps=now;document.querySelector('#debug').textContent=`FPS ${fps}/60 — 3D Rally · Ping 0 ms`;}
}
function steerSafe(){return (control('d','arrowright')?1:0)-(control('a','arrowleft')?1:0);}
function formatTime(t){const m=Math.floor(t/60),sec=Math.floor(t%60),ms=Math.floor((t%1)*1000);return `${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}.${String(ms).padStart(3,'0')}`;}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.25),now=performance.now();update(dt,now);renderer.render(scene,camera);}
camera.position.set(0,5,11);camera.lookAt(0,1,0);paintMap(0,0);paintDial(0,1,1);animate();
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
window.__diag=()=>{const rows=[];for(const u of [0,.005,.01,.02,.04,.08,.2,.5,.8,.98]){const s=at(u);const c=[];for(const d of [-12,-8,-6,-3,0,3,6,8,12])c.push({d,terrain:+terrainHeight(s.p.x+s.side.x*d,s.p.z+s.side.z*d).toFixed(2),road:+(s.p.y+.08*Math.abs(d)/6).toFixed(2)});rows.push({u,p:[+s.p.x.toFixed(1),+s.p.y.toFixed(1),+s.p.z.toFixed(1)],t:[+s.t.x.toFixed(2),+s.t.z.toFixed(2)],c});}return {progress,speed,pos:vehicle.position.toArray().map(x=>+x.toFixed(2)),rows};};
