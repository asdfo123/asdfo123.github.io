import * as THREE from '../../_shared/three.module.js';

// All geometry, textures, sound and the circuit are generated locally.
const $ = id => document.getElementById(id);
const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
let seed=17829;
const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const range=(a,b)=>a+(b-a)*rand();
const scene=new THREE.Scene();
scene.fog=new THREE.FogExp2(0x8fb2c5,.00185);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.08;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
$('game').appendChild(renderer.domElement);
const gl=renderer.getContext(),gpuInfo=gl.getExtension('WEBGL_debug_renderer_info');
const softwareRenderer=!!gpuInfo&&/SwiftShader|llvmpipe|software/i.test(gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL));
if(softwareRenderer)renderer.setPixelRatio(.9);
const camera=new THREE.PerspectiveCamera(64,innerWidth/innerHeight,.15,1800);
scene.add(new THREE.HemisphereLight(0xb7d8ff,0x424322,1.65));
const sun=new THREE.DirectionalLight(0xffe2a5,2.65);
sun.position.set(-90,150,-70);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-85;sun.shadow.camera.right=85;sun.shadow.camera.top=85;sun.shadow.camera.bottom=-85;sun.shadow.camera.near=1;sun.shadow.camera.far=330;sun.shadow.bias=-.0004;sun.shadow.normalBias=.22;
scene.add(sun,sun.target);
const fill=new THREE.DirectionalLight(0x8ca9f5,.35);fill.position.set(70,50,100);scene.add(fill);
const mat=(color,other={})=>new THREE.MeshStandardMaterial({color,roughness:.86,...other});
const earth=mat(0x8c5326), bark=mat(0x51402a), darkwood=mat(0x4b3925), wood=mat(0x89704b), steel=mat(0xb7bbc5,{metalness:.65,roughness:.35});
const dummy=new THREE.Object3D();
function mesh(geo,material,parent=scene){const m=new THREE.Mesh(geo,material);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function box(parent,material,x,y,z,sx,sy,sz){const m=mesh(new THREE.BoxGeometry(sx,sy,sz),material,parent);m.position.set(x,y,z);return m;}
function ellipsoid(parent,material,x,y,z,sx,sy,sz){const m=mesh(new THREE.SphereGeometry(1,16,12),material,parent);m.position.set(x,y,z);m.scale.set(sx,sy,sz);return m;}
function cylinderBetween(a,b,r,material,parent=scene,r2=r){const dir=new THREE.Vector3().subVectors(b,a);const m=mesh(new THREE.CylinderGeometry(r2,r,dir.length(),7),material,parent);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return m;}
function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;}
const dirtTex=texture(1024,1024,(c,w,h)=>{c.fillStyle='#855022';c.fillRect(0,0,w,h);for(let i=0;i<110000;i++){const n=range(30,145);c.fillStyle=`rgba(${n+50},${n+15},${n*.48},${range(.07,.45)})`;let s=range(.5,5);c.fillRect(rand()*w,rand()*h,s,s*.7);}for(let i=0;i<1400;i++){c.fillStyle=rand()<.6?'#a8753c77':'#4c361c55';c.beginPath();c.ellipse(rand()*w,rand()*h,range(1,4),range(.5,2.5),rand()*6,0,TAU);c.fill();}for(let i=0;i<18;i++){c.strokeStyle='#36200e12';c.lineWidth=range(2,8);c.beginPath();let x=rand()*w;c.moveTo(x,0);c.bezierCurveTo(x+20,300,x-20,700,x,h);c.stroke();}});
const grassTex=texture(512,512,(c,w,h)=>{c.fillStyle='#54782b';c.fillRect(0,0,w,h);for(let i=0;i<40000;i++){c.fillStyle=`rgba(${range(34,130)},${range(65,135)},${range(13,47)},.32)`;c.fillRect(rand()*w,rand()*h,range(1,4),range(1,7));}for(let i=0;i<5000;i++){c.strokeStyle=rand()<.5?'#99a15455':'#203b1f66';let x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);c.lineTo(x+range(-3,3),y-range(2,8));c.stroke();}});
const leafLitter=texture(512,512,(c,w,h)=>{c.fillStyle='#62502e';c.fillRect(0,0,w,h);for(let i=0;i<18000;i++){c.fillStyle=['#a87c3b','#5a4b2a','#bc9149','#3d3c24','#c0a265','#77734a'][i%6];c.beginPath();c.ellipse(rand()*w,rand()*h,range(1,7),range(.8,3),rand()*6,0,TAU);c.fill();}});
const timberTex=texture(256,512,(c,w,h)=>{c.fillStyle='#6c5137';c.fillRect(0,0,w,h);for(let i=0;i<1500;i++){c.strokeStyle=`rgba(${range(30,110)},${range(25,80)},${range(12,50)},.35)`;let x=rand()*w;c.beginPath();c.moveTo(x,rand()*h);c.lineTo(x+range(-3,3),rand()*h);c.stroke();}for(let x=0;x<w;x+=32){c.fillStyle='#241d1960';c.fillRect(x,0,2,h);}});
const woodMat=mat(0xbda080,{map:timberTex,bumpMap:timberTex,bumpScale:.1});
const roadMat=mat(0xffffff,{map:dirtTex,bumpMap:dirtTex,bumpScale:.13,roughness:1});
const groundMat=mat(0xffffff,{map:grassTex,bumpMap:grassTex,bumpScale:.12});
const litterMat=mat(0xb9a987,{map:leafLitter,bumpMap:leafLitter,bumpScale:.1});

// An undulating, closed forest / farm / river / village circuit.
const coordinates=[[-180,9,200],[-205,6,151],[-207,3,95],[-166,5,55],[-151,8,4],[-114,14,-37],[-76,21,-26],[-64,22,18],[-34,19,46],[-22,15,-6],[-31,10,-71],[11,7,-123],[78,8,-141],[151,9,-124],[191,7,-69],[175,5,-9],[132,4,24],[91,8,73],[52,11,96],[28,14,141],[-19,11,124],[-67,8,159],[-32,8,205],[-72,10,238],[-133,10,230]];
const curve=new THREE.CatmullRomCurve3(coordinates.map(p=>new THREE.Vector3(...p)),true,'centripetal',.5);
curve.arcLengthDivisions=3000;
const LENGTH=curve.getLength(), N=1400;
const path=Array.from({length:N},(_,i)=>{const p=curve.getPointAt(i/N),t=curve.getTangentAt(i/N).normalize();return {p,t,n:new THREE.Vector3(t.z,0,-t.x).normalize(),s:i/N*LENGTH,w:8.2+Math.sin(i/N*TAU*3)*.55};});
function at(s,lane=0){s=((s%LENGTH)+LENGTH)%LENGTH;const u=s/LENGTH*N,i=Math.floor(u),f=u-i,a=path[i],b=path[(i+1)%N];return {p:a.p.clone().lerp(b.p,f).addScaledVector(a.n,lane),t:a.t.clone().lerp(b.t,f).normalize(),n:a.n.clone().lerp(b.n,f).normalize(),w:lerp(a.w,b.w,f),s};}
function nearest(x,z,hint){let best=Infinity,idx=0;let count=hint===undefined?N:100;let start=hint===undefined?0:hint-50;for(let j=0;j<count;j++){const i=((start+j)%N+N)%N,p=path[i].p,d=(p.x-x)**2+(p.z-z)**2;if(d<best){best=d;idx=i;}}const a=path[idx],b=path[(idx+1)%N],vx=b.p.x-a.p.x,vz=b.p.z-a.p.z;const f=clamp(((x-a.p.x)*vx+(z-a.p.z)*vz)/(vx*vx+vz*vz),0,1);const px=lerp(a.p.x,b.p.x,f),pz=lerp(a.p.z,b.p.z,f);return {idx,s:(idx+f)/N*LENGTH,d:Math.sqrt(best),lane:(x-px)*a.n.x+(z-pz)*a.n.z,y:lerp(a.p.y,b.p.y,f),w:a.w,t:a.t,n:a.n};}
function baseHeight(x,z){return 6+6*Math.sin(x*.013)+4*Math.cos(z*.019)+2.8*Math.sin((x+z)*.029)+1.5*Math.cos(x*.043-z*.027);}
function groundHeight(x,z,near){const q=near||nearest(x,z);const a=clamp((q.d-q.w-1)/15,0,1);const sm=a*a*(3-2*a);return lerp(q.y-.1,baseHeight(x,z),sm);}
function ribbon(material,s0=0,s1=LENGTH,inner=-1,outer=1,lift=.035){const segments=Math.ceil((s1-s0)/1.2),v=[],uv=[],indices=[];for(let i=0;i<=segments;i++){const s=lerp(s0,s1,i/segments),a=at(s);for(const k of [inner,outer]){const p=a.p.clone().addScaledVector(a.n,k*a.w);v.push(p.x,p.y+lift+.08*(1-Math.min(1,k*k)),p.z);uv.push((k+1)*a.w*.11,s*.11);}}for(let i=0;i<segments;i++){const a=i*2;indices.push(a,a+2,a+1,a+1,a+2,a+3);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return mesh(g,material);}
// Broad textured shoulders nest the road into the terrain.
ribbon(litterMat,0,LENGTH,-1.28,1.28,-.045);
ribbon(roadMat);
const terrainSize=1050,terrainRes=110;
const terrainGeo=new THREE.PlaneGeometry(terrainSize,terrainSize,terrainRes,terrainRes);terrainGeo.rotateX(-Math.PI/2);
const tp=terrainGeo.attributes.position,tuv=terrainGeo.attributes.uv;const tc=[];
for(let i=0;i<tp.count;i++){const x=tp.getX(i),z=tp.getZ(i),q=nearest(x,z);tp.setY(i,groundHeight(x,z,q));tuv.setXY(i,x*.09,z*.09);const tint=new THREE.Color().setHSL(.22+Math.sin(x*.03)*.012,.38,.53+Math.sin(z*.04)*.04);tc.push(tint.r,tint.g,tint.b);}
terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(tc,3));terrainGeo.computeVertexNormals();groundMat.vertexColors=true;const terrainMesh=mesh(terrainGeo,groundMat);terrainMesh.castShadow=false;

// Atmospheric mountains with mottled rocky upper slopes.
for(let k=0;k<16;k++){let angle=k/16*TAU;const center=new THREE.Vector3(Math.cos(angle)*650,-24,Math.sin(angle)*650);const g=new THREE.PlaneGeometry(310,240,20,14);g.rotateX(-Math.PI/2);const p=g.attributes.position,cols=[];for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);const peak=(1-Math.min(1,Math.abs(x)/165))*(1-Math.min(1,Math.abs(z)/130));const h=(120+50*Math.sin(k*7.3))*Math.pow(peak,.65)+13*Math.sin(x*.08+Math.cos(z*.04))*peak+rand()*12*peak;p.setY(i,h);const c=new THREE.Color(h>92?0xa1a68d:h>60?0x67795d:0x3f623c);c.multiplyScalar(range(.8,1.22));cols.push(c.r,c.g,c.b);}g.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));g.computeVertexNormals();const m=mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));m.position.copy(center);m.rotation.y=-angle+Math.PI/2;m.castShadow=false;}
const sky=new THREE.Mesh(new THREE.SphereGeometry(1400,40,24),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{},vertexShader:`varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 vDir;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}void main(){vec3 d=normalize(vDir);float h=max(d.y,0.);vec3 col=mix(vec3(.61,.76,.86),vec3(.075,.29,.68),pow(h,.47));vec2 p=d.xz/(d.y+.22);float cloud=n(p*vec2(2.,14.))*.5+n(p*vec2(4.,30.))*.3+n(p*vec2(8.,65.))*.2;float wisps=smoothstep(.55,.84,cloud)*smoothstep(.02,.22,h)*.22;col=mix(col,vec3(.93,.95,1.),wisps);float s=pow(max(dot(d,normalize(vec3(-.52,.64,-.45))),0.),220.);col+=vec3(1.,.77,.4)*s*.7;gl_FragColor=vec4(col,1.);}` }));scene.add(sky);

// Instanced forest: ragged layered fir boughs, bark trunks, broadleaf crowns.
function pineGeometry(){const v=[],c=[],uv=[],ind=[];for(let tier=0;tier<6;tier++){const y=tier*1.8+2.3,rad=(7.6-tier)*.48;const rings=[{y:y-1.05,r:rad},{y:y-.83,r:rad*.92},{y:y+1.55,r:.05}];let base=v.length/3;for(let r=0;r<rings.length;r++)for(let j=0;j<12;j++){const a=j/12*TAU,rr=rings[r].r*(j%2?.82:1.06);v.push(Math.cos(a)*rr,rings[r].y+(j%2?-.17:.09),Math.sin(a)*rr);const cc=new THREE.Color().setHSL(.28+range(-.02,.02),.43,range(.16,.255)*(r===0?.75:1));c.push(cc.r,cc.g,cc.b);uv.push(j/12*4,r/2);}for(let r=0;r<2;r++)for(let j=0;j<12;j++){const a=base+r*12+j,b=base+r*12+(j+1)%12;ind.push(a,b,a+12,b,b+12,a+12);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return g;}
const treePositions=[];
for(let i=0;i<1700;i++){const a=at(rand()*LENGTH),side=rand()<.5?-1:1,offset=side*range(14,115),p=a.p.clone().addScaledVector(a.n,offset);const q=nearest(p.x,p.z);if(q.d<13)continue;const s=q.s/LENGTH;const farm=s>.155&&s<.3;const village=s>.38&&s<.48;if((farm&&q.d<68)||(village&&q.d<48))continue;p.y=groundHeight(p.x,p.z,q);treePositions.push({p,type:rand()<.66?'pine':'leaf',scale:range(.7,1.65),angle:rand()*TAU});}
for(let i=0;i<180;i++){const a=at(range(8,LENGTH*.16)),p=a.p.clone().addScaledVector(a.n,(rand()<.5?-1:1)*range(14,50));const q=nearest(p.x,p.z);if(q.d<13)continue;p.y=groundHeight(p.x,p.z,q);treePositions.push({p,type:'pine',scale:range(1.2,2.0),angle:rand()*TAU});}
const pines=treePositions.filter(p=>p.type==='pine'),leaves=treePositions.filter(p=>p.type==='leaf');
const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.16,.3,1,7),bark,treePositions.length);trunks.castShadow=trunks.receiveShadow=true;scene.add(trunks);
for(let i=0;i<treePositions.length;i++){const t=treePositions[i];dummy.position.copy(t.p);dummy.position.y+=t.scale*5;dummy.scale.set(t.scale,t.scale*10,t.scale);dummy.rotation.set(0,t.angle,0);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);}
const needleTex=texture(256,256,(c,w,h)=>{c.fillStyle='#a7bd94';c.fillRect(0,0,w,h);for(let i=0;i<6000;i++){c.strokeStyle=['#ced0a7','#748d69','#b3be8b','#4c6d4d'][i%4];c.lineWidth=range(1,2.5);const x=rand()*w,y=rand()*h;c.beginPath();c.moveTo(x,y);c.lineTo(x+range(-9,9),y+range(3,9));c.stroke();}c.globalCompositeOperation='destination-out';for(let i=0;i<60;i++){c.beginPath();c.moveTo(i*5,h);c.lineTo(i*5+2,h-range(3,18));c.lineTo(i*5+5,h);c.fill();}});
const pineMesh=new THREE.InstancedMesh(pineGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,map:needleTex,alphaTest:.5,roughness:.95,side:THREE.DoubleSide}),pines.length);pineMesh.castShadow=pineMesh.receiveShadow=true;scene.add(pineMesh);
pines.forEach((t,i)=>{dummy.position.copy(t.p);dummy.scale.set(t.scale,t.scale,t.scale);dummy.rotation.set(0,t.angle,0);dummy.updateMatrix();pineMesh.setMatrixAt(i,dummy.matrix);});
const crownGeo=new THREE.IcosahedronGeometry(1,1);const cp=crownGeo.attributes.position;for(let i=0;i<cp.count;i++){const a=.94+.09*Math.sin(cp.getX(i)*7.3+cp.getY(i)*4.7+cp.getZ(i)*9.1);cp.setXYZ(i,cp.getX(i)*a,cp.getY(i)*a,cp.getZ(i)*a);}crownGeo.computeVertexNormals();
const crowns=new THREE.InstancedMesh(crownGeo,mat(0xffffff),leaves.length*9);crowns.castShadow=crowns.receiveShadow=true;scene.add(crowns);
const branchMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.09,.23,1,6),bark,leaves.length*4);branchMesh.castShadow=true;scene.add(branchMesh);
leaves.forEach((t,i)=>{const autumn=rand(),h=autumn<.35?range(.06,.12):range(.19,.28);for(let j=0;j<9;j++){const a=j*2.4+t.angle,r=j===0?0:range(1.2,3.2)*t.scale;dummy.position.copy(t.p).add(new THREE.Vector3(Math.cos(a)*r,(8.5+range(-1.6,2))*t.scale,Math.sin(a)*r));dummy.scale.set(range(2.0,3.2)*t.scale,range(1.7,2.8)*t.scale,range(2.0,3.1)*t.scale);dummy.rotation.set(rand(),rand()*6,rand());dummy.updateMatrix();crowns.setMatrixAt(i*9+j,dummy.matrix);crowns.setColorAt(i*9+j,new THREE.Color().setHSL(h+range(-.015,.015),range(.45,.7),range(.24,.42)));}for(let j=0;j<4;j++){const a=j*1.6+t.angle;const a0=t.p.clone().add(new THREE.Vector3(0,4*t.scale,0)),b=t.p.clone().add(new THREE.Vector3(Math.cos(a)*3*t.scale,8.8*t.scale,Math.sin(a)*3*t.scale));dummy.position.copy(a0).add(b).multiplyScalar(.5);const d=b.sub(a0);dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());dummy.scale.set(t.scale,d.length(),t.scale);dummy.updateMatrix();branchMesh.setMatrixAt(i*4+j,dummy.matrix);}});

const bladeTex=texture(256,256,(c,w,h)=>{c.clearRect(0,0,w,h);for(let i=0;i<40;i++){const x=range(5,250),top=range(25,195);c.fillStyle=['#4b7d22','#789335','#a1aa4b','#2e551f'][i%4];c.beginPath();c.moveTo(x-4,h);c.quadraticCurveTo(x+range(-15,15),top+40,x+range(-30,30),top);c.quadraticCurveTo(x+6,top+70,x+5,h);c.fill();}});
const grassCards=new THREE.InstancedMesh(new THREE.PlaneGeometry(2.5,1.7),new THREE.MeshStandardMaterial({map:bladeTex,alphaTest:.45,side:THREE.DoubleSide,roughness:1}),5000);grassCards.receiveShadow=true;scene.add(grassCards);
for(let i=0;i<5000;i++){const a=at(rand()*LENGTH),side=rand()<.5?-1:1,p=a.p.clone().addScaledVector(a.n,side*range(9.7,24));p.y=groundHeight(p.x,p.z)+range(.3,.65);dummy.position.copy(p);dummy.rotation.set(0,rand()*TAU,0);dummy.scale.setScalar(range(.55,1.5));dummy.updateMatrix();grassCards.setMatrixAt(i,dummy.matrix);}
const rockTexture=texture(512,512,(c,w,h)=>{c.fillStyle='#a1a18b';c.fillRect(0,0,w,h);for(let i=0;i<65000;i++){const n=range(35,180);c.fillStyle=`rgba(${n},${n+4},${n-7},.3)`;c.fillRect(rand()*w,rand()*h,range(1,5),range(1,5));}for(let i=0;i<70;i++){c.strokeStyle='#37463730';c.lineWidth=range(1,5);c.beginPath();const x=rand()*w,y=rand()*h;c.moveTo(x,y);c.lineTo(x+range(-50,50),y+range(20,100));c.stroke();}});
const rockGeo=new THREE.IcosahedronGeometry(1,1);const rp=rockGeo.attributes.position;for(let i=0;i<rp.count;i++){const k=1+.12*Math.sin(rp.getX(i)*6+rp.getY(i)*8+rp.getZ(i)*5);rp.setXYZ(i,rp.getX(i)*k,rp.getY(i)*k,rp.getZ(i)*k);}rockGeo.computeVertexNormals();
const rocks=new THREE.InstancedMesh(rockGeo,mat(0xddddc9,{map:rockTexture,bumpMap:rockTexture,bumpScale:.25}),260);rocks.castShadow=rocks.receiveShadow=true;scene.add(rocks);
for(let i=0;i<260;i++){const a=at(rand()*LENGTH),p=a.p.clone().addScaledVector(a.n,(rand()<.5?-1:1)*range(12,80));p.y=groundHeight(p.x,p.z);dummy.position.copy(p);const sz=range(.6,3.5);dummy.scale.set(sz*range(.7,1.4),sz*range(.5,1.1),sz);dummy.rotation.set(rand(),rand()*6,rand());dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);rocks.setColorAt(i,new THREE.Color().setHSL(.12,.08,range(.27,.48)));}
// The stone gate posts and rocky bank at the starting line.
for(const side of [-1,1]){const a=at(2,side*11);const m=mesh(rockGeo,mat(0x999b89,{map:rockTexture,bumpMap:rockTexture,bumpScale:.3}));m.position.copy(a.p);m.position.y+=3.8;m.scale.set(3.1,8.2,3.5);m.rotation.z=side*.13;}
for(let i=0;i<17;i++){const a=at(i*4.7,-range(13,18));const m=mesh(rockGeo,mat(0x838c7a,{map:rockTexture,bumpMap:rockTexture,bumpScale:.3}));m.position.copy(a.p);m.position.y+=range(1,3);m.scale.set(range(2,4),range(3,7),range(2,4));m.rotation.set(rand(),rand()*4,0);}

const scenery=new THREE.Group();scene.add(scenery);
const fenceLogs=[];
function log(a,b,r=.16){fenceLogs.push({a,b,r});}
function fence(s0,s1,offset){let last=null;for(let s=s0;s<=s1;s+=4){const a=at(s,offset),p=a.p;p.y=groundHeight(p.x,p.z);log(p.clone().add(new THREE.Vector3(0,-.1,0)),p.clone().add(new THREE.Vector3(0,2.1,0)),.22);if(last)for(const h of [.8,1.6])log(last.clone().add(new THREE.Vector3(0,h,0)),p.clone().add(new THREE.Vector3(0,h,0)),.16);last=p;}}
fence(LENGTH*.145,LENGTH*.3,10.2);fence(LENGTH*.155,LENGTH*.215,-12.5);fence(LENGTH*.32,LENGTH*.37,10.5);fence(LENGTH*.62,LENGTH*.70,-10.8);fence(LENGTH*.74,LENGTH*.8,11);
function house(s,offset,scale=1,barn=false){const a=at(s,offset),group=new THREE.Group();group.position.copy(a.p);group.position.y=groundHeight(a.p.x,a.p.z);group.rotation.y=Math.atan2(a.t.x,a.t.z);group.scale.setScalar(scale);scenery.add(group);const wall=mat(barn?0x75604a:0xd8d2ad,{map:barn?timberTex:null});const roofMat=mat(barn?0x5e4c3a:0x7c3926,{map:timberTex});const beam=mat(0x3a2c24),glass=mat(0x8fa7a5,{metalness:.15,roughness:.28,emissive:0x56432c,emissiveIntensity:.25});box(group,wall,0,3.5,0,10,7,8);box(group,mat(0x777768),0,.4,0,10.3,.8,8.3);
  const roofGeo=new THREE.BufferGeometry();roofGeo.setAttribute('position',new THREE.Float32BufferAttribute([-5,7,-4,5,7,-4,0,10,-4,-5,7,4,0,10,4,5,7,4],3));roofGeo.computeVertexNormals();mesh(roofGeo,wall,group);
  for(const side of [-1,1]){const r=box(group,roofMat,side*2.8,8.45,0,6.7,.32,10);r.rotation.z=-side*.54;}
  for(let x=-4.7;x<=5;x+=2.4)for(const z of [-4.04,4.04]){box(group,beam,x,3.7,z,.2,6.7,.22);if(x<4){const b=box(group,beam,x+1.1,4.1,z,.16,3,.16);b.rotation.z=.75;}}
  for(const y of [1,3.8,6.8])box(group,beam,0,y,4.08,10,.22,.2);
  for(const side of [-1,1])for(const x of [-3,0,3])for(const y of [2.25,5.4]){box(group,beam,x,y,side*4.16,1.7,1.8,.15);box(group,glass,x,y,side*4.26,1.4,1.5,.03);box(group,wood,x,y,side*4.3,.08,1.5,.06);box(group,wood,x,y,side*4.3,1.5,.08,.06);}
  box(group,woodMat,0,1.4,4.32,1.7,2.6,.13);box(group,beam,0,4.2,5.3,10.8,.25,2.8);
  for(let x=-5;x<=5;x+=.6)box(group,darkwood,x,4.9,6.5,.1,1.4,.1);box(group,wood,0,5.55,6.5,10.4,.15,.15);
  box(group,mat(0x6d6555),3.3,9.7,-1.5,.9,3,.9);
  return group;
}
house(LENGTH*.184,-45,1.7,true);house(LENGTH*.27,23,2.1,true);
for(const [s,l,sz] of [[.405,36,.95],[.43,49,1.2],[.45,32,.8],[.465,62,1.3],[.49,-28,.9],[.69,40,1.25],[.81,-39,1.1]])house(LENGTH*s,l,sz);
// Grazing cows in the open meadow.
const cowWhite=mat(0xdadbd1),cowBlack=mat(0x242724),horn=mat(0xd4c39e),pink=mat(0xb98377);
for(let i=0;i<9;i++){const a=at(LENGTH*(.165+i*.004),-range(21,45));const g=new THREE.Group();g.position.copy(a.p);g.position.y=groundHeight(a.p.x,a.p.z);g.rotation.y=range(0,TAU);scenery.add(g);ellipsoid(g,cowWhite,0,1.25,0,.72,.7,1.25);for(let j=0;j<4;j++){const m=ellipsoid(g,cowBlack,range(-.65,.65),range(1,1.8),range(-.9,.9),range(.25,.5),.18,range(.3,.65));m.rotation.z=rand()*3;}for(const x of [-.46,.46])for(const z of [-.75,.75]){box(g,cowWhite,x,.5,z,.22,1.1,.24);box(g,cowBlack,x,.08,z,.25,.2,.27);}ellipsoid(g,cowWhite,0,1.55,1.35,.45,.45,.65);ellipsoid(g,pink,0,1.35,1.85,.42,.23,.28);for(const x of [-.23,.23]){ellipsoid(g,cowBlack,x,1.75,1.7,.06,.07,.05);const h=mesh(new THREE.ConeGeometry(.08,.32,6),horn,g);h.position.set(x,2,1.25);}for(const x of [-.5,.5])ellipsoid(g,cowBlack,x,1.8,1.2,.24,.12,.15);cylinderBetween(new THREE.Vector3(0,1.5,-1.15),new THREE.Vector3(.15,.6,-1.6),.045,cowBlack,g);}
// Wooden creek bridge early in the forest.
const creekS=LENGTH*.055,creek=at(creekS);const waterMat=new THREE.MeshPhysicalMaterial({color:0x508e9d,metalness:.28,roughness:.18,transparent:true,opacity:.86});
const creekWater=mesh(new THREE.PlaneGeometry(115,6),waterMat,scenery);creekWater.rotation.x=-Math.PI/2;creekWater.rotation.z=Math.atan2(creek.t.x,creek.t.z);creekWater.position.copy(creek.p);creekWater.position.y-=1.1;creekWater.castShadow=false;
for(let s=creekS-10;s<creekS+10;s+=.65){const a=at(s);const p=box(scenery,woodMat,a.p.x,a.p.y+.14,a.p.z,a.w*2+.6,.28,.58);p.rotation.y=Math.atan2(a.t.x,a.t.z);}
fence(creekS-11,creekS+11,8.9);fence(creekS-11,creekS+11,-8.9);
// Broad stone bridge and river overlooked by the village.
const bridgeS=LENGTH*.345;
const stoneTexture=texture(512,512,(c,w,h)=>{c.fillStyle='#9b9c85';c.fillRect(0,0,w,h);for(let y=0;y<h;y+=64){for(let x=-80;x<w;x+=128){const xx=x+(y%128?50:0);c.fillStyle=`rgb(${range(100,160)},${range(105,160)},${range(94,140)})`;c.fillRect(xx+2,y+2,123,59);}}for(let i=0;i<15000;i++){c.fillStyle=rand()<.5?'#ffffff0b':'#10100c10';c.fillRect(rand()*w,rand()*h,2,2);}});
const stoneMat=mat(0xe5dfc9,{map:stoneTexture,bumpMap:stoneTexture,bumpScale:.18});
ribbon(stoneMat,bridgeS-25,bridgeS+27,-1,1,.12);
for(let s=bridgeS-26;s<=bridgeS+27;s+=3.4){const a=at(s);for(const side of [-1,1]){const b=at(s,side*(a.w+.25));const m=box(scenery,stoneMat,b.p.x,b.p.y+.65,b.p.z,.65,1.3,3.5);m.rotation.y=Math.atan2(a.t.x,a.t.z);if(Math.round(s)%3===0){const p=box(scenery,stoneMat,b.p.x,b.p.y-4,b.p.z,1.4,8,1.6);p.rotation.y=m.rotation.y;}}}
const river=at(bridgeS);const lake=mesh(new THREE.CircleGeometry(84,64),waterMat,scenery);lake.rotation.x=-Math.PI/2;lake.scale.set(1,1.9,1);lake.position.copy(river.p).addScaledVector(river.n,-45);lake.position.y=-.8;lake.castShadow=false;
// Chevron boards make the tight farm bend readable.
const arrowTex=texture(128,128,(c,w,h)=>{c.clearRect(0,0,w,h);c.shadowColor='#75ff05';c.shadowBlur=12;c.fillStyle='#acff22';c.strokeStyle='#20842e';c.lineWidth=4;c.beginPath();c.moveTo(28,18);c.lineTo(102,64);c.lineTo(28,110);c.lineTo(48,64);c.closePath();c.fill();c.stroke();});
const signMat=new THREE.MeshBasicMaterial({map:arrowTex,transparent:true,side:THREE.DoubleSide,depthWrite:false});
for(let j=0;j<6;j++){const a=at(LENGTH*.252+j*4,-10);const m=mesh(new THREE.PlaneGeometry(2.3,2.3),signMat,scenery);m.position.copy(a.p);m.position.y+=2.7;m.rotation.y=Math.atan2(a.t.x,a.t.z)+Math.PI;log(a.p.clone(),a.p.clone().add(new THREE.Vector3(0,2.3,0)),.11);}
const logs=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,8),woodMat,fenceLogs.length);logs.castShadow=logs.receiveShadow=true;scene.add(logs);
fenceLogs.forEach((l,i)=>{const d=l.b.clone().sub(l.a);dummy.position.copy(l.a).add(l.b).multiplyScalar(.5);dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());dummy.scale.set(l.r,d.length(),l.r);dummy.updateMatrix();logs.setMatrixAt(i,dummy.matrix);});
// Consolidate the static buildings into material batches.
function mergeScenery(root){root.updateMatrixWorld(true);const groups=new Map();root.traverse(m=>{if(!m.isMesh||Array.isArray(m.material)||m.material.transparent)return;let list=groups.get(m.material);if(!list){list=[];groups.set(m.material,list);}list.push(m);});for(const [material,list] of groups){if(list.length<2)continue;const pos=[],norm=[],uv=[];for(const m of list){const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry;const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,normalMatrix=new THREE.Matrix3().getNormalMatrix(m.matrixWorld);for(let i=0;i<p.count;i++){const v=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);pos.push(v.x,v.y,v.z);const nn=new THREE.Vector3().fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize();norm.push(nn.x,nn.y,nn.z);uv.push(u?u.getX(i):0,u?u.getY(i):0);}m.parent.remove(m);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));mesh(g,material);}}
mergeScenery(scenery);
function chunkInstances(source,cellSize=65){
  const chunks=new Map(),matrix=new THREE.Matrix4(),position=new THREE.Vector3(),color=new THREE.Color();
  for(let i=0;i<source.count;i++){source.getMatrixAt(i,matrix);position.setFromMatrixPosition(matrix);const key=Math.floor(position.x/cellSize)+','+Math.floor(position.z/cellSize);if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(i);}
  for(const ids of chunks.values()){const batch=new THREE.InstancedMesh(source.geometry,source.material,ids.length);batch.castShadow=source.castShadow;batch.receiveShadow=source.receiveShadow;ids.forEach((id,i)=>{source.getMatrixAt(id,matrix);batch.setMatrixAt(i,matrix);if(source.instanceColor){source.getColorAt(id,color);batch.setColorAt(i,color);}});batch.computeBoundingSphere();scene.add(batch);}
  scene.remove(source);
}
if(softwareRenderer){
  // Keep complex vegetation inexpensive on CPU WebGL implementations.
  pineMesh.material=new THREE.MeshLambertMaterial({map:needleTex,vertexColors:true,color:0x9daa91,alphaTest:.5,side:THREE.DoubleSide});pineMesh.receiveShadow=false;
  crowns.material=new THREE.MeshLambertMaterial({color:0xa3b299});crowns.receiveShadow=false;
  for(const m of [trunks,branchMesh]){m.material=new THREE.MeshLambertMaterial({color:0x51402a});m.receiveShadow=false;}
  grassCards.material=new THREE.MeshLambertMaterial({map:bladeTex,alphaTest:.45,side:THREE.DoubleSide,color:0xbbbda2});grassCards.receiveShadow=false;
  terrainMesh.material=new THREE.MeshLambertMaterial({map:grassTex,vertexColors:true,color:0xc3c7b8});
}
[trunks,pineMesh,crowns,branchMesh,grassCards,rocks,logs].forEach(m=>chunkInstances(m));
const checkTex=texture(512,128,(c,w,h)=>{for(let y=0;y<2;y++)for(let x=0;x<16;x++){c.fillStyle=(x+y)%2?'#f7f2d8':'#202821';c.fillRect(x*32,y*64,32,64);}});checkTex.wrapS=checkTex.wrapT=THREE.ClampToEdgeWrapping;
const start=at(2);const finishStripe=mesh(new THREE.PlaneGeometry(start.w*2.45,2.2),new THREE.MeshStandardMaterial({map:checkTex,roughness:1}));finishStripe.rotation.x=-Math.PI/2;finishStripe.rotation.z=Math.atan2(start.t.x,start.t.z);finishStripe.position.copy(start.p);finishStripe.position.y+=.17;finishStripe.castShadow=false;

// The pigeon and its deep violet, feather-winged racing kart.
const kart=new THREE.Group();scene.add(kart);
const purple=mat(0x342395,{metalness:.35,roughness:.28}),purpleLight=mat(0x6856b3,{metalness:.2,roughness:.38}),navy=mat(0x171d5f,{metalness:.45,roughness:.26}),black=mat(0x191c22),rubber=mat(0x17181a,{roughness:.95}),white=mat(0xf1efe5),orange=mat(0xe9a134),birdPurple=mat(0x7c68a1),face=mat(0xc1b5d3);
const body=new THREE.Group();kart.add(body);
ellipsoid(body,navy,0,.54,0,.8,.31,1.17);ellipsoid(body,purple,0,.62,.58,.69,.22,.66);box(body,navy,0,.38,-.6,1.5,.27,.55);box(body,black,0,.68,-.2,.82,.18,1.1);box(body,black,0,.92,-.46,.72,.6,.19);
for(const side of [-1,1]){const wing=box(body,purple,side*.75,.88,-.7,.94,.08,.5);wing.rotation.z=side*.12;wing.rotation.y=side*.15;for(let j=0;j<7;j++){const feather=box(body,j%2?purpleLight:white,side*(.48+j*.12),.91,-.72-j*.018,.052,.025,.42-j*.025);feather.rotation.y=-side*.25;}box(body,mat(0xf53e19,{emissive:0xf63b0d,emissiveIntensity:.7}),side*.54,.57,-1.02,.43,.1,.04);const ex=mesh(new THREE.CylinderGeometry(.105,.13,.45,10),steel,body);ex.rotation.x=Math.PI/2;ex.position.set(side*.44,.32,-1.19);}
const plateTex=texture(256,80,(c,w,h)=>{c.fillStyle='#e4d8e5';c.fillRect(0,0,w,h);c.fillStyle='#452767';c.font='bold 54px monospace';c.textAlign='center';c.fillText('pidgin',128,59);});plateTex.wrapS=plateTex.wrapT=THREE.ClampToEdgeWrapping;
box(body,steel,0,.4,-1.05,.66,.22,.05);const plate=mesh(new THREE.PlaneGeometry(.61,.18),new THREE.MeshBasicMaterial({map:plateTex}),body);plate.rotation.y=Math.PI;plate.position.set(0,.4,-1.082);
const wheels=[];
const treadTex=texture(128,128,(c,w,h)=>{c.fillStyle='#24262a';c.fillRect(0,0,w,h);for(let y=0;y<128;y+=15){c.strokeStyle='#070809';c.lineWidth=5;c.beginPath();c.moveTo(0,y);c.lineTo(64,y+12);c.lineTo(128,y);c.stroke();}});
const tireMat=mat(0x777777,{map:treadTex,roughness:1});
for(const x of [-.87,.87])for(const z of [-.68,.7]){const g=new THREE.Group();g.position.set(x,.37,z);body.add(g);const tire=mesh(new THREE.CylinderGeometry(.36,.36,.3,20),tireMat,g);tire.rotation.z=Math.PI/2;const rim=mesh(new THREE.CylinderGeometry(.235,.235,.315,16),steel,g);rim.rotation.z=Math.PI/2;const hub=mesh(new THREE.CylinderGeometry(.105,.105,.335,10),purpleLight,g);hub.rotation.z=Math.PI/2;for(let j=0;j<5;j++){const spoke=box(g,white,0,Math.cos(j/5*TAU)*.13,Math.sin(j/5*TAU)*.13,.326,.035,.19);spoke.rotation.x=-j/5*TAU;}wheels.push(g);}
const driver=new THREE.Group();driver.position.set(0,.85,-.07);body.add(driver);
ellipsoid(driver,birdPurple,0,.25,0,.34,.45,.31);ellipsoid(driver,face,0,.67,.04,.29,.32,.28);ellipsoid(driver,birdPurple,0,.88,-.08,.18,.25,.17);
for(const side of [-1,1]){ellipsoid(driver,purpleLight,side*.27,.25,.04,.12,.28,.23);ellipsoid(driver,white,side*.13,.74,.265,.125,.14,.075);ellipsoid(driver,black,side*.13,.74,.326,.057,.078,.027);ellipsoid(driver,white,side*.11,.77,.35,.02,.028,.01);}
const beak=mesh(new THREE.ConeGeometry(.13,.32,5),orange,driver);beak.rotation.x=Math.PI/2;beak.position.set(0,.6,.37);
const steering=mesh(new THREE.TorusGeometry(.2,.025,6,16),black,body);steering.position.set(0,.9,.43);steering.rotation.x=-.6;
const shadowTex=texture(128,128,(c,w,h)=>{const g=c.createRadialGradient(64,64,8,64,64,64);g.addColorStop(0,'#0008');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,w,h);});
const contactShadow=new THREE.Mesh(new THREE.PlaneGeometry(3.4,4.1),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));contactShadow.rotation.x=-Math.PI/2;scene.add(contactShadow);
// A starter bird carries the red / amber / green lantern.
const starter=new THREE.Group();scene.add(starter);const sa=at(7,-2.7);starter.position.copy(sa.p);starter.position.y+=6.6;starter.rotation.y=Math.atan2(sa.t.x,sa.t.z)+Math.PI;
ellipsoid(starter,mat(0x2046af),0,.4,0,.24,.7,.3);ellipsoid(starter,purpleLight,0,.95,.05,.25,.3,.28);
const starterWings=[];for(const side of [-1,1]){const g=new THREE.Group();g.position.set(side*.18,.65,0);starter.add(g);for(let j=0;j<9;j++){const f=ellipsoid(g,j%2?purple:navy,side*(.2+j*.23),0,-j*.015,.24,.055,.58-j*.025);f.rotation.y=side*.25;}starterWings.push({g,side});}
box(starter,black,0,-.65,.05,.8,.9,.45);const bulb=mesh(new THREE.SphereGeometry(.24,16,12),mat(0xff1515,{emissive:0xff0000,emissiveIntensity:2}),starter);bulb.position.set(0,-.63,.3);

// Banana peels spin the kart; nitro canisters replenish the boost tank.
const hazards=[],pickups=[];
const bananaMat=mat(0xffd724,{roughness:.58}),bananaTip=mat(0x6b5024);
function banana(s,lane){const a=at(s,lane),g=new THREE.Group();g.position.copy(a.p);g.position.y+=.12;g.rotation.y=rand()*TAU;scene.add(g);for(let i=0;i<3;i++){const ang=i/3*TAU,pts=[];for(let j=0;j<5;j++){const r=j*.32;pts.push(new THREE.Vector3(Math.sin(ang)*r,.08+Math.sin(j/4*Math.PI)*.22,Math.cos(ang)*r));}const peel=mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),8,.17,5,false),bananaMat,g);peel.scale.y=.5;const tip=mesh(new THREE.SphereGeometry(.1,6,4),bananaTip,g);tip.position.copy(pts[4]);}const middle=mesh(new THREE.ConeGeometry(.24,1.1,7),bananaMat,g);middle.position.y=.57;middle.rotation.z=.14;hazards.push({g,s,lane,cooldown:0});}
for(const [f,l] of [[.19,2],[.245,-1],[.275,-3],[.32,3],[.425,-1],[.54,2],[.62,-3],[.76,0],[.88,3]])banana(LENGTH*f,l);
const blueBottle=mat(0x208ce1,{metalness:.32,roughness:.17,emissive:0x095a9c,emissiveIntensity:.6});
for(const [f,l] of [[.085,2],[.14,-2],[.23,1],[.29,3],[.39,-3],[.48,2],[.59,-2],[.72,3],[.83,-2],[.94,1]]){const a=at(LENGTH*f,l),g=new THREE.Group();g.position.copy(a.p);g.position.y+=.8;scene.add(g);const bottle=mesh(new THREE.CylinderGeometry(.25,.29,.75,8),blueBottle,g);box(g,steel,0,.49,0,.27,.22,.27);const ring=mesh(new THREE.TorusGeometry(.3,.045,5,14),white,g);ring.rotation.x=Math.PI/2;ring.position.y=-.13;pickups.push({g,baseY:g.position.y,s:LENGTH*f,lane:l,active:true});}

// Pooled dust, drift sparks and glowing exhaust.
const MAXP=1100,particles=Array.from({length:MAXP},()=>({life:0,max:1,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:1,r:1,g:1,b:1}));let particleCursor=0;
const pgeom=new THREE.BufferGeometry(),positions=new Float32Array(MAXP*3),colors=new Float32Array(MAXP*3),sizes=new Float32Array(MAXP),alphas=new Float32Array(MAXP);
pgeom.setAttribute('position',new THREE.BufferAttribute(positions,3));pgeom.setAttribute('color',new THREE.BufferAttribute(colors,3));pgeom.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));pgeom.setAttribute('aAlpha',new THREE.BufferAttribute(alphas,1));
const particleMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,uniforms:{uPixel:{value:renderer.getPixelRatio()}},vertexShader:`attribute float aSize;attribute float aAlpha;varying vec3 vColor;varying float vAlpha;uniform float uPixel;void main(){vColor=color;vAlpha=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*420.*uPixel/-mv.z,1.,90.);}`,fragmentShader:`varying vec3 vColor;varying float vAlpha;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vColor,vAlpha*pow(1.-d,1.7));}`});
const particlePoints=new THREE.Points(pgeom,particleMat);particlePoints.frustumCulled=false;scene.add(particlePoints);
function emit(x,y,z,color,size=.4,life=.6,velocity=1){const p=particles[particleCursor++%MAXP];p.x=x;p.y=y;p.z=z;p.vx=range(-1,1)*velocity;p.vy=range(.2,1.5)*velocity;p.vz=range(-1,1)*velocity;p.life=p.max=life;p.size=size;p.r=color[0];p.g=color[1];p.b=color[2];}
function stepParticles(dt){for(let i=0;i<MAXP;i++){const p=particles[i];if(p.life>0){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=dt*.4;positions[i*3]=p.x;positions[i*3+1]=p.y;positions[i*3+2]=p.z;colors[i*3]=p.r;colors[i*3+1]=p.g;colors[i*3+2]=p.b;sizes[i]=p.size*(1.5-p.life/p.max*.5);alphas[i]=Math.max(0,p.life/p.max)*.65;}else alphas[i]=0;}for(const a of Object.values(pgeom.attributes))a.needsUpdate=true;}
const skidCount=360,skids=new THREE.InstancedMesh(new THREE.PlaneGeometry(.12,.8),new THREE.MeshBasicMaterial({color:0x2b2019,transparent:true,opacity:.25,depthWrite:false}),skidCount);scene.add(skids);let skidIndex=0;dummy.scale.set(0,0,0);dummy.updateMatrix();for(let i=0;i<skidCount;i++)skids.setMatrixAt(i,dummy.matrix);
function stampSkid(x,z,y,yaw){dummy.position.set(x,y+.15,z);dummy.rotation.set(-Math.PI/2,0,yaw);dummy.scale.set(1,1,1);dummy.updateMatrix();skids.setMatrixAt(skidIndex++%skidCount,dummy.matrix);skids.instanceMatrix.needsUpdate=true;}

// Web Audio engine, gravel, boosts and a quiet procedural valley melody.
let audio=null,muted=false;
function initAudio(){if(audio){if(audio.ctx.state==='suspended')audio.ctx.resume();return;}try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const master=ctx.createGain();master.gain.value=.22;master.connect(ctx.destination);const engine=ctx.createOscillator(),engine2=ctx.createOscillator(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();engine.type='sawtooth';engine2.type='triangle';filter.type='lowpass';filter.frequency.value=380;gain.gain.value=.035;engine.connect(filter);engine2.connect(filter);filter.connect(gain);gain.connect(master);engine.start();engine2.start();const noiseBuffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const data=noiseBuffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;const noise=ctx.createBufferSource();noise.buffer=noiseBuffer;noise.loop=true;const nf=ctx.createBiquadFilter();nf.type='lowpass';nf.frequency.value=1400;const gravel=ctx.createGain();gravel.gain.value=0;noise.connect(nf);nf.connect(gravel);gravel.connect(master);noise.start();audio={ctx,master,engine,engine2,filter,gain,gravel,nextNote:0,note:0};}catch(e){muted=true;$('sound').textContent='♪ OFF';}}
function tone(freq,duration=.12,type='sine',volume=.25,slide=0){if(!audio||muted)return;const {ctx,master}=audio;const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,ctx.currentTime);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(35,freq+slide),ctx.currentTime+duration);g.gain.setValueAtTime(volume,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);o.connect(g);g.connect(master);o.start();o.stop(ctx.currentTime+duration);}
function soundToggle(){initAudio();muted=!muted;if(audio)audio.master.gain.setTargetAtTime(muted?0:.22,audio.ctx.currentTime,.03);$('sound').textContent=muted?'♪ OFF':'♪ ON';}
function stepAudio(){if(!audio)return;const {ctx}=audio;const v=Math.abs(player.speed);audio.engine.frequency.setTargetAtTime(43+v*3.6+(player.boost>0?30:0),ctx.currentTime,.1);audio.engine2.frequency.setTargetAtTime(22+v*1.85,ctx.currentTime,.1);audio.filter.frequency.setTargetAtTime(180+v*25,ctx.currentTime,.1);audio.gain.gain.setTargetAtTime(paused||state==='finish'?.01:.022+v*.001,ctx.currentTime,.1);audio.gravel.gain.setTargetAtTime(paused?0:Math.min(.06,v*.0015),ctx.currentTime,.1);if(!muted&&!paused&&ctx.currentTime>audio.nextNote){const melody=[0,7,12,7,4,7,11,7,2,9,14,9,5,9,12,9,0,7,12,16,14,12,7,4,5,12,9,7,2,7,11,7];const note=melody[audio.note++%melody.length];tone(146.832*Math.pow(2,note/12),.65,'sine',.025);if(audio.note%4===0)tone(73.416*Math.pow(2,(audio.note%16<8?0:5)/12),1.2,'triangle',.025);audio.nextNote=ctx.currentTime+.29;}}

const keys=new Set();let state='countdown',paused=false,simTime=0,raceTime=0,countdown=2.5,lastCountdown=-1,noticeTimer=0,helpVisible=true,helpTime=5;
const player={x:0,z:0,y:0,yaw:0,speed:0,steer:0,idx:0,s:0,lastS:0,travel:0,checkpoint:0,hop:0,vy:0,drift:0,driftSign:0,wasDrifting:false,boost:0,nitro:30,spin:0,collision:0,rescues:0,topSpeed:0,usedNitro:false};
let bestTime=0;try{bestTime=Number(localStorage.getItem('valley-run-best'))||0;}catch(e){}
const formatTime=t=>`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}.${Math.floor((t%1)*1000).toString().padStart(3,'0')}`;
function notify(text,duration=1.6){$('notice').textContent=text;noticeTimer=duration;$('notice').style.opacity=1;}
function reset(){const a=at(0);Object.assign(player,{x:a.p.x,z:a.p.z,y:a.p.y,yaw:Math.atan2(a.t.x,a.t.z),speed:0,steer:0,idx:0,s:0,lastS:0,travel:0,checkpoint:0,hop:0,vy:0,drift:0,driftSign:0,wasDrifting:false,boost:0,nitro:30,spin:0,collision:0,rescues:0,topSpeed:0,usedNitro:false});state='countdown';paused=false;raceTime=0;countdown=2.5;lastCountdown=-1;noticeTimer=0;helpTime=5;starter.visible=true;$('message').textContent='Auf die Plätze …';bulb.material.color.setHex(0xff1515);bulb.material.emissive.setHex(0xff0000);$('panel').classList.add('hidden');$('notice').style.opacity=0;for(const p of pickups){p.active=true;p.g.visible=true;}for(const h of hazards)h.cooldown=0;for(const p of particles)p.life=0;cameraSnap=true;}
function rescue(){if(state!=='race')return;const a=at(player.s);player.x=a.p.x;player.z=a.p.z;player.yaw=Math.atan2(a.t.x,a.t.z);player.speed=0;player.hop=0;player.vy=0;player.spin=0;player.drift=0;player.boost=0;player.rescues++;raceTime+=2;cameraSnap=true;notify('Back on track · +2 seconds',1.8);tone(330,.3,'triangle',.1,-120);}
function pauseToggle(){if(state==='finish')return;paused=!paused;$('panel').classList.toggle('hidden',!paused);if(paused){$('panelEyebrow').textContent='VALLEY RUN';$('panelTitle').textContent='Paused';$('panelText').textContent='The valley can wait. Your race resumes right where you left it.';$('results').innerHTML='';$('primary').innerHTML='Continue <span>↵</span>';}}
function finish(){state='finish';player.boost=0;tone(523,.25,'triangle',.3);setTimeout(()=>tone(659,.25,'triangle',.3),180);setTimeout(()=>tone(784,.7,'triangle',.3),360);const record=!bestTime||raceTime<bestTime;if(record){bestTime=raceTime;try{localStorage.setItem('valley-run-best',bestTime.toString());}catch(e){}}$('panelEyebrow').textContent=record?'NEW PERSONAL BEST':'LAP COMPLETE';$('panelTitle').textContent='Finish!';$('panelText').textContent='Through the forest, around the farm, and home again.';$('results').innerHTML=`<div><span>Lap time</span><strong>${formatTime(raceTime)}</strong></div><div><span>Personal best</span><span>${formatTime(bestTime)}</span></div><div><span>Top speed</span><span>${Math.round(player.topSpeed*3.6)} km/h</span></div><div><span>Rescues</span><span>${player.rescues}</span></div>`;$('primary').innerHTML='Race again <span>↵</span>';$('panel').classList.remove('hidden');}
function press(e){if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Backspace','Tab'].includes(e.code))e.preventDefault();initAudio();if(!e.repeat){if(e.code==='KeyR')reset();if(e.code==='Backspace')rescue();if(e.code==='KeyP'||e.code==='Escape')pauseToggle();if(e.code==='KeyM')soundToggle();if(e.code==='KeyH'){helpVisible=!helpVisible;helpTime=100000;}if(e.code==='Enter'){if(state==='finish')reset();else if(paused)pauseToggle();}if(e.code==='Space'&&state==='race'&&!paused&&player.hop<.03&&player.spin<=0){player.vy=3.5;tone(160,.12,'triangle',.09,110);}}keys.add(e.code);}
window.addEventListener('keydown',press);window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(state==='race'&&!paused)pauseToggle();});
$('help').onclick=()=>{helpVisible=!helpVisible;helpTime=100000;};$('sound').onclick=soundToggle;
$('primary').onclick=()=>{initAudio();if(state==='finish')reset();else if(paused)pauseToggle();};$('restart').onclick=reset;
const down=(...codes)=>codes.some(c=>keys.has(c));
let skidTick=0;
function step(dt){simTime+=dt;waterMat.roughness=.19+Math.sin(simTime*.8)*.025;if(noticeTimer>0){noticeTimer-=dt;if(noticeTimer<=0)$('notice').style.opacity=0;}
  for(const p of pickups){if(p.active){p.g.rotation.y+=dt*1.3;p.g.position.y=p.baseY+Math.sin(simTime*2+p.s)*.15;}}
  starterWings.forEach(w=>w.g.rotation.z=Math.sin(simTime*7)*.28*w.side);starter.position.y=sa.p.y+6.6+Math.sin(simTime*2)*.18;
  if(state==='countdown'){countdown-=dt;const phase=countdown>1.65?0:countdown>.8?1:2;if(phase!==lastCountdown){lastCountdown=phase;tone(phase===2?660:440,.14,'sine',.2);}$('message').textContent=phase===0?'Auf die Plätze …':phase===1?'Fertig?':'Fertig?';bulb.material.color.setHex(phase<1?0xff1a0a:0xffa600);bulb.material.emissive.setHex(phase<1?0xff0000:0xff8800);if(countdown<=0){state='race';$('message').textContent='Los!';bulb.material.color.setHex(0x62ff34);bulb.material.emissive.setHex(0x45ff00);tone(880,.4,'sine',.25);}}
  if(state==='race'){raceTime+=dt;helpTime-=dt;if(raceTime>1.1)$('message').textContent='';if(raceTime>1.2){starter.position.y+=raceTime*3;starter.visible=raceTime<3;}const throttle=down('KeyW','ArrowUp'),brake=down('KeyS','ArrowDown'),steerInput=(down('KeyD','ArrowRight')?1:0)-(down('KeyA','ArrowLeft')?1:0);
    player.steer=lerp(player.steer,steerInput,1-Math.exp(-dt*9));const q=nearest(player.x,player.z,player.idx);player.idx=q.idx;player.s=q.s;
    const offroad=Math.abs(q.lane)>q.w+.7;
    let delta=q.s-player.lastS;if(delta<-LENGTH*.5)delta+=LENGTH;if(delta>LENGTH*.5)delta-=LENGTH;if(Math.abs(delta)<15)player.travel+=delta;player.lastS=q.s;
    const cp=Math.floor(q.s/LENGTH*12);if(cp===player.checkpoint+1)player.checkpoint=cp;
    if(player.travel>LENGTH-4&&player.checkpoint>=11){finish();}
    player.boost=Math.max(0,player.boost-dt);player.collision=Math.max(0,player.collision-dt);
    const drifting=down('Space')&&Math.abs(player.speed)>8&&Math.abs(player.steer)>.12&&player.spin<=0;
    if(drifting){if(!player.wasDrifting)player.driftSign=Math.sign(player.steer);player.drift=Math.min(3.8,player.drift+dt);}
    else if(player.wasDrifting){if(player.drift>.65){player.boost=Math.max(player.boost,.6+player.drift*.45);notify(player.drift>1.6?'SUPER DRIFT!':'DRIFT BOOST!',1);tone(player.drift>1.6?770:580,.2,'triangle',.2,400);}player.drift=0;player.driftSign=0;}
    player.wasDrifting=drifting;
    const nitro=down('ShiftLeft','ShiftRight')&&player.nitro>0&&throttle&&player.spin<=0;
    if(nitro){player.nitro=Math.max(0,player.nitro-dt*22);player.boost=Math.max(player.boost,.12);if(!player.usedNitro)tone(220,.45,'sawtooth',.09,560);}player.usedNitro=nitro;
    let top=player.boost>0?37:28.5;if(offroad)top*=.56;
    if(player.spin>0){player.spin-=dt;player.yaw+=dt*9;player.speed*=Math.exp(-dt*1.1);}
    else {if(throttle)player.speed+=dt*(player.speed<top?14*(1-Math.max(0,player.speed)/(top*1.35)): -10);else if(!brake)player.speed*=Math.exp(-dt*(offroad?1.1:.38));if(brake){if(player.speed>1)player.speed-=dt*27;else player.speed=Math.max(-8,player.speed-dt*8);}player.speed-=dt*q.t.y*6;
      const speedFactor=clamp(Math.abs(player.speed)/8,0,1);let turn=(1.2-clamp(Math.abs(player.speed)/50,0,.45))*speedFactor;
      player.yaw+=player.steer*dt*turn*(player.speed<0?-1:1)*(drifting?1.18:1);
      // Gentle caster steering keeps long straights comfortable without taking over turns.
      if(!steerInput&&!drifting&&!offroad&&player.speed>3){const target=Math.atan2(q.t.x,q.t.z);let err=Math.atan2(Math.sin(target-player.yaw),Math.cos(target-player.yaw));if(Math.abs(err)<.65)player.yaw+=err*dt*.85;}
    }
    player.speed=clamp(player.speed,-8,40);if(offroad&&player.speed>top)player.speed-=dt*12;
    const moveYaw=player.yaw-(drifting?player.driftSign*.22:0);player.x+=Math.sin(moveYaw)*player.speed*dt;player.z+=Math.cos(moveYaw)*player.speed*dt;
    // Solid pasture fences and bridge parapets.
    const f=q.s/LENGTH,fenced=(f>.145&&f<.3)||(f>.32&&f<.37)||Math.abs(q.s-creekS)<12;
    if(fenced&&Math.abs(q.lane)>q.w+1.3&&Math.abs(q.lane)<q.w+4){const side=Math.sign(q.lane),push=(Math.abs(q.lane)-q.w-1.3);player.x-=q.n.x*side*push;player.z-=q.n.z*side*push;if(player.collision<=0){player.speed*=.48;player.collision=.5;tone(95,.18,'square',.13,-60);notify('Fence collision',.7);}}
    if(player.collision<=0)for(const t of treePositions){if(Math.abs(t.p.x-player.x)<t.scale*.7&&Math.abs(t.p.z-player.z)<t.scale*.7){player.speed=-player.speed*.23;player.x-=Math.sin(player.yaw)*1.1;player.z-=Math.cos(player.yaw)*1.1;player.collision=1;tone(80,.18,'square',.15,-40);break;}}
    player.vy-=dt*12;player.hop=Math.max(0,player.hop+player.vy*dt);if(player.hop===0)player.vy=0;
    const nq=nearest(player.x,player.z,player.idx);player.y=groundHeight(player.x,player.z,nq)+.12;
    if(nq.d>65)rescue();
    for(const h of hazards){h.cooldown=Math.max(0,h.cooldown-dt);if(h.cooldown<=0&&Math.abs(q.s-h.s)<3&&Math.abs(q.lane-h.lane)<1.35&&player.hop<.8&&player.spin<=0){h.cooldown=4;player.spin=1.25;player.speed*=.53;player.boost=0;player.drift=0;notify('Banana! Watch the racing line.',1.6);tone(700,.8,'sawtooth',.13,-600);for(let j=0;j<25;j++)emit(player.x,player.y+.5,player.z,[1,.85,.1],.2,.8,3);}}
    for(const p of pickups){if(p.active&&Math.abs(q.s-p.s)<2.1&&Math.abs(q.lane-p.lane)<1.35){p.active=false;p.g.visible=false;player.nitro=Math.min(100,player.nitro+24);notify('NITRO +24',1);tone(880,.12,'sine',.2);setTimeout(()=>tone(1320,.18,'sine',.13),80);for(let j=0;j<20;j++)emit(player.x,player.y+.5,player.z,[.1,.7,1],.24,.7,2);}}
    player.topSpeed=Math.max(player.topSpeed,Math.abs(player.speed));
    if(Math.abs(player.speed)>3){const forward=new THREE.Vector3(Math.sin(player.yaw),0,Math.cos(player.yaw)),right=new THREE.Vector3(forward.z,0,-forward.x);const boosted=player.boost>0;for(const side of [-1,1]){const p=new THREE.Vector3(player.x,player.y+.24,player.z).addScaledVector(forward,-1.1).addScaledVector(right,side*.7);const color=boosted?(nitro?[.1,.72,1]:[1,.47,.035]):drifting?(player.drift>1.6?[1,.36,.03]:player.drift>.65?[.15,.6,1]:[1,.8,.2]):[.59,.39,.16];const num=boosted?5:drifting?3:1;for(let j=0;j<num;j++){emit(p.x+range(-.15,.15),p.y+player.hop,p.z+range(-.15,.15),color,boosted?range(.18,.4):range(.25,.5),boosted?range(.2,.6):range(.35,.8),boosted?1:1.5);}if(drifting&&player.hop<.1&&skidTick%3===0)stampSkid(p.x,p.z,player.y,player.yaw);}skidTick++;}
  } else if(state==='finish'){player.speed*=Math.exp(-dt*2.5);}
  stepParticles(dt);
}

// Compact, reference-style on-screen race instruments.
const mapCanvas=$('map'),mapCtx=mapCanvas.getContext('2d'),gaugeCtx=$('gauge').getContext('2d');
const minX=Math.min(...path.map(p=>p.p.x)),maxX=Math.max(...path.map(p=>p.p.x)),minZ=Math.min(...path.map(p=>p.p.z)),maxZ=Math.max(...path.map(p=>p.p.z));
const mapScale=Math.min(490/(maxX-minX),440/(maxZ-minZ));
function mapPoint(x,z){return [25+(x-minX)*mapScale,20+(z-minZ)*mapScale];}
const mapBack=document.createElement('canvas');mapBack.width=540;mapBack.height=490;const mb=mapBack.getContext('2d');mb.beginPath();path.forEach((a,i)=>{const [x,y]=mapPoint(a.p.x,a.p.z);if(i===0)mb.moveTo(x,y);else mb.lineTo(x,y);});mb.closePath();mb.strokeStyle='#1a252e88';mb.lineWidth=7;mb.stroke();mb.strokeStyle='#eee9e1';mb.lineWidth=3;mb.stroke();const [mx,mz]=mapPoint(start.p.x,start.p.z);mb.fillStyle='#e4c568';mb.fillRect(mx-3,mz-4,6,8);
function portrait(){const c=$('portrait').getContext('2d');c.clearRect(0,0,80,90);c.fillStyle='#6d5b93';c.beginPath();c.ellipse(35,48,25,36,-.15,0,TAU);c.fill();c.fillStyle='#aca1c9';c.beginPath();c.ellipse(39,31,22,24,0,0,TAU);c.fill();for(const x of [32,50]){c.fillStyle='white';c.beginPath();c.ellipse(x,28,9,11,0,0,TAU);c.fill();c.fillStyle='#1b1831';c.beginPath();c.ellipse(x+3,29,4,6,0,0,TAU);c.fill();}c.fillStyle='#dca136';c.beginPath();c.moveTo(40,40);c.lineTo(65,43);c.lineTo(43,51);c.fill();}portrait();
function updateHud(){ $('timer').textContent=formatTime(raceTime);$('lap').innerHTML=`1 / 1 <span class="flag" aria-label="Finish flag"></span>`;$('best').textContent=bestTime?`BEST ${formatTime(bestTime)}`:'';
  mapCtx.clearRect(0,0,540,490);mapCtx.drawImage(mapBack,0,0);const [x,z]=mapPoint(player.x,player.z);mapCtx.save();mapCtx.translate(x,z);mapCtx.rotate(Math.PI-player.yaw);mapCtx.fillStyle='#f6d558';mapCtx.beginPath();mapCtx.moveTo(0,-12);mapCtx.lineTo(7,8);mapCtx.lineTo(-7,8);mapCtx.closePath();mapCtx.fill();mapCtx.restore();mapCtx.fillStyle='#be9fe9';mapCtx.strokeStyle='#fff';mapCtx.lineWidth=2;mapCtx.beginPath();mapCtx.ellipse(x,z,5.5,8,0,0,TAU);mapCtx.fill();mapCtx.stroke();
  const c=gaugeCtx;c.clearRect(0,0,420,420);const cx=253,cy=253,outer=155,inner=105;const speed=Math.abs(player.speed),filled=Math.ceil(speed/37*10);for(let i=0;i<10;i++){const a=(140+i*17.5)*Math.PI/180,b=a+16.1*Math.PI/180;c.beginPath();c.arc(cx,cy,outer,a,b);c.arc(cx,cy,inner,b,a,true);c.closePath();c.fillStyle=i<filled?`hsl(${59-i*6.2},100%,53%)`:`hsla(${59-i*6.2},100%,43%,.27)`;c.fill();c.strokeStyle='#65431a55';c.lineWidth=2;c.stroke();}c.fillStyle='#ffffff';c.font='1000 88px Arial Black, Arial';c.textAlign='center';c.shadowColor='#172012';c.shadowBlur=3;c.shadowOffsetX=3;c.shadowOffsetY=4;c.fillText('1',cx,cy+30);c.shadowBlur=0;c.shadowOffsetX=0;c.shadowOffsetY=0;
  c.save();c.translate(cx,cy);c.rotate(-.25);c.fillStyle='#163d4c99';c.fillRect(-67,105,18,49);c.fillStyle=player.usedNitro?'#73eaff':'#188acb';c.fillRect(-67,154-49*player.nitro/100,18,49*player.nitro/100);c.restore();c.fillStyle='#f3f2dfbb';c.font='18px Arial';c.fillText(`${Math.round(speed*3.6)} km/h`,cx,cy+69);
  const next=at(player.s+40);const heading=Math.atan2(next.t.x,next.t.z);let turn=Math.atan2(Math.sin(heading-player.yaw),Math.cos(heading-player.yaw));$('direction').style.transform=`rotate(${clamp(turn*32,-65,65)}deg)`;
  $('direction').style.opacity=state==='countdown'?'0':'1';$('gauge').style.opacity=state==='countdown'?'0':'1';$('controls').style.opacity=helpVisible&&helpTime>0?'1':'0';$('music').style.bottom=helpVisible&&helpTime>0?'105px':'14px';$('music').style.opacity=state==='race'&&raceTime>4&&raceTime<9?'1':'0';
}
let cameraSnap=true;
function visuals(dt){const speed=Math.abs(player.speed);const forward=new THREE.Vector3(Math.sin(player.yaw),0,Math.cos(player.yaw));kart.position.set(player.x,player.y+player.hop,player.z);kart.rotation.set(0,player.yaw,0);body.rotation.z=lerp(body.rotation.z,-player.steer*clamp(speed/35,0,1)*.09,1-Math.exp(-dt*10));body.rotation.x=Math.sin(simTime*35)*Math.min(.018,speed*.0007);driver.rotation.z=player.steer*.09;steering.rotation.z=-player.steer*.6;
  wheels.forEach((w,i)=>{w.rotation.x+=player.speed*dt/.36;if(i%2===1)w.rotation.y=player.steer*.22;});contactShadow.position.set(player.x,player.y+.04,player.z);contactShadow.rotation.z=player.yaw;contactShadow.material.opacity=1-player.hop*.15;
  const q=at(player.s),smoothForward=q.t.clone().lerp(forward,.82).normalize();const dist=7.3+speed*.26,height=3.45+speed*.072;const desired=new THREE.Vector3(player.x,player.y+height,player.z).addScaledVector(smoothForward,-dist);if(state==='finish')desired.addScaledVector(q.n,5);if(cameraSnap){camera.position.copy(desired);cameraSnap=false;}else camera.position.lerp(desired,1-Math.exp(-dt*6));const target=new THREE.Vector3(player.x,player.y+.65,player.z).addScaledVector(smoothForward,4+speed*.07);camera.lookAt(target);camera.fov=lerp(camera.fov,64+(player.boost>0?6:0),1-Math.exp(-dt*3));camera.updateProjectionMatrix();sky.position.copy(camera.position);
  sun.position.set(player.x-85,player.y+145,player.z-65);sun.target.position.set(player.x,player.y,player.z);sun.target.updateMatrixWorld();
}
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
let previous=null,accumulator=0,hudTime=0,fpsTime=0,fpsFrames=0,shadowX=-180,shadowZ=200;
function frame(){requestAnimationFrame(frame);const now=performance.now();const rawElapsed=previous===null?1/60:Math.max(0,(now-previous)/1000);const elapsed=Math.min(.25,rawElapsed);previous=now;if(!paused){accumulator+=elapsed;let loops=0;while(accumulator>=1/60&&loops++<16){step(1/60);accumulator-=1/60;}}visuals(paused?0:elapsed);stepAudio();hudTime+=elapsed;if(hudTime>.045){updateHud();hudTime=0;}if((player.x-shadowX)**2+(player.z-shadowZ)**2>625){renderer.shadowMap.needsUpdate=true;shadowX=player.x;shadowZ=player.z;}renderer.render(scene,camera);fpsFrames++;fpsTime+=rawElapsed;if(fpsTime>=.6){$('performance').textContent=`FPS: ${Math.round(fpsFrames/fpsTime)} — ${Math.round(renderer.info.render.triangles/1000)} Tsd. Dreiecke, Ping: 0 ms`;fpsFrames=0;fpsTime=0;}}
reset();visuals(1);updateHud();renderer.render(scene,camera);requestAnimationFrame(frame);
// Small read-only diagnostics used to verify the actual running game.
window.__valley={get state(){return state;},get simulationTime(){return simTime;},get countdown(){return countdown;},get paused(){return paused;},get elapsed(){return raceTime;},get player(){return {...player};},get trackLength(){return LENGTH;},get renderer(){return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}};
