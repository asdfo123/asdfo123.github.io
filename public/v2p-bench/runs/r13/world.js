import * as T from '../../_shared/three.module.js';
import {at,place,main,routes,nodeS,nearest,ground,forest,farmEnd,forestEnd,smooth,width,bridgeAt,bridges,baseHeight,rng,noise,lerp,clamp} from './course.js';
import {canvasTexture,terrainMaterial,geometry,shape,block,oval,rod,mat,glow,boxGeo,ballGeo} from './materials.js';

export async function buildWorld(scene,software=false){
 const r=rng(538320),range=(a,b)=>lerp(a,b,r()), obstacles=[], houseBounds=[];
 const sun=new T.DirectionalLight(0xffe4ad,2.15);sun.castShadow=true;scene.add(sun,sun.target);
 sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-45,right:45,top:45,bottom:-45,near:1,far:190});sun.shadow.normalBias=.035;sun.shadow.bias=-.00035;
 scene.add(new T.HemisphereLight(0xc4dcff,0xa19472,1.08));scene.fog=new T.FogExp2(0x9ab3cc,.00123);
 const sunlight=new T.Vector3(-.54,.81,.33).normalize();
 const sky=new T.Mesh(new T.SphereGeometry(1720,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{sun:{value:sunlight}},vertexShader:`varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 v;uniform vec3 sun;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float fb(vec2 p){return n(p)*.52+n(p*2.03)*.26+n(p*4.01)*.13+n(p*8.07)*.065+n(p*16.13)*.032;}
 void main(){vec3 d=normalize(v);float y=max(0.,d.y);vec3 c=mix(vec3(.61,.77,.92),vec3(.13,.37,.74),smoothstep(-.04,.45,y));c=mix(c,vec3(.09,.22,.56),smoothstep(.35,.98,y));
 vec2 p=d.xz/(y+.12);float clouds=smoothstep(.42,.79,fb(p*vec2(1.25,3.9)+fb(p*2.)*.9));c=mix(c,vec3(.91,.93,.96),clouds*.52*smoothstep(0.,.13,y));
 float a=max(0.,dot(d,normalize(vec3(sun.x,.28,sun.z))));c+=vec3(1.,.75,.4)*pow(a,170.)*.6;c=mix(c,vec3(1.,.99,.85),smoothstep(.9991,.99983,a));gl_FragColor=vec4(c,1.);}`}));
 if(software){
 const skyTexture=canvasTexture(1024,384,(c,w,h)=>{const img=c.createImageData(w,h),pixels=img.data;
 for(let j=0;j<h;j++){const a=j/h*Math.PI,y=Math.cos(a),rad=Math.sin(a),cy=Math.max(0,y);
 for(let i=0;i<w;i++){const phi=i/w*6.2832,dx=-Math.cos(phi)*rad,dz=Math.sin(phi)*rad,k=1/(cy+.12);
 const x=dx*k*1.3+3,z=dz*k*3.9+7;
 const fb=noise(x,z)*.53+noise(x*2.03,z*2.03)*.26+noise(x*4.1,z*4.1)*.13+noise(x*8.05,z*8.05)*.08;
 const cloud=smooth(.40,.82,fb)*.53*smooth(0,.13,y),t=smooth(-.04,.45,y),q=smooth(.35,1,y);
 const sunDot=clamp(dx*(-.54/.692)+dz*(.33/.692)+y*(.28/.692),0,1);
 const halo=Math.pow(sunDot,170)*.6,disc=smooth(.9991,.99985,sunDot),ii=(j*w+i)*4;
 for(let b=0;b<3;b++){let col=lerp([.61,.77,.92][b],[.13,.37,.74][b],t);col=lerp(col,[.09,.22,.56][b],q);col=lerp(col,[.91,.93,.96][b],cloud)+halo*[1,.75,.4][b];pixels[ii+b]=255*lerp(col,[1,.99,.85][b],disc)}pixels[ii+3]=255;
 }}c.putImageData(img,0,0)});
 sky.material.dispose();sky.material=new T.MeshBasicMaterial({map:skyTexture,side:T.BackSide,fog:false,depthWrite:false});
 }
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
 const dirt=terrainMaterial('dirt'),field=terrainMaterial('field'),bark=terrainMaterial('bark'),wood=terrainMaterial('wood'),stone=terrainMaterial('stone'),roof=terrainMaterial('roof');
 if(software){for(const m of [dirt,field,bark,wood,stone,roof]){m.bumpMap=null;m.map.anisotropy=2}}
 const props=new T.Group(),rock=mat(0x8c8874),darkwood=mat(0x574333),cream=mat(0xe8d7af),metal=mat(0x53575b,.38,{metalness:.55}),glass=mat(0x597f91,.26),black=mat(0x382f2a);
 // Continuous hills and cut banks around the ribbon of compacted dirt.
 const pos=[],uv=[],idx=[],colors=[],steps=181,span=1020;
 for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){
 const x=(i/steps-.5)*span,z=(j/steps-.5)*span,p=nearest(x,z,-1,1);
 let y=ground(x,z,p);pos.push(x,y,z);uv.push(x*.13,z*.13);
 const f=noise(x*.058,z*.058), light=.75+f*.44+noise(x*.018,z*.018)*.17;
 const leaf=p&&forest(p)?(p.offset<0?.93:.30)*(1-smooth(12,49,p.d-width(p))):0;
 colors.push(lerp(.25,.53,leaf)*light,lerp(.46,.32,leaf)*light,lerp(.080,.18,leaf)*light);
 if(i<steps&&j<steps){let a=i+j*(steps+1),b=a+steps+1;idx.push(a,b,a+1,b,b+1,a+1)}
 }
 const terrain=shape(scene,geometry(pos,idx,uv,colors),field);terrain.castShadow=false;
 // Layered mountain ridges rise above the forest, with bands of rock and fall color.
 for(let band=0;band<2;band++){
 const ps=[],is=[],cs=[],us=[],n=310,rows=24;
 for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
 const a=i/n*Math.PI*2,ux=Math.cos(a),uz=Math.sin(a),t=j/rows,rad=440+band*320+t*(360+band*100);
 const x=rad*ux,z=rad*uz,g=noise(ux*5.3+band*7,uz*5.3+9),m=noise(x*.009,z*.009);
 const peak=(48+band*46+g*(66+band*43)+35*m)*Math.pow(Math.sin(Math.PI*t*.88),1.23);
 const ridge=1-Math.abs(2*noise(x*.019+2.4*noise(z*.008,x*.008),z*.014)-1);
 const y=lerp(-22,peak,smooth(0,.32,t))+24*(m-.5)+14*noise(x*.029,z*.029)+16*ridge*ridge;
 ps.push(x,y,z);us.push(i/n*23,t*3.1);
 const autumn=noise(x*.024+14,z*.025),v=.67+.46*noise(x*.10,z*.10),st=smooth(.49,.8,noise(x*.015,z*.015)*.63+t*.45);
 const c=new T.Color(autumn>.65?0xc08448:autumn>.54?0x9e9962:0x547765).lerp(new T.Color(0xc1c0aa),Math.max(st,smooth(.63,.96,ridge)*smooth(.26,.70,t)*.75)).multiplyScalar(v);cs.push(c.r,c.g,c.b);
 if(i<n&&j<rows){const a=i+j*(n+1),b=a+n+1;is.push(a,b,a+1,b,b+1,a+1)}
 }
 const mountainTexture=canvasTexture(256,256,(c,w,h)=>{const buf=c.createImageData(w,h),px=buf.data;for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const a=6.283*x/w,b=6.283*y/h,fx=11+Math.cos(a)*2.3+Math.sin(b)*.55,fy=13+Math.sin(a)*2.3+Math.cos(b)*2.1;
 const grove=noise(fx*2.5,fy*2.5)+.3*noise(fx*7,fy*7),rock=1-Math.abs(noise(fx*4,fy*2.5)*2-1);
 const k=(y*w+x)*4,conifer=smooth(.42,.72,grove),bright=1.02+rock*.12;
 px[k]=(235-conifer*73)*bright;px[k+1]=(226-conifer*39)*bright;px[k+2]=(197-conifer*48)*bright;px[k+3]=255;
 }c.putImageData(buf,0,0);
 for(let k=0;k<6400;k++){const x=r()*w,y=r()*h,sz=range(1,5);c.fillStyle=r()<.6?'rgba(31,61,51,.32)':'rgba(246,227,174,.48)';c.beginPath();c.moveTo(x,y-sz);c.lineTo(x+sz*.43,y+sz*.24);c.lineTo(x-sz*.44,y+sz*.3);c.fill()}},true);
 const mm=new T.MeshLambertMaterial({map:mountainTexture,vertexColors:true,side:T.DoubleSide});
 shape(scene,geometry(ps,is,us,cs),mm).castShadow=false;
 }
 for(const route of routes){
 const ps=[],is=[],uvs=[],cs=[],bands=[-1.10,-1,-.84,-.55,0,.55,.84,1,1.10];
 for(let i=0;i<=route.n;i++){
 const p=route.samples[i],w=width({...p,route:route.id});
 for(let j=0;j<bands.length;j++){
 const b=bands[j],edge=Math.abs(b),offs=b*(w+(edge>.8?(noise(p.s*.19,b*31)-.5)*.55:0));
 const x=p.x-p.tz*offs,z=p.z+p.tx*offs;
 ps.push(x,p.y+.065+(1-b*b)*.073-(edge>1?.16:0)+route.id*.037,z);uvs.push(offs*.13,p.s*.13);
 const f=.80+.23*noise(x*.21,z*.21)+.14*noise(x*.063,z*.063), g=edge>.99?.86:1;
 cs.push(f*g,f*g*(edge>1?1.1:1),f*g);
 if(j<bands.length-1&&i<route.n){const a=i*bands.length+j,b=a+bands.length;is.push(a,a+1,b,b,a+1,b+1)}
 }}
 dirt.side=T.DoubleSide;const o=shape(scene,geometry(ps,is,uvs,cs),dirt);o.castShadow=false;
 }
 // Scenic objects built in course coordinates, where the local +Z axis points forward.
 function frame(s,off=0,route=main,land=false){const p=place(s,off,route);const g=new T.Group();g.position.set(p.x,land?ground(p.x,p.z):p.y,p.z);g.rotation.y=Math.atan2(p.tx,p.tz);props.add(g);return g}
 const start=frame(4.5);
 const checks=canvasTexture(512,64,c=>{for(let j=0;j<2;j++)for(let i=0;i<16;i++){c.fillStyle=(i+j)%2?'#282823':'#fff9da';c.fillRect(i*32,j*32,32,32)}});
 const checkMat=mat(0xffffff,.9,{map:checks});let ck=shape(start,new T.PlaneGeometry(20.2,2.65),checkMat,0,.23,0);ck.rotation.x=-Math.PI/2;
 const planks=Array.from({length:6},(_,i)=>{const materials=wood.clone();materials.color.setRGB(.70+i*.055,.65+i*.054,.59+i*.055);return materials});
 const water=mat(0x4a889a,.25,{metalness:.28,transparent:true,opacity:.90});
 for(const br of bridges){
 const isRail=br.rail, step=isRail?3:1.12;
 for(let s=br.start;s<br.end;s+=step){
 const len=Math.min(step,br.end-s),g=frame(s+len*.5);g.rotation.order='YXZ';g.rotation.x=-Math.atan(at(main,s).dy);
 const w=width({...at(main,s),route:0})+1.05;
 block(g,isRail?stone:planks[Math.floor(r()*planks.length)],0,.17,0,w*2,.34,isRail?len+.01:len-.025);
 if(isRail){
 block(g,stone,w-.08,.78,0,.48,1.24,len+.04);
 block(g,wood,-w+2.2,.40,0,2.1,.17,.38);
 for(const j of [-w+1.4,-w+3])block(g,metal,j,.52,0,.11,.15,len+.03);
 }else{for(const side of [-1,1]){
 if(Math.floor((s-br.start)/step)%4===0)block(g,darkwood,side*(w-.25),.96,0,.32,1.9,.37);
 block(g,wood,side*(w-.25),1.66,0,.25,.28,len+.02);
 }}
 }
 if(!isRail){const mid=(br.start+br.end)*.5,g=frame(mid);block(g,water,0,-3.5,0,57,.13,9)}
 else for(let s=br.start+3;s<br.end;s+=13){const g=frame(s);block(g,stone,0,-6,0,17,12,2.1)}
 }
 function fence(route,s1,s2,off){
 for(let s=s1;s<s2;s+=4.6){const p=place(s,off,route),q=place(Math.min(s+4.6,s2),off,route);const y=ground(p.x,p.z),y2=ground(q.x,q.z);
 block(props,wood,p.x,y+.9,p.z,.32,2.1,.36);
 for(const h of [.75,1.58])rod(props,wood,[p.x,y+h,p.z],[q.x,y2+h,q.z],.14);
 obstacles.push({x:p.x,z:p.z,r:.36});
 }}
 fence(main,nodeS(17),nodeS(24)-6,9.8);fence(main,nodeS(18),nodeS(22),-11.2);fence(main,nodeS(26),nodeS(30),9.1);fence(routes[1],8,128,9);
 function house(x,z,size,yaw,timber=true){
 const y=ground(x,z),g=new T.Group();g.position.set(x,y-.45,z);g.rotation.y=yaw;g.scale.setScalar(size);props.add(g);
 block(g,stone,0,-2.65,0,11,8.2,7.4);block(g,timber?cream:wood,0,3.72,0,10.8,5.3,7.25);
 for(const side of [-1,1]){
 const gable=shape(g,geometry([-5.4,6.32,side*3.6,5.4,6.32,side*3.6,0,9.8,side*3.6],null,[0,0,1,0,.5,1]),timber?cream:wood);gable.material.side=T.DoubleSide;
 for(const xx of [-3.7,-1.1,2.2,4]){block(g,black,xx,4.53,side*3.66,1.12,1.5,.16);block(g,glass,xx,4.54,side*3.76,.88,1.27,.08);block(g,cream,xx,4.54,side*3.83,.08,1.27,.06);block(g,cream,xx,4.54,side*3.84,1,.08,.04)}
 if(timber){for(const a of [-5,-2.5,0,2.5,5])block(g,darkwood,a,3.65,side*3.73,.19,5.6,.21);for(const h of [1.4,3.2,6.12])block(g,darkwood,0,h,side*3.73,10.9,.24,.22);for(const a of [-3.8,1.25]){const b=block(g,darkwood,a,4.7,side*3.74,.19,3.6,.16);b.rotation.z=.72}}
 block(g,black,0,2.05,side*3.68,1.22,2.65,.21);
 const h=block(g,roof,side*2.96,8.02,0,7.03,.38,8.95);h.rotation.z=-side*.576;
 }
 block(g,stone,2.8,8.84,-1.5,.92,2.2,.88);
 houseBounds.push({x,z,yaw,w:size*5.5,h:size*3.74});return g;
 }
 const farm=place(nodeS(28),13.7);house(farm.x,farm.z,1.9,Math.atan2(farm.tx,farm.tz),false);
 const pastureHouse=place(nodeS(23)-13,22);house(pastureHouse.x,pastureHouse.z,1.36,Math.atan2(pastureHouse.tx,pastureHouse.tz)+.25,false);
 for(const [s,d,size] of [[nodeS(20),-49,1.25],[nodeS(42),37,1.15],[nodeS(44),-65,1.3],[nodeS(51),45,1.4],[nodeS(60),-43,1.1],[nodeS(65),-53,1.2]]){const p=place(s,d);house(p.x,p.z,size,range(-1,1),true)}
 for(let i=0;i<12;i++){let p=place(range(40,routes[1].length-25),range(40,85)*(r()<.5?1:-1),routes[1]);if(nearest(p.x,p.z)?.d>16)house(p.x,p.z,range(.79,1.3),range(-2,2),true)}
 function cow(s,d){const p=place(s,d),g=new T.Group();g.position.set(p.x,ground(p.x,p.z),p.z);g.rotation.y=r()*6.28;props.add(g);oval(g,cream,0,1.45,0,.62,.7,1.2);for(let i=0;i<6;i++){let side=i%2?1:-1;oval(g,black,side*.49,1.45+range(-.21,.30),range(-.73,.73),.17,.30,.33)}oval(g,black,0,1.97,.99,.38,.45,.52);for(const a of [-.4,.4])for(const b of [-.7,.68])block(g,cream,a,.69,b,.21,1.2,.23);for(const a of [-1,1])oval(g,black,a*.39,2.23,1.04,.26,.1,.17)}
 for(let i=0;i<9;i++)cow(nodeS(17)+i*6.9,-17-r()*11);
 // Roadside rocks, lichens and roots.
 const rockGeo=new T.IcosahedronGeometry(1,1);for(let i=0;i<145;i++){
 const p=place(r()*main.length,(r()<.5?-1:1)*range(10.1,32));if(nearest(p.x,p.z)?.d<9)continue;
 const sc=range(.45,2.8),o=shape(props,rockGeo,rock,p.x,ground(p.x,p.z)-.15,p.z,1.6*sc,.78*sc,sc);o.rotation.set(range(-.4,.4),r()*6.28,range(-.4,.4));obstacles.push({x:p.x,z:p.z,r:sc});
 }
 for(const side of [-1,1]){const g=frame(1.5,side*10.8,main,true);const trunk=shape(g,new T.CylinderGeometry(.95,2.1,23,13),bark,0,10.5,0);trunk.rotation.z=side*.10;for(let i=0;i<6;i++){const a=i/6*6.28;rod(g,bark,[Math.cos(a)*2.8,-.3,Math.sin(a)*2.8],[0,2.8,0],.55,.76)}}
 function turnSign(s,off,dir){const g=frame(s,off,main,true);block(g,wood,0,1.1,0,.26,2.2,.24);
 const tex=canvasTexture(128,80,c=>{c.fillStyle='#503a21';c.fillRect(0,0,128,80);c.fillStyle='#9fef41';c.beginPath();const pts=[[13,29],[71,29],[61,6],[116,40],[61,73],[72,51],[13,51]];for(const [x,y] of pts)c.lineTo(dir>0?x:128-x,y);c.fill()});
 const panel=shape(g,new T.PlaneGeometry(2.65,1.5),mat(0xffffff,.8,{map:tex,side:T.DoubleSide}),0,2.35,0);panel.rotation.y=Math.PI;
 }
 turnSign(nodeS(24)-10,-9,1);turnSign(nodeS(24)-5,-9,1);turnSign(nodeS(37)-9,10,-1);
 // Rooted tree billboards, rendered in spatial batches, with textured close-up trunks.
 const entries=Array.from({length:12},()=>[]),loader=new T.TextureLoader();
 const treeImages=await Promise.all(entries.map((_,i)=>loader.loadAsync('./art/tree-'+i+'.webp')));
 function tree(x,z,height,kind,p){
 const y=ground(x,z,p),stretch=range(.83,1.17),yaw=range(0,Math.PI);
 entries[kind].push({x,z,y,h:height,w:height*2/3*stretch,yaw,shade:range(.89,1.28)});
 if(p&&p.d<21&&height>11){
 const trunk=shape(props,new T.CylinderGeometry(.014*height,.026*height,height*.38,8),bark,x,y+height*.18,z);
 obstacles.push({x,z,r:height*.022});}
 }
 for(let i=0;i<5050;i++){const x=range(-492,492),z=range(-489,489),p=nearest(x,z,-1,1);if(p&&p.d<width(p)+3.1)continue;
 const cluster=noise(x*.018+3,z*.015);if(!forest(p)&&cluster<.53)continue;
 if(p&&!forest(p)&&p.d<30&&r()<.85)continue;
 if(houseBounds.some(h=>(x-h.x)**2+(z-h.z)**2<(h.w+3)**2))continue;
 const pine=r()<(forest(p)?.74:.55);tree(x,z,range(10,26),pine?Math.floor(r()*5):5+Math.floor(r()*7),p);
 }
 for(let i=0;i<580;i++){
 const s=r()<.60?r()*forestEnd:main.length-range(0,main.length*.16),d=range(9.8,49)*(r()<.5?-1:1),p=place(s,d),near=nearest(p.x,p.z,-1,1);
 if(!near||near.d<width(near)+2.7||bridgeAt(near)&&near.d<14)continue;
 tree(p.x,p.z,range(10.5,23),r()<.72?Math.floor(r()*5):5+Math.floor(r()*7),near);
 }
 // Sunward verge trees throw patches of moving light and shade across the opening forest.
 for(const s of [-6,23,51,72,105,141,159,213,238,260,287,314,328,350]){
 const p=at(main,s),h=range(19,29),x=p.x-h*.53,z=p.z+h*.36,n=nearest(x,z);
 if(n&&n.d>width(n)+1)tree(x,z,h,r()<.55?5+Math.floor(r()*5):Math.floor(r()*5),n);
 }
 const orient=new T.Object3D(),treeBatches=[];
 // Project detailed foliage silhouettes onto the track and banks in world space.
 const coverage=768,shadowTex=canvasTexture(2048,2048,(c,w,h)=>{
 c.fillStyle='#ffffff';c.fillRect(0,0,w,h);
 const k=w/coverage;
 for(let type=0;type<entries.length;type++){
 const stamp=document.createElement('canvas');stamp.width=168;stamp.height=252;const sc=stamp.getContext('2d');
 sc.drawImage(treeImages[type].image,0,0,168,252);sc.globalCompositeOperation='source-in';sc.fillStyle='#333b56';sc.fillRect(0,0,168,252);
 for(const e of entries[type]){const tx=(e.x+coverage/2)*k,tz=(e.z+coverage/2)*k,dx=e.h*.78*k,dz=-e.h*.53*k,sw=e.w*.85*k;
 c.save();c.globalAlpha=.80;c.transform(sw*.56/168,sw*.83/168,-dx/252,-dz/252,tx+dx-sw*.28,tz+dz-sw*.415);c.drawImage(stamp,0,0);c.restore()}
 }});
 shadowTex.flipY=false;
 for(const surface of [dirt,field,wood,stone,...planks]){
 surface.onBeforeCompile=shader=>{shader.uniforms.valleyShade={value:shadowTex};
 shader.vertexShader='varying vec2 shadeUV;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n shadeUV=(modelMatrix*vec4(transformed,1.)).xz/768.+.5;');
 shader.fragmentShader='uniform sampler2D valleyShade;varying vec2 shadeUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=mix(vec3(1.),texture2D(valleyShade,shadeUV).rgb,.89);\n#include <opaque_fragment>')};
 }
 
 for(let i=0;i<12;i++){
 const tx=treeImages[i];tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=1;
 const tm=new T.MeshBasicMaterial({map:tx,alphaTest:.3,side:T.DoubleSide,color:0xffffff});
 const groups=new Map();for(const e of entries[i]){const k=Math.floor(e.x/150)+','+Math.floor(e.z/150);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e)}
 // Two intersecting foliage planes preserve the silhouette around bends.
 const treeGeo=geometry([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0,0,0,-.5,0,0,.5,0,1,.5,0,1,-.5],[0,1,2,0,2,3,4,5,6,4,6,7],[0,0,1,0,1,1,0,1,0,0,1,0,1,1,0,1]);
 const norm=treeGeo.attributes.normal;for(let j=0;j<norm.count;j++)norm.setXYZ(j,0,1,0);
 for(const batch of groups.values()){const mesh=new T.InstancedMesh(treeGeo,tm,batch.length);batch.forEach((e,k)=>{orient.position.set(e.x,e.y-.18,e.z);orient.rotation.set(0,e.yaw,0);orient.scale.set(e.w,e.h,e.w);orient.updateMatrix();mesh.setMatrixAt(k,orient.matrix);mesh.setColorAt(k,new T.Color().setScalar(e.shade))});mesh.castShadow=false;mesh.receiveShadow=false;mesh.computeBoundingSphere();treeBatches.push(mesh);scene.add(mesh)}
 }
 // Native grasses and wildflowers growing in the margins.
 const bpos=[],bcol=[],bind=[];for(let i=0;i<9500;i++){
 const s=r()*main.length,off=range(8.2,21)*(r()<.5?-1:1),p=place(s,off),near=nearest(p.x,p.z,-1,1);if(!near||near.d<width(near)+.8||bridgeAt(near))continue;
 const y=ground(p.x,p.z,near)-.12,h=range(.19,.74),flow=!forest(near)&&r()<.14;
 for(let j=0;j<4;j++){const a=r()*6.283,dx=Math.cos(a),dz=Math.sin(a),x=p.x+dx*.25,z=p.z+dz*.25,w=range(.019,.055),b=bpos.length/3,tip=h*range(.55,1.25);
 bpos.push(x-w*dz,y,z+w*dx,x+w*dz,y,z-w*dx,x+dx*.28,y+tip,z+dz*.28);bcol.push(.06,.14,.018,.09,.18,.024,.32,.44,.08);bind.push(b,b+1,b+2);
 if(flow&&j===0){const t=b+3;bpos.push(x-.12,y+tip-.05,z,x+.12,y+tip,z,x,y+tip+.19,z+.09);bcol.push(.22,.24,.89,.32,.37,.96,.74,.68,.99);bind.push(t,t+1,t+2)}
 }}
 shape(scene,geometry(bpos,bind,null,bcol),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})).castShadow=false;
 // Combine static scenery by material to keep draw calls low.
 props.updateMatrixWorld(true);const batches=new Map();
 props.traverse(m=>{if(!m.isMesh)return;const key=m.material.uuid+':'+Math.floor(m.matrixWorld.elements[12]/130)+':'+Math.floor(m.matrixWorld.elements[14]/130);if(!batches.has(key))batches.set(key,{m:m.material,p:[],n:[],u:[],i:[]});
 const b=batches.get(key),g=m.geometry,a=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,k=b.p.length/3,v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m.matrixWorld);
 for(let j=0;j<a.count;j++){v.fromBufferAttribute(a,j).applyMatrix4(m.matrixWorld);b.p.push(v.x,v.y,v.z);v.fromBufferAttribute(n,j).applyMatrix3(nm).normalize();b.n.push(v.x,v.y,v.z);b.u.push(u?u.getX(j):0,u?u.getY(j):0)}
 const ind=g.index;for(let j=0;j<(ind?ind.count:a.count);j++)b.i.push(k+(ind?ind.getX(j):j));
 });
 for(const b of batches.values()){const g=geometry(b.p,b.i,b.u);g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));shape(scene,g,b.m)}
 function update(x,y,z,cam){const fx=Math.round(x/2)*2,fz=Math.round(z/2)*2;sun.target.position.set(fx,y,fz);sun.position.copy(sun.target.position).addScaledVector(sunlight,89);sky.position.set(cam.x,cam.y,cam.z);for(const mesh of treeBatches){const c=mesh.boundingSphere.center;mesh.visible=Math.hypot(c.x-x,c.z-z)<225+mesh.boundingSphere.radius}}
 return {update,obstacles,houseBounds};
}
