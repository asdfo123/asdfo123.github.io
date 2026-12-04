import * as T from '../../_shared/three.module.js';
import {TAU,random,clamp,canvas,texture,surface,basic,lit,mesh,group,box,oval,cyl,rod,loft,panel,flatten,glowMap,contactMap,groundUV,makeEnv} from './art.js';

function skyTexture(){
 const c=canvas(1536,640),ctx=c.getContext('2d'),d=ctx.createImageData(c.width,c.height),r=random(711),field=Array.from({length:256*256},()=>r());
 const noise=(x,y)=>{let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);let n=(a,b)=>field[((b&255)<<8)+(a&255)];return (n(i,j)*(1-u)+n(i+1,j)*u)*(1-v)+(n(i,j+1)*(1-u)+n(i+1,j+1)*u)*v};
 for(let y=0;y<c.height;y++){let h=y/c.height;for(let x=0;x<c.width;x++){let u=x/c.width,xx=u*32,yy=h*14,k=(y*c.width+x)*4;
 let warp=noise(xx*.48,yy*1.9)*2.5, f=noise(xx*.7+warp,yy*3.4)*.44+noise(xx*1.8,yy*8+warp)*.31+noise(xx*4.8,yy*18)*.16+noise(xx*12.8,yy*47)*.07+noise(xx*38,yy*102)*.02;
 let t=clamp((h-.20)/.33,0,1),cloud=clamp((f-.26)*2.0,0,1),haze=Math.exp(-Math.pow((h-.515)/.06,2));
 let top=[48,36,58],bottom=[252,153,95],shadow=[56,45,61];for(let i=0;i<3;i++){let base=top[i]*(1-t)+bottom[i]*t;d.data[k+i]=base*(1-cloud*.76)+shadow[i]*cloud*.76+haze*[27,12,0][i]+(f-.48)*15}d.data[k+3]=255}}
 ctx.putImageData(d,0,0);return texture(c)
}
function emblem(ctx,x,y,s,color){ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.strokeStyle=color;ctx.lineWidth=.065;ctx.lineJoin='miter';ctx.beginPath();ctx.moveTo(0,-.96);ctx.lineTo(.32,-.2);ctx.lineTo(.66,-.52);ctx.lineTo(.48,.19);ctx.lineTo(.16,.4);ctx.lineTo(0,.96);ctx.lineTo(-.16,.4);ctx.lineTo(-.48,.19);ctx.lineTo(-.66,-.52);ctx.lineTo(-.32,-.2);ctx.closePath();ctx.stroke();ctx.beginPath();ctx.moveTo(0,-.45);ctx.lineTo(.16,.06);ctx.lineTo(0,.39);ctx.lineTo(-.16,.06);ctx.closePath();ctx.stroke();ctx.restore()}
function bannerMap(){
 const c=canvas(180,512),q=c.getContext('2d'),r=random(613);q.beginPath();q.moveTo(0,0);q.lineTo(180,0);q.lineTo(176,434);for(let i=180;i>=0;i-=6)q.lineTo(i,438+(1-Math.abs(i-90)/90)*54+r()*14);q.closePath();q.clip();q.fillStyle='#812b24';q.fillRect(0,0,180,512);
 for(let i=0;i<16000;i++){q.fillStyle=r()>.45?'rgba(255,176,117,.12)':'rgba(12,9,13,.13)';q.fillRect(r()*180,r()*512,r()*2+1,r()*5)}
 for(let i of [12,162]){q.fillStyle='#bf8156';q.fillRect(i,0,3,448)}emblem(q,90,188,76,'#ecc18b');
 q.font='bold 42px serif';q.fillStyle='#d3a37e';q.textAlign='center';q.fillText('III',90,334);return texture(c)
}
export function createWorld(scene){
 const r=random(5082),colliders=[],root=group(scene),decos=group(scene),fires=[],glows=[],chains=group(root),stoneShadows=group(scene);
 const m={stone:surface('brick',[85,77,80]),basalt:surface('rock',[69,59,65]),trim:surface('stone',[119,105,102]),slab:surface('slab',[112,105,105]),black:surface('iron',[44,44,50],.55),bronze:surface('brass',[135,85,57],.60),edge:lit(0x958076,.45),ember:basic(0xff7e27),hot:basic(0xffd88e),dark:lit(0x302830,.12),smallStone:surface('stone',[97,85,82]),lava:surface('rock',[191,59,27]),rune:basic(0xff7235)};
 m.lava.emissive.setHex(0xff4813);m.lava.emissiveIntensity=.64;
 scene.background=new T.Color(0x9d655e);scene.fog=new T.FogExp2(0xb97a65,.011);scene.environment=makeEnv();scene.environmentIntensity=.41;
 let sky=mesh(scene,new T.SphereGeometry(185,64,36),new T.MeshBasicMaterial({map:skyTexture(),side:T.BackSide,depthWrite:false,fog:false,toneMapped:false}));sky.rotation.y=.2;sky.renderOrder=-20;
 const light=new T.HemisphereLight(0xffdfca,0x4a4156,1.10);scene.add(light);
 const sun=new T.DirectionalLight(0xffbf8c,2.63);sun.position.set(-34,45,-42);scene.add(sun);
 const rim=new T.DirectionalLight(0xa8c1d6,.84);rim.position.set(16,19,23);scene.add(rim);
 const eclipse=new T.ShaderMaterial({transparent:true,depthWrite:false,fog:false,toneMapped:false,uniforms:{},vertexShader:'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;
 void main(){vec2 p=(v-.5)*2.;float a=atan(p.y,p.x),r=length(p);float t=.384+.004*sin(a*13.)+.004*sin(a*21.);float edge=exp(-abs(r-t)*75.);float rays=pow(.54+.46*sin(a*31.+sin(a*18.)*1.6),4.);float corona=exp(-max(r-t,0.)*(12.-3.*rays));vec3 c=mix(vec3(.97,.38,.12),vec3(1.,.88,.59),edge);float alpha=corona*.78+edge; if(r<t-.007){c=vec3(.24,.135,.16)+.016*sin(p.x*12.+p.y*11.);alpha=.98;} gl_FragColor=vec4(c,clamp(alpha,0.,1.));}`});
 let disk=mesh(scene,new T.PlaneGeometry(38,38),eclipse,-59,33,-122);disk.lookAt(0,2,12);disk.position.set(-76,40,-122);disk.lookAt(0,1.7,12);disk.renderOrder=-10;
 const fireLight=new T.DirectionalLight(0xff853c,.42);fireLight.position.set(-7.5,2.5,4.5);scene.add(fireLight);
 const contact=new T.MeshBasicMaterial({map:contactMap(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 const glow=glowMap();
 function shade(x,z,w,d,y=.025){let o=mesh(decos,new T.PlaneGeometry(w,d),contact,x,y,z);o.rotation.x=-Math.PI/2;return o}
 function cub(p,mat,x,y,z,w,h,d){const o=box(p,mat,x,y,z,w,h,d);groundUV(o.geometry);return o}
 function rock(p,x,y,z,w,h,d,mat=m.basalt,n=7){let rings=[[0,-.18,0,.45,.47],[0,.05,0,.55,.52],[(r()-.5)*.14,.38,0,.52,.50],[(r()-.5)*.2,.73,(r()-.5)*.12,.4,.4],[(r()-.5)*.25,1,(r()-.5)*.21,.21,.21]];let o=loft(p,mat,rings,n,r()*2,false);o.scale.set(w,h,d);o.position.set(x,y,z);o.rotation.y=r()*TAU;return o}
 function spire(p,x,z,y,w,h,mat=m.basalt){let o=loft(p,mat,[[0,0,0,w,.91*w],[0,h*.18,0,w*.85,w*.8],[0,h*.42,0,w*.55,w*.62],[w*.08,h*.67,0,w*.43,w*.39],[w*.18,h*.9,0,w*.17,w*.19],[w*.23,h,0,.028,.028]],5,Math.PI*.3,false);o.position.set(x,y,z);return o}
 // Far escarpment and clusters of needle towers are seen through the open parapets.
 for(let i=0;i<94;i++){let a=TAU*i/94,rad=75+r()*46,x=Math.sin(a)*rad,z=Math.cos(a)*rad;rock(root,x,-10,z,17+r()*14,13+r()*22,16+r()*14,m.basalt,6);if(i%3===0){let h=9+r()*29;spire(root,x,z,5,2+r()*3,h);for(let j=0;j<3;j++)spire(root,x+(r()-.5)*8,z+(r()-.5)*8,4,1+r(),h*(.45+r()*.36))}}
 // A fractured flagstone pavement. Each pair of adjacent cells shares its underlying edge.
 cub(root,m.dark,0,-.40,-2,57,.63,61);
 const xmin=-26,zmin=-29,nx=20,nz=20,dx=2.6,dz=2.65,grid=[];
 for(let j=0;j<=nz;j++){grid[j]=[];for(let i=0;i<=nx;i++)grid[j].push([xmin+i*dx+(r()-.5)*1.02+(j%2)*.55,zmin+j*dz+(r()-.5)*1.03])}
 let pv=[],uv=[],colors=[],norm=[],tone=new T.Color();
 function tri(a,b,c,shadeValue){tone.setScalar(shadeValue);for(let v of [a,b,c]){pv.push(v[0],v[1],v[2]);uv.push(v[0]/3.8,v[2]/3.8);colors.push(tone.r,tone.g,tone.b);norm.push(0,1,0)}}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let poly=[grid[j][i],grid[j+1][i],grid[j+1][i+1],grid[j][i+1]],cx=poly.reduce((s,p)=>s+p[0],0)/4,cz=poly.reduce((s,p)=>s+p[1],0)/4,fy=r()*.018-.014,t=.47+r()*.53;
 let p=poly.map(([x,z])=>[cx+(x-cx)*.974,fy,cz+(z-cz)*.974]);tri(p[0],p[1],p[2],t);tri(p[0],p[2],p[3],t*(.968+r()*.045));
 for(let k=0;k<4;k++){let a=p[k],b=p[(k+1)%4],outer=[poly[k][0],-.061,poly[k][1]],out2=[poly[(k+1)%4][0],-.061,poly[(k+1)%4][1]];tri(a,outer,out2,t*.19);tri(a,out2,b,t*.32)}}
 let fg=new T.BufferGeometry();for(let [name,vals,count] of [['position',pv,3],['color',colors,3],['normal',norm,3],['uv',uv,2]])fg.setAttribute(name,new T.Float32BufferAttribute(vals,count));let fm=m.smallStone.clone();fm.vertexColors=true;mesh(root,fg,fm);
 // Inlaid rails and heat seams run down the nave. Iron crosspieces bridge the molten slits.
 for(let s of [-1,1]){for(let z=-24;z<22;z+=2.1){let x=s*7.45; cub(root,m.black,x,.016,z,.82,.07,2.09);cub(root,m.lava,x,.060,z,.22,.02,1.87);if(r()>.36)cub(root,m.ember,x,.071,z,.064,.014,1.68);cub(root,m.bronze,x,.089,z+.93,.80,.075,.15)}
 for(let z=-20;z<=16;z+=4.4){cub(root,m.black,s*18.6,.025,z,4.1,.09,1.35);for(let k=0;k<12;k++)cub(root,m.bronze,s*18.6-1.83+k*.335,.087,z,.105,.06,1.3)}}
 function pillar(p,x,z,h=8,w=2.4,block=true){
  let o=group(p,x,0,z);cub(o,m.basalt,0,.37,0,w*1.6,.74,w*1.53);cub(o,m.trim,0,.87,0,w*1.45,.28,w*1.4);
  let shaft=loft(o,m.stone,[[0,1,0,w*.67,w*.65],[0,1.7,0,w*.52,w*.52],[0,h*.71,0,w*.45,w*.46],[0,h*.81,0,w*.54,w*.52],[0,h*.88,0,w*.54,w*.52]],8,Math.PI/8,false);groundUV(shaft.geometry);
  // Recessed lancet niches face the nave, with fire-lit mullions and voussoirs.
  for(let face=0;face<4;face++){let inset=group(o);inset.rotation.y=face*Math.PI*.5;let f=w*.5,low=h*.28,top=h*.70,wide=w*.22;
   let well=panel(inset,m.dark,[[-wide,low],[wide,low],[wide,top-h*.12],[0,top],[-wide,top-h*.12]],.027,f*.99);
   let vertices=[[-wide,low],[-wide,top-h*.12],[0,top],[wide,top-h*.12],[wide,low]];for(let k=1;k<vertices.length;k++)rod(inset,m.bronze,[...vertices[k-1],f*1.025],[...vertices[k],f*1.025],w*.029,w*.029,6);
   for(let k of [-1,1]){cub(inset,m.basalt,k*wide*.45,(low+top)*.5-h*.055,f*1.048,w*.044,(top-low)-h*.09,.042)}
   cub(inset,m.ember,0,(low+top)*.5-h*.075,f*1.053,.039,(top-low)*.53,.022);
  }
  for(let s of [-1,1]){let side=panel(o,m.trim,[[s*w*.36,1],[s*w*.73,1],[s*w*.48,h*.66],[s*w*.36,h*.77]],w*.29,w*.35);groundUV(side.geometry);
   for(let zs of [-1,1]){let a=box(o,m.bronze,s*w*.42,h*.46,zs*w*.475,.095,h*.57,.10);a.rotation.z=s*.018}}
  for(let y of [h*.72,h*.82,h*.88])cub(o,y===h*.82?m.bronze:m.trim,0,y,0,w*1.21,h*.026,w*1.21);
  spire(o,0,0,h*.89,w*.61,h*.42,m.basalt);for(let s of [-1,1])spire(o,s*w*.55,0,h*.8,w*.17,h*.24,m.black);
  if(block){colliders.push({x,z,w:w*.74,d:w*.74,h:h*.86});shade(x,z,w*3,w*2.6)}
 }
 function arch(p,x,z,width,height,thick,depth,rot=0,decor=true){
  let g=group(p,x,0,z);g.rotation.y=rot;let R=width*.5,Y=height*.51;
  let curve=(t,side,offset)=>[side*(R*(1-t*t)+offset*(1-.16*t)),Y+(height-Y)*t+offset*.55*t];
  for(let side of [-1,1]){let base=cub(g,m.stone,side*(R+thick*.49),Y*.5,0,thick,Y,depth);
   for(let k=0;k<9;k++){let t=k/9+.0006,u=(k+1)/9-.0006;let poly=[curve(t,side,0),curve(u,side,0),curve(u,side,thick),curve(t,side,thick)];
    let stone=panel(g,k%3===0?m.trim:m.stone,poly,depth,-depth*.5);groundUV(stone.geometry,2.3);
    if(decor){let rim=panel(g,m.bronze,[curve(t,side,.08),curve(u,side,.08),curve(u,side,.18),curve(t,side,.18)],.16,depth*.51);groundUV(rim.geometry)}}
   if(decor){cub(g,m.bronze,side*(R+.14),Y*.5,depth*.53,.16,Y,.14);cub(g,m.trim,side*(R+thick*.55),.48,0,thick*1.5,.96,depth*1.32)}
  }
  // Dressed-stone spandrels and an upper ledge give each arcade a continuous masonry load path.
  if(!decor&&width>6){for(let side of [-1,1]){let xx=R+thick*.86;
   let fill=[[side*xx,Y+.1],[side*xx,height+.60],[0,height+.60],[0,height+thick*.49]];
   for(let j=8;j>=0;j--)fill.push(curve(j/9,side,thick*.94));let wall=panel(g,m.stone,fill,depth*.86,-depth*.43);groundUV(wall.geometry,2.4)}
   cub(g,m.trim,0,height+.70,0,width+thick*2,.31,depth*1.15);
   for(let i=-2;i<=2;i++)cub(g,m.basalt,i*(width*.21),height+1.12,0,.74,.8,1.16);
  }
  if(decor)panel(g,m.bronze,[[-.33,height+.34],[0,height+1.18],[.33,height+.34],[0,height-.5]],.42,depth*.49);return g
 }
 // Main gate: a triple-depth pointed arch with a separate inner portal.
 arch(root,0,-25,9.2,12.9,1.18,3.3);arch(root,0,-25.95,8.75,12.5,.52,2.4);arch(root,0,-26.65,8.22,12.0,.38,1.9);
 for(let s of [-1,1]){pillar(root,s*7.25,-25,13.8,2.9);pillar(root,s*10.35,-25.8,10.5,2.05);
  cub(root,m.stone,s*17.4,3.0,-26.8,13.9,6.0,2.4);cub(root,m.trim,s*17.4,6.04,-26.8,14.1,.36,2.7);
  for(let k=0;k<6;k++)spire(root,s*(11.8+2.23*k),-26.8,6.2,.55,2.2+r()*2,m.basalt);
  for(let j=0;j<2;j++){let xx=s*(13.2+j*7.2);arch(root,xx,-25.46,4.25,5.5,.44,1.1,0,false);cub(root,m.dark,xx,2.15,-25.75,3.6,4.3,.25);
   for(let k=-2;k<=2;k++)cub(root,m.black,xx+k*.57,2.3,-25.40,.13,4.5,.19)}
 }
 const portalShape=new T.Shape();portalShape.moveTo(-4.36,0);portalShape.lineTo(-4.36,6.4);portalShape.quadraticCurveTo(-4.36,9.3,0,12.15);portalShape.quadraticCurveTo(4.36,9.3,4.36,6.4);portalShape.lineTo(4.36,0);portalShape.closePath();
 const portalMat=new T.ShaderMaterial({uniforms:{time:{value:0},open:{value:0}},vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 p;uniform float time,open;
 float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec2 v=p*vec2(.65,.40);float f=n(v+vec2(0,-time*.22))*.55+n(v*2.5-time*.20)*.3+n(v*7.)*.15;float lum=pow(f,2.3)*1.65;float edge=exp(-abs(abs(p.x)-3.95)*2.2)*.5;vec3 c=mix(vec3(.12,.038,.051),vec3(.94,.34,.075),lum+edge);vec3 c2=mix(vec3(.022,.10,.16),vec3(.29,.90,.91),lum+edge);gl_FragColor=vec4(mix(c,c2,open),1.);}`});
 mesh(scene,new T.ShapeGeometry(portalShape),portalMat,0,.01,-26.72);
 // Recessed gate seal, iron leaf panels, gilded ring and original angular glyph.
 let seal=group(scene,0,5.7,-26.3);function tor(p,m,radius,th,x,y,z){return mesh(p,new T.TorusGeometry(radius,th,7,72),m,x,y,z)}
 tor(seal,m.bronze,2.09,.12,0,0,0);tor(seal,m.rune,1.86,.045,0,0,.05);
 for(let k=0;k<24;k++){let a=k*TAU/24;const o=box(seal,k%3?m.bronze:m.ember,Math.sin(a)*2,Math.cos(a)*2,.1,k%3?.074:.12,.21,.1);o.rotation.z=-a}
 const glyph=[[0,1.57],[.36,.08],[.9,.57],[.62,-.32],[.25,-.56],[0,-1.65],[-.25,-.56],[-.62,-.32],[-.9,.57],[-.36,.08],[0,1.57]];
 for(let j=1;j<glyph.length;j++)rod(seal,m.hot,[...glyph[j-1],.1],[...glyph[j],.1],.050,.050,5);
 for(let s of [-1,1]){for(let k=0;k<4;k++){let xx=s*(1.75+k*.53);rod(root,m.black,[xx,0,-26.42],[xx,3.45+k*.7,-26.42],.095,.06,7)}}
 const flagMat=new T.MeshStandardMaterial({map:bannerMap(),roughness:1,side:T.DoubleSide,alphaTest:.45});
 function banner(x,y,z,w,h){let geo=new T.PlaneGeometry(w,h,10,16),p=geo.attributes.position;for(let i=0;i<p.count;i++){let u=geo.attributes.uv.getX(i),v=1-geo.attributes.uv.getY(i);p.setZ(i,Math.sin(u*9+v*2.5)*.13+Math.sin(v*6)*.11);p.setX(i,p.getX(i)+v*v*.34)}geo.computeVertexNormals();mesh(root,geo,flagMat,x,y-h*.5,z);rod(root,m.bronze,[x-w*.66,y,z],[x+w*.66,y,z],.095)}
 for(let s of [-1,1]){banner(s*7.27,10.85,-23.10,2.25,6.45);banner(s*19,6.3,-24.68,1.65,4.2)}
 // Side arcades and broken outer galleries enclose a walkable fighting ring.
 for(let s of [-1,1]){
  for(let j=0;j<6;j++){let z=-21+j*8.35;pillar(root,s*23.2,z,7.5+r()*2.9,2.12);if(j<5){arch(root,s*23.35,z+4.15,6.58,6.65,.67,1.55,Math.PI/2,false);cub(root,m.stone,s*24.3,1.15,z+4.15,2,2.30,8.6);cub(root,m.trim,s*24.3,2.31,z+4.15,2.23,.26,8.65)}}
  for(let k=0;k<3;k++){let x=s*(12.8+k*3.0),z=k===0?-11:k===1?6:16;pillar(root,x,z,4.8+(k%2)*2.2,1.75);if(k===1)banner(x,4.7,z+1.02,1.12,2.7)}
  for(let j=0;j<13;j++){let x=s*(24.5+r()*8),z=-26+j*4.4;rock(root,x,-1,z,3.5+r()*4,2+r()*5,4+r()*2)}
 }
 for(let x=-22;x<24;x+=7.3){cub(root,m.stone,x,1.65,22.6,7.4,3.3,2.3);cub(root,m.trim,x,3.33,22.6,7.5,.36,2.55);pillar(root,x-3.2,22,6.2,1.7)}
 function chain(a,b,n,sag){for(let i=0;i<n;i++){let f=i/(n-1),x=a[0]+(b[0]-a[0])*f,y=a[1]*(1-f)+b[1]*f-Math.sin(Math.PI*f)*sag,z=a[2]*(1-f)+b[2]*f;let o=mesh(chains,new T.TorusGeometry(.204,.051,5,12),m.black,x,y,z);o.scale.y=1.54;o.rotation.z=1.38;o.rotation.y=i%2*.68}}
 chain([-7.3,12.9,-25],[-23.1,8.5,-4.35],48,3.9);chain([7.3,12.9,-25],[23.1,8.7,-4.35],48,3.5);
 function brazier(x,z,h=1.65,w=.81){let p=group(root,x,0,z);cyl(p,m.trim,0,.16,0,w*.88,w, .32,8);cyl(p,m.black,0,h*.42,0,w*.39,w*.6,h*.65,8);cyl(p,m.bronze,0,h*.65,0,w*.57,w*.48,.18,12);cyl(p,m.black,0,h*.84,0,w,w*.37,h*.38,10);cyl(p,m.bronze,0,h*.999,0,w*1.08,w,.18,10);cyl(p,m.ember,0,h*1.045,0,w*.89,w*.8,.06,16);
 for(let k=0;k<15;k++){let a=k*2.39996,rad=Math.sqrt((k+.45)/15)*w*.82,rr=.12+r()*.13;
   let coal=mesh(p,new T.DodecahedronGeometry(rr,0),k%4===0?m.ember:m.basalt,Math.cos(a)*rad,h*1.061,Math.sin(a)*rad);coal.scale.y=.71;coal.rotation.y=a}
  for(let k=0;k<7;k++){let a=k*TAU/7;rod(p,m.black,[Math.cos(a)*w*.71,h*.82,Math.sin(a)*w*.71],[Math.cos(a)*w*1.08,h*1.52,Math.sin(a)*w*1.08],.095,.018)}
 fires.push({x,y:h*1.03,z,w});shade(x,z,w*4.3,w*3.4);colliders.push({x,z,w:w*.8,d:w*.8,h:h+.3});
 let pool=mesh(decos,new T.PlaneGeometry(w*6,w*6),new T.MeshBasicMaterial({map:glow,color:0xff8434,transparent:true,opacity:.29,blending:T.AdditiveBlending,depthWrite:false}),x,.051,z);pool.rotation.x=-Math.PI/2;glows.push(pool)}
 for(let s of [-1,1]){brazier(s*5.95,-20.4,2.2,1.02);brazier(s*10.7,3.4,1.6,.82);brazier(s*19,-11.9,1.7,.9);brazier(s*6.2,18.2,1.4,.73)}
 // Broken flagstones, ash, and chips cluster at the foot of ruins.
 for(let k=0;k<230;k++){let x=(r()-.5)*45,z=(r()-.5)*47-1;if(Math.abs(x)<8&&r()<.66)continue;let w=.10+Math.pow(r(),2)*.81;rock(root,x,-.06,z,w*1.6,w*.51,w,m.smallStone,5)}

 // A few big fractures follow the approach to the gate; fine branches split off the main seams.
 const fissure=new T.MeshBasicMaterial({color:0x2d2225,side:T.DoubleSide}),coalLine=basic(0xc65327);
 function crack(points,mat=fissure,y=.012){let positions=[],inds=[];
  for(let i=0;i<points.length;i++){let [x,z,radius]=points[i],[nx,nz]=points[Math.min(i+1,points.length-1)],[px,pz]=points[Math.max(0,i-1)],dx=nx-px,dz=nz-pz,len=Math.hypot(dx,dz)||1;
   positions.push(x-dz/len*radius,y,z+dx/len*radius,x+dz/len*radius,y,z-dx/len*radius);if(i){let k=i*2;inds.push(k-2,k,k-1,k-1,k,k+1)}}
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(inds);g.computeVertexNormals();mesh(root,g,mat)}
 for(let k=0;k<34;k++){let x=(r()-.5)*42,z=(r()-.5)*44+1,a=r()*TAU,n=4+Math.floor(r()*6),line=[];
  if(k===0){x=-6.8;z=10.4;a=.1;n=13}if(k===1){x=7.38;z=-4.8;a=2.5;n=11}
  for(let i=0;i<n;i++){a+=(r()-.5)*1.34;line.push([x,z,(.012+r()*.039)*(1-i/n)]);let len=.29+r()*.67;x+=Math.cos(a)*len;z+=Math.sin(a)*len;if(i>1&&i%3===0)crack([[x,z,.018],[x+Math.cos(a+1.1)*.36,z+Math.sin(a+.9)*.3,.012],[x+Math.cos(a+1.7)*.77,z+Math.sin(a+.7)*.71,.001]])}
  crack(line);if(k===0||k===1)crack(line.map(([x,z,d])=>[x+.01,z+.009,d*.31]),coalLine,.016)}
 // A radial iron casting interrupts the basalt floor beneath the central nave.
 let centerZ=-5.8;
 for(let radius of [3.33,3.55,3.97]){let ring=mesh(root,new T.TorusGeometry(radius,radius===3.55?.053:.03,5,76),radius===3.55?m.bronze:m.black,0,.025,centerZ);ring.rotation.x=-Math.PI/2}
 for(let k=0;k<32;k++){let a=k*TAU/32,radius=3.76,cx=Math.sin(a)*radius,cz=centerZ+Math.cos(a)*radius;
  let o=cub(root,k%4?m.black:m.bronze,cx,.029,cz,k%4?.064:.13,.05,k%4?.21:.34);o.rotation.y=a}
 // Staggered rock strata and jagged buttresses at the lower flanks.
 for(let sign of [-1,1])for(let j=0;j<4;j++){let x=sign*(17.0+r()*4.6),z=-20.5+j*10.4+r()*2,w=.95+r()*1.05;
  let o=rock(root,x,-.24,z,w*2.6,1.03+r()*1.9,w*2.0,m.basalt,8);colliders.push({x,z,w:w*.93,d:w*.82,h:2.3});
  for(let q=0;q<6;q++)rock(root,x+(r()-.5)*w*2.8,-.13,z+(r()-.5)*2.9,.46+r(),.24+r()*.44,.42+r(),m.smallStone,6)}
 // Bake contact and directional shadows into a single transparent ground mesh.
 const sv=[],sc=[],si=[];function shadowPoly(x,z,wx,wz,length,opacity){let dx=length*.60,dz=length*.80,n=10,base=sv.length/3;
  let pts=[];for(let k=0;k<n;k++){let a=k*TAU/n;let along=Math.cos(a)*dx+Math.sin(a)*dz>.0?1:0;pts.push([x+Math.cos(a)*wx+dx*along,z+Math.sin(a)*wz+dz*along])}
  let cx=x+dx*.5,cz=z+dz*.5;sv.push(cx,.027,cz);sc.push(.047,.034,.049,opacity);
  for(let fac of [.87,1.15])for(let [xx,zz] of pts){sv.push(cx+(xx-cx)*fac,.028,cz+(zz-cz)*fac);sc.push(.047,.034,.049,fac<1?opacity*.88:0)}
  for(let i=0;i<n;i++){let a=base+1+i,b=base+1+(i+1)%n;si.push(base,b,a,a,b,a+n,b,b+n,a+n)}
 }
 for(let c of colliders)shadowPoly(c.x,c.z,c.w*1.22,c.d*1.22,c.h*.68,c.h>4?.58:.51);
 let sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sv,3));sg.setAttribute('color',new T.Float32BufferAttribute(sc,4));sg.setIndex(si);mesh(stoneShadows,sg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false}));
 flatten(root,22);flatten(decos,24);flatten(seal);
 // Warm upward tongues use two crossed alpha planes per fire.
 const flameMat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{t:{value:0}},vertexShader:'varying vec2 uvv; varying float seed; void main(){uvv=uv;seed=modelMatrix[3].x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 uvv;varying float seed;uniform float t;
 float hash(vec2 p){return fract(sin(dot(p,vec2(187.49,73.19)))*43758.5453);}
 float noise(vec2 p){vec2 j=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(j),hash(j+vec2(1.,0.)),f.x),mix(hash(j+vec2(0.,1.)),hash(j+1.),f.x),f.y);}
 void main(){float y=uvv.y,x=uvv.x*2.-1.;float a=noise(vec2(x*3.2+seed,y*4.-t*2.9));float b=noise(vec2(x*9.8+seed,y*11.-t*5.7));float c=noise(vec2(x*22.+seed,y*26.-t*7.7));float turb=.48*a+.34*b+.18*c;
 float body=(1.-y)*.92-abs(x+(.5-a)*(.12+y*.51));float field=body+(turb-.52)*.80-.16;float alpha=smoothstep(-.075,.099,field)*smoothstep(1.,.71,y)*smoothstep(0.,.073,y);
 float heat=clamp(field*1.39+(.61-y)*.47+(b-.5)*.75,0.,1.);vec3 col=mix(vec3(1.,.17,.028),vec3(1.,.58,.10),smoothstep(.14,.58,heat));col=mix(col,vec3(1.,.94,.68),smoothstep(.48,.91,heat));gl_FragColor=vec4(col,alpha*.91);}`});
 for(let f of fires){for(let a of [0,Math.PI/2]){let o=mesh(scene,new T.PlaneGeometry(2.15*f.w,2.75*f.w),flameMat,f.x,f.y+1.34*f.w,f.z);o.rotation.y=a}
 let g=new T.Sprite(new T.SpriteMaterial({map:glow,color:0xff6820,blending:T.AdditiveBlending,transparent:true,opacity:.42,depthWrite:false}));g.position.set(f.x,f.y+.46*f.w,f.z);g.scale.setScalar(4.9*f.w);scene.add(g)}
 const count=260,positions=new Float32Array(count*3),start=[],col=[];for(let i=0;i<count;i++){let fire=fires[i%fires.length],near=i<176;let x=near?fire.x+(r()-.5)*1.45:(r()-.5)*59,z=near?fire.z+(r()-.5)*1.45:(r()-.5)*53,y=near?fire.y:r()*6;start.push([x,y,z,r(),near?3.7:9]);col.push(1,.24+r()*.55,.06+r()*.14)}
 const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(positions,3));pg.setAttribute('color',new T.Float32BufferAttribute(col,3));const embers=new T.Points(pg,new T.PointsMaterial({map:glow,size:.091,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));embers.frustumCulled=false;scene.add(embers);
 return {colliders,shadeMaterial:contact,gateZ:-24.4,update(t,opened){flameMat.uniforms.t.value=t;portalMat.uniforms.time.value=t;portalMat.uniforms.open.value=opened?1:0;seal.visible=!opened;
 for(let i=0;i<count;i++){const [x,y,z,s,h]=start[i],f=(s+t*(.12+s*.16))%1;positions[i*3]=x+Math.sin(4*f+s*TAU)*f*.8;positions[i*3+1]=y+f*h;positions[i*3+2]=z+Math.cos(4*f+s*TAU)*f*.63}pg.attributes.position.needsUpdate=true}}
}
