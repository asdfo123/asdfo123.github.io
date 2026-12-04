import * as T from '../../_shared/three.module.js';
import {random,box,plate,rock,mesh,between,beam,tube,band,batch,glowSprite,contactShadow,canvasTexture} from './art.js';

export const bounds={left:-19.8,right:19.8,near:20.6,far:-23.3};
export const breach={x:0,z:-16.1};

const noiseGLSL=`
uniform sampler2D turbulence;
float fbm(vec2 p){return texture2D(turbulence,p*.17).r;}
`;

let noiseTexture;
function turbulence(){
  if(noiseTexture) return noiseTexture;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(256,256);
  const rng=random(83371),layers=[6,13,25,53].map(n=>({n,values:Float32Array.from({length:n*n},rng)}));
  for(let y=0;y<256;y++) for(let x=0;x<256;x++){
    let v=0,amplitude=.54;
    for(const {n,values} of layers){
      const u=x*n/256,f=y*n/256,i=Math.floor(u),j=Math.floor(f);
      let a=u-i,b=f-j;
      a=a*a*(3-2*a);b=b*b*(3-2*b);
      const h=(i+1)%n,k=(j+1)%n;
      v+=amplitude*((values[j*n+i]*(1-a)+values[j*n+h]*a)*(1-b)+(values[k*n+i]*(1-a)+values[k*n+h]*a)*b);
      amplitude*=.53;
    }
    const index=(y*256+x)*4;
    pixels.data[index]=pixels.data[index+1]=pixels.data[index+2]=v*256;
    pixels.data[index+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  noiseTexture=canvasTexture(canvas);
  noiseTexture.anisotropy=1;
  return noiseTexture;
}

function makeSky(scene) {
  const uniforms={time:{value:0},turbulence:{value:turbulence()}};
  const shader=new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
    varying vec3 direction;
    void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
    uniform float time;
    varying vec3 direction;
    ${noiseGLSL}
    void main(){
      vec3 d=normalize(direction);
      float h=max(d.y,0.);
      vec3 slate=mix(vec3(.215,.352,.414),vec3(.025,.063,.098),smoothstep(0.,.74,h));
      vec3 glowDir=normalize(vec3(-.55,.15,-.95));
      float sun=max(0.,dot(d,glowDir));
      slate+=vec3(.34,.22,.11)*pow(sun,16.)*.51;
      slate+=vec3(.55,.37,.23)*pow(sun,67.)*.54;
      vec2 p=d.xz/(.19+max(.02,h));
      float clouds=fbm(p*2.7+vec2(time*.014,-time*.009));
      float shape=smoothstep(.38,.72,clouds);
      slate=mix(slate,slate*vec3(.47,.60,.72),shape*.79);
      slate+=vec3(.07,.064,.042)*smoothstep(.62,.83,clouds)*pow(sun,4.);
      float grit=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)*.013;
      gl_FragColor=vec4(slate+grit,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  const sky=mesh(scene,new T.SphereGeometry(117,32,20),shader);
  sky.renderOrder=9;
  return uniforms;
}

function stencil(scene,x,y,z,title,sub,rotation=0,scale=1){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#0a1d23e8';ctx.fillRect(1,1,510,255);
  ctx.strokeStyle='#a0bdba';ctx.lineWidth=4;ctx.strokeRect(7,7,498,242);
  ctx.fillStyle='#e6b775';ctx.fillRect(16,16,12,225);
  ctx.fillStyle='#b8d0c8';ctx.font='bold 80px monospace';ctx.fillText(title,54,118);
  ctx.font='bold 24px monospace';ctx.fillText(sub,57,176);
  ctx.fillStyle='#a3bcb884';
  for(let i=0;i<8;i++) ctx.fillRect(57+i*19,207,13,3);
  const rng=random(317);
  for(let i=0;i<520;i++){
    ctx.fillStyle=i%3?'#0d1d2280':'#b8c5ba44';
    ctx.fillRect(rng()*512,rng()*256,1+rng()*5,1+rng()*2);
  }
  const material=new T.MeshBasicMaterial({map:canvasTexture(canvas,true),transparent:true,opacity:.88});
  const p=mesh(scene,new T.PlaneGeometry(2.05*scale,1.025*scale),material,x,y,z);
  p.rotation.y=rotation;
}

function fumes(scene,tex,spots){
  const clouds=[];
  const geometry=new T.PlaneGeometry(1,1);
  for(let i=0;i<spots.length;i++){
    const [x,y,z,width,height,tone]=spots[i];
    const uniforms={time:{value:0},origin:{value:i*7.41+6.1},turbulence:{value:turbulence()},tint:{value:new T.Color(tone)},opacity:{value:i<3?.31:.17}};
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:`varying vec2 uvv;void main(){uvv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
      varying vec2 uvv;uniform float time,origin,opacity;uniform vec3 tint;
      ${noiseGLSL}
      void main(){
        vec2 p=uvv;
        float oval=1.-length((p-.5)*vec2(2.,2.2));
        if(oval<=.001) discard;
        float n=fbm(p*vec2(4.1,3.)+vec2(origin+time*.04,-time*.21));
        float alpha=pow(oval,1.40)*smoothstep(.27,.75,n)*opacity;
        gl_FragColor=vec4(tint,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const obj=mesh(scene,geometry,material,x,y,z,width,height,1);
    clouds.push({obj,uniforms,x,y,z});
  }
  const rng=random(991), count=160;
  const coords=new Float32Array(count*3),colors=new Float32Array(count*3),sizes=new Float32Array(count);
  for(let i=0;i<count;i++){
    coords[3*i]=(rng()-.5)*39;coords[3*i+1]=.27+rng()*10;coords[3*i+2]=21-rng()*51;
    const hue=new T.Color(i%4===0?0x8ed3d9:i%3===0?0xffdb9a:0xff833e);
    colors[3*i]=hue.r;colors[3*i+1]=hue.g;colors[3*i+2]=hue.b;sizes[i]=.8+rng()*2.8;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(coords,3));
  geo.setAttribute('tint',new T.BufferAttribute(colors,3));
  geo.setAttribute('size',new T.BufferAttribute(sizes,1));
  const flame=new T.ShaderMaterial({
    uniforms:{time:{value:0},density:{value:1},map:{value:tex}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    attribute vec3 tint;attribute float size;varying vec3 color;varying float brightness;
    uniform float time,density;
    void main(){
      vec3 p=position;
      p.x+=sin(time*.47+p.z)*.40;
      p.y=.25+mod(p.y+time*(.24+size*.09),10.5);
      p.z+=cos(time*.36+p.x)*.37;
      vec4 view=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(37.*size/max(1.,-view.z),1.,14.)*density;
      brightness=(.3+.7*pow(.5+.5*sin(time*3.+position.y*12.),2.))*(1.-smoothstep(9.,40.,-view.z));
      color=tint;
    }`,
    fragmentShader:`uniform sampler2D map;varying vec3 color;varying float brightness;
    void main(){gl_FragColor=vec4(color,texture2D(map,gl_PointCoord).a*brightness);}
    `
  });
  scene.add(new T.Points(geo,flame));
  return {clouds,flame};
}

function floorLight(scene,texture,x,z,width,depth,color,opacity){
  const material=new T.MeshBasicMaterial({
    map:texture,color,transparent:true,opacity,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2
  });
  const pool=mesh(scene,new T.PlaneGeometry(1,1),material,x,.031,z,width,depth,1);
  pool.rotation.x=-Math.PI/2;
  return pool;
}

function fireMaterial(phase){
  return new T.ShaderMaterial({
    uniforms:{time:{value:phase},phase:{value:phase},turbulence:{value:turbulence()}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 tex;uniform float time,phase;
      ${noiseGLSL}
      void main(){
        vec2 uv=tex;
        float wiggle=.115*sin(uv.y*5.4-time*4.8+phase)*uv.y+.053*sin(uv.y*14.-time*8.+phase);
        float n=fbm(vec2(uv.x*5.5+phase,uv.y*4.5-time*3.3));
        float shape=1.-(abs(uv.x-.5-wiggle)*2.0+uv.y*.30)/(.83-uv.y*.68);
        float energy=smoothstep(.005,.51,shape+(n-.45)*(.78+uv.y*1.1))*(1.-smoothstep(.55,.98,uv.y))*smoothstep(0.,.13,uv.y);
        vec3 shade=mix(vec3(1.,.14,.024),vec3(1.,.80,.38),smoothstep(.28,.96,energy));
        gl_FragColor=vec4(shade,energy*.91);
        #include <colorspace_fragment>
      }`
  });
}

function makeBreach(scene,staticGroup,m,tex){
  const x=breach.x,z=breach.z;
  const turning=new T.Group();turning.position.set(x,4.48,z-.17);scene.add(turning);
  const stabilizer=new T.Group();stabilizer.position.copy(turning.position);scene.add(stabilizer);
  const set=new T.Group();staticGroup.add(set);set.position.set(x,0,z);
  tube(set,m.cutStone,0,.07,0,4.57,4.65,.14,12);
  tube(set,m.lightStone,0,.17,0,3.71,4.17,.11,12);
  tube(set,m.black,0,.235,0,3.3,3.58,.04,12);
  tube(set,m.metal,0,.29,0,1.44,2.21,.13,12);
  tube(set,m.rust,0,.38,0,.91,1.40,.115,8);
  band(set,m.rust,0,.12,0,4.25,.16,.022,12);
  band(set,m.amber,0,.26,0,3.15,.034,.019,48);
  band(set,m.amber,0,.28,0,2.33,.018,.012,48);
  for(let i=0;i<12;i++){
    const a=i/12*Math.PI*2, cx=Math.cos(a), cz=Math.sin(a);
    const step=plate(set,m.steel,cx*3.56,.26,cz*3.56,.36,.13,.88,.027);step.rotation.y=Math.PI/2-a;
    const strip=box(set,m.amber,cx*3.51,.332,cz*3.51,.07,.008,.45);strip.rotation.y=step.rotation.y;
  }
  for(const side of [-1,1]){
    plate(set,m.cutStone,side*2.83,.77,-.42,1.66,1.27,2.13,.18);
    plate(set,m.steel,side*2.86,1.39,-.46,1.09,.28,1.68,.08);
    const nodes=[[side*2.89,1.2,-.33],[side*2.92,4.66,-.38],[side*1.84,7.26,-.39],[0,8.93,-.4]];
    for(let i=1;i<nodes.length;i++){
      const a=nodes[i-1],b=nodes[i];
      beam(set,m.cutStone,a,b,1.05,1.43);
      beam(set,m.steel,[a[0]*1.09,a[1],.34],[b[0]*1.09,b[1],.34],.28,.23);
      beam(set,m.rust,[a[0]*.925,a[1],.35],[b[0]*.925,b[1],.35],.25,.11);
      beam(set,m.amber,[a[0]*.898,a[1]+.06,.427],[b[0]*.898,b[1]-.06,.427],.045,.023);
    }
    for(let i=0;i<7;i++){
      box(set,m.black,side*2.92,1.87+i*.39,.404,.95,.095,.12);
      box(set,m.amber,side*2.84,1.91+i*.39,.482,.29,.029,.035);
    }
    for(let i=0;i<4;i++){
      between(set,m.steel,[side*(3.03+i*.10),.4,-.37-i*.18],[side*(4.21+i*.16),.12,1.26-i*.19],.067,.067,6);
    }
  }
  plate(set,m.lightStone,0,8.35,.24,.8,.94,.69,.18);
  plate(set,m.black,0,8.31,.63,.43,.59,.13,.11);
  plate(set,m.amber,0,8.31,.736,.16,.37,.05,.02);
  const lensMat=new T.ShaderMaterial({
    uniforms:{time:{value:0},sealed:{value:0},open:{value:0},turbulence:{value:turbulence()}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform float time,sealed,open;varying vec2 tex;
    ${noiseGLSL}
    void main(){
      vec2 p=(tex-.5)*vec2(2.,2.);
      float angle=atan(p.y,p.x),r=length(p);
      float n=fbm(vec2(angle*3.,r*8.-time*.8));
      float tendril=pow(.51+.49*sin(angle*7.+r*28.+n*8.-time*1.32),5.);
      float rim=exp(-abs(r-(.58+.10*n))*(11.+6.*n));
      float arcs=exp(-abs(r-.74-.065*sin(angle*6.+time))*42.);
      float heart=exp(-length(p*vec2(1.7,.85))*7.5);
      vec3 color=mix(vec3(1.,.24,.033),vec3(.17,.88,1.),open);
      vec3 intensity=color*(rim*.60+arcs*.32+heart*.95)+vec3(1.,.74,.41)*tendril*rim*.48;
      float alpha=(max(max(rim*.8,arcs*.46),heart)+tendril*rim*.25)*(1.-smoothstep(.67,1.,r));
      gl_FragColor=vec4(intensity,alpha*(1.-sealed));
      #include <colorspace_fragment>
    }`
  });
  mesh(turning,new T.PlaneGeometry(5.1,7.5),lensMat,0,0,.1);
  for(let side of [-1,1]){
    const points=[[0,2.42,0],[side*1.53,.02,0],[0,-2.42,0]];
    for(let i=1;i<points.length;i++){
      beam(stabilizer,m.rust,points[i-1],points[i],.16,.19);
      const a=points[i-1],b=points[i];
      beam(stabilizer,m.hot,[a[0],a[1],.11],[b[0],b[1],.11],.033,.021);
    }
    plate(stabilizer,m.brass,side*1.53,.02,0,.32,.52,.31,.09);
  }
  batch(stabilizer);
  const flash=glowSprite(scene,tex,0xff913b,0,4.2,z+.12,7.6,10.6,.52);
  const light=new T.PointLight(0xff8c3e,89,18,2);
  light.position.set(0,3.4,z+1.1);scene.add(light);
  return {turning,stabilizer,flash,light,lensMat};
}

export function createWorld(scene,m,tex,lite=false){
  scene.background=new T.Color(0x263c49);
  scene.fog=new T.FogExp2(0x304951,.018);
  const rng=random(18817), staticGroup=new T.Group(), decor=new T.Group(), walls=[];
  const sky=makeSky(scene);
  const ambient=new T.HemisphereLight(0xb7ddf0,0x575052,2.16);
  scene.add(ambient);
  const moon=new T.DirectionalLight(0xc4ddfa,2.03);
  moon.position.set(-18,28,12);moon.target.position.set(0,0,-4);
  moon.castShadow=true;
  const shadowSize=lite?768:1536;
  moon.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(moon.shadow.camera,{left:-29,right:29,top:27,bottom:-27,near:1,far:78});
  moon.shadow.bias=-.00027;moon.shadow.normalBias=.055;
  scene.add(moon,moon.target,staticGroup,decor);
  const rim=new T.DirectionalLight(0xf9ad74,1.06);
  rim.position.set(5,7,-23);scene.add(rim);
  const floor=mesh(scene,new T.PlaneGeometry(46.5,49),m.floor,0,0,-1);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  box(staticGroup,m.cutStone,0,-.55,-1,53,1,54);

  function blocker(x,z,w,d,height=4){
    walls.push({x,z,hw:w/2,hd:d/2,height});
  }

  // Structural ribs split the arena into a nave and two connected aisles.
  function pier(x,z,h,tone=m.stone,width=1.68,blocks=true){
    if(blocks) blocker(x,z,width+.64,width+.64,h);
    const y=h/2;
    plate(staticGroup,m.cutStone,x,.16,z,width+1.04,.32,width+.93,.13);
    plate(staticGroup,m.lightStone,x,.43,z,width+.55,.24,width+.5,.11);
    plate(staticGroup,tone,x,y+.12,z,width,h-.28,width,.13);
    plate(staticGroup,m.cutStone,x,h-.11,z,width+.39,.26,width+.41,.094);
    plate(staticGroup,m.lightStone,x,h+.16,z,width+.62,.35,width+.61,.095);
    for(let row=1;row<h*1.13;row++){
      const yy=.54+row*.79;
      box(staticGroup,m.cutStone,x,yy,z+width*.5,.96*width,.032,.026);
      box(staticGroup,m.cutStone,x+width*.5,yy,z,.026,.038,.96*width);
    }
    for(const side of [-1,1]){
      const xx=x+side*width*.34;
      plate(staticGroup,m.lightStone,xx,y,z+width*.52,.16,h-.84,.16,.03);
      plate(staticGroup,m.cutStone,x+side*width*.52,y,z+width*.29,.16,h-.66,.24,.039);
    }
    const grooveZ=z+width*.5+.028;
    box(staticGroup,m.recess,x,y+.07,grooveZ,.32,h*.70,.055);
    box(staticGroup,m.steel,x,y+.07,grooveZ+.047,.13,h*.64,.044);
    box(staticGroup,m.cyan,x,y-.12,grooveZ+.080,.033,h*.31,.024);
    box(staticGroup,m.ice,x,y+.59,grooveZ+.096,.042,.43,.026);
    if(blocks) contactShadow(decor,tex,x,z,width+2.0,width+2.3,.5);
  }
  for(const side of [-1,1]){
    pier(side*8.4,12.5,7.8,m.stone,2.31);
    pier(side*8.75,-1.0,9.7,m.stone,1.93);
    pier(side*8.75,-14.3,11.3,m.lightStone,1.86);
    pier(side*16.1,4.8,9.25,m.cutStone,1.67);
    pier(side*16.1,-10.1,11.18,m.stone,1.77);
    for(const z of [-16.5,-6,5.0,15.5]){
      const x=side*21.55;
      plate(staticGroup,m.stone,x,3.45,z,3.4,7.5,10.6,.21);
      plate(staticGroup,m.cutStone,x,7.8,z,3.55,1.39,10.1,.15);
      for(let i=1;i<=4;i++) box(staticGroup,m.cutStone,side*19.83,.55+i*1.38,z,.041,.10,10.35);
      for(let i=-2;i<=2;i++) {
        const zz=z+i*1.9;
        plate(staticGroup,m.cutStone,side*19.76,2.13,zz,.18,3.35,.92,.1);
        plate(staticGroup,m.metal,side*19.62,2.07,zz,.19,2.88,.61,.055);
        for(let j=0;j<7;j++) box(staticGroup,m.black,side*19.51,1.12+j*.23,zz,.056,.062,.49);
      }
      plate(staticGroup,m.lightStone,side*19.68,5.8,z,.37,.28,9.05,.051);
      plate(staticGroup,m.cyan,side*19.44,5.8,z,.035,.041,5.9,.009);
      const xx=side*19.7;
      between(staticGroup,m.rust,[xx,7.1,z+4.7],[xx,7.1,z-4.7],.092,.092);
      between(staticGroup,m.steel,[xx-side*.18,.33,z+4.9],[xx-side*.18,.33,z-4.9],.13,.13);
    }
    // Upper flying braces with a narrow orange edge and blue inner lamps.
    for(const z of [-14.3,-1.0]){
      const a=[side*8.8,7.3,z],b=[side*11.8,11.5,z],c=[side*16.5,12.95,z],d=[side*20.5,9.5,z];
      const path=[a,b,c,d];
      for(let i=1;i<path.length;i++){
        beam(staticGroup,m.stone,path[i-1],path[i],.74,1.42);
        const u=path[i-1],v=path[i];
        beam(staticGroup,m.steel,[u[0],u[1]+.14,z+.74],[v[0],v[1]+.14,z+.74],.19,.09);
        beam(staticGroup,m.rust,[u[0],u[1]-.11,z+.80],[v[0],v[1]-.11,z+.80],.075,.035);
      }
    }
    const x=side*7.18;
    box(staticGroup,m.black,x,.017,-.45,.31,.035,39);
    box(staticGroup,m.steel,x+side*.18,.025,-.45,.045,.046,39);
    for(let n=0;n<18;n++){
      const z=19-n*2.21;
      box(staticGroup,n%3?m.steel:m.rust,x,.04,z,.38,.061,.19);
      box(staticGroup,n%3?m.cyan:m.amber,x,.079,z,.097,.009,.119);
    }
    for(const [cx,cz] of [[side*5.6,3.8],[side*12.8,-6.8],[side*12.7,12.4]]){
      blocker(cx,cz,2.28,2.00,1.05);
      contactShadow(decor,tex,cx,cz,3.3,3.0,.64);
      plate(staticGroup,m.cutStone,cx,.25,cz,2.31,.49,2.09,.12);
      const cover=plate(staticGroup,m.stone,cx,.64,cz,2.09,.56,1.78,.12);cover.rotation.y=.04*side;
      plate(staticGroup,m.steel,cx,.97,cz,2.19,.19,1.89,.065);
      for(let i=-2;i<=2;i++){
        box(staticGroup,m.black,cx+i*.32,.53,cz+.901,.20,.16,.041);
        box(staticGroup,m.rust,cx+i*.32,.63,cz+.93,.16,.025,.038);
      }
      for(const k of [-1,1]){
        plate(staticGroup,m.brass,cx+k*.87,.92,cz,.065,.13,1.53,.026);
        box(staticGroup,m.amber,cx+k*.87,1.00,cz+.62,.055,.013,.18);
      }
    }
  }

  for(const side of [-1,1]){
    const arch=new T.Group();arch.position.set(side*9.15,0,-21.24);staticGroup.add(arch);
    const pts=[[-3.63,.15,0],[-3.63,4.56,0],[-2.56,6.73,0],[0,8.63,0],[2.56,6.73,0],[3.63,4.56,0],[3.63,.15,0]];
    box(arch,m.recess,0,3.75,-.75,8.48,7.5,.50);
    plate(arch,m.metal,0,2.25,-.56,4.93,4.43,.42,.15);
    for(let i=1;i<pts.length;i++) {
      beam(arch,m.cutStone,pts[i-1],pts[i],.98,1.75);
      const a=pts[i-1],b=pts[i];
      beam(arch,m.lightStone,[a[0],a[1],.91],[b[0],b[1],.91],.22,.25);
      if(i!==1&&i!==6) beam(arch,m.cyan,[a[0]*.917,a[1],.982],[b[0]*.917,b[1],.982],.039,.045);
    }
    for(let n=-4;n<=4;n++){
      box(arch,m.black,n*.48,2.22,-.285,.10,4.18,.16);
      box(arch,m.steel,n*.48+.09,2.22,-.175,.035,4.18,.038);
    }
    stencil(scene,side*9.15,2.84,-21.32,side===-1?'09–A':'09–B',side===-1?'COOLANT GALLERY':'RELAY GALLERY',0,.68);
  }
  for(let k=-4;k<=4;k++){
    const h=6.8+rng()*6.5;
    plate(staticGroup,k%2?m.cutStone:m.stone,k*5.01,h/2,-24.2,4.89,h,2.11,.22);
    for(let j=0;j<3;j++) box(staticGroup,m.metal,k*5.01,h-.23-j*.23,-23.01,4.48,.061,.19);
    if(k%2) plate(staticGroup,m.lightStone,k*5.01,h-.79,-22.93,.49,1.29,.39,.10);
  }
  for(let i=0;i<42;i++){
    const side=i%2?1:-1,x=side*(11+rng()*42),z=-25-rng()*31;
    const h=3+rng()*(i%5===0?30:18);
    const b=rock(staticGroup,i%3?m.cutStone:m.stone,x,h*.44,z,1.4+rng()*4.4,h,3+rng()*6);
    b.rotation.set(rng()*.42,rng()*6,rng()*.43-.21);
  }
  for(let i=0;i<190;i++){
    const bias=rng(),x=(rng()-.5)*(bias<.74?43:17),z=20-rng()*44;
    if((Math.abs(x)<3.3 && z>1) || (Math.abs(x)<4.8 && Math.abs(z-breach.z)<4.6)) continue;
    const s=.07+rng()**2*.62;
    const b=rock(staticGroup,i%3===0?m.lightStone:i%4?m.stone:m.rust,x,s*.28,z,s*(1.05+rng()*.8),s*(.19+rng()*.53),s);
    b.rotation.set(rng()*.33,rng()*Math.PI*2,rng()*.44);
    if(s>.43) contactShadow(decor,tex,x,z,s*3.5,s*2.9,.37,.015);
  }
  for(const side of [-1,1]){
    const frontX=side*8.4;
    stencil(scene,frontX,1.8,13.69,side===-1?'09':'VAULT',side===-1?'RESTRICTED ACCESS':'CONTAINMENT',0,.77);
    const c1=[side*8.36,7.55,12.52],c2=[side*8.72,9.25,-.94];
    for(let p=0;p<3;p++){
      const points=[];
      for(let j=0;j<=12;j++){
        const t=j/12;
        points.push(new T.Vector3(T.MathUtils.lerp(c1[0],c2[0],t)+(p-1)*.25,T.MathUtils.lerp(c1[1],c2[1],t)-Math.sin(t*Math.PI)*(1.49+p*.31),T.MathUtils.lerp(c1[2],c2[2],t)));
      }
      mesh(staticGroup,new T.TubeGeometry(new T.CatmullRomCurve3(points),24,.060+p*.018,6,false),p===1?m.rust:m.black);
    }
  }

  // A broken service bridge and exposed cable bundle frame the near side of the nave.
  {
    const a=[-8.63,7.59,-1.02], b=[-4.12,7.65,-1.31], end=[-3.45,7.18,-1.18];
    beam(staticGroup,m.cutStone,a,b,.78,1.16);
    beam(staticGroup,m.lightStone,[-8.60,7.92,-.40],[-4.14,7.81,-.61],.14,.23);
    beam(staticGroup,m.rust,[-8.46,7.38,-.38],[-4.21,7.40,-.65],.11,.14);
    const broken=rock(staticGroup,m.stone,...end,1.02,.37,.58);
    broken.rotation.set(.29,.31,.13);
    for(let i=0;i<4;i++){
      const z=-.52-i*.23;
      const points=[new T.Vector3(-7.53,7.30,z),new T.Vector3(-5.85,6.68-i*.13,z),new T.Vector3(-4.07,6.93,z),new T.Vector3(-3.70+i*.15,6.10+i*.19,z-.18)];
      mesh(staticGroup,new T.TubeGeometry(new T.CatmullRomCurve3(points),16,.032+i*.012,6,false),i%2?m.rust:m.black);
    }
  }
  // A brazier on each side of the nave gives the cold stone a warm counterlight.
  const fireLights=[];
  for(const [x,z] of [[-5.7,-9.6],[5.7,-9.6],[-14.3,1.5],[14.3,1.5]]){
    tube(staticGroup,m.cutStone,x,.14,z,.71,.89,.27,8);
    tube(staticGroup,m.rust,x,.53,z,.55,.51,.56,8);
    tube(staticGroup,m.black,x,.88,z,.68,.42,.23,8);
    tube(staticGroup,m.hot,x,.985,z,.40,.32,.026,10);
    for(let i=0;i<6;i++){
      const a=i/6*Math.PI*2;
      between(staticGroup,m.steel,[x+Math.cos(a)*.39,.55,z+Math.sin(a)*.39],[x+Math.cos(a)*.59,1.04,z+Math.sin(a)*.59],.071,.054);
    }
    const pool=floorLight(scene,tex,x,z,7.5,7.5,0xd17429,.31);
    const glow=glowSprite(scene,tex,0xff7830,x,1.17,z,3.3,3.15,.73);
    const flame=mesh(scene,new T.PlaneGeometry(1,1),fireMaterial(fireLights.length*1.77),x,1.67,z,1.40,1.55,1);
    fireLights.push({pool,glow,flame,x,z});
  }
  for(const s of [-1,1]){
    floorLight(scene,tex,s*10.8,-2.05,13,10,0x248baa,.27);
    floorLight(scene,tex,s*15.8,10.5,13,8,0x248baa,.20);
    glowSprite(scene,tex,0x47a9ca,s*8.75,2.64,.040,1.32,3.1,.38);
    glowSprite(scene,tex,0x65c9e8,s*8.4,2.60,13.73,1.09,3.21,.36);
    glowSprite(scene,tex,0x50c6ed,s*9.15,5.72,-20.18,5.2,4.7,.30);
  }

  const portal=makeBreach(scene,staticGroup,m,tex);
  blocker(-2.93,-16.33,1.4,1.8);blocker(2.93,-16.33,1.4,1.8);
  const fog=fumes(scene,tex,[
    [-12,2.5,-20,19,4,0x5e9daa],[8,3,-22.9,19,5,0x6f9ead],[0,4.8,-18.5,11,9,0xd68149],
    [-8.8,.75,-3,12,2.3,0x7db3ac],[10.1,1.35,4.7,10,3,0x577d88],[-16,2,-10,8,5,0x7eb4c6],
    [0,1,-11,19,3,0x738b8d],[16,2.1,-12,15,6,0x75adba],[0,1.9,-29,46,8,0x7da2ad]
  ]);
  batch(staticGroup);
  for(const part of staticGroup.children){
    if(part.isMesh && ![m.cyan,m.ice,m.red,m.hot,m.amber].includes(part.material)) part.castShadow=true;
  }
  return {
    walls,
    update(time,camera,clear,sealed,pixelRatio){
      sky.time.value=time;
      portal.turning.rotation.z=Math.sin(time*.53)*.028;
      portal.stabilizer.rotation.set(Math.sin(time*.60)*.08,time*.39,Math.sin(time*.31)*.15);
      const lens=portal.lensMat.uniforms;
      lens.time.value=time;lens.open.value=clear?1:0;lens.sealed.value=sealed?1:0;
      portal.flash.material.color.setHex(clear?0x50d6ef:0xff913b);
      portal.flash.material.opacity=sealed?.09:.52+Math.sin(time*2.2)*.083;
      portal.light.color.setHex(clear?0x4dcaf2:0xff8c3e);
      portal.light.intensity=sealed?13:89+Math.sin(time*3.1)*9;
      fireLights.forEach(({pool,glow,flame,x,z},i)=>{
        const flicker=.5+.29*Math.sin(time*(7+i)*1.3+i*17)+.15*Math.sin(time*14.13+i*24);
        pool.material.opacity=.31+.11*flicker;
        glow.material.opacity=.58+flicker*.33;
        flame.scale.set(1.28-flicker*.23,1.38+flicker*.43,1);
        flame.position.set(x+Math.sin(time*3.2+i)*.044,1.57+flicker*.19,z);
        flame.quaternion.copy(camera.quaternion);
        flame.material.uniforms.time.value=time;
      });
      for(const cloud of fog.clouds){
        cloud.uniforms.time.value=time;
        cloud.obj.rotation.y=Math.atan2(camera.position.x-cloud.x,camera.position.z-cloud.z)*.72;
      }
      fog.flame.uniforms.time.value=time;fog.flame.uniforms.density.value=pixelRatio;
    }
  };
}
