import * as T from '../../_shared/three.module.js';

export const TAU=Math.PI*2;
export function random(seed=1){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function canvas(w,h=w){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
export function texture(c,repeat=false){let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t}
const hash=(i,j,s)=>{let n=Math.imul(i+1327,982451653)^Math.imul(j+2917,1597334677)^s;n=Math.imul(n^(n>>>16),2246822507);return ((n^(n>>>13))>>>0)/4294967295};
function noise(x,y,size,seed){let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);a=(a%size+size)%size;b=(b%size+size)%size;const n=hash(a,b,seed),m=hash((a+1)%size,b,seed),o=hash(a,(b+1)%size,seed),p=hash((a+1)%size,(b+1)%size,seed);return (n*(1-u)+m*u)*(1-v)+(o*(1-u)+p*u)*v}
export function surface(kind,base,metalness=0,scale=1){
 const n=256,c=canvas(n),ctx=c.getContext('2d'),d=ctx.createImageData(n,n),heights=new Float32Array(n*n),rng=random(913+kind.length),s=kind.charCodeAt(0)*73,stone=['stone','slab','rock','brick'].includes(kind),flesh=kind==='sinew';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=y*n+x;let fx=x/n,fy=y/n;
  let broad=noise(fx*4,fy*4,4,s),grain=noise(fx*32,fy*32,32,s+1),mid=noise(fx*12,fy*12,12,s+4),fine=rng();
  let h=broad*.43+mid*.32+grain*.18+fine*.07,shade=.65+h*.72;
  if(stone){let seam=Math.abs(mid+0.32*broad-.66);shade-=Math.max(0,1-seam*33)*.19;shade+=(fine-.5)*.17;h-=Math.max(0,1-seam*33)*.16;
   if(kind==='brick'||kind==='slab'){const rows=kind==='brick'?4:2,col=kind==='brick'?2:2;const ry=fy*rows,rx=fx*col+(Math.floor(ry)%2)*.5;
    let edge=Math.min((ry%1)/rows,(1-ry%1)/rows,(rx%1)/col,(1-rx%1)/col)+(grain-.5)*.012;
    if(edge<.008){h-=.31;shade*=.41}else if(edge<.016){shade*=1.18;h+=.09}
    shade+=.14*(hash(Math.floor(rx)%col,Math.floor(ry),s)-.5);
   }
  }else if(flesh){let ridge=Math.sin(fx*80+mid*15+broad*18);shade+=ridge*.115;h+=ridge*.11}
  else{h=h*.35+fine*.05;shade=.78+broad*.27+(noise(fx*64,fy*4,64,s)-.5)*.14+(fine-.5)*.11}
  const k=i*4;let flake=0;
  if(!stone&&!flesh){flake=Math.max(0,grain*.54+mid*.27+broad*.19-.615)*2.15;shade+=flake*.35;
   if(kind==='steel'||kind==='iron'){shade+=(fine-.5)*.12;h+=flake*.12}}
  d.data[k]=base[0]*shade+(broad-.5)*9+flake*55;d.data[k+1]=base[1]*shade+flake*25;d.data[k+2]=base[2]*shade+flake*10;d.data[k+3]=255;heights[i]=h
 }
 ctx.putImageData(d,0,0);
 ctx.lineCap='round';
 for(let i=0;i<(stone?95:150);i++){let x=rng()*n,y=rng()*n,l=rng()*(stone?21:36)+1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l*.4,y+l*(stone?.25:.04));ctx.lineTo(x+l,y+l*(stone?.14:.065));ctx.strokeStyle=i%4?'rgba(16,10,13,.17)':'rgba(239,217,186,.24)';ctx.lineWidth=rng()*.9+.25;ctx.stroke()}
 const normal=canvas(n),nc=normal.getContext('2d'),nd=nc.createImageData(n,n),rough=canvas(n),rc=rough.getContext('2d'),rd=rc.createImageData(n,n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=y*n+x,k=i*4,dx=(heights[y*n+(x+1)%n]-heights[y*n+(x+n-1)%n])*1.7,dy=(heights[((y+1)%n)*n+x]-heights[((y+n-1)%n)*n+x])*1.7;
 nd.data.set([clamp(128-dx*128,0,255),clamp(128+dy*128,0,255),250,255],k);let val=clamp((stone?160:109)+heights[i]*90,0,255);rd.data.set([val,val,val,255],k)}
 nc.putImageData(nd,0,0);rc.putImageData(rd,0,0);let map=texture(c,true),normalMap=texture(normal,true),roughnessMap=texture(rough,true);normalMap.colorSpace=roughnessMap.colorSpace=T.NoColorSpace;
 for(let t of [map,normalMap,roughnessMap]){t.repeat.set(scale,scale);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter}
 return new T.MeshStandardMaterial({map,normalMap,normalScale:new T.Vector2(stone?.72:.42,stone?.72:.42),roughnessMap,roughness:stone?.97:.85,metalness})
}
export const basic=(c)=>new T.MeshBasicMaterial({color:c});
export const lit=(c,m=0,r=.65)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
export function mesh(p,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o}
export function group(p,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);p.add(g);return g}
export function box(p,m,x,y,z,w,h,d){return mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)}
export function oval(p,m,x,y,z,w,h,d,seg=12){let o=mesh(p,new T.SphereGeometry(1,seg,Math.max(6,Math.round(seg*.61))),m,x,y,z);o.scale.set(w,h,d);return o}
export function cyl(p,m,x,y,z,top,bottom,h,seg=12){return mesh(p,new T.CylinderGeometry(top,bottom,h,seg),m,x,y,z)}
export function rod(p,m,a,b,r1,r2=r1,n=8){let v=new T.Vector3(...a),w=new T.Vector3(...b),u=w.clone().sub(v),o=cyl(p,m,0,0,0,r2,r1,u.length(),n);o.position.copy(v.add(w).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.normalize());return o}
// Horizontal cross sections define bevels, changing proportions, and the centerline of a sculpt.
export function loft(p,m,rings,n=10,phase=0,smooth=true){let v=[],uv=[],idx=[];
 for(let j=0;j<rings.length;j++){let [x,y,z,rx,rz]=rings[j];for(let i=0;i<=n;i++){let a=TAU*i/n+phase;v.push(x+Math.cos(a)*rx,y,z+Math.sin(a)*rz);uv.push(i/n,j/(rings.length-1))}}
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){let a=j*(n+1)+i,b=a+n+1;idx.push(a,b,a+1,b,b+1,a+1)}
 for(let i=1;i<n-1;i++){let a=(rings.length-1)*(n+1);idx.push(0,i,i+1,a,a+i+1,a+i)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);if(!smooth)g=g.toNonIndexed();g.computeVertexNormals();return mesh(p,g,m)}
export function panel(p,m,coords,depth,z=0){let shape=new T.Shape();shape.moveTo(...coords[0]);for(let i=1;i<coords.length;i++)shape.lineTo(...coords[i]);shape.closePath();let g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:2});return mesh(p,g,m,0,0,z)}
export function tube(p,m,points,r=.1,n=6){let curve=new T.CatmullRomCurve3(points.map(a=>new T.Vector3(...a)));return mesh(p,new T.TubeGeometry(curve,points.length*4,r,n,false),m)}
// Bake rigid parts into material batches. Child pivots stay separate for animation.
export function bake(root,chunkSize=0){root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert(),groups=new Map(),remove=[];
 for(let o of [...root.children]){if(!o.isMesh||Array.isArray(o.material))continue;let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
 const mat=o.material,tag=chunkSize?mat.uuid+'|'+Math.floor(o.position.x/chunkSize)+'|'+Math.floor(o.position.z/chunkSize):mat.uuid;let a=groups.get(tag);if(!a){a={m:mat,p:[],n:[],u:[],c:[]};groups.set(tag,a)}
 if(!g.attributes.normal)g.computeVertexNormals();for(const [k,attr] of [['p','position'],['n','normal'],['u','uv']]){let ar=g.attributes[attr];if(ar){for(let j=0;j<ar.array.length;j++)a[k].push(ar.array[j])}else if(k==='u')for(let j=0;j<g.attributes.position.count;j++)a.u.push(0,0)}
 if(g.attributes.color){for(let value of g.attributes.color.array)a.c.push(value)}
 g.dispose();remove.push(o)}
 for(let o of remove){root.remove(o);o.geometry.dispose()}
 for(let a of groups.values()){let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(a.u,2));if(a.c.length===a.p.length)g.setAttribute('color',new T.Float32BufferAttribute(a.c,3));g.computeBoundingSphere();mesh(root,g,a.m)}return root}
export function flatten(root,chunkSize=0){root.updateWorldMatrix(true,true);let all=[];root.traverse(o=>{if(o.isMesh)all.push(o)});for(let o of all)if(o.parent!==root)root.attach(o);for(let o of [...root.children])if(!o.isMesh)root.remove(o);return bake(root,chunkSize)}
export function glowMap(){let c=canvas(64),g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'#fff');gr.addColorStop(.16,'rgba(255,255,255,.9)');gr.addColorStop(.43,'rgba(255,255,255,.3)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return texture(c)}
export function contactMap(){const c=canvas(128),ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,63);g.addColorStop(0,'rgba(12,5,10,.90)');g.addColorStop(.48,'rgba(15,7,11,.65)');g.addColorStop(1,'rgba(15,7,11,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return texture(c)}
export function groundUV(g,size=3.3){let p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));if(b>a&&b>c)uv.setXY(i,x/size,-z/size);else if(a>c)uv.setXY(i,z/size,y/size);else uv.setXY(i,x/size,y/size)}}
export function makeEnv(){let c=canvas(256,128),ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,0,128);g.addColorStop(0,'#c5b0bf');g.addColorStop(.30,'#aba7be');g.addColorStop(.48,'#e6ab7c');g.addColorStop(.55,'#594343');g.addColorStop(1,'#241b21');ctx.fillStyle=g;ctx.fillRect(0,0,256,128);ctx.fillStyle='#ffe8cd';ctx.fillRect(26,36,50,8);ctx.fillStyle='#d0dcf2';ctx.fillRect(135,24,27,18);let t=texture(c);t.mapping=T.EquirectangularReflectionMapping;return t}
// Bake static albedo, normals and roughness into a lighted texture for software WebGL.
// Dynamic materials retain their emissive channel for damage and stagger feedback.
export function optimizeSoftware(scene,cache,weapon=false){
 const light=new T.Vector3(-.37,.70,-.61).normalize(),fill=new T.Vector3(.41,.58,.68).normalize();
 scene.updateMatrixWorld(true);scene.traverse(o=>{
  const mat=o.material;if(!mat?.isMeshStandardMaterial)return;
  let source=mat.map,base=source?.image,newMap=source;
  if(base&&mat.normalMap&&base.getContext){
   if(cache.has(mat.map))newMap=cache.get(mat.map);
   else{let c=canvas(base.width,base.height),ctx=c.getContext('2d'),d=base.getContext('2d').getImageData(0,0,c.width,c.height),nd=mat.normalMap.image.getContext('2d').getImageData(0,0,c.width,c.height).data,rd=mat.roughnessMap?.image?.getContext('2d').getImageData(0,0,c.width,c.height).data;
    for(let i=0;i<d.data.length;i+=4){let nx=nd[i]/127.5-1,ny=nd[i+1]/127.5-1,shade=1+clamp(nx*.13-ny*.18,-.10,.10)+(rd?(rd[i]/255-.7)*.17:0);for(let k=0;k<3;k++)d.data[i+k]*=shade}
    ctx.putImageData(d,0,0);newMap=texture(c,true);newMap.anisotropy=2;newMap.repeat.copy(source.repeat);cache.set(source,newMap)}
  }
  let geom=o.geometry;
  {const norm=geom.attributes.normal,oc=geom.attributes.color,col=new Float32Array(norm.count*3),n=new T.Vector3(),l=new T.Vector3(),matrix=new T.Matrix3().getNormalMatrix(o.matrixWorld);
  for(let i=0;i<norm.count;i++){n.fromBufferAttribute(norm,i).applyMatrix3(matrix).normalize();let direct=Math.max(0,n.dot(light)),fillAmt=Math.max(0,n.dot(fill)),ambient=.43+.13*n.y,bright=ambient+.82*direct+.22*fillAmt;
   let spec=mat.metalness*Math.pow(Math.max(0,n.dot(l.set(-.19,.94,.28))),6)*1.3;let b=oc?[oc.getX(i),oc.getY(i),oc.getZ(i)]:[1,1,1];
   col[i*3]=b[0]*(bright*1.03+direct*.35+spec*1.3);col[i*3+1]=b[1]*(bright*.87+direct*.16+spec*1.2);col[i*3+2]=b[2]*(bright*.83+fillAmt*.13+spec*1.20);
   if(weapon&&mat.metalness>.1){
    const facing=Math.abs(n.dot(l.set(.65,-.14,.745).normalize())),metalReflection=Math.max(0,1-Math.abs(facing-.59)*6.0)*.11+Math.pow(1-facing,3)*.085;
    col[i*3]=(col[i*3]*.71)+metalReflection*1.19;
    col[i*3+1]=col[i*3+1]*.71+metalReflection*1.04;
    col[i*3+2]=col[i*3+2]*.73+metalReflection;
   }
  }geom.setAttribute('color',new T.Float32BufferAttribute(col,3));}
  let m=new T.MeshBasicMaterial({map:newMap,color:mat.color,vertexColors:true,side:mat.side,alphaTest:mat.alphaTest,transparent:mat.transparent,opacity:mat.opacity,fog:mat.fog});
  if(mat.emissiveIntensity&&mat.emissive.getHex()){m.color.r+=mat.emissive.r*mat.emissiveIntensity*.54;m.color.g+=mat.emissive.g*mat.emissiveIntensity*.54;m.color.b+=mat.emissive.b*mat.emissiveIntensity*.54}
  o.material=m;
 })
}
