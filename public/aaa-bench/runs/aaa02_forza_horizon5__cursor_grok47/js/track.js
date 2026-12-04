import * as THREE from '../../../_shared/three.module.js';
import { clamp, wrapAngle, mulberry32 } from './util.js';

const LANE_L = 360;
const LANE_W = 210;
const LANE_R = 110;
const VOLC_X = 820;
const VOLC_Z = 40;
const SHOULDER = 3.4;

function mergeGeos(geos) {
  let vcount = 0;
  let icount = 0;
  for (const g of geos) {
    const n = g.getAttribute('position').count;
    vcount += n;
    icount += g.index ? g.index.count : n;
  }
  const pos = new Float32Array(vcount * 3);
  const nrm = new Float32Array(vcount * 3);
  const uv = new Float32Array(vcount * 2);
  const idx = vcount > 65535 ? new Uint32Array(icount) : new Uint16Array(icount);
  let vo = 0;
  let io = 0;
  for (const g of geos) {
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    const u = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) {
      pos[(vo + i) * 3] = p.getX(i);
      pos[(vo + i) * 3 + 1] = p.getY(i);
      pos[(vo + i) * 3 + 2] = p.getZ(i);
      nrm[(vo + i) * 3] = n.getX(i);
      nrm[(vo + i) * 3 + 1] = n.getY(i);
      nrm[(vo + i) * 3 + 2] = n.getZ(i);
      if (u) {
        uv[(vo + i) * 2] = u.getX(i);
        uv[(vo + i) * 2 + 1] = u.getY(i);
      }
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.getX(i) + vo;
    } else {
      for (let i = 0; i < p.count; i++) idx[io++] = vo + i;
    }
    vo += p.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

function rawHeight(x, z) {
  let h = Math.sin(x * 0.0036) * 8.5 + Math.cos(z * 0.0044) * 6.4;
  h += Math.sin(x * 0.011 + z * 0.009) * 2.2;
  h += Math.max(0, x) * 0.004;
  const d = Math.hypot(x - VOLC_X, z - VOLC_Z);
  if (d < 210) h += (1 - d / 210) ** 2 * 22;
  return h;
}

function controlPoints() {
  const pts = [];
  const push = (x, z) => {
    const p = new THREE.Vector3(x, 0, z);
    if (!pts.length || pts[pts.length - 1].distanceToSquared(p) > 4) pts.push(p);
  };
  const arc = (cx, cz, a0, a1, n) => {
    for (let i = 0; i <= n; i++) {
      const t = a0 + ((a1 - a0) * i) / n;
      push(cx + Math.cos(t) * LANE_R, cz + Math.sin(t) * LANE_R);
    }
  };
  const x0 = -LANE_L + LANE_R;
  const x1 = LANE_L - LANE_R;
  const zS = -LANE_W;
  const zN = LANE_W;
  for (let i = 0; i <= 12; i++) push(x0 + ((x1 - x0) * i) / 12, zS);
  arc(LANE_L - LANE_R, -LANE_W + LANE_R, -Math.PI / 2, 0, 7);
  for (let i = 1; i <= 6; i++) push(LANE_L, zS + LANE_R + ((zN - zS - 2 * LANE_R) * i) / 6);
  arc(LANE_L - LANE_R, LANE_W - LANE_R, 0, Math.PI / 2, 7);
  for (let i = 1; i <= 12; i++) push(x1 - ((x1 - x0) * i) / 12, zN);
  arc(-LANE_L + LANE_R, LANE_W - LANE_R, Math.PI / 2, Math.PI, 7);
  for (let i = 1; i <= 6; i++) push(-LANE_L, zN - LANE_R - ((zN - zS - 2 * LANE_R) * i) / 6);
  arc(-LANE_L + LANE_R, -LANE_W + LANE_R, Math.PI, Math.PI * 1.5, 7);
  if (pts.length > 2 && pts[pts.length - 1].distanceTo(pts[0]) < 2) pts.pop();
  return pts;
}

function ribbonGeometry(samples, spacing, edgeFn, vScale) {
  const N = samples.length;
  const pos = new Float32Array((N + 1) * 2 * 3);
  const uv = new Float32Array((N + 1) * 2 * 2);
  const nrm = new Float32Array((N + 1) * 2 * 3);
  for (let i = 0; i <= N; i++) {
    const s = samples[i % N];
    const edges = edgeFn(s);
    const v = (i * spacing) / vScale;
    for (let k = 0; k < 2; k++) {
      const p = k === 0 ? edges.left : edges.right;
      const o = (i * 2 + k) * 3;
      pos[o] = p.x;
      pos[o + 1] = p.y;
      pos[o + 2] = p.z;
      nrm[o] = 0;
      nrm[o + 1] = 1;
      nrm[o + 2] = 0;
      uv[(i * 2 + k) * 2] = k;
      uv[(i * 2 + k) * 2 + 1] = v;
    }
  }
  const idx = new Uint32Array(N * 6);
  let t = 0;
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = (i + 1) * 2;
    const d = c + 1;
    idx[t++] = a;
    idx[t++] = c;
    idx[t++] = b;
    idx[t++] = c;
    idx[t++] = d;
    idx[t++] = b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

function palmGeometry() {
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.12, 1.7, 0.05),
    new THREE.Vector3(0.4, 3.4, 0.08),
    new THREE.Vector3(0.75, 5.0, 0),
    new THREE.Vector3(0.95, 6.15, -0.08),
  ]);
  const trunk = new THREE.TubeGeometry(path, 8, 0.13, 5, false);
  const tip = path.getPoint(1);
  const geos = [trunk];
  const plane = new THREE.PlaneGeometry(0.85, 2.5, 1, 3);
  plane.translate(0, 1.15, 0);
  for (let i = 0; i < 7; i++) {
    const g = plane.clone();
    const m = new THREE.Mesh(g);
    m.position.copy(tip);
    m.rotation.y = (i / 7) * Math.PI * 2;
    m.rotation.z = 0.85;
    m.rotation.x = 0.25;
    m.updateMatrix();
    g.applyMatrix4(m.matrix);
    geos.push(g);
  }
  return { trunk, fronds: mergeGeos(geos.slice(1)) };
}

function cactusGeometry() {
  const trunk = new THREE.CylinderGeometry(0.26, 0.32, 3.0, 7);
  trunk.translate(0, 1.5, 0);
  const arm1 = new THREE.CylinderGeometry(0.14, 0.16, 1.25, 6);
  arm1.translate(0, 0.55, 0);
  arm1.rotateZ(1.15);
  arm1.translate(0.42, 1.85, 0);
  const arm2 = new THREE.CylinderGeometry(0.13, 0.15, 1.05, 6);
  arm2.translate(0, 0.45, 0);
  arm2.rotateZ(-1.25);
  arm2.translate(-0.38, 1.45, 0);
  return mergeGeos([trunk, arm1, arm2]);
}

function personGeometry() {
  const body = new THREE.CapsuleGeometry(0.16, 0.48, 2, 6);
  body.translate(0, 0.52, 0);
  const head = new THREE.SphereGeometry(0.12, 7, 6);
  head.translate(0, 1.02, 0);
  return mergeGeos([body, head]);
}

function postGeometry() {
  const pole = new THREE.CylinderGeometry(0.06, 0.08, 1.15, 6);
  pole.translate(0, 0.58, 0);
  const band = new THREE.CylinderGeometry(0.075, 0.075, 0.16, 6);
  band.translate(0, 0.95, 0);
  return mergeGeos([pole, band]);
}

export function createWorld(scene, textures) {
  const rand = mulberry32(0x5e5701);
  const ctrl = controlPoints();
  const curve = new THREE.CatmullRomCurve3(ctrl, true, 'centripetal');
  const curveLen = curve.getLength();
  const divs = Math.max(120, Math.round(curveLen / 4));
  let pts = curve.getSpacedPoints(divs);
  if (pts.length > 2 && pts[0].distanceTo(pts[pts.length - 1]) < 0.5) pts.pop();

  let samples = pts.map((p) => ({
    x: p.x, y: 0, z: p.z, tx: 0, tz: 1, rx: 1, rz: 0, half: 5.6, zone: 'desert', wall: false,
  }));

  const ys = samples.map((s) => rawHeight(s.x, s.z));
  for (let pass = 0; pass < 8; pass++) {
    const next = ys.slice();
    const n = ys.length;
    for (let i = 0; i < n; i++) {
      let acc = 0;
      for (let k = -3; k <= 3; k++) acc += ys[(i + k + n) % n];
      next[i] = acc / 7;
    }
    for (let i = 0; i < n; i++) ys[i] = next[i];
  }
  samples.forEach((s, i) => { s.y = ys[i]; });

  let start = 0;
  let best = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const d = samples[i].x * samples[i].x + (samples[i].z + LANE_W) * (samples[i].z + LANE_W);
    if (d < best) { best = d; start = i; }
  }
  if (start > 0) {
    const head = samples.splice(0, start);
    samples = samples.concat(head);
  }

  const N = samples.length;
  const spacing = curveLen / N;
  const length = spacing * N;
  for (let i = 0; i < N; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % N];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const mag = Math.hypot(tx, tz) || 1;
    tx /= mag;
    tz /= mag;
    a.tx = tx;
    a.tz = tz;
    a.rx = tz;
    a.rz = -tx;
    if (a.z > LANE_W - 48) a.zone = 'festival';
    else if (a.x < -LANE_L + 90) a.zone = 'fields';
    else a.zone = 'desert';
    a.wall = a.zone === 'festival' || a.x > LANE_L - 42;
    a.half = a.zone === 'festival' ? 8.05 : 5.65;
  }
  for (let pass = 0; pass < 12; pass++) {
    const prev = samples.map((s) => s.half);
    for (let i = 0; i < N; i++) {
      samples[i].half = (prev[(i - 1 + N) % N] + prev[i] + prev[(i + 1) % N]) / 3;
    }
  }

  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt.map,
    normalMap: textures.asphalt.normal,
    roughnessMap: textures.asphalt.rough,
    roughness: 0.95,
    metalness: 0.02,
    normalScale: new THREE.Vector2(0.55, 0.55),
  });
  const roadGeo = ribbonGeometry(samples, spacing, (s) => {
    const y = s.y;
    return {
      left: new THREE.Vector3(s.x - s.rx * s.half, y, s.z - s.rz * s.half),
      right: new THREE.Vector3(s.x + s.rx * s.half, y, s.z + s.rz * s.half),
    };
  }, 28);
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  scene.add(road);

  const gravelMat = new THREE.MeshStandardMaterial({
    map: textures.gravel.map,
    normalMap: textures.gravel.normal,
    roughness: 1,
    metalness: 0,
    normalScale: new THREE.Vector2(0.8, 0.8),
  });
  const shoulderGeo = ribbonGeometry(samples, spacing, (s) => {
    const y = s.y - 0.025;
    const innerL = s.half;
    const outerL = s.half + SHOULDER;
    return {
      left: new THREE.Vector3(s.x - s.rx * outerL, y, s.z - s.rz * outerL),
      right: new THREE.Vector3(s.x - s.rx * innerL, y, s.z - s.rz * innerL),
    };
  }, 7);
  const shoulderR = ribbonGeometry(samples, spacing, (s) => {
    const y = s.y - 0.025;
    return {
      left: new THREE.Vector3(s.x + s.rx * s.half, y, s.z + s.rz * s.half),
      right: new THREE.Vector3(s.x + s.rx * (s.half + SHOULDER), y, s.z + s.rz * (s.half + SHOULDER)),
    };
  }, 7);
  const shL = new THREE.Mesh(shoulderGeo, gravelMat);
  const shR = new THREE.Mesh(shoulderR, gravelMat);
  shL.receiveShadow = true;
  shR.receiveShadow = true;
  scene.add(shL, shR);

  const minX = -1900, maxX = 2300, minZ = -1900, maxZ = 1900;
  const segX = 180, segZ = 160;
  const gw = maxX - minX;
  const gd = maxZ - minZ;
  const tGeo = new THREE.PlaneGeometry(gw, gd, segX, segZ);
  tGeo.rotateX(-Math.PI / 2);
  tGeo.translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  const cell = 30;
  const buckets = new Map();
  const keyOf = (ix, iz) => ix + ':' + iz;
  for (let i = 0; i < N; i++) {
    const s = samples[i];
    const k = keyOf(Math.floor(s.x / cell), Math.floor(s.z / cell));
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(i);
  }
  function nearestSample(x, z) {
    const ix = Math.floor(x / cell);
    const iz = Math.floor(z / cell);
    let bestI = 0;
    let bestD = Infinity;
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        const list = buckets.get(keyOf(ix + a, iz + b));
        if (!list) continue;
        for (let n = 0; n < list.length; n++) {
          const s = samples[list[n]];
          const d = (s.x - x) ** 2 + (s.z - z) ** 2;
          if (d < bestD) { bestD = d; bestI = list[n]; }
        }
      }
    }
    if (bestD > 80 * 80) {
      for (let i = 0; i < N; i += 3) {
        const s = samples[i];
        const d = (s.x - x) ** 2 + (s.z - z) ** 2;
        if (d < bestD) { bestD = d; bestI = i; }
      }
    }
    return { i: bestI, d: Math.sqrt(bestD) };
  }

  const posAttr = tGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const sandC = new THREE.Color(0xd2b48a);
  const sandD = new THREE.Color(0xb08958);
  const grass = new THREE.Color(0x6e8f3c);
  const rockC = new THREE.Color(0x7a736a);
  const tmp = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    let h = rawHeight(x, z);
    const near = nearestSample(x, z);
    const inf = clamp(1 - (near.d - 7) / 34, 0, 1);
    h = h * (1 - inf) + (samples[near.i].y - 0.08) * inf;
    posAttr.setY(i, h);
    const nse = Math.sin(x * 0.021) * Math.cos(z * 0.018) * 0.5 + 0.5;
    tmp.copy(sandC).lerp(sandD, nse * 0.85);
    const blot = Math.sin(x * 0.007 + 1.7) * Math.sin(z * 0.008);
    if (blot > 0.25) tmp.lerp(sandD, 0.4);
    if (x < -200 && z > -120 && z < 200) {
      const k = clamp((-160 - x) / 140, 0, 1);
      tmp.lerp(grass, k * (0.45 + nse * 0.35));
    }
    if (Math.hypot(x - VOLC_X, z - VOLC_Z) < 230) tmp.lerp(rockC, 0.55);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  tGeo.computeVertexNormals();
  const heights = new Float32Array(posAttr.count);
  for (let i = 0; i < posAttr.count; i++) heights[i] = posAttr.getY(i);

  textures.sand.map.wrapS = THREE.RepeatWrapping;
  textures.sand.map.wrapT = THREE.RepeatWrapping;
  textures.sand.map.repeat.set(22, 18);
  textures.sand.normal.wrapS = THREE.RepeatWrapping;
  textures.sand.normal.wrapT = THREE.RepeatWrapping;
  textures.sand.normal.repeat.set(22, 18);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.sand.map,
    normalMap: textures.sand.normal,
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  const terrain = new THREE.Mesh(tGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  function terrainHeight(x, z) {
    const u = ((x - minX) / gw) * segX;
    const v = ((z - minZ) / gd) * segZ;
    if (u < 0 || v < 0 || u >= segX || v >= segZ) return rawHeight(x, z);
    const x0 = Math.floor(u);
    const z0 = Math.floor(v);
    const tx = u - x0;
    const tz = v - z0;
    const cols = segX + 1;
    const i00 = z0 * cols + x0;
    const i10 = i00 + 1;
    const i01 = i00 + cols;
    const i11 = i01 + 1;
    const h00 = heights[i00];
    const h10 = heights[i10];
    const h01 = heights[i01];
    const h11 = heights[i11];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  }

  const circles = [];
  const segments = [];

  const palmTrunkMat = new THREE.MeshStandardMaterial({ map: textures.bark, roughness: 0.92, metalness: 0 });
  const palmLeafMat = new THREE.MeshStandardMaterial({
    map: textures.leaf, roughness: 0.7, metalness: 0, alphaTest: 0.45, side: THREE.DoubleSide, color: 0xc6e08a,
  });
  const cactusMat = new THREE.MeshStandardMaterial({ map: textures.cactus, roughness: 0.84, color: 0x8fbf6a });
  const bushDryMat = new THREE.MeshStandardMaterial({ color: 0xa38a58, roughness: 0.96, flatShading: true });
  const bushGreenMat = new THREE.MeshStandardMaterial({ color: 0x6a8a38, roughness: 0.95, flatShading: true });
  const bushPinkMat = new THREE.MeshStandardMaterial({ color: 0xd06a90, roughness: 0.9, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8176, roughness: 0.95, flatShading: true });
  const postMat = new THREE.MeshStandardMaterial({ color: 0xeeeae2, roughness: 0.6 });
  const stakeMat = new THREE.MeshStandardMaterial({
    color: 0xff4fa8, emissive: 0xff2f86, emissiveIntensity: 0.65, roughness: 0.4,
  });
  const tentMat = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.82 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6d655c, roughness: 0.8 });
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.wall, roughness: 0.92, metalness: 0.02 });

  const palmSpots = [];
  const cactusSpots = [];
  const drySpots = [];
  const greenSpots = [];
  const pinkSpots = [];
  const rockSpots = [];
  const postSpots = [];
  const stakeSpots = [];
  const peopleSpots = [];
  const flagSpots = [];

  function pushSpot(list, x, y, z, ry, sx, sy, sz) {
    list.push({ x, y, z, ry, sx, sy, sz });
  }

  for (let i = 0; i < N; i += 2) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      if (s.wall && side > 0 && rand() < 0.65) continue;
      const dist = s.half + 7.5 + rand() * 9;
      const x = s.x + s.rx * side * dist;
      const z = s.z + s.rz * side * dist;
      const y = s.y;
      const ry = rand() * Math.PI * 2;
      const roll = rand();
      if (s.zone === 'fields') {
        if (roll < 0.55) pushSpot(palmSpots, x, y, z, ry, 0.9 + rand() * 0.4, 0.85 + rand() * 0.5, 0.9 + rand() * 0.3);
        else if (roll < 0.85) pushSpot(greenSpots, x, y, z, ry, 0.8 + rand() * 0.7, 0.55 + rand() * 0.4, 0.8 + rand() * 0.6);
        else pushSpot(drySpots, x, y, z, ry, 0.6 + rand() * 0.5, 0.4, 0.6 + rand() * 0.4);
      } else if (s.zone === 'festival') {
        if (roll < 0.4) pushSpot(palmSpots, x, y, z, ry, 1, 0.9 + rand() * 0.35, 1);
        else if (roll < 0.6) pushSpot(pinkSpots, x, y, z, ry, 0.45 + rand() * 0.4, 0.35, 0.45 + rand() * 0.3);
        else if (roll < 0.85) pushSpot(greenSpots, x, y, z, ry, 0.7, 0.5, 0.7);
        else pushSpot(drySpots, x, y, z, ry, 0.5, 0.35, 0.5);
      } else {
        if (roll < 0.28) pushSpot(palmSpots, x, y, z, ry, 0.85 + rand() * 0.45, 0.8 + rand() * 0.55, 0.85 + rand() * 0.4);
        else if (roll < 0.62) pushSpot(cactusSpots, x, y, z, ry, 0.75 + rand() * 0.7, 0.8 + rand() * 0.8, 0.75 + rand() * 0.6);
        else if (roll < 0.84) pushSpot(drySpots, x, y, z, ry, 0.55 + rand() * 0.8, 0.4 + rand() * 0.3, 0.55 + rand() * 0.7);
        else pushSpot(rockSpots, x, y, z, ry, 0.4 + rand() * 1.1, 0.3 + rand() * 0.6, 0.4 + rand() * 1.0);
      }
    }
    if (s.zone === 'desert' && i % 4 === 0) {
      for (const side of [-1, 1]) {
        if (s.wall && side > 0) continue;
        const dist = s.half + 1.5;
        const x = s.x + s.rx * side * dist;
        const z = s.z + s.rz * side * dist;
        pushSpot(postSpots, x, s.y, z, Math.atan2(s.tx, s.tz), 1, 1, 1);
      }
    }
    if (s.zone === 'desert' && i % 5 === 0) {
      const dist = -(s.half + 1.15);
      pushSpot(stakeSpots, s.x + s.rx * dist, s.y, s.z + s.rz * dist, Math.atan2(s.tx, s.tz), 1, 1, 1);
    }
    if (s.zone === 'festival' && i % 3 === 0) {
      for (const side of [-1, 1]) {
        const dist = side > 0 && s.wall ? s.half + 2.4 : s.half + 3.2;
        flagSpots.push({
          x: s.x + s.rx * side * dist,
          y: s.y,
          z: s.z + s.rz * side * dist,
          ry: Math.atan2(s.rx * side, s.rz * side),
          kind: (i + side + 4) % 4,
          phase: rand() * 6,
        });
      }
    }
  }

  for (let n = 0; n < 80; n++) {
    const x = -1600 + rand() * 3400;
    const z = -1500 + rand() * 3000;
    const near = nearestSample(x, z);
    if (near.d < 22) continue;
    const y = terrainHeight(x, z);
    const roll = rand();
    if (roll < 0.35) pushSpot(cactusSpots, x, y, z, rand() * 6, 0.8 + rand(), 0.7 + rand(), 0.8 + rand());
    else if (roll < 0.7) pushSpot(drySpots, x, y, z, rand() * 6, 0.8 + rand() * 1.4, 0.5, 0.8 + rand());
    else pushSpot(rockSpots, x, y, z, rand() * 6, 0.8 + rand() * 2.2, 0.5 + rand(), 0.8 + rand() * 2);
  }

  function addInstances(geo, mat, spots, collideR) {
    if (!spots.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.ry, 0);
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (collideR) circles.push({ x: s.x, z: s.z, r: collideR * Math.max(s.sx, s.sz) });
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
    return mesh;
  }

  const palm = palmGeometry();
  addInstances(palm.trunk, palmTrunkMat, palmSpots, 0.55);
  addInstances(palm.fronds, palmLeafMat, palmSpots, 0);
  addInstances(cactusGeometry(), cactusMat, cactusSpots, 0.45);
  addInstances(new THREE.IcosahedronGeometry(1, 0), bushDryMat, drySpots, 0);
  addInstances(new THREE.IcosahedronGeometry(1, 0), bushGreenMat, greenSpots, 0);
  addInstances(new THREE.IcosahedronGeometry(0.8, 0), bushPinkMat, pinkSpots, 0);
  addInstances(new THREE.DodecahedronGeometry(1, 0), rockMat, rockSpots, 0.7);
  addInstances(postGeometry(), postMat, postSpots, 0);
  const stakeGeo = new THREE.BoxGeometry(0.16, 1.15, 0.05);
  stakeGeo.translate(0, 0.6, 0);
  addInstances(stakeGeo, stakeMat, stakeSpots, 0);

  const flagMats = [];
  function makeFlagMat(map) {
    const mat = new THREE.MeshStandardMaterial({
      map, roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = { value: 0 };
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float flap = smoothstep(0.02, 0.25, uv.x);
         transformed.z += sin(uv.y * 9.0 + uTime * 4.0) * 0.2 * flap;
         transformed.y += sin(uv.x * 6.0 + uTime * 2.6) * 0.04 * flap;`
      );
      mat.userData.shader = shader;
    };
    flagMats.push(mat);
    return mat;
  }
  const bannerMats = [0, 1, 2, 3].map((k) => makeFlagMat(textures.banner(k)));
  const flagProto = new THREE.PlaneGeometry(1.05, 2.5, 1, 6);
  flagProto.translate(0.52, 0.15, 0);
  for (const f of flagSpots) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 4.0, 6), poleMat);
    pole.position.set(f.x, f.y + 2.0, f.z);
    pole.castShadow = true;
    scene.add(pole);
    const geo = flagProto.clone();
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + f.phase);
    const flag = new THREE.Mesh(geo, bannerMats[f.kind]);
    flag.position.set(f.x, f.y + 3.15, f.z);
    flag.rotation.y = f.ry;
    scene.add(flag);
  }

  const tentGeo = new THREE.ConeGeometry(2.2, 2.5, 7);
  for (let i = 0; i < N; i += 7) {
    const s = samples[i];
    if (s.zone !== 'festival') continue;
    for (const side of [-1, 1]) {
      if (side > 0 && s.wall && rand() < 0.5) continue;
      const dist = s.half + 8 + rand() * 3;
      const x = s.x + s.rx * side * dist;
      const z = s.z + s.rz * side * dist;
      const tent = new THREE.Mesh(tentGeo, tentMat);
      tent.position.set(x, s.y + 1.25, z);
      tent.castShadow = true;
      tent.receiveShadow = true;
      scene.add(tent);
      circles.push({ x, z, r: 1.7 });
      if (rand() > 0.4) {
        peopleSpots.push({
          x: x + s.rx * side * -1.6,
          y: s.y,
          z: z + s.rz * side * -1.6,
          ry: rand() * 6,
          sx: 0.9 + rand() * 0.25,
          sy: 0.9 + rand() * 0.2,
          sz: 0.9 + rand() * 0.25,
        });
      }
    }
  }
  const personMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  if (peopleSpots.length) {
    const people = new THREE.InstancedMesh(personGeometry(), personMat, peopleSpots.length);
    people.frustumCulled = false;
    const dummy = new THREE.Object3D();
    const cols = [0xe24b4b, 0x3aa0d8, 0xf0d15a, 0x49b36a, 0xf28a3a, 0xc45ad0, 0xf4f4f4];
    for (let i = 0; i < peopleSpots.length; i++) {
      const s = peopleSpots[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.y = s.ry;
      dummy.scale.set(s.sx, s.sy, s.sz);
      dummy.updateMatrix();
      people.setMatrixAt(i, dummy.matrix);
      people.setColorAt(i, new THREE.Color(cols[i % cols.length]));
    }
    people.instanceMatrix.needsUpdate = true;
    if (people.instanceColor) people.instanceColor.needsUpdate = true;
    scene.add(people);
  }

  for (let i = 4; i < N; i += 3) {
    const s = samples[i];
    if (!s.wall) continue;
    const len = spacing * 3 * 0.96;
    const lat = s.half + 2.15;
    const x = s.x + s.rx * lat;
    const z = s.z + s.rz * lat;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.32, len), wallMat);
    wall.position.set(x, s.y + 0.66, z);
    wall.rotation.y = Math.atan2(s.tx, s.tz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    scene.add(wall);
    const hx = s.tx * len * 0.5;
    const hz = s.tz * len * 0.5;
    segments.push({ ax: x - hx, az: z - hz, bx: x + hx, bz: z + hz, r: 0.55 });
  }

  const chevTex = { 1: textures.chevron(1), [-1]: textures.chevron(-1) };
  const chevMatCache = {};
  for (let i = 0; i < N; i += 8) {
    const a = samples[i];
    const b = samples[(i + 10) % N];
    const turn = wrapAngle(Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz));
    if (Math.abs(turn) < 0.16) continue;
    const side = Math.sign(turn);
    const lat = side * (a.half + 2.1);
    const x = a.x + a.rx * lat;
    const z = a.z + a.rz * lat;
    const dir = side > 0 ? -1 : 1;
    if (!chevMatCache[dir]) {
      chevMatCache[dir] = new THREE.MeshStandardMaterial({ map: chevTex[dir], roughness: 0.55 });
    }
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), chevMatCache[dir]);
    const posts = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.08), poleMat);
    board.position.set(x, a.y + 1.55, z);
    board.rotation.y = Math.atan2(a.tx, a.tz) + Math.PI;
    posts.position.set(x, a.y + 0.75, z);
    board.castShadow = true;
    scene.add(board, posts);
  }

  const poleList = [];
  for (let i = 0; i < N; i += 8) {
    const s = samples[i];
    if (Math.abs(s.z + LANE_W) > 16 || Math.abs(s.x) > 230) continue;
    const lat = -(s.half + 6.5);
    const x = s.x + s.rx * lat;
    const z = s.z + s.rz * lat;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 8.2, 6), poleMat);
    pole.position.set(x, s.y + 4.1, z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), poleMat);
    arm.position.set(x, s.y + 7.6, z);
    scene.add(pole, arm);
    poleList.push(new THREE.Vector3(x, s.y + 7.55, z));
    circles.push({ x, z, r: 0.4 });
  }
  if (poleList.length > 1) {
    const lineMat = new THREE.LineBasicMaterial({ color: 0x2c2c2c });
    for (const dy of [0, -0.35, -0.7]) {
      const pts = poleList.map((p) => new THREE.Vector3(p.x, p.y + dy, p.z));
      scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }
  }

  function landmark(sample, bannerMap, bulbsOut) {
    const g = new THREE.Group();
    g.position.set(sample.x, sample.y, sample.z);
    g.rotation.y = Math.atan2(sample.tx, sample.tz);
    const span = sample.half + 1.8;
    const pillarGeo = new THREE.BoxGeometry(0.55, 5.6, 0.55);
    const pMat = new THREE.MeshStandardMaterial({ color: 0xe7e2d8, roughness: 0.7 });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, pMat);
      p.position.set(side * span, 2.8, 0);
      p.castShadow = true;
      g.add(p);
      circles.push({
        x: sample.x + sample.rx * side * span,
        z: sample.z + sample.rz * side * span,
        r: 0.7,
      });
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 0.6, 0.38, 0.5), pMat);
    beam.position.y = 5.5;
    beam.castShadow = true;
    g.add(beam);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(span * 1.7, 1.15),
      new THREE.MeshStandardMaterial({ map: bannerMap, roughness: 0.6, side: THREE.DoubleSide })
    );
    cloth.position.set(0, 4.55, 0);
    g.add(cloth);
    if (bulbsOut) {
      for (const x of [-0.7, 0, 0.7]) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0x33110e, emissive: 0xff4422, emissiveIntensity: 0.15,
        });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mat);
        bulb.position.set(x, 4.15, -0.45);
        g.add(bulb);
        bulbsOut.push(mat);
      }
    }
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(sample.half * 2, 0.9),
      new THREE.MeshStandardMaterial({ map: textures.finish, roughness: 0.5 })
    );
    strip.rotation.x = -Math.PI / 2;
    strip.position.y = 0.035;
    g.add(strip);
    scene.add(g);
    return g;
  }

  const bulbs = [];
  landmark(samples[0], textures.finish, bulbs);
  let festI = 0;
  for (let i = 1; i < N; i++) if (samples[i].z > samples[festI].z) festI = i;
  landmark(samples[festI], textures.festival, null);

  const baseY = terrainHeight(VOLC_X, VOLC_Z);
  const volc = new THREE.Mesh(
    new THREE.ConeGeometry(165, 250, 22),
    new THREE.MeshStandardMaterial({ color: 0x6a615a, roughness: 0.94 })
  );
  volc.position.set(VOLC_X, baseY + 95, VOLC_Z);
  const snow = new THREE.Mesh(
    new THREE.ConeGeometry(48, 70, 7),
    new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.8, flatShading: true })
  );
  snow.position.set(VOLC_X, baseY + 195, VOLC_Z);
  scene.add(volc, snow);
  for (let k = 0; k < 4; k++) {
    const a = k * 1.6;
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(40 + k * 8, 50 + k * 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x7d756c, roughness: 1, flatShading: true })
    );
    hill.position.set(VOLC_X + Math.cos(a) * 120, baseY + 10, VOLC_Z + Math.sin(a) * 90);
    scene.add(hill);
  }

  const mSeg = 80;
  const mPos = [];
  const mCol = [];
  const mIdx = [];
  for (let i = 0; i <= mSeg; i++) {
    const a = (i / mSeg) * Math.PI * 2;
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    let peak = 26 + Math.abs(Math.sin(a * 3)) * 48 + Math.abs(Math.sin(a * 8.5)) * 28;
    const da = Math.abs(wrapAngle(a - Math.atan2(VOLC_Z, VOLC_X)));
    if (da < 0.4) peak *= 0.25;
    mPos.push(cs * 1320, 6, sn * 1320, cs * 1560, peak, sn * 1560);
    const snowy = peak > 78 ? 0.9 : 0.62;
    mCol.push(0.52, 0.56, 0.62, snowy, snowy + 0.02, snowy + 0.04);
  }
  for (let i = 0; i < mSeg; i++) {
    const a = i * 2;
    mIdx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
  mGeo.setAttribute('color', new THREE.Float32BufferAttribute(mCol, 3));
  mGeo.setIndex(mIdx);
  mGeo.computeVertexNormals();
  const mountains = new THREE.Mesh(
    mGeo,
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true })
  );
  scene.add(mountains);

  const skyGeo = new THREE.SphereGeometry(1900, 28, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSun: { value: new THREE.Vector3(0.2, 0.85, 0.3) },
      uCloud: { value: textures.clouds },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uSun;
      uniform sampler2D uCloud;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 zenith = vec3(0.15, 0.42, 0.86);
        vec3 mid = vec3(0.40, 0.66, 0.94);
        vec3 horizon = vec3(0.78, 0.87, 0.94);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.22, h));
        col = mix(col, zenith, smoothstep(0.18, 0.72, h));
        float u = atan(d.z, d.x) * 0.15915 + 0.5;
        float v = asin(clamp(d.y, -1.0, 1.0)) * 0.3183 + 0.5;
        float cl = texture2D(uCloud, vec2(u * 1.6, v)).r;
        float mask = smoothstep(0.05, 0.28, h) * (1.0 - smoothstep(0.78, 1.0, h));
        col = mix(col, vec3(1.0, 0.995, 0.98), cl * 0.9 * mask);
        vec3 sunD = normalize(uSun);
        float disc = pow(max(dot(d, sunD), 0.0), 1800.0);
        float glow = pow(max(dot(d, sunD), 0.0), 10.0);
        col += vec3(1.0, 0.97, 0.9) * disc;
        col += vec3(1.0, 0.86, 0.62) * glow * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  function sampleAt(dist) {
    let s = dist % length;
    if (s < 0) s += length;
    const f = s / spacing;
    const i0 = Math.floor(f) % N;
    const i1 = (i0 + 1) % N;
    const t = f - Math.floor(f);
    const a = samples[i0];
    const b = samples[i1];
    const tx = a.tx * (1 - t) + b.tx * t;
    const tz = a.tz * (1 - t) + b.tz * t;
    const mag = Math.hypot(tx, tz) || 1;
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      z: a.z + (b.z - a.z) * t,
      tx: tx / mag,
      tz: tz / mag,
      rx: tz / mag,
      rz: -(tx / mag),
      half: a.half + (b.half - a.half) * t,
      heading: Math.atan2(tx, tz),
      zone: t < 0.5 ? a.zone : b.zone,
      wall: a.wall || b.wall,
    };
  }

  function query(x, z, hint) {
    const hintI = ((hint % N) + N) % N;
    let best = hintI;
    let bestD = Infinity;
    const consider = (i) => {
      const s = samples[i];
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    };
    for (let k = -36; k <= 36; k++) consider((hintI + k + N) % N);
    if (bestD > 45 * 45) {
      for (let i = 0; i < N; i++) consider(i);
    }
    const s = samples[best];
    const dx = x - s.x;
    const dz = z - s.z;
    return {
      i: best,
      dist: Math.sqrt(bestD),
      lat: dx * s.rx + dz * s.rz,
      along: dx * s.tx + dz * s.tz,
      y: s.y,
      tx: s.tx,
      tz: s.tz,
      rx: s.rx,
      rz: s.rz,
      half: s.half,
      heading: Math.atan2(s.tx, s.tz),
      zone: s.zone,
      wall: s.wall,
    };
  }

  let minBX = Infinity, maxBX = -Infinity, minBZ = Infinity, maxBZ = -Infinity;
  for (const s of samples) {
    if (s.x < minBX) minBX = s.x;
    if (s.x > maxBX) maxBX = s.x;
    if (s.z < minBZ) minBZ = s.z;
    if (s.z > maxBZ) maxBZ = s.z;
  }

  return {
    samples,
    N,
    spacing,
    length,
    sampleAt,
    query,
    terrainHeight,
    bulbs,
    colliders: { circles, segments },
    bounds: { minX: minBX, maxX: maxBX, minZ: minBZ, maxZ: maxBZ },
    startHeading: Math.atan2(samples[0].tx, samples[0].tz),
    setSun(v) { skyMat.uniforms.uSun.value.copy(v); },
    follow(cam) {
      sky.position.x = cam.position.x;
      sky.position.z = cam.position.z;
    },
    update(time) {
      for (const m of flagMats) {
        if (m.userData.shader) m.userData.shader.uniforms.uTime.value = time;
      }
    },
  };
}
