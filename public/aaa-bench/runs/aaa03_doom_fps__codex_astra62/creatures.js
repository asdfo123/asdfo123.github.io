import * as T from '../../_shared/three.module.js';
import {surface,lit,basic,mesh,box,oval,cyl,rod,loft,tube,clamp,glowMap} from './art.js';

let palette,orbTexture;
function materials(){if(palette)return palette;return palette={
 hide:surface('sinew',[122,66,58]),muscle:surface('sinew',[151,77,65]),fiend:surface('sinew',[123,111,113]),bone:surface('ivory',[201,168,122],.04),horn:surface('horn',[83,64,56],.08),plate:surface('iron',[72,73,83],.61),brass:surface('brass',[150,107,75],.58),coal:lit(0x281923,.08),eye:basic(0xffc25e),lava:basic(0xff7138)}}
function bone(p,name,x,y,z){let o=new T.Bone();o.name=name;o.position.set(x,y,z);p.add(o);return o}
function taper(p,m,pts,n=9){for(let i=1;i<pts.length;i++)rod(p,m,pts[i-1].slice(0,3),pts[i].slice(0,3),pts[i-1][3],pts[i][3],n)}
function ell(p,m,x,y,z,sx,sy,sz,rz=0,rx=0){let o=oval(p,m,x,y,z,sx,sy,sz);o.rotation.set(rx,0,rz);return o}
function rings(p,m,rows,n=12,smooth=true){return loft(p,m,rows,n,Math.PI/n,smooth)}
// Rigidly weighted bones keep claws, brows, teeth and armor in the same draw batch.
function compile(root){
 root.updateMatrixWorld(true);let bones=[],parts=[];root.traverse(o=>{if(o.isBone)bones.push(o);else if(o.isMesh)parts.push(o)});
 let batches=new Map();
 for(let part of parts){
  let g=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();g.applyMatrix4(part.matrixWorld);let mi=part.material,bin=batches.get(mi);if(!bin){bin={p:[],n:[],u:[],ids:[],weights:[]};batches.set(mi,bin)}
  let parent=part.parent;while(!parent.isBone)parent=parent.parent;const index=bones.indexOf(parent);
  for(let [k,name] of [['p','position'],['n','normal'],['u','uv']])for(let v of g.attributes[name].array)bin[k].push(v);
  for(let i=0;i<g.attributes.position.count;i++){bin.ids.push(index,0,0,0);bin.weights.push(1,0,0,0)}
  part.parent.remove(part);part.geometry.dispose();g.dispose()
 }
 const buckets=[];for(let [m,b] of batches){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(b.ids,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(b.weights,4));g.computeBoundingSphere();buckets.push([g,m])}
 return {bones,buckets}
}
function sculpt(heavy){
 const m=materials(),skin=heavy?m.hide:m.fiend,root=new T.Group(),pelvis=bone(root,'pelvis',0,1.43,0),body=bone(pelvis,'body',0,.08,0);
 rings(body,skin,[[0,-.25,-.03,.46,.32],[0,.06,-.035,.52,.39],[0,.29,-.04,.43,.32],[0,.57,-.055,.54,.39],[0,.85,-.07,.72,.45],[0,1.08,-.09,.81,.47],[0,1.26,-.10,.69,.41],[0,1.46,-.06,.37,.29]]);
 ell(pelvis,m.coal,0,-.07,.005,.49,.34,.343);
 rings(pelvis,m.plate,[[0,.01,0,.54,.35],[0,.11,0,.58,.40],[0,.19,0,.56,.38],[0,.23,0,.53,.34]],10,false);
 box(pelvis,m.brass,0,.13,.374,.31,.23,.09);box(pelvis,m.coal,0,.13,.426,.17,.11,.022);
 rings(pelvis,m.plate,[[0,-.49,.29,.14,.04],[0,-.29,.35,.25,.075],[0,-.1,.34,.29,.068],[0,.02,.35,.27,.08]],6,false);
 for(let s of [-1,1]){
  ell(body,skin,s*.36,1.06,.265,.424,.292,.252,s*.21,-.11);
  ell(body,skin,s*.46,1.22,-.03,.44,.25,.38,-s*.32);
  for(let j=0;j<3;j++){
   ell(body,m.muscle,s*(.184+.035*j),.32+j*.188,.274+j*.025,.19,.13,.12,s*.14);
   tube(body,heavy?m.bone:m.plate,[[s*(.69-j*.044),.94-j*.152,.113],[s*(.58-j*.048),.87-j*.15,.341],[s*(.38-j*.052),.80-j*.145,.393]],.048-j*.004,6)
  }
  // Shell plates overlap across the collar, with tapered spurs breaking the silhouette.
  ell(body,m.plate,s*.62,1.29,-.06,.40,.24,.385,-s*.18);
  for(let i=0;i<(heavy?3:2);i++)taper(body,i%2?m.bone:m.horn,[[s*(.54+i*.14),1.39,-.16+i*.07,.11],[s*(.67+i*.18),1.60-i*.026,-.24+i*.07,.066],[s*(.78+i*.21),1.78-i*.065,-.26+i*.085,.005]],7);
  for(let j=0;j<3;j++)ell(body,m.brass,s*(.37+j*.18),1.27,.278,.042,.042,.033);
 }
 // A high black gorget and a diagonal band of riveted plates cross the hide.
 if(heavy){
  for(let s of [-1,1]){
   taper(body,m.bone,[[s*.1,1.18,.465,.068],[s*.33,1.25,.448,.094],[s*.57,1.30,.357,.085],[s*.78,1.31,.22,.030]]);
   for(let j=0;j<3;j++){let x=.26+j*.145;ell(body,m.plate,s*x,1.14+j*.026,.435-j*.036,.150,.117-j*.012,.070,-s*.28);
    ell(body,m.brass,s*x,1.15+j*.026,.496-j*.036,.022,.022,.016)}
  }
  for(let j=0;j<6;j++){let x=-.45+j*.132,y=.77+j*.077,z=.418+.042*Math.sin(j*.67);let plate=ell(body,j%2?m.plate:m.brass,x,y,z,.115,.087,.042,-.56);ell(body,m.coal,x-.025,y+.020,z+.041,.019,.019,.011)}
 }
 rod(body,m.lava,[0,.53,.348],[0,1.22,.402],.023,.036,6);
 // Skull with deep sockets, hooked nose, separate maxilla and a black split jaw.
 const neck=bone(body,'head',0,1.31,.13);
 ell(neck,skin,0,.15,-.02,.325,.31,.30);
 rings(neck,m.bone,[[0,.23,.08,.19,.19],[0,.29,.12,.28,.23],[0,.45,.12,.345,.27],[0,.60,.09,.351,.285],[0,.72,.045,.30,.248],[0,.81,.015,.19,.198],[0,.84,-.005,.092,.116]],14);
 ell(neck,m.coal,0,.292,.351,.216,.171,.075);
 ell(neck,skin,0,.135,.255,.218,.125,.159);ell(neck,m.bone,0,.125,.36,.161,.084,.08);
 taper(neck,m.bone,[[0,.159,.391,.092],[0,.065,.411,.066],[0,-.043,.426,.009]],8);
 for(let s of [-1,1]){
  ell(neck,m.coal,s*.165,.501,.345,.158,.103,.080,s*.31);
  ell(neck,m.lava,s*.168,.50,.421,.123,.047,.022,s*.33);
  ell(neck,m.eye,s*.152,.503,.440,.043,.035,.017,s*.33);
  let brow=ell(neck,m.bone,s*.176,.574,.347,.188,.079,.110,s*.41);brow.rotation.y=s*.16;
  taper(neck,m.bone,[[s*.286,.452,.276,.105],[s*.261,.376,.360,.095],[s*.182,.331,.399,.045]],8);
  for(let k=0;k<4;k++){let x=s*(.036+.05*k),y=.354+.012*k;rod(neck,m.bone,[x,y,.403-.012*k],[x*.97,y-(k===3?.162:.077),.415-.008*k],k===3?.042:.031,.004,7)}
  taper(neck,m.bone,[[s*.208,.18,.347,.055],[s*.235,.257,.367,.034],[s*.236,.294,.388,.004]]);
  let H=heavy?1:.76;
  taper(neck,m.horn,[[s*.245,.663,-.022,.158],[s*.401,.75,-.086,.139],[s*.546,.855,-.123,.114],[s*.64,1.01*H+.04,-.096,.088],[s*.665,1.23*H+.04,-.033,.059],[s*.587,1.43*H+.04,.044,.005]],11);
  for(let j=0;j<3;j++){let xx=.31+j*.1,yy=.69+j*.059;let cuff=ell(neck,m.bone,s*xx,yy,-.065-j*.013,.054,.145-j*.016,.153-j*.018,s*-.91);cuff.rotation.y=.16*s}
  taper(neck,m.bone,[[s*.258,.38,.07,.10],[s*.373,.318,.031,.067],[s*.431,.23,-.093,.004]],8);
 }
 rings(neck,m.bone,[[0,.323,.398,.061,.048],[0,.38,.403,.083,.069],[0,.50,.357,.065,.078],[0,.58,.325,.09,.07]],7,false);
 for(let s of [-1,1])ell(neck,m.coal,s*.043,.35,.453,.022,.036,.015,s*.32);
 for(let j=0;j<3;j++){let v=j*.135;taper(neck,m.horn,[[0,.79-v*.5,-.10-v,.083],[0,.91-v,-.17-v,.04],[0,.99-v,-.26-v,.003]],7)}
 for(let s of [-1,1]){
  const side=s>0?'R':'L',arm=bone(body,'arm'+side,s*.72,1.18,0),fore=bone(arm,'fore'+side,s*.20,-.65,.06);
  ell(arm,skin,s*.045,-.10,-.01,.306,.34,.316,-s*.15);
  ell(arm,skin,s*.151,-.40,.036,.223,.35,.223,s*.21);
  ell(arm,m.muscle,s*.115,-.40,.172,.152,.270,.12,s*.23);
  if(!heavy&&s>0){
   rings(fore,m.brass,[[.055,-.47,.045,.201,.217],[.042,-.30,.056,.26,.27],[.03,-.11,.027,.244,.23]],8,false);
   taper(fore,m.plate,[[.03,-.21,.20,.152],[.02,-.25,.403,.131],[0,-.27,.488,.143]],10);
   let core=ell(fore,m.lava,0,-.27,.493,.101,.098,.019);
  }
  if(heavy||s<0){
   rings(arm,m.plate,[[s*.02,-.20,-.012,.34,.328],[s*.002,-.06,-.019,.39,.36],[s*.012,.085,-.04,.35,.34],[s*.025,.177,-.038,.21,.22]],10,false);
   rings(arm,m.brass,[[s*.017,-.214,-.009,.348,.333],[s*.017,-.17,-.012,.354,.343]],10,false);
   taper(arm,m.bone,[[s*.19,.09,-.14,.111],[s*.31,.25,-.17,.065],[s*.42,.365,-.23,.006]])
  }
  ell(fore,skin,s*.04,-.22,.053,.227,.337,.215,-s*.04);
  rings(fore,m.plate,[[s*.08,-.51,.066,.159,.155],[s*.052,-.40,.065,.214,.23],[s*.04,-.18,.054,.248,.248],[s*.023,-.076,.04,.22,.218]],9,false);
  for(let j=0;j<2;j++)rings(fore,m.brass,[[s*.066,-.41+j*.22,.066,.214+j*.02,.224],[s*.056,-.37+j*.22,.063,.223+j*.02,.230]],9,false);
  ell(fore,skin,s*.094,-.591,.082,.171,.23,.153,s*.09);
  for(let j=0;j<3;j++){let x=s*(.007+j*.085),y=-.64-.05*Math.sin((j+1)/4*Math.PI),z=.15-.037*j;taper(fore,skin,[[x,y,z,.066],[x+s*.038,y-.15,z+.071,.05],[x+s*.009,y-.245,z+.089,.037]],7);taper(fore,m.bone,[[x+s*.009,y-.22,z+.084,.044],[x-s*.025,y-.307,z+.112,.005]],7)}
  taper(fore,m.bone,[[s*-.035,-.55,.11,.071],[s*-.104,-.634,.269,.051],[s*-.103,-.772,.303,.007]],7);
  let leg=bone(pelvis,'leg'+side,s*.30,-.10,0),shin=bone(leg,'shin'+side,s*.105,-.62,.126);
  ell(leg,skin,s*.065,-.282,-.008,.246,.446,.257,s*.15);ell(leg,m.muscle,s*.072,-.33,.126,.153,.32,.15,s*.20);
  ell(leg,m.plate,s*.182,-.055,-.042,.170,.305,.286,-s*.35);
  ell(shin,skin,s*.019,-.18,-.045,.183,.308,.192);
  rings(shin,m.plate,[[s*.060,-.60,-.078,.126,.149],[s*.055,-.46,-.08,.152,.176],[s*.016,-.25,-.063,.201,.23],[0,-.07,-.006,.206,.206],[0,.04,.012,.132,.155]],8,false);
  rings(shin,m.bone,[[0,-.233,.184,.026,.024],[0,-.117,.182,.119,.057],[0,.006,.15,.149,.082],[0,.093,.125,.098,.058]],6, false);rings(shin,m.brass,[[s*.053,-.485,-.077,.155,.18],[s*.050,-.448,-.077,.166,.193]],8,false);
  for(let k of [-1,1])rings(shin,m.horn,[[s*.06+k*.09,-.706,.048,.115,.241],[s*.061+k*.082,-.63,.042,.12,.234],[s*.05+k*.059,-.521,-.046,.089,.122]],8,false);
 }
 return compile(root)
}
const templates={};
export function createDemon(heavy=true){
 const id=heavy?'warden':'fiend',template=templates[id]??(templates[id]=sculpt(heavy)),root=new T.Group(),bones=[],map=new Map(),joints={};
 for(let old of template.bones){let b=new T.Bone();b.name=old.name;b.position.copy(old.position);b.quaternion.copy(old.quaternion);(map.get(old.parent)||root).add(b);bones.push(b);map.set(old,b);joints[b.name]=b}
 root.updateMatrixWorld(true);let skeleton=new T.Skeleton(bones),heat=[];
 const charge=groupCharge();
 function groupCharge(){
  const flare=new T.Sprite(new T.SpriteMaterial({map:orbTexture??(orbTexture=glowMap()),color:heavy?0xff8336:0xffac60,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
  joints.foreR.add(flare);flare.position.set(.035,heavy?-.58:-.27,heavy?.17:.50);return flare
 }
 for(let [g,original] of template.buckets){let m=original;if(m.isMeshStandardMaterial){m=m.clone();heat.push(m)}let o=new T.SkinnedMesh(g,m);o.bind(skeleton);o.frustumCulled=false;root.add(o)}
 let scale=heavy?1:.80;root.scale.set(scale*(heavy?1.09:.75),scale,scale);
 return {root,heavy,animate(time,walk,attack,stagger,hit,death,phase){
 let j=joints,s=Math.sin(time*(heavy?5.7:8)+phase),c=Math.cos(time*(heavy?5.7:8)+phase),idle=Math.sin(time*1.8+phase),k=stagger?1:0;
 j.pelvis.position.y=1.43+Math.abs(c)*.061*walk+idle*.013-k*.16;
 j.body.rotation.set((heavy?.190:.344)+.035*idle+attack*.37+hit*.20+k*.23,Math.cos(time*1.21+phase)*.063+.093,-s*.052*walk-k*.13);
 j.head.rotation.set((heavy?-.16:-.34)+.041*idle-k*.22,-.07*Math.cos(time*1.21+phase)+.035*s,Math.sin(time*.98+phase)*.043+k*.24);
 for(let [idx,side] of ['L','R'].entries()){let sign=idx?1:-1,step=sign*s*walk;j['leg'+side].rotation.set(-step*.42+.12+sign*.12,0,sign*.135);j['shin'+side].rotation.x=Math.max(0,step)*.39+.12-sign*.08;
 j['arm'+side].rotation.set(step*.28-.31+sign*.20-(!heavy&&idx?.68:0)-attack*(idx?1.37:.68)-k*.36,sign*.1,sign*(.18+.059*idle+k*.16+attack*.13));j['fore'+side].rotation.x=-.42+sign*.09-.12*Math.max(0,-step)-attack*.45-k*.18}
 charge.visible=attack>.04&&!stagger&&!death;charge.scale.setScalar(.29+attack*(heavy?.54:.93));charge.material.opacity=attack*.95;
 root.rotation.z=death*1.1;root.rotation.x=-death*.56;
 for(let m of heat){m.emissive.setHex(stagger?0xff6a0a:0xff703f);m.emissiveIntensity=stagger?.22+.16*(1+Math.sin(time*12)):hit*.65}
 },dispose(){charge.material.dispose();for(let m of heat)m.dispose();skeleton.dispose()}}
}
