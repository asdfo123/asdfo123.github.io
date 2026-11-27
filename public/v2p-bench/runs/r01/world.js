import * as T from '../../_shared/three.module.js';
import {main,routes,at,place,height,width,closest,landmark,woodStart,woodEnd,stoneStart,stoneEnd,farmStart,farmEnd,TAU,clamp,mix,smooth,rng} from './course.js';
import {canvas,texture,groundTexture,treeTexture,tuftTexture} from './art.js';
const r=rng(4111), color=new T.Color(), dummy=new T.Object3D(), batches=new Map();
export const obstacles=[];
const shadowCanvas=canvas(1536), worldShadow=texture(shadowCanvas);
shadowCanvas.fillStyle='#fff';shadowCanvas.fillRect(0,0,1536,1536);
function bakedShade(material){
  material.onBeforeCompile=shader=>{
    shader.uniforms.valleyShade={value:worldShadow};
    shader.vertexShader='varying vec2 groundUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundUV=vec2(position.x/900.+.5,.5-position.z/900.);');
    shader.fragmentShader='varying vec2 groundUV; uniform sampler2D valleyShade;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat shade=texture2D(valleyShade,groundUV).r;diffuseColor.rgb*=mix(vec3(.28,.35,.49),vec3(1.),shade);');
  }; return material;
}
const box=new T.BoxGeometry(1,1,1), pole=new T.CylinderGeometry(.48,.58,1,7), boulder=new T.IcosahedronGeometry(1,1);
const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.95,...extra});
const bark=mat(0x685441), railMat=mat(0x785d40),rockMat=mat(0x96958d,{flatShading:true});
function batch(geo,material,x,y,z,sx,sy,sz,rotation=0,rx=0,rz=0,tint=null,shadow=true) {
  const key=[geo.id,material.id,Math.floor(x/90),Math.floor(z/90),shadow].join('/');
  if(!batches.has(key))batches.set(key,{geo,material,list:[],shadow});
  dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,rotation,rz,'YXZ');dummy.updateMatrix();
  batches.get(key).list.push([dummy.matrix.clone(),tint]);
}
function emit(scene){for(const {geo,material,list,shadow} of batches.values()){
  const inst=new T.InstancedMesh(geo,material,list.length);
  list.forEach(([matrix,tint],i)=>{inst.setMatrixAt(i,matrix);if(tint) inst.setColorAt(i,tint);});
  inst.castShadow=shadow;inst.receiveShadow=!material.isMeshBasicMaterial;inst.computeBoundingSphere();scene.add(inst);
}batches.clear();}
function viewMesh(scene,geo,material){let m=new T.Mesh(geo,material);m.receiveShadow=true;scene.add(m);return m;}
function geom(p,uv,idx,cs){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));if(uv)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(cs)g.setAttribute('color',new T.Float32BufferAttribute(cs,3));g.setIndex(idx);g.computeVertexNormals();return g;}
function ribbon(scene,rte,start,end,segments,edges,surface,Y=.12,repeat=6,variation=false) {
  let p=[],uv=[],ids=[],cs=[];
  for(let i=0;i<=segments;i++){
    const d=mix(start,end,i/segments),v=at(d,rte),w=width(d,rte);
    for(let k=0;k<edges.length;k++){
      const e=edges[k],offset=e*w,x=v.x+v.rx*offset,z=v.z+v.rz*offset;
      p.push(x,height(x,z)+Y-(Y<.1?ravine(x,z):0),z);uv.push(offset/repeat,d/repeat);
      let tint=variation?(.94+.035*Math.sin(d*.32)+.035*Math.sin(d*.056+k*2.8))*(Math.abs(e)>.9?.9:1):1;cs.push(tint,tint,tint);
      if(i&&k){let h=i*edges.length+k,l=edges.length;ids.push(h-l-1,h-l,h,h-l-1,h,h-1);}
    }
  }
  return viewMesh(scene,geom(p,uv,ids,cs),surface);
}
function sky(scene) {
  const skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',fragmentShader:`
    varying vec3 v;
    float hash(vec2 a){return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5453);}
    float n(vec2 p){vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+1.),t.x),t.y);}
    void main(){vec3 d=normalize(v);float h=max(0.,d.y);vec3 col=mix(vec3(.63,.79,.91),vec3(.116,.352,.73),pow(h,.43));col=mix(col,vec3(.035,.18,.58),h*.65);
    vec2 q=d.xz/max(.11,h+.09);q=q*vec2(1.8,3.1)+vec2(7.2,13.);
    float clouds=n(q)*.47+n(q*2.)*.3+n(q*4.03)*.15+n(q*8.15)*.08;
    float cirrus=smoothstep(.46,.84,clouds)*smoothstep(.0,.12,h);col=mix(col,vec3(.9,.94,.98),cirrus*.36);
    float sun=max(dot(d,normalize(vec3(-.64,.66,-.39))),0.);col+=vec3(1.,.85,.54)*(pow(sun,55.)*.27+pow(sun,1700.)*.98);gl_FragColor=vec4(col,1.);
    }`});
  const sky=new T.Mesh(new T.SphereGeometry(1,42,20),skyMat);sky.frustumCulled=false;sky.renderOrder=-99;scene.add(sky);
}
function mountainH(a,ring){return 64+ring*33+23*Math.sin(a*4+ring*2)+15*Math.cos(a*9-ring)+10*Math.sin(16*a+1)+4.8*Math.sin(a*43);}
function ridges(scene,txt) {
  const mountain=new T.TextureLoader().load('./alpine-ridge.jpg');mountain.colorSpace=T.SRGBColorSpace;mountain.wrapS=T.RepeatWrapping;mountain.anisotropy=2;
  for(let ring=0;ring<3;ring++){
    let p=[],ids=[],uv=[],cs=[],n=360,steps=11,base=575+ring*168;
    for(let i=0;i<=n;i++)for(let j=0;j<=steps;j++){
      const a=i/n*TAU,t=j/steps,rad=base+t*43+12*Math.sin(a*8+ring);
      const x=rad*Math.cos(a),z=rad*Math.sin(a),H=mountainH(a,ring);
      const y=mix(-32,H*.94,t)+Math.sin(t*Math.PI)*(8*Math.cos(a*7)+5*Math.sin(a*25));
      p.push(x,y,z);uv.push(i/n*(5+ring*1.4)+ring*.32,t);
      let c=new T.Color().setHSL(.203+.034*Math.sin(a*12+t*9),.22+ .13*Math.sin(a*19),.28+.13*t+.10*Math.sin(a*11+t*8)**2);
      if((t*H>100&&Math.sin(a*13+t*12)>.0)||t>.92&&ring===2)c.lerp(new T.Color(0xc5bc9e),.42);
      cs.push(c.r,c.g,c.b);if(i&&j){let id=i*(steps+1)+j,l=steps+1;ids.push(id-l-1,id-1,id,id-l-1,id,id-l);}
    }
    viewMesh(scene,geom(p,uv,ids),new T.MeshBasicMaterial({color:0xffffff,map:mountain,side:T.DoubleSide}));
  }
}
const spans=[[woodStart,woodEnd,4.2],[stoneStart,stoneEnd,13]].map(([a,b,depth])=>({a,b,depth,mid:place((a+b)*.5)}));
function ravine(x,z){
  let offset=0;
  for(const {a,b,depth,mid} of spans){
    let u=(x-mid.x)*mid.dx+(z-mid.z)*mid.dz,v=(x-mid.x)*mid.rx+(z-mid.z)*mid.rz;
    if(Math.abs(v)>72||Math.abs(u)>(b-a)*.58)continue;
    offset=Math.max(offset,depth*(1-smooth((Math.abs(v)-34)/38))*(1-smooth((Math.abs(u)-(b-a)*.28)/((b-a)*.30))));
  }
  return offset;
}
function grassland(scene,txt) {
  const p=[],uv=[],cs=[],ids=[],n=218,size=900;
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    let x=(i/n-.5)*size,z=(j/n-.5)*size,h=height(x,z);
    p.push(x,h-ravine(x,z),z);uv.push(x/6,z/6);
    const v=.79+.10*Math.sin(z*.091+x*.1)+.09*Math.sin(x*.13-z*.026)+.055*Math.sin(x*.033+z*.19);
    cs.push(v*.96,v,v*.88);if(i&&j){let a=j*(n+1)+i;ids.push(a-n-2,a-1,a,a-n-2,a,a-n-1);}
  }
  viewMesh(scene,geom(p,uv,ids,cs),bakedShade(mat(0xffffff,{map:txt,vertexColors:true})));
}
function crossLine(scene){
  let positions=[],idx=[],colors=[];
  for(let j=0;j<2;j++)for(let i=0;i<14;i++){
    const start=positions.length/3,c=(i+j)%2?new T.Color(0xf6f1d8):new T.Color(0x242625);
    for(const [dd,ii] of [[0,0],[0,1],[1,1],[1,0]]){let p=place(4+(j+dd)*1.02,(i+ii-7)*1.73);positions.push(p.x,p.y+.24,p.z);colors.push(c.r,c.g,c.b);}
    idx.push(start,start+1,start+2,start,start+2,start+3);
  }
  viewMesh(scene,geom(positions,null,idx,colors),mat(0xffffff,{vertexColors:true,side:T.DoubleSide}));
}
function fence(start,end,lat,step,stone=false,rte=main) {
  const n=Math.ceil((end-start)/step);let prev;
  for(let i=0;i<=n;i++){
    let p=place(mix(start,end,i/n),lat,rte);
    if(!stone){batch(pole,bark,p.x,p.y+1.03,p.z,.38,2.24,.38,0,0,.04*r());}
    if(prev){
      let dx=p.x-prev.x,dz=p.z-prev.z,dy=p.y-prev.y,L=Math.hypot(dx,dz),rot=Math.atan2(dx,dz);
      for(const level of stone?[.47]:[.8,1.69]) batch(box,stone?rockMat:railMat,(p.x+prev.x)*.5,(p.y+prev.y)*.5+level,(p.z+prev.z)*.5,stone?.58:.2,stone?.95:.22,Math.hypot(L,dy)+.16,rot,-Math.atan2(dy,L));
    }
    prev=p;
  }
}
function bridge(scene,d1,d2,stone,txt) {
  if(stone){
    const pos=[],uv=[],indices=[],count=Math.ceil((d2-d1)/14);
    for(let j=0;j<count;j++)for(let side of [-1,1])for(let i=0;i<=14;i++){
      const t=i/14,d=mix(d1,d2,(j+t)/count),v=place(d,side*(width(d)+.50)),base=pos.length/3;
      const under=1.7+7.1*(1-Math.sqrt(Math.max(0,1-((t-.5)*2)**2)));
      pos.push(v.x,v.y+.3,v.z,v.x,v.y-under,v.z);uv.push(d/4,0,d/4,under/4);
      if(i>0)indices.push(base-2,base-1,base+1,base-2,base+1,base);
    }
    viewMesh(scene,geom(pos,uv,indices),mat(0xc0b8a1,{map:txt,side:T.DoubleSide}));
  }
  const surface=mat(0xffffff,{map:txt,side:T.DoubleSide});
  ribbon(scene,main,d1,d2,Math.ceil((d2-d1)/1.1),[-1.16,-.55,0,.55,1.16],surface,.26,stone?9:5);
  for(let side of [-1,1])fence(d1,d2,side*(width((d1+d2)*.5)+.55),stone?2:4.5,stone);
  if(stone){for(let l of [3,4.3]){let m=mat(0x484541,{metalness:.6});ribbon(scene,main,d1,d2,45,[l/7,(l+.11)/7],m,.31);}}
  else{
    const p=place((d1+d2)*.5);
    for(let j=-1;j<=1;j+=2)for(let k=-1;k<=1;k+=2){let x=p.x+j*p.rx*6+k*p.dx*6,z=p.z+j*p.rz*6+k*p.dz*6;batch(pole,bark,x,p.y-2,z,.55,5,.55);}
    const water=new T.Mesh(new T.PlaneGeometry(57,8),mat(0x4a98ab,{roughness:.19,metalness:.24}));water.rotation.x=-Math.PI/2;water.rotation.z=-Math.atan2(p.rz,p.rx);water.position.set(p.x,p.y-1.1,p.z);scene.add(water);
  }
}
const treeGeo=new T.PlaneGeometry(1,1);treeGeo.translate(0,.5,0);
const treeMats=[],tuftMats=[];
function forestAt(d){return d<farmStart-15||d>landmark(40)+35;}
function plant(x,z,h,id,collide=false){
  const ref=at(0),u=x-ref.x,v=z-ref.z,forward=u*ref.dx+v*ref.dz,right=u*ref.rx+v*ref.rz;
  if(ravine(x,z)>1.2)return;
  if(right>9&&right<95&&forward>-15&&forward<136&&(right>15||forward<48))return;
  let y=height(x,z)-.30,ang=r()*TAU,ww=h*(id<3?.56:.74),mat=treeMats[id],tint=new T.Color().setScalar(.83+r()*.23);
  for(const az of [ang,ang+Math.PI*.5])batch(treeGeo,mat,x,y,z,ww,h,1,az,0,0,tint,false);
  const f=1536/900;
  shadowCanvas.save();shadowCanvas.translate((x+450)*f,(z+450)*f);shadowCanvas.rotate(.72);
  shadowCanvas.rotate(Math.PI);shadowCanvas.globalAlpha=.80;shadowCanvas.drawImage(mat.map.image,-ww*f*.49,-h*f*1.32,ww*f,h*f*1.32);shadowCanvas.restore();
  if(collide) obstacles.push({x,z,radius:Math.max(.28,h*.022)});
}
function rock(x,z,s,collide=false) {
  if(ravine(x,z)>.9)return;
  const sy=s*(.61+r()*.55),sx=s*(.75+r()*.51);batch(boulder,rockMat,x,height(x,z)+sy*.20,z,sx,sy,s*.82,r()*6,r()*.35,r()*.3,new T.Color().setScalar(.68+r()*.33));if(collide)obstacles.push({x,z,radius:s*.8});
}
function woods(scene) {
  for(const [i,k] of ['fir','fir','fir','green','gold','lime','rust','green'].entries()){
    treeMats.push(new T.MeshBasicMaterial({map:treeTexture(k,902+i*73),alphaTest:.39,side:T.DoubleSide}));
  }
  for(const f of [false,true])tuftMats.push(new T.MeshBasicMaterial({map:tuftTexture(f),alphaTest:.4,side:T.DoubleSide}));
  const treeId=()=>r()<.64?Math.floor(r()*3):3+Math.floor(r()*5);
  for(let i=0;i<3100;i++){
    const x=(r()-.5)*810,z=(r()-.5)*810,q=closest(x,z),forest=forestAt(q.d)&&q.r===main;
    if(q.dist<width(q.d,q.r)+3.2||(!forest&&q.dist<57&&r()<.925))continue;
    if(!forest&&r()<.40)continue;
    plant(x,z,(10+r()**.6*18)*(forest?1:.88),treeId(),q.dist<24);
  }
  for(let i=0;i<690;i++) {
    let d=r()*main.length,s=r()>.5?1:-1,lat=(width(d)+2.8+r()**.8*27)*s,p=place(d,lat),q=closest(p.x,p.z);
    if(q.dist<width(q.d,q.r)+2.6)continue;
    if(forestAt(d)){if(r()<.86)plant(p.x,p.z,10+r()*16,treeId(),true);else rock(p.x,p.z,1+r()**2*3,true);}
    else if(r()<.055)plant(p.x,p.z,11+r()*13,3+Math.floor(r()*5),true);
  }
  for(const [d,l,h,i] of [[-4,-10,26,3],[9,-14.5,27,4],[21,-17,24,0],[56,14,22,0],[68,11,18,1],[89,-14,20,5],[27,24,17,6],[41,20,14,3],[0,21,16,4]]){let p=place(d,l);plant(p.x,p.z,h,i,true);}
  for(const [d,l,s] of [[5,-15.3,4.85],[5,15.4,4.75],[19,-12.8,1.35],[-7,-14,1.4]]){let p=place(d,l);rock(p.x,p.z,s,true);}
  for(let i=0;i<2750;i++){
    let d=r()*main.length,lat=(width(d)+.25+r()**1.55*21)*(r()>.5?1:-1),p=place(d,lat);
    let q=closest(p.x,p.z);if(q.dist<width(q.d,q.r)+.25||ravine(p.x,p.z)>.5)continue;
    let h=.37+r()*.95,f=r()<.12;batch(treeGeo,tuftMats[+f],p.x,p.y-.04,p.z,h*(1.1+r()),h,1,r()*TAU,0,0,null,false);
  }
  for(let i=0;i<180;i++){let d=r()*main.length,p=place(d,(width(d)+1.0+r()*15)*(r()>.5?1:-1));if(closest(p.x,p.z).dist>8.2)rock(p.x,p.z,.24+r()**2*1.6,true);}
}
const plaster=mat(0xe5d9b7),timber=mat(0x47392d),windowMat=mat(0x71959a,{metalness:.15}),shingle=mat(0x67453d),barnMat=mat(0x725242);
function house(x,z,size,ang,barn=false){
  const h=height(x,z)-.5, ca=Math.cos(ang),sa=Math.sin(ang);
  function part(u,y,v,sx,sy,sz,m,rx=0,rz=0){batch(box,m,x+size*(ca*u+sa*v),h+y*size,z+size*(-sa*u+ca*v),sx*size,sy*size,sz*size,ang,rx,rz);}
  part(0,2.7,0,8,5.4,6,barn?barnMat:plaster);
  for(let s of [-1,1]){
    part(0,6.32,s*1.58,9,.36,4.2,shingle,s*.54);
    part(0,5.38,s*3.02,8.1,.27,.18,timber);part(0,2.6,s*3.03,8.04,.18,.12,timber);
    for(let u of [-3.88,-1.35,1.35,3.88])part(u,2.7,s*3.03,.20,5.5,.15,timber);
    for(let u of [-2.6,0,2.6]){part(u,3.92,s*3.11,1.14,1.43,.11,timber);part(u,3.92,s*3.18,.86,1.13,.08,windowMat);part(u,3.92,s*3.22,.09,1.18,.04,plaster);}
    part(-2.58,1.3,s*3.1,.17,3.12,.13,timber,0,-.75);part(2.6,1.3,s*3.1,.17,3.12,.13,timber,0,.75);
    part(s*4.0,5.38,0,.19,.25,6.1,timber);part(s*4.0,2.6,0,.19,.20,6.1,timber);
    for(let k=0;k<13;k++){let v=(k-6)*.48;part(s*3.98,5.37+(1.93-Math.abs(v)*.60)*.5,v,.14,Math.max(.05,1.93-Math.abs(v)*.60),.49,barn?barnMat:plaster);}
    part(s*4.06,3.71,0,.13,7.4,.18,timber);
  }
  part(0,1.21,3.1,1.37,2.44,.14,timber);part(-2.0,6.8,.12,.7,2.5,.75,rockMat);
  obstacles.push({x,z,radius:4*size});
}
function tower(x,z){
  const stone=mat(0x948779),roof=mat(0x78635b),opening=mat(0x393a39),h=height(x,z),towerGeo=new T.CylinderGeometry(2.7,3.2,15,8);
  batch(towerGeo,stone,x,h+8,z,1,1,1);
  batch(new T.ConeGeometry(3.4,5.3,8),roof,x,h+18.1,z,1,1,1);
  for(let j=0;j<8;j++){let a=j*TAU/8;batch(box,opening,x+Math.sin(a)*2.66,h+12.4,z+Math.cos(a)*2.66,.64,2.15,.12,a);}
  batch(box,stone,x+5,h+3.05,z,8,7,4,.18);
  for(let i=0;i<5;i++)batch(box,stone,x+2+i*1.3,h+7.1,z-1.0,.74,1.23,1.18,.18);
}
function farms(){
  const origin=place(0),bridgeEnd=place(woodEnd);
  for(let i=0;i<32;i++){const a=.24+i*.21,x=bridgeEnd.x+Math.cos(a)*148,z=bridgeEnd.z+Math.sin(a)*148;
    if(Math.hypot(x-origin.x,z-origin.z)>172&&closest(x,z).dist>39){tower(x,z);break;}}

  for(const [d,l,size,ang,b] of [[farmStart+15,-30,1.12,.32,0],[farmEnd-31,21,1.68,.48,1],[farmEnd+45,-48,.97,.23,0],[stoneEnd+18,65,1.4,-.33,0],[stoneEnd+58,32,1.18,.66,0],[stoneEnd+37,105,1.2,.8,0],[landmark(39),-68,1.1,-.4,0],[landmark(45),-33,1.1,.44,1]]){
    const p=place(d,l);if(closest(p.x,p.z).dist>12)house(p.x,p.z,size,ang,b);
  }
  fence(farmStart-12,farmStart+67,9,5.2);fence(farmEnd-77,farmEnd-11,-9.8,5.2);fence(stoneEnd+13,stoneEnd+106,10.2,5.5);
  const white=mat(0xe2ded3),black=mat(0x34322f),pink=mat(0xc6a896),blob=new T.SphereGeometry(1,10,8);
  for(let i=0;i<8;i++){
    let p=place(farmStart+12+r()*63,-16-r()*11),a=r()*TAU,s=.82+r()*.22;
    const xy=(u,v)=>[p.x+u*Math.cos(a)+v*Math.sin(a),p.z-u*Math.sin(a)+v*Math.cos(a)];
    function cow(u,y,v,w,h,l,m){let [x,z]=xy(u*s,v*s);batch(blob,m,x,p.y+y*s,z,w*s,h*s,l*s,a);}
    cow(0,1.11,0,.57,.63,1.17,white);cow(.18,1.47,.17,.45,.37,.58,black);cow(-.28,1.1,-.45,.34,.52,.43,black);cow(0,1.55,1.1,.35,.45,.47,black);cow(0,1.38,1.45,.31,.20,.22,pink);
    for(let s of [-1,1]){cow(s*.35,1.81,1.02,.22,.10,.13,white);for(let k of [-1,1])cow(s*.33,.52,k*.7,.12,.52,.14,k*s==1?black:white);}
  }
}
export function buildWorld(scene){
  sky(scene);scene.fog=new T.FogExp2(0xa9c7d3,.00158);
  let grass=groundTexture('grass'),road=groundTexture('road'),floor=groundTexture('floor'),rockTexture=groundTexture('rock');
  rockMat.map=rockTexture;bark.map=groundTexture('bark');bark.color.set(0xc4b299);railMat.map=groundTexture('plank');railMat.color.set(0xcebea9);
  grassland(scene,grass);ridges(scene,rockTexture);
  let soil=bakedShade(mat(0xffefcc,{map:road,bumpMap:road,bumpScale:.055,side:T.DoubleSide,vertexColors:true}));
  let leaves=bakedShade(mat(0xf2dfb9,{map:floor,vertexColors:true,side:T.DoubleSide}));
  for(let route of routes){if(route===main){
    for(let sign of [-1,1])for(let [a,b] of [[0,farmStart-15],[landmark(40)+30,main.length]]){
      const edges=sign<0?[-2.8,-2.2,-1.5,-.93]:[.93,1.4,1.8];
      ribbon(scene,route,a,b,Math.ceil((b-a)/1.65),edges,leaves,.063,5,true);
    }}
    ribbon(scene,route,0,route.length,Math.ceil(route.length/1.5),[-1,-.78,-.45,0,.45,.78,1],soil,route===main?.16:.13,5.6,true);
  }
  crossLine(scene);bridge(scene,woodStart,woodEnd,false,railMat.map);bridge(scene,stoneStart,stoneEnd,true,groundTexture('stone'));
  woods(scene);worldShadow.needsUpdate=true;farms();emit(scene);
}
