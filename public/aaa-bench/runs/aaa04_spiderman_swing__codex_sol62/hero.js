import * as THREE from '../../_shared/three.module.js';
import { randomStream } from './city.js';

const clamp = THREE.MathUtils.clamp;
const vector = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);

function fiberMap() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const rnd=randomStream(3320);
  ctx.fillStyle='#a4a7b1';
  ctx.fillRect(0,0,128,128);
  for(let j=0;j<128;j+=2) {
    for(let i=0;i<128;i+=2) {
      ctx.fillStyle=(i+j)%4===0?'#d3ccd143':'#2224304a';
      ctx.fillRect(i,j,2,rnd()+1);
    }
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

// Each section describes the silhouette and cross-section of a tailored piece.
function shell(sections, material, shift=0) {
  const count=18, points=[], uv=[], indices=[];
  for(let j=0;j<sections.length;j++){
    const [y,rx,rz,z=0]=sections[j];
    for(let i=0;i<=count;i++){
      const angle=i/count*Math.PI*2+shift;
      points.push(rx*Math.cos(angle),y,z+rz*Math.sin(angle));
      uv.push(i/count,j/(sections.length-1));
      if(i<count && j<sections.length-1){
        const a=j*(count+1)+i, b=a+count+1;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,material);
}

function ellipse(parent, mat,x,y,z,w,h,d, rot=0){
  const m=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),mat);
  m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=rot;parent.add(m);
  return m;
}

function pipe(parent, mat, pts, r, segments=12) {
  const path=new THREE.CatmullRomCurve3(pts.map(p=>vector(...p)));
  const m=new THREE.Mesh(new THREE.TubeGeometry(path,segments,r,6,false),mat);
  parent.add(m);
  return m;
}

function makeWing(root, side) {
  const sections=9;
  const set = new THREE.BufferGeometry();
  const verts = new Float32Array(sections*3);
  set.setAttribute('position',new THREE.BufferAttribute(verts,3).setUsage(THREE.DynamicDrawUsage));
  const indices=[];
  for(let i=1;i<sections-1;i++) indices.push(0,i,i+1);
  set.setIndex(indices);
  const colors=[];
  for(let i=0;i<sections;i++){
    const col=new THREE.Color(i===0?0x5d252c:i<=3?0xdd614b:i>=7?0x754035:0xc04e3e);
    colors.push(col.r,col.g,col.b);
  }
  set.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const mesh=new THREE.Mesh(set,new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.64,metalness:.12,side:THREE.DoubleSide,emissive:0x9a2c27,emissiveIntensity:.32
  }));
  mesh.frustumCulled=false;
  root.add(mesh);

  const strands=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,0],[0,4],[0,5],[0,6],[0,7]];
  const sparData=new Float32Array(strands.length*6);
  const sparGeo=new THREE.BufferGeometry();
  sparGeo.setAttribute('position',new THREE.BufferAttribute(sparData,3).setUsage(THREE.DynamicDrawUsage));
  const spar=new THREE.LineSegments(sparGeo,new THREE.LineBasicMaterial({color:0xffb28b,transparent:true,opacity:.63}));
  spar.frustumCulled=false;
  root.add(spar);
  return (deploy,t,elbow,hand)=>{
    mesh.visible=spar.visible=deploy>.13;
    if (!mesh.visible) return;
    const span=[
      [side*.177,.31,.055],
      [side*.34,.49,.044],
      [elbow.x,elbow.y,elbow.z+.057],
      [hand.x,hand.y+.007,hand.z+.045],
      [hand.x*.92,hand.y-.158,hand.z+.09],
      [hand.x*.75,hand.y-.24,hand.z+.122],
      [hand.x*.53,hand.y-.30,hand.z+.122],
      [side*.28,-.30,.074],
      [side*.195,-.23,.059]
    ];
    for(let i=0;i<sections;i++){
      const [x,y,z]=span[i], p=i*3;
      const flutter=i>=4&&i<=7?Math.sin(t*15+i*.92)*.018:0;
      verts[p]=x;
      verts[p+1]=y+flutter;
      verts[p+2]=z+flutter;
    }
    set.attributes.position.needsUpdate=true;set.computeVertexNormals();
    for(let i=0;i<strands.length;i++){
      let cursor=i*6;
      for(const j of strands[i]){
        sparData[cursor++]=verts[j*3];
        sparData[cursor++]=verts[j*3+1];
        sparData[cursor++]=verts[j*3+2]+.009;
      }
    }
    sparGeo.attributes.position.needsUpdate=true;
  };
}

export function createHero(scene) {
  const root=new THREE.Group();
  root.scale.setScalar(1.94);
  scene.add(root);
  const fabric=fiberMap();
  const m={
    textile:new THREE.MeshStandardMaterial({color:0x252936,roughness:.88,bumpMap:fabric,bumpScale:.024}),
    inner:new THREE.MeshStandardMaterial({color:0x111824,roughness:.93,bumpMap:fabric,bumpScale:.016}),
    armor:new THREE.MeshStandardMaterial({color:0x383e4b,roughness:.44,metalness:.46}),
    copper:new THREE.MeshStandardMaterial({color:0xdc5745,roughness:.49,metalness:.23,emissive:0x5f151e,emissiveIntensity:.32}),
    darkCopper:new THREE.MeshStandardMaterial({color:0x903442,roughness:.52,metalness:.19}),
    trim:new THREE.MeshStandardMaterial({color:0xf8996c,roughness:.42,metalness:.48,emissive:0x74342a,emissiveIntensity:.5}),
    buckle:new THREE.MeshStandardMaterial({color:0x9a9091,roughness:.39,metalness:.65}),
    visor:new THREE.MeshStandardMaterial({color:0x1c2c3b,roughness:.21,metalness:.68}),
    status:new THREE.MeshBasicMaterial({color:0x75eee2}),
    amber:new THREE.MeshBasicMaterial({color:0xffc18e})
  };

  const body=shell([
    [-.19,.015,.015],[-.16,.23,.148],[-.06,.271,.162],[.17,.24,.153],
    [.36,.31,.174],[.53,.386,.198],[.66,.355,.169],[.74,.24,.134],
    [.79,.12,.104],[.82,.035,.034]
  ],m.textile);
  root.add(body);
  const belt=shell([[-.105,.251,.167],[-.035,.267,.172],[.005,.257,.166]],m.armor);
  root.add(belt);
  ellipse(root,m.buckle,0,-.058,-.162,.091,.039,.026);
  ellipse(root,m.inner,0,.784,0,.12,.115,.099);

  const head=new THREE.Group();
  head.position.set(0,.858,-.008);root.add(head);
  head.add(shell([[0,.024,.044,-.018],[.035,.115,.107,-.02],[.12,.151,.151,-.023],
    [.21,.173,.162,-.01],[.32,.164,.149,0],[.41,.115,.10,.01],[.448,.007,.007,.012]],m.armor));
  ellipse(head,m.visor,0,.222,-.115,.157,.074,.081);
  pipe(head,m.trim,[[-.146,.236,-.109],[-.095,.231,-.176],[0,.217,-.200],[.095,.231,-.176],[.146,.236,-.109]],.013);
  pipe(head,m.darkCopper,[[0,.424,.026],[0,.374,.113],[0,.28,.15],[0,.194,.15]],.021);
  for(const s of [-1,1]){
    ellipse(head,m.copper,s*.149,.186,.014,.026,.121,.063,-s*.20);
    ellipse(head,m.armor,s*.167,.199,.040,.018,.039,.053);
    pipe(root,m.darkCopper,[[s*.112,.69,.106],[s*.226,.56,.166],[s*.214,.26,.152],[s*.155,.06,.13]],.039);
    pipe(root,m.trim,[[s*.118,.669,.128],[s*.232,.541,.178],[s*.228,.382,.159]],.011);
    pipe(root,m.darkCopper,[[s*.16,.687,-.096],[s*.282,.542,-.144],[s*.185,.40,-.177],[s*.09,.29,-.142]],.034);
  }
  ellipse(root,m.armor,0,.45,.183,.166,.276,.101);
  ellipse(root,m.inner,0,.457,.272,.124,.184,.022);
  pipe(root,m.copper,[[-.121,.561,.271],[0,.435,.302],[.121,.561,.271]],.028);
  pipe(root,m.trim,[[-.079,.414,.291],[0,.337,.294],[.079,.414,.291]],.016);
  ellipse(root,m.status,0,.336,.313,.028,.018,.006);
  for(const s of [-1,1]){
    ellipse(root,m.buckle,s*.115,.285,.242,.019,.032,.021);
    ellipse(root,m.copper,s*.218,-.106,.126,.069,.08,.035,s*.25);
  }

  const arms=[],legs=[];
  for(const s of [-1,1]){
    const upper=new THREE.Group();
    upper.position.set(s*.335,.583,0);root.add(upper);
    ellipse(upper,m.copper,0,-.058,.029,.132,.155,.141,s*.09);
    ellipse(upper,m.armor,0,-.069,.125,.078,.112,.061);
    upper.add(shell([[-.412,.081,.079],[-.33,.091,.088],[-.155,.108,.109],[-.049,.123,.111]],m.textile));
    const fore=new THREE.Group();fore.position.y=-.403;upper.add(fore);
    fore.add(shell([[-.358,.061,.059],[-.276,.075,.077],[-.159,.095,.088],[-.038,.087,.082],[.025,.068,.07]],m.darkCopper));
    ellipse(fore,m.armor,0,-.194,.068,.064,.124,.047);
    ellipse(fore,m.buckle,0,-.247,.102,.048,.041,.027);
    ellipse(fore,m.trim,0,-.269,.124,.034,.010,.008);
    const glove=new THREE.Group();glove.position.y=-.362;fore.add(glove);
    ellipse(glove,m.inner,0,-.059,0,.078,.106,.048);
    ellipse(glove,m.copper,0,-.057,.041,.062,.072,.019);
    ellipse(glove,m.inner,-s*.065,-.043,-.026,.031,.049,.025,-s*.23);
    for(let i=0;i<3;i++) ellipse(glove,m.textile,(i-1)*.038,-.129,.012,.018,.034,.028);
    const wrist=new THREE.Object3D();wrist.position.set(0,-.11,.03);glove.add(wrist);
    arms.push({s,upper,fore,glove,wrist});

    const thigh=new THREE.Group();thigh.position.set(s*.145,-.112,0);root.add(thigh);
    thigh.add(shell([[-.536,.090,.091],[-.429,.108,.101],[-.276,.137,.118],[-.069,.151,.137],[.042,.088,.077]],m.textile));
    ellipse(thigh,m.armor,s*.074,-.24,.060,.062,.184,.070,-s*.10);
    pipe(thigh,m.darkCopper,[[s*.117,-.05,.069],[s*.129,-.21,.068],[s*.099,-.38,.052],[s*.075,-.49,.039]],.018);
    const calf=new THREE.Group();calf.position.y=-.517;thigh.add(calf);
    calf.add(shell([[-.503,.067,.068],[-.389,.073,.075],[-.222,.111,.103],[-.109,.107,.096],[.051,.067,.068]],m.inner));
    ellipse(calf,m.armor,0,-.019,-.072,.097,.114,.053);
    ellipse(calf,m.copper,0,-.021,-.104,.063,.073,.033);
    pipe(calf,m.trim,[[-s*.05,-.086,-.107],[0,-.124,-.111],[s*.05,-.087,-.102]],.012);
    ellipse(calf,m.armor,0,-.357,-.042,.077,.136,.064);
    ellipse(calf,m.inner,0,-.502,-.053,.084,.095,.175);
    ellipse(calf,m.darkCopper,0,-.536,-.078,.087,.038,.155);
    legs.push({s,thigh,calf});
  }
  const wings=[makeWing(root,-1),makeWing(root,1)];

  const wipe = new THREE.Texture();
  const canvas = document.createElement('canvas');canvas.width=canvas.height=64;
  const context=canvas.getContext('2d');
  const shade=context.createRadialGradient(32,32,2,32,32,32);
  shade.addColorStop(0,'#110f1dcb');shade.addColorStop(1,'#110f1d00');
  context.fillStyle=shade;context.fillRect(0,0,64,64);
  wipe.image=canvas;wipe.needsUpdate=true;
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map:wipe,transparent:true,depthWrite:false,opacity:0,polygonOffset:true,polygonOffsetFactor:-1
  }));
  shadow.rotation.x=-Math.PI/2;scene.add(shadow);

  const aim=new THREE.Quaternion(), tilt=new THREE.Quaternion(), rotation=new THREE.Euler(0,0,0,'YXZ');
  const rightHand=vector(), leftHand=vector(), localFore=vector(), localWrist=vector();
  const worldToRig=new THREE.Matrix4();
  let deploy=1, hang=0;
  return {
    root,leftHand,rightHand,
    reset(){deploy=1;hang=0;},
    animate(p,v,heading,bank,state,t,dt,anchor,surface){
      const speed=Math.hypot(v.x,v.z), angle=Math.atan2(v.y,speed);
      const swinging=state==='TETHERED', diving=state==='DIVING';
      deploy=THREE.MathUtils.damp(deploy,diving||swinging ? .06 : state==='FLARING' ? .88 : 1,12,dt);
      hang=THREE.MathUtils.damp(hang,swinging?1:0,10,dt);
      const a=-1.22-angle*.71-(diving?.18:0);
      rotation.set(THREE.MathUtils.lerp(a,-.17,hang),-heading,-bank*.61,'YXZ');
      aim.setFromEuler(rotation);
      root.quaternion.slerp(aim,1-Math.exp(-dt*13));
      root.position.copy(p);
      head.rotation.x=.05+angle*.31;
      head.rotation.z=-bank*.18;
      const wristSwim=Math.sin(t*6.3)*.05;
      for(const {s,upper,fore,glove} of arms){
        upper.rotation.set(-.12-s*bank*.21+hang*.19,0,s*(.25+deploy*1.46));
        fore.rotation.set(-.29+(s===1?-.11:0)+deploy*.20,0,s*(-.14+deploy*.23));
        glove.rotation.x=wristSwim;
      }
      if(swinging && anchor){
        root.updateMatrixWorld(true);
        const target=root.worldToLocal(aimPoint.copy(anchor));
        const hand=arms[1].upper;
        target.sub(hand.position).normalize();
        tilt.setFromUnitVectors(down,target);
        hand.quaternion.slerp(tilt,.88);
        arms[1].fore.rotation.x=-.17;
      }
      for(const {s,thigh,calf} of legs){
        thigh.rotation.set(.06+s*.10+hang*.37+diving*.18+Math.sin(t*5.8+s)*.039,-s*.06,s*(.10+hang*.14));
        calf.rotation.x=-.13-hang*.73-diving*.13;
      }
      root.updateMatrixWorld(true);
      arms[0].wrist.getWorldPosition(leftHand);
      arms[1].wrist.getWorldPosition(rightHand);
      worldToRig.copy(root.matrixWorld).invert();
      wings.forEach((draw,i)=>{
        localFore.setFromMatrixPosition(arms[i].fore.matrixWorld).applyMatrix4(worldToRig);
        localWrist.setFromMatrixPosition(arms[i].glove.matrixWorld).applyMatrix4(worldToRig);
        draw(deploy,t,localFore,localWrist);
      });
      const height=p.y-surface;
      shadow.visible=height>=0&&height<32;
      if(shadow.visible){
        shadow.position.set(p.x+.12*height,surface+.043,p.z+.1*height);
        shadow.scale.set(3.5+height*.30,4+height*.3,1);
        shadow.material.opacity=clamp((27-height)/26,0,1)*.55;
      }
    }
  };
}

const aimPoint=vector(), down=vector(0,-1,0);

export function makeWake(scene) {
  const count=33, geometry=new THREE.BufferGeometry();
  const positions=new Float32Array(count*2*3);
  const uvs=[], indices=[];
  for(let i=0;i<count;i++){
    const t=i/(count-1);
    uvs.push(t,0,t,1);
    if(i<count-1)indices.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
  }
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  const uniforms={time:{value:0},strength:{value:0}};
  const ribbon=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float time;uniform float strength;varying vec2 v;
      void main(){
        float edge=pow(max(0.,1.-abs(v.y*2.-1.)),2.6);
        float end=(1.-smoothstep(.05,1.,v.x))*smoothstep(.0,.03,v.x);
        float air=.66+.19*sin(v.x*42.-time*7.+v.y*4.)+.13*sin(v.x*112.+time*4.);
        gl_FragColor=vec4(mix(vec3(.57,.77,1.),vec3(1.,.98,.90),edge),edge*end*air*strength);
        #include <colorspace_fragment>
      }`
  }));
  ribbon.frustumCulled=false;ribbon.renderOrder=6;scene.add(ribbon);
  const trail=Array.from({length:count},()=>vector());
  const along=vector(),across=vector(),view=vector();
  let elapsed=0, ready=false;
  return {
    clear(){ready=false;uniforms.strength.value=0;},
    draw(point,camera,dt,time,speed,spread){
      if(!ready){trail.forEach(p=>p.copy(point));ready=true;}
      elapsed+=dt;
      if(elapsed>1/69){
        elapsed=0;
        for(let i=count-1;i>0;i--)trail[i].copy(trail[i-1]);
      }
      trail[0].copy(point);
      uniforms.time.value=time;
      uniforms.strength.value=THREE.MathUtils.damp(uniforms.strength.value,clamp((speed-16)/37,0,.67)*spread,8,dt);
      if(uniforms.strength.value<.007){ribbon.visible=false;return;}
      ribbon.visible=true;
      for(let i=0;i<count;i++){
        const p=trail[i],mix=i/(count-1);
        along.subVectors(trail[Math.min(count-1,i+1)],trail[Math.max(0,i-1)]);
        view.subVectors(camera.position,p);
        across.crossVectors(along,view).normalize().multiplyScalar(.10+mix*.44);
        positions.set([p.x+across.x,p.y+across.y+mix*.1,p.z+across.z,p.x-across.x,p.y-across.y+mix*.1,p.z-across.z],i*6);
      }
      geometry.attributes.position.needsUpdate=true;
    }
  };
}
