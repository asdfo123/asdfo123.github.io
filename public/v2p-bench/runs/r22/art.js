import * as THREE from '../../_shared/three.module.js';

export const TAU = Math.PI * 2;
export const clamp = THREE.MathUtils.clamp;
function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const random = randomStream;
const noiseRand = randomStream(845711);
const field = Float32Array.from({length: 65536}, noiseRand);
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let u = x - ix, v = y - iy;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  const a = (ix & 255) + ((iy & 255) << 8);
  const b = ((ix + 1) & 255) + ((iy & 255) << 8);
  const e = field[a] + (field[b] - field[a]) * u;
  const f = field[(a + 256) & 65535] + (field[(b + 256) & 65535] - field[(a + 256) & 65535]) * u;
  return e + (f - e) * v;
}
function fbm(x, y) {
  return noise(x, y) * .53 + noise(x * 2.12 + 9, y * 2.12) * .27 + noise(x * 4.25, y * 4.25 + 8) * .14 + noise(x * 8.45, y * 8.45) * .06;
}
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c.getContext('2d');
}
function texture(ctx, sphere = false) {
  const t = new THREE.CanvasTexture(ctx.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  if (sphere) t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}
function pixels(w,h,fn) {
  const c = canvas(w,h), im = c.createImageData(w,h);
  for (let y=0,k=0; y<h; y++) for (let x=0; x<w; x++,k+=4) {
    const rgb = fn(x/w, y/h, x, y);
    im.data[k]=rgb[0]; im.data[k+1]=rgb[1]; im.data[k+2]=rgb[2]; im.data[k+3]=255;
  }
  c.putImageData(im,0,0);
  return c;
}
const mix = (a,b,t) => a.map((s,i)=>s+(b[i]-s)*t);
export function sunset() {
  const w=2048,h=1024,hz=.5;
  const c=pixels(w,h,(u,v)=>{
    const dx=Math.abs(((u-.235+1.5)%1)-.5);
    const yy=hz-v;
    if(yy>=0) {
      const glow=Math.exp(-Math.pow(dx/.116,2)-Math.pow(yy/.125,2));
      let col=mix([22,9,94],[132,0,56],Math.min(1,glow*2.5));
      col=mix(col,[236,12,4],clamp((glow-.28)/.4,0,1));
      col=mix(col,[255,133,0],clamp((glow-.64)/.24,0,1));
      return mix(col,[255,235,69],clamp((glow-.85)/.15,0,1));
    }
    const below=-yy;
    const fade=clamp(1-below/.108,0,1);
    const n=noise(u*450,below*140)*.010;
    return [255,249,188].map(ch=>ch*clamp(fade+n,0,1)**1.42+1);
  });
  // Low islands and a far-off industrial skyline sit just above the luminous haze.
  const rng=randomStream(95);
  c.fillStyle='#09090e';
  for(let i=0;i<33;i++){
    const x=rng()*w, width=12+rng()**2*101, ht=1+rng()**2*13;
    c.beginPath(); c.moveTo(x-width,h*hz);
    for(let s=0;s<=24;s++){
      const p=s/24;
      c.lineTo(x-width+2*width*p,h*hz-ht*Math.pow(Math.sin(p*Math.PI),1.45)*(.76+.3*noise(p*6,i)));
    }
    c.fill();
  }
  for(let i=0;i<8;i++){
    const start=rng()*w;
    for(let j=0;j<19;j++){
      const x=start+rng()*57,ht=1+rng()**3*13,wd=1+rng()*4;
      c.fillRect(x,512-ht,wd,ht);
      if(j%7===0) c.fillRect(x+wd*.4,512-ht-3,.9,4);
    }
  }
  const haz=c.createLinearGradient(0,510,0,521);
  haz.addColorStop(0,'rgba(255,255,216,0)');haz.addColorStop(.43,'rgba(255,255,211,.72)');haz.addColorStop(1,'rgba(255,255,210,0)');
  c.fillStyle=haz;c.fillRect(0,510,w,11);
  return texture(c,true);
}
export function spaceSky() {
  const w=2048,h=1024, rng=randomStream(407);
  const c=pixels(w,h,(u,v)=>{
    const ribbon=Math.exp(-Math.pow((v-.49-.20*Math.sin(TAU*(u+.12)))/.145,2));
    const cloud=Math.pow(fbm(u*21,v*13),3)*ribbon*1.7;
    return [4+cloud*71,3+cloud*53,19+cloud*119];
  });
  for(let i=0;i<12000;i++){
    const x=rng()*w,y=rng()*h, k=rng(),r=.21+k**8*1.13;
    const a=.19+rng()*.78;
    if(k>.986){
      const g=c.createRadialGradient(x,y,0,x,y,r*4);
      g.addColorStop(0,'rgba(224,209,255,.8)');g.addColorStop(.24,'rgba(178,141,255,.28)');g.addColorStop(1,'rgba(113,80,240,0)');
      c.fillStyle=g;c.fillRect(x-r*4,y-r*4,r*8,r*8);
    }
    c.fillStyle='rgba(231,227,255,'+a+')';c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
  }
  return texture(c,true);
}
export function distantStars(){
  const rng=randomStream(1781),pos=[],hues=[],sizes=[];
  const add=(a,b,brightness)=>{
    const ca=Math.cos(b);pos.push(285*ca*Math.sin(a),285*Math.sin(b),285*ca*Math.cos(a));
    hues.push(brightness*(.8+rng()*.2),brightness*(.76+rng()*.22),brightness);
    sizes.push(.94+rng()**3*2.0);
  };
  for(let i=0;i<12800;i++)add(rng()*TAU,Math.asin(2*rng()-1),.18+rng()**1.8*.8);
  for(let j=0;j<90;j++){
    const a=rng()*TAU,b=.42*Math.sin(a*1.35)+.28*(rng()-.5);
    for(let k=0;k<68;k++)add(a+(rng()+rng()+rng()-1.5)*.055,b+(rng()+rng()+rng()-1.5)*.035,.12+.72*rng()**2);
  }
  const g=new THREE.BufferGeometry();
  for(const [n,v,l] of [['position',pos,3],['color',hues,3],['size',sizes,1]])g.setAttribute(n,new THREE.Float32BufferAttribute(v,l));
  const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'attribute vec3 color;attribute float size;varying vec3 hue;void main(){hue=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size;}',
    fragmentShader:'varying vec3 hue;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(hue,1.-d*d);}'});
  const stars=new THREE.Points(g,m);stars.frustumCulled=false;stars.renderOrder=-4;return stars;
}
export function jupiter() {
  const c=pixels(1024,512,(u,v)=>{
    const dx=((u-.72+1.5)%1)-.5,dy=v-.59;
    const rr=Math.hypot(dx*13.2,dy*34.0),theta=Math.atan2(dy*34,dx*13.2);
    const swirl=Math.exp(-rr*rr)*(.016*Math.sin(theta+rr*4)-.011*Math.cos(theta*2));
    const flow=fbm(u*19+v*8,v*27);
    const t=v+swirl+.012*(flow-.5)+.009*Math.sin(u*28+v*12+fbm(u*9,v*15)*4);
    const belt=.5+.5*Math.sin(t*58+.82*Math.sin(t*21)+.42*Math.sin(t*108));
    const streak=fbm(u*53+fbm(u*16,v*23)*3,t*292);
    const speck=(streak-.5)*42+(noise(u*690,t*490)-.5)*9;
    let col=mix([235,226,218],[150,105,79],Math.pow(belt,1.52)*(.65+.35*Math.sin(v*Math.PI)));
    col=mix(col,[184,117,83],Math.exp(-rr*rr*2.5)*.73);
    return col.map(k=>k+speck+Math.sin(t*435+flow*3)*3);
  });
  const mat=new THREE.MeshBasicMaterial({map:texture(c)});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 globeNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n globeNormal=normalize(normalMatrix*normal);');
    shader.fragmentShader='varying vec3 globeNormal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float day=dot(normalize(globeNormal),normalize(vec3(-.34,.55,.76)));
      outgoingLight*=.35+.68*smoothstep(-.42,.83,day);
      #include <opaque_fragment>`);
  };
  const m=new THREE.Mesh(new THREE.SphereGeometry(69,88,56),mat);
  m.scale.y=.94;return m;
}
export function marble() {
  const c=pixels(768,384,(u,v)=>{
    const a=u*TAU,b=v*Math.PI, sx=Math.cos(a)*Math.sin(b),sz=Math.sin(a)*Math.sin(b),sy=Math.cos(b);
    // Blend noise on three spherical projections to keep the mineral pattern soft at the poles.
    const deposits=(freq)=>(
      fbm(33+sx*freq,15+sy*freq)*(.22+.2*Math.abs(sz))+
      fbm(18+sz*freq,27+sx*freq)*(.22+.2*Math.abs(sy))+
      fbm(61+sy*freq,73+sz*freq)*(.22+.2*Math.abs(sx)));
    const n=deposits(4.6),fine=deposits(18);
    let col=mix([11,70,136],[45,166,198],clamp((n-.31)*3.1,0,1));
    col=mix(col,[107,177,163],clamp((fine*.57+n*.43-.504)*4.5,0,.65));
    const grain=(noise(u*749,v*377)-.5)*9;
    return col.map(k=>k+grain);
  });
  const map=texture(c);
  const m=new THREE.MeshStandardMaterial({map,roughness:.42,metalness:.12,bumpMap:map,bumpScale:.007,envMapIntensity:.39});
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float capLight=clamp(dot(normal,normalize(vec3(-.18,.57,.82))),0.,1.);
      float shade=smoothstep(-.51,.68,normal.y);
      outgoingLight*=mix(.49,1.0,shade);
      outgoingLight+=vec3(.25,.38,.41)*pow(capLight,6.6);
      #include <opaque_fragment>`);
  };
  return new THREE.Mesh(new THREE.SphereGeometry(.52,64,40),m);
}
export function studio() {
  const c=canvas(512,256);
  const bg=c.createLinearGradient(0,0,0,256);
  for(const [p,col] of [[0,'#f4f7ff'],[.28,'#c3c9e8'],[.46,'#77839a'],[.50,'#434963'],[.62,'#6e6b81'],[1,'#414657']])bg.addColorStop(p,col);
  c.fillStyle=bg;c.fillRect(0,0,512,256);
  c.fillStyle='#fffdf1';c.fillRect(145,39,73,35);
  c.fillStyle='#d4f6ff';c.fillRect(370,72,38,62);
  return texture(c,true);
}
export function brushed() {
  const rng=randomStream(19);
  const c=pixels(256,256,(u,v)=>{
    const n=231+11*noise(u*8,v*8)+(rng()-.5)*7;
    return [n,n,n+2];
  });
  const t=texture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
export function coinsArt() {
  const c=canvas(256,256);
  const grad=c.createLinearGradient(55,25,201,227);
  grad.addColorStop(0,'#fffffa');grad.addColorStop(.52,'#e8e8e8');grad.addColorStop(1,'#bfbfbf');
  c.fillStyle=grad;c.fillRect(0,0,256,256);
  for(const [r,w,col] of [[119,9,'#666666'],[122,3,'#ffffff'],[112,3,'#a7a7a7'],[108,2,'#fafafa']]){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(128,128,r,0,TAU);c.stroke();
  }
  c.font='bold 170px Georgia, serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.lineWidth=7;c.strokeStyle='#686868';c.strokeText('$',129,139);
  c.lineWidth=3;c.strokeStyle='#ffffff';c.strokeText('$',126,135);
  c.fillStyle='#dadada';c.fillText('$',127,136);
  const map=texture(c);map.center.set(.5,.5);map.rotation=Math.PI/2;
  const edge=canvas(128,16);edge.fillStyle='#d5d5d5';edge.fillRect(0,0,128,16);
  for(let i=0;i<128;i+=4){edge.fillStyle='#8f8f8f';edge.fillRect(i,0,1,16);edge.fillStyle='#fcfcfc';edge.fillRect(i+1,0,1,16);}
  const props={roughness:.30,metalness:.49,envMapIntensity:1.05};
  const rim=new THREE.MeshStandardMaterial({...props,map:texture(edge)});
  const face=new THREE.MeshStandardMaterial({...props,map,bumpMap:map,bumpScale:.033});
  face.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*(.055+.26*pow(max(0.,normal.z),3.0));
      #include <opaque_fragment>`);
  };
  const g=new THREE.CylinderGeometry(.335,.335,.072,48);
  g.rotateX(Math.PI/2);
  return {g,materials:[rim,face,face]};
}
export function stripeTexture(){
  const c=canvas(128,64);c.fillStyle='#ffeb19';c.fillRect(0,0,128,64);
  c.fillStyle='#191920';
  for(let i=-2;i<5;i++){c.beginPath();c.moveTo(i*64,0);c.lineTo(i*64+32,0);c.lineTo(i*64-6,64);c.lineTo(i*64-38,64);c.fill();}
  const t=texture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
}
export function goalTexture() {
  const c=canvas(256,256);c.translate(128,128);
  for(const [r,col] of [[128,'#3a3031'],[123,'#b2a499'],[117,'#b91923'],[95,'#fff1dc'],[76,'#f11b25'],[57,'#fff1dc'],[37,'#ec2931'],[16,'#fff0dc']]){
    c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();
  }
  return texture(c);
}
export function starTexture() {
  const c=canvas(64,64);c.translate(32,32);
  const g=c.createRadialGradient(0,0,0,0,0,32);
  g.addColorStop(0,'rgba(255,255,255,.7)');g.addColorStop(.48,'rgba(255,255,255,.20)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(-32,-32,64,64);
  c.fillStyle='white';c.beginPath();
  for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?10.5:28;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
  c.closePath();c.fill();return texture(c);
}
