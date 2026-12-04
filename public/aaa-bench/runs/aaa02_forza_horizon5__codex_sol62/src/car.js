import * as T from '../../../_shared/three.module.js';
import {canvasTexture, shadowStamp} from './materials.js';
import {mix} from './course.js';

const box = new T.BoxGeometry(1,1,1);
const circle = new T.CylinderGeometry(1,1,1,24);
const basePlane = new T.PlaneGeometry(1,1);
const black = new T.MeshStandardMaterial({color:0x171d21, roughness:.59, metalness:.23});
const splitter = new T.MeshStandardMaterial({color:0x25282a, roughness:.34, metalness:.47});
const vents = new T.MeshStandardMaterial({color:0x101517, roughness:.92});
const alloy = new T.MeshStandardMaterial({color:0x828b96, roughness:.37, metalness:.82});
const rim = new T.MeshStandardMaterial({color:0x20262a, roughness:.31, metalness:.61});
const caliper = new T.MeshStandardMaterial({color:0xb45836, roughness:.49, metalness:.22});
const exhaust = new T.MeshStandardMaterial({color:0x8a8d88, roughness:.29, metalness:.89});
const reflector = new T.MeshStandardMaterial({color:0xa72524, emissive:0xde261c, emissiveIntensity:.21, roughness:.30});
const headlight = new T.MeshStandardMaterial({color:0xd9e7ea, emissive:0x99bcf1, emissiveIntensity:.21, roughness:.26, metalness:.40});
const carShadow = new T.MeshBasicMaterial({map:shadowStamp(), transparent:true, opacity:.89, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2});
const tire = new T.MeshStandardMaterial({
  color:0x202226, roughness:.94,
  bumpMap:canvasTexture(160,64,(g,w,h)=>{
    g.fillStyle='#353535';g.fillRect(0,0,w,h);
    g.strokeStyle='#101010';g.lineWidth=3;
    for (let x=-10;x<w+15;x+=13) {
      g.beginPath();g.moveTo(x,0);g.lineTo(x+3,24);g.lineTo(x-2,37);g.lineTo(x+6,64);g.stroke();
    }
    g.lineWidth=1.5;
    for (const y of [8,26,34,54]){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke();}
  },false),
  bumpScale:.023,
});
const sidewall = new T.MeshStandardMaterial({color:0x202123, roughness:.86});
const plate = new T.MeshStandardMaterial({
  map:canvasTexture(320,90,(g,w,h)=>{
    g.fillStyle='#d9bf69';g.fillRect(0,0,w,h);g.strokeStyle='#4d4934';g.lineWidth=4;g.strokeRect(4,4,w-8,h-8);
    g.fillStyle='#496f70';g.fillRect(8,7,33,h-14);g.fillStyle='#f3edca';
    g.font='900 24px system-ui';g.fillText('M',14,58);
    g.fillStyle='#262b24';g.textAlign='center';g.font='900 44px monospace';g.fillText('MESA  07',174,61);
  }),roughness:.6,
});
const glassMap = canvasTexture(512,192,(g,w,h)=>{
  const tint=g.createLinearGradient(0,0,0,h);
  tint.addColorStop(0,'#596974');tint.addColorStop(.23,'#27333c');tint.addColorStop(.57,'#111a24');
  tint.addColorStop(.82,'#222932');tint.addColorStop(1,'#455052');
  g.fillStyle=tint;g.fillRect(0,0,w,h);
  g.fillStyle='#a1b1b70e';
  g.beginPath();g.moveTo(0,12);g.bezierCurveTo(134,19,194,112,512,67);g.lineTo(512,34);g.bezierCurveTo(235,63,210,4,0,1);g.fill();
  g.strokeStyle='#c19c7140';g.lineWidth=1.1;
  for(let i=1;i<11;i++){g.beginPath();g.moveTo(0,18*i);g.lineTo(w,18*i);g.stroke();}
});
const glass = new T.MeshPhysicalMaterial({color:0x8294a5, map:glassMap, roughness:.25, metalness:.46, clearcoat:.86, clearcoatRoughness:.23, envMapIntensity:.67, side:T.DoubleSide});
const carbon = new T.MeshPhysicalMaterial({
  color:0x282f34, metalness:.39, roughness:.35, clearcoat:.85, clearcoatRoughness:.24, side:T.DoubleSide,
});
function piece(root,geo,mat,x,y,z,sx,sy,sz,cast=true) {
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);
  m.castShadow=cast;m.receiveShadow=true;root.add(m);return m;
}
function polygon(vertices, material, root, uvs) {
  const pos=[], index=[];
  for(const v of vertices)pos.push(...v);
  for(let i=1;i<vertices.length-1;i++)index.push(0,i,i+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  if(uvs)geo.setAttribute('uv',new T.Float32BufferAttribute(uvs.flat(),2));
  geo.setIndex(index);geo.computeVertexNormals();
  return piece(root,geo,material,0,0,0,1,1,1);
}
function profile(rows,z) {
  let i=0;
  while(i<rows.length-2 && z>rows[i+1][0])i++;
  const a=rows[i], b=rows[i+1], t=(z-a[0])/(b[0]-a[0]);
  return a.slice(1).map((v,j)=>mix(v,b[j+1],t));
}
function loft(rows, shape, mat, root, resolution=65) {
  const pos=[],uv=[],idx=[];
  const columns=shape(rows[0].slice(1),rows[0][0]).length;
  for(let i=0;i<=resolution;i++){
    const z=mix(rows[0][0],rows.at(-1)[0],i/resolution);
    const verts=shape(profile(rows,z),z);
    for(let j=0;j<verts.length;j++){
      pos.push(...verts[j]);uv.push(j/(columns-1),i/resolution);
      if(i&&j){const p=i*columns+j;idx.push(p-columns-1,p-1,p-columns,p-columns,p-1,p);}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  return piece(root,geo,mat,0,0,0,1,1,1);
}
function wheel(parent, side, z, front) {
  const steer=new T.Group(), spin=new T.Group();
  steer.position.set(side*.921,.349,z);steer.add(spin);parent.add(steer);
  const rolling = new T.CylinderGeometry(.351,.351,.248,32,1,false);
  rolling.rotateZ(Math.PI/2);
  piece(spin,rolling,[tire,sidewall,sidewall],0,0,0,1,1,1,true);
  const disk=piece(spin,circle,rim,side*.128,0,0,.282,.025,.282);
  disk.rotation.z=Math.PI/2;
  const lip=piece(spin,new T.TorusGeometry(.26,.013,6,28),alloy,side*.147,0,0,1,1,1,false);
  lip.rotation.y=Math.PI/2;
  const brakes=piece(steer,circle,alloy,side*.143,0,0,.184,.013,.184,false);
  brakes.rotation.z=Math.PI/2;
  piece(steer,box,caliper,side*.15,.104,.15,.047,.107,.086,false);
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7, r=.165;
    const spoke=piece(spin,box,alloy,side*.166,Math.cos(a)*r,Math.sin(a)*r,.027,.161,.032,false);
    spoke.rotation.x=a-.15;
  }
  const cap=piece(spin,circle,rim,side*.179,0,0,.066,.026,.066,false);
  cap.rotation.z=Math.PI/2;
  for(let i=0;i<5;i++){
    piece(spin,box,alloy,side*.196,Math.cos(i*1.257)*.043,Math.sin(i*1.257)*.043,.015,.017,.017,false);
  }
  return {steer,spin,front};
}
function mergeBody(root, animated) {
  const groups=new Map();
  for(const mesh of root.children){
    if(!mesh.isMesh || animated.includes(mesh) || Array.isArray(mesh.material))continue;
    const key=mesh.material.id+'-'+mesh.castShadow;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(mesh);
  }
  const p=new T.Vector3(), n=new T.Vector3(), normal=new T.Matrix3();
  for(const group of groups.values()){
    if(group.length<2)continue;
    const verts=[],normals=[],uvs=[],indices=[];
    for(const source of group){
      const geom=source.geometry, pos=geom.attributes.position, norm=geom.attributes.normal, uv=geom.attributes.uv;
      const base=verts.length/3;
      source.updateMatrix();normal.getNormalMatrix(source.matrix);
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(source.matrix);
        n.fromBufferAttribute(norm,i).applyNormalMatrix(normal);
        verts.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
        uvs.push(uv?.getX(i)??0,uv?.getY(i)??0);
      }
      const index=geom.index;
      for(let i=0;i<(index?.count??pos.count);i++)indices.push(base+(index?index.getX(i):i));
      root.remove(source);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geo.setIndex(indices);
    piece(root,geo,group[0].material,0,0,0,1,1,1,group[0].castShadow);
  }
}
export const cars = [
  {color:0xe9e9df, accent:0xc8e966, name:'YOU', wide:1.04, length:1.0, roof:1.0, wing:2},
  {color:0xb94225, accent:0xfef0cd, name:'ROJAS', wide:1.01, length:1.03, roof:1.07, wing:0},
  {color:0x24486b, accent:0x91bad2, name:'VALE', wide:.99, length:.97, roof:1.02, wing:1},
  {color:0x3c3c50, accent:0xf3b89c, name:'IKEDA', wide:1.065, length:.99, roof:.99, wing:2},
  {color:0x308780, accent:0xf0de8b, name:'SILVA', wide:1.00, length:1.02, roof:1.05, wing:1},
  {color:0xbba15a, accent:0x43342f, name:'WELLS', wide:.98, length:.975, roof:.97, wing:0},
  {color:0x7f393d, accent:0xe3b1a8, name:'SATO', wide:1.015, length:1.045, roof:1.05, wing:1},
];
export function makeCar(scene,config,index) {
  const root=new T.Group(), body=new T.Group(), suspension=new T.Group();
  const {color,accent,wide,length,roof,wing}=config;
  root.add(suspension);suspension.add(body);scene.add(root);
  body.scale.set(wide,1,length);
  const shell=new T.MeshPhysicalMaterial({
    color,metalness:.24,roughness:.29,clearcoat:1,clearcoatRoughness:.20,envMapIntensity:.85,side:T.DoubleSide,
  });
  const stripe=new T.MeshStandardMaterial({color:accent,roughness:.49,metalness:.19,side:T.DoubleSide});
  const tail=new T.MeshPhysicalMaterial({
    color:0xc62724,emissive:0xc81514,emissiveIntensity:.42,clearcoat:.90,roughness:.24,side:T.DoubleSide,
  });
  const lens=new T.MeshPhysicalMaterial({color:0x3d171a,roughness:.26,clearcoat:.90,side:T.DoubleSide});
  const underRows=[
    [-2.22,.79,.62],[-2.106,1.00,.75],[-1.83,1.035,.84],[-1.43,1.055,.855],[-.88,1.00,.83],
    [-.40,.985,.855],[.45,.996,.866],[.91,1.064,.87],[1.40,1.078,.85],[1.81,1.046,.79],[2.095,1.012,.745],[2.225,.89,.659],
  ];
  loft(underRows,([w,h],z)=>{
    const d=Math.min(Math.abs(z+1.36),Math.abs(z-1.37));
    const arch=d<.443 ? Math.max(.246,.342+Math.sqrt(.443**2-d*d)) : .246;
    return [
      [-w*.92,arch,z],[-w*.990,arch+.017,z],[-w*1.005,mix(arch,h,.48),z],[-w*.983,h-.12,z],
      [-w*.923,h-.037,z],[-w*.70,h,z],[-w*.36,h+.017,z],[0,h+.024,z],
      [w*.36,h+.017,z],[w*.70,h,z],[w*.923,h-.037,z],[w*.983,h-.12,z],
      [w*1.005,mix(arch,h,.48),z],[w*.990,arch+.017,z],[w*.92,arch,z],
    ];
  },shell,body,92);
  piece(body,box,black,0,.267,0,1.76,.13,3.88);
  const nose=[[-.83,.27,-2.188],[-.94,.40,-2.187],[-.79,.63,-2.22],[-.55,.674,-2.233],[.55,.674,-2.233],[.79,.63,-2.22],[.94,.40,-2.187],[.83,.27,-2.188]];
  polygon(nose,shell,body);
  const rear=[
    [-.85,.28,2.21],[-.98,.39,2.18],[-.96,.57,2.215],[-.88,.67,2.228],[-.54,.688,2.238],
    [.54,.688,2.238],[.88,.67,2.228],[.96,.57,2.215],[.98,.39,2.18],[.85,.28,2.21],
  ];
  polygon(rear,shell,body);
  const cockpit=[
    [-1.02,.79,.855,.865],[-.85,.77,.88,1.04],[-.57,.692,.90,1.26],[-.31,.643,.91,1.40],
    [.02,.638,.92,1.425],[.44,.665,.92,1.40],[.78,.711,.91,1.30],[1.12,.763,.90,1.137],
    [1.46,.783,.858,.93],[1.59,.78,.843,.865],
  ].map(([z,w,b,t])=>[z,w,b,(t-.855)*roof+.855]);
  function canopyCoord(z,v){
    const [w,b,t]=profile(cockpit,z), m=Math.abs(v);
    return [w*v,b+(t-b)*Math.pow(Math.max(0,1-m**3.45),.82),z];
  }
  loft(cockpit,(_,z)=>[-1,-.91,-.77,-.57,-.30,0,.30,.57,.77,.91,1].map(u=>canopyCoord(z,u)),carbon,body,42);
  function pane(z0,z1,spread0,spread1,material,lift=.007){
    loft([[z0,spread0],[z1,spread1]],([w],z)=>[-1,-.74,-.5,-.25,0,.25,.5,.74,1].map(v=>{
      const p=canopyCoord(z,v*w);p[1]+=lift;return p;
    }),material,body,12);
  }
  pane(-.968,-.365,.90,.79,glass);
  pane(.532,1.452,.79,.94,glass);
  loft([[1.43,.67],[1.64,.77],[1.96,.89],[2.205,.84]],([w],z)=>{
    const [_,h]=profile(underRows,z);
    return [-1,-.75,-.40,0,.40,.75,1].map(u=>[u*w,h+.036-.017*u*u,z]);
  },carbon,body,22);
  if(index===0){
    for(const [a,b] of [[-.45,-.393],[-.365,-.335]]){
      loft([[-.33,0],[.497,0]],(_,z)=>[a,b].map(u=>{const p=canopyCoord(z,u);p[1]+=.008;return p;}),stripe,body,14);
    }
  }
  for(const s of [-1,1]){
    const points=[[-.757,.921],[-.352,.785],[.43,.797],[.72,.83],[1.26,.967],[-.68,.992]];
    const vertices=points.map(([z,u])=>{const p=canopyCoord(z,s*u);p[0]+=s*.016;p[1]+=.009;return p;});
    polygon(vertices,glass,body,[[0,0],[.27,1],[.7,1],[.86,.76],[1,0],[0,0]]);
    const pillar=piece(body,box,black,s*.581,1.14,.49,.055,.38,.032,false);
    pillar.rotation.z=s*.40;
    const rocker=piece(body,box,splitter,s*.985,.25,-.027,.14,.112,1.73);
    rocker.rotation.y=s*.008;
    piece(body,box,stripe,s*1.001,.318,-.025,.078,.023,1.63,false);
    const support=piece(body,box,black,s*.823,.945,-.641,.244,.046,.086);
    support.rotation.y=s*.20;
    const mirror=piece(body,new T.SphereGeometry(1,13,7),shell,s*.965,.982,-.655,.138,.068,.127);
    mirror.rotation.y=s*.18;
    piece(body,box,black,s*.994,.668,.33,.027,.027,.146,false);
    const headpoints=[[s*.47,.63,-2.219],[s*.58,.731,-2.165],[s*.933,.704,-2.088],[s*.882,.626,-2.186]];
    polygon(s===1 ? headpoints : headpoints.reverse(),glass,body);
    piece(body,box,headlight,s*.727,.674,-2.172,.322,.026,.041,false).rotation.y=-s*.20;
    const housing=[[s*.177,.713,2.257],[s*.809,.702,2.25],[s*.944,.713,2.19],
      [s*.954,.614,2.218],[s*.782,.585,2.266],[s*.249,.604,2.264]];
    polygon(housing,lens,body);
    const lamp=[[s*.229,.677,2.269],[s*.799,.670,2.269],[s*.936,.690,2.210],
      [s*.931,.656,2.229],[s*.790,.626,2.282],[s*.283,.639,2.281]];
    polygon(lamp,tail,body);
    const led=[[s*.423,.674,2.275],[s*.787,.664,2.276],[s*.926,.686,2.218],
      [s*.914,.670,2.232],[s*.782,.647,2.287],[s*.482,.655,2.284]];
    polygon(led,reflector,body);
    const corner=piece(body,box,vents,s*.786,.413,2.217,.279,.105,.082);
    corner.rotation.y=s*.24;
    piece(body,box,reflector,s*.781,.405,2.274,.184,.017,.011,false).rotation.y=s*.13;
    for(let j=0;j<2;j++){
      const pipe=piece(body,circle,exhaust,s*(.672+j*.135),.261,2.184,.056,.162,.056);
      pipe.rotation.x=Math.PI/2;
      const hole=piece(body,circle,vents,s*(.672+j*.135),.261,2.267,.043,.009,.043,false);
      hole.rotation.x=Math.PI/2;
    }
    for(const z of [-1.36,1.37]){
      const archPoints=[];
      for(let j=0;j<=14;j++){
        const a=.025+j/14*(Math.PI-.05);
        const localZ=z+Math.cos(a)*.443;
        const width=profile(underRows,localZ)[0];
        archPoints.push(new T.Vector3(s*width*.994,.346+Math.sin(a)*.437,localZ));
      }
      piece(body,new T.TubeGeometry(new T.CatmullRomCurve3(archPoints),16,.016,5,false),splitter,0,0,0,1,1,1,false);
    }
  }
  piece(body,box,vents,0,.441,-2.239,1.081,.170,.039);
  for(let i=0;i<5;i++)piece(body,box,splitter,0,.367+i*.033,-2.268,1.083,.012,.025,false);
  piece(body,box,splitter,0,.251,-2.207,1.93,.065,.36);
  piece(body,box,black,0,.271,2.150,1.79,.173,.303);
  for(let i=-4;i<=4;i++) {
    const fin=piece(body,box,splitter,i*.152,.221,2.177,.025,.088,.322);
    fin.rotation.y=i*.024;
  }
  const usePlate=index===0 ? plate : new T.MeshStandardMaterial({
    map:canvasTexture(220,68,(g,w,h)=>{
      g.fillStyle='#d8d6c0';g.fillRect(0,0,w,h);g.fillStyle='#293331';g.font='900 37px monospace';g.textAlign='center';g.fillText(config.name,w/2,48);
    }),roughness:.65,
  });
  piece(body,box,black,0,.438,2.252,.630,.190,.042);
  piece(body,basePlane,usePlate,0,.439,2.276,.534,.141,1,false);
  piece(body,box,splitter,0,.672,2.241,.344,.088,.035);
  const badge=piece(body,box,alloy,0,.663,2.268,.064,.042,.012,false);
  badge.rotation.z=Math.PI/4;
  piece(body,box,stripe,0,.663,2.276,.032,.018,.011,false);
  if(index===0){
    const decals=new T.MeshStandardMaterial({
      map:canvasTexture(512,80,(g,w,h)=>{
        g.clearRect(0,0,w,h);g.fillStyle='#2f3638';g.font='900 italic 41px system-ui';
        g.textAlign='left';g.fillText('MESA',8,51);g.textAlign='right';g.fillText('07',504,51);
        g.fillStyle='#879e41';g.fillRect(3,61,134,6);g.fillRect(433,61,72,6);
      }),transparent:true,depthWrite:false,roughness:.95,
    });
    piece(body,basePlane,decals,0,.481,2.239,1.676,.213,1,false);
    piece(body,box,stripe,-.366,.662,2.232,.105,.070,.03,false);
    piece(body,box,reflector,-.547,.243,2.27,.074,.047,.098,false);
  }
  if(wing){
    const deck=wing===2 ? 1.035 : .85;
    for(const s of [-1,1]){
      const stanchion=piece(body,box,splitter,s*.61,(deck+.75)/2,1.76,.079,deck-.69,.135);
      stanchion.rotation.x=-.20;
      piece(body,box,black,s*.985,deck-.021,1.786,.063,.146,.329);
    }
    const foil=piece(body,box,carbon,0,deck,1.77,2.00,.058,.308);
    foil.rotation.x=-.126;
    piece(body,box,splitter,0,deck+.025,1.914,2.0,.038,.055);
  }
  const brakeBar=piece(body,box,tail,0,1.306*roof,.767,.377,.018,.044,false);
  brakeBar.visible=false;
  const wheelParts=[];
  for(const s of [-1,1])for(const z of [-1.36,1.37])wheelParts.push(wheel(body,s,z,z<0));
  mergeBody(body,[brakeBar]);
  for(const wheel of wheelParts){
    mergeBody(wheel.spin,[]);
    mergeBody(wheel.steer,[]);
  }
  const shadow=piece(root,basePlane,carShadow,.08,.019,.08,3.22,5.43,1,false);
  shadow.rotation.x=-Math.PI/2;
  return {root,suspension,body,tail,brakeBar,wheels:wheelParts};
}
