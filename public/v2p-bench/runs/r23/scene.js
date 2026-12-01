import * as THREE from '../../_shared/three.module.js';

export const HEIGHT = 722, TARGET = 144, SPEED = 660;
export const laneX = [154, 250, 346, 442];
const angles = [Math.PI / 2, Math.PI, 0, -Math.PI / 2];
const clamp = THREE.MathUtils.clamp;
const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x111b28,0);
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(0,1280,HEIGHT,0,1,3000);
camera.position.z=1400;
const ambient=new THREE.HemisphereLight(0xfff8e8,0x7386ab,1.65);
const key=new THREE.DirectionalLight(0xfff2d4,2.1);
key.position.set(-340,900,760);
const rim=new THREE.DirectionalLight(0x9aceff,.9);
rim.position.set(820,250,500);
scene.add(ambient,key,rim);
const deckClip = new THREE.Plane(new THREE.Vector3(0,1,0),-(HEIGHT-663));

function textureFromCanvas(w,h,paint) {
  const el=document.createElement('canvas'); el.width=w; el.height=h;
  paint(el.getContext('2d'),w,h);
  const texture=new THREE.CanvasTexture(el);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=renderer.capabilities.getMaxAnisotropy();
  return texture;
}
function plane(geometry,material,x,y,z) {
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.set(x,HEIGHT-y,z); scene.add(mesh);return mesh;
}
function layer(texture,x,y,w,h,z) {
  return plane(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}),x+w/2,y+h/2,z);
}

const art=new THREE.TextureLoader().load('./assets/midnight.webp',()=>{
  plinth.visible=true;
  covers.forEach(m=>m.visible=true);
});
art.colorSpace=THREE.SRGBColorSpace;
const plinth=plane(new THREE.PlaneGeometry(1280,722),new THREE.MeshBasicMaterial({map:art}),640,361,-250);
plinth.visible=false;

// Project the cover's baked light and lettering onto the scene's cylindrical forms.
const covers=[];
const coverSurface=new THREE.ShaderMaterial({
  uniforms:{art:{value:art},pulse:{value:0}},
  vertexShader:`varying vec2 printUV; varying vec3 n;
    void main(){vec4 p=modelMatrix*vec4(position,1.); printUV=p.xy/vec2(1280.,722.);
    n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`uniform sampler2D art; uniform float pulse; varying vec2 printUV; varying vec3 n;
    void main(){vec3 ink=texture2D(art,printUV).rgb;
    float glint=pow(max(dot(normalize(n),normalize(vec3(-.5,.6,.8))),0.),20.);
    gl_FragColor=vec4(ink+vec3(.011,.012,.009)*glint*pulse,1.);
    #include <colorspace_fragment>
    }`
});
function coverCylinder(x1,y1,x2,y2,r,z) {
  const delta=new THREE.Vector3(x2-x1,y1-y2,-5);
  const shape=new THREE.CylinderGeometry(r,r*.97,delta.length(),40);
  const m=plane(shape,coverSurface,(x1+x2)/2,(y1+y2)/2,z);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
  m.visible=false;covers.push(m);
}
coverCylinder(747,183,745,468,36,-188);
coverCylinder(827,192,834,540,38,-183);
coverCylinder(677,391,603,568,43,-177);
coverCylinder(940,374,1156,654,38,-175);
coverCylinder(912,495,944,590,32,-171);

// The blue metal frame sits in front of the scrolling field.
function chrome(c,w,h){
  const grad=(x0,y0,x1,y1,stops)=>{
    const g=c.createLinearGradient(x0,y0,x1,y1);
    for(const [at,color] of stops)g.addColorStop(at,color);return g;
  };
  function panel(draw,fill,stroke,width=2){
    c.beginPath();draw();c.closePath();c.fillStyle=fill;c.fill();
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
  }
  const navy=grad(0,0,w,0,[[0,'#03112e'],[.33,'#0a2050'],[.52,'#152968'],[.79,'#0f1c4d'],[1,'#00102b']]);
  panel(()=>{c.moveTo(-3,-5);c.lineTo(1280,-5);c.lineTo(1264,31);c.quadraticCurveTo(1262,35,1257,35);c.lineTo(28,35);c.quadraticCurveTo(19,35,17,26);},navy,'#282438',2);
  const edge=grad(85,59,510,0,[[0,'#347683'],[.07,'#020e30'],[.39,'#31487e'],[.78,'#07132c'],[.98,'#527997'],[1,'#081c3e']]);
  panel(()=>{c.moveTo(179,46);c.lineTo(420,46);c.lineTo(407,80);c.quadraticCurveTo(402,94,388,94);c.lineTo(210,94);c.quadraticCurveTo(196,94,190,81);},'#060c1e','#9da9b4',2);
  const frame=grad(0,5,0,58,[[0,'#8eb7d8'],[.07,'#2f4682'],[.2,'#15214d'],[.5,'#07142c'],[.76,'#0e2858'],[.91,'#020e23'],[1,'#537186']]);
  panel(()=>{c.moveTo(91,10);c.quadraticCurveTo(95,4,107,6);c.lineTo(490,6);c.quadraticCurveTo(504,3,507,11);c.bezierCurveTo(491,5,491,22,504,29);c.bezierCurveTo(484,37,494,55,506,51);c.quadraticCurveTo(503,60,487,57);c.lineTo(110,57);c.quadraticCurveTo(95,60,91,52);c.bezierCurveTo(107,57,110,40,99,33);c.bezierCurveTo(114,25,108,4,91,10);},frame,edge);
  c.strokeStyle='#6e88ab';c.lineWidth=2;c.strokeRect(117,12,362,34);
  const foot=grad(92,0,510,0,[[0,'#152649'],[.18,'#080f29'],[.42,'#01060f'],[.77,'#010612'],[1,'#0b1d39']]);
  c.shadowColor='#63d8f0';c.shadowBlur=8;
  panel(()=>{c.moveTo(86,731);c.bezierCurveTo(108,692,128,658,154,658);c.lineTo(443,658);c.bezierCurveTo(473,657,492,696,514,731);},foot,'#9fdbed',3);
}
layer(textureFromCanvas(1280,722,chrome),0,0,1280,722,160);

const outline=[[0,42],[42,0],[28,-14],[13,1],[13,-41],[-13,-41],[-13,1],[-28,-14],[-42,0]];
const arrowShape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x,y)));
const arrowGeo=new THREE.ExtrudeGeometry(arrowShape,{depth:5,bevelEnabled:true,bevelSize:2.4,bevelThickness:2.5,bevelSegments:2,curveSegments:1});
const positions=arrowGeo.attributes.position,uv=arrowGeo.attributes.uv;
for(let i=0;i<positions.count;i++)uv.setXY(i,(positions.getX(i)+48)/96,(positions.getY(i)+48)/96);
const palettes=[
 ['#f9200d','#ff7411','#ffd538'],['#014cc7','#0589fb','#36dfff'],
 ['#0f9452','#37c179','#d0ef39'],['#686b79','#bdc2ce','#fff8ea']
];
function arrowPaint(kind){
  return textureFromCanvas(192,192,(c)=>{
    c.translate(96,96);c.scale(2,-2);
    function polygon(points,fill,stroke,lw=1){
      c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
      c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}
    }
    const steel=c.createLinearGradient(-25,-39,23,44);
    for(const [s,col] of [[0,'#b2b4ba'],[.18,'#64656e'],[.38,'#ece9dc'],[.49,'#80818e'],[.76,'#cdd1cc'],[1,'#faf3ce']])steel.addColorStop(s,col);
    c.fillStyle=steel;c.fillRect(-50,-50,100,100);
    if(kind<3){
      const [dark,base,shine]=palettes[kind],g=c.createLinearGradient(-32,-28,25,35);
      for(const [s,col] of [[0,shine],[.22,base],[.45,dark],[.7,base],[1,shine]])g.addColorStop(s,col);
      polygon([[-38,0],[0,38],[38,0],[28,-10],[0,18],[-28,-10]],g,'#3e3037',1.5);
      for(let j=0;j<3;j++){
        c.fillStyle='#4b4655';c.fillRect(-11,-38+j*15,22,13);
        c.fillStyle=[base,dark,base][j];c.fillRect(-9,-36+j*15,18,10);
        c.fillStyle=shine;c.fillRect(-9,-36+j*15,3,10);
      }
      c.strokeStyle='#fff3cf';c.lineWidth=1.3;c.beginPath();c.moveTo(-38,0);c.lineTo(0,38);c.lineTo(38,0);c.stroke();
    }else{
      const g=c.createLinearGradient(-20,-40,16,45);
      g.addColorStop(0,'#a6a2aa');g.addColorStop(.47,'#ddd9d9');g.addColorStop(.55,'#a8a6b2');g.addColorStop(1,'#89858b');
      polygon(outline,g,'#706871',2);
    }
    for(let j=0;j<90;j++){c.fillStyle=j%3?'rgba(255,255,255,.025)':'rgba(0,0,0,.025)';c.fillRect(-43,-43+j,86,.45);}
  });
}
// A small studio reflection map gives each raised bevel a bright and a dark edge.
const studio=textureFromCanvas(256,128,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  for(const [a,b] of [[0,'#52647d'],[.22,'#f5f0dd'],[.35,'#373843'],[.53,'#11182b'],[.59,'#effbff'],[.63,'#596484'],[1,'#282b39']])g.addColorStop(a,b);
  c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#ffffed';c.fillRect(28,21,42,16);c.fillRect(186,27,21,45);
});
studio.mapping=THREE.EquirectangularReflectionMapping;scene.environment=studio;
scene.environmentIntensity=.52;
const side=new THREE.MeshStandardMaterial({color:0x555362,metalness:.72,roughness:.26,clippingPlanes:[deckClip]});
const faces=palettes.map((p,i)=>new THREE.MeshStandardMaterial({map:arrowPaint(i),metalness:.12,roughness:.43,clippingPlanes:[deckClip]}));
// Dance-note color cycles follow the song grid. The brushed metal rim keeps its own finish.
const notePhase={value:0};
faces.slice(0,3).forEach((m,kind)=>{
  m.onBeforeCompile=shader=>{
    shader.uniforms.notePhase=notePhase;
    shader.fragmentShader='uniform float notePhase;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float band=.5+.5*cos(notePhase+vMapUv.y*8.0+vMapUv.x*3.);
      float pigment=smoothstep(.15,.45,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b))-min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));
      vec3 enamel=mix(${['vec3(.94,.008,.001), vec3(1.,.69,.006)','vec3(.002,.045,1.), vec3(.008,.68,1.)','vec3(.006,.48,.09), vec3(.61,.95,.016)'][kind]},band);
      diffuseColor.rgb=mix(diffuseColor.rgb,enamel,pigment*.87);
      `);
  };
  m.customProgramCacheKey=()=>'enamel'+kind;
});
const glowTex=textureFromCanvas(128,128,(c)=>{
  const g=c.createRadialGradient(64,64,2,64,64,62);
  g.addColorStop(0,'#ffffff');g.addColorStop(.32,'rgba(255,255,255,.76)');g.addColorStop(.63,'rgba(255,255,255,.23)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(0,0,128,128);
});
function glow(size,z){
  const m=new THREE.SpriteMaterial({map:glowTex,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
  const s=new THREE.Sprite(m);s.scale.set(size,size,1);s.position.z=z;scene.add(s);return s;
}
const targets=laneX.map((x,i)=>{
  const mat=faces[3].clone();
  const bevel=side.clone();
  const mesh=plane(arrowGeo,[mat,bevel],x,TARGET,25);
  mesh.rotation.z=angles[i];
  const halo=glow(190,43);halo.position.set(x,HEIGHT-TARGET,43);
  return {mesh,mat,bevel,halo,power:0,color:new THREE.Color(0xffd429)};
});
const litFace=new THREE.MeshStandardMaterial({color:0xfffff6,emissive:0xe4d9ab,metalness:.14,roughness:.24});
const litBevel=new THREE.MeshStandardMaterial({color:0xfff8c0,emissive:0xd7a33a,metalness:.24,roughness:.20});
const litHead=[litFace,litBevel];
const holdTexture=textureFromCanvas(96,256,(c)=>{
  const g=c.createLinearGradient(0,0,96,256);
  g.addColorStop(0,'#434751');g.addColorStop(.53,'#8b8d97');g.addColorStop(1,'#d6dce1');
  c.fillStyle=g;c.fillRect(0,0,96,256);
  c.fillStyle='#272635';c.fillRect(0,0,3,256);c.fillRect(93,0,3,256);
  c.fillStyle='#e8e5ed';c.fillRect(4,0,3,256);c.fillRect(89,0,3,256);
  for(let i=6;i<256;i+=27){
    c.fillStyle='#3f4049';c.fillRect(10,i,76,17);
    c.fillStyle='#e7e7e6';c.fillRect(12,i+2,72,12);
    c.fillStyle='#b9bdc4';c.fillRect(14,i+5,69,8);
  }
});
const holdGeo=new THREE.BufferGeometry();
holdGeo.setAttribute('position',new THREE.Float32BufferAttribute([-42,0,0,42,0,0,42,-1,0,-42,-1,0,0,-1,0],3));
holdGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,1,1,1,.14,0,.14,.5,0],2));
holdGeo.setIndex([0,3,1,1,3,2,3,4,2]);
let pieces=[];
export function buildNotes(chart){
  if(pieces.length)return;
  pieces=chart.map(n=>{
    const mesh=plane(arrowGeo,[faces[n.kind],side],laneX[n.lane],0,57);mesh.rotation.z=angles[n.lane];mesh.visible=false;
    let tail=null;
    if(n.duration){
      tail=plane(holdGeo.clone(),new THREE.MeshBasicMaterial({map:holdTexture,clippingPlanes:[deckClip],side:THREE.DoubleSide}),laneX[n.lane],0,49);
      tail.visible=false;
    }
    return {mesh,tail,normalHead:mesh.material};
  });
}
const sparks=[];
const sparkGeo=new THREE.OctahedronGeometry(1,0);
for(let i=0;i<48;i++){
  const m=plane(sparkGeo,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}),0,0,86);
  m.visible=false;sparks.push({m,age:1,dx:0,dy:0});
}
let sparkIndex=0;
export function flash(lane,color,amount=1){
  const target=targets[lane];target.power=amount;target.color.setHex(color);target.halo.material.color.copy(target.color);
  if(amount<.6)return;
  for(let i=0;i<6;i++){
    const p=sparks[sparkIndex++%sparks.length],a=Math.random()*Math.PI*2,r=25+Math.random()*24;
    p.age=0;p.dx=Math.cos(a)*(40+Math.random()*80);p.dy=Math.sin(a)*80+34;
    p.m.position.set(laneX[lane]+Math.cos(a)*r,HEIGHT-TARGET+Math.sin(a)*r,86);
    p.m.material.color.setHex(i%2?color:0xfffce3);p.m.visible=true;
  }
}
export function sizeScene(width,height,logicalWidth){
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));renderer.setSize(width,height,false);
  camera.right=logicalWidth;camera.updateProjectionMatrix();
}
export function drawScene(t,dt,notes,held,beat) {
  const pulse=Math.pow(1-((beat%1+1)%1),2.2);
  coverSurface.uniforms.pulse.value=pulse;
  key.intensity=1.85+.24*pulse;notePhase.value=beat*Math.PI*2;
  for(let i=0;i<targets.length;i++){
    const {mesh,mat,bevel,halo,color}=targets[i],o=targets[i];
    o.power=Math.max(0,o.power-dt*3.9);
    const glowPower=Math.max(o.power,held[i] ? .39 : 0);
    mat.color.setScalar(.44+pulse*1.1);
    mat.emissive.setRGB(2.4*glowPower+pulse*.07,2.35*glowPower+pulse*.07,1.95*glowPower+pulse*.07);
    bevel.emissive.copy(color).multiplyScalar(glowPower*1.8);
    halo.material.opacity=glowPower*.94;halo.scale.setScalar(133+54*glowPower);
    mesh.scale.setScalar(1+glowPower*.048);
  }
  for(let i=0;i<notes.length;i++){
    const n=notes[i],{mesh,tail}=pieces[i],delta=n.time-t;
    const y=TARGET+delta*SPEED;
    mesh.visible=(n.state==='open'&&y<706&&y>34)||(n.state==='holding');
    if(mesh.visible){
      mesh.material=n.state==='holding'?litHead:pieces[i].normalHead;
      mesh.position.y=HEIGHT-(n.state==='holding'?TARGET:y);
      if(n.kind===0)mesh.material[0].emissive.setRGB(.12*pulse,.075*pulse,0);
    }
    if(tail){
      const top=n.state==='holding'?TARGET:y, length=y+n.duration*SPEED-top;
      tail.visible=(n.state==='open'||n.state==='holding')&&top<664&&length>0;
      if(tail.visible){
        tail.position.y=HEIGHT-top;
        const pos=tail.geometry.attributes.position;
        pos.setY(2,-length);pos.setY(3,-length);pos.setY(4,-length-38);pos.needsUpdate=true;
        tail.frustumCulled=false;
        tail.material.color.setScalar(n.state==='holding'?1.55:.93);
      }
    }
  }
  for(const p of sparks){
    if(!p.m.visible)continue;p.age+=dt;
    if(p.age>.34){p.m.visible=false;continue;}
    p.m.position.x+=p.dx*dt;p.m.position.y+=p.dy*dt;p.dy-=190*dt;
    const a=1-p.age/.34;p.m.scale.set(2.5*a,6*a,2*a);
    p.m.rotation.z+=dt*3;p.m.material.opacity=a;
  }
  renderer.render(scene,camera);
}
