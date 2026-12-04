import * as T from '../../_shared/three.module.js';
import {TAU, clamp, mix, smooth, random, noise, canvas, texture, surface, mesh, group, line} from './materials.js';

export const ARENA = 17.2;
const sunDirection = new T.Vector3(-.44, .69, -.57).normalize();
const dummy = new T.Object3D();
const vec = new T.Vector3();

export function groundY(x, z) {
  const edge = smooth(8, 29, Math.hypot(x, z));
  return .13 * Math.sin(z * .29 + x * .31) + .12 * Math.cos(x * .82 - z * .18) +
    (noise(x * .16, z * .16, 41) - .5) * .43 + edge * (noise(x * .084, z * .084, 23) * 3.6 - .15);
}

class Batch {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.idx = []; }
  add(geo, matrix, color = null) {
    const start = this.p.length / 3;
    const a = geo.attributes;
    const normal = new T.Matrix3().getNormalMatrix(matrix);
    for (let i = 0; i < a.position.count; i++) {
      vec.fromBufferAttribute(a.position, i).applyMatrix4(matrix);
      this.p.push(vec.x, vec.y, vec.z);
      vec.fromBufferAttribute(a.normal, i).applyNormalMatrix(normal);
      this.n.push(vec.x, vec.y, vec.z);
      this.uv.push(a.uv?.getX(i) ?? 0, a.uv?.getY(i) ?? 0);
      this.c.push((a.color?.getX(i) ?? 1) * (color?.r ?? 1), (a.color?.getY(i) ?? 1) * (color?.g ?? 1),
        (a.color?.getZ(i) ?? 1) * (color?.b ?? 1));
    }
    const count = geo.index?.count ?? a.position.count;
    for (let i = 0; i < count; i++) this.idx.push(start + (geo.index ? geo.index.getX(i) : i));
  }
  finish(parent, material, shadow = true) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    geo.setIndex(this.idx);
    return mesh(parent, geo, material, 0, 0, 0, shadow);
  }
}

class Regions {
  constructor(width) { this.width=width; this.batches=new Map(); }
  at(x,z) {
    const key=Math.floor(x/this.width)+','+Math.floor(z/this.width);
    if(!this.batches.has(key)) this.batches.set(key,new Batch());
    return this.batches.get(key);
  }
  finish(scene,material,casts=true,receives=true) {
    for(const batch of this.batches.values()) batch.finish(scene,material,casts).receiveShadow=receives;
  }
}

function transform(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  dummy.position.set(x, y, z);
  dummy.scale.set(sx, sy, sz);
  dummy.rotation.set(rx, ry, rz);
  dummy.updateMatrix();
  return dummy.matrix;
}

function glade(scene) {
  const geo = new T.PlaneGeometry(168, 168, 144, 144).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = [];
  const ochre = new T.Color('#e7bd8e'), green = new T.Color('#abc176'), shade = new T.Color();
  const mulch = surface('dirt', ['#393226','#665944','#82775b','#b2a383'], {repeat: 42, bump: 1.12, vertexColors: true});
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    p.setY(i, groundY(x, z));
    uv.setXY(i, (x + 84) / 168, (z + 84) / 168);
    const lane = Math.abs(x - 2.8 * Math.sin(z * .14));
    const path = smooth(1.1, 4.15, lane);
    const variation = noise(x * .52, z * .52, 74) * .48 + noise(x * .17, z * .17, 98) * .52;
    const moss = clamp(path * (.33 + variation * .84) + (variation - .5) * .49);
    shade.copy(ochre).lerp(green, moss).multiplyScalar(.68 + variation * .55);
    colors.push(shade.r, shade.g, shade.b);
  }
  geo.computeVertexNormals();
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  mesh(scene, geo, mulch, 0, 0, 0, false);
}

function taperedCurve(points, widths, seed, sides = 9) {
  const path = new T.CatmullRomCurve3(points);
  const rings = (points.length - 1) * 3;
  const frames = path.computeFrenetFrames(rings, false);
  const positions = [], uv = [], indices = [];
  const rand = random(seed);
  const grooves = Array.from({length: sides}, () => .8 + rand() * .31);
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const pos = path.getPointAt(t);
    const ring = Math.min(Math.floor(t * (widths.length - 1)), widths.length - 2);
    const rad = mix(widths[ring], widths[ring + 1], t * (widths.length - 1) - ring);
    for (let i = 0; i <= sides; i++) {
      const a = i / sides * TAU;
      const r = rad * grooves[i % sides] * (1 + Math.sin(a * 3 + t * 6) * .08);
      const q = pos.clone().addScaledVector(frames.normals[j], Math.cos(a) * r)
        .addScaledVector(frames.binormals[j], Math.sin(a) * r);
      positions.push(...q);
      uv.push(i / sides, t * path.getLength() * .18);
      if (j > 0 && i > 0) {
        const k = j * (sides + 1) + i, l = k - sides - 1;
        indices.push(k - 1, l - 1, k, l - 1, l, k);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function leavesMap() {
  return texture(canvas(512, (ctx, size) => {
    const rand = random(0xb151);
    ctx.translate(size / 2, size * .56);
    const twig = (x, y, angle, length, power) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = '#53513a';
      ctx.lineWidth = 2 * power;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(11 * power, -length * .44, 4 * power, -length);
      ctx.stroke();
      for (let j = 0; j < 32 * power; j++) {
        const t = j / (32 * power), side = j % 2 ? -1 : 1;
        const spread = (1 - t * .65) * (17 + 20 * rand()) * power;
        const tx = side * spread, ty = -t * length - (8 + rand() * 22) * power;
        const luma = Math.floor(28 + rand() * 35);
        ctx.fillStyle = `rgb(${luma + 12},${luma + 22},${luma - 2})`;
        ctx.beginPath();
        ctx.moveTo(5 * power, -t * length);
        ctx.quadraticCurveTo(tx * .48, ty + 2 * power, tx, ty);
        ctx.quadraticCurveTo(tx * .63, ty + 9 * power, 5 * power, -t * length);
        ctx.fill();
      }
      ctx.restore();
    };
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * TAU + rand() * .35;
      const r = 23 + rand() * 95;
      twig(Math.sin(a) * r, -Math.cos(a) * r * .73, a, 52 + rand() * 118, .65 + rand() * .65);
    }
    for (let i = 0; i < 11; i++) twig(rand() * 74 - 37, rand() * 58 - 20, rand() * TAU, 65 + rand() * 66, .81);
  }));
}

function forest(scene, rand, obstacles) {
  const bark = surface('bark', ['#211b18','#443b2f','#66594a','#958678'],
    {bump: 1.22, vertexColors: true});
  const leaf = new T.MeshLambertMaterial({
    map: leavesMap(), alphaTest: .46, side: T.DoubleSide, vertexColors: true
  });
  const stemRegions = new Regions(17), canopyRegions = new Regions(17);
  const foliage = new T.PlaneGeometry(1, 1);
  const treeDye = new T.Color(), leafDye = new T.Color(), id = new T.Matrix4();
  let number = 1;
  function tree(x, z, h, radius, crooked, detail = true) {
    const stems=stemRegions.at(x,z), leaves=canopyRegions.at(x,z);
    const y = groundY(x, z) - .08;
    const leanX = (rand() - .5) * crooked, leanZ = (rand() - .5) * crooked;
    const lift = (t, arc = 0) => new T.Vector3(x + leanX * t + arc, y + h * t, z + leanZ * t);
    const main = [lift(0), lift(.17, -.1), lift(.43, .21), lift(.72, -.19), lift(1)];
    treeDye.setScalar(.66 + rand() * .55);
    const stem = taperedCurve(main, [radius * 1.4, radius, radius * .75, radius * .43, .016], number++, detail ? 13 : 8);
    stems.add(stem, id, treeDye);
    if (detail) {
      if (Math.hypot(x, z) < 19) obstacles.push({x, z, r: radius * .92});
      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5 + rand() * .5, d = radius * (2 + rand() * 2.5);
        const ex = x + Math.cos(a) * d, ez = z + Math.sin(a) * d;
        stems.add(taperedCurve([new T.Vector3(x, y + radius, z),
          new T.Vector3(x + .45 * (ex - x), groundY(x + .45 * (ex - x), z + .45 * (ez - z)) + radius * .36, z + .45 * (ez - z)),
          new T.Vector3(ex, groundY(ex, ez) - .12, ez)], [radius * .55, radius * .31, .035], number++, 7), id, treeDye);
      }
    }
    const n = detail ? 11 : 6;
    for (let i = 0; i < n; i++) {
      const band = i / n, t = .36 + band * .58, a = i * 2.399 + rand() * .7 + number;
      const d = h * (.29 - band * .12) * (.56 + rand() * .6);
      const start = lift(t);
      const end = start.clone().add(new T.Vector3(Math.cos(a) * d, h * (.034 + rand() * .091), Math.sin(a) * d));
      const elbow = start.clone().lerp(end, .46);
      elbow.y -= .23 + rand() * .36;
      if (detail || i % 2 === 0) {
        const r = radius * (.38 - band * .18);
        stems.add(taperedCurve([start, elbow, end], [r, r * .67, .02], number++, 7), id, treeDye);
      }
      for (let b = 0; b < (detail ? 3 : 2); b++) {
        const angle = a + (b - 1) * .73;
        const f = end.clone().lerp(elbow, b * .19);
        f.x += Math.cos(angle) * d * .4;
        f.z += Math.sin(angle) * d * .4;
        f.y += .13 + rand() * .75;
        if (detail && b !== 1) stems.add(taperedCurve([elbow.clone(), end.clone().lerp(f, .38), f],
          [radius * .13, radius * .085, .007], number++, 5), id, treeDye);
        const width = d * (1.1 + rand() * .69) + .9;
        leafDye.setHSL(.221 + rand() * .06, .17 + rand() * .19, .53 + rand() * .29);
        leaves.add(foliage, transform(f.x, f.y, f.z, width, width * .68, 1, -1.17 + rand() * .68, rand() * TAU, rand() * .12), leafDye);
        leaves.add(foliage, transform(f.x, f.y + .24, f.z, width * .87, width * .69, 1, -.12 - rand() * .43, rand() * TAU), leafDye);
      }
    }
  }

  const trees = [
    [-12.1,-7.2,16,1.35,4.8], [12.4,-8.2,16.5,1.5,3.3], [-9.5,3.0,15,1.1,4.5],
    [10.2,6.5,14,1.15,4.5], [-15.2,-15,18,1.15,6], [9,-17.1,13,.92,3.6],
    [-5.5,-17.8,15,1.1,7.4], [16.5,-13.7,16,1.28,5.8], [1.1,-22.4,17,1.2,4],
    [-15,6,16,1.45,5.7], [14,12,16,1.15,4.7], [-10,15,19,1.45,4.8],
    [-17,-2.8,13,.62,4.2], [17,1,15,.65,5.5], [6.5,18,13,.7,5.2]
  ];
  for (const spec of trees) tree(...spec);
  for (let i = 0; i < 111; i++) {
    const a = rand() * TAU, d = 20 + Math.pow(rand(), 1.3) * 54;
    tree(Math.cos(a) * d, Math.sin(a) * d, 8 + rand() * 15, .34 + rand() * .77, 1.7 + rand() * 5, false);
  }
  stemRegions.finish(scene,bark);
  canopyRegions.finish(scene,leaf,true,false);
}

function fallenWood(scene) {
  const bark=surface('bark',['#252821','#423829','#725f44','#9a8465'],{seed:319,bump:.91});
  const endGrain=texture(canvas(256,(ctx,size)=>{
    const center=size/2, rand=random(880), grad=ctx.createRadialGradient(center,center,2,center,center,center);
    grad.addColorStop(0,'#715a40');grad.addColorStop(.23,'#a28c5c');
    grad.addColorStop(.82,'#786747');grad.addColorStop(1,'#3b3728');
    ctx.fillStyle=grad;ctx.fillRect(0,0,size,size);
    for(let i=1;i<=26;i++) {
      const r=i*4.71, a1=rand()*TAU,a2=rand()*TAU;
      ctx.beginPath();
      ctx.lineWidth=.7+rand()*2.4;
      ctx.strokeStyle=i%3===0?'#c8ab7580':'#3f332685';
      for(let j=0;j<=72;j++){
        const a=j/72*TAU, v=r*(1+.035*Math.sin(a*7+a1)+.021*Math.sin(a*11+a2));
        const x=center+v*Math.cos(a)+i*.19,y=center+v*Math.sin(a)-i*.16;
        if(j)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
      ctx.closePath();ctx.stroke();
    }
    for(let i=0;i<18;i++) {
      const a=rand()*TAU, r=41+rand()*77;
      ctx.strokeStyle='#48392785'; ctx.lineWidth=.5+rand()*1.8;
      ctx.beginPath();ctx.moveTo(center+Math.cos(a)*r,center+Math.sin(a)*r);
      ctx.lineTo(center+Math.cos(a+.031)*124,center+Math.sin(a+.031)*124);ctx.stroke();
    }
  }));
  const wood=new T.MeshStandardMaterial({map:endGrain,roughness:.96});
  const timber = new Batch();
  const ends = new Batch();
  const id=new T.Matrix4();
  const pos=(x,z,height)=>new T.Vector3(x,groundY(x,z)+height,z);
  const specs=[
    {points:[pos(-12.7,-10.25,.05),pos(-9.7,-9.68,.55),pos(-7.62,-9.09,.57),pos(-5.94,-8.63,.39)],widths:[.42,.49,.47,.41]},
    {points:[pos(10.98,1.05,.12),pos(9.77,1.28,.50),pos(8.39,2.0,.45),pos(6.73,3.1,.27)],widths:[.59,.46,.34,.23]},
    {points:[pos(-6.9,5.4,.13),pos(-5.41,4.84,.20),pos(-4.4,4.49,.14),pos(-3.8,4.26,.085)],widths:[.11,.13,.085,.029]}
  ];
  specs.forEach(({points,widths},i)=>{
    timber.add(taperedCurve(points,widths,41+i*123,17),id);
    const end=points.at(-1), direction=end.clone().sub(points.at(-2)).normalize();
    const cap=new T.CircleGeometry(widths.at(-1)*.99,20);
    dummy.position.copy(end).addScaledVector(direction,.026);
    dummy.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),direction);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    ends.add(cap,dummy.matrix);
    for(let j=0;j<3;j++) {
      const start=points[j].clone().lerp(points[j+1],.42);
      const sign=j%2===0?-1:1;
      const elbow=start.clone().add(new T.Vector3(.18,j<2?.44:.24,sign*.59));
      const tip=elbow.clone().add(new T.Vector3(.28,.25,sign*.64));
      const r=widths[j]*.33;
      timber.add(taperedCurve([start,elbow,tip],[r,r*.68,r*.12],211*j+i,8),id);
    }
  });
  timber.finish(scene,bark);
  ends.finish(scene,wood);

  const fungus = new Batch();
  const capColor=new T.Color();
  const capMaterial=new T.MeshStandardMaterial({roughness:.84,vertexColors:true});
  const cap=new T.LatheGeometry([
    new T.Vector2(0,-.08),new T.Vector2(.44,-.05),new T.Vector2(.80,.02),
    new T.Vector2(.98,.17),new T.Vector2(.77,.35),new T.Vector2(.53,.51),new T.Vector2(0,.58)
  ],12);
  const stem=new T.CylinderGeometry(.10,.15,1,8);
  const prng=random(71238);
  const clumps=[[-5.92,4.96],[5.60,5.45],[7.8,-4.65],[-7.3,-3.86],[-5.68,-8.54],[4.36,-9.42],[-3.1,8.38]];
  for(const [x,z] of clumps) {
    for(let k=0;k<17;k++) {
      const u=x+(prng()-.5)*1.32,v=z+(prng()-.5)*1.14;
      const h=.11+prng()*.17,r=.046+prng()*.08;
      const y=groundY(u,v);
      capColor.setHSL(.092+prng()*.037,.33+prng()*.15,.42+prng()*.245);
      fungus.add(cap,transform(u,y+h,v,r,r*.84,r,-.10+prng()*.27,prng()*TAU),capColor);
      fungus.add(stem,transform(u,y+h*.5,v,r,h,r,0,0,.09),capColor.set('#aaa18a'));
    }
  }
  fungus.finish(scene,capMaterial,false);
}

function rockGeo(seed, moss) {
  const geo = new T.SphereGeometry(1, seed >= 9000 ? 8 : 22, seed >= 9000 ? 5 : 14);
  const p = geo.attributes.position, colors = [];
  const dark = new T.Color('#777979'), light = new T.Color('#bab6a4'), green = new T.Color('#8a9a49');
  const c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise(2.6 * x + z * 1.7, 2.35 * y - z * .95, seed);
    const chip = noise(x * 9.9 + y * 4.4, z * 9.9 - y * 1.5, seed);
    const s = .78 + n * .42 + chip * .095;
    p.setXYZ(i, x * s, (y * s + (x - z) * .12) * (y > .54 ? .94 : 1), z * s);
    c.copy(dark).lerp(light, n * .65 + chip * .31)
      .lerp(green, moss * smooth(-.07, .63, y + (n - .5) * 1.29) * (.76 + chip * .22));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function stones(scene, rand, obstacles) {
  const rock = surface('stone', ['#353939','#696863','#a5a394','#cbc1a6'], {vertexColors: true, bump: 1.2});
  const rocks = new Regions(13);
  const forms = Array.from({length: 13}, (_, i) => rockGeo(i * 173 + 41, i % 4 === 0 ? .31 : 1));
  const small = Array.from({length: 6}, (_,i) => rockGeo(9010 + i * 178, i % 3 ? .85 : .24));
  const sizes = [
    [-8.6,-8.2,2.8,1.77,2.6], [-12.1,-6,3.6,2.55,2.91], [-11.7,-11.9,3.8,2.96,3.1], 
    [8.55,-5.55,1.95,1.27,1.9], [11.25,-9,3.24,2.77,2.75], [7.55,-11,2.65,2.22,2.72],
    [-9.2,1.8,2.3,1.4,1.75], [8.8,1.8,1.8,1.3,1.35], [-8.9,7.7,2.75,1.7,2.65],
    [9.2,10.4,3.4,1.85,2.3], [-4.7,14.3,2.65,1.8,2.7], [7,15.5,3,2.3,3.5],
    [-4.7,-13.6,2.4,1.83,2.6], [-10,-16,5.5,4.9,3.8], [11,-16,4.1,4.9,3.3],
    [13,-21,5.6,7.4,5.7], [-18,-22,6.4,5.2,4.6]
  ];
  sizes.forEach(([x, z, a, b, c], i) => {
    rocks.at(x,z).add(forms[(i + 1) % forms.length], transform(x, groundY(x, z) + b * .44, z, a, b, c, 0, rand() * TAU));
    if (Math.hypot(x, z) < 20) obstacles.push({x, z, r: Math.min(a, c) * .73});
  });
  for (let i = 0; i < 1640; i++) {
    const x = (rand() - .5) * 89, z = (rand() - .5) * 89;
    const s = (Math.hypot(x, z) < 9 ? .29 : 1.23) * Math.pow(rand(), 3) + .044;
    rocks.at(x,z).add(small[i % small.length], transform(x, groundY(x, z) + s * .025, z,
      s * (1 + rand() * .72), s * (.42 + rand() * .64), s, 0, rand() * TAU));
  }
  rocks.finish(scene, rock);
}

function vegetation(scene, rand) {
  const beds=new Map();
  const bladeA = new T.Color('#343d19'), bladeB = new T.Color('#879458'), lit = new T.Color();
  function ribbon(points, color) {
    const key=Math.floor(points[0][0]/11)+','+Math.floor(points[0][2]/11);
    if(!beds.has(key)) beds.set(key,{p:[],uv:[],colors:[],indices:[]});
    const {p,uv,colors,indices}=beds.get(key);
    const start = p.length / 3;
    points.forEach(([x, y, z], i) => {
      p.push(x, y, z);
      lit.copy(bladeA).lerp(color, i < 2 ? .26 : .88);
      colors.push(lit.r, lit.g, lit.b);
      uv.push(i & 1, i / points.length);
    });
    for (let i = 2; i < points.length; i++) {
      const b = start + i;
      indices.push(b - 2, b - 1 + (i & 1), b - (i & 1));
    }
  }
  for (let i = 0; i < 19300; i++) {
    const x = (rand() - .5) * 74, z = (rand() - .5) * 74;
    const d = Math.abs(x - 2.25 * Math.sin(z * .14));
    const patch = noise(x * .46, z * .46, 411);
    const near = Math.hypot(x,z)<20;
    const density = smooth(1.6, 4.95, d) * (.12 + patch * .71) + .08;
    if (rand() > density) continue;
    const height = (.135+rand()*rand()*.54)*(.55+smooth(1,8,d)*.54);
    const tufts = near ? 3 + Math.floor(rand()*4) : 2;
    const c = bladeB.clone().setHSL(.177 + rand() * .105, .29 + rand() * .28, .228 + rand() * .167);
    for (let k=0;k<tufts;k++) {
      const a=rand()*TAU, dx=Math.cos(a),dz=Math.sin(a);
      const u=x+(rand()-.5)*.25,v=z+(rand()-.5)*.25,y=groundY(u,v)-.028;
      const h=height*(.46+rand()*.75), w=.016+rand()*.018,bend=h*(.28+rand()*.73);
      ribbon([[u-dx*w,y,v-dz*w],[u+dx*w,y,v+dz*w],
        [u-dx*w*.71-dz*bend*.28,y+h*.63,v-dz*w*.72+dx*bend*.28],
        [u+dx*w*.45-dz*bend*.25,y+h*.65,v+dz*w*.48+dx*bend*.25],
        [u-dz*bend,y+h,v+dx*bend]],c);
    }
  }

  const fernDye = new T.Color();
  for (let i = 0; i < 480; i++) {
    const x = (rand() - .5) * 65, z = (rand() - .5) * 65;
    if (Math.abs(x - 1.8 * Math.sin(z * .14)) < 3.35 || noise(x * .41, z * .41, 411) < .38) continue;
    const y = groundY(x, z), s = (.37 + rand() * .8) * (Math.hypot(x, z) < 8 ? .78 : 1);
    const azimuth = rand() * TAU;
    fernDye.setHSL(.23 + rand() * .05, .35 + rand() * .2, .29 + rand() * .14);
    for (let f = 0; f < 6; f++) {
      const a = azimuth + f * TAU / 6, dx = Math.cos(a), dz = Math.sin(a), length = s * (.54 + rand() * .57);
      const at = t => [x + dx * length * t, y + s * (.09 + .64 * Math.sin(t * 1.77)), z + dz * length * t];
      for (let j = 0; j < 8; j++) {
        const t = .19 + j * .092, [px, py, pz] = at(t), [ex, ey, ez] = at(t + .14);
        const width = length * .24 * Math.sin((.13 + t * .84) * Math.PI);
        for (const side of [-1, 1]) {
          const w = width * side;
          ribbon([[px,py,pz], [ex,ey,ez],
            [mix(px, ex, .30) - dz * w * .59, py + s * .09, mix(pz, ez, .30) + dx * w * .59],
            [mix(px, ex, .84) - dz * w * .57, ey + s * .045, mix(pz, ez, .84) + dx * w * .57],
            [ex + dx * s * .08 - dz * w, ey + s * .072, ez + dz * s * .08 + dx * w]], fernDye);
        }
      }
    }
  }
  const material=new T.MeshLambertMaterial({
    side:T.DoubleSide,vertexColors:true,emissive:'#16210f',emissiveIntensity:.145
  });
  for (const {p,uv,colors,indices} of beds.values()) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    mesh(scene,geo,material,0,0,0,false);
  }
}

function litter(scene, rand) {
  const leaf = new T.BufferGeometry();
  leaf.setAttribute('position', new T.Float32BufferAttribute([
    -.5,0,0, -.25,.035,.48, .14,.08,.28, .51,.02,0, .08,.035,-.38, -.23,.025,-.33, 0,.12,0
  ], 3));
  leaf.setIndex([6,0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0]);
  leaf.computeVertexNormals();
  const n = 2700;
  const pieces = new T.InstancedMesh(leaf, new T.MeshStandardMaterial({side: T.DoubleSide, roughness: 1}), n);
  const color = new T.Color(), colors = ['#765336','#9a7147','#493c2e','#a48453','#655b39','#a49164','#94a064'];
  for (let i = 0; i < n; i++) {
    const x = (rand() - .5) * 47, z = (rand() - .5) * 45;
    const s = .065 + Math.pow(rand(), 1.7) * .23;
    pieces.setMatrixAt(i, transform(x, groundY(x, z) + .035, z, s * 1.6, s, s * .64,
      (rand() - .5) * .5, rand() * TAU, (rand() - .5) * .5));
    pieces.setColorAt(i, color.set(colors[i % colors.length]));
  }
  pieces.receiveShadow = true;
  scene.add(pieces);
}

function shrine(scene, obstacles) {
  const cut = surface('stone', ['#454645','#77796a','#adab91','#c6bf9c'], {bump: .76});
  const soot = surface('stone', ['#25261e','#424637','#6d7452'], {seed: 27});
  const bronze = surface('stone', ['#261c11','#604124','#a67139'], {metalness: .57, roughness: .59});
  const ember = new T.MeshStandardMaterial({color: '#e7aa55', emissive: '#ff891f', emissiveIntensity: 2.2});
  const socket = new T.MeshStandardMaterial({color: '#30241b', roughness: .91});
  const box = (g, m, x, y, z, w, h, d) => mesh(g, new T.BoxGeometry(w, h, d), m, x, y, z);
  const parts = (g, m, x, y, z, rt, rb, h, sides = 8) => mesh(g, new T.CylinderGeometry(rt, rb, h, sides), m, x, y, z);
  const glow = texture(canvas(128, (ctx, s) => {
    const ramp = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    ramp.addColorStop(0, '#ffbc63cf'); ramp.addColorStop(.22, '#ffa24572'); ramp.addColorStop(1, '#c4702000');
    ctx.fillStyle = ramp; ctx.fillRect(0, 0, s, s);
  }));
  function marker(x, z, height, rotation, torch) {
    const root = group(scene, x, groundY(x, z) - .11, z);
    root.rotation.y = rotation;
    root.rotation.z = Math.sin(x * 3) * .061;
    const s = height / 3.5;
    root.scale.setScalar(s);
    box(root, soot, 0,.13,0,1.4,.31,1.25);
    box(root, cut, 0,.37,.02,1.16,.22,1);
    parts(root, cut, 0,1.37,0,.47,.57,1.84,6).rotation.y = Math.PI / 6;
    box(root, soot, 0,2.24,0,1.04,.15,.88);
    box(root, cut, 0,2.38,0,1.15,.15,.96);
    box(root, socket, 0,2.68,0,.55,.57,.57);
    for (const x1 of [-.31, .31]) for (const z1 of [-.31, .31]) box(root, cut, x1,2.69,z1,.17,.58,.17);
    parts(root, soot, 0,3.10,0,.38,.79,.28,6);
    parts(root, cut, 0,3.28,0,.13,.43,.24,6);
    parts(root, cut, 0,3.51,0,.025,.14,.25,6);
    for (let q = 0; q < 4; q++) {
      const face = group(root, 0, 0, 0);
      face.rotation.y = q * Math.PI / 2;
      for (const side of [-1, 1]) {
        line(face, soot, [[side * .21,1.78,.48], [side * .16,1.88,.485], [0,1.96,.49],
          [side * .12,2.057,.483]], .018, 4);
        line(face, soot, [[side * .28,.62,.533], [side * .19,1.21,.505], [side * .23,1.66,.503]], .017, 4);
      }
      box(face, soot, 0,1.15,.54,.075,.93,.027);
    }
    if (torch) {
      parts(root, ember, 0,2.7,.27,.095,.16,.34,5);
      const sprite = new T.Sprite(new T.SpriteMaterial({
        map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .65
      }));
      sprite.position.set(0,2.73,.43);
      sprite.scale.setScalar(2.55);
      root.add(sprite);
      const light = x > 5 ? new T.PointLight('#ffa852', 9, 5, 2) : null;
      if(light) {
        light.position.set(0,2.7,.58);
        root.add(light);
      }
      flames.push({sprite, light, phase: x});
    }
    obstacles.push({x, z, r: .64 * s});
  }
  const flames = [];
  marker(5.5,-8.1,4.45,-.15,true);
  marker(-6.4,-9.2,3.0,.29,true);
  marker(4.05,-15.6,4.1,.2,true);
  marker(-4.0,-15.8,3.84,-.27,false);
  marker(-11.8,3.3,3.42,.4,false);
  marker(11.7,7.3,3.0,-.3,false);
  const gate = group(scene, .8, groundY(.8,-16.4), -16.4);
  gate.rotation.y = -.14;
  for (const x of [-2.6,2.6]) {
    box(gate, soot, x,.24,0,1.7,.48,1.25);
    box(gate, cut, x,.66,0,1.34,.43,1.13);
    box(gate, cut, x,2.17,0,.94,2.7,.92);
    box(gate, cut, x,3.69,0,1.28,.38,1.0);
    for (const offset of [-.25,.25]) box(gate, soot, x + offset,2.16,.477,.04,2.18,.035);
  }
  box(gate, cut, 0,4,0,6.45,.35,1.19);
  box(gate, soot, 0,4.26,0,6.9,.18,1.42);
  box(gate, cut, 0,4.54,-.06,4.15,.39,1.18);
  box(gate, soot, 0,4.82,-.08,3.66,.26,1.1);
  box(gate, bronze, 0,4.18,.71,1.2,.6,.065);
  for (let j = -2; j <= 2; j++) box(gate, cut, j * .14,4.18,.755,.026,.3 - Math.abs(j) * .046,.025);
  for (let i = 0; i < 7; i++) {
    const z = -13.6 - i * .69;
    const x = .45 + Math.sin(i * 4) * .33;
    box(scene, cut, x, groundY(x,z) + .015, z, 2.95 + Math.sin(i * 3.1) * .8, .19, .54).rotation.y = Math.sin(i) * .12;
  }
  return flames;
}

function atmosphere(scene) {
  scene.background = new T.Color('#a5ad9e');
  scene.fog = new T.FogExp2('#869990', .027);
  const dome = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: {sun: {value: sunDirection}},
    vertexShader: `varying vec3 direction;
      void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 sun; varying vec3 direction;
      void main() {
        vec3 d=normalize(direction);
        float h=smoothstep(-.13,.75,d.y);
        vec3 c=mix(vec3(.43,.49,.44),vec3(.132,.205,.239),h);
        float spot=max(0.0,dot(d,sun));
        c+=vec3(.53,.4,.23)*pow(spot,10.0)+vec3(1.55,1.19,.74)*pow(spot,120.0);
        c+=vec3(4.0,2.9,1.74)*smoothstep(.9991,.9997,spot);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = mesh(scene, new T.SphereGeometry(133, 36, 24), dome, 0, 0, 0, false);
  sky.renderOrder = 100;

  const hemi = new T.HemisphereLight('#c1d3d0','#4e4b36', 1.48);
  const sun = new T.DirectionalLight('#ffe2a5', 3.3);
  sun.position.copy(sunDirection).multiplyScalar(36);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left:-24,right:24,bottom:-22,top:22,near:1,far:76});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias = .055;
  sun.shadow.bias = -.00016;
  sun.shadow.radius = 2.8;
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const fill = new T.DirectionalLight('#c8e1ee', 1.11);
  fill.position.set(-4,8,11);
  scene.add(hemi,sun,fill);

  const beamGeo = new T.PlaneGeometry(2, 1);
  const beams = [];
  const rand = random(1837);
  for (let i = 0; i < 17; i++) {
    const heroRay = i < 3;
    const x = heroRay ? -5.8 + i * 5 : -12 + rand() * 30;
    const z = heroRay ? -.3-i*1.35 : -19 + rand() * 22;
    const end = new T.Vector3(x, groundY(x,z) + .16, z);
    const start = heroRay ? new T.Vector3(-11.3+i*3.4,14.7,-15.3-i*2.95) :
      end.clone().addScaledVector(sunDirection, 22 + rand() * 11);
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      uniforms: {strength: {value: heroRay ? .135 : .026 + rand() * .041}, time: {value: 0}, phase: {value: i * 2.31}},
      vertexShader: `varying vec2 st; void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st; uniform float strength,time,phase;
        void main(){
          float spread=mix(.48,.10,st.y);
          float band=1.-smoothstep(.01,spread,abs(st.x-.5));
          float longitudinal=smoothstep(.0,.17,st.y)*(1.-smoothstep(.72,1.,st.y));
          float streak=.68+.21*sin(st.x*42.+phase)+.11*sin(st.x*89.+phase);
          gl_FragColor=vec4(.91,.72,.41,band*band*longitudinal*streak*strength*(.92+.08*sin(time*.6+phase)));
        }`
    });
    const plane = mesh(scene, beamGeo, mat, 0,0,0,false);
    plane.renderOrder = 3;
    beams.push({plane, start, end, width:heroRay ? 5.3+i*.73 : 2.65 + rand() * 5.45});
  }

  const hazeMap = texture(canvas(128, (ctx, size) => {
    const gradient = ctx.createRadialGradient(64,64,6,64,64,64);
    gradient.addColorStop(0,'#bac8bfb0');
    gradient.addColorStop(.33,'#b2bbb487');
    gradient.addColorStop(.75,'#a7bdb332');
    gradient.addColorStop(1,'#9caea500');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,size,size);
  }));
  const haze = [];
  for (let i = 0; i < 31; i++) {
    const a = rand() * TAU, r = 10 + rand() * 29;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const sprite = new T.Sprite(new T.SpriteMaterial({
      map: hazeMap, transparent: true, opacity: .13 + rand() * .12, depthWrite: false, fog: false
    }));
    sprite.position.set(x, groundY(x,z) + .65 + rand() * .9, z);
    sprite.scale.set(7 + rand() * 13, 1.1 + rand() * 2.7, 1);
    scene.add(sprite);
    haze.push({sprite, x, z, phase: a});
  }
  const axis = new T.Vector3(), right = new T.Vector3(), fromCamera = new T.Vector3(), normal = new T.Vector3();
  const basis = new T.Matrix4();
  return (time, camera) => {
    for (const {plane,start,end,width} of beams) {
      axis.copy(start).sub(end);
      plane.position.copy(start).lerp(end,.5);
      fromCamera.copy(camera.position).sub(plane.position);
      right.crossVectors(axis, fromCamera).normalize();
      const length = axis.length();
      axis.normalize();
      normal.crossVectors(right, axis).normalize();
      basis.makeBasis(right, axis, normal);
      plane.quaternion.setFromRotationMatrix(basis);
      plane.scale.set(width, length, 1);
      plane.material.uniforms.time.value = time;
    }
    for (const {sprite,x,z,phase} of haze) {
      sprite.position.x = x + Math.sin(time * .09 + phase) * 1.1;
      sprite.position.z = z + Math.cos(time * .07 + phase) * .47;
    }
  };
}

export function makeWorld(scene) {
  const rand = random(88291);
  const obstacles = [];
  glade(scene);
  forest(scene, rand, obstacles);
  stones(scene, rand, obstacles);
  fallenWood(scene);
  vegetation(scene, rand);
  litter(scene, rand);
  const flames = shrine(scene, obstacles);
  const animate = atmosphere(scene);
  return {
    obstacles,
    update(time, camera) {
      animate(time, camera);
      for (const {sprite,light,phase} of flames) {
        const flicker = Math.sin(time * 19 + phase) * .053 + Math.sin(time * 8.4 + phase) * .1;
        if(light) light.intensity = 7.6 + flicker * 8;
        sprite.material.opacity = .64 + flicker;
      }
    }
  };
}
