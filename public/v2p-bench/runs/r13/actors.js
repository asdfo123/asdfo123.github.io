import * as T from '../../_shared/three.module.js';
import {mat,glow,canvasTexture,rod,shape,block,oval,geometry,ballGeo,cylGeo} from './materials.js';
import {place,main,nodeS,routes,at,rng,lerp} from './course.js';

export function makeKart(scene){
 const kart=new T.Group();scene.add(kart);const body=new T.Group();kart.add(body);
 const purple=mat(0x35368e,.28,{metalness:.30}),indigo=mat(0x24285f,.36,{metalness:.32}),chrome=mat(0xb8c8df,.23,{metalness:.7}),dark=mat(0x242333),tail=glow(0xfc312d);
 const paint=canvasTexture(256,256,(c,w,h)=>{c.fillStyle='#34398e';c.fillRect(0,0,w,h);for(let i=0;i<15;i++){c.strokeStyle=i%2?'#42459c':'#2b2c74';c.lineWidth=7;c.beginPath();c.moveTo(i*23-50,-5);c.bezierCurveTo(i*20+90,64,i*22-80,171,i*18+40,260);c.stroke()}},true);
 purple.map=paint;
 const ps=[],ix=[],uv=[],rings=[[-1.13,.71,.47,.77],[-.82,.91,.38,.88],[-.26,.86,.32,.89],[.41,.72,.34,.78],[.94,.62,.37,.72],[1.31,.43,.43,.60]];
 rings.forEach(([z,w,b,t],i)=>{const pts=[[-w*.78,b],[-w,b+.13],[-w*.92,t-.08],[-w*.60,t],[w*.60,t],[w*.92,t-.08],[w,b+.13],[w*.78,b]];pts.forEach(([x,y],j)=>{ps.push(x,y,z);uv.push(j/7,i/5);if(i){let a=(i-1)*8+j,b=(i-1)*8+(j+1)%8;ix.push(a,b,a+8,b,b+8,a+8)}})});for(let j=1;j<7;j++)ix.push(0,j,j+1,40,41+j,40+j);
 purple.side=T.DoubleSide;shape(body,geometry(ps,ix,uv),purple);
 block(body,indigo,0,.34,-.12,1.8,.15,1.98);block(body,chrome,0,.42,1.22,1.45,.11,.19);
 oval(body,indigo,0,.84,-.08,.59,.34,.66);oval(body,dark,0,1.01,-.30,.51,.36,.25);
 const hub=mat(0xc7d1e3,.24,{metalness:.62}),treadTexture=canvasTexture(256,128,c=>{
 c.fillStyle='#2b292a';c.fillRect(0,0,256,128);for(let j=0;j<24;j++)for(const side of [-1,1]){c.strokeStyle=j%2?'#17171a':'#1c1b1c';c.lineWidth=4;c.beginPath();c.moveTo(j*12,64+side*3);c.lineTo(j*12+6,64+side*38);c.lineTo(j*12+5,64+side*70);c.stroke()}},true);
 const tire=mat(0xffffff,.96,{map:treadTexture,bumpMap:treadTexture,bumpScale:.035}),sidewall=mat(0x242326,.9);
 const wheels=[],steerWheels=[];
 for(const side of [-1,1])for(const front of [false,true]){
 const a=new T.Group();a.position.set(side*(front?.86:.99),front?.36:.41,front?.81:-.72);kart.add(a);if(front)steerWheels.push(a);
 const w=new T.Group();a.add(w);wheels.push(w);
 const radius=front?.36:.425,thick=front?.34:.42;
 const t=shape(w,new T.CylinderGeometry(radius,radius,thick,32,1),[tire,sidewall,sidewall]);t.rotation.z=Math.PI*.5;
 const hubcap=shape(w,cylGeo,hub,side*(thick*.5+.016),0,0,.65*radius,.05,.65*radius);hubcap.rotation.z=Math.PI/2;
 for(let i=0;i<5;i++){const a=i*Math.PI*2/5;const b=block(w,indigo,side*(thick*.5+.046),Math.sin(a)*.14,Math.cos(a)*.14,.018,.10,.075);b.rotation.x=-a}
 const axle=shape(w,cylGeo,chrome,side*(thick*.5+.062),0,0,.07,.045,.07);axle.rotation.z=Math.PI/2;
 }
 // Tapered winglets with individually striped flight feathers.
 const wingMap=canvasTexture(256,128,c=>{const gr=c.createLinearGradient(0,0,0,128);gr.addColorStop(0,'#181c68');gr.addColorStop(.45,'#343caa');gr.addColorStop(.64,'#7584dd');gr.addColorStop(1,'#382768');c.fillStyle=gr;c.fillRect(0,0,256,128);for(let i=0;i<19;i++){c.fillStyle=['#e0dafd','#d54b79','#839cf2'][i%3];c.beginPath();c.moveTo(i*15,62);c.lineTo(i*15+6,52);c.lineTo(i*15+24,112);c.lineTo(i*15+21,120);c.fill()}});
 const featherMat=mat(0xffffff,.47,{map:wingMap,side:T.DoubleSide});
 for(const s of [-1,1]){
 rod(body,chrome,[s*.51,.76,-.7],[s*.56,1.19,-.78],.048);
 shape(body,geometry([s*.24,1.20,-.54,s*.66,1.19,-.43,s*1.32,1.00,-.91,s*.73,1.08,-.98,s*.24,1.14,-.87],[0,1,2,0,2,3,0,3,4],[0,1,.38,1,1,0,.45,.08,0,.2]),featherMat);
 block(body,tail,s*.61,.59,-1.136,.34,.105,.05);
 const pipe=shape(body,cylGeo,chrome,s*.53,.32,-1.15,.12,.42,.12);pipe.rotation.x=Math.PI/2;
 const hole=shape(body,cylGeo,dark,s*.53,.32,-1.37,.090,.01,.09);hole.rotation.x=Math.PI/2;
 }
 const plate=canvasTexture(192,56,c=>{c.fillStyle='#f2dff4';c.fillRect(0,0,192,56);c.strokeStyle='#694267';c.lineWidth=6;c.strokeRect(1,1,190,54);c.fillStyle='#45244c';c.font='bold 44px sans-serif';c.textAlign='center';c.fillText('pidgin',96,43)});
 const license=shape(body,new T.PlaneGeometry(.61,.18),mat(0xffffff,.8,{map:plate}),0,.46,-1.164);license.rotation.y=Math.PI;
 const plum=mat(0x936fa8,.9),lilac=mat(0xae8cbc,.88),wing=mat(0x775989),gold=mat(0xf5a52e),white=mat(0xfff8db),eye=mat(0x211a2b);
 const driver=new T.Group();body.add(driver);oval(driver,plum,0,1.13,.03,.43,.49,.39);oval(driver,lilac,0,1.53,.08,.34,.385,.32);
 for(let i=0;i<3;i++){const tuft=oval(driver,plum,(i-1)*.078,1.86+(i===1?.045:0),.012,.071,.17,.086);tuft.rotation.x=-.66;tuft.rotation.z=(i-1)*-.32}
 for(const s of [-1,1]){const a=oval(driver,wing,s*.355,1.15,.105,.13,.285,.205);a.rotation.x=-.45;oval(driver,white,s*.134,1.62,.338,.14,.15,.079);oval(driver,eye,s*.13,1.62,.410,.059,.075,.026);
 rod(body,chrome,[s*.22,.9,.61],[s*.22,1.17,.55],.04);}
 oval(driver,gold,0,1.46,.415,.146,.09,.19);
 const steering=shape(body,new T.TorusGeometry(.225,.029,8,24),dark,0,1.16,.54);steering.rotation.x=1.02;
 return {kart,body,driver,wheels,steerWheels};
}
export function makeMarshal(scene){
 const p=place(7.8,-2.65),g=new T.Group();scene.add(g);g.position.set(p.x,p.y+4.7,p.z);g.scale.setScalar(1.53);g.rotation.y=Math.atan2(p.tx,p.tz);
 const blue=mat(0x224fb2,.58),violet=mat(0x4a3195,.58),orange=mat(0xef9630),frame=mat(0x302c35,.58),rim=mat(0x9b6948);
 oval(g,blue,0,.61,0,.24,.28,.53);oval(g,blue,0,.72,-.32,.19,.23,.24);oval(g,orange,0,.69,-.54,.12,.065,.17);
 const wings=[];for(const s of [-1,1]){
 const pivot=new T.Group();g.add(pivot);pivot.position.set(s*.12,.73,0);wings.push(pivot);
 const ps=[0,0,-.19,s*.85,.31,-.30,s*1.82,.48,-.18,s*2.18,.48,.08,s*1.65,.25,.43,s*.85,.07,.44,0,-.10,.21];const wm=mat(0x394baf,.66,{side:T.DoubleSide});shape(pivot,geometry(ps,[0,1,6,1,5,6,1,2,5,2,4,5,2,3,4]),wm);
 for(let i=0;i<10;i++){const x=.45+i*.166,len=.54+.28*Math.sin(i/10*Math.PI),o=oval(pivot,i<4?blue:violet,s*x,.13+x*.14,.18,len*.30,.050,len*.63);o.rotation.y=s*(.28+i*.065)}
 rod(g,orange,[s*.075,.42,0],[s*.09,.28,0],.035);
 }
 block(g,frame,0,-.075,0,.64,.67,.48);block(g,rim,0,.25,0,.68,.09,.52);
 const lampMat=new T.MeshStandardMaterial({color:0xff201a,emissive:0xff0800,emissiveIntensity:2});
 oval(g,frame,0,-.07,-.247,.245,.24,.04);oval(g,lampMat,0,-.07,-.287,.161,.165,.037);
 const glowMap=canvasTexture(64,64,c=>{let a=c.createRadialGradient(32,32,1,32,32,32);a.addColorStop(0,'rgba(255,255,255,.75)');a.addColorStop(.27,'rgba(255,255,255,.30)');a.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=a;c.fillRect(0,0,64,64)});
 const flare=new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xff140c,blending:T.AdditiveBlending,depthWrite:false}));g.add(flare);flare.position.set(0,-.07,-.34);flare.scale.setScalar(.91);
 return (t,phase)=>{g.visible=t<5;if(!g.visible)return;g.position.y=p.y+4.7+.09*Math.sin(t*5)+Math.max(0,t-2.45)*2.8;for(let i=0;i<2;i++)wings[i].rotation.z=(i?1:-1)*Math.sin(t*7)*.19;
 const color=phase===0?0xff1711:phase===1?0xffa415:0x2cff55;lampMat.emissive.setHex(color);lampMat.color.setHex(color);flare.material.color.setHex(color)};
}
export function makeItems(scene){
 const items=[],yellow=mat(0xf4ca23,.68),skin=mat(0xffe660,.76,{side:T.DoubleSide}),brown=mat(0x705226),blue=mat(0x164ccc,.28,{metalness:.3}),cap=mat(0x18378e),r=rng(6511);
 const icon=canvasTexture(96,128,c=>{c.fillStyle='#71eaff';c.beginPath();c.moveTo(52,8);c.bezierCurveTo(55,38,83,48,78,78);c.bezierCurveTo(70,122,24,117,18,83);c.bezierCurveTo(12,65,32,39,39,28);c.lineTo(39,48);c.closePath();c.fill();c.fillStyle='#1957ba';c.beginPath();c.ellipse(49,82,18,22,.2,0,6.3);c.fill()});
 const decal=new T.MeshBasicMaterial({map:icon,transparent:true,side:T.DoubleSide,depthWrite:false});
 function add(type,s,d,route=main){const p=place(s,d,route),o=new T.Group();scene.add(o);o.position.set(p.x,p.y+.23,p.z);
 if(type==='nitro'){
 const gem=shape(o,new T.CylinderGeometry(.39,.36,.91,8),blue,0,.71,0);gem.rotation.z=-.18;
 shape(o,new T.CylinderGeometry(.22,.33,.17,8),cap,.094,1.21,0);for(const k of [-1,1]){const m=shape(o,new T.PlaneGeometry(.48,.64),decal,0,.73,k*.367);m.rotation.z=-.18}
 }else{
 shape(o,new T.ConeGeometry(.25,.91,9),yellow,0,.50,0);rod(o,brown,[0,.89,0],[.025,1.02,.02],.045,.033);
 for(let j=0;j<4;j++){const petal=new T.Group();o.add(petal);petal.rotation.y=j*1.57+.25*r();shape(petal,geometry([0,.45,0,-.17,.16,.26,.18,.14,.25,-.24,.055,.54,.20,.065,.53,0,.17,.94],[0,1,2,1,3,2,3,4,2,3,5,4]),skin)}
 }
 o.rotation.y=r()*6.28;items.push({type,s,d,route:route.id,o,x:p.x,z:p.z,y:o.position.y,cd:0,phase:r()*6.3});
 }
 for(const [s,offsets] of [[nodeS(3)+15,[-4.7,0,4.7]],[nodeS(15),[-2.3,4.3]],[nodeS(24)+5,[-3.4,2.8]],[nodeS(29)-3,[1.4]],[nodeS(39)+6,[4]],[nodeS(49)+7,[-3,1.6]],[nodeS(61),[-4,0,4]],[nodeS(72),[-3,3]]])for(const d of offsets)add('nitro',s,d);
 for(const [s,offsets] of [[nodeS(10)+21,[4.8]],[nodeS(17)-14,[-4.4,4.1]],[nodeS(17)-5,[-2.3,3.4]],[nodeS(24)+3,[4.9]],[nodeS(28),[1.0,-4.4]],[nodeS(40)+3,[-2.3,4.8]],[nodeS(42),[-.5]],[nodeS(58),[-3.8,2.7]],[nodeS(69),[-1,4.1]]])for(const d of offsets)add('banana',s,d);
 for(const route of routes.slice(1))for(let s=42;s<route.length-8;s+=48)add(r()<.55?'nitro':'banana',s,lerp(-4,4,r()),route);
 return items;
}
