import * as T from '../../_shared/three.module.js';
const V=(x,y,z)=>new T.Vector3(x,y,z);
const up=V(0,1,0);
function textile(red=false) {
  const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');
  g.fillStyle=red?'#ce343e':'#202735';g.fillRect(0,0,128,128);
  for(let y=0;y<128;y+=4)for(let x=0;x<128;x+=4){
    const k=(y%8)?2:0;
    g.fillStyle=red?'rgba(63,13,24,.38)':'rgba(5,9,15,.55)';g.fillRect(x+k,y,2,2);
    g.fillStyle='rgba(242,225,221,.15)';g.fillRect(x+k+1,y+1,1,1);
  }
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.repeat.set(2,2);
  return t;
}
// Rings follow anatomical landmarks, using the supplied joint coordinates as the longitudinal axis.
function anatomy(a,b,profile,mat,group) {
  const dir=b.clone().sub(a),len=dir.length(),normN=28;
  const pos=[],uv=[],ind=[];
  for(let j=0;j<profile.length;j++){
    const [f,rx,rz,offset=0]=profile[j];
    for(let i=0;i<=normN;i++){
      const ang=2*Math.PI*i/normN;
      pos.push(Math.cos(ang)*rx,f*len,Math.sin(ang)*rz+offset);
      uv.push(i/normN,f);
      if(i<normN&&j<profile.length-1){const p=j*(normN+1)+i;ind.push(p,p+normN+1,p+1,p+1,p+normN+1,p+normN+2);}
    }
  }
  for(const [j,sign] of [[0,-1],[profile.length-1,1]]){
    const end=pos.length/3;pos.push(0,profile[j][0]*len,profile[j][3]||0);uv.push(.5,.5);
    for(let i=0;i<normN;i++){const k=j*(normN+1)+i;if(sign<0)ind.push(end,k,k+1);else ind.push(end,k+1,k);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ind);geo.computeVertexNormals();
  const m=new T.Mesh(geo,mat);m.position.copy(a);m.quaternion.setFromUnitVectors(up,dir.normalize());group.add(m);return m;
}
function pipe(group,points,radius,material,rounded=true) {
  const pts=points.map(p=>Array.isArray(p)?V(...p):p);
  const curve=rounded?new T.CatmullRomCurve3(pts):new T.CurvePath();
  if(!rounded)for(let i=1;i<pts.length;i++)curve.add(new T.LineCurve3(pts[i-1],pts[i]));
  const m=new T.Mesh(new T.TubeGeometry(curve,Math.max(10,pts.length*4),radius,6,false),material);group.add(m);return m;
}
function ell(group,mat,x,y,z,w,h,d){
  const m=new T.Mesh(new T.SphereGeometry(1,28,20),mat);m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;
}
function membrane(group,side,arm) {
  const edge=[V(.185,-.68,.040),V(.35,-.54,.018),V(.52,-.41,-.018),V(.68,-.31,-.065),V(.85,-.22,-.143),V(1.01,-.12,-.212)];
  const inner=V(.20,-.12,.025), far=V(1.075,-.03,-.24);
  const web=new T.MeshPhysicalMaterial({color:0xcc394e,roughness:.56,metalness:.12,side:T.DoubleSide,transparent:true,opacity:.78,depthWrite:false});
  const seam=new T.MeshStandardMaterial({color:0xd4464d,roughness:.52});
  const net=new T.MeshStandardMaterial({color:0x41222c,roughness:.68});
  const p=[],ix=[],rows=7,cols=10;
  function sample(t,v){
    const i=Math.min(4,Math.floor(t*5)),tail=edge[i].clone().lerp(edge[i+1],t*5-i);
    const lead=inner.clone().lerp(far,t);
    const o=lead.lerp(tail,v);o.y+=Math.sin(v*Math.PI)*Math.sin(t*Math.PI)*.048;
    o.y+=Math.sin(t*5*Math.PI)**2*.065*v*v;o.x*=side;return o;
  }
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const pt=sample(i/cols,j/rows);p.push(pt.x,pt.y,pt.z);
    if(i<cols&&j<rows){const a=j*(cols+1)+i;ix.push(a,a+1,a+cols+1,a+1,a+cols+2,a+cols+1);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(ix);geo.computeVertexNormals();group.add(new T.Mesh(geo,web));
  for(let i=0;i<=5;i++)pipe(group,[sample(i/5,0),sample(i/5,.48),sample(i/5,1)],.0065,net);
  for(const v of [.33,.66,1])pipe(group,Array.from({length:21},(_,i)=>sample(i/20,v)),v===1?.011:.005,v===1?seam:net);
}
export function makeHero() {
  const object=new T.Group(), body=new T.Group();object.add(body);
  const blackMap=textile(),redMap=textile(true);
  const dark=new T.MeshPhysicalMaterial({map:blackMap,bumpMap:blackMap,bumpScale:.008,roughness:.68,metalness:.13,clearcoat:.16});
  const red=new T.MeshPhysicalMaterial({map:redMap,bumpMap:redMap,bumpScale:.008,roughness:.48,metalness:.16,clearcoat:.21});
  const panel=new T.MeshStandardMaterial({color:0x303849,bumpMap:blackMap,bumpScale:.01,roughness:.62,metalness:.16});
  const trim=new T.MeshStandardMaterial({color:0xee3b4c,metalness:.21,roughness:.42,emissive:0x530b16,emissiveIntensity:.28});
  const seam=new T.MeshStandardMaterial({color:0x101622,roughness:.74});
  const eye=new T.MeshStandardMaterial({color:0xe6f4ff,roughness:.24,metalness:.3,emissive:0x9bb5d3,emissiveIntensity:.25});
  anatomy(V(0,-.395,.025),V(0,.455,-.018),[[0,.13,.10],[.05,.208,.148],[.13,.25,.17],[.24,.20,.155],[.36,.19,.14],[.52,.226,.166],[.67,.287,.18],[.80,.34,.186],[.91,.329,.158],[.97,.225,.128],[1,.105,.101]],dark,body);
  anatomy(V(0,.409,0),V(0,.564,-.032),[[0,.118,.106],[.4,.105,.097],[1,.11,.10]],dark,body);
  const head=new T.Group();body.add(head);head.position.set(0,.642,-.04);head.rotation.x=.19;head.rotation.y=-.24;
  anatomy(V(0,-.17,0),V(0,.194,-.03),[[0,.057,.083],[.09,.098,.115],[.27,.13,.134],[.50,.15,.147],[.70,.148,.143],[.86,.126,.119],[.96,.08,.074],[1,.003,.003]],dark,head);
  for(const s of [-1,1]) {
    // Narrow lenses wrap around the temples.
    const lens=ell(head,trim,s*.119,-.001,-.081,.052,.081,.078);lens.rotation.z=-s*.45;lens.rotation.y=s*.56;
    const white=ell(head,eye,s*.125,-.001,-.092,.046,.066,.062);white.rotation.copy(lens.rotation);
    pipe(head,[[s*.047,-.154,.066],[s*.112,-.071,.101],[s*.14,.045,.074],[s*.097,.135,.062],[s*.041,.177,.026]],.0045,red);
  }
  // Stitched mask panels follow the back of the curved shell.
  for(const s of [-1,1]){
    pipe(head,[[s*.017,-.135,.092],[s*.032,-.070,.132],[s*.039,.016,.142],[s*.029,.10,.141],[s*.006,.171,.069]],.0034,red);
    for(const [y,rx,rz] of [[-.075,.129,.119],[.012,.149,.140],[.092,.139,.131]]){
      const pts=[];for(let k=0;k<=8;k++){const a=k*.18;pts.push([s*Math.sin(a)*rx,y+.019*Math.sin(k*Math.PI/8),Math.cos(a)*rz-.010]);}
      pipe(head,pts,.0032,seam);
    }
    ell(body,panel,s*.134,.192,.111,.123,.142,.057).rotation.z=s*.36;
  }
  // The angular red spider emblem sits on the curved dorsal surface.
  ell(body,trim,0,.11,.156,.05,.088,.013);
  ell(body,trim,0,.226,.169,.043,.054,.015);
  const legs=[[[.021,.248,.173],[.106,.28,.164],[.265,.392,.102],[.316,.393,.052]],
    [[.028,.221,.174],[.112,.244,.168],[.264,.287,.105],[.304,.354,.073]],
    [[.032,.167,.175],[.114,.174,.171],[.23,.123,.128],[.187,-.045,.122]],
    [[.034,.126,.171],[.096,.121,.174],[.166,.046,.149],[.143,-.122,.125]]];
  for(const s of [-1,1]){
    legs.forEach((path,i)=>pipe(body,path.map(([x,y,z])=>[s*x,y,z]),i<2?.014:.012,trim,false));
    pipe(body,[[s*.106,.431,.084],[s*.235,.414,.103],[s*.335,.37,.06],[s*.352,.285,.04]],.018,red);
    pipe(body,[[s*.209,-.058,.085],[s*.176,-.19,.11],[s*.218,-.293,.084]],.009,seam);
  }
  const arms=[],wings=[],hands=[],thighs=[];
  for(const s of [-1,1]){
    const arm=new T.Group();arm.position.set(s*.293,.330,.01);body.add(arm);arms.push(arm);
    const sh=V(0,0,0),el=V(s*.411,-.07,-.095),wr=V(s*.742,-.021,-.24),end=V(s*.88,.006,-.296);
    ell(arm,dark,s*.042,-.004,-.01,.135,.128,.148);
    const shoulder=ell(arm,panel,s*.080,.036,.041,.115,.083,.09);shoulder.rotation.z=-s*.24;
    anatomy(sh,el,[[0,.087,.09],[.13,.126,.119],[.35,.109,.104],[.59,.104,.096],[.83,.079,.073],[1,.074,.068]],dark,arm);
    ell(arm,dark,el.x,el.y,el.z,.076,.074,.075);
    anatomy(el,wr,[[0,.075,.069],[.16,.090,.087],[.36,.084,.08],[.64,.065,.057],[.96,.049,.043],[1,.048,.043]],dark,arm);
    pipe(arm,[[s*.04,.08,.07],[s*.186,.048,.045],[s*.38,-.023,-.105],[s*.53,.018,-.137],[s*.736,.018,-.233]],.013,red);
    ell(arm,red,wr.x,wr.y,wr.z,.055,.046,.057);
    anatomy(wr,end,[[0,.048,.043],[.2,.061,.034],[.65,.057,.029],[1,.035,.022]],red,arm);
    for(let f=0;f<4;f++){
      const z=end.z+(f-1.5)*.025;
      pipe(arm,[[end.x-s*.035,.007,z],[end.x+s*.023,.013,z-.006],[end.x+s*(.068-Math.abs(f-1)*.012),-.001,z-.018]],.0125, f===1||f===2?dark:red);
    }
    pipe(arm,[[wr.x+s*.055,.003,wr.z-.035],[wr.x+s*.08,-.01,wr.z-.091],[wr.x+s*.116,-.035,wr.z-.113]],.02,red);
    const hand=new T.Object3D();hand.position.copy(end);arm.add(hand);hands.push(hand);
    const wing=new T.Group();wing.position.y=.326;body.add(wing);membrane(wing,s,arm);wings.push(wing);
    const leg=new T.Group();leg.position.set(s*.145,-.327,.005);body.add(leg);thighs.push(leg);
    const hip=V(0,0,0),knee=V(s*.182,s===1?-.372:-.397,s===1?-.102:-.165),ank=V(s*(s===1?.303:.260),s===1?-.638:-.701,s===1?.19:.118);
    anatomy(hip,knee,[[0,.108,.131],[.13,.149,.153],[.31,.148,.145],[.55,.122,.117],[.78,.103,.099],[.93,.078,.079],[1,.081,.076]],dark,leg);
    ell(leg,dark,knee.x,knee.y,knee.z,.083,.093,.089);
    anatomy(knee,ank,[[0,.078,.075],[.2,.093,.104],[.4,.090,.105],[.7,.061,.067],[.94,.05,.051],[1,.052,.049]],dark,leg);
    pipe(leg,[[s*.085,-.063,.087],[s*.166,-.213,.059],[knee.x+s*.052,knee.y+.017,knee.z+.042],[ank.x+s*.032,ank.y+.053,ank.z+.016]],.011,red);
    ell(leg,dark,ank.x,ank.y+.012,ank.z,.058,.061,.062);
    const toe=ank.clone().add(V(s*.022,-.155,-.126));
    anatomy(ank,toe,[[0,.054,.054],[.21,.072,.085],[.42,.074,.098],[.70,.071,.071],[.91,.064,.044],[1,.038,.026]],red,leg);
    pipe(leg,[[ank.x,ank.y+.008,ank.z+.037],[ank.x+s*.016,ank.y-.073,ank.z+.035],[toe.x,toe.y-.014,toe.z]],.018,seam);
  }
  // Keep each moving joint independent while batching its static fabric, piping and armor by material.
  function batchJoint(joint){
    const groups=new Map();
    for(const child of joint.children.slice()){
      if(!child.isMesh || child.material.transparent)continue;
      if(!groups.has(child.material))groups.set(child.material,[]);
      groups.get(child.material).push(child);
    }
    for(const [mat,parts] of groups){
      if(parts.length<2)continue;
      const pos=[],normal=[],uv=[],index=[];
      for(const mesh of parts){
        mesh.updateMatrix();const geo=mesh.geometry.clone().applyMatrix4(mesh.matrix),base=pos.length/3;
        const p=geo.getAttribute('position'),n=geo.getAttribute('normal'),u=geo.getAttribute('uv');
        for(let i=0;i<p.count;i++){
          pos.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i));uv.push(u?.getX(i)||0,u?.getY(i)||0);
        }
        if(geo.index){for(const i of geo.index.array)index.push(base+i);}else{for(let i=0;i<p.count;i++)index.push(base+i);}
        joint.remove(mesh);mesh.geometry.dispose();geo.dispose();
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
      joint.add(new T.Mesh(g,mat));
    }
  }
  [body,head,...arms,...wings,...thighs].forEach(batchJoint);
  body.scale.setScalar(2.15);
  return {object,hands, update(time,bank,pitch,swing,side,flare){
    const wave=Math.sin(time*2.4);
    body.rotation.set(-1.04 + pitch*.66 +swing*.86+flare*.08, .31+bank*.08,-.20+bank*.54,'ZXY');
    body.position.y=wave*.018;
    for(let i=0;i<2;i++){
      const s=i===0?-1:1;
      const reach=(s===side?1:.30)*swing;
      arms[i].rotation.set(-reach*.33, s*(swing*.18+.022*Math.sin(time*2+i)),s*(reach*1.16+bank*s*.105+wave*.021));
      wings[i].scale.set(1-swing*.64,1,1-swing*.52);wings[i].visible=swing<.83;
      thighs[i].rotation.set(.04*Math.sin(time*2+i*1.2)+(i===0?.31:-.19)+swing*(i===0?.63:-.20),s*.06,bank*(i===0?.12:.21));
    }
  }};
}
