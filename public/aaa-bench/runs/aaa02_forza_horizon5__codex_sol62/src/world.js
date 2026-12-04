import * as T from '../../../_shared/three.module.js';
import {batch, landscape, mountains} from './landscape.js';
import {canvasTexture, surface} from './materials.js';
import {barrier, bend, courseLength, festival, finish, gates, mix, road, roadHalf, roadPoint, seeded, smooth, start, terrainAt, verge} from './course.js';

const box = new T.BoxGeometry(1, 1, 1);
const panel = new T.PlaneGeometry(1, 1);
const pole = new T.CylinderGeometry(.055, .076, 1, 8);
const dark = new T.MeshStandardMaterial({color: 0x273635, roughness: .74});
const paint = new T.MeshStandardMaterial({color: 0xeee6c7, roughness: .64});
const lime = '#e4f879';
const pigment = new T.Color();

function ribbon(scene, material, from, to, strips, textureScale = 2.9, layer = .012) {
  const count=Math.ceil((to-from)/142);
  for(let i=0;i<count;i++){
    const begin=mix(from,to,i/count),end=mix(from,to,(i+1)/count);
    ribbonTile(scene,material,begin,end,strips,textureScale,layer);
  }
}
function ribbonTile(scene, material, from, to, strips, textureScale, layer) {
  const p = [], uv = [], color = [], idx = [];
  const count = Math.ceil((to - from) / 3.05);
  for (let i = 0; i <= count; i++) {
    const s = mix(from, to, i / count);
    const at = road(s);
    for (let j = 0; j < strips.length; j++) {
      const [offset, shade] = strips[j];
      const y = at.y - .045 * Math.abs(offset) / roadHalf + layer;
      p.push(at.x + offset * at.rx, y, at.z + offset * at.rz);
      uv.push(offset / textureScale, s / textureScale);
      const base = .977 + .065 * Math.sin(s * .033) + .029 * Math.cos(s * .135 + j * .43);
      pigment.setRGB(shade * base, shade * base, shade * (base + .012));
      color.push(pigment.r, pigment.g, pigment.b);
      if (i && j) {
        const c = i * strips.length + j;
        idx.push(c - strips.length - 1, c - strips.length, c - 1, c - strips.length, c, c - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, material);
  mesh.receiveShadow = true;
  scene.userData.localScenery.push({mesh,radius:625,center:roadPoint((from+to)/2)});
  scene.add(mesh);
}
function line(scene, color, offset, width, from, to) {
  ribbon(scene, color, from, to, [[offset - width / 2, .66], [offset, 1], [offset + width / 2, .68]], 2.9, .025);
}

function ground(scene, sand) {
  const tile = 168;
  const lo = new T.Color(0xb3a47d), hi = new T.Color(0xffffff);
  const grass = new T.Color(0x8c9764);
  const distant = new T.MeshLambertMaterial({map:sand.map, vertexColors:true});
  function groundTile(x0, z0, segments, material, lower) {
    const geo = new T.PlaneGeometry(tile,tile,segments,segments);
    geo.rotateX(-Math.PI/2);
    const p=geo.attributes.position,uv=geo.attributes.uv,colors=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i)+x0,z=p.getZ(i)+z0;
      const y=terrainAt(x,z)-lower;
      p.setXYZ(i,x,y,z);uv.setXY(i,x/5.4,z/5.4);
      const patch=.56+Math.sin(x*.15+z*.11)*.13+Math.sin(x*.069-z*.14)*.16+Math.cos(x*.34-z*.22)*.095;
      const color=lo.clone().lerp(hi,patch);
      const verde=Math.sin(x*.127+z*.063)*Math.sin(-x*.053+z*.128)+Math.cos(x*.027-z*.050)*.45;
      color.lerp(grass,smooth(.49,1.24,verde)*.60);
      colors.push(color.r,color.g,color.b);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const mesh=new T.Mesh(geo,material);
    mesh.receiveShadow=lower===0;
    scene.add(mesh);
    return mesh;
  }
  for(let ix=-3;ix<7;ix++)for(let iz=-12;iz<2;iz++){
    const x=ix*tile,z=iz*tile;
    if(ix<-1||ix>5) groundTile(x,z,12,distant,.045);
    else {
      const low=groundTile(x,z,12,distant,.075);
      const high=groundTile(x,z,28,sand,0);
      scene.userData.localScenery.push({mesh:high, radius:223, center:new T.Vector3(x,0,z), alternate:low});
    }
  }
}
function signMaterial(w, h, draw) {
  return new T.MeshStandardMaterial({
    map: canvasTexture(w, h, draw), color: 0xffffff, roughness: .83, side: T.DoubleSide,
    emissive: new T.Color(0xbbc8b5), emissiveIntensity: .075,
  });
}
function positionGroup(scene, s, offset, y = 0) {
  const group = new T.Group();
  const p = roadPoint(s, offset, y);
  group.position.copy(p); group.rotation.y = -road(s).a;
  scene.add(group);
  return group;
}
function part(root, geometry, material, x, y, z, sx, sy, sz, cast = true) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = cast; mesh.receiveShadow = true; mesh.userData.staticProp = true;
  root.add(mesh);
  return mesh;
}
function instanceProps(scene) {
  scene.updateMatrixWorld(true);
  const groups = new Map();
  scene.traverse(mesh => {
    if (!mesh.userData.staticProp) return;
    const e = mesh.matrixWorld.elements;
    const key = [mesh.geometry.id, mesh.material.id, mesh.castShadow, Math.floor(e[12] / 107), Math.floor(e[14] / 107)].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });
  for (const meshes of groups.values()) {
    const first = meshes[0];
    if (meshes.length === 1) {
      const center = new T.Vector3().setFromMatrixPosition(first.matrixWorld);
      scene.userData.localScenery.push({mesh:first, radius:345, center});
      continue;
    }
    const group = new T.InstancedMesh(first.geometry, first.material, meshes.length);
    meshes.forEach((mesh, i) => {
      group.setMatrixAt(i, mesh.matrixWorld);
      mesh.removeFromParent();
    });
    group.castShadow = first.castShadow;
    group.receiveShadow = true;
    group.computeBoundingSphere();
    scene.userData.localScenery.push({mesh:group, radius:345, center:group.boundingSphere.center});
    scene.add(group);
  }
}
const stretchedFlag = (w, h) => {
  const geo = new T.PlaneGeometry(w, h, 7, 14);
  geo.translate(w * .45, h * .47, 0);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const along = (x + .05 * w) / w;
    p.setXYZ(i, x - .10 * w * (y / h) ** 3, y - .20 * along * (y / h) ** 6, Math.sin(y * 2.8 + x * 5.5) * .12 * along);
  }
  geo.computeVertexNormals();
  return geo;
};
function gate(scene, s, num, material, finishGate) {
  const root = positionGroup(scene, s, 0);
  const local = stretchedFlag(.88, 4.6);
  for (const side of [-1, 1]) {
    const x = side * 6.39;
    part(root, box, dark, x, .11, 0, .62, .22, .9);
    part(root, pole, dark, x, 2.35, 0, .60, 4.7, .6);
    part(root, local, material, x, .18, 0, 1, 1, 1);
  }
  if (!finishGate) return;
  for (const x of [-6.5, 6.5]) {
    part(root, box, dark, x, 2.95, 0, .68, 5.9, .62);
    part(root, box, paint, x, 2.95, .335, .19, 5.75, .04);
  }
  part(root, box, dark, 0, 5.59, 0, 13.6, 1.93, .61);
  const board = signMaterial(1024, 160, (ctx, w, h) => {
    ctx.fillStyle = '#202e2e'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = lime; ctx.fillRect(0, 0, w, 9); ctx.fillRect(0, h - 9, w, 9);
    ctx.font = '900 93px system-ui'; ctx.textAlign = 'center'; ctx.fillText('F I N I S H', w / 2, 111);
    const size = 19;
    for (let col = 0; col < 5; col++) for (let row = 0; row < 5; row++) if ((col + row) % 2 === 0) {
      ctx.fillRect(44 + size * col, 34 + size * row, size, size);
      ctx.fillRect(w - 138 + size * col, 34 + size * row, size, size);
    }
  });
  part(root, panel, board, 0, 5.59, .32, 13.45, 1.88, 1, false);
}
function canopyGeometry() {
  const pos = [], uvs = [], idx = [];
  const a = 26, b = 6;
  for (let j = 0; j <= b; j++) for (let k = 0; k <= a; k++) {
    const r = j / b, t = k / a * Math.PI * 2;
    const dx = Math.cos(t), dz = Math.sin(t), square = 1 / Math.max(Math.abs(dx), Math.abs(dz));
    const corner = Math.abs(Math.sin(t * 2)) ** 1.7;
    const height = .99 - .92 * r ** .55 + corner * r ** 3 * .20;
    pos.push(dx * square * r, height, dz * square * r);
    uvs.push(k / a, r);
    if (j && k) {
      const p = j * (a + 1) + k;
      idx.push(p - a - 2, p, p - a - 1, p - a - 2, p - 1, p);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(idx); geometry.computeVertexNormals();
  return geometry;
}
function festivalStructures(scene, rng) {
  const cream = new T.MeshStandardMaterial({color: 0xfff7d8, side: T.DoubleSide, roughness: .88});
  const turquoise = new T.MeshStandardMaterial({color: 0x318b87, side: T.DoubleSide, roughness: .81});
  const orange = new T.MeshStandardMaterial({color: 0xd86b43, side: T.DoubleSide, roughness: .86});
  const canopy = canopyGeometry();
  const stands = batch(scene, box, new T.MeshStandardMaterial({roughness: .86}), true, 245);
  const crowd = batch(scene, new T.CylinderGeometry(.39, .50, 1, 6), new T.MeshStandardMaterial({roughness: .94}), false, 175);
  const heads = batch(scene, new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({roughness: .83}), false, 175);
  const limbs = batch(scene, box, new T.MeshStandardMaterial({roughness: .88}), false, 175);
  const shirts = [0xc78357, 0xefcc75, 0x488b9a, 0xabbcc2, 0xe5ddd0, 0xa65141, 0x515571];
  for (const [begin, end, side] of [[215, 280, -1], [261, 309, 1], [404, 496, -1], [434, 491, 1], [685,741,1], [finish - 93, finish+18, -1], [finish - 70, finish + 20, 1]]) {
    for (let s = begin; s < end; s += 12 + rng() * 7) {
      const o = side * (13.4 + rng() * 3.6);
      const p = roadPoint(s, o);
      const root = positionGroup(scene, s, o, terrainAt(p.x, p.z) - p.y + .09);
      root.rotation.y += (rng() - .5) * .25;
      const width = 2.5 + rng() * 2.3, depth = 2.8 + rng() * 1.8, plate = 2.16 + rng() * .65;
      const material = rng() < .58 ? cream : rng() < .82 ? turquoise : orange;
      part(root, canopy, material, 0, plate, 0, width, 1.76 + rng() * 1.35, depth);
      for (const x of [-width * .93, width * .93]) for (const z of [-depth * .93, depth * .93]) {
        part(root, pole, dark, x, plate * .5, z, .75, plate, .75);
      }
      part(root, box, dark, 0, .13, 0, width * 1.9, .26, depth * 1.9);
      if (rng() < .64) part(root, box, material, 0, 1.28, -depth * .78, width * 1.8, 2.2, .055, false);
      for (let i = 0; i < 10; i++) {
        const row = s + (rng() - .5) * 10, o2 = side * (9.1 + rng() * 3.1), p = roadPoint(row, o2);
        const ground = terrainAt(p.x, p.z);
        const h = .86 + rng() * .28, a = -road(row).a + side * 1.57 + (rng()-.5) * .8;
        const skin = rng() < .56 ? 0xc49268 : 0x8d5d48;
        crowd.put(p.x, ground + 1.14 * h, p.z, .38 * h, .61 * h, .27 * h, a, shirts[Math.floor(rng() * shirts.length)]);
        heads.put(p.x, ground + 1.59 * h, p.z, .117 * h, .134 * h, .12 * h, a, skin);
        for (const side2 of [-1,1]) {
          limbs.put(p.x + .080 * side2, ground + .435 * h, p.z, .093, .84 * h, .105, a, 0x3b4447);
          limbs.put(p.x + .208 * side2, ground + (i % 4 ? 1.03 : 1.43) * h, p.z, .073, .46 * h, .074, a, skin, i % 4 ? .05 : .25, side2 * (i % 4 ? .13 : .52));
        }
      }
      const fence = roadPoint(s, side * 8.6);
      stands.put(fence.x, fence.y + .45, fence.z, .08, .07, 11, -road(s).a, 0x8e9490);
      for (let i = -5; i <= 5; i++) {
        const f = roadPoint(s + i, side * 8.6);
        stands.put(f.x, f.y + .35, f.z, .055, .76, .055, 0, 0x8e9490);
      }
    }
  }
  [stands, crowd, heads, limbs].forEach(b => b.commit());
}
export function makeWorld(scene) {
  const rng = seeded(17683);
  const sand = surface(true), asphalt = surface(false);
  ground(scene, sand);
  mountains(scene);
  ribbon(scene, sand, 0, courseLength, [[-verge, .91], [-7.0, .96], [7.0, .99], [verge, .87]], 4.6, -.055);
  ribbon(scene, asphalt, 0, courseLength, [
    [-roadHalf, .85], [-5.68, 1.08], [-4.5, .95], [-3.77, .80], [-3.05, .86], [-2.15, .92], [-1.84, .78],
    [-1.19, .93], [-.23, 1.04], [.16, 1.03], [1.41, .90], [2.05, .79], [2.63, .96], [3.91, .78], [4.51, .91], [5.68, 1.02], [roadHalf, .83],
  ], 2.5, 0.0);
  const marking = (color, opacity) => new T.MeshStandardMaterial({
    color, map: sand.roughnessMap, transparent: opacity !== 1, opacity,
    roughness: 1, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1,
  });
  const white = marking(0xe4decb, 1), ochre = marking(0xe5b44c, 1);
  line(scene, white, -5.48, .115, 0, courseLength);
  line(scene, white, 5.48, .115, 0, courseLength);
  line(scene, ochre, -.075, .112, 0, courseLength);
  const dashes = batch(scene, box, new T.MeshStandardMaterial({color: 0xe5b552, roughness: 1}));
  const post = batch(scene, box, new T.MeshStandardMaterial({roughness: .86}), true, 300);
  const rails = batch(scene, box, new T.MeshStandardMaterial({roughness: .89}), true, 335);
  const chevrons = [false,true].map(left => signMaterial(512, 192, (ctx,w,h) => {
    ctx.fillStyle = '#24282a'; ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = '#d7aa57'; ctx.lineWidth = 43; ctx.lineJoin = 'miter';
    if (left) {ctx.translate(w,0); ctx.scale(-1,1);}
    for (let i = 0; i < 3; i++) {
      const x = 37 + i * 155;
      ctx.beginPath(); ctx.moveTo(x+13, 13); ctx.lineTo(x+89, h / 2); ctx.lineTo(x+13, h-13); ctx.stroke();
    }
  }));
  const flags = Array.from({length:gates.length}, (_, i) => signMaterial(148, 704, (ctx,w,h) => {
    ctx.fillStyle = i === gates.length - 1 ? '#def383' : '#dff478'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle = '#25332b'; ctx.fillRect(0,0,11,h); ctx.fillRect(w-4,0,4,h);
    ctx.save(); ctx.translate(110,h-95); ctx.rotate(-Math.PI/2);
    ctx.font = '900 72px system-ui'; ctx.fillText(i === gates.length - 1 ? 'FINISH' : 'CHECKPOINT', 0, 0); ctx.restore();
    ctx.fillRect(13,h-71,w-21,71); ctx.font = '800 36px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#e2f58d';
    ctx.fillText(String(i+1).padStart(2,'0'), 79, h-22);
  }));
  gates.forEach((s,i) => gate(scene,s,i,flags[i],s === finish));
  for (const [begin, end] of [[start-14, start-13], [finish-.9, finish+.9]]) {
    for (let i = 0; i < 20; i++) for (let j = 0; j < 3; j++) {
      const s = mix(begin,end,(j+.5)/3), off = -5.6 + i * .585;
      const p = roadPoint(s,off,.025);
      post.put(p.x,p.y,p.z,.58,.013,(end-begin)/3,-road(s).a,(i+j)%2 ? 0x34332e : 0xcfcab4);
    }
  }
  for (let s = 5; s < courseLength - 3; s += 5) {
    const at = road(s), p = roadPoint(s, .083, .026);
    dashes.put(p.x,p.y,p.z,.084,.012,2.53,-at.a,0xdeac52,-at.slope);
    if (barrier(s)) {
      for (const side of [-1,1]) {
        const o = 7.72 * side, q = roadPoint(s,o,.40);
        rails.put(q.x,q.y,q.z,.49,.78,5.08,-at.a, s % 35 < 5 ? 0x53524c : 0x333c3c,-at.slope);
        rails.put(q.x,q.y+.408,q.z,.55,.079,5.04,-at.a,0xa19a85,-at.slope);
        if (s % 20 === 0) rails.put(q.x-side*.252,q.y+.18,q.z,.03,.105,1.27,-at.a,0xe9a25c);
      }
    } else if (s % 20 === 0) for (const side of [-1,1]) {
      const p = roadPoint(s, side * 7.15, .46);
      post.put(p.x,p.y,p.z,.12,.87,.12,-at.a,0xe1dcc7);
      post.put(p.x,p.y+.25,p.z+.068,.112,.16,.029,-at.a,side < 0 ? 0xc3654a : 0xe9b45f);
    }
    if (festival(s) && Math.abs(bend(s)) > .0024 && s % 10 === 0) {
      const b = bend(s);
      const root = positionGroup(scene, s, b > 0 ? -8.12 : 8.12);
      part(root, box, dark, 0, .78, 0, .105, 1.56, .12);
      part(root, panel, chevrons[b < 0 ? 1 : 0], 0, 1.88, .03, 2.90, 1.10, 1, false);
    }
    if (Math.abs(bend(s)) > .0035) for (let k = 0; k < 6; k++) {
      const b = bend(s), q = roadPoint(s + k * .84, b > 0 ? 5.98 : -5.98, .017);
      post.put(q.x,q.y,q.z,.43,.048,.87,-road(s + k*.84).a,k % 2 ? 0xb66d48 : 0xe3d6b7,-at.slope);
    }
  }
  post.commit(); rails.commit(); dashes.commit();
  const skid = signMaterial(32, 256, (ctx,w,h) => {
    const g = ctx.createLinearGradient(0,0,w,0);
    g.addColorStop(0,'#26252400'); g.addColorStop(.24,'#27211e75');
    g.addColorStop(.54,'#2d28255c'); g.addColorStop(.78,'#30272360'); g.addColorStop(1,'#26252400');
    ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
  });
  skid.transparent = true; skid.depthWrite = false; skid.opacity = .54;
  for (let s = 135; s < finish - 8; s += 22 + rng() * 38) {
    const p = roadPoint(s, (rng() - .5) * 6, .030), at = road(s);
    const root = new T.Group(); root.position.copy(p); root.rotation.y = -at.a + (rng() - .5) * .09; scene.add(root);
    for (const x of [-.81,.81]) {
      const stripe = part(root,panel,skid,x,0,0,.20 + rng() * .13, 4 + rng() * 13,1,false);
      stripe.rotation.x = -Math.PI/2 - at.slope;
    }
  }

  const mesa = signMaterial(768, 384, (ctx,w,h) => {
    ctx.fillStyle='#233434'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#34504a'; ctx.beginPath();
    ctx.moveTo(0,326); ctx.lineTo(162,172); ctx.lineTo(246,205); ctx.lineTo(398,103);
    ctx.lineTo(474,153); ctx.lineTo(614,52); ctx.lineTo(768,141); ctx.lineTo(768,384); ctx.lineTo(0,384); ctx.fill();
    ctx.fillStyle=lime; ctx.fillRect(29,26,76,10); ctx.fillRect(29,h-34,w-58,5);
    ctx.font='800 47px system-ui'; ctx.fillText('MESA MOTOR CLUB',34,105);
    ctx.font='900 128px system-ui'; ctx.fillStyle='#fcf2d7'; ctx.fillText('SPRINT',28,239);
    ctx.font='700 33px system-ui'; ctx.fillStyle=lime;ctx.fillText('RACE ROUTE   /   SIERRA DEL SOL',34,306);
  });
  for (const [s,o,size] of [[139,12.5,1],[435,-19,1.13],[finish-72,10.2,.84]]) {
    const root = positionGroup(scene, s, o);
    root.rotation.y += o > 0 ? -.24 : .31;
    for (const x of [-2.15,2.15]) part(root,box,dark,x,1.54,0,.15,3.2,.22);
    part(root,box,dark,0,2.99,0,6.1*size,3.1*size,.17);
    part(root,panel,mesa,0,2.99,.09,6*size,3*size,1,false);
  }
  const fernFlag = signMaterial(135, 480, (ctx,w,h) => {
    ctx.fillStyle='#357d77'; ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#e6efbc';ctx.fillRect(0,0,7,h);
    ctx.translate(95,h-34); ctx.rotate(-Math.PI/2); ctx.font='900 61px system-ui';ctx.fillText('MESA CLUB',0,0);
  });
  const cloth = stretchedFlag(.79,3.42);
  for (const s of [118,143,180,206,243,269,285,428,445,469,682,735,finish-56,finish-36]) {
    const side = s % 2 ? -1 : 1, root = positionGroup(scene,s,side * 9.4);
    part(root,pole,dark,0,2,0,.42,4,.42);
    part(root,cloth,fernFlag,0,.62,0,1,1,1);
  }
  festivalStructures(scene,rng);
  const cablePoints = [];
  const timber = new T.MeshStandardMaterial({color:0x756252,roughness:1});
  for (let s = 105; s < 1320; s += 56) {
    const p = roadPoint(s,-12.6);
    const y = terrainAt(p.x,p.z);
    const root = positionGroup(scene,s,-12.6,y-p.y);
    part(root,pole,timber,0,3.08,0,1.65,6.18,1.65);
    part(root,box,dark,0,5.75,0,1.74,.094,.12);
    for (const x of [-.70,0,.70]) part(root,pole,dark,x,5.87,0,.75,.25,.75);
    const at = road(s);
    cablePoints.push([-0.67,0,.67].map(offset => new T.Vector3(p.x+offset*at.rx,y+6.02,p.z+offset*at.rz)));
  }
  const wires = new T.LineBasicMaterial({color:0x5a5144,transparent:true,opacity:.74});
  for (let k = 0; k < 3; k++) {
    const points = [];
    for (let i = 1; i < cablePoints.length; i++) for (let j = 0; j <= 7; j++) {
      const r = j/7, p = cablePoints[i-1][k].clone().lerp(cablePoints[i][k],r);
      p.y -= Math.sin(r*Math.PI) * 1.1; points.push(p);
    }
    scene.add(new T.Line(new T.BufferGeometry().setFromPoints(points),wires));
  }
  instanceProps(scene);
  landscape(scene);
}
