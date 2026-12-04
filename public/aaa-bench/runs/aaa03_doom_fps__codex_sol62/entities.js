import * as T from '../../_shared/three.module.js';
import {box,plate,mesh,rock,sphere,tube,between,beam,batch,glowSprite,contactShadow,canvasTexture,actorPalette,compactLighting} from './art.js';

let palette;
function getPalette(m){
  return palette??=actorPalette([m.black,m.rust,m.shoulder,m.bone,m.skin,m.tendon,m.ironRed,m.gunBlack,m.gunSteel,m.gunWarm,m.gunGrip,m.glove,m.steelFace,m.recess,m.brass]);
}

function joint(parent,x=0,y=0,z=0){
  const group=new T.Group();
  group.position.set(x,y,z);parent.add(group);
  return group;
}
const neutralColor=new T.Color(0x000000);

function mark(parent,text,x,y,z,width,orientation){
  const c=document.createElement('canvas');c.width=256;c.height=64;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#cbbda5';ctx.fillRect(1,1,254,62);
  ctx.fillStyle='#655745';ctx.fillRect(4,4,248,56);
  ctx.fillStyle='#f1cc91';ctx.font='bold 35px monospace';ctx.fillText(text,15,43);
  ctx.fillRect(182,14,37,3);ctx.fillRect(182,22,52,4);ctx.fillRect(182,32,42,4);ctx.fillRect(182,42,30,4);
  const label=mesh(parent,new T.PlaneGeometry(width,width*.25),new T.MeshBasicMaterial({map:canvasTexture(c,true),transparent:true}),x,y,z);
  label.rotation.set(...orientation);
}

function profile(parent,mat,path,depth,x,y,z,rotate=0){
  const shape=new T.Shape();
  path.forEach(([a,b],i)=>i?shape.lineTo(a,b):shape.moveTo(a,b));
  shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,bevelThickness:.012,bevelSize:.012,steps:1});
  geo.translate(0,0,-depth*.5);
  const part=mesh(parent,geo,mat,x,y,z);
  part.rotation.y=rotate;
  return part;
}

function flashMap(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d');
  const rays=[8,32,14,55,8,20,8,62,19,37,9,25,14,60,13,38,8,20,11,53];
  ctx.beginPath();
  for(let i=0;i<rays.length;i++){
    const p=i/rays.length*Math.PI*2;
    ctx.lineTo(64+Math.cos(p)*rays[i],64+Math.sin(p)*rays[i]);
  }
  ctx.closePath();
  const hot=ctx.createRadialGradient(64,64,0,64,64,67);
  hot.addColorStop(0,'#fffdf1');
  hot.addColorStop(.14,'#fff7b3');hot.addColorStop(.39,'#ffb353');hot.addColorStop(.75,'#ff7716a1');hot.addColorStop(1,'#ff6c1000');
  ctx.fillStyle=hot;ctx.fill();
  return canvasTexture(c,true);
}

function gauntlet(parent,m,handed=1){
  const forearm=plate(parent,m.glove,0,-.13,.12,.251,.21,.49,.048);
  forearm.rotation.x=-.11;
  plate(parent,m.gunGrip,0,-.125,.22,.248,.185,.25,.034);
  plate(parent,m.shoulder,0,-.036,.218,.249,.079,.304,.035);
  plate(parent,m.gunSteel,0,-.031,.322,.228,.057,.069,.015);
  box(parent,m.black,0,.008,.249,.139,.016,.092);
  box(parent,m.cyan,0,.018,.264,.085,.009,.027);
  sphere(parent,m.glove,0,-.065,-.086,.127,.091,.126);
  plate(parent,m.gunBlack,0,-.002,-.094,.192,.068,.144,.026);
  for(let f=0;f<4;f++){
    const x=f*.046-.069;
    const knuckle=plate(parent,m.shoulder,x,.022,-.145,.039,.044,.086,.012);
    knuckle.rotation.x=.24;
    between(parent,m.glove,[x,.004,-.145],[x,-.042,-.213-.012*(f%2)],.023,.022,8);
    between(parent,m.gunGrip,[x,-.043,-.212],[x,-.089,-.192],.022,.019,8);
  }
  between(parent,m.glove,[handed*.085,-.041,-.022],[handed*.149,-.050,-.07],.045,.043);
  between(parent,m.gunGrip,[handed*.144,-.048,-.07],[handed*.154,-.003,-.149],.042,.031);
  for(const s of [-1,1]){
    plate(parent,m.gunWarm,s*.097,-.041,.218,.035,.038,.20,.012);
    between(parent,m.black,[s*.109,-.09,.01],[s*.112,-.099,.35],.017,.019);
    for(let i=0;i<3;i++) box(parent,m.gunSteel,s*.092,-.033,.19+i*.06,.025,.01,.016);
  }
}

export function createWeapon(scene,m,tex){
  const root=joint(scene,.345,-.285,-.65), chassis=joint(root);
  const receiver=joint(chassis,0,0,.015);
  const shellPath=[[-.47,-.105],[-.55,-.024],[-.43,.086],[-.23,.132],[.10,.134],[.23,.061],[.22,-.068],[.12,-.139],[-.28,-.141]];
  profile(receiver,m.gunBlack,shellPath,.267,0,0,0,-Math.PI/2);
  profile(receiver,m.gunSteel,shellPath.map(([a,b])=>[a*.91,b*.85]),.028,-.152,.008,0,-Math.PI/2);
  profile(receiver,m.gunSteel,shellPath.map(([a,b])=>[a*.91,b*.85]),.033,.152,.008,0,-Math.PI/2);
  plate(receiver,m.gunSteel,0,.063,.214,.251,.127,.112,.037);
  plate(receiver,m.black,0,.066,.281,.176,.083,.043,.016);
  plate(receiver,m.gunGrip,0,-.084,.197,.206,.099,.177,.022);
  plate(receiver,m.gunWarm,0,-.036,.262,.226,.058,.099,.024);
  plate(receiver,m.recess,0,-.085,.292,.140,.037,.04,.008);
  const upper=plate(receiver,m.gunSteel,0,.121,-.104,.224,.081,.529,.024);
  upper.rotation.x=-.019;
  box(receiver,m.black,0,.172,-.134,.105,.022,.368);
  plate(receiver,m.gunBlack,0,.146,.127,.251,.071,.20,.02);
  for(const s of [-1,1]){
    const side=plate(receiver,m.gunWarm,s*.171,.020,-.109,.050,.104,.339,.013);
    side.rotation.x=-.05;
    plate(receiver,m.gunGrip,s*.177,-.043,-.151,.065,.065,.487,.024);
    plate(receiver,m.gunBlack,s*.176,.062,.086,.061,.085,.180,.020);
    plate(receiver,m.black,s*.194,.027,-.096,.011,.074,.253,.008);
    for(let i=0;i<7;i++){
      const vent=plate(receiver,m.brass,s*.201,.025,-.217+i*.041,.014,.059,.017,.004);
      vent.rotation.x=-.30;
      box(receiver,m.gunSteel,s*.200,-.109,-.248+i*.061,.017,.032,.023);
    }
    for(const z of [-.339,.162]){
      const cap=tube(receiver,m.gunWarm,s*.197,.020,z,.039,.039,.026,10);cap.rotation.z=Math.PI/2;
      const hex=tube(receiver,m.gunBlack,s*.213,.020,z,.018,.018,.007,6);hex.rotation.z=Math.PI/2;
    }
    beam(receiver,m.steelFace,[s*.092,.168,-.365],[s*.092,.164,.084],.023,.044);
    beam(receiver,m.gunWarm,[s*.140,-.117,-.36],[s*.144,-.117,.096],.030,.047);
  }
  for(let i=0;i<6;i++){
    box(receiver,m.gunSteel,0,.176,-.337+i*.046,.128,.023,.019);
    box(receiver,m.recess,0,.189,-.338+i*.046,.067,.006,.016);
  }
  for(let i=0;i<3;i++) box(receiver,m.amber,-.041+i*.041,.145,.172,.019,.015,.026);
  plate(receiver,m.black,0,.179,-.328,.080,.088,.064,.013);
  plate(receiver,m.ice,0,.222,-.331,.024,.015,.033,.005);
  mark(receiver,'VX–12',-.214,.032,.101,.15,[0,-Math.PI/2,0]);
  mark(receiver,'CINDER',0,.185,.101,.168,[-Math.PI/2,0,0]);

  const barrels=joint(chassis,0,.003,-.398);
  for(const s of [-1,1]){
    between(barrels,m.gunBlack,[s*.086,.027,-.02],[s*.086,.027,-.69],.072,.065,12);
    between(barrels,m.gunSteel,[s*.086,.028,-.15],[s*.086,.028,-.62],.068,.066,12);
    between(barrels,m.black,[s*.086,.028,-.62],[s*.086,.028,-.72],.078,.075,12);
    between(barrels,m.gunSteel,[s*.086,.029,-.685],[s*.086,.029,-.711],.080,.082,12);
    const hole=tube(barrels,m.recess,s*.086,.027,-.727,.052,.051,.027,12);hole.rotation.x=Math.PI/2;
    for(let i=0;i<4;i++){
      const brace=tube(barrels,i%2?m.gunWarm:m.gunGrip,s*.086,.028,-.22-i*.09,.073,.074,.031,12);
      brace.rotation.x=Math.PI/2;
    }
  }
  plate(barrels,m.gunSteel,0,.009,-.247,.246,.157,.173,.029);
  plate(barrels,m.gunWarm,0,-.074,-.202,.217,.080,.315,.024);
  plate(barrels,m.gunGrip,0,-.102,-.269,.226,.070,.285,.023);
  for(let i=0;i<5;i++) box(barrels,m.gunBlack,0,-.13,-.138-i*.048,.205,.045,.023);
  plate(barrels,m.gunSteel,0,.053,-.559,.267,.158,.082,.029);
  plate(barrels,m.black,0,.142,-.569,.120,.062,.089,.013);
  plate(barrels,m.amber,0,.171,-.567,.031,.013,.037,.006);
  const grip=plate(chassis,m.gunGrip,0,-.193,.095,.140,.258,.121,.021);grip.rotation.x=-.26;
  profile(chassis,m.gunBlack,[[-.174,-.13],[-.186,-.215],[-.14,-.262],[-.045,-.278],[.03,-.191],[.028,-.14],[-.02,-.153],[-.039,-.212],[-.089,-.235],[-.147,-.218],[-.144,-.147]],.055,0,0,0,-Math.PI/2);
  const trigger=plate(chassis,m.gunWarm,0,-.184,-.071,.032,.089,.034,.008);trigger.rotation.x=.32;
  const right=joint(chassis,.035,-.195,.118);
  right.rotation.set(-.15,-.24,-.3);gauntlet(right,m,1);
  const left=joint(chassis,-.104,-.153,-.64);
  left.rotation.set(.41,.28,-.64);gauntlet(left,m,-1);
  const strike=joint(scene,.40,-.38,-.74);
  const fist=joint(strike);
  fist.rotation.set(-.29,.08,-.32);fist.scale.setScalar(1.21);gauntlet(fist,m,1);
  profile(fist,m.gunSteel,[[-.67,-.02],[-.53,.074],[-.24,.079],[-.17,.018],[-.30,-.025]],.088,-.02,.038,-.13,-Math.PI/2);
  profile(fist,m.cyan,[[-.665,-.02],[-.53,.059],[-.26,.048],[-.44,.015]],.010,-.071,.039,-.134,-Math.PI/2);
  const paint=getPalette(m);
  for(const rigid of [receiver,barrels,right,left,fist]) batch(rigid,paint);
  chassis.remove(receiver,barrels,right,left);
  batch(chassis,paint);
  chassis.add(receiver,barrels,right,left);

  const tip=joint(root,0,.045,-1.17);
  const flash=glowSprite(tip,flashMap(),0xffffff,0,0,0,.85,.82,0);
  const flare=glowSprite(tip,tex,0xff9c44,0,.005,.035,1.36,.94,0);
  const jet=glowSprite(strike,tex,0x63e7ff,-.025,.08,-.62,1.28,.82,0);
  const key=new T.DirectionalLight(0xe2f2ff,3.0);
  key.position.set(-1.37,1.77,.49);scene.add(key,new T.HemisphereLight(0xb3d5e9,0x6c6451,2.24));
  const side=new T.DirectionalLight(0xf5ae66,2.94);
  side.position.set(1.85,.23,-.9);scene.add(side);
  const moment=new T.PointLight(0xffad52,0,4,1.8);
  moment.position.set(.19,-.12,-1.34);scene.add(moment);
  return {
    update(time,{speed,strafe,recoil,action,dash,pitch,damage,slug,swap,fall}){
      const swing=Math.sin(time*14)*Math.min(1,speed/7);
      const sway=Math.cos(time*7)*Math.min(1,speed/8);
      const hand=Math.sin(action*Math.PI);
      root.position.set(.327+sway*.024-strafe*.031+hand*.20,-.287+Math.abs(swing)*.016+dash*.029+pitch*.028-hand*.42-fall*.39,-.66+recoil*.170+hand*.18+fall*.15);
      root.scale.setScalar(.92);
      root.rotation.set(.01+recoil*.199+damage*.055-hand*.48+fall*.24,.16+strafe*.054+sway*.020+recoil*.047,-.095+strafe*.067+dash*.17+swing*.016+fall*.48);
      const cycle=Math.max(0,Math.sin((1-recoil)*Math.PI*1.35))*(recoil>.06?1:0);
      barrels.rotation.x=-cycle*.175;
      left.rotation.x=.41-cycle*.175;
      left.position.y=-.153+cycle*.039;
      flash.material.opacity=Math.max(0,(recoil-.57)*2.8);
      flare.material.opacity=Math.max(0,(recoil-.4)*1.45);
      flash.material.rotation=swap*2.79;
      flash.scale.set(slug?1.06:.78,slug?1.07:.77,1);
      moment.intensity=recoil>0.40?recoil*11:0;
      strike.visible=action>0.01;
      strike.position.set(.31-hand*.20,-.54+hand*.37,-.64-hand*.43);
      strike.rotation.set(hand*-.24,hand*.06,hand*.48-.27);
      jet.material.opacity=Math.max(0,hand-.38)*1.21;
    }
  };
}

const stats={
  husk:{name:'HUSK',hp:48,height:2.23,radius:.48,speed:3.75},
  lancer:{name:'LANCER',hp:62,height:2.47,radius:.53,speed:2.73},
  warden:{name:'VAULT WARDEN',hp:245,height:3.48,radius:1.04,speed:2.54}
};

function leg(group,m,s,large){
  sphere(group,m.tendon,0,-.14,.016,.137,.31,.14);
  const thigh=plate(group,m.shoulder,s*.019,-.222,.057,.223,.351,.159,.058);
  thigh.rotation.z=s*.15;
  sphere(group,m.black,0,-.443,.06,.124,.125,.133);
  plate(group,m.gunSteel,0,-.463,.125,.22,.169,.169,.054);
  between(group,m.skin,[0,-.48,.02],[s*.031,-.77,-.03],.105,.079);
  const shin=plate(group,m.rust,s*.024,-.607,.081,.158,.216,.137,.039);
  shin.rotation.z=s*.12;
  plate(group,m.black,s*.029,-.784,.073,large?.293:.218,.158,.349,.051);
  plate(group,m.gunSteel,s*.027,-.759,.195,large?.228:.175,.066,.083,.019);
  for(let i=-1;i<=1;i++) box(group,m.bone,s*.022+i*.053,-.776,.239,.030,.037,.076);
}

function arm(group,m,s,large,ranged){
  sphere(group,m.skin,s*.057,-.17,.03,large?.23:.143,.296,large?.214:.144);
  const carapace=rock(group,large?m.ironRed:m.shoulder,s*.10,.009,.016,large?.33:.244,.247,large?.333:.208);
  carapace.rotation.set(.12,s*.35,s*-.26);
  plate(group,m.steelFace,s*.157,-.003,.123,large?.278:.198,.128,.142,.049);
  if(large) for(let i=0;i<3;i++){
    const x=s*(.085+i*.083),y=.153+i*.02;
    between(group,m.bone,[x,y,-.11],[x+s*(.04+i*.027),y+.17+i*.058,-.20],.062,.012,6);
  }
  sphere(group,m.black,s*.078,-.383,.03,.141,.124,.139);
  between(group,m.skin,[s*.07,-.388,.043],[s*.06,-.696,.104],large?.158:.11,large?.129:.072);
  const bracer=plate(group,large?m.shoulder:m.gunBlack,s*.08,-.527,.114,large?.262:.165,.27,.16,.045);
  bracer.rotation.z=s*.065;
  for(let i=0;i<3;i++) box(group,m.rust,s*.081,-.466-i*.058,.209,large?.165:.099,.024,.038);
  if(!ranged || s<0){
    sphere(group,m.tendon,s*.06,-.690,.118,.103,.097,.08);
    const length=large?.16:.107;
    for(let i=0;i<3;i++){
      const x=s*.061+(i-1)*.065;
      between(group,m.bone,[x,-.719,.156],[x,-.742-length,.213],.028,.008,6);
      box(group,m.black,x,-.729,.166,.031,.045,.043);
    }
    between(group,m.bone,[s*.147,-.657,.12],[s*.166,-.747,.182],.034,.009,6);
  }else{
    plate(group,m.black,s*.095,-.691,.163,large?.300:.256,.399,.287,.056);
    plate(group,m.shoulder,s*.123,-.652,.183,large?.317:.201,.228,.281,.043);
    for(const dx of [-.078,.078]){
      const shroud=tube(group,m.rust,s*.096+dx,-.67,.339,.055,.057,.235,8);
      shroud.rotation.x=Math.PI/2;
      const bore=tube(group,large?m.cyan:m.amber,s*.096+dx,-.67,.461,.030,.030,.015,8);bore.rotation.x=Math.PI/2;
    }
  }
}

export function createEnemy(scene,type,m,tex,x,z,id){
  const def=stats[type],large=type==='warden',ranged=type!=='husk',sizing=large?1.44:type==='lancer'?1.07:1;
  const position=new T.Vector3(x,0,z),root=joint(scene,x,0,z), model=joint(root);
  model.scale.setScalar(sizing);
  const shadow=contactShadow(root,tex,0,0,large?3.85:2.09,large?2.72:1.63,.74,.036);
  const pelvis=joint(model,0,.88,0);
  const leftLeg=joint(model,-.154,.91,0),rightLeg=joint(model,.154,.91,0);
  if(large){leftLeg.position.x=-.267;rightLeg.position.x=.267;}
  leg(leftLeg,m,-1,large);leg(rightLeg,m,1,large);
  const core=joint(pelvis,0,.015,0);
  const breadth=large?1.49:1;
  plate(core,m.black,0,.075,.011,breadth*.423,.24,.279,.052);
  sphere(core,m.tendon,0,.349,.02,breadth*.274,.335,.153);
  const torso=rock(core,m.skin,0,.576,-.012,breadth*.338,.393,.239);torso.rotation.z=.05;
  sphere(core,m.black,0,.557,.151,breadth*.235,.28,.105);
  plate(core,m.ironRed,0,.35,.211,.145,.313,.083,.044);
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const x=s*(.125+.009*i)*breadth, y=.338+i*.083;
      between(core,i%2?m.shoulder:m.bone,[s*.041,y+.027,.242],[x,y+.001,.202],.041-i*.003,.034-i*.002,7);
      between(core,m.skin,[x,y+.001,.202],[s*(.204+i*.021)*breadth,y+.053,.064],.039,.022,7);
    }
    const panel=plate(core,large?m.ironRed:m.shoulder,s*.188*breadth,.708,.172,breadth*.250,.174,.166,.046);
    panel.rotation.z=s*-.245;
    const strap=plate(core,m.gunBlack,s*.239*breadth,.573,.118,.069,.322,.065,.019);strap.rotation.z=s*-.242;
    plate(core,m.brass,s*.161*breadth,.169,.169,.142,.066,.087,.023);
    box(core,m.black,s*.148*breadth,.187,.225,.089,.023,.021);
    if(large) {
      for(let i=0;i<3;i++){
        between(core,m.bone,[s*(.28+i*.077),.82,-.13],[s*(.37+i*.11),1.08+i*.07,-.23],.079,.013,7);
      }
    }
  }
  for(let i=0;i<4;i++) plate(core,m.shoulder,0,.30+i*.13,-.180,.12,.085,.075,.026);
  const chestCore=plate(core,m.black,0,.587,.269,large?.269:.155,large?.279:.156,.066,.022);
  chestCore.rotation.z=Math.PI*.25;
  const inner=plate(core,large?m.cyan:m.amber,0,.589,.316,large?.138:.070,large?.141:.068,.027,.008);
  inner.rotation.z=Math.PI*.25;
  plate(core,large?m.ice:m.hot,0,.587,.34,large?.039:.023,large?.12:.056,.014,.005);
  if(type==='lancer'){
    plate(core,m.ironRed,0,.624,-.211,.406,.52,.251,.07);
    for(const side of [-1,1]){
      const tank=tube(core,m.steel,side*.167,.639,-.341,.058,.087,.361,8);
      tank.rotation.z=side*-.16;
      plate(core,m.amber,side*.169,.718,-.410,.030,.146,.025,.008);
      const collar=plate(core,m.ironRed,side*.318,.832,.015,.161,.294,.261,.04);
      collar.rotation.z=side*.19;
    }
  }
  const shoulders=large?.537:ranged?.399:.33;
  const leftArm=joint(pelvis,-shoulders,.713,-.016),rightArm=joint(pelvis,shoulders,.72,-.005);
  arm(leftArm,m,-1,large,ranged);arm(rightArm,m,1,large,ranged);
  const head=joint(pelvis,0,1.022,.015);
  const skullScale=large?1.19:1;
  head.scale.setScalar(skullScale);
  sphere(head,m.tendon,0,.037,.044,.163,.222,.166);
  rock(head,m.bone,0,.123,.022,.179,.185,.166);
  const jaw=plate(head,m.black,0,-.084,.119,.214,.165,.175,.054);
  jaw.rotation.x=.12;
  plate(head,m.steelFace,0,-.10,.202,.204,.097,.049,.026);
  plate(head,m.shoulder,0,.107,.155,.254,.159,.115,.029);
  for(const s of [-1,1]){
    const cheek=plate(head,m.bone,s*.109,-.024,.122,.117,.168,.139,.029);cheek.rotation.z=s*.19;
    const socket=plate(head,m.recess,s*.073,.055,.222,.114,.072,.038,.018);socket.rotation.z=s*.14;
    const eye=plate(head,large?m.cyan:m.red,s*.073,.052,.25,.083,.024,.023,.008);eye.rotation.z=s*.15;
    plate(head,large?m.ice:m.paleRed,s*.062,.052,.265,.030,.014,.011,.004);
    const brow=plate(head,m.shoulder,s*.084,.098,.206,.12,.055,.092,.015);brow.rotation.z=s*.23;
    if(large || type==='husk'){
      const a=[s*.123,.178,-.018],b=[s*(large?.237:.183),large?.354:.260,-.078],c=[s*(large?.323:.217),large?.471:.324,-.167];
      between(head,m.bone,a,b,large?.085:.051,large?.044:.026,7);
      between(head,m.bone,b,c,large?.044:.026,.007,7);
    }
    for(let i=0;i<3;i++) between(head,m.black,[s*(.028+i*.025),-.137,.225],[s*(.028+i*.025),-.075,.233],.010,.010,5);
    glowSprite(head,tex,large?0x72e5ff:0xff4d26,s*.073,.056,.29,large?.68:.42,.30,large?.55:.46);
  }
  const spine=plate(head,m.ironRed,0,.211,-.029,.09,.051,.258,.021);
  spine.rotation.x=.09;
  const paint=getPalette(m), staggerMaterial=paint.lit.clone();
  if(staggerMaterial.isMeshLambertMaterial) compactLighting(staggerMaterial);
  for(const rigid of [leftLeg,rightLeg,leftArm,rightArm,head,core]) batch(rigid,paint,staggerMaterial);
  const stun=glowSprite(model,tex,0x72eaff,0,.99,.34,1.37,2.52,0);
  const charge=glowSprite(model,tex,large?0x5edeff:0xff6934,0,1.46,.53,1.53,1.23,0);
  const marker=joint(model,0,2.43,.10);
  for(const s of [-1,1]) {
    const chevron=box(marker,m.ice,s*.075,.061,0,.153,.025,.035);
    chevron.rotation.z=s*.55;
  }
  batch(marker,paint);marker.visible=false;
  const e={
    id,type,name:def.name,root,position,previous:position.clone(),hp:def.hp,maxHp:def.hp,height:def.height,radius:def.radius,speed:def.speed,
    yaw:0,phase:id*1.62,cooldown:.62+(id%4)*.29,wind:0,stagger:0,dead:0,hit:0,walk:0,injured:false,attackCount:0,
    animate(time,alpha,dt,awake){
      root.position.lerpVectors(e.previous,e.position,alpha);
      const angleDelta=Math.atan2(Math.sin(e.yaw-root.rotation.y),Math.cos(e.yaw-root.rotation.y));
      root.rotation.y+=angleDelta*Math.min(1,dt*15);
      const life=e.dead?Math.min(1,e.dead*1.8):0;
      root.rotation.z=e.dead?life*(id%2?-1.18:1.19):Math.sin(time*2+e.phase)*.033;
      model.position.y=e.dead?-life*.37:0;
      shadow.material.opacity=e.dead ? Math.max(0,.70-e.dead*.23) : .74;
      const stride=awake?Math.sin(time*(large?5.9:9.6)+e.phase)*e.walk:0;
      leftLeg.rotation.x=stride*.51;rightLeg.rotation.x=-stride*.51;
      const attack=Math.min(1,e.wind*3.6);
      pelvis.position.y=.88+(e.stagger?-.16:0)+Math.abs(stride)*.054+Math.sin(time*2.6+e.phase)*.023;
      pelvis.rotation.x=e.stagger?.40:e.wind>0?-.15: e.walk*.084;
      leftArm.rotation.x=-stride*.58-attack*(large?1.03:.79);
      rightArm.rotation.x=stride*.58-attack*(ranged?1.28:.88);
      leftArm.rotation.z=-.20-.15*attack;
      rightArm.rotation.z=.20+.12*attack;
      head.rotation.y=Math.sin(time*2.34+e.phase)*.071;
      head.rotation.x=e.stagger?.22:-attack*.07+Math.sin(time*4.1+e.phase)*.045;
      const strobe=.5+.5*Math.sin(time*18.6+e.phase);
      marker.visible=e.stagger>0 && !e.dead;
      marker.position.y=2.53+Math.sin(time*5+id)*.091;
      marker.rotation.y=-root.rotation.y;
      stun.material.opacity=e.stagger>0 ? .26+strobe*.41 : 0;
      charge.material.opacity=e.wind>0&&!e.dead?attack*(.5+strobe*.18):0;
      const color=e.stagger>0?new T.Color(strobe>.41?0x20bae9:0xff7932):e.hit>0?new T.Color(0xf45d24):neutralColor;
      staggerMaterial.emissive.copy(color);
      staggerMaterial.emissiveIntensity=e.stagger>0?.14:Math.min(.43,e.hit*3);
    },
    dispose(){
      root.removeFromParent();
      staggerMaterial.dispose();
      root.traverse(obj=>{
        if(obj.isSprite || obj===shadow) obj.material.dispose();
        if(obj.isMesh) obj.geometry.dispose();
      });
    }
  };
  return e;
}

export const pickupColors={health:0x61ebf6,ammo:0xefd079,armor:0x7cec9f};
export function createPickup(scene,type,m,tex,x,z,anchor=false){
  const g=joint(scene,x,.70,z),model=joint(g);
  const light=type==='health'?m.cyan:type==='ammo'?m.amber:m.green;
  plate(model,m.black,0,0,0,.406,.324,.339,.061);
  for(const side of [-1,1]){
    plate(model,m.shoulder,side*.186,0,0,.071,.30,.303,.025);
    plate(model,light,side*.186,.154,0,.060,.021,.23,.006);
  }
  if(type==='health'){
    for(const z of [-.174,.174]){
      box(model,m.ice,0,0,z,.068,.223,.027);
      box(model,m.ice,0,0,z,.207,.068,.028);
    }
  }else if(type==='ammo'){
    for(let i=-1;i<=1;i++){
      tube(model,m.brass,i*.100,-.002,.169,.032,.031,.159,8);
      tube(model,m.hot,i*.100,.091,.169,.008,.033,.058,8);
    }
  }else{
    const shield=plate(model,light,0,0,.18,.155,.155,.034,.025);
    shield.rotation.z=Math.PI/4;
    box(model,m.black,0,0,.201,.042,.097,.019);
  }
  batch(model,getPalette(m));
  const halo=glowSprite(g,tex,pickupColors[type],0,0,0,1.95,1.95,.69);
  const base=joint(scene,x,0,z);
  if(anchor){
    tube(base,m.black,0,.067,0,.62,.73,.13,8);
    tube(base,m.shoulder,0,.13,0,.49,.58,.083,8);
    for(const s of [-1,1]) box(base,light,s*.325,.180,0,.071,.023,.33);
    batch(base,getPalette(m));
  }
  const p={type,group:g,base,anchor,x,z,age:0,phase:0,hidden:0,vx:0,vz:0,
    update(t){
      g.position.set(p.x,.63+Math.sin(t*3.4+p.phase)*.108+(!p.anchor?Math.max(0,1-p.age*2.4)*.44:0),p.z);
      model.rotation.y=t*1.57+p.phase;
      model.rotation.z=.14*Math.sin(t*2.7+p.phase);
      halo.material.opacity=.57+Math.sin(t*4.2+p.phase)*.14;
      g.visible=p.hidden<=0;
    },
    dispose(){
      g.removeFromParent();base.removeFromParent();halo.material.dispose();
      for(const group of [model,base]) for(const part of group.children) if(part.isMesh) part.geometry.dispose();
    }
  };
  return p;
}
