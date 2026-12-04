import * as T from '../../_shared/three.module.js';
import {TAU,clamp,canvas,texture,surface,basic,lit,mesh,group,box,oval,rod,loft,flatten,glowMap} from './art.js';
export function createWeapon(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.035,9),rig=group(scene),gun=group(rig),pump=group(rig),blade=group(scene);
 const m={steel:surface('steel',[102,106,117],.76),dark:surface('iron',[55,58,63],.63),black:surface('grip',[40,33,34],.24),bronze:surface('brass',[146,96,60],.72),edge:lit(0xb2a497,.81,.32),armor:surface('iron',[77,81,79],.55),leather:surface('grip',[76,52,43],.1),glow:basic(0xff8133),cool:basic(0x7ce4d3),bore:lit(0x161318,.2,.85),red:lit(0x922e19,.50),ivory:lit(0xd0bea0,.25)};
 const envLight=new T.HemisphereLight(0xf6e6dc,0x786066,1.50);scene.add(envLight);const key=new T.DirectionalLight(0xffc491,2.8);key.position.set(-2.4,3,-1.7);scene.add(key);const fill=new T.DirectionalLight(0x9bbbd3,1.9);fill.position.set(.6,1.5,2);scene.add(fill);
 // A longitudinal eight-sided forging with chamfered shoulders.
 function housing(p,mat,profile){let positions=[],uv=[],indices=[];for(let j=0;j<profile.length;j++){let [z,x,y,w,h,b]=profile[j];let points=[[-w/2+b,-h/2],[w/2-b,-h/2],[w/2,-h/2+b],[w/2,h/2-b],[w/2-b,h/2],[-w/2+b,h/2],[-w/2,h/2-b],[-w/2,-h/2+b]];for(let i=0;i<8;i++){positions.push(x+points[i][0],y+points[i][1],z);uv.push(i/3,j*.5)}}
 for(let j=0;j<profile.length-1;j++)for(let i=0;i<8;i++){let a=j*8+i,b=j*8+(i+1)%8;indices.push(a,b,a+8,a+8,b,b+8)}let end=(profile.length-1)*8;for(let i=1;i<7;i++)indices.push(0,i+1,i,end,end+i,end+i+1);
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g=g.toNonIndexed();g.computeVertexNormals();return mesh(p,g,mat)}
 const axis=(p,mat,x,y,z1,z2,r1,r2=r1,n=16)=>rod(p,mat,[x,y,z1],[x,y,z2],r1,r2,n);
 function hoop(p,mat,x,y,z,r,th){return mesh(p,new T.TorusGeometry(r,th,7,24),mat,x,y,z)}
 function bolt(p,x,y,z,side=false){let o=side?rod(p,m.edge,[x-.006,y,z],[x+.006,y,z],.016,.016,8):rod(p,m.edge,[x,y-.004,z],[x,y+.004,z],.015,.015,8);if(side){let q=box(p,m.bore,x-.007,y,z,.003,.005,.025);q.rotation.x=.7}else{let q=box(p,m.bore,x,y+.005,z,.004,.002,.021);q.rotation.y=.7}return o}
 // Two full-length barrels, recessed bores, heat jackets and breech rings.
 for(let side of [-1,1]){let x=side*.084;
  axis(gun,m.steel,x,.006,-1.37,-.42,.073,.087);axis(gun,m.black,x,.006,-1.386,-1.365,.061,.061);hoop(gun,m.edge,x,.006,-1.383,.067,.007);
  for(let z of [-1.32,-1.22,-1.065,-.84,-.63,-.53]){axis(gun,m.dark,x,.006,z-.019,z+.019,.082,.083);hoop(gun,m.bronze,x,.006,z-.021,.078,.005)}
  for(let i=0;i<4;i++)axis(gun,m.steel,x+(i%2?.046:-.046),.067,-1.21+i*.14,-1.097+i*.14,.010);
  axis(gun,m.bronze,x,-.036,-.72,-.31,.079,.092,16);for(let i=0;i<7;i++)hoop(gun,m.dark,x,-.036,-.708+i*.051,.081,.008);
 }
 housing(gun,m.dark,[[-1.306,0,-.023,.332,.164,.039],[-1.248,0,-.016,.355,.181,.044],[-1.189,0,-.012,.343,.17,.039]]);
 for(let s of [-1,1]){box(gun,m.bronze,s*.143,.054,-1.244,.027,.026,.117);box(gun,m.cool,s*.122,.092,-1.215,.020,.013,.044)}
 box(gun,m.bore,0,.083,-1.249,.054,.032,.079);box(gun,m.cool,0,.113,-1.243,.013,.024,.024);
 axis(gun,m.black,0,-.124,-1.188,-.24,.079,.087,12);axis(gun,m.bronze,0,-.124,-1.22,-1.14,.066,.092,12);
 housing(pump,m.black,[[-1.04,0,-.107,.233,.146,.038],[-.99,0,-.128,.288,.19,.044],[-.68,0,-.134,.3,.211,.054],[-.61,0,-.116,.24,.167,.04]]);
 for(let i=0;i<7;i++){let z=-.985+i*.048;housing(pump,i%3?m.dark:m.bronze,[[z,0,-.132,.297,.199,.047],[z+.019,0,-.132,.297,.199,.047]])}
 // Back half: sloped receiver, ejection port, rails, safety and engraved maker's panel.
 housing(gun,m.dark,[[-.61,0,-.025,.312,.224,.039],[-.502,0,-.014,.393,.269,.062],[-.08,0,-.010,.409,.31,.062],[.124,0,-.025,.355,.279,.054],[.29,0,-.094,.294,.239,.044]]);
 housing(gun,m.steel,[[-.58,0,.067,.31,.093,.022],[-.469,0,.071,.371,.13,.038],[-.124,0,.086,.380,.145,.038],[.059,0,.080,.331,.134,.029]]);
 for(let s of [-1,1]){
  box(gun,m.bronze,s*.172,.104,-.298,.028,.031,.297);
  box(gun,m.dark,s*.135,.143,-.27,.028,.022,.311);
  for(let i=0;i<6;i++){let z=-.467+i*.067;box(gun,m.bore,s*.194,.03,z,.018,.073,.047);let o=box(gun,m.glow,s*.205,.033,z,.007,.052,.017);o.rotation.x=-.40}
  bolt(gun,s*.201,-.049,-.47,true);bolt(gun,s*.205,-.049,-.13,true);bolt(gun,s*.130,.154,-.410);bolt(gun,s*.13,.155,-.148);
 }
 // Captive bolts, worn rail edges and an inset serial plate break up broad receiver faces.
 for(let s of [-1,1])for(let z of [-.446,-.230,-.093]){bolt(gun,s*.149,.141,z);let nick=box(gun,m.edge,s*.179,.108,z,.008,.004,.037);nick.rotation.y=-.22}
 box(gun,m.bore,0,.154,-.29,.115,.012,.261);box(gun,m.bronze,0,.16,-.33,.078,.012,.14);for(let i=0;i<7;i++)box(gun,m.dark,0,.166,-.449+i*.032,.105,.009,.010);
 for(let s of [-1,1]){box(gun,m.dark,s*.083,.162,-.080,.043,.086,.058);box(gun,m.cool,s*.084,.197,-.047,.024,.014,.009)}
 housing(gun,m.black,[[.087,0,-.13,.256,.159,.039],[.283,0,-.203,.215,.188,.044],[.484,0,-.243,.215,.224,.054]]);
 for(let i=0;i<5;i++){let z=.165+i*.055;box(gun,m.dark,0,-.207-i*.018,z,.222,.138,.025)}
 const label=canvas(512,128),ctx=label.getContext('2d');ctx.fillStyle='#4e4946';ctx.fillRect(0,0,512,128);ctx.fillStyle='#dfc5a1';ctx.font='900 61px sans-serif';ctx.fillText('CINDER // 12',14,72);ctx.font='bold 23px monospace';ctx.fillText('B R E A C H   S Y S T E M',16,108);for(let i=0;i<8;i++){ctx.fillStyle=i%2?'#a87349':'#282a2b';ctx.fillRect(451+i*7,7,7,114)}
 const labMat=new T.MeshStandardMaterial({map:texture(label),roughness:.66});let lab=mesh(gun,new T.PlaneGeometry(.295,.074),labMat,-.205,-.056,-.29);lab.rotation.y=-Math.PI/2;
 let topLabel=mesh(gun,new T.PlaneGeometry(.168,.047),labMat,0,.154,-.027);topLabel.rotation.x=-Math.PI/2;
 // Left gauntlet cups the pump. Segmented fingers curl around the stock.
 const hand=group(pump,-.13,-.216,-.760);
 let palm=oval(hand,m.leather,0,-.019,0,.125,.108,.155);palm.rotation.z=-.38;
 for(let i=0;i<4;i++){let z=-.088+i*.061;rod(hand,m.leather,[-.015,-.066,z],[-.082,.064,z],.053,.047,9);rod(hand,m.armor,[-.082,.056,z],[-.07,.135,z+.008],.052,.043,8);rod(hand,m.black,[-.070,.131,z+.009],[-.017,.156,z+.015],.044,.032,8);box(hand,m.bronze,-.113,.074,z,.012,.040,.032)}
 rod(hand,m.leather,[.019,-.043,.091],[.127,.014,.118],.065,.049,9);
 const arm=group(pump,-.15,-.285,-.71);arm.rotation.set(-.96,.12,-.17);
 loft(arm,m.leather,[[0,-.62,0,.158,.17],[0,-.40,.014,.151,.155],[0,-.21,0,.110,.115],[0,.035,0,.094,.115]],11);
 loft(arm,m.armor,[[0,-.58,0,.166,.184],[0,-.465,-.01,.185,.20],[0,-.26,0,.151,.178],[0,-.167,0,.13,.125]],9,.2,false);
 for(let i=0;i<3;i++)loft(arm,i===1?m.bronze:m.dark,[[0,-.51+i*.084,0,.177-i*.009,.19-i*.007],[0,-.485+i*.084,0,.18-i*.009,.193-i*.007]],9,.2,false);
 oval(gun,m.leather,.125,-.199,.090,.151,.157,.169);let right=oval(gun,m.armor,.197,-.221,.167,.15,.173,.219);right.rotation.z=.35;
 for(let i=0;i<3;i++)box(gun,m.steel,.13-i*.047,-.129,.209,.039,.041,.094);
 flatten(gun);flatten(pump);
 // Retractable execution blade and left forearm.
 blade.scale.setScalar(.77);
 let cuff=loft(blade,m.armor,[[0,-.55,0,.19,.22],[0,-.32,0,.218,.19],[0,-.06,0,.161,.157],[0,.04,0,.145,.14]],9,0,false);
 for(let j=0;j<3;j++)loft(blade,m.dark,[[0,-.46+j*.13,0,.207-j*.012,.218-j*.018],[0,-.42+j*.13,0,.211-j*.012,.22-j*.018]],9,0,false);
 loft(blade,m.steel,[[0,-.02,.035,.139,.058],[.035,.15,.042,.141,.049],[.093,.46,.036,.093,.037],[.154,.84,.014,.049,.021],[.170,1.05,-.015,.003,.004]],4,0,false);
 rod(blade,m.glow,[.03,.065,.098],[.157,.81,.032],.015,.003,5);flatten(blade);
 const casingGeo=new T.CylinderGeometry(.013,.013,.059,9),casings=[];let lastKick=0,previousTime=0;
 for(let i=0;i<3;i++){let o=mesh(scene,casingGeo,m.bronze);o.visible=false;casings.push({o,age:2})}
 const flash=new T.Sprite(new T.SpriteMaterial({map:glowMap(),color:0xffb547,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));flash.position.set(0,.035,-1.48);rig.add(flash);
 const flashLight=new T.PointLight(0xff9939,0,4);flashLight.position.set(-.15,.18,-.99);rig.add(flashLight);
 rig.scale.setScalar(.85);
 return {scene,camera,setEnvironment(t){scene.environment=t;scene.environmentIntensity=.8},update({time,bob,speed,kick,swayX,swayY,melee,reload,aspect,dash}){
  camera.aspect=aspect;camera.updateProjectionMatrix();
  if(time<previousTime)for(let shell of casings){shell.o.visible=false;shell.age=2}
  previousTime=time;
  if(kick>.95&&lastKick<.7){const shell=casings.reduce((a,b)=>a.age>b.age?a:b);shell.born=time;shell.age=0;shell.side=.8+.16*Math.sin(time*13);shell.o.visible=true}
  lastKick=kick;
  for(let shell of casings){if(!shell.o.visible)continue;shell.age=Math.max(0,time-shell.born);let t=shell.age;shell.o.position.set(.30+t*1.31*shell.side,-.15+t*.83-t*t*2.67,-.91+t*.33);shell.o.rotation.set(t*9.8,t*11.4,1.38+t*5.8);if(t>.79||t<0)shell.o.visible=false}
  const narrow=Math.min(1,aspect/1.63);
  rig.position.set(.448*narrow+Math.sin(bob*.5)*.011*speed+swayX,-.302+Math.cos(bob)*.010*speed+swayY-kick*.019-.119*Math.sin(Math.PI*reload)-melee*.28,-.592+kick*.158+dash*.045);
  rig.rotation.set(.045+kick*.155+Math.cos(bob)*.007*speed-.28*Math.sin(Math.PI*reload),.154*narrow-swayX*.9,-.045-.19*Math.sin(Math.PI*reload)-kick*.037+melee*.47);
  pump.position.z=.146*Math.sin(clamp((.88-kick)/.85,0,1)*Math.PI)*Math.min(kick*4,1);flash.visible=kick>.69;flash.material.opacity=clamp((kick-.68)*3.6,0,1);flash.scale.set(.90*kick,1.03*kick,1);flash.material.rotation=time*17;flashLight.intensity=kick>.68?4.2*kick:0;
  blade.visible=melee>.001;blade.position.set(-.76+melee*.42,-.69+melee*.23,-.54-melee*.37);blade.rotation.set(-.46,melee*.58,-1.18+melee*1.56)
 }}
}
