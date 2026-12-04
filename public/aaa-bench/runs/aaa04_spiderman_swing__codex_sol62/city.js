import * as THREE from '../../_shared/three.module.js';

export const BLOCK = 66;
export function randomStream(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function surface(width, height, draw, color = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const tex = new THREE.CanvasTexture(canvas);
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

const palettes = [
  ['#514c52', '#363840', '#ffce9e', '#42505d', .82, .46],
  ['#655452', '#40353c', '#ffce99', '#45434a', .69, .58],
  ['#30394a', '#252c39', '#e9ebf9', '#34495e', .89, .70],
  ['#756764', '#524b52', '#ffe0ba', '#56535a', .70, .54],
  ['#453e49', '#302d37', '#ffb982', '#41414c', .55, .42],
  ['#495965', '#2c3545', '#e2eefb', '#4d6371', .90, .64],
  ['#69515a', '#382f37', '#ffc2a0', '#49373b', .79, .39]
];

function facade(style) {
  const [wall, seam, light, dark, wx, wy] = palettes[style];
  const size = 1024, cellX = 64, cellY = 64;
  const make = () => {
    const el = document.createElement('canvas');
    el.width = el.height = size;
    return el.getContext('2d');
  };
  const color = make(), emission = make(), normal = make(), rough = make();
  color.fillStyle = wall; color.fillRect(0, 0, size, size);
  emission.fillStyle = '#000'; emission.fillRect(0, 0, size, size);
  normal.fillStyle = '#8080ff'; normal.fillRect(0, 0, size, size);
  rough.fillStyle = style === 2 || style === 5 ? '#a3a3a3' : '#d9d9d9';
  rough.fillRect(0, 0, size, size);
  const rnd = randomStream(556 + style * 99);
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      const x = i * cellX, y = j * cellY;
      const w = Math.round(cellX * wx), h = Math.round(cellY * wy);
      const a = x + Math.floor((cellX - w) / 2), b = y + Math.floor((cellY - h) / 2);
      color.fillStyle = seam;
      color.fillRect(x, y + 2, 64, style === 4 ? 4 : 2);
      const stoneShade = Math.round(255 * rnd());
      color.fillStyle = `rgba(${stoneShade},${stoneShade},${stoneShade},0.12)`;
      color.fillRect(x + 1, y + 4, 62, 60);
      if (style === 1 || style === 4 || style === 6) {
        color.fillStyle = '#29253455';
        for (let k = 9; k < 64; k += 7) color.fillRect(x, y + k, 64, 1);
        for (let k = 1; k < 62; k += 13) color.fillRect(x + k, y + (k % 2 ? 9 : 16), 1, 8);
      }
      color.fillStyle = '#1a202a';
      color.fillRect(a - 2, b - 2, w + 4, h + 5);
      color.fillStyle = '#a993885e';
      color.fillRect(a - 3, b + h + 3, w + 6, 2);
      const lit = rnd() < ([.48,.39,.48,.57,.40,.49,.39][style]);
      const warmth = rnd();
      const highlight = warmth > .22 ? light : '#cadbe5';
      const gradient = color.createLinearGradient(a, b, a + w, b + h);
      gradient.addColorStop(0, lit ? highlight : dark);
      gradient.addColorStop(.6, lit ? '#b1a29f' : '#1c2634');
      gradient.addColorStop(1, lit ? '#61545a' : dark);
      color.fillStyle = gradient;
      color.fillRect(a, b, w, h);
      if (lit) {
        const level = 0.24 + rnd() * .72;
        const panel = emission.createLinearGradient(a, b, a, b + h);
        panel.addColorStop(0, highlight);
        panel.addColorStop(.30, highlight);
        panel.addColorStop(1, '#5c4238');
        emission.globalAlpha = level;
        emission.fillStyle = panel;
        emission.fillRect(a + 1, b + 1, w - 2, h - 2);
        emission.globalAlpha = 1;
        const furniture = rnd();
        emission.fillStyle = '#25202d9c';
        if (furniture < .42) {
          emission.fillRect(a + 2, b + h * .65, w * .32, h * .35);
          emission.fillRect(a + w * .65, b + h * .76, w * .16, h * .24);
        } else if (furniture < .77) {
          for (let k = 3; k < h * .42; k += 3) emission.fillRect(a + 1, b + k, w - 2, 1);
        }
        emission.fillStyle = '#19171d';
        emission.fillRect(a + Math.floor(w * .51), b, 2, h);
      }
      color.fillStyle = '#22212b99';
      color.fillRect(a + Math.floor(w * .51), b, 2, h);
      color.fillStyle = '#d0ccd951';
      color.fillRect(a, b + 1, w, 1);
      normal.fillStyle = '#80b9e7'; normal.fillRect(a - 2, b - 2, w + 4, 2);
      normal.fillStyle = '#8047e7'; normal.fillRect(a - 2, b + h, w + 4, 2);
      normal.fillStyle = '#b980e7'; normal.fillRect(a - 2, b, 2, h);
      normal.fillStyle = '#4780e7'; normal.fillRect(a + w, b, 2, h);
      rough.fillStyle = '#424242'; rough.fillRect(a, b, w, h);
      for (let k = 0; k < 55; k++) {
        color.fillStyle = rnd() > .5 ? '#ffffff12' : '#00000019';
        color.fillRect(x + rnd() * 63, y + rnd() * 63, 1 + rnd() * 3, 1);
      }
    }
  }
  function map(ctx, srgb = false) {
    const t = new THREE.CanvasTexture(ctx.canvas);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  }
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: map(color, true),
    normalMap: map(normal),
    roughnessMap: map(rough),
    emissiveMap: map(emission, true),
    emissive: 0xfbe6d3,
    emissiveIntensity: style === 2 || style === 5 ? 1.18 : 1.35,
    roughness: .92,
    metalness: style === 2 || style === 5 ? .24 : .08
  });
}

class Batch {
  constructor() {
    this.position = []; this.normal = []; this.uv = []; this.colors = []; this.index = [];
  }

  face(a, b, c, d, normal, color, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    const n = this.position.length / 3;
    this.position.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) {
      this.normal.push(...normal);
      this.colors.push(color.r, color.g, color.b);
    }
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }

  box(x, y, z, w, h, d, color, top = true, walls = true, u = 0, v = 0, cells = 0) {
    const l = x - w / 2, r = x + w / 2, b = y, t = y + h, a = z - d / 2, f = z + d / 2;
    const xRepeat = cells ? Math.max(2, Math.round(w / cells)) / 16 : 1;
    const zRepeat = cells ? Math.max(2, Math.round(d / cells)) / 16 : 1;
    const yRepeat = cells ? Math.max(1, Math.round(h / 3.56)) / 16 : 1;
    if (walls) {
      this.face([l,b,f],[r,b,f],[r,t,f],[l,t,f],[0,0,1],color,u,v,u+xRepeat,v+yRepeat);
      this.face([r,b,a],[l,b,a],[l,t,a],[r,t,a],[0,0,-1],color,u+.3125,v,u+.3125+xRepeat,v+yRepeat);
      this.face([l,b,a],[l,b,f],[l,t,f],[l,t,a],[-1,0,0],color,u+.5,v,u+.5+zRepeat,v+yRepeat);
      this.face([r,b,f],[r,b,a],[r,t,a],[r,t,f],[1,0,0],color,u+.1875,v,u+.1875+zRepeat,v+yRepeat);
    }
    if (top) this.face([l,t,f],[r,t,f],[r,t,a],[l,t,a],[0,1,0],color,0,0,w/8,d/8);
  }

  mesh(material, scene) {
    if (!this.position.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.index);
    const mesh = new THREE.Mesh(geo, material);
    scene.add(mesh);
    return mesh;
  }
}

class DistrictBatch {
  constructor(size=242) {
    this.size=size;
    this.tiles=new Map();
  }

  box(x,y,z,w,h,d,...rest) {
    const key=w>this.size||d>this.size?'city':Math.floor(x/this.size)+','+Math.floor(z/this.size);
    let tile=this.tiles.get(key);
    if(!tile){
      tile=new Batch();
      this.tiles.set(key,tile);
    }
    tile.box(x,y,z,w,h,d,...rest);
  }

  mesh(material,scene) {
    this.tiles.forEach(tile=>tile.mesh(material,scene));
  }
}

const dusk = new THREE.Vector3(.65, .065, -.76).normalize();
const haze = new THREE.Color(0x767281);
const noiseGLSL = `
  float hash(vec2 p) {
    p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);
  }
  float noise(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float fbm(vec2 p) {
    return .55*noise(p)+.265*noise(p*2.02)+.125*noise(p*4.13)+.06*noise(p*8.17);
  }
`;

function atmosphere(scene) {
  scene.fog = new THREE.FogExp2(haze, .00086);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5200, 32, 18), new THREE.ShaderMaterial({
    uniforms: { sun: { value: dusk }, haze: { value: haze } },
    vertexShader: `varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      uniform vec3 sun;
      uniform vec3 haze;
      varying vec3 world;
      ${noiseGLSL}
      void main(){
        vec3 d=normalize(world-cameraPosition);
        float h=max(d.y,0.);
        float toward=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(sun.x,0.,sun.z))),0.);
        float warm=pow(toward,5.);
        vec3 horizon=mix(vec3(.19,.202,.28),vec3(.89,.37,.21),warm);
        vec3 blue=mix(vec3(.037,.071,.157),vec3(.063,.10,.22),warm);
        vec3 col=mix(horizon,blue,pow(smoothstep(0.,.39,h),.65));
        col+=vec3(.56,.20,.082)*warm*exp(-h*19.)*.27;
        float solar=clamp(dot(d,sun),0.,1.);
        col+=vec3(1.,.27,.075)*pow(solar,38.)*.32;
        col+=vec3(1.8,.83,.43)*smoothstep(.99955,.99979,solar)*smoothstep(-.013,.045,d.y)*.89;
        if(d.y>-.015){
          vec2 p=d.xz/(max(h,.0)+.141);
          vec2 q=vec2(p.x*.70+p.y*.20,p.y*1.43-p.x*.38);
          float base=fbm(q*2.6+vec2(5.2,7.5));
          float detail=fbm(q*vec2(3.7,7.1)+vec2(base*2.5,11.));
          float cloud=smoothstep(.45,.73,base*.72+detail*.28);
          float wisps=smoothstep(.52,.81,fbm(q*vec2(1.31,4.7)+vec2(11.,.7)));
          float fade=smoothstep(.0,.08,h);
          float dark=clamp(cloud*.89+wisps*.38,0.,.88)*fade;
          vec3 cloudColor=mix(vec3(.018,.035,.075),vec3(.24,.102,.105),warm*exp(-h*4.3));
          col=mix(col,cloudColor,dark);
          col+=vec3(.74,.249,.126)*wisps*warm*exp(-h*7.5)*.32;
        }
        col=mix(haze,col,smoothstep(-.034,.060,d.y));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false
  }));
  sky.position.set(0, 0, -380);
  sky.renderOrder = -10;
  scene.add(sky);
  scene.add(new THREE.HemisphereLight(0xbacaef, 0x55434a, 1.65));
  const sun = new THREE.DirectionalLight(0xffbf8a, 2.05);
  sun.position.set(340, 190, -260);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(0x789fe4, .55);
  rim.position.set(-150, 95, 110);
  scene.add(rim);
}

function water(scene) {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, sun: { value: dusk }, haze: { value: haze } },
    vertexShader: `varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 world;
      uniform float time;
      uniform vec3 sun;
      uniform vec3 haze;
      ${noiseGLSL}
      void main(){
        vec3 view=normalize(cameraPosition-world);
        float dist=distance(cameraPosition,world);
        vec2 p=world.xz;
        float ripples=sin(p.y*.24+p.x*.037+time*1.15)+sin(p.y*.48-p.x*.081-time*.54)*.45;
        float big=noise(p*.021+vec2(time*.021,0.));
        float grains=noise(p*vec2(.09,.37)+vec2(time*.25,time*.35));
        vec3 normal=normalize(vec3(.023*sin(p.x*.24+p.y*.162+time*.74),1.,.029*ripples));
        vec3 reflected=reflect(-view,normal);
        float horizon=pow(1.-max(0.,view.y),3.);
        vec3 col=mix(vec3(.014,.031,.052),vec3(.11,.131,.181),horizon);
        float warm=pow(max(0.,dot(normalize(reflected.xz),normalize(sun.xz))),14.);
        col+=vec3(.47,.16,.077)*warm*horizon*(.32+big*.45);
        col+=vec3(.39,.13,.064)*warm*horizon*pow(grains,3.);
        float glint=pow(max(dot(reflected,sun),0.),119.);
        col+=vec3(1.6,.53,.22)*glint*(.28+grains);
        col+=vec3(.023,.033,.05)*(ripples*.14+big*.6);
        float nearWest=exp(-abs(p.x+397.)*.042);
        float farWest=exp(-abs(p.x+776.)*.034);
        float shore = (nearWest+farWest*.6)*pow(noise(vec2(p.x*.096,p.y*.039)),5.);
        col+=vec3(.30,.16,.071)*shore*(.53+grains);
        float mist=1.-exp(-dist*dist*.00000074);
        col=mix(col,haze,mist);
        col=mix(col,mix(haze,col,.02),1.-smoothstep(.014,.064,view.y));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8800, 8800), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0,-.78,-620);
  scene.add(mesh);
  return material.uniforms.time;
}

function glowMap() {
  return surface(64, 64, (ctx) => {
    const g = ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#fff');
    g.addColorStop(.17,'#ffffffa0');
    g.addColorStop(.48,'#ffffff32');
    g.addColorStop(1,'#ffffff00');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,64,64);
  });
}

const white = new THREE.Color(0xffffff);
const tint = v => new THREE.Color(v);

export function makeCity(scene) {
  atmosphere(scene);
  const time = water(scene);
  const rnd = randomStream(498201);
  const facadeBatches = palettes.map(() => new DistrictBatch(475));
  const distantBatches = palettes.map(() => new DistrictBatch(680));
  const roof = new DistrictBatch(420), solids = new DistrictBatch(420), road = new Batch();
  const ink = new DistrictBatch(420), lamps = new DistrictBatch(420), shade = new Batch();
  const collisions = [], anchors = [], mapBuildings = [], trees = [], pools = [], signs = [], tanks=[];
  const c = {
    roof: tint(0x424350), edge: tint(0x585560), asphalt: tint(0x343642), sidewalk: tint(0x54515a),
    concrete:tint(0x666674), base:tint(0x313240), white:tint(0xc5bac0), paint:tint(0xa18f66),
    curb:tint(0x5d5960), grass:tint(0x343c37), earth:tint(0x514b43), water:tint(0x192d3a),
    lamp:tint(0xffd39a), rose:tint(0xfc758d), teal:tint(0x74dedc), violet:tint(0xb884f5)
  };
  const box = (batch,x,y,z,w,h,d,col) => batch.box(x,y,z,w,h,d,col);
  const flat = (batch,x,y,z,w,d,col) => batch.box(x,y,z,w,.012,d,col,true,false);
  const pole = (x,z, height = 5.2, glow = 1) => {
    box(solids,x,0,z,.19,height,.19,c.edge);
    box(solids,x+.43,height-.23,z,1.02,.15,.17,c.edge);
    box(lamps,x+.84,height-.3,z,.48,.10,.36,c.lamp);
    if (glow) pools.push([x+.84,.095,z,11,9,glow]);
  };

  function rooftop(x, z, w, d, t, style, detail) {
    const base = t + .22;
    flat(roof,x,base,z,w,d,c.roof);
    if (!detail) return;
    const edge = style === 3 ? c.curb : c.edge;
    box(solids,x,base,z-d/2+.24,w,.76,.48,edge);
    box(solids,x,base,z+d/2-.24,w,.76,.48,edge);
    box(solids,x-w/2+.24,base,z,.48,.76,d,edge);
    box(solids,x+w/2-.24,base,z,.48,.76,d,edge);
    const coreW = w*(.21+rnd()*.18), coreD = d*(.28+rnd()*.16);
    const cx=x-w*.15+rnd()*w*.18, cz=z-d*.13+rnd()*d*.23;
    const coreH=1.8+rnd()*2.9;
    box(solids,cx,base,cz,coreW,coreH,coreD,c.base);
    box(solids,cx,base+coreH,cz,coreW+.42,.22,coreD+.42,c.edge);
    for (let n=0; n < Math.floor(w/10); n++) {
      const ax=x-w*.33+n*4.2, az=z+d*.27;
      box(solids,ax,base,az,2.3,.83,1.9,c.concrete);
      box(solids,ax,base+.81,az,1.85,.13,1.42,c.base);
      for(let j=0;j<3;j++) box(solids,ax-.68+j*.67,base+.94,az,.17,.12,1.46,c.edge);
    }
    if (rnd() < .24 && w > 17) {
      const tx=x+w*.28, tz=z-d*.23;
      for (const s of [-1,1]) for (const j of [-1,1]) box(solids,tx+s*1.15,base,tz+j*1.15,.24,2.3,.24,c.base);
      tanks.push({ x:tx, y:base+3.65, z:tz });
    }
    if (t>90 && rnd()<.40) {
      const ax=x+w*.32, az=z+d*.22;
      box(solids,ax,base,az,.23,5.75,.23,c.concrete);
      box(solids,ax,base+3.3,az,2.2,.13,.14,c.edge);
      box(lamps,ax,base+5.72,az,.30,.17,.30,c.rose);
    }
  }

  function building(x,z,w,d,h,style,detail=true,shape=0,solid=true) {
    const u=(rnd()*16|0)/16, v=(rnd()*16|0)/16;
    const entryH = detail ? 3.1 : .8;
    box(solids,x,0,z,w+.22,entryH,d+.22,c.base);
    if (detail) {
      box(solids,x,entryH-.35,z,w+1.05,.51,d+1.05,c.curb);
      const front=z+d/2+.15;
      for (let i=-1;i<=1;i++) {
        box(solids,x+i*w*.14,.24,front,w*.093,2.37,.15,c.concrete);
        if (i===0 || rnd()>.46) box(lamps,x+i*w*.14,.40,front+.08,w*.065,1.98,.1,tint(0xca9a72));
      }
    }
    if (solid) {
      const offset=Math.min(h*.19,16);
      const left=x-w/2, right=x+w/2, near=z+d/2, far=z-d/2, level=.088;
      shade.face([left,level,near],[right,level,near],
        [right-offset,level,near+offset*.64],[left-offset,level,near+offset*.64],[0,1,0],white);
      shade.face([left,level,far],[left,level,near],
        [left-offset,level,near+offset*.64],[left-offset,level,far+offset*.64],[0,1,0],white);
    }
    let y=entryH;
    const warmth=.78+u*.22;
    const wallTone=white.clone().setRGB(warmth+.04*v,warmth,warmth+.048*(1-v));
    const rings = (shape === 2 && h > 75) ? [[1,.66],[.81,.22],[.59,.12]]
      : (shape === 1 && h > 45) ? [[1,.79],[.84,.21]] : [[1,1]];
    let widest = true;
    for (const [scale,fraction] of rings) {
      const floorH=(h-entryH)*fraction, sw=w*scale, sd=d*scale;
      const batch=solid ? facadeBatches[style] : distantBatches[style];
      batch.box(x,y,z,sw,floorH,sd,wallTone,false,true,u,v,style===2||style===5 ? 3.2 : 2.65);
      if (solid) collisions.push({ x,z,w:sw,d:sd,y,h:y+floorH+.19 });
      if (widest) {
        if(solid) mapBuildings.push({x,z,w,d,style});
        widest=false;
      }
      y+=floorH;
      const lip = detail ? .85 : .31;
      box(solids,x,y-.35,z,sw+lip,.59,sd+lip,style===3 ? c.curb : c.edge);
      rooftop(x,z,sw,sd,y,style,detail && scale===rings[rings.length-1][0]);
      if (detail && (style===2 || style===5) && h>60) {
        const b=y-floorH, f=floorH/6;
        for (let i=1;i<6;i++) {
          box(solids,x,b+i*f,z,sw+.27,.14,sd+.28,c.edge);
        }
      }
      if(detail && (style===1||style===3) && w>24 && h>50) {
        const bottom=y-floorH;
        const divisions=style===3?5:3;
        for(let i=0;i<=divisions;i++){
          const r=i/divisions-.5;
          const bevel=i===0||i===divisions?.59:.26;
          for(const side of [-1,1]){
            box(solids,x+r*sw,bottom,z+side*sd/2,bevel,floorH,.33,c.curb);
            box(solids,x+side*sw/2,bottom,z+r*sd,.33,floorH,bevel,c.curb);
          }
        }
        box(solids,x,y-.8,z,sw+.92,.43,sd+.92,c.concrete);
      }
    }
    if (solid && h > 24) anchors.push({x,z,y:h,w:w*rings.at(-1)[0],d:d*rings.at(-1)[0]});
    if (detail && h > 62 && rnd() < .34) {
      const col = [c.rose,c.teal,c.violet][Math.floor(rnd()*3)];
      box(lamps,x,h-.9,z+d/2+.29,w*.88,.21,.22,col);
      box(lamps,x+(rnd()<.5?-1:1)*(w/2+.25),h-.9,z,.22,.21,d*.86,col);
    }
    if (detail && h>50 && rnd()<.15 && w>19) signs.push({x,y:h*.78,z:z+d/2+.30,w:w*.81,style});
  }

  const minX=-396, maxX=462, minZ=-1320, maxZ=528;
  box(solids,(minX+maxX)/2,-1.15,(minZ+maxZ)/2,maxX-minX,1.08,maxZ-minZ,c.concrete);
  flat(road,(minX+maxX)/2,-.06,(minZ+maxZ)/2,maxX-minX,maxZ-minZ,c.asphalt);
  for (let gx=-6;gx<7;gx++) {
    for (let gz=-20;gz<8;gz++) {
      const bx=(gx+.5)*BLOCK, bz=(gz+.5)*BLOCK;
      const width=BLOCK-14, midSz=BLOCK-13;
      const inPark=(gx===1||gx===2)&&(gz===1||gz===2);
      if (inPark) continue;
      flat(roof,bx,.055,bz,width+2.3,midSz+1.4,c.sidewalk);
      if (gz>-14) {
        for (const side of [-1,1]) {
          pole(bx+side*25.7,bz-11.5,5.15,.81);
          if ((gx+gz)%3===0) pole(bx+side*19.5,bz+26.1,4.9,.69);
        }
      }
      const close = gz>=-14 && gx>=-4 && gx<=4;
      const district = Math.exp(-Math.abs(gx+.15)*.29) * (0.79+.21*Math.cos((gz+5)*.34));
      const streetFront = gx>-3 && gx<3;
      let height = 16+Math.pow(rnd(),.99)*(31+district*91);
      if (streetFront && rnd() < .23) height+=35+rnd()*43;
      if (gx===-6 || gx===6) height*=.67;
      if (gz>=3 && gz<=5 && (gx===-1 || gx===0)) height=Math.min(height,95);
      if (gx===0 && gz===1) {
        building(bx+1,bz-2,34,40,139,5,true,2);
        building(bx+14,bz+18,17,12,23,3,true);
      } else if (gx===-2 && gz===2) {
        building(bx-4,bz,39,43,151,3,true,2);
        box(solids,bx-4,151,bz,4.8,13,4.8,c.concrete);
        box(solids,bx-4,164,bz,.65,24,.65,c.edge);
        box(lamps,bx-4,188,bz,.54,.48,.54,c.rose);
      } else if (gx===2 && gz===-4) {
        building(bx,bz,39,40,217,2,true,2);
        box(solids,bx,217,bz,6.5,14,6.5,c.edge);
        box(solids,bx,231,bz,.58,34,.58,c.concrete);
        box(lamps,bx,265,bz,.82,.7,.82,c.rose);
        signs.push({x:bx,y:174,z:bz+16.3,w:27,style:2,text:'NORTHBANK'});
      } else if (gx===-2 && gz===-6) {
        building(bx,bz,43,44,165,3,true,2);
        signs.push({x:bx,y:125,z:bz+18.1,w:28,style:5,text:'MERIDIAN'});
      } else if (gx===0 && gz===-7) {
        building(bx+3,bz,39,43,132,5,true,1);
      } else if (rnd() < .33) {
        const style=Math.floor(rnd()*7);
        building(bx+4*rnd()-2,bz+5*rnd()-2,31+rnd()*14,30+rnd()*16,height,style,close,rnd()<.45?1:2);
      } else {
        const flip=rnd()>.5;
        for(const side of [-1,1]) {
          const w=18+rnd()*4.2, d=30+rnd()*16;
          const x=bx+side*12.5, z=bz+(rnd()-.5)*4.6;
          building(x,z,flip?d:w,flip?w:d,height*(side===-1 ? 1 : .42+rnd()*.6),Math.floor(rnd()*7),close,rnd()<.47?1:0);
        }
      }
    }
  }

  for(let gx=-6;gx<=7;gx++) {
    const x=gx*BLOCK;
    for(let gz=-20;gz<8;gz++) {
      const z=gz*BLOCK;
      if(gx===2&&(gz===1||gz===2)) continue;
      for(let k=-2;k<=2;k++) flat(ink,x-.05,.072,z+33+k*8,.13,3.3,c.paint);
      if(gz>=-13) for(const end of [-1,1]) for(let p=-4;p<=4;p++) {
        flat(ink,x+p*1.12,.075,z+end*7.8,.47,2.65,c.white);
      }
    }
  }
  for(let gz=-20;gz<=8;gz++) {
    const z=gz*BLOCK;
    for(let gx=-6;gx<7;gx++) {
      const x=gx*BLOCK;
      if(gz===2&&(gx===1||gx===2)) continue;
      for(let k=-2;k<=2;k++) flat(ink,x+33+k*8,.072,z-.08,3.23,.13,c.paint);
      if(gz>=-13) for(const end of [-1,1]) for(let p=-4;p<=4;p++) {
        flat(ink,x+end*7.8,.075,z+p*1.12,2.65,.47,c.white);
      }
    }
  }

  const parkPatch = {x:132,z:132,w:120,d:120};
  flat(roof,parkPatch.x,.079,parkPatch.z,120,120,c.grass);
  flat(roof,138,.091,132,42,61,c.water);
  flat(roof,147,.092,146,34,43,c.water);
  flat(roof,121,.090,118,38,30,c.water);
  flat(ink,132,.099,189,115,2.3,c.earth);
  flat(ink,132,.099,77,113,2.3,c.earth);
  flat(ink,76,.099,132,2.3,110,c.earth);
  flat(ink,187,.099,132,2.3,110,c.earth);
  flat(ink,132,.097,108,110,1.2,c.earth);
  box(solids,132,.096,112,37,.46,2.15,c.edge);
  for(let i=0;i<185;i++) {
    const x=74+rnd()*116,z=74+rnd()*116;
    if(x>104&&x<170&&z>101&&z<168) continue;
    trees.push({x,z,h:2.1+rnd()*5,r:1.2+rnd()*2.8});
  }
  for (let i=0;i<55;i++) trees.push({x:minX+3+rnd()*2,z:-950+i*25+rnd()*6,h:2.6+rnd()*2,r:1.25+rnd()*1.5});
  for (let z=-480;z<480;z+=7.5) {
    box(solids,minX-.64,-.62,z,1.05,1.4,6.8,c.edge);
    if (Math.round(z/7.5)%3===0) pole(minX+2.2,z,4.7,.7);
  }
  for (let i=0;i<6;i++) {
    const z=226-i*53;
    box(solids,minX-17,-.43,z,32,.65,9,c.edge);
    box(lamps,minX-31.9,.18,z,.52,.27,8.7,c.lamp);
  }

  // Low distant boroughs and a deeper belt of high-rises sit across the water.
  const shore = new Batch();
  box(shore,-1115,-1.2,-420,690,1.15,2220,c.asphalt);
  box(shore,978,-1.2,-630,530,1.15,2170,c.asphalt);
  box(shore,-30,-1.2,-1890,2120,1.15,550,c.asphalt);
  for(let i=0;i<450;i++) {
    const reg=i%3;
    const x=reg===0?-797-rnd()*545:reg===1?725+rnd()*486:-1020+rnd()*2020;
    const z=reg===2?-1637-rnd()*440:-1480+rnd()*2120;
    building(x,z,12+rnd()*34,14+rnd()*39,8+Math.pow(rnd(),1.8)*(reg===1?78:57),Math.floor(rnd()*7),false,0,false);
  }
  shore.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}),scene);

  function suspensionBridge(z,xA,xB) {
    const span=xB-xA, xMid=(xA+xB)/2, y=18.2;
    box(solids,xMid,y,z,span,1.35,12,c.edge);
    flat(road,xMid,y+1.37,z,span,11,c.asphalt);
    for(let x=xA+3;x<xB;x+=6) {
      flat(ink,x,y+1.4,z,2.1,.15,c.paint);
      for(const side of [-1,1]) box(lamps,x,y+.53,z+side*5.97,1.2,.10,.12,c.lamp);
    }
    const towers=[xA+span*.25,xA+span*.75];
    for(const x of towers) {
      for(const s of [-1,1]) {
        box(solids,x,-.6,z+s*5.2,4.2,54,3.7,c.curb);
        box(solids,x,52.9,z+s*5.2,4.8,.85,4.2,c.edge);
        box(lamps,x,53.77,z+s*5.2,.49,.43,.49,c.rose);
      }
      box(solids,x,42,z,3.8,3.4,12.1,c.edge);
      box(solids,x,32,z,2.9,1.2,11.8,c.edge);
    }
    for(const s of [-1,1]) {
      const pts=[];
      for(let i=0;i<=68;i++) {
        const x=xA+span*i/68;
        const rel=i/68;
        const a=(rel-.5)*4;
        const h=rel<.25 ? 20+33*Math.pow(rel*4,1.36) : rel>.75 ? 20+33*Math.pow((1-rel)*4,1.36) : 22+31*a*a;
        pts.push(new THREE.Vector3(x,h,z+s*5.2));
        if(i%2===0 && h>21) box(solids,x,19.4,z+s*5.2,.12,h-19.4,.12,c.curb);
      }
      const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),68,.39,5,false),
        new THREE.MeshStandardMaterial({color:0x8b7d82,roughness:.68}));
      scene.add(wire);
    }
  }
  suspensionBridge(143,-779,-393);
  suspensionBridge(-754,-776,-395);

  const asphalt = surface(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#c5bcc0';ctx.fillRect(0,0,w,h);
    const r=randomStream(481);
    for(let i=0;i<9400;i++){
      ctx.fillStyle=r()>.5?'#f4effc47':'#34354147';
      ctx.fillRect(r()*w,r()*h,.4+r()*2,.3+r()*2);
    }
    for(let i=0;i<12;i++){
      const x=r()*w,y=r()*h;
      ctx.fillStyle='#1a162920';ctx.fillRect(x,y,16+r()*45,9+r()*32);
    }
  });
  const rooftopMap = surface(256,256,(ctx,w,h)=>{
    ctx.fillStyle='#dfd4da';ctx.fillRect(0,0,w,h);
    const r=randomStream(486);
    for (let i=0;i<3800;i++) {
      ctx.fillStyle=r()>.5?'#f0f2f359':'#36313936';
      ctx.fillRect(r()*w,r()*h,.7+r()*2,.7+r()*2);
    }
    ctx.fillStyle='#40374631';
    for(let n=0;n<256;n+=64){ctx.fillRect(0,n,w,1);ctx.fillRect(n,0,1,h);}
  });

  facadeBatches.forEach((batch,i)=>{
    const near=facade(i);
    batch.mesh(near,scene);
    distantBatches[i].mesh(new THREE.MeshLambertMaterial({
      vertexColors:true,map:near.map,emissiveMap:near.emissiveMap,
      emissive:near.emissive,emissiveIntensity:near.emissiveIntensity
    }),scene);
  });
  solids.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.79}),scene);
  roof.mesh(new THREE.MeshStandardMaterial({vertexColors:true,map:rooftopMap,roughness:.89}),scene);
  road.mesh(new THREE.MeshStandardMaterial({vertexColors:true,map:asphalt,roughness:.88}),scene);
  ink.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}),scene);
  lamps.mesh(new THREE.MeshBasicMaterial({vertexColors:true,color:0xf9e0d3}),scene);
  const shadowMap=surface(8,64,(ctx,w,h)=>{
    const fill=ctx.createLinearGradient(0,h,0,0);
    fill.addColorStop(0,'#17131dcc');
    fill.addColorStop(.52,'#17131d69');
    fill.addColorStop(1,'#17131d00');
    ctx.fillStyle=fill;ctx.fillRect(0,0,w,h);
  });
  shadowMap.wrapS=shadowMap.wrapT=THREE.ClampToEdgeWrapping;
  shade.mesh(new THREE.MeshBasicMaterial({
    opacity:.52,map:shadowMap,transparent:true,depthWrite:false,side:THREE.DoubleSide
  }),scene).renderOrder=1;

  const glow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map:glowMap(),transparent:true,depthWrite:false,opacity:.43,
    blending:THREE.AdditiveBlending,color:0xffbc7c
  }),pools.length);
  const dummy = new THREE.Object3D();
  dummy.rotation.x=-Math.PI/2;
  for(let i=0;i<pools.length;i++){
    const [x,y,z,w,d,level]=pools[i];
    dummy.position.set(x,y,z);dummy.scale.set(w,d,1);dummy.updateMatrix();
    glow.setMatrixAt(i,dummy.matrix);
    glow.setColorAt(i,new THREE.Color().setScalar(level));
  }
  scene.add(glow);

  const tankBodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.6,1.6,2.8,10),
    new THREE.MeshStandardMaterial({color:0x635252,roughness:.82}),tanks.length);
  const tankCaps = new THREE.InstancedMesh(new THREE.ConeGeometry(1.76,.87,10),
    new THREE.MeshStandardMaterial({color:0x3f3845}),tanks.length);
  dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);
  for(let i=0;i<tanks.length;i++){
    const t=tanks[i];
    dummy.position.set(t.x,t.y,t.z);dummy.updateMatrix();tankBodies.setMatrixAt(i,dummy.matrix);
    dummy.position.y+=1.8;dummy.updateMatrix();tankCaps.setMatrixAt(i,dummy.matrix);
  }
  scene.add(tankBodies,tankCaps);

  function sign(spec) {
    const words=['ALDER','VANTAGE','KINETIC','ORIEL','ELARA','CIRRUS','WAVERLY'];
    const key=spec.style;
    const map=surface(384,92,(ctx,w,h)=>{
      ctx.fillStyle='#171622';ctx.fillRect(0,0,w,h);
      const col=['#ffe0af','#ffb0a0','#d2d7ff','#ffe3b9','#e2a4ff','#9ce6f2','#ffc4df'][key];
      ctx.strokeStyle=col+'81'; ctx.lineWidth=2;ctx.strokeRect(4,6,w-8,h-12);
      ctx.font='700 45px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.shadowColor=col;ctx.shadowBlur=10;ctx.fillStyle=col;
      ctx.fillText(spec.text||words[key],w/2,h/2+2,w-30);
    });
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(spec.w,spec.w*.238),new THREE.MeshBasicMaterial({map}));
    mesh.position.set(spec.x,spec.y,spec.z);
    scene.add(mesh);
  }
  signs.forEach(sign);

  const treeBatch = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),
    new THREE.MeshStandardMaterial({roughness:.96,flatShading:true}), trees.length*3);
  const trunkBatch=new THREE.InstancedMesh(new THREE.CylinderGeometry(.092,.16,1,6),
    new THREE.MeshStandardMaterial({color:0x57474a,roughness:1}),trees.length);
  const greens=[0x35453c,0x414c39,0x575438,0x34443f,0x4f5138,0x465247];
  for(let i=0;i<trees.length;i++){
    const {x,z,h,r}=trees[i];
    dummy.rotation.set(0,0,0);dummy.position.set(x,h*.28,z);dummy.scale.set(r*.93,h*.68,r*.93);
    dummy.updateMatrix();trunkBatch.setMatrixAt(i,dummy.matrix);
    for(let j=0;j<3;j++){
      const a=rnd()*Math.PI*2,m=j===0?0:r*.47;
      dummy.position.set(x+Math.cos(a)*m,h*.65+j*r*.28,z+Math.sin(a)*m);
      dummy.rotation.set(rnd(),rnd()*6,rnd());dummy.scale.set(r*(.72+rnd()*.32),r*1.17,r*(.7+rnd()*.32));
      dummy.updateMatrix();treeBatch.setMatrixAt(i*3+j,dummy.matrix);
      treeBatch.setColorAt(i*3+j,tint(greens[Math.floor(rnd()*greens.length)]));
    }
  }
  scene.add(treeBatch,trunkBatch);

  const traffic = makeTraffic(scene, rnd, minX, maxX, minZ, maxZ);
  const ferries = makeFerries(scene);
  return {
    collisions, anchors, mapBuildings, bounds:{minX,maxX,minZ,maxZ},
    update(t) { time.value=t; traffic(t); ferries(t); }
  };
}

function makeFerries(scene) {
  const hullShape=new THREE.Shape();
  hullShape.moveTo(-2.45,7.8);
  hullShape.lineTo(2.45,7.8);
  hullShape.lineTo(2.38,-5.8);
  hullShape.quadraticCurveTo(2.12,-8.8,0,-11.3);
  hullShape.quadraticCurveTo(-2.12,-8.8,-2.38,-5.8);
  hullShape.closePath();
  const hull=new THREE.ExtrudeGeometry(hullShape,{depth:1.23,bevelEnabled:true,bevelThickness:.22,bevelSize:.17,bevelSegments:1});
  hull.rotateX(Math.PI/2);
  const ivory=new THREE.MeshStandardMaterial({color:0xb1a8a1,roughness:.55});
  const slate=new THREE.MeshStandardMaterial({color:0x2c3a53,roughness:.73});
  const glass=new THREE.MeshStandardMaterial({color:0x58545f,emissive:0xffc790,emissiveIntensity:.44,roughness:.46});
  const lights=new THREE.MeshBasicMaterial({color:0xffdcb1});
  const boat=new THREE.Group();
  const body=new THREE.Mesh(hull,slate);
  body.position.y=.78;boat.add(body);
  const fittings=new Map();
  function part(w,h,d,x,y,z,mat){
    if(!fittings.has(mat))fittings.set(mat,new Batch());
    fittings.get(mat).box(x,y-h/2,z,w,h,d,white);
  }
  part(3.96,.31,13.25,0,.92,.03,ivory);
  part(3.10,1.33,7,0,1.61,.89,ivory);
  part(3.23,.19,7.35,0,2.28,.89,slate);
  part(2.55,.81,2.2,0,2.73,1.66,ivory);
  part(1.7,.47,.13,0,2.82,2.81,glass);
  part(.89,.92,1,0,2.84,-1.23,slate);
  part(.18,1.12,.18,0,3.78,1.14,ivory);
  part(.31,.17,.31,0,4.42,1.14,lights);
  for(const side of [-1,1]){
    for(let j=0;j<5;j++)part(.10,.56,.84,side*1.57,1.71,j*1.29-1.75,glass);
    part(.18,.11,9.3,side*2.06,1.29,-.32,ivory);
    for(let j=0;j<6;j++)part(.081,.47,.083,side*2.06,1.07,j*1.72-4.64,ivory);
  }
  fittings.forEach((batch,mat)=>batch.mesh(mat,boat));
  const wakeMap=surface(128,256,(ctx,w,h)=>{
    const taper=ctx.createLinearGradient(0,0,0,h);
    taper.addColorStop(0,'#b1ccd900');
    taper.addColorStop(.52,'#bdd3dd59');
    taper.addColorStop(1,'#e7e7df96');
    ctx.strokeStyle=taper;ctx.lineWidth=2.2;
    for(let j=0;j<4;j++){
      ctx.beginPath();ctx.moveTo(w*.5-j*2.3,h);
      ctx.quadraticCurveTo(w*.29-j*3.1,h*.54,w*.12-j*3,h*.065);ctx.stroke();
      ctx.beginPath();ctx.moveTo(w*.5+j*2.3,h);
      ctx.quadraticCurveTo(w*.71+j*3.1,h*.54,w*.88+j*3,h*.065);ctx.stroke();
    }
  });
  const wake=new THREE.Mesh(new THREE.PlaneGeometry(18,52),new THREE.MeshBasicMaterial({
    map:wakeMap,transparent:true,opacity:.68,depthWrite:false
  }));
  wake.rotation.x=-Math.PI/2;wake.rotation.z=Math.PI;wake.position.set(0,-.54,33);boat.add(wake);
  const boats=[boat,boat.clone(),boat.clone()];
  scene.add(...boats);
  return t=>boats.forEach((b,i)=>{
    const direction=i===1?-1:1;
    b.position.set(-514-i*71,-.17,-1370+THREE.MathUtils.euclideanModulo(390+i*531+t*(9+i)*direction,1900));
    b.rotation.y=direction>0?Math.PI:0;
  });
}

function makeTraffic(scene,rnd,minX,maxX,minZ,maxZ) {
  const count=136, cars=[];
  const chassis=new THREE.InstancedMesh(new THREE.BoxGeometry(1.80,.70,4.25),
    new THREE.MeshStandardMaterial({roughness:.48,metalness:.3}),count);
  const glass=new THREE.InstancedMesh(new THREE.BoxGeometry(1.53,.41,2.3),
    new THREE.MeshStandardMaterial({color:0x262b3d,roughness:.35}),count);
  const head=new THREE.InstancedMesh(new THREE.BoxGeometry(1.5,.13,.09),
    new THREE.MeshBasicMaterial({color:0xffdfb7}),count);
  const rear=new THREE.InstancedMesh(new THREE.BoxGeometry(1.56,.12,.085),
    new THREE.MeshBasicMaterial({color:0xff5269}),count);
  const halo=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),
    new THREE.MeshBasicMaterial({
      map:glowMap(),color:0xffdcaa,transparent:true,depthWrite:false,opacity:.39,blending:THREE.AdditiveBlending
    }),count);
  const palette=[0x656575,0x715c60,0xa29ea1,0xb59a62,0x42536e,0x635356];
  const dummy = new THREE.Object3D();
  for(let i=0;i<count;i++){
    const axis=i%3===0?1:0, dir=rnd()>.5?1:-1;
    let lane=axis===0 ? (Math.floor(rnd()*11)-5)*BLOCK : (Math.floor(rnd()*24)-16)*BLOCK;
    if(axis===0&&lane===132)lane=198;
    if(axis===1&&lane===132)lane=198;
    cars.push({axis,dir,lane:lane+dir*3.35,t0:rnd(),speed:9+rnd()*9});
    chassis.setColorAt(i,tint(palette[Math.floor(rnd()*palette.length)]));
  }
  [chassis,glass,head,rear,halo].forEach(mesh=>{mesh.frustumCulled=false;scene.add(mesh);});
  return t=>{
    for(let i=0;i<count;i++){
      const car=cars[i], az=car.axis===0;
      const lower=az?minZ:minX, upper=az?maxZ:maxX, span=upper-lower;
      const pos=lower+THREE.MathUtils.euclideanModulo(car.t0*span+t*car.speed*car.dir,span);
      const x=az?car.lane:pos,z=az?pos:car.lane;
      const dx=az?0:car.dir,dz=az?car.dir:0;
      dummy.rotation.set(0,Math.atan2(dx,dz),0);
      dummy.scale.set(1,1,1);
      dummy.position.set(x,.51,z);dummy.updateMatrix();chassis.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x-dx*.26,1.04,z-dz*.26);dummy.updateMatrix();glass.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x+dx*2.16,.58,z+dz*2.16);dummy.updateMatrix();head.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x-dx*2.16,.63,z-dz*2.16);dummy.updateMatrix();rear.setMatrixAt(i,dummy.matrix);
      dummy.rotation.set(-Math.PI/2,0,az?0:Math.PI/2);
      dummy.position.set(x+dx*4.1,.112,z+dz*4.1);
      dummy.scale.set(4.5,8,1);dummy.updateMatrix();halo.setMatrixAt(i,dummy.matrix);
    }
    [chassis,glass,head,rear,halo].forEach(mesh=>mesh.instanceMatrix.needsUpdate=true);
  };
}
