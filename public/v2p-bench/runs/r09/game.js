import * as THREE from '../../_shared/three.module.js';

const LAPS = 3;
const SCALE = 0.72;
const N = 680;
const T_READY = 1.35;
const T_SET = 1.15;
const CAM_BACK = 7.6;
const CAM_UP = 2.55;
const LOOK_AHEAD = 12;
const GAUGE_MAX = 42;
const QS = new URLSearchParams(location.search);
const AUTO = QS.has('auto');

const UP = new THREE.Vector3(0, 1, 0);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _m4 = new THREE.Matrix4();

const keys = new Set();
const prevKeys = new Set();

let renderer, scene, camera;
let samples = [];
let TRACK = 1;
let player, ais = [];
let sun, sunOff;
let bird, lanternLight, lanternMat, birdHome = new THREE.Vector3();
let boxes = [], bananas = [], pads = [];
let skids = [], dusts = [], confetti = [];
let banGeo, banMat, boxMat;
let audio = null, audioFailed = false, musicOn = false, musicTimer = null;
let state;
let camPos = new THREE.Vector3();
let camLook = new THREE.Vector3();
let camReady = false;
let fpsBuf = [];
let hud = {};
let mapBase, dustTex;
let tmpQ, tmpQ2;

const rand = mulberry32(20251126);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function cssColor(hex) { return '#' + (hex >>> 0).toString(16).padStart(6, '0'); }
function makeQ() {
  return {
    p: new THREE.Vector3(), tangent: new THREE.Vector3(), right: new THREE.Vector3(),
    normal: new THREE.Vector3(), width: 14, zone: 'start', surface: 'dirt', launch: 0, y: 0,
  };
}
function edge(code) { return keys.has(code) && !prevKeys.has(code); }
function syncPrev() { prevKeys.clear(); keys.forEach((k) => prevKeys.add(k)); }

function radiusOf(th) {
  return (210
    + 80 * Math.sin(2 * th)
    + 46 * Math.sin(3 * th + 0.4)
    + 22 * Math.sin(5 * th + 1.0)
    + 12 * Math.sin(7 * th)) * SCALE;
}
function smooth(t) { return t * t * (3 - 2 * t); }
function elevAt(f) {
  const keysE = [[0, 3.2], [0.08, 4.5], [0.14, 5.1], [0.175, 1.35], [0.205, 3.15], [0.25, 2.55], [0.29, 5.1], [0.36, 4.3], [0.43, 5.3], [0.49, 3.2], [0.55, 2.35], [0.62, 4.6], [0.70, 8.8], [0.80, 5.2], [0.90, 3.7], [0.97, 3.25], [1, 3.2]];
  if (f <= 0) return keysE[0][1];
  if (f >= 1) return keysE[keysE.length - 1][1];
  for (let i = 1; i < keysE.length; i++) {
    if (f <= keysE[i][0]) {
      const a = keysE[i - 1], b = keysE[i];
      const t = smooth((f - a[0]) / (b[0] - a[0]));
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return 3.2;
}
function widthAt(f) {
  if (f < 0.055 || f > 0.965) return 18;
  if (f < 0.13) return 16;
  if (f < 0.175) return 14.5;
  if (f < 0.235) return 12;
  if (f < 0.50) return 15;
  if (f < 0.58) return 14.5;
  if (f < 0.66) return 13;
  return 16;
}
function surfaceAt(f) {
  if (f >= 0.175 && f < 0.232) return 'wood';
  if (f >= 0.50 && f < 0.575) return 'paved';
  if (f >= 0.575 && f < 0.655) return 'tunnel';
  return 'dirt';
}
function zoneAt(f) {
  if (f < 0.06 || f > 0.965) return 'start';
  if (f < 0.14) return 'forest';
  if (f < 0.175) return 'downhill';
  if (f < 0.232) return 'bridge';
  if (f < 0.31) return 'dark';
  if (f < 0.37) return 'autumn';
  if (f < 0.46) return 'farm';
  if (f < 0.50) return 'barn';
  if (f < 0.575) return 'village';
  if (f < 0.655) return 'tunnel';
  if (f < 0.78) return 'high';
  if (f < 0.90) return 'meadow';
  return 'forest';
}
function launchAt(f) {
  if (f >= 0.268 && f < 0.286) return 9.2;
  if (f >= 0.695 && f < 0.708) return 6.2;
  return 0;
}

function normS(s) {
  let ss = s % TRACK;
  if (ss < 0) ss += TRACK;
  return ss;
}
function queryInto(s, out) {
  const ss = normS(s);
  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s <= ss) lo = mid;
    else hi = mid;
  }
  const a = samples[lo];
  const b = samples[hi];
  const span = (b.s - a.s) || 1;
  const t = clamp((ss - a.s) / span, 0, 1);
  out.p.lerpVectors(a.p, b.p, t);
  out.tangent.copy(a.tangent).lerp(b.tangent, t);
  if (out.tangent.lengthSq() < 1e-8) out.tangent.copy(a.tangent);
  else out.tangent.normalize();
  out.right.crossVectors(UP, out.tangent);
  if (out.right.lengthSq() < 1e-6) out.right.set(1, 0, 0);
  else out.right.normalize();
  out.normal.crossVectors(out.tangent, out.right);
  if (out.normal.lengthSq() < 1e-6) out.normal.set(0, 1, 0);
  else out.normal.normalize();
  out.width = a.width + (b.width - a.width) * t;
  out.zone = t < 0.5 ? a.zone : b.zone;
  out.surface = t < 0.5 ? a.surface : b.surface;
  out.launch = t < 0.5 ? a.launch : b.launch;
  out.y = out.p.y;
  return out;
}

function skirtY(roadY, distPastEdge) {
  const t = clamp(distPastEdge / 18, 0, 1);
  const u = t * t;
  return roadY + (0.08 - roadY) * u;
}

function buildTrack() {
  const raw = [];
  for (let i = 0; i < N; i++) {
    const th = (i / N) * Math.PI * 2;
    const r = radiusOf(th);
    raw.push(new THREE.Vector3(Math.cos(th) * r, 0, Math.sin(th) * r));
  }
  const WIN = 74;
  let best = 1e9;
  let bi = 0;
  for (let i = 0; i < N; i++) {
    let acc = 0;
    for (let k = 0; k < WIN; k++) {
      const a = raw[(i + k - 1 + N) % N];
      const b = raw[(i + k) % N];
      const c = raw[(i + k + 1) % N];
      const v1x = b.x - a.x, v1z = b.z - a.z;
      const v2x = c.x - b.x, v2z = c.z - b.z;
      const l1 = Math.hypot(v1x, v1z) || 1;
      const l2 = Math.hypot(v2x, v2z) || 1;
      const dot = clamp((v1x * v2x + v1z * v2z) / (l1 * l2), -1, 1);
      acc += Math.acos(dot);
    }
    if (acc < best) { best = acc; bi = i; }
  }
  const i0 = (bi + Math.floor(WIN / 2)) % N;
  const ordered = [];
  for (let i = 0; i < N; i++) ordered.push(raw[(i0 + i) % N].clone());
  const dirx = ordered[6].x - ordered[0].x;
  const dirz = ordered[6].z - ordered[0].z;
  const alpha = Math.atan2(dirx, dirz);
  const cos = Math.cos(-alpha);
  const sin = Math.sin(-alpha);
  const ox = ordered[0].x;
  const oz = ordered[0].z;
  for (const p of ordered) {
    const x = p.x - ox;
    const z = p.z - oz;
    p.x = x * cos + z * sin;
    p.z = -x * sin + z * cos;
    p.y = 0;
  }
  for (let i = 0; i < N; i++) ordered[i].y = elevAt(i / N);

  samples = [];
  let acc = 0;
  for (let i = 0; i <= N; i++) {
    const idx = i % N;
    const p = ordered[idx];
    if (i > 0) acc += ordered[(i - 1) % N].distanceTo(p);
    samples.push({ s: acc, p: p.clone(), f: i === N ? 1 : i / N });
  }
  TRACK = samples[N].s;
  for (let i = 0; i < N; i++) {
    const t = samples[i + 1].p.clone().sub(samples[i].p);
    if (t.lengthSq() < 1e-8) t.set(0, 0, 1);
    else t.normalize();
    samples[i].tangent = t;
  }
  samples[N].tangent = samples[0].tangent.clone();
  for (const s of samples) {
    s.right = new THREE.Vector3().crossVectors(UP, s.tangent);
    if (s.right.lengthSq() < 1e-8) s.right.set(1, 0, 0);
    else s.right.normalize();
    s.normal = new THREE.Vector3().crossVectors(s.tangent, s.right);
    if (s.normal.lengthSq() < 1e-8) s.normal.set(0, 1, 0);
    else s.normal.normalize();
    const f = s.f >= 1 ? 0 : s.f;
    s.width = widthAt(f);
    s.zone = zoneAt(f);
    s.surface = surfaceAt(f);
    s.launch = launchAt(f);
    s.y = s.p.y;
  }
}

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

function makeTextures() {
  const dirtMap = canvasTex(256, 256, (g) => {
    const img = g.createImageData(256, 256);
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        const n = Math.random();
        const rut = Math.exp(-Math.pow((x - 78) / 18, 2)) + Math.exp(-Math.pow((x - 178) / 18, 2));
        img.data[i] = 118 + n * 70 - rut * 28;
        img.data[i + 1] = 62 + n * 42 - rut * 16;
        img.data[i + 2] = 28 + n * 22 - rut * 8;
        img.data[i + 3] = 255;
        if (n > 0.97) {
          img.data[i] = 70; img.data[i + 1] = 48; img.data[i + 2] = 24;
        }
      }
    }
    g.putImageData(img, 0, 0);
  }, true);
  const grassMap = canvasTex(256, 256, (g) => {
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 160 + Math.random() * 90;
      img.data[i] = n * 0.85; img.data[i + 1] = n; img.data[i + 2] = n * 0.7; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, true);
  const woodMap = canvasTex(256, 128, (g) => {
    g.fillStyle = '#a56a32';
    g.fillRect(0, 0, 256, 128);
    for (let x = 0; x < 256; x += 32) {
      g.fillStyle = x % 64 === 0 ? '#8a5528' : '#c48448';
      g.fillRect(x, 0, 30, 128);
      g.strokeStyle = 'rgba(60,30,10,0.45)';
      g.strokeRect(x, 0, 30, 128);
      g.strokeStyle = 'rgba(255,220,170,0.15)';
      for (let y = 8; y < 128; y += 18) {
        g.beginPath();
        g.moveTo(x + 2, y);
        g.lineTo(x + 28, y + 2);
        g.stroke();
      }
    }
  }, true);
  const asphalt = canvasTex(256, 256, (g) => {
    g.fillStyle = '#9aa0a6';
    g.fillRect(0, 0, 256, 256);
    const img = g.getImageData(0, 0, 256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 28;
      img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
    }
    g.putImageData(img, 0, 0);
  }, true);
  const checkMap = canvasTex(256, 64, (g) => {
    const nx = 12;
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < nx; x++) {
        g.fillStyle = (x + y) % 2 ? '#111111' : '#f3f3f3';
        g.fillRect(x * (256 / nx), y * 32, 256 / nx + 1, 33);
      }
    }
  }, false);
  const wingMap = canvasTex(256, 128, (g) => {
    g.fillStyle = '#1d3ec4';
    g.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? '#f4f4f4' : '#d01218';
      g.fillRect(120, 6 + i * 24, 130, 12);
    }
  }, false);
  const qMap = canvasTex(128, 128, (g) => {
    g.fillStyle = '#1a4dff';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#dbe7ff';
    g.lineWidth = 8;
    g.strokeRect(6, 6, 116, 116);
    g.fillStyle = '#ffffff';
    g.font = 'bold 84px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', 64, 70);
  }, false);
  dustTex = canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,0.85)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }, false);
  const sunTex = canvasTex(64, 64, (g) => {
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,240,1)');
    grd.addColorStop(0.3, 'rgba(255,220,140,0.7)');
    grd.addColorStop(1, 'rgba(255,200,80,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
  }, false);
  return { dirtMap, grassMap, woodMap, asphalt, checkMap, wingMap, qMap, sunTex };
}

function addRibbon(opts) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const colors = [];
  const useColor = !!opts.colorFn;
  for (let i = 0; i <= N; i++) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      const half = s.width * 0.5 * (opts.halfMul || 1) + (opts.extra || 0);
      const lateral = side * (opts.outer ? (s.width * 0.5 + (opts.outerExtra || 18)) : half);
      const edge = s.width * 0.5;
      let y = s.p.y + (opts.yOff || 0);
      if (opts.outer) y = skirtY(s.p.y, Math.abs(lateral) - edge);
      if (opts.innerSkirt) {
        const lat = side * edge;
        positions.push(s.p.x + s.right.x * lat, s.p.y + 0.01, s.p.z + s.right.z * lat);
      } else {
        positions.push(s.p.x + s.right.x * lateral, y, s.p.z + s.right.z * lateral);
      }
      uvs.push(side < 0 ? 0 : 1, s.s * 0.07);
      if (useColor) {
        const col = opts.colorFn(s, side);
        colors.push(col.r, col.g, col.b);
      }
    }
  }
  for (let i = 0; i < N; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    if (opts.filter && (!opts.filter(a) || !opts.filter(b))) continue;
    const v = i * 2;
    indices.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
  }
  if (!indices.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (useColor) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, opts.material);
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function buildRoad(tex) {
  const dirtMat = new THREE.MeshStandardMaterial({
    map: tex.dirtMap, color: 0xffffff, roughness: 0.96, metalness: 0, side: THREE.DoubleSide,
  });
  addRibbon({ material: dirtMat, yOff: 0.02 });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.woodMap, color: 0xffffff, roughness: 0.82, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  addRibbon({
    material: woodMat, yOff: 0.05,
    filter: (s) => s.surface === 'wood',
  });
  const paveMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt, color: 0xc5c8cc, roughness: 0.92, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  addRibbon({
    material: paveMat, yOff: 0.045,
    filter: (s) => s.surface === 'paved',
  });
  const tunMat = new THREE.MeshStandardMaterial({
    color: 0x3e3a34, roughness: 1, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  addRibbon({
    material: tunMat, yOff: 0.04,
    filter: (s) => s.surface === 'tunnel',
  });
  const skirtCol = new THREE.Color();
  const skirtMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, side: THREE.DoubleSide,
  });
  const positions = [];
  const colors = [];
  const indices = [];
  let vi = 0;
  for (let i = 0; i < N; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    if (a.surface === 'wood' || b.surface === 'wood') continue;
    if (a.surface === 'tunnel' || b.surface === 'tunnel') continue;
    for (const side of [-1, 1]) {
      const edgeA = a.width * 0.5;
      const edgeB = b.width * 0.5;
      const pts = [
        [a, side * edgeA, a.p.y + 0.02],
        [a, side * (edgeA + 18), skirtY(a.p.y, 18)],
        [b, side * (edgeB + 18), skirtY(b.p.y, 18)],
        [b, side * edgeB, b.p.y + 0.02],
      ];
      for (let k = 0; k < 4; k++) {
        const smp = pts[k][0];
        const lat = pts[k][1];
        positions.push(smp.p.x + smp.right.x * lat, pts[k][2], smp.p.z + smp.right.z * lat);
        const near = k === 0 || k === 3;
        skirtCol.set(near ? 0x67a84a : 0x2f7a32);
        colors.push(skirtCol.r, skirtCol.g, skirtCol.b);
      }
      const o = vi;
      if (side < 0) indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
      else indices.push(o, o + 2, o + 1, o, o + 3, o + 2);
      vi += 4;
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  sg.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  sg.setIndex(indices);
  sg.computeVertexNormals();
  const skirt = new THREE.Mesh(sg, skirtMat);
  skirt.receiveShadow = true;
  scene.add(skirt);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(980, 40),
    new THREE.MeshStandardMaterial({ map: tex.grassMap, color: 0x3f8a32, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  tex.grassMap.repeat.set(48, 48);
  scene.add(ground);
}

function buildSky(centroid) {
  const geo = new THREE.SphereGeometry(1200, 28, 16);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const top = new THREE.Color(0x1a66d8);
  const hor = new THREE.Color(0x8fd4f8);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 1200;
    const t = clamp(y * 0.55 + 0.45, 0, 1);
    c.copy(hor).lerp(top, Math.pow(t, 0.85));
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false,
  }));
  sky.position.copy(centroid);
  sky.frustumCulled = false;
  scene.add(sky);
}

function beamBetween(a, b, mat, radius) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 0.05) return null;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 5), mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  scene.add(mesh);
  return mesh;
}

function orientAlong(obj, pos, tangent) {
  const along = _v1.copy(tangent);
  along.y = 0;
  if (along.lengthSq() < 1e-8) along.set(0, 0, 1);
  along.normalize();
  const across = _v2.crossVectors(UP, along).normalize();
  _m4.makeBasis(across, UP, along);
  obj.quaternion.setFromRotationMatrix(_m4);
  obj.position.copy(pos);
}

function mergeColored(parts) {
  const baked = [];
  let count = 0;
  for (const p of parts) {
    const g = p.geo.clone();
    g.scale(p.sx || 1, p.sy || 1, p.sz || 1);
    g.translate(p.x || 0, p.y || 0, p.z || 0);
    const ni = g.index ? g.toNonIndexed() : g;
    baked.push({ ni, color: new THREE.Color(p.color) });
    count += ni.attributes.position.count;
  }
  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let o = 0;
  for (const b of baked) {
    const gp = b.ni.attributes.position;
    const gn = b.ni.attributes.normal;
    for (let i = 0; i < gp.count; i++) {
      pos[(o + i) * 3] = gp.getX(i);
      pos[(o + i) * 3 + 1] = gp.getY(i);
      pos[(o + i) * 3 + 2] = gp.getZ(i);
      nrm[(o + i) * 3] = gn.getX(i);
      nrm[(o + i) * 3 + 1] = gn.getY(i);
      nrm[(o + i) * 3 + 2] = gn.getZ(i);
      col[(o + i) * 3] = b.color.r;
      col[(o + i) * 3 + 1] = b.color.g;
      col[(o + i) * 3 + 2] = b.color.b;
    }
    o += gp.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

function buildScenery(tex) {
  let sx = 0, sz = 0;
  for (let i = 0; i < N; i++) { sx += samples[i].p.x; sz += samples[i].p.z; }
  const centroid = new THREE.Vector3(sx / N, 0, sz / N);
  buildSky(centroid);

  const pine = mergeColored([
    { geo: new THREE.CylinderGeometry(0.16, 0.28, 1.5, 6), y: 0.75, color: 0x6b4428 },
    { geo: new THREE.ConeGeometry(1.25, 1.9, 7), y: 2.05, color: 0x1f6a32 },
    { geo: new THREE.ConeGeometry(0.95, 1.55, 7), y: 3.05, color: 0x22803a },
    { geo: new THREE.ConeGeometry(0.55, 1.15, 6), y: 3.9, color: 0x2e9444 },
  ]);
  const round = (color) => mergeColored([
    { geo: new THREE.CylinderGeometry(0.14, 0.24, 1.3, 6), y: 0.65, color: 0x6a4326 },
    { geo: new THREE.IcosahedronGeometry(1.15, 1), y: 2.15, color },
  ]);
  const treeGeos = [
    { geo: pine, kind: 'pine' },
    { geo: round(0x3c8f32), kind: 'green' },
    { geo: round(0xe07a18), kind: 'orange' },
    { geo: round(0xe2b416), kind: 'yellow' },
    { geo: round(0xc83828), kind: 'red' },
  ];
  const buckets = treeGeos.map(() => []);
  const blobs = [];
  const bushPos = [];
  const bushCol = [];
  for (let s = -24; s < TRACK; s += 3.15) {
    const q = queryInto(s, tmpQ);
    const z = q.zone;
    if (z === 'bridge' || z === 'tunnel') continue;
    let p = 0.96;
    if (z === 'farm' || z === 'meadow' || z === 'barn') p = 0.34;
    if (z === 'village') p = 0.2;
    if (z === 'high') p = 0.58;
    if (z === 'downhill') p = 0.72;
    if (rand() > p) continue;
    const wooded = z === 'forest' || z === 'start' || z === 'dark' || z === 'autumn';
    const sides = wooded ? [-1, 1] : [rand() < 0.5 ? -1 : 1];
    const rows = wooded && rand() < 0.7 ? 2 : 1;
    for (const side of sides) {
      for (let row = 0; row < rows; row++) {
        let extra = (row === 0 ? 0.8 : 7.5) + rand() * (row === 0 ? 4.2 : 8);
        if (z === 'village' || z === 'farm' || z === 'barn') extra = 7 + rand() * 8;
        const lat = side * (q.width * 0.5 + extra);
        const x = q.p.x + q.right.x * lat;
        const zz = q.p.z + q.right.z * lat;
        const gy = skirtY(q.y, extra);
        let kind = 0;
        const r = rand();
        if (z === 'autumn') kind = r < 0.22 ? 2 : r < 0.48 ? 3 : r < 0.74 ? 4 : r < 0.88 ? 1 : 0;
        else if (z === 'farm' || z === 'meadow' || z === 'village') kind = r < 0.45 ? 1 : r < 0.7 ? 3 : r < 0.85 ? 2 : 0;
        else if (z === 'dark' || z === 'high') kind = r < 0.82 ? 0 : 1;
        else if (z === 'start') kind = r < 0.62 ? 0 : r < 0.8 ? 1 : r < 0.9 ? 2 : 3;
        else kind = r < 0.58 ? 0 : r < 0.78 ? 1 : r < 0.9 ? 3 : 2;
        const sc = wooded ? (1.35 + rand() * 1.55) : (0.85 + rand() * 0.85);
        buckets[kind].push({ x, y: gy, z: zz, rot: rand() * 6.28, sc });
        blobs.push({ x, y: gy + 0.04, z: zz, sc: sc * (kind === 0 ? 1.35 : 1.55) });
        if (row === 0 && rand() < 0.4) {
          const bx = x + (rand() - 0.5) * 2.2;
          const bz = zz + (rand() - 0.5) * 2.2;
          bushPos.push(bx, gy + 0.35, bz, 0.4 + rand() * 0.55);
          const bc = new THREE.Color([0x2f8a34, 0xd87820, 0xe2c040, 0x3e9a40][kind % 4]);
          bushCol.push(bc);
        }
      }
    }
  }
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  const dummy = new THREE.Object3D();
  treeGeos.forEach((tg, idx) => {
    const arr = buckets[idx];
    if (!arr.length) return;
    const mesh = new THREE.InstancedMesh(tg.geo, treeMat, arr.length);
    arr.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.sc, t.sc * (idx === 0 ? 1.55 : 1.08), t.sc);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  });
  const blobGeo = new THREE.CircleGeometry(1, 8);
  blobGeo.rotateX(-Math.PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  if (blobs.length) {
    const bm = new THREE.InstancedMesh(blobGeo, blobMat, blobs.length);
    blobs.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b.sc, 1, b.sc);
      dummy.updateMatrix();
      bm.setMatrixAt(i, dummy.matrix);
    });
    bm.instanceMatrix.needsUpdate = true;
    scene.add(bm);
  }
  if (bushPos.length) {
    const bushGeo = new THREE.SphereGeometry(0.55, 6, 5);
    const bushMat = new THREE.MeshStandardMaterial({ roughness: 1, color: 0xffffff });
    const count = bushPos.length / 4;
    const im = new THREE.InstancedMesh(bushGeo, bushMat, count);
    for (let i = 0; i < count; i++) {
      dummy.position.set(bushPos[i * 4], bushPos[i * 4 + 1], bushPos[i * 4 + 2]);
      dummy.rotation.set(0, 0, 0);
      const s = bushPos[i * 4 + 3];
      dummy.scale.set(s, s * 0.75, s);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, bushCol[i]);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
  }

  const cliffMat = new THREE.MeshStandardMaterial({ color: 0x8a7968, roughness: 1 });
  const cliffGeo = new THREE.DodecahedronGeometry(1, 0);
  const cliffList = [
    [-20, -1, 3.6], [-6, -1, 5.1], [10, -1, 4.4], [28, -1, 3.2], [48, -1, 2.4], [70, -1, 1.8],
    [-14, 1, 4.2], [4, 1, 5.4], [22, 1, 3.6], [42, 1, 2.6], [64, 1, 1.9],
  ];
  for (const [sOff, side, sc] of cliffList) {
    const q = queryInto(sOff, tmpQ);
    const m = new THREE.Mesh(cliffGeo, cliffMat);
    const lat = side * (q.width * 0.5 + sc * 2.05);
    m.position.set(q.p.x + q.right.x * lat, q.y + sc * 1.05, q.p.z + q.right.z * lat);
    m.scale.set(sc * 2.5, sc * 3.8, sc * 2.2);
    m.rotation.set(rand(), rand() * 3, rand());
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockSpots = [];
  for (let s = 0; s < TRACK; s += 18) {
    const q = queryInto(s, tmpQ);
    if (q.zone !== 'downhill' && q.zone !== 'high' && q.zone !== 'start' && q.zone !== 'dark') continue;
    if (rand() < 0.35) continue;
    const side = rand() < 0.5 ? -1 : 1;
    const extra = 3 + rand() * 6;
    rockSpots.push({
      x: q.p.x + q.right.x * side * (q.width * 0.5 + extra),
      y: skirtY(q.y, extra) + 0.4,
      z: q.p.z + q.right.z * side * (q.width * 0.5 + extra),
      sc: 0.5 + rand() * 1.1,
      col: new THREE.Color(rand() < 0.5 ? 0x7a6852 : 0x5c4c3c),
    });
  }
  if (rockSpots.length) {
    const im = new THREE.InstancedMesh(rockGeo, rockMat, rockSpots.length);
    rockSpots.forEach((r, i) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(rand() * 2, rand() * 3, rand());
      dummy.scale.set(r.sc, r.sc * 0.8, r.sc);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, r.col);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
  }

  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const rad = 430 + (i % 4) * 50;
    const h = 55 + (i % 5) * 28;
    const col = i % 3 === 0 ? 0x8e9a78 : (i % 3 === 1 ? 0x8aa4b8 : 0xb07a48);
    const m = new THREE.Mesh(
      new THREE.ConeGeometry(38 + (i % 3) * 14, h, 6),
      new THREE.MeshStandardMaterial({ color: col, roughness: 1 })
    );
    m.position.set(centroid.x + Math.cos(a) * rad, h * 0.28 - 8, centroid.z + Math.sin(a) * rad);
    scene.add(m);
  }
  for (let i = 0; i < 7; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 40 + rand() * 90;
    const x = centroid.x + Math.cos(ang) * dist;
    const z = centroid.z + Math.sin(ang) * dist;
    let near = 1e9;
    for (let k = 0; k < N; k += 4) {
      near = Math.min(near, Math.hypot(samples[k].p.x - x, samples[k].p.z - z));
    }
    if (near < 36) continue;
    const hill = new THREE.Mesh(
      new THREE.SphereGeometry(1, 14, 10),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0x63b24a : 0x8fba55, roughness: 1 })
    );
    const rx = 18 + rand() * 22;
    const ry = 6 + rand() * 7;
    hill.scale.set(rx, ry, rx * (0.8 + rand() * 0.4));
    hill.position.set(x, ry * 0.25, z);
    hill.receiveShadow = true;
    scene.add(hill);
  }

  const qB = queryInto(0.20 * TRACK, tmpQ);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(58, 36),
    new THREE.MeshStandardMaterial({
      color: 0x2c7eae, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.88,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(qB.p.x, 0.32, qB.p.z);
  scene.add(water);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x6d4b2e, roughness: 0.9 });
  for (const side of [-1, 1]) {
    let prevTop = null;
    let prevMid = null;
    for (let i = 0; i < N; i += 3) {
      const s = samples[i];
      if (s.surface !== 'wood') { prevTop = null; prevMid = null; continue; }
      const lat = side * (s.width * 0.5 + 0.15);
      const base = new THREE.Vector3(s.p.x + s.right.x * lat, s.p.y, s.p.z + s.right.z * lat);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.95, 5), railMat);
      post.position.copy(base);
      post.position.y += 0.48;
      scene.add(post);
      const top = base.clone(); top.y += 0.82;
      const mid = base.clone(); mid.y += 0.42;
      if (prevTop) {
        beamBetween(prevTop, top, railMat, 0.05);
        beamBetween(prevMid, mid, railMat, 0.045);
      }
      prevTop = top;
      prevMid = mid;
    }
  }

  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x5e4128, roughness: 0.92 });
  for (const side of [1, -1]) {
    let prev = null;
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const f = 0.355 + (0.115 * i) / steps;
      const q = queryInto(f * TRACK, tmpQ);
      const lat = side * (q.width * 0.5 + 2.4);
      const p = new THREE.Vector3(q.p.x + q.right.x * lat, q.y, q.p.z + q.right.z * lat);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.05, 5), fenceMat);
      post.position.copy(p); post.position.y += 0.52;
      scene.add(post);
      if (prev) {
        const a = prev.clone(); a.y += 0.78;
        const b = p.clone(); b.y += 0.78;
        beamBetween(a, b, fenceMat, 0.045);
        const c = prev.clone(); c.y += 0.38;
        const d = p.clone(); d.y += 0.38;
        beamBetween(c, d, fenceMat, 0.04);
      }
      prev = p;
    }
  }

  const grassTuft = new THREE.ConeGeometry(0.18, 0.7, 4);
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const tufts = [];
  for (let s = 0.36 * TRACK; s < 0.48 * TRACK; s += 2.4) {
    const q = queryInto(s, tmpQ);
    for (const side of [-1, 1]) {
      if (rand() < 0.35) continue;
      const extra = 1.2 + rand() * 3.5;
      const lat = side * (q.width * 0.42 + extra);
      tufts.push({
        x: q.p.x + q.right.x * lat,
        y: q.y + 0.3,
        z: q.p.z + q.right.z * lat,
        sc: 0.7 + rand() * 0.8,
        col: new THREE.Color(rand() < 0.5 ? 0x7ec850 : 0xc6b43a),
      });
    }
  }
  if (tufts.length) {
    const im = new THREE.InstancedMesh(grassTuft, tuftMat, tufts.length);
    tufts.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(0, rand() * 3, 0);
      dummy.scale.set(t.sc, t.sc, t.sc);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      im.setColorAt(i, t.col);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    scene.add(im);
  }

  function makeHouse(wall, roof, w, d, h) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: wall, roughness: 0.9 })
    );
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const rf = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(w, d) * 0.75, h * 0.62, 4),
      new THREE.MeshStandardMaterial({ color: roof, roughness: 0.86 })
    );
    rf.position.y = h + h * 0.22;
    rf.rotation.y = Math.PI / 4;
    rf.castShadow = true;
    g.add(rf);
    const winMat = new THREE.MeshStandardMaterial({ color: 0xb9e4ff, roughness: 0.25, emissive: 0x183040, emissiveIntensity: 0.25 });
    for (const wx of [-w * 0.22, w * 0.22]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, h * 0.2, 0.06), winMat);
      win.position.set(wx, h * 0.55, -d / 2 - 0.02);
      g.add(win);
    }
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.18, h * 0.38, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x4a3424, roughness: 0.8 })
    );
    door.position.set(0, h * 0.2, -d / 2 - 0.02);
    g.add(door);
    return g;
  }
  const houseSpecs = [
    [0.505, 1, 0xc8b8a0, 0x8a3a2a],
    [0.525, -1, 0xd8d0c4, 0x3a4a68],
    [0.542, 1, 0xb7a48c, 0x555555],
    [0.558, -1, 0xe6e0d4, 0x2f4f86],
    [0.47, -1, 0x6e3d28, 0x3a3a3a],
  ];
  for (const [f, side, wall, roof] of houseSpecs) {
    const q = queryInto(f * TRACK, tmpQ);
    const barn = f < 0.49;
    const w = barn ? 8.5 : 4.2 + rand() * 1.2;
    const d = barn ? 5.5 : 3.4;
    const h = barn ? 3.6 : 2.5;
    const house = makeHouse(wall, roof, w, d, h);
    const lat = side * (q.width * 0.5 + (barn ? 8 : 6.5));
    const x = q.p.x + q.right.x * lat;
    const z = q.p.z + q.right.z * lat;
    house.position.set(x, q.y, z);
    house.lookAt(q.p.x, q.y + 1, q.p.z);
    scene.add(house);
  }

  for (let i = 0; i < 7; i++) {
    const f = 0.375 + i * 0.012;
    const q = queryInto(f * TRACK, tmpQ);
    const side = i % 2 === 0 ? 1 : -1;
    const lat = side * (q.width * 0.5 + 6.5 + (i % 3));
    const cow = makeCow();
    cow.position.set(q.p.x + q.right.x * lat, q.y, q.p.z + q.right.z * lat);
    cow.rotation.y = rand() * 6;
    scene.add(cow);
  }

  const qStone = queryInto(0.155 * TRACK, tmpQ);
  const stone = makeStoneBridge();
  const stonePos = qStone.p.clone().addScaledVector(qStone.right, -26);
  stonePos.y = 0.7;
  stone.position.copy(stonePos);
  stone.rotation.y = Math.atan2(qStone.tangent.x, qStone.tangent.z);
  scene.add(stone);

  addTracks(0.50, 0.575);

  const archMat = new THREE.MeshStandardMaterial({ color: 0x6a6258, roughness: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a3834, roughness: 1 });
  for (let f = 0.582; f <= 0.648; f += 0.008) {
    const q = queryInto(f * TRACK, tmpQ);
    const group = new THREE.Group();
    const arch = new THREE.Mesh(new THREE.TorusGeometry(q.width * 0.48, 0.42, 6, 12, Math.PI), archMat);
    arch.position.y = 0.05;
    group.add(arch);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(q.width + 1.6, 0.7, 3.4), darkMat);
    roof.position.y = q.width * 0.48 + 0.2;
    group.add(roof);
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1, q.width * 0.55, 3.3), darkMat);
      wall.position.set(side * (q.width * 0.5 + 0.2), q.width * 0.22, 0);
      group.add(wall);
    }
    orientAlong(group, q.p, q.tangent);
    group.position.y = q.y;
    scene.add(group);
  }

  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Mesh(
      new THREE.SphereGeometry(1, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, depthWrite: false, fog: false })
    );
    const a = rand() * Math.PI * 2;
    const rad = 80 + rand() * 220;
    cloud.position.set(centroid.x + Math.cos(a) * rad, 55 + rand() * 30, centroid.z + Math.sin(a) * rad);
    cloud.scale.set(16 + rand() * 18, 4 + rand() * 3, 10 + rand() * 12);
    scene.add(cloud);
  }

  const checkMat = new THREE.MeshStandardMaterial({
    map: tex.checkMap, roughness: 0.75, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const q0 = queryInto(0, tmpQ);
  const hw = q0.width * 0.5;
  const tdir = q0.tangent.clone(); tdir.y = 0; tdir.normalize();
  const corners = [];
  for (const su of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const p = q0.p.clone()
      .addScaledVector(q0.right, su[0] * hw)
      .addScaledVector(tdir, su[1] * 1.45);
    p.y = q0.y + 0.07;
    corners.push(p);
  }
  const cg = new THREE.BufferGeometry();
  const cp = new Float32Array(12);
  corners.forEach((p, i) => { cp[i * 3] = p.x; cp[i * 3 + 1] = p.y; cp[i * 3 + 2] = p.z; });
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  cg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
  cg.setIndex([0, 1, 2, 0, 2, 3]);
  cg.computeVertexNormals();
  const check = new THREE.Mesh(cg, checkMat);
  check.receiveShadow = true;
  scene.add(check);
}

function makeCow() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.8 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 0.68), white);
  body.position.y = 0.82;
  body.castShadow = true;
  g.add(body);
  const spot = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.32, 0.7), black);
  spot.position.set(-0.15, 0.98, 0);
  g.add(spot);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.4, 0.38), white);
  head.position.set(0.9, 1.05, 0);
  g.add(head);
  const earGeo = new THREE.BoxGeometry(0.08, 0.16, 0.1);
  for (const z of [-0.16, 0.16]) {
    const ear = new THREE.Mesh(earGeo, black);
    ear.position.set(0.88, 1.28, z);
    g.add(ear);
  }
  const legG = new THREE.CylinderGeometry(0.07, 0.08, 0.48, 5);
  for (const [x, z] of [[0.48, 0.2], [0.48, -0.2], [-0.48, 0.2], [-0.48, -0.2]]) {
    const leg = new THREE.Mesh(legG, black);
    leg.position.set(x, 0.24, z);
    g.add(leg);
  }
  return g;
}

function makeStoneBridge() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.92 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.45, 16), mat);
  deck.position.y = 2.4;
  g.add(deck);
  for (const z of [-5, 0, 5]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.32, 6, 10, Math.PI), mat);
    arch.rotation.y = Math.PI / 2;
    arch.rotation.x = Math.PI;
    arch.position.set(0, 0.15, z);
    g.add(arch);
  }
  return g;
}

function addTracks(f0, f1) {
  const tieMat = new THREE.MeshStandardMaterial({ color: 0x6a4e32, roughness: 0.9 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.65, roughness: 0.32 });
  const left = [];
  const right = [];
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const f = f0 + (f1 - f0) * (i / steps);
    const q = queryInto(f * TRACK, tmpQ);
    const lat = q.width * 0.5 + 6.2;
    const y = q.y + 0.16;
    const pL = new THREE.Vector3(q.p.x + q.right.x * lat, y, q.p.z + q.right.z * lat);
    const pR = new THREE.Vector3(q.p.x + q.right.x * (lat + 1.45), y, q.p.z + q.right.z * (lat + 1.45));
    left.push(pL);
    right.push(pR);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.38), tieMat);
    tie.position.copy(pL).lerp(pR, 0.5);
    tie.position.y -= 0.08;
    const across = pR.clone().sub(pL).setY(0);
    if (across.lengthSq() > 1e-6) {
      across.normalize();
      const along = new THREE.Vector3().crossVectors(UP, across).normalize();
      _m4.makeBasis(across, UP, along);
      tie.quaternion.setFromRotationMatrix(_m4);
    }
    scene.add(tie);
  }
  for (let i = 0; i < left.length - 1; i++) {
    beamBetween(left[i], left[i + 1], railMat, 0.055);
    beamBetween(right[i], right[i + 1], railMat, 0.055);
  }
}

function buildItems() {
  banGeo = new THREE.TorusGeometry(0.36, 0.12, 8, 12, Math.PI * 1.4);
  banGeo.rotateX(Math.PI / 2);
  banMat = new THREE.MeshStandardMaterial({ color: 0xffe14a, roughness: 0.42, emissive: 0x665500, emissiveIntensity: 0.12 });
  boxMat = new THREE.MeshStandardMaterial({
    map: hud.qMap, color: 0x8eb6ff, emissive: 0x1a3dff, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.05,
  });
  const clusters = [0.255, 0.305, 0.452, 0.535, 0.21];
  for (const f of clusters) {
    const q = queryInto(f * TRACK, tmpQ);
    const offs = f === 0.21 ? [-1.6, 1.8] : [-2.3, 0.2, 2.5];
    for (const u of offs) {
      const p = q.p.clone().addScaledVector(q.right, u);
      p.y = q.y + 0.2;
      spawnBanana(p, false);
    }
  }
  const boxFs = [0.09, 0.2, 0.275, 0.34, 0.415, 0.49, 0.55, 0.63, 0.74, 0.86, 0.93];
  for (const f of boxFs) {
    const q = queryInto(f * TRACK, tmpQ);
    const u = (rand() - 0.5) * 2.5;
    const mesh = new THREE.Group();
    const cube = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), boxMat);
    cube.castShadow = true;
    mesh.add(cube);
    const p = q.p.clone().addScaledVector(q.right, u);
    const baseY = q.y + 1.15;
    mesh.position.set(p.x, baseY, p.z);
    scene.add(mesh);
    boxes.push({ mesh, hidden: false, respawn: 0, baseY, phase: rand() * 6, s: f * TRACK });
  }
  const padFs = [0.198, 0.272, 0.39, 0.468, 0.60, 0.73, 0.88];
  const padMatProto = new THREE.MeshStandardMaterial({
    color: 0xc6ff4a, emissive: 0x99ff22, emissiveIntensity: 0.8, roughness: 0.4,
  });
  for (const f of padFs) {
    const q = queryInto(f * TRACK, tmpQ);
    const mat = padMatProto.clone();
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.42), mat);
      a.position.set(-0.55, 0, -i * 0.95);
      a.rotation.y = 0.45;
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.42), mat);
      b.position.set(0.55, 0, -i * 0.95);
      b.rotation.y = -0.45;
      g.add(a, b);
    }
    const p = q.p.clone();
    p.y = q.y + 0.08;
    orientAlong(g, p, q.tangent);
    scene.add(g);
    pads.push({ mesh: g, mat, s: f * TRACK, phase: rand() * 5, u: 0 });
  }
  for (const [f, side] of [[0.19, 1], [0.33, -1], [0.61, 1]]) {
    const q = queryInto(f * TRACK, tmpQ);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.75, 8),
      new THREE.MeshStandardMaterial({ color: 0xffc107, roughness: 0.55 })
    );
    const lat = side * (q.width * 0.5 - 0.7);
    cone.position.set(q.p.x + q.right.x * lat, q.y + 0.38, q.p.z + q.right.z * lat);
    scene.add(cone);
  }
}

function spawnBanana(pos, thrown) {
  const mesh = new THREE.Mesh(banGeo, banMat);
  mesh.position.copy(pos);
  mesh.rotation.y = rand() * 6;
  mesh.castShadow = true;
  scene.add(mesh);
  const rec = { mesh, hidden: false, thrown: !!thrown, armed: thrown ? 0.45 : 0, respawn: 0 };
  bananas.push(rec);
  return rec;
}

function makeBird() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3c6cf0, roughness: 0.55, emissive: 0x102060, emissiveIntensity: 0.2 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), bodyMat);
  body.scale.set(1, 0.72, 1.35);
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), bodyMat);
  head.position.set(0, 0.25, -1.05);
  g.add(head);
  const beak = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 0.45, 6),
    new THREE.MeshStandardMaterial({ color: 0xff8a1e, roughness: 0.5 })
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.12, -1.45);
  g.add(beak);
  function wing(sign) {
    const w = new THREE.Group();
    const cols = [0x2f5bff, 0x5a38d8, 0x7c28b4];
    const spans = [[0.95, 1.35, 1.15], [2.05, 1.15, 1.35], [3.05, 0.78, 1.45]];
    for (let i = 0; i < 3; i++) {
      const [xo, wth, depth] = spans[i];
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(wth, 0.08, depth),
        new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.48, emissive: cols[i], emissiveIntensity: 0.18 })
      );
      m.position.set(sign * (0.55 + xo), 0.12 + i * 0.05, 0.05);
      m.rotation.z = sign * -0.22;
      w.add(m);
    }
    return w;
  }
  const wingL = wing(-1);
  const wingR = wing(1);
  g.add(wingL, wingR);
  const lantern = new THREE.Group();
  const cage = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.15, 0.95),
    new THREE.MeshBasicMaterial({ color: 0x1a120c, wireframe: true })
  );
  lantern.add(cage);
  lanternMat = new THREE.MeshStandardMaterial({ color: 0xff2218, emissive: 0xff1a12, emissiveIntensity: 2.2, roughness: 0.25 });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), lanternMat);
  lantern.add(glow);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.16, 0.42, 6),
    new THREE.MeshBasicMaterial({ color: 0xffb040 })
  );
  flame.position.y = 0.95;
  lantern.add(flame);
  lantern.position.set(0, -1.7, 0.1);
  g.add(lantern);
  g.wingL = wingL;
  g.wingR = wingR;
  g.lantern = lantern;
  g.scale.setScalar(1.35);
  scene.add(g);
  lanternLight = new THREE.PointLight(0xff2218, 4, 22, 1.4);
  scene.add(lanternLight);
  return g;
}

function buildKart(opts) {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: opts.color, roughness: 0.42, metalness: 0.22, emissive: opts.color, emissiveIntensity: 0.05,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.38, 1.9), bodyMat);
  body.position.set(0, 0.52, 0.02);
  body.castShadow = true;
  root.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 0.72), bodyMat);
  hood.position.set(0, 0.74, -0.38);
  hood.castShadow = true;
  root.add(hood);
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe21822, roughness: 0.48 });
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 0.12), redMat);
  bumper.position.set(0, 0.4, 0.98);
  root.add(bumper);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.27, 0.08, 0.9), redMat);
  stripe.position.set(0, 0.62, 0.15);
  root.add(stripe);
  const wingMat = new THREE.MeshStandardMaterial({ map: hud.wingMap, roughness: 0.5, metalness: 0.05 });
  for (const sign of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, 0.78), wingMat);
    wing.position.set(sign * 1.2, 0.86, 0.28);
    wing.rotation.z = sign * -0.42;
    wing.rotation.y = sign * -0.62;
    root.add(wing);
  }
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.24),
    new THREE.MeshStandardMaterial({ map: plateTex(opts.plate), roughness: 0.6 })
  );
  plate.position.set(0, 0.46, 1.08);
  root.add(plate);
  const driverMat = new THREE.MeshStandardMaterial({ color: opts.driver, roughness: 0.7 });
  const driver = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), driverMat);
  torso.scale.set(1, 1.05, 0.85);
  torso.position.set(0, 0.86, -0.02);
  driver.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), driverMat);
  head.position.set(0, 1.12, -0.08);
  driver.add(head);
  root.add(driver);
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1a1a, emissiveIntensity: 0.6, roughness: 0.35 });
  for (const x of [-0.42, 0.42]) {
    const tl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), tailMat);
    tl.position.set(x, 0.5, 0.96);
    root.add(tl);
  }
  const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.34, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.85 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.4, roughness: 0.35 });
  const spinners = [];
  const pivots = [];
  const wheelPos = [[-0.78, -0.78], [0.78, -0.78], [-0.8, 0.72], [0.8, 0.72]];
  wheelPos.forEach(([x, z], idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.34, z);
    const spin = new THREE.Group();
    spin.add(new THREE.Mesh(tireGeo, tireMat));
    spin.add(new THREE.Mesh(hubGeo, hubMat));
    pivot.add(spin);
    root.add(pivot);
    spinners.push(spin);
    if (idx < 2) pivots.push(pivot);
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: 0.9 });
  const flames = new THREE.Group();
  for (const x of [-0.3, 0.3]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.62, 6), flameMat);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x, 0.42, 1.25);
    flames.add(f);
  }
  flames.visible = false;
  root.add(flames);
  root.scale.setScalar(1.28);
  const boostLight = new THREE.PointLight(0xff7722, 0, 7, 2);
  boostLight.position.set(0, 0.5, 1.2);
  root.add(boostLight);
  scene.add(root);
  return { root, spinners, pivots, tailMat, driver, flames, boostLight };
}

function plateTex(text) {
  return canvasTex(256, 80, (g) => {
    g.fillStyle = '#f4f4f4';
    g.fillRect(0, 0, 256, 80);
    g.strokeStyle = '#222';
    g.lineWidth = 8;
    g.strokeRect(4, 4, 248, 72);
    g.fillStyle = '#7a2ea8';
    g.font = 'bold 48px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 128, 42);
  }, false);
}

function newKart(opts) {
  const built = buildKart(opts);
  return {
    mesh: built.root,
    spinners: built.spinners,
    pivots: built.pivots,
    tailMat: built.tailMat,
    driver: built.driver,
    driverBaseY: built.driver.position.y,
    flames: built.flames,
    boostLight: built.boostLight,
    isPlayer: !!opts.isPlayer,
    cruise: opts.cruise,
    phase: opts.phase || 0,
    spawnS: opts.s,
    spawnU: opts.u,
    s: opts.s,
    u: opts.u,
    v: 0,
    heading: 0,
    y: 0,
    vy: 0,
    air: false,
    airT: 0,
    lap: 1,
    rank: opts.isPlayer ? 1 : 2,
    nitro: 0,
    item: null,
    boostT: 0,
    nitroT: 0,
    driftC: 0,
    wasDrift: false,
    spin: 0,
    spinDir: 1,
    spinAng: 0,
    finished: false,
    onGrass: false,
    braking: false,
    launchUsed: false,
    rescueCd: 0,
    padCd: 0,
    skidAcc: 0,
    dustAcc: 0,
    q: makeQ(),
    pos: new THREE.Vector3(),
    hex: cssColor(opts.color),
  };
}

function resetKart(k) {
  k.s = k.spawnS;
  k.u = k.spawnU;
  k.v = 0;
  k.heading = 0;
  k.vy = 0;
  k.air = false;
  k.airT = 0;
  k.lap = 1;
  k.nitro = 0;
  k.item = null;
  k.boostT = 0;
  k.nitroT = 0;
  k.driftC = 0;
  k.wasDrift = false;
  k.spin = 0;
  k.finished = false;
  k.launchUsed = false;
  k.rescueCd = 0;
  k.padCd = 0;
  placeKart(k);
}

function placeKart(k) {
  const q = queryInto(k.s, k.q);
  if (!k.air) k.y = q.y;
  k.pos.copy(q.p).addScaledVector(q.right, k.u);
  k.pos.y = k.y;
  k.mesh.position.copy(k.pos);
  const fwd = _v1.copy(q.tangent);
  if (k.air) fwd.y = 0;
  if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, 1);
  fwd.normalize();
  fwd.applyAxisAngle(UP, k.heading);
  k.mesh.up.set(0, 1, 0);
  _v2.copy(k.pos).add(fwd);
  k.mesh.lookAt(_v2);
  k.mesh.rotateZ(-k.heading * 0.4);
  for (const sp of k.spinners) sp.rotation.x = k.spinAng;
  const sw = clamp(k.heading * 1.15, -0.55, 0.55);
  if (k.pivots[0]) k.pivots[0].rotation.y = sw;
  if (k.pivots[1]) k.pivots[1].rotation.y = sw;
  k.tailMat.emissiveIntensity = k.braking ? 2.5 : 0.55;
  k.driver.position.y = k.driverBaseY + Math.sin(state.time * 9 + k.v * 0.3) * 0.012;
  const boosting = k.boostT > 0 || k.nitroT > 0;
  k.flames.visible = boosting;
  if (boosting) {
    const sc = 0.85 + Math.sin(state.time * 32) * 0.18 + (k.nitroT > 0 ? 0.35 : 0);
    k.flames.scale.set(1, 1, sc);
  }
  k.boostLight.intensity = boosting ? 2.4 : 0;
}

function rescue(k) {
  if (k.rescueCd > 0 || k.finished) return;
  k.u = 0;
  k.heading = 0;
  k.v = Math.max(8, Math.min(k.v, 14));
  k.air = false;
  k.vy = 0;
  k.spin = 0;
  k.rescueCd = 0.7;
  const q = queryInto(k.s, k.q);
  k.y = q.y;
  placeKart(k);
  puff(k.pos.clone().setY(k.y + 0.4));
}

function stepKart(k, input, dt) {
  if (k.finished) {
    k.v = 0;
    k.braking = false;
    placeKart(k);
    return;
  }
  k.rescueCd = Math.max(0, k.rescueCd - dt);
  k.padCd = Math.max(0, k.padCd - dt);
  k.boostT = Math.max(0, k.boostT - dt);
  k.nitroT = Math.max(0, k.nitroT - dt);
  if (k.spin > 0) k.spin = Math.max(0, k.spin - dt);

  let steer = input.steer;
  let throttle = input.throttle;
  let brake = input.brake;
  if (k.spin > 0) {
    k.heading += k.spinDir * 6.8 * dt;
    steer = 0;
    throttle = 0;
  }
  const drifting = !!(input.drift && k.v > 11 && Math.abs(input.steer) > 0.15 && k.spin <= 0 && !k.air);
  const align = drifting ? 0.7 : 3.5;
  const steerRate = 2.2 / (1 + Math.max(0, k.v) * 0.042);
  k.heading += steer * steerRate * dt;
  if (drifting) k.heading += steer * 0.9 * dt;
  k.heading *= Math.exp(-dt * align);
  k.heading = clamp(k.heading, -1.05, 1.05);
  if (drifting) {
    k.driftC = Math.min(1.7, k.driftC + dt);
    k.skidAcc += dt;
    if (k.skidAcc > 0.045) {
      k.skidAcc = 0;
      emitSkid(k);
    }
  } else if (k.wasDrift) {
    if (k.driftC > 0.32) {
      const lvl = k.driftC > 1.15 ? 1 : k.driftC > 0.68 ? 0.65 : 0.38;
      k.boostT = Math.max(k.boostT, 0.42 + lvl * 0.75);
      k.v += 3.2 + lvl * 7;
      if (k.isPlayer) boostSfx(lvl);
    }
    k.driftC = 0;
  }
  k.wasDrift = drifting;

  const qPre = queryInto(k.s, k.q);
  k.onGrass = qPre.surface === 'dirt' && Math.abs(k.u) > qPre.width * 0.42;
  let cap = 0;
  if (throttle) cap = k.cruise;
  if (k.boostT > 0) cap = Math.max(cap, k.cruise + 8);
  if (k.nitroT > 0) cap = Math.max(cap, k.cruise + 6.5);
  if (k.onGrass && cap > 0) cap *= 0.58;
  if (brake) cap = k.v > 1.2 ? 0 : -8;
  if (k.spin > 0) cap = Math.min(cap, 9);
  const rate = k.v < cap ? 1.28 : 2.5;
  k.v += (cap - k.v) * (1 - Math.exp(-rate * dt));

  k.s += k.v * Math.cos(k.heading) * dt;
  k.u += k.v * Math.sin(k.heading) * dt;

  if (k.s >= TRACK) {
    if (k.isPlayer && k.lap >= LAPS) {
      k.s = TRACK - 0.08;
      k.finished = true;
      k.v = 0;
      finishRace();
    } else {
      k.s -= TRACK;
      k.lap += 1;
      if (k.isPlayer) {
        state.lapT = 1.45;
        lapSfx();
      }
    }
  }
  if (k.s < 0) {
    if (k.lap > 1) {
      k.lap -= 1;
      k.s += TRACK;
    } else if (k.s < -28) k.s = -28;
  }

  const q2 = queryInto(k.s, k.q);
  if (q2.launch <= 0) k.launchUsed = false;
  if (!k.air) {
    k.y = q2.y;
    if (q2.launch > 0 && !k.launchUsed && k.v > 13) {
      k.launchUsed = true;
      k.air = true;
      k.vy = q2.launch;
      k.y = q2.y + 0.06;
      k.airT = 0;
    }
  } else {
    k.airT += dt;
    k.vy -= 30 * dt;
    k.y += k.vy * dt;
    if (k.y <= q2.y) {
      k.y = q2.y;
      k.vy = 0;
      k.air = false;
      k.airT = 0;
    }
  }
  const maxU = q2.width * 0.5 * (q2.surface === 'wood' || q2.surface === 'tunnel' ? 0.96 : 1.5);
  if (k.u > maxU) {
    k.u = maxU;
    if (k.heading > 0.05) k.heading *= -0.25;
    k.v *= 0.986;
    if (k.isPlayer) bumpSfx();
  } else if (k.u < -maxU) {
    k.u = -maxU;
    if (k.heading < -0.05) k.heading *= -0.25;
    k.v *= 0.986;
    if (k.isPlayer) bumpSfx();
  }
  k.onGrass = q2.surface === 'dirt' && Math.abs(k.u) > q2.width * 0.42;
  k.braking = !!(brake && k.v > 1);
  k.spinAng += k.v * dt / 0.34;
  if (k.y < -8 || (k.air && k.airT > 4)) rescue(k);
  placeKart(k);
  if (k.isPlayer && !k.air && q2.surface === 'dirt' && k.v > 12) {
    k.dustAcc += dt;
    if (k.dustAcc > 0.055) {
      k.dustAcc = 0;
      const p = k.pos.clone();
      p.y = k.y + 0.25;
      p.addScaledVector(q2.tangent, -1.15);
      puff(p);
    }
  }
}

function collideKarts() {
  const all = [player, ...ais];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const dx = a.pos.x - b.pos.x;
      const dz = a.pos.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.55 && d > 0.001) {
        const push = (1.55 - d) * 0.55;
        const side = Math.sign(dx * a.q.right.x + dz * a.q.right.z) || 1;
        a.u += side * push;
        b.u -= side * push;
        if (a.v > b.v + 1) { a.v -= 0.7; b.v += 0.9; }
        else if (b.v > a.v + 1) { b.v -= 0.7; a.v += 0.9; }
      }
    }
  }
}

function progressOf(k) { return (k.lap - 1) * TRACK + k.s; }
function updateRanks() {
  const all = [player, ...ais];
  all.sort((a, b) => progressOf(b) - progressOf(a));
  all.forEach((k, i) => { k.rank = i + 1; });
}

function spinOut(k) {
  k.spin = 0.95;
  k.spinDir = Math.random() < 0.5 ? -1 : 1;
  k.v *= 0.32;
  k.heading += k.spinDir * 0.7;
  k.boostT = 0;
}
function grantItem(k) {
  const r = Math.random();
  if (r < 0.42) k.nitro = Math.min(3, k.nitro + 1);
  else if (r < 0.8) {
    if (!k.item) k.item = 'banana';
    else k.nitro = Math.min(3, k.nitro + 1);
  } else {
    k.boostT = Math.max(k.boostT, 0.85);
    k.v += 5;
  }
}
function dropBanana(k) {
  if (k.item !== 'banana') return;
  k.item = null;
  const p = k.pos.clone().addScaledVector(k.q.tangent, -2.4);
  p.y = k.q.y + 0.2;
  spawnBanana(p, true);
}
function checkPickups(k) {
  if (k.finished) return;
  for (const b of bananas) {
    if (b.hidden || b.armed > 0 || k.spin > 0) continue;
    const dx = k.pos.x - b.mesh.position.x;
    const dz = k.pos.z - b.mesh.position.z;
    if (dx * dx + dz * dz < 1.55) {
      b.hidden = true;
      b.mesh.visible = false;
      b.respawn = b.thrown ? -1 : 8;
      spinOut(k);
      if (k.isPlayer) slipSfx();
    }
  }
  for (const box of boxes) {
    if (box.hidden) continue;
    const dx = k.pos.x - box.mesh.position.x;
    const dz = k.pos.z - box.mesh.position.z;
    if (dx * dx + dz * dz < 2.7) {
      box.hidden = true;
      box.mesh.visible = false;
      box.respawn = 9;
      grantItem(k);
      if (k.isPlayer) pickupSfx();
    }
  }
  for (const pad of pads) {
    if (k.padCd > 0 || k.v < 8) continue;
    const ks = normS(k.s);
    let d = Math.abs(ks - pad.s);
    if (d > TRACK * 0.5) d = TRACK - d;
    if (d < 3.3 && Math.abs(k.u) < 4.2) {
      k.padCd = 1.15;
      k.boostT = Math.max(k.boostT, 1.05);
      k.v += 6;
      if (k.isPlayer) boostSfx(0.55);
    }
  }
}
function updateItems(dt) {
  for (let i = bananas.length - 1; i >= 0; i--) {
    const b = bananas[i];
    b.armed = Math.max(0, b.armed - dt);
    if (!b.hidden) b.mesh.rotation.y += dt * 1.6;
    if (b.hidden && b.respawn > 0) {
      b.respawn -= dt;
      if (b.respawn <= 0 && !b.thrown) {
        b.hidden = false;
        b.mesh.visible = true;
      }
    }
    if (b.thrown && b.hidden && b.respawn < 0) {
      scene.remove(b.mesh);
      bananas.splice(i, 1);
    }
  }
  for (const box of boxes) {
    if (box.hidden) {
      box.respawn -= dt;
      if (box.respawn <= 0) {
        box.hidden = false;
        box.mesh.visible = true;
      }
    } else {
      box.mesh.rotation.y += dt * 1.5;
      box.mesh.position.y = box.baseY + Math.sin(state.time * 2.3 + box.phase) * 0.22;
    }
  }
  for (const pad of pads) {
    pad.mat.emissiveIntensity = 0.5 + Math.sin(state.time * 7 + pad.phase) * 0.4;
  }
}
function resetItems() {
  for (let i = bananas.length - 1; i >= 0; i--) {
    const b = bananas[i];
    if (b.thrown) {
      scene.remove(b.mesh);
      bananas.splice(i, 1);
    } else {
      b.hidden = false;
      b.mesh.visible = true;
      b.armed = 0;
      b.respawn = 0;
    }
  }
  for (const box of boxes) {
    box.hidden = false;
    box.mesh.visible = true;
    box.respawn = 0;
    box.mesh.position.y = box.baseY;
  }
}

function emitSkid(k) {
  const q = k.q;
  for (const side of [-0.55, 0.55]) {
    let rec = skids.find((s) => s.life <= 0);
    if (!rec) {
      if (skids.length > 100) rec = skids[0];
      else {
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffc040, transparent: true, opacity: 0.85, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.85), mat);
        scene.add(mesh);
        rec = { mesh, life: 0 };
        skids.push(rec);
      }
    }
    rec.life = 1.7;
    const p = k.pos.clone().addScaledVector(q.tangent, -0.55).addScaledVector(q.right, side);
    p.y = k.y + 0.06;
    rec.mesh.position.copy(p);
    rec.mesh.visible = true;
    const along = _v3.copy(q.tangent);
    along.y = 0;
    if (along.lengthSq() < 1e-6) along.set(0, 0, 1);
    along.normalize();
    const across = new THREE.Vector3().crossVectors(UP, along).normalize();
    _m4.makeBasis(across, along, UP);
    rec.mesh.quaternion.setFromRotationMatrix(_m4);
    const lvl = k.driftC;
    const col = lvl > 1.1 ? 0xbfe7ff : lvl > 0.65 ? 0xffd24a : 0xff8a22;
    rec.mesh.material.color.setHex(col);
    rec.mesh.material.opacity = 0.9;
  }
}
function updateSkids(dt) {
  for (const s of skids) {
    if (s.life <= 0) { s.mesh.visible = false; continue; }
    s.life -= dt;
    s.mesh.material.opacity = Math.max(0, s.life / 1.7) * 0.85;
    s.mesh.visible = s.life > 0;
  }
}
function puff(pos) {
  let d = dusts.find((x) => x.life <= 0);
  if (!d) {
    if (dusts.length > 32) d = dusts[0];
    else {
      const mat = new THREE.SpriteMaterial({
        map: dustTex, transparent: true, depthWrite: false, color: 0xc48a52,
      });
      const mesh = new THREE.Sprite(mat);
      scene.add(mesh);
      d = { mesh, life: 0 };
      dusts.push(d);
    }
  }
  d.life = 0.55;
  d.mesh.position.copy(pos);
  d.mesh.visible = true;
  d.mesh.scale.setScalar(0.5);
  d.mesh.material.opacity = 0.55;
}
function updateDust(dt) {
  for (const d of dusts) {
    if (d.life <= 0) { d.mesh.visible = false; continue; }
    d.life -= dt;
    d.mesh.position.y += dt * 1.4;
    const s = 0.5 + (0.55 - d.life) * 1.6;
    d.mesh.scale.setScalar(Math.max(0.2, s));
    d.mesh.material.opacity = Math.max(0, d.life) * 0.7;
    d.mesh.visible = d.life > 0;
  }
}
function spawnConfetti() {
  const colors = [0xffd000, 0xffffff, 0x222222, 0xff4422, 0x44aaff];
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.28, 0.16),
      new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide })
    );
    m.position.copy(player.pos);
    m.position.y += 1.6 + Math.random();
    m.userData.v = new THREE.Vector3((Math.random() - 0.5) * 9, 5 + Math.random() * 6, (Math.random() - 0.5) * 9);
    scene.add(m);
    confetti.push(m);
  }
}
function updateConfetti(dt) {
  for (const m of confetti) {
    m.userData.v.y -= 14 * dt;
    m.position.addScaledVector(m.userData.v, dt);
    m.rotation.x += dt * 4;
    m.rotation.y += dt * 3;
    if (m.position.y < player.y + 0.2 && m.userData.v.y < 0) m.userData.v.y *= -0.35;
  }
}
function clearConfetti() {
  for (const m of confetti) scene.remove(m);
  confetti.length = 0;
}

function ensureAudio() {
  if (audio || audioFailed) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    const eg = ctx.createGain();
    eg.gain.value = 0;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(eg);
    eg.connect(master);
    osc.start();
    osc2.start();
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const skSrc = ctx.createBufferSource();
    skSrc.buffer = noiseBuf;
    skSrc.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1000;
    bp.Q.value = 0.7;
    const skid = ctx.createGain();
    skid.gain.value = 0;
    skSrc.connect(bp);
    bp.connect(skid);
    skid.connect(master);
    skSrc.start();
    audio = { ctx, master, osc, osc2, filter, eg, noise: noiseBuf, skid };
    if (ctx.state === 'suspended') ctx.resume();
    if (state && state.phase !== 'countdown') startMusicLoop();
  } catch (e) {
    audioFailed = true;
  }
}
function beep(freq, dur, gainV) {
  if (!audio) return;
  const t = audio.ctx.currentTime;
  const o = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  const f = audio.ctx.createBiquadFilter();
  o.type = 'square';
  o.frequency.value = freq;
  f.type = 'lowpass';
  f.frequency.value = 1400;
  g.gain.setValueAtTime(gainV || 0.06, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f); f.connect(g); g.connect(audio.master);
  o.start(t); o.stop(t + dur + 0.02);
}
function noiseHit(freq, dur, gainV) {
  if (!audio) return;
  const ctx = audio.ctx;
  const src = ctx.createBufferSource();
  src.buffer = audio.noise;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(gainV, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(audio.master);
  src.start(t); src.stop(t + dur + 0.02);
}
function playNote(midi, when, dur, gainV) {
  const o = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  o.type = 'triangle';
  o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(gainV, when + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  const f = audio.ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1400;
  o.connect(f); f.connect(g); g.connect(audio.master);
  o.start(when); o.stop(when + dur + 0.02);
}
function startMusicLoop() {
  if (!audio || musicOn) return;
  musicOn = true;
  const notes = [62, 65, 67, 69, 67, 65, 64, 62, 60, 62, 65, 69, 67, 65, 64, 62];
  const step = 0.36;
  const t0 = audio.ctx.currentTime + 0.05;
  for (let i = 0; i < notes.length; i++) playNote(notes[i], t0 + i * step, step * 0.92, 0.03);
  musicTimer = setTimeout(() => { musicOn = false; startMusicLoop(); }, notes.length * step * 1000);
}
function boostSfx(lvl) { beep(520 + lvl * 180, 0.12, 0.05); noiseHit(900, 0.15, 0.05); }
function slipSfx() { noiseHit(320, 0.28, 0.09); beep(140, 0.2, 0.04); }
function pickupSfx() { beep(660, 0.08, 0.05); beep(880, 0.1, 0.05); }
function lapSfx() { beep(523, 0.1, 0.06); setTimeout(() => beep(659, 0.1, 0.06), 90); setTimeout(() => beep(784, 0.16, 0.06), 180); }
function thud() { noiseHit(160, 0.09, 0.08); }
function bumpSfx() {
  if (state.bumpT > 0) return;
  state.bumpT = 0.28;
  thud();
}
function fanfare() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.18, 0.06), i * 120));
}
function updateEngine() {
  if (!audio) return;
  const sp = Math.max(0, player.v);
  const throttle = keys.has('KeyW') || keys.has('ArrowUp') || (AUTO && state.phase === 'race');
  const now = audio.ctx.currentTime;
  audio.osc.frequency.setTargetAtTime(46 + sp * 3.3 + (throttle ? 14 : 0), now, 0.05);
  audio.osc2.frequency.setTargetAtTime(38 + sp * 2.05, now, 0.06);
  audio.filter.frequency.setTargetAtTime(170 + sp * 20, now, 0.08);
  const g = state.phase === 'countdown' ? 0.008 : (0.016 + Math.min(0.07, sp * 0.0025) + (throttle ? 0.014 : 0));
  audio.eg.gain.setTargetAtTime(player.finished ? 0.01 : g, now, 0.05);
  audio.skid.gain.setTargetAtTime(player.wasDrift ? 0.045 : 0, now, 0.05);
}

function readPlayerInput() {
  if (state.phase !== 'race' || player.finished) return { throttle: 0, brake: 0, steer: 0, drift: false };
  if (AUTO) {
    const ahead = queryInto(player.s + 16, tmpQ2);
    const targetU = Math.sin(player.s * 0.025) * 1.3;
    const steer = clamp((targetU - player.u) * 0.55 - player.heading * 1.4, -1, 1);
    return { throttle: 1, brake: 0, steer, drift: Math.abs(steer) > 0.45 && player.v > 14 };
  }
  let steer = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
  const throttle = (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0;
  const brake = (keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0;
  const drift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  return { throttle, brake, steer, drift };
}
function aiInput(k, dt) {
  const ahead = queryInto(k.s + 18, tmpQ2);
  const curv = Math.acos(clamp(k.q.tangent.dot(ahead.tangent), -1, 1));
  const targetU = Math.sin(k.s * 0.031 + k.phase) * 2.05;
  const steer = clamp((targetU - k.u) * 0.52 - k.heading * 1.55, -1, 1);
  let throttle = 1;
  if (curv > 0.5 && k.v > k.cruise * 0.86) throttle = 0.55;
  if (k.item === 'banana' && Math.random() < dt * 0.12) dropBanana(k);
  if (k.nitro > 0 && curv < 0.28 && Math.random() < dt * 0.18) {
    k.nitro -= 1;
    k.nitroT = Math.max(k.nitroT, 1.05);
    k.v += 6;
  }
  return { throttle, brake: 0, steer, drift: Math.abs(steer) > 0.55 && k.v > 15 && curv > 0.25 };
}

function updateCountdown(dt) {
  const prev = state.ct;
  state.ct += dt;
  if (prev < 0.05 && state.ct >= 0.05) beep(494, 0.13, 0.055);
  if (prev < T_READY && state.ct >= T_READY) beep(494, 0.13, 0.055);
  if (state.ct >= T_READY + T_SET) startRace();
  for (const k of [player, ...ais]) placeKart(k);
}
function startRace() {
  if (state.phase === 'race') return;
  state.phase = 'race';
  state.losT = 0.92;
  state.musicShow = 6.6;
  state.raceT = 0;
  state.flyT = 0;
  beep(880, 0.3, 0.075);
  if (audio) startMusicLoop();
}
function updateRace(dt) {
  state.raceT += dt;
  state.losT = Math.max(0, state.losT - dt);
  state.musicShow = Math.max(0, state.musicShow - dt);
  state.lapT = Math.max(0, state.lapT - dt);
  const alongV = player.v * Math.cos(player.heading);
  if (!player.finished && alongV < -3.2) {
    if (state.wrongT <= 0) beep(150, 0.16, 0.045);
    state.wrongT = 0.35;
  } else state.wrongT = Math.max(0, state.wrongT - dt);

  if (edge('Space') && !player.finished) {
    if (player.item === 'banana') dropBanana(player);
    if (!player.air) {
      player.air = true;
      player.vy = 6.2;
      player.y += 0.1;
      player.airT = 0;
    }
  }
  if ((edge('KeyN') || edge('KeyF')) && player.nitro > 0 && !player.finished) {
    player.nitro -= 1;
    player.nitroT = Math.max(player.nitroT, 1.25);
    player.v += 8;
    boostSfx(0.85);
  }
  if (AUTO && player.nitro > 0 && Math.random() < dt * 0.3) {
    player.nitro -= 1;
    player.nitroT = 1.15;
    player.v += 7;
  }
  stepKart(player, readPlayerInput(), dt);
  for (const a of ais) stepKart(a, aiInput(a, dt), dt);
  collideKarts();
  for (const k of [player, ...ais]) placeKart(k);
  for (const k of [player, ...ais]) checkPickups(k);
  updateRanks();
}
function finishRace() {
  if (state.phase === 'finish') return;
  state.phase = 'finish';
  state.finalTime = state.raceT;
  state.finishedPos = player.rank;
  fanfare();
  spawnConfetti();
}
function resetRace() {
  state.phase = 'countdown';
  state.ct = 0;
  state.losT = 0;
  state.raceT = 0;
  state.musicShow = 0;
  state.wrongT = 0;
  state.lapT = 0;
  state.flyT = 0;
  state.finalTime = 0;
  state.finishedPos = 1;
  camReady = false;
  resetKart(player);
  for (const a of ais) resetKart(a);
  resetItems();
  for (const s of skids) { s.life = 0; s.mesh.visible = false; }
  clearConfetti();
  updateRanks();
}

function updateBird(dt) {
  const flap = Math.sin(state.time * 7.2);
  bird.wingL.rotation.z = 0.12 + flap * 0.42;
  bird.wingR.rotation.z = -0.12 - flap * 0.42;
  if (state.phase === 'countdown') {
    const ready = state.ct < T_READY;
    const col = ready ? 0xff1c14 : 0xffb000;
    lanternMat.color.setHex(col);
    lanternMat.emissive.setHex(col);
    lanternLight.color.setHex(col);
    lanternLight.intensity = 4.2;
    bird.visible = true;
    bird.position.copy(birdHome);
    bird.position.y += Math.sin(state.time * 2.2) * 0.28;
    const q = queryInto(16, tmpQ2);
    bird.up.set(0, 1, 0);
    _v3.copy(bird.position).add(q.tangent);
    bird.lookAt(_v3);
    bird.rotateX(0.45);
  } else if (state.flyT < 2.8) {
    state.flyT += dt;
    lanternMat.color.setHex(0x44ff66);
    lanternMat.emissive.setHex(0x33ee55);
    lanternLight.color.setHex(0x66ff88);
    lanternLight.intensity = Math.max(0, 3.2 - state.flyT * 1.5);
    const q = queryInto(16, tmpQ2);
    bird.position.copy(birdHome);
    bird.position.addScaledVector(q.tangent, state.flyT * 24);
    bird.position.y += state.flyT * 6.5;
    bird.visible = state.flyT < 2.5;
  } else {
    bird.visible = false;
    lanternLight.intensity = 0;
  }
  if (bird.visible) bird.lantern.getWorldPosition(lanternLight.position);
}

function updateCamera(dt) {
  const q = player.q;
  const fwd = _v1.copy(q.tangent);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-8) fwd.set(0, 0, 1);
  fwd.normalize();
  fwd.applyAxisAngle(UP, player.heading * 0.4);
  const desired = _v2.copy(player.pos).addScaledVector(fwd, -CAM_BACK);
  desired.y = player.y + CAM_UP + (player.air ? 0.6 : 0);
  const look = _v3.copy(player.pos).addScaledVector(fwd, LOOK_AHEAD);
  look.y = player.y + 1.2;
  if (!camReady) {
    camPos.copy(desired);
    camLook.copy(look);
    camReady = true;
  } else {
    camPos.lerp(desired, 1 - Math.exp(-4.4 * dt));
    camLook.lerp(look, 1 - Math.exp(-6.5 * dt));
  }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
}
function updateSun() {
  sun.position.copy(player.pos).add(sunOff);
  sun.target.position.copy(player.pos);
}

function fmtTime(t) {
  if (t < 0) t = 0;
  const ms = Math.floor((t % 1) * 1000);
  const sec = Math.floor(t) % 60;
  const min = Math.floor(t / 60);
  const p = (n, l) => String(n).padStart(l, '0');
  return p(min, 2) + ':' + p(sec, 2) + '.' + p(ms, 3);
}
function centerMessage() {
  if (state.phase === 'countdown') {
    return { text: state.ct < T_READY ? 'Auf die Plätze!' : 'Fertig?', bad: false };
  }
  if (state.losT > 0) return { text: 'Los!', bad: false };
  if (state.phase === 'race' && state.wrongT > 0) return { text: 'Falsche Richtung!', bad: true };
  if (state.phase === 'race' && state.lapT > 0) return { text: 'Runde ' + player.lap, bad: false };
  return { text: '', bad: false };
}
function drawMapBase() {
  const c = document.createElement('canvas');
  c.width = hud.map.width;
  c.height = hud.map.height;
  const ctx = c.getContext('2d');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  samples.forEach((s, i) => {
    const [x, y] = project(s.p.x, s.p.z);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  mapBase = c;
}
function project(x, z) {
  const m = hud.proj;
  const u = (x - m.minX) / (m.maxX - m.minX || 1);
  const v = (z - m.minZ) / (m.maxZ - m.minZ || 1);
  return [m.pad + u * (m.W - m.pad * 2), m.H - m.pad - v * (m.H - m.pad * 2)];
}
function drawMinimap() {
  const ctx = hud.mapCtx;
  const w = hud.map.width;
  const h = hud.map.height;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(mapBase, 0, 0);
  const s0 = project(samples[0].p.x, samples[0].p.z);
  ctx.fillStyle = '#ff2d2d';
  ctx.beginPath();
  ctx.arc(s0[0], s0[1], 5.5, 0, Math.PI * 2);
  ctx.fill();
  for (const a of ais) {
    const p = project(a.pos.x, a.pos.z);
    ctx.fillStyle = a.hex;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p[0], p[1], 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const pp = project(player.pos.x, player.pos.z);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(pp[0], pp[1], 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff4ea8';
  ctx.beginPath();
  ctx.arc(pp[0], pp[1], 3.4, 0, Math.PI * 2);
  ctx.fill();
}
function gaugeColor(t) {
  const y = [255, 225, 60];
  const o = [255, 140, 20];
  const r = [255, 36, 24];
  const a = t < 0.5 ? y : o;
  const b = t < 0.5 ? o : r;
  const u = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
  const mix = a.map((c, i) => Math.round(c + (b[i] - c) * u));
  return 'rgb(' + mix.join(',') + ')';
}
function drawSpeedo() {
  const ctx = hud.speedCtx;
  const w = hud.speed.width;
  const h = hud.speed.height;
  ctx.clearRect(0, 0, w, h);
  const cx = w * 0.56;
  const cy = h * 0.52;
  const rad = w * 0.34;
  const A0 = 120 * Math.PI / 180;
  const A1 = 300 * Math.PI / 180;
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(20,16,12,0.72)';
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, A0, A1, false);
  ctx.stroke();
  const sp = clamp(Math.max(0, player.v) / GAUGE_MAX, 0, 1);
  const SEG = 13;
  ctx.lineWidth = 18;
  for (let i = 0; i < SEG; i++) {
    const t0 = i / SEG;
    if (t0 >= sp) break;
    const t1 = Math.min((i + 1) / SEG - 0.012, sp);
    if (t1 <= t0) continue;
    ctx.strokeStyle = gaugeColor((t0 + t1) * 0.5);
    ctx.beginPath();
    ctx.arc(cx, cy, rad, A0 + (A1 - A0) * t0, A0 + (A1 - A0) * t1, false);
    ctx.stroke();
  }
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 86px Arial Black, Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.rank || 1), cx + 6, cy + 2);
  ctx.shadowBlur = 0;
  const n = player.nitro | 0;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = '#3aa0ff';
    const x = cx - (n * 16) / 2 + i * 16;
    roundRect(ctx, x, cy + 46, 12, 12, 2);
  }
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.fill();
}
function drawArrow(ang, bad) {
  const ctx = hud.arrowCtx;
  const w = hud.arrow.width;
  const h = hud.arrow.height;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2 + Math.sin(state.time * 3) * 3);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, -82);
  ctx.lineTo(58, -18);
  ctx.lineTo(24, -18);
  ctx.lineTo(58, 36);
  ctx.lineTo(0, -8);
  ctx.lineTo(-58, 36);
  ctx.lineTo(-24, -18);
  ctx.lineTo(-58, -18);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -78, 0, 70);
  if (bad) {
    g.addColorStop(0, '#ff2a2a');
    g.addColorStop(1, '#ff8844');
  } else {
    g.addColorStop(0, '#ff4e12');
    g.addColorStop(0.45, '#ffb000');
    g.addColorStop(1, '#ffe14a');
  }
  ctx.fillStyle = g;
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.fill();
  ctx.restore();
}
function drawItemIcon() {
  const c = hud.itemcv;
  const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  if (player.item !== 'banana') return;
  g.strokeStyle = '#ffe14a';
  g.lineWidth = 10;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(48, 52, 26, 0.3, Math.PI * 1.25, false);
  g.stroke();
  g.fillStyle = '#c8962a';
  g.beginPath();
  g.ellipse(30, 28, 6, 4, -0.6, 0, Math.PI * 2);
  g.fill();
}
function setupHUD() {
  hud.fps = document.getElementById('fps');
  hud.timer = document.getElementById('timer');
  hud.rank = document.getElementById('rankline');
  hud.pos = document.getElementById('pos');
  hud.lap = document.getElementById('lap');
  hud.center = document.getElementById('centerMsg');
  hud.music = document.getElementById('music');
  hud.item = document.getElementById('item');
  hud.itemcv = document.getElementById('itemcv');
  hud.hint = document.getElementById('hint');
  hud.finish = document.getElementById('finish');
  hud.finishPos = document.getElementById('finishPos');
  hud.finishTime = document.getElementById('finishTime');
  hud.map = document.getElementById('minimap');
  hud.mapCtx = hud.map.getContext('2d');
  hud.speed = document.getElementById('speedo');
  hud.speedCtx = hud.speed.getContext('2d');
  hud.arrow = document.getElementById('arrow');
  hud.arrowCtx = hud.arrow.getContext('2d');
  const port = document.getElementById('portrait');
  const pg = port.getContext('2d');
  pg.clearRect(0, 0, 92, 92);
  pg.beginPath();
  pg.arc(46, 46, 44, 0, Math.PI * 2);
  pg.fillStyle = '#5c3d78';
  pg.fill();
  pg.beginPath();
  pg.arc(46, 50, 34, 0, Math.PI * 2);
  pg.fillStyle = '#f3b0c6';
  pg.fill();
  pg.fillStyle = '#fff';
  pg.beginPath(); pg.ellipse(34, 42, 9, 11, 0, 0, 7); pg.fill();
  pg.beginPath(); pg.ellipse(58, 42, 9, 11, 0, 0, 7); pg.fill();
  pg.fillStyle = '#222';
  pg.beginPath(); pg.arc(36, 44, 3.2, 0, 7); pg.fill();
  pg.beginPath(); pg.arc(60, 44, 3.2, 0, 7); pg.fill();
  pg.fillStyle = '#ff8a1e';
  pg.beginPath();
  pg.moveTo(46, 50);
  pg.lineTo(58, 64);
  pg.lineTo(34, 64);
  pg.fill();
  const flag = document.getElementById('flagc');
  const fg = flag.getContext('2d');
  fg.fillStyle = '#eee';
  fg.fillRect(8, 6, 6, 60);
  const fw = 64, fh = 40;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 5; x++) {
      fg.fillStyle = (x + y) % 2 ? '#111' : '#fff';
      fg.fillRect(16 + x * (fw / 5), 8 + y * (fh / 4), fw / 5 + 0.5, fh / 4 + 0.5);
    }
  }
  const note = document.getElementById('notecv');
  const ng = note.getContext('2d');
  ng.fillStyle = '#ff9a14';
  ng.beginPath();
  ng.ellipse(28, 62, 16, 12, -0.5, 0, Math.PI * 2);
  ng.fill();
  ng.fillRect(40, 14, 6, 50);
  ng.beginPath();
  ng.moveTo(46, 14);
  ng.quadraticCurveTo(70, 22, 62, 36);
  ng.lineTo(46, 30);
  ng.fill();
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const s of samples) {
    minX = Math.min(minX, s.p.x); maxX = Math.max(maxX, s.p.x);
    minZ = Math.min(minZ, s.p.z); maxZ = Math.max(maxZ, s.p.z);
  }
  hud.proj = { minX, maxX, minZ, maxZ, W: hud.map.width, H: hud.map.height, pad: 22 };
  drawMapBase();
}
function updateHUD(tris) {
  const dtFrame = state.frameDt || 0.016;
  const raw = 1 / Math.max(0.001, dtFrame);
  fpsBuf.push(raw);
  if (fpsBuf.length > 40) fpsBuf.shift();
  const ready = fpsBuf.length >= 8;
  const cur = Math.round(fpsBuf[fpsBuf.length - 1]);
  let sum = 0;
  let mx = 0;
  for (const v of fpsBuf) { sum += v; if (v > mx) mx = v; }
  const avg = Math.round(sum / fpsBuf.length);
  const ktris = Math.round((tris || 0) / 1000);
  hud.fps.textContent = 'FPS: ' + (ready ? cur : '-') + '/' + (ready ? avg : '-') + '/' + (ready ? Math.round(mx) : '-')
    + ' – ' + ktris + ' Tsd. Dreiecke, Ping: 0 ms';
  const showRace = state.phase === 'race' || state.phase === 'finish';
  hud.timer.classList.toggle('hud-off', !showRace);
  hud.rank.classList.toggle('hud-off', !showRace);
  hud.speed.classList.toggle('hud-off', !showRace);
  hud.arrow.classList.toggle('hud-off', state.phase !== 'race');
  const shownT = state.phase === 'finish' ? state.finalTime : state.raceT;
  hud.timer.textContent = fmtTime(shownT);
  hud.pos.textContent = String(state.phase === 'finish' ? state.finishedPos : player.rank);
  hud.lap.textContent = String(Math.min(LAPS, player.lap));
  const msg = centerMessage();
  hud.center.textContent = msg.text;
  hud.center.classList.toggle('off', !msg.text);
  hud.center.classList.toggle('bad', !!msg.bad);
  hud.music.classList.toggle('off', !(state.musicShow > 0));
  hud.item.classList.toggle('off', player.item !== 'banana');
  if (player.item === 'banana') drawItemIcon();
  const showHint = state.phase === 'race' && state.musicShow <= 0 && state.raceT < 16;
  hud.hint.style.opacity = showHint ? '0.92' : '0';
  hud.finish.classList.toggle('off', state.phase !== 'finish');
  if (state.phase === 'finish') {
    hud.finishPos.textContent = state.finishedPos + '. Platz';
    hud.finishTime.textContent = fmtTime(state.finalTime);
  }
  drawMinimap();
  if (showRace) drawSpeedo();
  if (state.phase === 'race') {
    const ahead = queryInto(player.s + 26, tmpQ2);
    const camDir = _v1.set(0, 0, 0);
    camera.getWorldDirection(camDir);
    camDir.y = 0;
    if (camDir.lengthSq() < 1e-6) camDir.set(0, 0, 1);
    camDir.normalize();
    const to = _v2.copy(ahead.p).sub(player.pos);
    to.y = 0;
    if (to.lengthSq() < 1e-6) to.set(0, 0, 1);
    to.normalize();
    const crossY = camDir.z * to.x - camDir.x * to.z;
    const dot = camDir.x * to.x + camDir.z * to.z;
    let ang = Math.atan2(crossY, dot);
    const bad = player.v * Math.cos(player.heading) < -3;
    if (bad) ang += Math.PI;
    drawArrow(ang, bad);
  }
}

function update(dt) {
  state.time += dt;
  state.bumpT = Math.max(0, state.bumpT - dt);
  if (edge('KeyR')) {
    if (state.phase === 'finish') { resetRace(); syncPrev(); return; }
    if (state.phase === 'race') rescue(player);
  }
  if (state.phase === 'countdown') updateCountdown(dt);
  else if (state.phase === 'race') updateRace(dt);
  else {
    state.losT = 0;
    for (const a of ais) if (!a.finished) stepKart(a, aiInput(a, dt), dt);
    placeKart(player);
    updateConfetti(dt);
  }
  updateItems(dt);
  updateBird(dt);
  updateSkids(dt);
  updateDust(dt);
  if (state.phase === 'race') updateConfetti(dt);
  updateCamera(dt);
  updateSun();
  updateEngine();
  syncPrev();
}

function tick(now) {
  let dt = (now - state.last) / 1000;
  state.last = now;
  if (!(dt > 0)) dt = 0.016;
  state.frameDt = dt;
  if (dt > 0.05) dt = 0.05;
  update(dt);
  renderer.render(scene, camera);
  updateHUD(renderer.info.render.triangles);
}

function fit() {
  const s = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  document.getElementById('stage').style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function boot() {
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x9ed0f2, 110, 460);
  scene.background = new THREE.Color(0x7ec4ee);
  camera = new THREE.PerspectiveCamera(56, window.innerWidth / Math.max(1, window.innerHeight), 0.12, 2400);
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'view';
  document.body.insertBefore(renderer.domElement, document.body.firstChild);

  scene.add(new THREE.HemisphereLight(0xc5e6ff, 0x6a8a3c, 0.72));
  scene.add(new THREE.AmbientLight(0xffffff, 0.16));
  sun = new THREE.DirectionalLight(0xfff2d4, 2.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 8;
  sun.shadow.camera.far = 170;
  sun.shadow.camera.left = -42;
  sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.035;
  sunOff = new THREE.Vector3(42, 68, 24);
  sun.target = new THREE.Object3D();
  scene.add(sun);
  scene.add(sun.target);
  sun.target.position.set(0, 0, 20);
  sun.position.copy(sunOff);

  tmpQ = makeQ();
  tmpQ2 = makeQ();
  state = {
    phase: 'countdown', ct: 0, losT: 0, raceT: 0, musicShow: 0, wrongT: 0, lapT: 0,
    time: 0, flyT: 0, bumpT: 0, finalTime: 0, finishedPos: 1, last: performance.now(), frameDt: 0.016,
  };
  if (QS.has('skip')) state.ct = T_READY + T_SET - 0.04;

  const tex = makeTextures();
  hud.qMap = tex.qMap;
  hud.wingMap = tex.wingMap;
  buildTrack();
  buildRoad(tex);
  buildScenery(tex);
  setupHUD();
  buildItems();

  player = newKart({
    isPlayer: true, s: -8, u: 0, cruise: 28, color: 0x2a45d0, plate: 'pidgin', driver: 0xf0a0bc,
  });
  const aiSpec = [
    { s: -26, u: -2.3, cruise: 25.4, color: 0xd32626, plate: 'tux', driver: 0x222222, phase: 0.4 },
    { s: -26.6, u: 2.3, cruise: 24.8, color: 0x2f9e3a, plate: 'gnu', driver: 0x8a5a2a, phase: 1.3 },
    { s: -34, u: -2.1, cruise: 24.2, color: 0xe0a010, plate: 'sara', driver: 0xf2c4a0, phase: 2.2 },
    { s: -34.6, u: 2.1, cruise: 23.7, color: 0xe06a12, plate: 'adium', driver: 0x333333, phase: 3.1 },
    { s: -42, u: 0.2, cruise: 23.2, color: 0xd5d8e4, plate: 'wilber', driver: 0x666688, phase: 4.2 },
  ];
  ais = aiSpec.map((s) => newKart(s));

  bird = makeBird();
  const bq = queryInto(14, tmpQ);
  birdHome.copy(bq.p);
  birdHome.y = bq.y + 6.8;
  for (const k of [player, ...ais]) placeKart(k);
  updateRanks();
  updateBird(0);
  updateCamera(0.016);
  updateSun();

  const flare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex.sunTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    toneMapped: false, opacity: 0.9,
  }));
  flare.scale.set(80, 80, 1);
  flare.position.copy(sunOff).multiplyScalar(8);
  scene.add(flare);

  window.addEventListener('resize', fit);
  fit();
  renderer.render(scene, camera);
  updateHUD(renderer.info.render.triangles);
  renderer.setAnimationLoop(tick);
  document.body.focus();
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    return;
  }
  keys.add(e.code);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  ensureAudio();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

boot();
