import * as T from '../../_shared/three.module.js';
import { seeded, corridorX } from './course.js';

const r=seeded(30116), between=(a,b)=>a+(b-a)*r();
const color = hex => new T.Color(hex);
function canvas(w,h) {
  const c=document.createElement('canvas'); c.width=w; c.height=h; return c;
}
function texture(c) {
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace; t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=4;
  return t;
}
// Independent facade plates keep the window scale consistent across differently sized towers.
function facade(style) {
  const c=canvas(512,512), g=c.getContext('2d'), e=canvas(512,512), light=e.getContext('2d');
  const palettes = [
    ['#615455','#82706b','#373640','#aa9990'],['#3f4e60','#526175','#283748','#79838c'],
    ['#756b64','#968a79','#413c40','#b4a38f'],['#4f3e40','#71544d','#302c34','#997665'],
    ['#47505b','#6a7180','#2c3744','#858999'],['#6c6363','#8a7871','#3b393f','#aca09a'],
    ['#393f51','#5b6174','#282e3b','#9096a0'],['#775745','#8a6d57','#493a36','#a0876b']
  ];
  const [wall,cap,shade,trim]=palettes[style];
  light.fillStyle='#000';light.fillRect(0,0,512,512);
  g.fillStyle=wall;g.fillRect(0,0,512,512);
  const cols=16, rows=16, cw=32, ch=32;
  const glass=style===1||style===4||style===6;
  for(let j=0;j<rows;j++) {
    const office=r(),rowShift=r(), streak=r();
    if(!glass) {
      g.fillStyle='rgba(15,14,23,.18)';g.fillRect(0,j*ch,512,2);
      g.fillStyle='rgba(255,226,187,.11)';g.fillRect(0,j*ch+2,512,1);
    }
    for(let i=0;i<cols;i++) {
      const x=i*cw,y=j*ch, margin=glass?2:style===0?6:5, top=glass?3:5;
      const w=cw-margin*2, h=ch-top-(glass?5:6), ax=x+margin,ay=y+top;
      if(!glass) {
        g.fillStyle=shade;g.fillRect(ax-2,ay-2,w+4,h+4);
        g.fillStyle=trim;g.fillRect(ax-2,ay+h+1,w+4,2);
      }
      const lit=r()<(glass?.28:.31)+office*.31;
      const mood=r();
      const hue=lit?(mood<.24?between(203,218):mood<.78?between(30,44):between(12,24)):between(212,255);
      const sat=lit?between(8,32):between(8,24);
      const lum=lit?between(45,82):between(17,32)+(rowShift-.5)*8;
      const grad=g.createLinearGradient(ax,ay,ax+w*.3,ay+h);
      grad.addColorStop(0,'hsl('+hue+' '+sat+'% '+Math.min(96,lum+7)+'%)');
      grad.addColorStop(.38,'hsl('+hue+' '+sat+'% '+lum+'%)');
      grad.addColorStop(1,'hsl('+hue+' '+sat+'% '+lum*.69+'%)');
      g.fillStyle=grad;g.fillRect(ax,ay,w,h);
      if(glass && !lit) {
        g.fillStyle='rgba(153,161,190,.14)';g.fillRect(ax+1,ay+1,w-2,h*.34);
        g.fillStyle='rgba(36,37,50,.26)';g.fillRect(ax+w*.57,ay+3,w*.37,h*.8);
      }
      if(lit) {
        light.fillStyle='hsl('+hue+' '+sat+'% '+(lum*.83)+'%)';light.fillRect(ax,ay,w,h);
        g.fillStyle='rgba(255,249,220,.63)';g.fillRect(ax+2,ay+2,w*(.38+streak*.4),1.5);
        if(r()<.66) {
          const a=between(.2,.8)*w; const height=between(.15,.65)*h;
          g.fillStyle='rgba(34,37,45,.46)';g.fillRect(ax+a,ay+h-height,between(2,5),height);
          light.fillStyle='#39383b';light.fillRect(ax+a,ay+h-height,3,height);
        }
        if(r()<.32) {
          const height=Math.floor(r()*(h-2))+2;
          g.fillStyle='rgba(118,113,115,.70)';g.fillRect(ax,ay,w,height);
          for(let k=2;k<height;k+=3){g.fillStyle='rgba(41,42,51,.22)';g.fillRect(ax,ay+k,w,1);}
          light.fillStyle='#30313a';light.fillRect(ax,ay,w,height);
        }
      }
      if(glass||style===5) {
        g.fillStyle=shade;g.fillRect(ax+w*.52,ay,2,h);light.fillStyle='#0a0b0e';light.fillRect(ax+w*.52,ay,2,h);
      }
      if(!glass&&i%3===0) {
        g.fillStyle=cap;g.fillRect(x,y,3,ch);
        g.fillStyle='rgba(24,19,26,.23)';g.fillRect(x+3,y,2,ch);
      }
      if(glass){g.fillStyle=trim;g.fillRect(x,y,1,ch);g.fillStyle=shade;g.fillRect(x,y+ch-4,cw,4);}
    }
  }
  // Weathering and fine aggregate remain visible on close approaches.
  const data=g.getImageData(0,0,512,512);
  for(let i=0;i<data.data.length;i+=4){
    const n=(r()-.5)*10;for(let k=0;k<3;k++)data.data[i+k]+=n;
    const x=(i/4)%32,y=Math.floor(i/2048)%32;
    data.data[i+3]=(x>= (glass?2:6)&&x<=32-(glass?2:6)&&y>=(glass?3:5)&&y<=32-(glass?5:6))?240:128;
  }
  g.putImageData(data,0,0);
  return {map:texture(c),emissive:texture(e)};
}
function roofTexture() {
  const c=canvas(256,256),g=c.getContext('2d');
  g.fillStyle='#65616a';g.fillRect(0,0,256,256);
  for(let n=0;n<9500;n++) {
    g.fillStyle=r()>.5?'rgba(239,220,195,.14)':'rgba(24,27,33,.14)';
    g.fillRect(r()*256,r()*256,between(.5,2),between(.5,2));
  }
  for(let n=0;n<256;n+=32){
    g.fillStyle='#47464f';g.fillRect(n,0,1.4,256);g.fillRect(0,n,256,1);
    g.fillStyle='rgba(232,222,200,.19)';g.fillRect(n+1.5,0,1,256);
  }
  return texture(c);
}
// Small pools of warm light sit directly below each street luminaire.
function lightPoolTexture() {
  const c=canvas(96,96),g=c.getContext('2d'),grad=g.createRadialGradient(48,48,0,48,48,48);
  grad.addColorStop(0,'rgba(255,198,126,.40)');grad.addColorStop(.24,'rgba(246,177,104,.22)');grad.addColorStop(1,'rgba(203,154,91,0)');
  g.fillStyle=grad;g.fillRect(0,0,96,96);return texture(c);
}
function lawnTexture() {
  const c=canvas(384,384),g=c.getContext('2d');g.fillStyle='#46503b';g.fillRect(0,0,384,384);
  for(let n=0;n<5500;n++){g.fillStyle=r()>.47?'rgba(104,110,71,.23)':'rgba(22,43,39,.17)';g.fillRect(r()*384,r()*384,between(1,6),between(1,5));}
  for(let n=0;n<2;n++){
    g.beginPath();g.moveTo(n?0:165,n?218:0);
    if(n)g.bezierCurveTo(120,190,196,257,384,170);else g.bezierCurveTo(85,113,214,188,263,384);
    g.lineWidth=10;g.strokeStyle='#706b5c';g.stroke();g.lineWidth=5;g.strokeStyle='#929080';g.stroke();
  }
  return texture(c);
}
function batch() {return {p:[],n:[],uv:[],c:[],i:[]};}
function quad(b,a,c,d,e,normal,us,vs,tint) {
  const idx=b.p.length/3;
  b.p.push(...a,...c,...d,...e);
  for(let i=0;i<4;i++){b.n.push(...normal);b.c.push(tint.r,tint.g,tint.b);}
  b.uv.push(0,0,us,0,us,vs,0,vs);b.i.push(idx,idx+1,idx+2,idx,idx+2,idx+3);
}
function meshBatch(b,mat,scene) {
  if(!b.p.length)return;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
  geo.setIndex(b.i);geo.computeBoundingSphere();
  const mesh=new T.Mesh(geo,mat);scene.add(mesh);return mesh;
}
function streetTexture() {
  const c=canvas(1024,1024),g=c.getContext('2d');
  g.fillStyle='#303444';g.fillRect(0,0,1024,1024);
  for(let i=0;i<35000;i++){g.fillStyle=r()>.5?'rgba(177,164,165,.12)':'rgba(0,0,0,.14)';g.fillRect(r()*1024,r()*1024,2,2);}
  for(let k=0;k<2;k++) {
    g.save();if(k){g.translate(1024,0);g.rotate(Math.PI/2);}
    for(const x of [512-5,512+5]){g.fillStyle='#b3945b';g.fillRect(x,0,2.5,1024);}
    for(const x of [478,546])for(let y=0;y<1024;y+=46){g.fillStyle='#9a9698';g.fillRect(x,y,2,19);}
    for(const x of [421,601]){g.fillStyle='#696876';g.fillRect(x,0,4,1024);}
    for(let x=431;x<598;x+=13){g.fillStyle='#b0aca8';g.fillRect(x,410,6,30);g.fillRect(x,585,6,30);}
    g.restore();
  }
  return texture(c);
}
export function createCity(scene,skyTexture=null) {
  // The ground, lamp and window textures carry daylight and dusk detail at different scales.
  const faces=Array.from({length:8},batch), roofs=batch();
  const buildings=[], accessories=[], parkTrees=[], tanks=[], rods=[], beaconLights=[], lightStrips=[], lawn=batch(), shadows=batch(), lightsOnGround=[], exhausts=[], roofPipes=[];
  const roof=roofTexture();

  function piece(x,y,z,w,h,d,hex=0x65606a){accessories.push([x,y,z,w,h,d,hex]);}
  function strip(x,y,z,w,h,d,hex){lightStrips.push([x,y,z,w,h,d,hex]);}
  function tier(x,z,base,w,d,h,style,brite=1,block=true) {
    const top=base+h,x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;
    const tint=new T.Color().setScalar(brite);
    const fac=faces[style];const ww=w/35,dd=d/35,hh=h/45;
    quad(fac,[x0,base,z1],[x1,base,z1],[x1,top,z1],[x0,top,z1],[0,0,1],ww,hh,tint);
    quad(fac,[x1,base,z0],[x0,base,z0],[x0,top,z0],[x1,top,z0],[0,0,-1],ww,hh,tint);
    quad(fac,[x1,base,z1],[x1,base,z0],[x1,top,z0],[x1,top,z1],[1,0,0],dd,hh,tint);
    quad(fac,[x0,base,z0],[x0,base,z1],[x0,top,z1],[x0,top,z0],[-1,0,0],dd,hh,tint);
    quad(roofs,[x0,top,z1],[x1,top,z1],[x1,top,z0],[x0,top,z0],[0,1,0],w/26,d/26,tint);
    if(block)buildings.push({x,z,w,d,b:base,h:top});
  }
  function parapet(x,z,y,w,d) {
    const col=0x736e76;
    piece(x,y+.45,z-d/2,w+1,1,1,col);piece(x,y+.45,z+d/2,w+1,1,1,col);
    piece(x-w/2,y+.45,z,1,1,d,col);piece(x+w/2,y+.45,z,1,1,d,col);
  }
  function plant(x,z,w,d,hei,style,detail,landmark=false) {
    if(detail){
      piece(x,.0,z,w+3,.64,d+3,0x676468);
      const sx=x-w*.16,sz=z+d*.14,sw=w*1.22,sd=d*1.20,t=new T.Color(1,1,1);
      quad(shadows,[sx-sw/2,.01,sz+sd/2],[sx+sw/2,.01,sz+sd/2],[sx+sw/2,.01,sz-sd/2],[sx-sw/2,.01,sz-sd/2],[0,1,0],1,1,t);
    }
    const shade=between(.74,1.10);
    tier(x,z,0,w,d,hei,style,shade);
    const allH=hei;
    const shape=r();let top=hei;
    if(shape<.48||landmark) {
      const count=landmark?3:1+Math.floor(r()*2);
      for(let k=0;k<count;k++){
        if(detail)parapet(x,z,top,w,d);
        const dh=(landmark?16:between(5,15))/(1+k*.22);
        w*=.78;d*=.8;tier(x,z,top,w,d,dh,style,shade);top+=dh;
      }
    }
    if(detail) {
      parapet(x,z,top,w,d);
      // Ribbed cornices and stone pilasters break the facade plane.
      if(style%3!==1) {
        const bands=allH>90?3:1;
        for(let j=1;j<=bands;j++)piece(x,allH*j/(bands+1),z,w+1.1,.65,d+1.1,0x81767a);
      }
      for(let k=0;k<1+Math.floor(w/10);k++) {
        const ax=x+between(-.30,.30)*w,az=z+between(-.28,.28)*d;
        const aw=between(2.2,5),ad=between(2.1,5.6);
        piece(ax,top+.8,az,aw,1.6,ad,0x767477);
        piece(ax,top+1.7,az,aw*.86,.18,ad*.84,0x363d48);
        for(let q=0;q<4;q++)piece(ax-aw*.32+q*aw*.21,top+1.84,az,.15,.12,ad*.86,0x99918b);
      }
      if(w>27&&d>26){const ax=x-w*.27,az=z+d*.08;exhausts.push([ax,top,az]);roofPipes.push([ax+4,top+.47,az,8]);}
      if((r()<.15 || (x>20&&x<72&&z>58&&z<130)) && !landmark && w>15) {
        const tx=x+w*.19,tz=z-d*.14,rad=between(2.5,4.1);
        tanks.push([tx,top,tz,rad]);
        for(const s of [-1,1])for(const t of [-1,1])piece(tx+s*rad*.65,top+1.1,tz+t*rad*.65,.27,2.3,.27,0x36333a);
      }
    }
    if((allH>124 && r()<.35)||landmark) {
      const spire=landmark?35:between(6,18);
      rods.push([x,top+spire/2,z,landmark?.55:.22,spire]);
      beaconLights.push([x,top+spire,z]);
    }
  }
  // A regular grid opens into a park and the west-side waterfront.
  for(let iz=-25;iz<=6;iz++) for(let ix=-14;ix<=16;ix++) {
    const cx=(ix+.5)*78,cz=iz*94;
    if(cx < -545 && cx > -855)continue;
    const park=(ix>=1&&ix<=3&&iz<=0&&iz>=-5)||(ix>=-3&&ix<=-2&&iz<=-5&&iz>=-9);
    if(park) {
      const t=new T.Color().setScalar(between(.73,1.12));
      quad(lawn,[cx-34,.26,cz+41],[cx+34,.26,cz+41],[cx+34,.26,cz-41],[cx-34,.26,cz-41],[0,1,0],1,1,t);
      for(let j=0;j<44;j++)parkTrees.push([cx+between(-31,31),between(3.5,6.7),cz+between(-36,36),between(2.9,5.9)]);
      continue;
    }
    const nearby=Math.abs(cx)<390&&cz<420&&cz>-1650;
    const core=clamp01(1-Math.abs(cx)/1500);
    const count=nearby&&r()<.42?2:1;
    for(let j=0;j<count;j++) {
      let x=cx+between(-3.3,3.3),z=cz+between(-3.6,3.6)+(count===2?(j-.5)*42:0);
      let w=between(47,62),d=count===2?between(31,37):between(59,77);
      let h=between(28,78)+Math.pow(r(),2.4)*130*core;
      const along=cz<240&&cz>-1490;
      if(along&&Math.abs(x-corridorX(z))<w/2+17)h=Math.min(h,between(38,69));
      if(Math.abs(x)<105&&z>90&&z<260)h=Math.min(h,112);
      if(ix===1&&iz===1)h=187;
      if(ix===0&&iz===1){h=109;w*=.77;x+=9;}
      if(ix===-1&&iz===1){h=159;w*=.68;x-=8;}
      if(ix===1&&iz===0)h=171;
      if(ix===-3&&iz===-3){h=148;w*=.8;}
      if(ix===4&&iz===-6)h=260;
      if(ix===-4&&iz===-1)h=192;
      if(ix===2&&iz===2)h=174;
      plant(x,z,w,d,h,Math.floor(r()*8),nearby);
    }
  }
  // Distinct architectural silhouettes anchor the long views down the avenue.
  function tower(x,z,w,d,h,kind) {
    tier(x,z,0,w,d,h,2,.92);parapet(x,z,h,w,d);
    for(let k=0;k<4;k++) {
      const nh=kind==='spire'?15-k:9-k;
      w*=.77;d*=.77;tier(x,z,h,w,d,nh,2,1.1);
      strip(x,h+nh-.3,z,w+.3,.65,d+.3,0xffc293);h+=nh;
      for(let j=-1;j<=1;j++)strip(x+j*w*.32,h-nh/2,z+d/2+.1,.42,nh,.26,0xffdfaf);
    }
    rods.push([x,h+15,z,.85,30]);rods.push([x,h+34,z,.23,12]);beaconLights.push([x,h+40,z]);
  }
  tower(-158,-462,49,53,196,'spire');tower(179,-878,56,50,219,'crown');
  tower(-335,-1196,70,65,266,'spire');tower(320,-1420,42,45,250,'spire');
  // Midtown's stainless-steel crown has a band of illuminated triangular dormers on every tier.
  {
    const x=125,z=-372,w=39,d=43,h=168;
    tier(x,z,0,w,d,h,5,.89);
    const metalCrown=new T.MeshStandardMaterial({color:0xb7a69c,metalness:.40,roughness:.43});
    const warmPane=new T.MeshBasicMaterial({color:0xffe3a8});
    let top=h;const paneVertices=[];
    for(let k=0;k<5;k++){
      const rw=w*.51*(1-k*.153),rh=10.2-k*.53;
      const dome=new T.Mesh(new T.SphereGeometry(1,16,12,0,Math.PI*2,0,Math.PI/2),metalCrown);
      dome.scale.set(rw,rh*1.5,rw*.94);dome.position.set(x,top,z);scene.add(dome);
      for(let i=-3;i<=3;i++){
        const tx=i*rw*.23,az=z+Math.sqrt(Math.max(.07,1-(tx/rw)**2))*rw*.94+.05;
        paneVertices.push(x+tx-rw*.083,top+1.2,az,x+tx+rw*.083,top+1.2,az,x+tx,top+rh*.78,az-.12);
      }
      top+=rh;
    }
    const windows=new T.BufferGeometry();windows.setAttribute('position',new T.Float32BufferAttribute(paneVertices,3));scene.add(new T.Mesh(windows,warmPane));
    rods.push([x,top+15,z,.74,30]);beaconLights.push([x,top+30,z]);
  }
  const shadowMap=canvas(64,64),sg=shadowMap.getContext('2d');
  for(let i=0;i<24;i++){sg.fillStyle='rgba(14,18,28,.05)';sg.fillRect(i*.41,i*.41,64-i*.82,64-i*.82);}
  meshBatch(shadows,new T.MeshBasicMaterial({map:texture(shadowMap),transparent:true,opacity:.64,depthWrite:false}),scene);
  meshBatch(lawn,new T.MeshStandardMaterial({map:lawnTexture(),vertexColors:true,roughness:1}),scene);
  for(let st=0;st<8;st++) {
    const tex=facade(st);
    const mat=new T.MeshStandardMaterial({map:tex.map,emissiveMap:tex.emissive,emissive:0xfff4e9,emissiveIntensity:.8,
      roughness:st%3===1?.46:.83,metalness:st%3===1?.16:.03,vertexColors:true});
    if(skyTexture){
      mat.onBeforeCompile=shader=>{
        shader.uniforms.skyReflection={value:skyTexture};
        shader.vertexShader='varying vec3 facadePos; varying vec3 facadeFacing;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfacadePos=position;facadeFacing=normal;');
        shader.fragmentShader='varying vec3 facadePos; varying vec3 facadeFacing; uniform sampler2D skyReflection;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        float pane=smoothstep(.59,.85,diffuseColor.a);
        vec3 refl=reflect(normalize(facadePos-cameraPosition),normalize(facadeFacing));
        vec2 skyUV=vec2(.5+atan(refl.x,-refl.z)/6.2831853,.5+asin(clamp(refl.y,-1.,1.))/3.141593);
        vec3 reflected=texture2D(skyReflection,skyUV).rgb;
        float tops=.05+.065*sin(skyUV.x*126.)+.055*sin(floor(skyUV.x*94.)*6.8);
        float skyAmount=smoothstep(tops-.012,tops+.01,refl.y);
        float fres=.24+.76*pow(1.-abs(dot(normalize(cameraPosition-facadePos),facadeFacing)),2.);
        reflected*=.38+skyAmount*.70;
        diffuseColor.rgb=mix(diffuseColor.rgb,reflected, pane*fres*${st===1||st===4||st===6?'.58':'.23'});
        diffuseColor.rgb*=.65+.35*smoothstep(2.,110.,facadePos.y);
        diffuseColor.a=1.;`);
      };
      mat.customProgramCacheKey=()=>st===1||st===4||st===6?'glazed':'masonry';
    }
    // Diffuse bump catches window sills and cut stone around the golden-hour sun.
    mat.bumpMap=tex.map;mat.bumpScale=st%3===1?.04:.105;
    meshBatch(faces[st],mat,scene);
  }
  meshBatch(roofs,new T.MeshStandardMaterial({map:roof,roughness:.94,vertexColors:true}),scene);
  const matrix=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3();
  function inst(geo,mat,items,transform) {
    if(!items.length)return;
    const m=new T.InstancedMesh(geo,mat,items.length);
    items.forEach((it,i)=>{const [x,y,z,w,h,d,c]=transform(it,i);p.set(x,y,z);s.set(w,h,d);m.setMatrixAt(i,matrix.compose(p,q,s));if(c!==undefined)m.setColorAt(i,color(c));});
    m.computeBoundingSphere();scene.add(m);return m;
  }
  const cube=new T.BoxGeometry(), metal=new T.MeshStandardMaterial({roughness:.79,metalness:.14});
  // Rooftop mechanicals are local details. Spatial batches let distant districts skip their draw entirely.
  const localDetails=[];
  function districts(geo,mat,items,transform,span,limit){
    const cells=new Map();
    for(const item of items){
      const i=Math.floor(item[0]/span),j=Math.floor(item[2]/span),id=i+'/'+j;
      if(!cells.has(id))cells.set(id,{x:(i+.5)*span,z:(j+.5)*span,items:[]});
      cells.get(id).items.push(item);
    }
    for(const cell of cells.values()){
      const mesh=inst(geo,mat,cell.items,transform);
      localDetails.push({mesh,x:cell.x,z:cell.z,limit:limit+span*.55});
    }
  }
  districts(cube,metal,accessories,a=>a,175,420);
  inst(cube,new T.MeshBasicMaterial(),lightStrips,a=>a);
  inst(new T.CylinderGeometry(.6,1,1,8),metal,rods,([x,y,z,w,h])=>[x,y,z,w,h,w,0x9d9093]);
  inst(new T.CylinderGeometry(.7,.7,1,10),metal,exhausts,([x,y,z])=>[x,y+1.75,z,1,3.5,1,0x77767a]);
  inst(new T.CylinderGeometry(1,.72,1,10),metal,exhausts,([x,y,z])=>[x,y+3.6,z,1.1,.37,1.1,0x9c9394]);
  const pipeGeo=new T.CylinderGeometry(1,1,1,8).rotateZ(Math.PI/2);
  inst(pipeGeo,metal,roofPipes,([x,y,z,len])=>[x,y,z,len,.35,.35,0x958e8c]);
  const wc=canvas(256,256),wg=wc.getContext('2d'),woodR=seeded(3021);
  wg.fillStyle='#84664e';wg.fillRect(0,0,256,256);
  for(let i=0;i<32;i++){
    const h=23+woodR()*13,l=28+woodR()*18;wg.fillStyle='hsl('+h+' 25% '+l+'%)';wg.fillRect(i*8,0,7,256);
    wg.fillStyle='rgba(27,23,22,.72)';wg.fillRect(i*8,0,1,256);
    for(let j=0;j<40;j++){wg.fillStyle=woodR()>.5?'rgba(236,207,172,.14)':'rgba(19,20,22,.15)';wg.fillRect(i*8+woodR()*8,woodR()*256,.8,8+woodR()*27);}
  }
  const woodTex=texture(wc),woodMat=new T.MeshStandardMaterial({map:woodTex,bumpMap:woodTex,bumpScale:.045,roughness:.86});
  inst(new T.CylinderGeometry(1,1,1,24),woodMat,tanks,([x,y,z,rad])=>[x,y+2.3+rad,z,rad,rad*2,rad,0xd8c6b7]);
  for(const frac of [.20,.51,.88])inst(new T.CylinderGeometry(1,1,1,16),metal,tanks,([x,y,z,rad])=>[x,y+2.3+rad*2*frac,z,rad*1.015,.11,rad*1.015,0x414451]);
  inst(new T.ConeGeometry(1,1,12),metal,tanks,([x,y,z,rad])=>[x,y+2.3+rad*2.28,z,rad*1.12,rad*.65,rad*1.12,0x665961]);
  const leaves=[],treeColors=[0x4e6046,0x566341,0x3c503a,0x63694a,0x44583e,0x465741,0x5b5b3c];
  for(const [x,y,z,rad] of parkTrees){
    const hue=treeColors[Math.floor(r()*treeColors.length)];
    for(let j=0;j<3;j++){const a=j*2.09+r()*.6;leaves.push([x+Math.cos(a)*rad*.45,y+between(-.3,1),z+Math.sin(a)*rad*.45,rad*.79,rad*between(.62,.9),rad*.87,hue]);}
  }
  districts(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),leaves,a=>a,175,630);
  inst(new T.CylinderGeometry(.6,1,1,5),metal,parkTrees,([x,y,z,rad])=>[x,y/2,z,.44,y,.44,0x4a453f]);
  const ground=streetTexture();ground.repeat.set(42,39);ground.offset.set(.5,0);
  const streets=new T.Mesh(new T.PlaneGeometry(78*42,94*39),new T.MeshStandardMaterial({map:ground,roughness:.93}));streets.rotation.x=-Math.PI/2;streets.position.set(0,-.2,-94*8);scene.add(streets);
  const river=new T.Mesh(new T.PlaneGeometry(309,4100),new T.MeshStandardMaterial({color:0x526278,roughness:.37,metalness:.24}));river.position.set(-700,.1,-700);river.rotation.x=-Math.PI/2;scene.add(river);
  const reflections=[],cars=[],bulbs=[];
  for(let i=0;i<1400;i++)reflections.push([between(-846,-549),.13,between(-2500,900),between(.9,6),.015,between(.18,.75),r()>.7?0x9d8290:0x718099]);
  inst(cube,new T.MeshBasicMaterial(),reflections,a=>a);
  for(let iz=-16;iz<4;iz++)for(let ix=-5;ix<6;ix++) {
    for(let k=0;k<3;k++){
      const x=78*ix+3.5*(k%2===0?1:-1),z=94*(iz+r());
      cars.push([x,.9,z,2,1.45,4.5,[0xa0a8b5,0xd6a154,0x824747,0x526172][(r()*4)|0]]);
      bulbs.push([x,.96,z-2.2,1.85,.25,.15,0xffe8c5]);
    }
    for(let k=0;k<2;k++){
      const sx=ix*78+9,sz=(iz+k*.5)*94;
      bulbs.push([sx,6.3,sz,1.4,.45,.6,0xffc790]);lightsOnGround.push([sx-1.4,.05,sz,15,19]);
    }
  }
  const roadGlow=batch(), lampTint=new T.Color(1,1,1);
  for(const [x,y,z,w,d] of lightsOnGround)quad(roadGlow,[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],[0,1,0],1,1,lampTint);
  meshBatch(roadGlow,new T.MeshBasicMaterial({map:lightPoolTexture(),transparent:true,blending:T.AdditiveBlending,depthWrite:false}),scene);
  const traffic=inst(cube,metal,cars,a=>a);
  const lamps=inst(cube,new T.MeshBasicMaterial(),bulbs,a=>a);
  const beacon=inst(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:0xff544a}),beaconLights,([x,y,z])=>[x,y,z,.7,.7,.7]);
  // Painted signs are attached to actual upper-story walls.
  function sign(word,subtitle,hex,x,z,h,w,d) {
    const c=canvas(768,192),g=c.getContext('2d');
    g.fillStyle='#262836';g.fillRect(0,0,c.width,c.height);g.fillStyle=hex;g.fillRect(10,10,8,172);
    g.font='bold 97px Arial';g.fillText(word,43,110);g.font='22px monospace';g.fillStyle='#c4c2d5';g.fillText(subtitle,47,157);
    const mat=new T.MeshBasicMaterial({map:texture(c),color:0xdddddd});
    const plaque=new T.Mesh(new T.PlaneGeometry(w,w/4),mat);plaque.position.set(x,h,z+d/2+.12);scene.add(plaque);
  }
  const signatures=[[-1,-2,'VELA','BROADCAST SYSTEMS','#d7c0c5'],[1,-7,'ATLAS','FINANCIAL GROUP','#e8c89a'],[-2,-12,'NORTHSTAR','MIDTOWN DIVISION','#c3cce4']];
  for(const [ix,iz,label,sub,col] of signatures){
    const b=buildings.find(b=>b.b===0&&Math.abs(b.x-(ix+.5)*78)<15&&Math.abs(b.z-iz*94)<25);
    if(b)sign(label,sub,col,b.x,b.z,b.h-10,b.w*.63,b.d);
  }
  return {buildings,update(time,player) {
    for(const part of localDetails){
      const dx=player.x-part.x,dz=player.z-part.z;
      part.mesh.visible=dx*dx+dz*dz<part.limit*part.limit;
    }
    if(beacon)beacon.visible=time%2.65<1.75;
    // Positions depend only on simulation time.
    for(let i=0;i<cars.length;i++){
      const a=cars[i],dir=a[0]%78>0?1:-1,phase=(time*7.4+i*.49)%82;
      const z=a[2]+dir*(phase-41);
      p.set(a[0],a[1],z);s.set(a[3],a[4],a[5]);traffic.setMatrixAt(i,matrix.compose(p,q,s));
      p.set(a[0],a[1]+.06,z+dir*2.25);s.set(1.8,.25,.15);
      const lampIndex=Math.floor(i/3)*5+(i%3);lamps.setMatrixAt(lampIndex,matrix.compose(p,q,s));
    }
    traffic.instanceMatrix.needsUpdate=lamps.instanceMatrix.needsUpdate=true;
  }};
}
function clamp01(v){return Math.max(0,Math.min(1,v));}
