import * as T from '../../_shared/three.module.js';

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function surface(kind, seed, size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', {willReadFrequently: true});
  const rng = random(seed);
  const rock = kind === 'rock' || kind === 'slab';
  const base = {slab:[79,85,83],rock:[78,83,83],alloy:[99,108,111],copper:[122,77,54],hide:[118,81,69]}[kind];
  const heights = new Float32Array(size * size);
  const frequencies = rock ? [5,13,31,76] : [7,19,57,103];
  const fields = frequencies.map(f => Float32Array.from({length:f*f},rng));
  const octaves = rock ? [30,23,15,10] : [19,13,8,5];
  const image = ctx.createImageData(size, size);
  function sample(x,y,field,frequency) {
    const ux=x*frequency/size, uy=y*frequency/size, ix=Math.floor(ux), iy=Math.floor(uy);
    const x0=ix%frequency, x1=(ix+1)%frequency, y0=(iy%frequency)*frequency, y1=((iy+1)%frequency)*frequency;
    let a=ux-ix, b=uy-iy;
    a=a*a*(3-2*a); b=b*b*(3-2*b);
    return (field[y0+x0]*(1-a)+field[y0+x1]*a)*(1-b)+(field[y1+x0]*(1-a)+field[y1+x1]*a)*b;
  }
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    let v=0;
    for (let i=0;i<fields.length;i++) v+=(sample(x,y,fields[i],frequencies[i])-.5)*octaves[i];
    const grain=(rng()-.5)*(rock?20:15);
    const brushed=rock?0:Math.sin(y*.83+x*.039)*2.6;
    const i=y*size+x, j=i*4;
    heights[i]=v*.72+grain*.18;
    image.data[j]=base[0]+v+grain+brushed;
    image.data[j+1]=base[1]+v+grain+brushed;
    image.data[j+2]=base[2]+v*.93+grain+brushed;
    image.data[j+3]=255;
  }
  ctx.putImageData(image,0,0);
  const detail = document.createElement('canvas');
  detail.width=detail.height=size;
  const ink=detail.getContext('2d',{willReadFrequently:true});
  function crack(path, width) {
    for (const [context,color,offset] of [[ctx,'#1a2528a5',0],[ctx,'#b8bfab3b',1.9],[ink,'#fff',0]]) {
      context.beginPath();
      path.forEach(([x,y],i)=> i ? context.lineTo(x+offset,y+offset) : context.moveTo(x+offset,y+offset));
      context.lineWidth=width;
      context.strokeStyle=color;
      context.stroke();
    }
  }
  if (kind==='slab') {
    const tile=size/4;
    for(let row=0;row<4;row++) for(let col=-1;col<4;col++) {
      const x=col*tile+(row%2)*tile/2,y=row*tile;
      ctx.fillStyle=rng()>.48?'#aea98b15':'#10191c29';
      ctx.fillRect(x,y,tile,tile);
      ctx.fillStyle='#cad6c34d';
      ctx.fillRect(x+2,y+2,tile-4,2);
      ctx.fillRect(x+3,y+2,2,tile-5);
      crack([[x,y],[x+tile*.48,y+1],[x+tile,y],[x+tile,y+tile]],4.5);
      if(rng()>.35) crack([[x+tile*.24,y],[x+tile*.29,y+18],[x+tile*.49,y+32],[x+tile*.43,y+56],[x+tile*.68,y+73]],1.8);
      for(let i=0;i<12;i++) {
        ctx.fillStyle=i%2?'#aca78238':'#16252970';
        ctx.fillRect(x+5+rng()*(tile-10),y+rng()*tile,1+rng()*5,1+rng()*3);
      }
    }
  } else if (kind==='rock') {
    for(let i=0;i<36;i++) {
      const x=rng()*size,y=rng()*size;
      crack([[x,y],[x+rng()*30,y+9],[x+15+rng()*44,y+4],[x+25+rng()*68,y+22]],.8+rng()*1.6);
    }
  } else {
    for (let i=0;i<180;i++) {
      const x=rng()*size,y=rng()*size, length=4+rng()*29;
      ctx.strokeStyle=i%4?'#d3d8ce31':'#0b16196a';ctx.lineWidth=.5+rng();
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+length,y+length*(kind==='hide'?.52:.09));ctx.stroke();
    }
    if (kind!=='hide') {
      ctx.strokeStyle='#040b0f80'; ctx.lineWidth=4;ctx.strokeRect(5,5,size-10,size-10);
      ctx.strokeStyle='#cdd2bf90';ctx.lineWidth=1;ctx.strokeRect(7,7,size-14,size-14);
      for(const x of [14,size-15]) for(const y of [14,size-15]) {
        ctx.fillStyle='#182023';ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#dbceb580';ctx.fillRect(x-2,y-2,4,1);
      }
    }
  }
  const scratches=ink.getImageData(0,0,size,size).data;
  for(let i=0;i<heights.length;i++) heights[i]-=scratches[i*4+3]*.047;
  const makeMap=(normal)=>{
    const c=document.createElement('canvas');
    c.width=c.height=size;
    const out=c.getContext('2d'), pixels=out.createImageData(size,size);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const i=y*size+x,j=i*4;
      if(normal){
        const dx=(heights[y*size+(x+size-1)%size]-heights[y*size+(x+1)%size])*(rock?.050:.034);
        const dy=(heights[(y+size-1)%size*size+x]-heights[(y+1)%size*size+x])*(rock?.050:.034);
        const len=1/Math.hypot(dx,dy,1);
        pixels.data[j]=(dx*len+1)*127.5;
        pixels.data[j+1]=(1-dy*len)*127.5;
        pixels.data[j+2]=(len+1)*127.5;
      } else {
        const value=(rock?209:kind==='hide'?192:143)+heights[i]*2+rng()*22;
        pixels.data[j]=pixels.data[j+1]=pixels.data[j+2]=value;
      }
      pixels.data[j+3]=255;
    }
    out.putImageData(pixels,0,0);
    return c;
  };
  return {map:canvasTexture(canvas,true), normalMap:canvasTexture(makeMap(true)), roughnessMap:canvasTexture(makeMap(false))};
}

export function canvasTexture(canvas,srgb=false){
  const texture=new T.CanvasTexture(canvas);
  if(srgb) texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=T.RepeatWrapping;texture.wrapT=T.RepeatWrapping;texture.anisotropy=8;
  return texture;
}

// Vertex lighting keeps the same palette usable when Chrome rasterizes WebGL on the CPU.
export function compactLighting(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vVaultLight;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>', `
      vec3 n=normalize(transpose(mat3(viewMatrix))*transformedNormal);
      vec3 world=(modelMatrix*vec4(transformed,1.)).xyz;
      float key=max(0.,dot(n,vec3(-.48,.78,.41)));
      float edge=max(0.,dot(n,vec3(.27,.43,-.86)));
      float sky=.40+.42*max(n.y,0.);
      vec3 blue=vec3(.56,.75,.88)*(sky+key*1.10);
      vec3 warm=vec3(.45,.27,.15)*(max(-n.y,0.)*.41+edge*.63+.41);
      vec3 source=vec3(0.,3.3,-15.2)-world;
      vec3 fire=vec3(1.45,.52,.16)*(max(0.,dot(n,normalize(source)))*15./(16.+dot(source,source)));
      vec3 bounced=vec3(.14,.25,.28)*max(0.,dot(n,vec3(.59,.12,.81)));
      vec3 h=normalize(normalize(cameraPosition-world)+vec3(-.48,.78,.41));
      float sheen=pow(max(0.,dot(n,h)),11.);
      float heat=clamp(1.-length(source.xz)/17.,0.,1.);
      vVaultLight=blue+warm+fire+bounced+vec3(.29,.31,.35)*sheen+vec3(.24,.077,.014)*heat;

      #include <project_vertex>
    `);
    shader.fragmentShader='varying vec3 vVaultLight;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace(
      'reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance',
      'diffuseColor.rgb * vVaultLight + totalEmissiveRadiance'
    );
  };
  return material;
}

export function artMaterials(lite=false){
  const stone=surface('rock',432), slate=surface('slab',81,1024), alloy=surface('alloy',57);
  const copper=surface('copper',61), hide=surface('hide',119);
  const paint=(color,source,roughness=.85,metalness=.1,normal=.72)=>{
    if(lite){
      source.map.anisotropy=1;
      return compactLighting(new T.MeshLambertMaterial({color,map:source.map}));
    }
    return new T.MeshStandardMaterial({color,...source,roughness,metalness,normalScale:new T.Vector2(normal,normal)});
  };
  const plain=(color,roughness=.7,metalness=.3)=>lite
    ?compactLighting(new T.MeshLambertMaterial({color}))
    :new T.MeshStandardMaterial({color,roughness,metalness});
  const glow=(color)=>new T.MeshBasicMaterial({color,toneMapped:false});
  for(const texture of Object.values(slate)) texture.repeat.set(8,8);
  return {
    floor:paint(0xd2ded7,slate,1,.13,.55), stone:paint(0xa9c2c5,stone,.97,.07,.72),
    lightStone:paint(0xf4e9d5,stone,.94,.12,.65), cutStone:paint(0x63747c,stone,.92,.2,.63),
    steel:paint(0xb1c4c6,alloy,.78,.55,.61), metal:paint(0x596e76,alloy,.84,.47,.61),
    steelFace:plain(0x677c82,.47,.62), black:plain(0x182126,.8,.46), recess:plain(0x081115,.86,.15),
    brass:plain(0x9e7852,.53,.67), rust:paint(0xb57748,copper,.78,.49,.53),
    ironRed:paint(0xb0503b,copper,.92,.23,.73), bone:paint(0xc4b195,hide,.94,.13,.65),
    skin:paint(0xd08471,hide,.7,.14,.75), tendon:paint(0x8b393d,hide,.9,.15,.66),
    shoulder:paint(0x9b9790,alloy,.57,.46,.65), gunBlack:paint(0x718082,alloy,.74,.49,.57),
    gunSteel:paint(0xc6cfd2,alloy,.57,.61,.42), gunWarm:paint(0xe7bd83,copper,.58,.52,.41),
    gunGrip:paint(0x5e696c,alloy,1,.18,.63), glove:paint(0x59615a,hide,.88,.16,.67),
    cyan:glow(0x54d6e6), ice:glow(0xd3ffff), amber:glow(0xff9d47), hot:glow(0xffdf9e),
    red:glow(0xff4e35), paleRed:glow(0xff9d68), green:glow(0x8befb2)
  };
}

const geometryCache=new Map();
export const cube=new T.BoxGeometry(1,1,1);
const ball=new T.SphereGeometry(1,16,10);
const facets=new T.IcosahedronGeometry(1,1);

export function mesh(parent, geometry, material, x=0,y=0,z=0, sx=1,sy=1,sz=1){
  const obj=new T.Mesh(geometry,material);
  obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);
  parent.add(obj);
  return obj;
}

export const box=(parent,m,x,y,z,w,h,d)=>mesh(parent,cube,m,x,y,z,w,h,d);
export const sphere=(parent,m,x,y,z,w,h,d)=>mesh(parent,ball,m,x,y,z,w,h,d);
export const rock=(parent,m,x,y,z,w,h,d)=>mesh(parent,facets,m,x,y,z,w,h,d);

export function plate(parent,mat,x,y,z,w,h,d,chamfer=.065){
  const b=Math.min(chamfer,w*.23,h*.23,d*.39), key=[w,h,d,b].join('/');
  if(!geometryCache.has(key)){
    const shape=new T.Shape();
    shape.moveTo(-w/2+b,-h/2+b);
    shape.lineTo(w/2-b,-h/2+b);shape.lineTo(w/2-b,h/2-b);
    shape.lineTo(-w/2+b,h/2-b);shape.closePath();
    const geo=new T.ExtrudeGeometry(shape,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:1,steps:1});
    geo.translate(0,0,-d/2+b);
    const uv=geo.getAttribute('uv');
    for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)/Math.max(w,.2)+.5,uv.getY(i)/Math.max(h,.2)+.5);
    geometryCache.set(key,geo);
  }
  return mesh(parent,geometryCache.get(key),mat,x,y,z);
}

export function tube(parent,mat,x,y,z,top,bottom,length,sides=10){
  const key=[top,bottom,length,sides].join('/');
  if(!geometryCache.has(key)) geometryCache.set(key,new T.CylinderGeometry(top,bottom,length,sides));
  return mesh(parent,geometryCache.get(key),mat,x,y,z);
}

const vertical=new T.Vector3(0,1,0);
export function between(parent,mat,a,b,r1,r2=r1,sides=8){
  const start=new T.Vector3(...a), end=new T.Vector3(...b);
  const direction=end.clone().sub(start), length=direction.length();
  const key=[r2,r1,sides].join('/');
  if(!geometryCache.has(key)) geometryCache.set(key,new T.CylinderGeometry(r2,r1,1,sides));
  const part=mesh(parent,geometryCache.get(key),mat,(start.x+end.x)/2,(start.y+end.y)/2,(start.z+end.z)/2,1,length,1);
  part.quaternion.setFromUnitVectors(vertical,direction.normalize());
  return part;
}

export function beam(parent,mat,a,b,width,depth){
  const direction=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
  const part=box(parent,mat,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,width,direction.length(),depth);
  part.quaternion.setFromUnitVectors(vertical,direction.normalize());
  return part;
}

export function band(parent,material,x,y,z,radius,width,depth=.03,segments=40,arc=Math.PI*2){
  const part=mesh(parent,new T.RingGeometry(radius-width,radius,segments,1,0,arc),material,x,y+depth,z);
  part.rotation.x=-Math.PI/2;
  return part;
}

export function haloTexture(){
  const c=document.createElement('canvas');c.width=c.height=128;
  const a=c.getContext('2d'),gradient=a.createRadialGradient(64,64,0,64,64,64);
  for(const [v,alpha] of [[0,1],[.11,.8],[.29,.29],[.54,.085],[1,0]]) gradient.addColorStop(v,`rgba(255,255,255,${alpha})`);
  a.fillStyle=gradient;a.fillRect(0,0,128,128);
  const tex=canvasTexture(c);
  tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
  return tex;
}

export function glowSprite(parent,texture,color,x,y,z,width,height=width,opacity=.65){
  const sprite=new T.Sprite(new T.SpriteMaterial({
    map:texture,color,opacity,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false
  }));
  sprite.position.set(x,y,z);sprite.scale.set(width,height,1);parent.add(sprite);
  return sprite;
}

export function contactShadow(parent,texture,x,z,width,depth=width,opacity=.54,y=.025){
  const mat=new T.MeshBasicMaterial({map:texture,color:0x000609,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const p=mesh(parent,new T.PlaneGeometry(1,1),mat,x,y,z,width,depth,1);
  p.rotation.x=-Math.PI/2;
  return p;
}

// Merge rigid geometry by material. Moving joints and transparent effects use separate groups.
export function batch(group, palette=null, lit=palette?.lit) {
  group.updateMatrixWorld(true);
  const inverse=group.matrixWorld.clone().invert();
  const batches=new Map(), sources=[];
  group.traverse(part=>{
    if(!part.isMesh || part.material.transparent || Array.isArray(part.material)) return;
    sources.push(part);
    const matrix=inverse.clone().multiply(part.matrixWorld), normals=new T.Matrix3().getNormalMatrix(matrix);
    const {position,normal,uv}=part.geometry.attributes, index=part.geometry.index;
    const author=part.material;
    const output=palette ? (author.isMeshBasicMaterial ? palette.glow : lit) : author;
    if(!batches.has(output)) batches.set(output,{positions:[],normals:[],uvs:[],indices:[],colors:[]});
    const out=batches.get(output), offset=out.positions.length/3;
    const frame=palette?.frames.get(author)??palette?.blank;
    const v=new T.Vector3();
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(matrix);
      out.positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,i).applyMatrix3(normals).normalize();
      out.normals.push(v.x,v.y,v.z);
      const u=uv?.getX(i)??0,t=uv?.getY(i)??0;
      if(frame){
        out.uvs.push(frame.x+T.MathUtils.clamp(u,0,1)*frame.w,frame.y+T.MathUtils.clamp(t,0,1)*frame.h);
        out.colors.push(author.color.r,author.color.g,author.color.b);
      }else out.uvs.push(u,t);
    }
    const count=index?.count??position.count;
    for(let i=0;i<count;i++) out.indices.push(offset+(index?index.getX(i):i));
  });
  sources.forEach(part=>part.removeFromParent());
  for(const [material,data] of batches) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(data.positions,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(data.normals,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(data.uvs,2));
    if(data.colors.length) geometry.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));
    geometry.setIndex(data.indices);geometry.computeBoundingSphere();
    const part=new T.Mesh(geometry,material);
    part.receiveShadow=true;
    group.add(part);
  }
}


// The small moving parts share one PBR atlas so each animated joint needs only
// an opaque draw and, for lamps and eyes, an emissive draw.
export function actorPalette(materials){
  const sources=[null,...new Set(materials.filter(m=>!m.isMeshBasicMaterial))];
  const cell=256,size=1024,cols=size/cell;
  const layers=['map','normalMap','roughnessMap'].map(key=>{
    const c=document.createElement('canvas');c.width=c.height=size;
    return {canvas:c,ctx:c.getContext('2d'),key};
  });
  const frames=new Map();
  for(const [i,m] of sources.entries()){
    const x=i%cols*cell,y=Math.floor(i/cols)*cell;
    const frame={x:(x+2)/size,y:(size-y-cell+2)/size,w:(cell-4)/size,h:(cell-4)/size};
    frames.set(m,frame);
    for(const {ctx,key} of layers){
      const base=key==='map'?'#fff':key==='normalMap'?'#8080ff':'#c9c9c9';
      ctx.fillStyle=base;ctx.fillRect(x,y,cell,cell);
      if(m?.[key]?.image) ctx.drawImage(m[key].image,x,y,cell,cell);
    }
  }
  const textures=Object.fromEntries(layers.map(({canvas,key})=>[key,canvasTexture(canvas,key==='map')]));
  Object.values(textures).forEach(texture=>{texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;texture.anisotropy=4;});
  const lit=materials[0].isMeshLambertMaterial
    ?compactLighting(new T.MeshLambertMaterial({map:textures.map,vertexColors:true}))
    :new T.MeshStandardMaterial({...textures,metalness:.37,roughness:.86,vertexColors:true,normalScale:new T.Vector2(.63,.63)});
  if(lit.isMeshLambertMaterial) textures.map.anisotropy=1;
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  return {frames,blank:frames.get(null),lit,glow};
}
