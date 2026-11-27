// =====================================================================================
// VALLEY RALLY — procedural 3D kart racer (Three.js ES module, no external assets)
// Reverse-engineered from task/reference.mp4: a third-person kart racer through an
// autumn alpine valley — dirt road, forest, mountains, river causeway with rail line,
// windmill & village, banana-peel hazards, nitro pickups, lap timer / position HUD,
// minimap, speed gauge, waypoint arrow, "Auf die Plätze! / Fertig? / Los!" countdown.
// =====================================================================================
import * as THREE from '../../_shared/three.module.js';

// -------------------------------------------------------------------------------------
// Small math / canvas helpers
// -------------------------------------------------------------------------------------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const choice = (arr) => arr[(Math.random() * arr.length) | 0];
function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// -------------------------------------------------------------------------------------
// Procedural canvas textures
// -------------------------------------------------------------------------------------
function noise2D(ctx, w, h, baseColor, variance, cell) {
  const img = ctx.createImageData(w, h);
  const [br, bg, bb] = baseColor;
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * variance;
    img.data[i] = clamp(br + n, 0, 255);
    img.data[i + 1] = clamp(bg + n, 0, 255);
    img.data[i + 2] = clamp(bb + n, 0, 255);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

function makeDirtRoadTexture() {
  const w = 256, h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(0, 0, w, h);
  noise2D(ctx, w, h, [120, 76, 42], 34, 1);
  // tire track darker bands
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#3f2311';
  ctx.fillRect(w * 0.22, 0, w * 0.14, h);
  ctx.fillRect(w * 0.64, 0, w * 0.14, h);
  ctx.globalAlpha = 1;
  // scattered pebbles / leaves
  for (let i = 0; i < 260; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(60,35,15,0.5)' : 'rgba(180,140,70,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, rand(1, 3), rand(1, 2.4), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // soft edge darkening
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(20,10,5,0.55)');
  grad.addColorStop(0.08, 'rgba(0,0,0,0)');
  grad.addColorStop(0.92, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(20,10,5,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeCheckerTexture() {
  const n = 8, cell = 32;
  const c = makeCanvas(n * cell, cell);
  const ctx = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#101010' : '#f4f4f4';
    ctx.fillRect(i * cell, 0, cell, cell);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGrassTexture() {
  const w = 128, h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3f7d2e';
  ctx.fillRect(0, 0, w, h);
  noise2D(ctx, w, h, [66, 128, 48], 30, 1);
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 400; i++) {
    ctx.strokeStyle = Math.random() < 0.5 ? '#2e5e20' : '#5da144';
    ctx.lineWidth = 1;
    const x = Math.random() * w, y = Math.random() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rand(-2, 2), y - rand(2, 5));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeBarkTexture() {
  const w = 32, h = 64;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(30,18,10,${rand(0.2, 0.5)})`;
    ctx.beginPath();
    const x = Math.random() * w;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + rand(-4, 4), h);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeMountainTexture() {
  const w = 64, h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#f4f7fb');
  grad.addColorStop(0.22, '#dfe6ee');
  grad.addColorStop(0.42, '#8a8f78');
  grad.addColorStop(0.7, '#6b7a4e');
  grad.addColorStop(1, '#4f6138');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  noise2D(ctx, w, h, [0, 0, 0], 10, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeWaterTexture() {
  const w = 128, h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1c5a8a';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${rand(0.05, 0.25)})`;
    ctx.lineWidth = rand(1, 2);
    const y = Math.random() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + rand(-6, 6), w * 0.7, y + rand(-6, 6), w, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeSkyTexture() {
  const w = 16, h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1259b8');
  grad.addColorStop(0.35, '#3f8bdb');
  grad.addColorStop(0.62, '#aee0f5');
  grad.addColorStop(0.82, '#eaf6ff');
  grad.addColorStop(1, '#fff7e8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeGlowTexture() {
  const s = 128;
  const c = makeCanvas(s, s);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

function makeHalfTimberTexture() {
  const w = 128, h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe6d2';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#3d2a1a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);
  ctx.beginPath();
  ctx.moveTo(4, 4); ctx.lineTo(w - 4, h - 4);
  ctx.moveTo(w - 4, 4); ctx.lineTo(4, h - 4);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

// -------------------------------------------------------------------------------------
// Renderer / Scene / Camera
// -------------------------------------------------------------------------------------
const canvas = document.getElementById('gameCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const FOG_FAR = 420;
scene.fog = new THREE.Fog(0xbcd8e8, 90, FOG_FAR);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 900);
camera.position.set(0, 8, -14);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// -------------------------------------------------------------------------------------
// Sky dome + sun
// -------------------------------------------------------------------------------------
{
  const skyGeo = new THREE.SphereGeometry(500, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: makeSkyTexture(), side: THREE.BackSide, fog: false });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);
}
const sunLight = new THREE.DirectionalLight(0xfff3d8, 2.4);
sunLight.position.set(-120, 160, -90);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -90;
sunLight.shadow.camera.right = 90;
sunLight.shadow.camera.top = 90;
sunLight.shadow.camera.bottom = -90;
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 420;
sunLight.shadow.bias = -0.0015;
scene.add(sunLight);
scene.add(sunLight.target);

const hemi = new THREE.HemisphereLight(0xbfe0ff, 0x4a3a24, 1.15);
scene.add(hemi);
const fillLight = new THREE.AmbientLight(0xfff2da, 0.55);
scene.add(fillLight);
// soft fill directional light opposite the sun so unlit faces never go pure black
const fillSun = new THREE.DirectionalLight(0xaecbe8, 0.55);
fillSun.position.set(120, 90, 90);
scene.add(fillSun);

// sun glow sprite (fake lens glow / bloom)
const glowTex = makeGlowTexture();
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff3c0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
sunSprite.scale.set(140, 140, 1);
sunSprite.position.copy(sunLight.position).multiplyScalar(2.1);
scene.add(sunSprite);

// -------------------------------------------------------------------------------------
// Track definition (closed loop spline through the valley)
// -------------------------------------------------------------------------------------
const TRACK_CONTROL_POINTS = [
  [0, 0, 0], [6, 0, 42], [-6, 0, 82], [6, 0, 122], [36, 0, 150],
  [82, 0, 160], [128, 0, 150], [162, 0, 118], [184, 0, 78],
  [190, 0, 30], [190, 0, -20], [190, 0, -64], [160, 0, -102],
  [108, 0, -116], [54, 0, -104], [18, 0, -72], [-6, 0, -34],
].map(p => new THREE.Vector3(p[0], p[1], p[2]));

const trackCurve = new THREE.CatmullRomCurve3(TRACK_CONTROL_POINTS, true, 'catmullrom', 0.5);
const TRACK_LENGTH = trackCurve.getLength();
const SPACED_N = 600;
const spacedPoints = trackCurve.getSpacedPoints(SPACED_N); // SPACED_N+1 pts, index0 === indexN
const spacedTangents = spacedPoints.map((p, i) => {
  const a = spacedPoints[(i - 1 + SPACED_N) % SPACED_N];
  const b = spacedPoints[(i + 1) % SPACED_N];
  return b.clone().sub(a).normalize();
});

const ROAD_HALF_WIDTH = 6.2;
const GRASS_SOFT_LIMIT = ROAD_HALF_WIDTH + 1.0;   // beyond -> grass drag
const GRASS_HARD_LIMIT = ROAD_HALF_WIDTH + 15.0;  // beyond -> hard wall

// Build road ribbon mesh
function buildRoadMesh() {
  const segs = 400;
  const pts = trackCurve.getSpacedPoints(segs);
  const positions = [], uvs = [], indices = [], normals = [];
  const up = new THREE.Vector3(0, 1, 0);
  let vAcc = 0;
  for (let i = 0; i <= segs; i++) {
    const p = pts[i % segs];
    const pNext = pts[(i + 1) % segs];
    const pPrev = pts[(i - 1 + segs) % segs];
    const tangent = pNext.clone().sub(pPrev).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const left = p.clone().addScaledVector(right, -ROAD_HALF_WIDTH);
    const rightP = p.clone().addScaledVector(right, ROAD_HALF_WIDTH);
    positions.push(left.x, left.y + 0.02, left.z, rightP.x, rightP.y + 0.02, rightP.z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, vAcc, 1, vAcc);
    vAcc += p.distanceTo(pPrev) / 8;
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const tex = makeDirtRoadTexture();
  tex.repeat.set(1, 1);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0.02 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
scene.add(buildRoadMesh());

// Road edge strips (lighter dirt shoulder) for visual polish
function buildShoulder(offsetSign) {
  const segs = 300;
  const pts = trackCurve.getSpacedPoints(segs);
  const positions = [], uvs = [], indices = [];
  const up = new THREE.Vector3(0, 1, 0);
  const w0 = ROAD_HALF_WIDTH * offsetSign, w1 = (ROAD_HALF_WIDTH + 1.6) * offsetSign;
  for (let i = 0; i <= segs; i++) {
    const p = pts[i % segs];
    const pNext = pts[(i + 1) % segs];
    const pPrev = pts[(i - 1 + segs) % segs];
    const tangent = pNext.clone().sub(pPrev).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    const inner = p.clone().addScaledVector(right, w0);
    const outer = p.clone().addScaledVector(right, w1);
    positions.push(inner.x, inner.y + 0.01, inner.z, outer.x, outer.y - 0.05, outer.z);
    uvs.push(0, i * 0.3, 1, i * 0.3);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  geo.setIndex(indices);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a6a3f, roughness: 1 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
scene.add(buildShoulder(1));
scene.add(buildShoulder(-1));

// Ground plane (grass, huge, beneath everything)
{
  const geo = new THREE.PlaneGeometry(1400, 1400, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const tex = makeGrassTexture();
  tex.repeat.set(140, 140);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  const ground = new THREE.Mesh(geo, mat);
  ground.position.y = -0.1;
  ground.position.set(90, -0.1, 20);
  ground.receiveShadow = true;
  scene.add(ground);
}

// Checkered start/finish overlay at index 0
{
  const p = spacedPoints[0];
  const tangent = spacedTangents[0];
  const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
  const geo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 5);
  const tex = makeCheckerTexture();
  tex.repeat.set(4, 1);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  const angle = Math.atan2(tangent.x, tangent.z);
  mesh.rotation.z = -angle;
  mesh.position.set(p.x, 0.03, p.z);
  scene.add(mesh);

  // start banner arch
  const archMat = new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 0.6 });
  const poleGeo = new THREE.CylinderGeometry(0.35, 0.35, 9, 8);
  const poleL = new THREE.Mesh(poleGeo, archMat);
  const poleR = new THREE.Mesh(poleGeo, archMat);
  poleL.position.set(p.x + right.x * ROAD_HALF_WIDTH * 1.3, 4.5, p.z + right.z * ROAD_HALF_WIDTH * 1.3);
  poleR.position.set(p.x - right.x * ROAD_HALF_WIDTH * 1.3, 4.5, p.z - right.z * ROAD_HALF_WIDTH * 1.3);
  poleL.castShadow = poleR.castShadow = true;
  scene.add(poleL, poleR);
  const barGeo = new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2.7, 1.1, 0.5);
  const barMat = new THREE.MeshStandardMaterial({ map: makeCheckerTexture(), roughness: 0.8 });
  const bar = new THREE.Mesh(barGeo, barMat);
  bar.position.set(p.x, 9, p.z);
  bar.rotation.y = angle;
  bar.castShadow = true;
  scene.add(bar);
}

// Traffic light pole near start
const trafficLight = (() => {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 5.4, 8), new THREE.MeshStandardMaterial({ color: 0x222222 }));
  pole.position.y = 2.7;
  group.add(pole);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 0.9), new THREE.MeshStandardMaterial({ color: 0x151515 }));
  housing.position.y = 5.6;
  group.add(housing);
  const lampGeo = new THREE.SphereGeometry(0.32, 12, 12);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff2200, emissiveIntensity: 1.6 });
  const lamp = new THREE.Mesh(lampGeo, lampMat);
  lamp.position.set(0, 5.6, 0.5);
  group.add(lamp);
  const p0 = spacedPoints[8];
  group.position.set(p0.x - 4, 0, p0.z + 2);
  scene.add(group);
  return { group, lamp, mat: lampMat };
})();

// Decorative low-poly bird near the start banner (flapping wings, slow circular drift)
const bird = (() => {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2b2470, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.6, 8), bodyMat);
  body.rotation.x = Math.PI / 2;
  group.add(body);
  const wingGeo = new THREE.ConeGeometry(0.15, 2.0, 4);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x4133a6, roughness: 0.5, side: THREE.DoubleSide });
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.scale.set(2.4, 1, 0.25);
  wingL.rotation.z = Math.PI / 2;
  wingL.position.set(-1.0, 0, 0);
  const wingR = wingL.clone();
  wingR.position.set(1.0, 0, 0);
  group.add(wingL, wingR);
  group.userData = { wingL, wingR };
  const p0 = spacedPoints[5];
  group.position.set(p0.x, 10, p0.z);
  group.scale.setScalar(1.3);
  scene.add(group);
  return group;
})();

// -------------------------------------------------------------------------------------
// Trees (instanced), mountains, water, bridge, windmill, village, rails & train
// -------------------------------------------------------------------------------------
function sampleAtS(s) {
  const t = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const idx = Math.floor((t / TRACK_LENGTH) * SPACED_N);
  return { p: spacedPoints[idx], tangent: spacedTangents[idx], idx };
}

// --- trees: instanced trunk + foliage, pine + autumn variants
const pineTrunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.2, 6);
const pineFoliageGeo = new THREE.ConeGeometry(1.5, 3.6, 8);
const autTrunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2.0, 6);
const autFoliageGeo = new THREE.IcosahedronGeometry(1.35, 0);

const barkTex = makeBarkTexture();
const trunkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 1 });
const pineFoliageMat = new THREE.MeshStandardMaterial({ color: 0x245a2e, roughness: 0.9, flatShading: true });
const autColors = [0xd96b1f, 0xe8a23a, 0xc93f2c, 0xe3c13a];

// Autumn-tree builder: separate instanced passes per foliage color, with a matching
// trunk pass, so trunk/foliage instance counts always stay in parity.
function buildAutumnTrees() {
  const COUNT = 260;
  const trunks = new THREE.InstancedMesh(autTrunkGeo, trunkMat, COUNT);
  const colorMats = autColors.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }));
  const foliageByColor = colorMats.map(m => []);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  const placements = [];
  for (let i = 0; i < 420 && n < COUNT; i++) {
    const s = (i / 420) * TRACK_LENGTH + rand(-3, 3);
    const { p, tangent } = sampleAtS(s);
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    if (Math.random() < 0.55) continue; // leave room for pine field
    const side = Math.random() < 0.5 ? -1 : 1;
    const dist = rand(GRASS_HARD_LIMIT - 4, GRASS_HARD_LIMIT + 28);
    const pos = p.clone().addScaledVector(right, side * dist);
    pos.y = 0;
    placements.push({ pos, scl: rand(0.8, 1.6), rot: Math.random() * Math.PI * 2, colorIdx: (Math.random() * colorMats.length) | 0 });
    n++;
  }
  trunks.count = placements.length;
  const foliageMesh = colorMats.map(m => new THREE.InstancedMesh(autFoliageGeo, m, placements.length));
  const perColorCounter = colorMats.map(() => 0);
  placements.forEach((pl, i) => {
    dummy.position.set(pl.pos.x, 1.0 * pl.scl, pl.pos.z);
    dummy.rotation.set(0, pl.rot, 0);
    dummy.scale.setScalar(pl.scl);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 2.5 * pl.scl;
    dummy.updateMatrix();
    const fm = foliageMesh[pl.colorIdx];
    fm.setMatrixAt(perColorCounter[pl.colorIdx]++, dummy.matrix);
  });
  foliageMesh.forEach((fm, i) => { fm.count = perColorCounter[i]; fm.instanceMatrix.needsUpdate = true; fm.castShadow = true; fm.receiveShadow = true; });
  trunks.instanceMatrix.needsUpdate = true;
  trunks.castShadow = true;
  const group = new THREE.Group();
  group.add(trunks, ...foliageMesh);
  return group;
}
function buildPineTrees() {
  const COUNT = 320;
  const trunks = new THREE.InstancedMesh(pineTrunkGeo, trunkMat, COUNT);
  const foliage = new THREE.InstancedMesh(pineFoliageGeo, pineFoliageMat, COUNT);
  const dummy = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  for (let i = 0; i < 480 && n < COUNT; i++) {
    const s = (i / 480) * TRACK_LENGTH + rand(-3, 3);
    const { p, tangent } = sampleAtS(s);
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    if (Math.random() < 0.45) continue;
    const side = Math.random() < 0.5 ? -1 : 1;
    const dist = rand(GRASS_HARD_LIMIT - 4, GRASS_HARD_LIMIT + 30);
    const pos = p.clone().addScaledVector(right, side * dist);
    const scl = rand(0.8, 1.7);
    const rot = Math.random() * Math.PI * 2;
    dummy.position.set(pos.x, 1.1 * scl, pos.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.setScalar(scl);
    dummy.updateMatrix();
    trunks.setMatrixAt(n, dummy.matrix);
    dummy.position.y = 2.6 * scl;
    dummy.updateMatrix();
    foliage.setMatrixAt(n, dummy.matrix);
    n++;
  }
  trunks.count = n; foliage.count = n;
  trunks.instanceMatrix.needsUpdate = true; foliage.instanceMatrix.needsUpdate = true;
  trunks.castShadow = true; foliage.castShadow = true; foliage.receiveShadow = true;
  const group = new THREE.Group();
  group.add(trunks, foliage);
  return group;
}
scene.add(buildPineTrees());
scene.add(buildAutumnTrees());

// --- mountains ring
function buildMountains() {
  const group = new THREE.Group();
  const tex = makeMountainTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1, flatShading: true, fog: true });
  const center = new THREE.Vector3(95, 0, 25);
  const N = 16;
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * Math.PI * 2 + rand(-0.12, 0.12);
    const radius = rand(310, 390);
    const height = rand(80, 140);
    const geo = new THREE.ConeGeometry(rand(55, 95), height, 7);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(center.x + Math.cos(ang) * radius, height / 2 - 6, center.z + Math.sin(ang) * radius);
    m.rotation.y = rand(0, Math.PI);
    group.add(m);
  }
  return group;
}
scene.add(buildMountains());

// --- water (causeway section, east side x~190..200, z 30..-64) with gentle shimmer via uv scroll
const waterTex = makeWaterTexture();
waterTex.repeat.set(3, 10);
const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, transparent: true, opacity: 0.9, roughness: 0.25, metalness: 0.15 });
const water = new THREE.Mesh(new THREE.PlaneGeometry(26, 120, 1, 1), waterMat);
water.rotation.x = -Math.PI / 2;
water.position.set(170, -1.4, -17);
scene.add(water);
// low wall between road and water
{
  const wallGeo = new THREE.BoxGeometry(2.4, 2.8, 122);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.9 });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.set(183, 0.2, -17);
  wall.castShadow = true; wall.receiveShadow = true;
  scene.add(wall);
}

// --- rails + simple train on the other side of causeway (x ~ 200..210)
function buildRailsAndTrain() {
  const group = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8c8c8c, metalness: 0.6, roughness: 0.4 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x3f2c1c, roughness: 1 });
  const zStart = 32, zEnd = -62, baseX = 200;
  for (let z = zStart; z > zEnd; z -= 2.4) {
    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, 0.5), sleeperMat);
    sleeper.position.set(baseX, -0.9, z);
    sleeper.receiveShadow = true;
    group.add(sleeper);
  }
  for (const dx of [-1.3, 1.3]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, zStart - zEnd), railMat);
    rail.position.set(baseX + dx, -0.72, (zStart + zEnd) / 2);
    group.add(rail);
  }
  scene.add(group);

  // train: locomotive + 2 cars, moves back and forth along the rail segment
  const train = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2d3d2a, roughness: 0.6, metalness: 0.2 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8a1f1f, roughness: 0.6 });
  function makeCar(len) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, len), bodyMat);
    body.position.y = 0.6; body.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.4, len), trimMat);
    trim.position.y = -0.4;
    g.add(body, trim);
    return g;
  }
  const loco = makeCar(5.5);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 1.4, 8), new THREE.MeshStandardMaterial({ color: 0x1a1a1a }));
  stack.position.set(0, 2.4, 1.8);
  loco.add(stack);
  loco.userData.smokeOrigin = new THREE.Vector3(0, 2.9, 1.8);
  const car1 = makeCar(5.0), car2 = makeCar(5.0);
  loco.position.z = 6; car1.position.z = -1; car2.position.z = -7;
  train.add(loco, car1, car2);
  train.position.set(baseX, 0, 10);
  scene.add(train);
  return { group: train, loco, zStart, zEnd, dir: -1, speed: 9 };
}
const trainRig = buildRailsAndTrain();

// --- bridge (decorative arch over the water, visible from the causeway)
function buildBridge() {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb9b2a1, roughness: 0.95 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(6, 0.8, 34), stoneMat);
  deck.position.set(0, 2.2, 0);
  deck.castShadow = true; deck.receiveShadow = true;
  group.add(deck);
  for (const dz of [-12, -4, 4, 12]) {
    const archGeo = new THREE.TorusGeometry(3.4, 0.6, 8, 16, Math.PI);
    const arch = new THREE.Mesh(archGeo, stoneMat);
    arch.rotation.z = Math.PI;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, 1.5, dz);
    arch.castShadow = true;
    group.add(arch);
  }
  for (const dx of [-2.9, 2.9]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.0, 34), stoneMat);
    rail.position.set(dx, 2.9, 0);
    group.add(rail);
  }
  group.position.set(155, 0, -6);
  group.rotation.y = Math.PI / 2 + 0.25;
  scene.add(group);
}
buildBridge();

// --- windmill
function buildWindmill() {
  const group = new THREE.Group();
  const towerMat = new THREE.MeshStandardMaterial({ map: makeHalfTimberTexture(), roughness: 0.9 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 9, 10), towerMat);
  tower.position.y = 4.5;
  tower.castShadow = true;
  group.add(tower);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.4, 10), new THREE.MeshStandardMaterial({ color: 0x5a3a2a }));
  roof.position.y = 10.2;
  group.add(roof);
  const hub = new THREE.Group();
  hub.position.set(0, 8.4, 2.2);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.2, 1.1), bladeMat);
    blade.position.y = 2.6;
    const pivot = new THREE.Group();
    pivot.rotation.z = (Math.PI / 2) * i;
    pivot.add(blade);
    hub.add(pivot);
  }
  group.add(hub);
  group.userData.hub = hub;
  group.position.set(214, 0, 18);
  scene.add(group);
  return group;
}
const windmill = buildWindmill();

// --- tiny half-timbered village cluster
function buildVillage() {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: makeHalfTimberTexture(), roughness: 0.9 });
  const roofColors = [0x8a3a2a, 0x6e2f22, 0x7a4a2a];
  for (let i = 0; i < 7; i++) {
    const h = new THREE.Group();
    const w = rand(3, 5), d = rand(3, 5), ht = rand(2.6, 3.6);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, ht, d), wallMat);
    body.position.y = ht / 2;
    body.castShadow = true; body.receiveShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.8, 2.0, 4), new THREE.MeshStandardMaterial({ color: choice(roofColors), roughness: 0.8 }));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = ht + 1.0;
    roof.castShadow = true;
    h.add(body, roof);
    const ang = (i / 7) * Math.PI * 2;
    h.position.set(205 + Math.cos(ang) * rand(10, 26), 0, 55 + Math.sin(ang) * rand(10, 26));
    h.rotation.y = rand(0, Math.PI * 2);
    group.add(h);
  }
  scene.add(group);
}
buildVillage();

// --- rolling background hills (purely decorative, off the drivable corridor)
function buildHills() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x4f7a3a, roughness: 1 });
  for (let i = 0; i < 18; i++) {
    const ang = Math.random() * Math.PI * 2;
    const radius = rand(140, 230);
    const geo = new THREE.SphereGeometry(rand(18, 40), 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const hill = new THREE.Mesh(geo, mat);
    hill.position.set(95 + Math.cos(ang) * radius, -4, 25 + Math.sin(ang) * radius);
    hill.scale.y = 0.5;
    hill.receiveShadow = true;
    group.add(hill);
  }
  scene.add(group);
}
buildHills();

sunLight.target.position.set(90, 0, 25);

// -------------------------------------------------------------------------------------
// Banana hazards + nitro pickups, scattered around the track
// -------------------------------------------------------------------------------------
function makeBananaMesh() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf4d035, roughness: 0.55 });
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(-0.1, 0.22, 0.05),
    new THREE.Vector3(0.3, 0.3, -0.05), new THREE.Vector3(0.62, 0.08, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 12, 0.14, 7, false);
  const tube = new THREE.Mesh(geo, mat);
  tube.castShadow = true;
  group.add(tube);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0x4a3a1a }));
  tip.position.set(-0.56, 0.02, 0);
  tip.rotation.z = Math.PI / 2.4;
  group.add(tip);
  return group;
}
function makeNitroMesh() {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x2ad0ff, emissive: 0x0d6a8f, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 10), mat);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  group.add(body);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x4fe0ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(1.6, 1.6, 1);
  group.add(glow);
  return group;
}

const bananas = [];
const nitroPickups = [];
{
  const BANANA_N = 16, NITRO_N = 10;
  for (let i = 0; i < BANANA_N; i++) {
    const s = ((i + 0.5) / BANANA_N) * TRACK_LENGTH;
    const { p, tangent } = sampleAtS(s);
    const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
    const lateral = rand(-ROAD_HALF_WIDTH * 0.65, ROAD_HALF_WIDTH * 0.65);
    const mesh = makeBananaMesh();
    mesh.position.copy(p).addScaledVector(right, lateral);
    mesh.position.y = 0.05;
    mesh.rotation.y = Math.random() * Math.PI * 2;
    scene.add(mesh);
    bananas.push({ mesh, s, active: true, respawnT: 0, baseY: 0.05 });
  }
  for (let i = 0; i < NITRO_N; i++) {
    const s = ((i + 0.22) / NITRO_N) * TRACK_LENGTH;
    const { p, tangent } = sampleAtS(s);
    const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
    const lateral = rand(-ROAD_HALF_WIDTH * 0.6, ROAD_HALF_WIDTH * 0.6);
    const mesh = makeNitroMesh();
    mesh.position.copy(p).addScaledVector(right, lateral);
    mesh.position.y = 0.75;
    scene.add(mesh);
    nitroPickups.push({ mesh, s, active: true, respawnT: 0 });
  }
}

// -------------------------------------------------------------------------------------
// Kart factory
// -------------------------------------------------------------------------------------
function createKart(bodyColor, stripeColor, finColor) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.4, metalness: 0.2 });
  const finMat = new THREE.MeshStandardMaterial({ color: finColor, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.6 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 2.6), bodyMat);
  chassis.position.y = 0.5;
  chassis.castShadow = true;
  group.add(chassis);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.3, 4), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.y = Math.PI / 4;
  nose.scale.set(1, 0.55, 1);
  nose.position.set(0, 0.5, 1.75);
  nose.castShadow = true;
  group.add(nose);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 2.5), stripeMat);
  stripe.position.set(0, 0.78, 0.1);
  group.add(stripe);

  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.7), darkMat);
  cockpit.position.set(0, 0.76, -0.2);
  cockpit.castShadow = true;
  group.add(cockpit);

  // driver
  const driver = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.4, 4, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
  torso.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), new THREE.MeshStandardMaterial({ color: 0xe8b48a, roughness: 0.6 }));
  head.position.y = 1.42;
  driver.add(torso, head);
  driver.position.set(0, 0.2, -0.15);
  driver.castShadow = true;
  group.add(driver);

  // side fins / wings (matching reference video's wing-like decorations)
  const finGeo = new THREE.BoxGeometry(0.06, 0.55, 1.3);
  const finL = new THREE.Mesh(finGeo, finMat);
  finL.position.set(-0.85, 0.55, -0.6);
  finL.rotation.z = 0.25;
  const finR = finL.clone();
  finR.position.x = 0.85;
  finR.rotation.z = -0.25;
  finL.castShadow = finR.castShadow = true;
  group.add(finL, finR);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.3), darkMat);
  spoiler.position.set(0, 1.0, -1.35);
  const spoilerArmL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.08), darkMat);
  spoilerArmL.position.set(-0.6, 0.78, -1.35);
  const spoilerArmR = spoilerArmL.clone(); spoilerArmR.position.x = 0.6;
  group.add(spoiler, spoilerArmL, spoilerArmR);

  // wheels
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.6, roughness: 0.3 });
  const wheels = {};
  const wheelPositions = {
    fl: [-0.78, 0.42, 0.95], fr: [0.78, 0.42, 0.95],
    rl: [-0.78, 0.42, -0.95], rr: [0.78, 0.42, -0.95],
  };
  for (const key in wheelPositions) {
    const wGroup = new THREE.Group();
    const wheel = new THREE.Mesh(wheelGeo, wheelMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.castShadow = true;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.36, 8), hubMat);
    hub.rotation.z = Math.PI / 2;
    wGroup.add(wheel, hub);
    wGroup.position.set(...wheelPositions[key]);
    group.add(wGroup);
    wheels[key] = wGroup;
  }

  // headlights
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xfff2a0, emissiveIntensity: 1.2 });
  const hlGeo = new THREE.SphereGeometry(0.1, 8, 8);
  const hlL = new THREE.Mesh(hlGeo, lightMat); hlL.position.set(-0.5, 0.55, 2.3);
  const hlR = hlL.clone(); hlR.position.x = 0.5;
  group.add(hlL, hlR);

  // exhaust point (for nitro flame)
  const exhaust = new THREE.Object3D();
  exhaust.position.set(0, 0.42, -1.5);
  group.add(exhaust);

  return { group, wheels, exhaust, steerParts: [wheels.fl, wheels.fr] };
}

// -------------------------------------------------------------------------------------
// Particle system
// -------------------------------------------------------------------------------------
class ParticlePool {
  constructor(maxCount, texture, blending = THREE.NormalBlending) {
    this.pool = [];
    for (let i = 0; i < maxCount; i++) {
      const mat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, blending });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);
      this.pool.push({ sprite, life: 0, maxLife: 1, vel: new THREE.Vector3(), grow: 0, spin: 0 });
    }
    this.cursor = 0;
  }
  spawn(pos, vel, color, size, life, opacity = 1, grow = 0) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.pool.length;
    p.sprite.visible = true;
    p.sprite.position.copy(pos);
    p.sprite.material.color.set(color);
    p.sprite.material.opacity = opacity;
    p.sprite.scale.set(size, size, 1);
    p.vel.copy(vel);
    p.life = life;
    p.maxLife = life;
    p.grow = grow;
    p.baseOpacity = opacity;
    p.baseSize = size;
    return p;
  }
  update(dt) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.sprite.visible = false; continue; }
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.y -= 4.0 * dt;
      const t = p.life / p.maxLife;
      p.sprite.material.opacity = p.baseOpacity * t;
      const s = p.baseSize * (1 + p.grow * (1 - t));
      p.sprite.scale.set(s, s, 1);
    }
  }
}
const dustTex = glowTex;
const dustParticles = new ParticlePool(80, dustTex);
const grassParticles = new ParticlePool(50, dustTex);
const sparkParticles = new ParticlePool(70, dustTex, THREE.AdditiveBlending);
const nitroParticles = new ParticlePool(90, dustTex, THREE.AdditiveBlending);
const smokeParticles = new ParticlePool(40, dustTex);
const impactParticles = new ParticlePool(30, dustTex, THREE.AdditiveBlending);

// -------------------------------------------------------------------------------------
// Audio engine (procedural, Web Audio API)
// -------------------------------------------------------------------------------------
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const actx = new AudioCtx();
const masterGain = actx.createGain();
masterGain.gain.value = 0.55;
masterGain.connect(actx.destination);

const musicGain = actx.createGain();
musicGain.gain.value = 0.32;
musicGain.connect(masterGain);
const sfxGain = actx.createGain();
sfxGain.gain.value = 0.8;
sfxGain.connect(masterGain);

function resumeAudio() { if (actx.state === 'suspended') actx.resume(); }
window.addEventListener('keydown', resumeAudio, { once: true });
window.addEventListener('pointerdown', resumeAudio, { once: true });

function beep(freq, dur, type = 'sine', vol = 0.5, delay = 0) {
  const t0 = actx.currentTime + delay;
  const osc = actx.createOscillator();
  const g = actx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g); g.connect(sfxGain);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, freqFilter = 900) {
  const bufferSize = Math.floor(actx.sampleRate * dur);
  const buffer = actx.createBuffer(1, bufferSize, actx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  const src = actx.createBufferSource();
  src.buffer = buffer;
  const filter = actx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freqFilter;
  const g = actx.createGain();
  g.gain.value = vol;
  src.connect(filter); filter.connect(g); g.connect(sfxGain);
  src.start();
  return { src, g, filter };
}

function playThud() { noiseBurst(0.35, 0.7, 500); beep(90, 0.25, 'sine', 0.4); }
function playChime() { beep(880, 0.18, 'sine', 0.3); beep(1320, 0.22, 'sine', 0.25, 0.06); }
function playBoostWhoosh() {
  const t0 = actx.currentTime;
  const osc = actx.createOscillator();
  const g = actx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, t0);
  osc.frequency.exponentialRampToValueAtTime(620, t0 + 0.4);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.4, t0 + 0.05);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
  osc.connect(g); g.connect(sfxGain);
  osc.start(t0); osc.stop(t0 + 0.65);
}
function playCountdownBeep(isGo) {
  beep(isGo ? 1040 : 520, isGo ? 0.4 : 0.22, 'square', 0.35);
}

// continuous engine hum
const engineOsc = actx.createOscillator();
const engineGain = actx.createGain();
const engineFilter = actx.createBiquadFilter();
engineFilter.type = 'lowpass';
engineFilter.frequency.value = 800;
engineOsc.type = 'sawtooth';
engineOsc.frequency.value = 60;
engineGain.gain.value = 0.0;
engineOsc.connect(engineFilter);
engineFilter.connect(engineGain);
engineGain.connect(sfxGain);
engineOsc.start();

// drift screech (loop, gain modulated)
const driftNoiseBuffer = (() => {
  const len = actx.sampleRate * 1.0;
  const buf = actx.createBuffer(1, len, actx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
})();
const driftSrc = actx.createBufferSource();
driftSrc.buffer = driftNoiseBuffer;
driftSrc.loop = true;
const driftFilter = actx.createBiquadFilter();
driftFilter.type = 'bandpass';
driftFilter.frequency.value = 1800;
driftFilter.Q.value = 2.2;
const driftGain = actx.createGain();
driftGain.gain.value = 0.0;
driftSrc.connect(driftFilter); driftFilter.connect(driftGain); driftGain.connect(sfxGain);
driftSrc.start();

// simple procedural background music ("Valley" by DJ Helium) — arpeggiated pad loop
let musicMuted = false;
function startMusic() {
  const scaleHz = [220, 261.6, 293.7, 329.6, 392.0, 440.0];
  let step = 0;
  function tick() {
    if (!musicMuted) {
      const freq = scaleHz[step % scaleHz.length] * (step % 12 < 6 ? 1 : 0.5);
      const t0 = actx.currentTime;
      const osc = actx.createOscillator();
      const g = actx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.18, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      osc.connect(g); g.connect(musicGain);
      osc.start(t0); osc.stop(t0 + 0.55);
    }
    step++;
    setTimeout(tick, 260);
  }
  tick();
}
startMusic();

window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') {
    musicMuted = !musicMuted;
  }
});

// -------------------------------------------------------------------------------------
// Input
// -------------------------------------------------------------------------------------
const keys = Object.create(null);
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

function isDown(...codes) { return codes.some(c => keys[c]); }

// -------------------------------------------------------------------------------------
// Track projection helper — find nearest spaced-point index near a guess
// -------------------------------------------------------------------------------------
function projectToTrack(position, guessIdx) {
  let bestIdx = guessIdx;
  let bestDist = Infinity;
  const WINDOW = 40;
  for (let d = -WINDOW; d <= WINDOW; d++) {
    const idx = ((guessIdx + d) % SPACED_N + SPACED_N) % SPACED_N;
    const dist = position.distanceToSquared(spacedPoints[idx]);
    if (dist < bestDist) { bestDist = dist; bestIdx = idx; }
  }
  const p = spacedPoints[bestIdx];
  const tangent = spacedTangents[bestIdx];
  const toPos = new THREE.Vector3().subVectors(position, p);
  const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
  const lateral = toPos.dot(right);
  return { idx: bestIdx, lateral, dist: Math.sqrt(bestDist), tangent, point: p };
}

// -------------------------------------------------------------------------------------
// Race entities: player + AI karts
// -------------------------------------------------------------------------------------
const TOTAL_LAPS = 1;
const START_IDX = 0;

function makeRacer(colorSet, isPlayer) {
  const kart = createKart(colorSet[0], colorSet[1], colorSet[2]);
  scene.add(kart.group);
  const startP = spacedPoints[START_IDX];
  const startTangent = spacedTangents[START_IDX];
  const heading = Math.atan2(startTangent.x, startTangent.z);
  return {
    kart,
    isPlayer,
    pos: startP.clone(),
    heading,
    speed: 0,
    steerAngleVisual: 0,
    trackIdx: START_IDX,
    lap: 1,
    hasReachedMidpoint: false,
    progress: 0,
    lapDistanceAcc: 0,
    totalDistance: 0,
    finished: false,
    finishTime: 0,
    nitro: isPlayer ? 1 : 0,
    boosting: false,
    boostTimer: 0,
    drifting: false,
    driftChargeTime: 0,
    stunTimer: 0,
    flipTimer: 0,
    respawnTimer: 0,
    aiLookahead: rand(16, 22),
    aiTargetOffset: rand(-2.5, 2.5),
    aiSkill: rand(0.72, 0.95),
    place: 1,
  };
}

const player = makeRacer([0x2a2ea0, 0xe23b3b, 0xe6e9f5], true);
// stagger player slightly behind the line for a cleaner start shot
player.pos.addScaledVector(spacedTangents[START_IDX], -3);

const aiColorSets = [
  [0xc23a2a, 0xf0d23a, 0xffffff],
  [0x2a9e4a, 0xe6e6e6, 0xf0d23a],
  [0xd9871f, 0x2a2a2a, 0xffffff],
];
const aiRacers = aiColorSets.map((c, i) => {
  const r = makeRacer(c, false);
  const back = -8 - i * 5 + rand(-1, 1);
  const lateral = (i - 1) * 2.6;
  const right = new THREE.Vector3().crossVectors(spacedTangents[START_IDX], new THREE.Vector3(0, 1, 0)).normalize();
  r.pos.addScaledVector(spacedTangents[START_IDX], back).addScaledVector(right, lateral);
  return r;
});
const allRacers = [player, ...aiRacers];

// -------------------------------------------------------------------------------------
// Physics constants
// -------------------------------------------------------------------------------------
const MAX_SPEED_ROAD = 42;
const MAX_SPEED_GRASS = 26;
const MAX_REVERSE = 14;
const ACCEL = 24;
const BRAKE_DECEL = 42;
const COAST_DECEL = 11;
const GRASS_DECEL_EXTRA = 16;
const BASE_TURN_RATE = 2.35;
const NITRO_SPEED_MULT = 1.38;
const NITRO_ACCEL_MULT = 1.8;
const NITRO_DURATION = 1.8;
const MAX_NITRO_CHARGES = 3;

function updatePhysics(r, input, dt) {
  if (r.respawnTimer > 0) {
    r.respawnTimer -= dt;
    return;
  }
  const stunned = r.stunTimer > 0;
  if (stunned) r.stunTimer -= dt;

  const onRoad = Math.abs(input.lateralHint) < GRASS_SOFT_LIMIT;
  let maxSpeed = onRoad ? MAX_SPEED_ROAD : MAX_SPEED_GRASS;
  let accel = onRoad ? ACCEL : ACCEL * 0.65;

  if (r.boosting) {
    maxSpeed *= NITRO_SPEED_MULT;
    accel *= NITRO_ACCEL_MULT;
    r.boostTimer -= dt;
    if (r.boostTimer <= 0) r.boosting = false;
  }

  const throttle = stunned ? 0 : input.throttle;
  if (throttle > 0) {
    r.speed += accel * dt;
  } else if (throttle < 0) {
    if (r.speed > 2) r.speed -= BRAKE_DECEL * dt;
    else r.speed -= ACCEL * 0.6 * dt;
  } else {
    const decel = onRoad ? COAST_DECEL : COAST_DECEL + GRASS_DECEL_EXTRA;
    if (r.speed > 0) r.speed = Math.max(0, r.speed - decel * dt);
    else r.speed = Math.min(0, r.speed + decel * dt);
  }
  if (!onRoad && r.speed > MAX_SPEED_GRASS) r.speed -= GRASS_DECEL_EXTRA * dt;

  r.speed = clamp(r.speed, -MAX_REVERSE, maxSpeed);

  const speedFactor = clamp(Math.abs(r.speed) / 9, 0.35, 1.0);
  const reverseSign = r.speed < 0 ? -1 : 1;
  const driftMult = r.drifting ? 1.55 : 1.0;
  const steer = stunned ? Math.sin(performance.now() * 0.02) * 0.6 : input.steer;
  const turn = BASE_TURN_RATE * speedFactor * driftMult * steer * reverseSign;
  r.heading += turn * dt;
  r.steerAngleVisual = damp(r.steerAngleVisual, steer * 0.5, 10, dt);

  if (r.drifting && Math.abs(r.speed) > 6) {
    r.speed -= 6 * dt;
    r.driftChargeTime += dt;
  } else if (r.driftChargeTime > 0 && !r.drifting) {
    if (r.driftChargeTime > 0.45) {
      r.nitro = Math.min(MAX_NITRO_CHARGES, r.nitro + 1);
      if (r.isPlayer) playChime();
    }
    r.driftChargeTime = 0;
  }

  const dir = new THREE.Vector3(Math.sin(r.heading), 0, Math.cos(r.heading));
  r.pos.addScaledVector(dir, r.speed * dt);
  r.forwardDir = dir;
}

// -------------------------------------------------------------------------------------
// Race progress tracking (lap counting using spaced-point index wraparound)
// -------------------------------------------------------------------------------------
function updateProgress(r) {
  const proj = projectToTrack(r.pos, r.trackIdx);
  const prevIdx = r.trackIdx;
  r.trackIdx = proj.idx;
  r.lateral = proj.lateral;

  // a lap only "counts" once the racer has actually been roughly halfway
  // around the loop since the last time it crossed the line — this guards
  // against the start position (parked just behind the line) from being
  // misread as an instant lap completion, and against line-nudging exploits.
  if (proj.idx > SPACED_N * 0.35 && proj.idx < SPACED_N * 0.65) {
    r.hasReachedMidpoint = true;
  }

  // detect forward wrap across the finish line (prevIdx near end, newIdx near 0)
  if (!r.finished) {
    if (prevIdx > SPACED_N * 0.85 && proj.idx < SPACED_N * 0.15) {
      if (r.hasReachedMidpoint) {
        r.lap += 1;
        r.hasReachedMidpoint = false;
        if (r.lap > TOTAL_LAPS) {
          r.finished = true;
          r.finishTime = raceState.timer;
        }
      }
    } else if (prevIdx < SPACED_N * 0.15 && proj.idx > SPACED_N * 0.85) {
      // rolled backward across the line — avoid negative lap exploits
      if (r.lap > 1) r.lap -= 1;
      r.hasReachedMidpoint = false;
    }
  }
  r.progress = proj.idx / SPACED_N;
  r.totalDistance = (r.lap - 1) * TRACK_LENGTH + r.progress * TRACK_LENGTH;
  return proj;
}

// -------------------------------------------------------------------------------------
// AI driving logic
// -------------------------------------------------------------------------------------
function driveAI(r, dt) {
  const lookIdx = (r.trackIdx + Math.round(r.aiLookahead)) % SPACED_N;
  const targetBase = spacedPoints[lookIdx];
  const tangent = spacedTangents[lookIdx];
  const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
  const target = targetBase.clone().addScaledVector(right, r.aiTargetOffset);
  const toTarget = new THREE.Vector3().subVectors(target, r.pos);
  const localX = Math.sin(r.heading), localZ = Math.cos(r.heading);
  const forward = new THREE.Vector3(localX, 0, localZ);
  const rightV = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
  const fwdDot = toTarget.dot(forward);
  const rightDot = toTarget.dot(rightV);
  const desiredSteer = clamp(rightDot / 10, -1, 1);
  const sharpness = Math.abs(desiredSteer);
  const throttle = r.stunTimer > 0 ? 0.3 : clamp(1.05 - sharpness * 0.55, 0.35, 1) * r.aiSkill;
  r.drifting = sharpness > 0.55 && Math.abs(r.speed) > 10;
  if (r.nitro > 0 && Math.random() < 0.002 && !r.boosting) {
    r.boosting = true; r.boostTimer = NITRO_DURATION; r.nitro -= 1;
  }
  return { throttle, steer: desiredSteer, lateralHint: r.lateral || 0 };
}

// -------------------------------------------------------------------------------------
// Hazard interactions (bananas, nitro pickups, soft/hard track boundaries)
// -------------------------------------------------------------------------------------
function handleHazards(r, dt, isPlayerFlag) {
  for (const b of bananas) {
    if (!b.active) {
      b.respawnT -= dt;
      if (b.respawnT <= 0) { b.active = true; b.mesh.visible = true; }
      continue;
    }
    const dx = r.pos.x - b.mesh.position.x, dz = r.pos.z - b.mesh.position.z;
    if (dx * dx + dz * dz < 1.7 * 1.7 && r.stunTimer <= 0) {
      r.stunTimer = 0.85;
      r.speed *= 0.35;
      r.heading += rand(-0.9, 0.9);
      r.flipTimer = 0.6;
      b.active = false; b.mesh.visible = false; b.respawnT = 7;
      impactParticles.spawn(r.pos.clone().add(new THREE.Vector3(0, 1, 0)), new THREE.Vector3(0, 2, 0), 0xffffff, 3.2, 0.35, 1, 2.0);
      if (isPlayerFlag) {
        playThud();
        flashHit();
      }
    }
  }
  for (const n of nitroPickups) {
    if (!n.active) {
      n.respawnT -= dt;
      if (n.respawnT <= 0) { n.active = true; n.mesh.visible = true; }
      continue;
    }
    const dx = r.pos.x - n.mesh.position.x, dz = r.pos.z - n.mesh.position.z;
    if (dx * dx + dz * dz < 1.6 * 1.6) {
      if (r.nitro < MAX_NITRO_CHARGES) {
        r.nitro += 1;
        n.active = false; n.mesh.visible = false; n.respawnT = 9;
        if (isPlayerFlag) playChime();
      }
    }
  }
  // hard boundary — keep racers from driving endlessly into the forest
  const proj = projectToTrack(r.pos, r.trackIdx);
  if (Math.abs(proj.lateral) > GRASS_HARD_LIMIT) {
    const right = new THREE.Vector3().crossVectors(proj.tangent, new THREE.Vector3(0, 1, 0)).normalize();
    const clampedLateral = Math.sign(proj.lateral) * GRASS_HARD_LIMIT;
    r.pos.copy(proj.point).addScaledVector(right, clampedLateral);
    r.speed *= 0.45;
    if (isPlayerFlag && Math.abs(proj.lateral) > GRASS_HARD_LIMIT + 1) flashHit();
  }
}

let hitFlashT = 0;
function flashHit() { hitFlashT = 0.35; }

// -------------------------------------------------------------------------------------
// Camera follow
// -------------------------------------------------------------------------------------
const camOffset = new THREE.Vector3(0, 4.6, -8.5);
let camFovTarget = 68;
function updateCamera(dt) {
  const r = player;
  const dir = r.forwardDir || new THREE.Vector3(0, 0, 1);
  const behind = dir.clone().multiplyScalar(-8.5);
  const desired = r.pos.clone().add(behind);
  desired.y = r.pos.y + 4.3;
  camera.position.x = damp(camera.position.x, desired.x, 6, dt);
  camera.position.y = damp(camera.position.y, desired.y, 6, dt);
  camera.position.z = damp(camera.position.z, desired.z, 6, dt);
  const lookTarget = r.pos.clone().add(dir.clone().multiplyScalar(6));
  lookTarget.y += 1.1;
  camera.lookAt(lookTarget);

  camFovTarget = r.boosting ? 80 : 68;
  camera.fov = damp(camera.fov, camFovTarget, 5, dt);
  camera.updateProjectionMatrix();
}

// -------------------------------------------------------------------------------------
// Visual kart update (wheel spin, steering tilt, flip animation, nitro flame, dust)
// -------------------------------------------------------------------------------------
function updateKartVisual(r, dt, isPlayerFlag) {
  r.kart.group.position.copy(r.pos);
  r.kart.group.rotation.y = r.heading;

  if (r.flipTimer > 0) {
    r.flipTimer -= dt;
    r.kart.group.rotation.x = Math.sin((0.6 - r.flipTimer) / 0.6 * Math.PI) * 1.4;
  } else {
    r.kart.group.rotation.x = damp(r.kart.group.rotation.x, 0, 10, dt);
  }
  r.kart.group.rotation.z = damp(r.kart.group.rotation.z || 0, -r.steerAngleVisual * 0.4 + (r.drifting ? (r.steerAngleVisual > 0 ? -0.08 : 0.08) : 0), 6, dt);

  const wheelSpin = r.speed * dt * 1.8;
  r.kart.wheels.fl.children[0].rotation.x += wheelSpin;
  r.kart.wheels.fr.children[0].rotation.x += wheelSpin;
  r.kart.wheels.rl.children[0].rotation.x += wheelSpin;
  r.kart.wheels.rr.children[0].rotation.x += wheelSpin;
  r.kart.wheels.fl.rotation.y = damp(r.kart.wheels.fl.rotation.y, r.steerAngleVisual, 10, dt);
  r.kart.wheels.fr.rotation.y = damp(r.kart.wheels.fr.rotation.y, r.steerAngleVisual, 10, dt);

  const speedAbs = Math.abs(r.speed);
  const onRoad = Math.abs(r.lateral || 0) < GRASS_SOFT_LIMIT;

  if (speedAbs > 3 && Math.random() < 0.85) {
    const back = r.forwardDir.clone().multiplyScalar(-1.4);
    const jitter = new THREE.Vector3(rand(-0.4, 0.4), 0, rand(-0.4, 0.4));
    const basePos = r.pos.clone().add(back).add(jitter);
    basePos.y = 0.2;
    if (onRoad) {
      dustParticles.spawn(basePos, new THREE.Vector3(rand(-1, 1), rand(1, 2.5), rand(-1, 1)), 0xcaa06a, rand(0.5, 1.1), rand(0.4, 0.7), 0.55, 1.4);
    } else {
      grassParticles.spawn(basePos, new THREE.Vector3(rand(-1, 1), rand(1.5, 3), rand(-1, 1)), 0x6fae3f, rand(0.4, 0.8), rand(0.3, 0.55), 0.6, 1.2);
    }
  }
  if (r.drifting && speedAbs > 6 && Math.random() < 0.9) {
    for (const wkey of ['rl', 'rr']) {
      const wp = new THREE.Vector3();
      r.kart.wheels[wkey].getWorldPosition(wp);
      sparkParticles.spawn(wp, new THREE.Vector3(rand(-1, 1), rand(0.5, 1.5), rand(-1, 1)), r.driftChargeTime > 0.45 ? 0x5fd6ff : 0xffaa33, rand(0.25, 0.5), 0.3, 0.9, 1.2);
    }
  }
  if (r.boosting) {
    const wp = new THREE.Vector3();
    r.kart.exhaust.getWorldPosition(wp);
    nitroParticles.spawn(wp, r.forwardDir.clone().multiplyScalar(-rand(6, 10)).add(new THREE.Vector3(rand(-0.3, 0.3), rand(-0.2, 0.3), 0)), 0x4fd6ff, rand(0.5, 0.9), 0.35, 0.9, 1.6);
  }

  r.kart.group.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
}

// -------------------------------------------------------------------------------------
// Train & windmill & bird animation
// -------------------------------------------------------------------------------------
function updateSceneAnimation(dt, elapsed) {
  windmill.userData.hub.rotation.z += dt * 1.8;

  trainRig.loco.updateMatrixWorld();
  trainRig.group.position.z += trainRig.dir * trainRig.speed * dt;
  if (trainRig.group.position.z < trainRig.zEnd + 10) trainRig.dir = 1;
  if (trainRig.group.position.z > trainRig.zStart - 10) trainRig.dir = -1;
  trainRig.group.rotation.y = trainRig.dir > 0 ? 0 : Math.PI;
  if (Math.random() < 0.3) {
    const wp = new THREE.Vector3();
    trainRig.loco.getWorldPosition(wp);
    wp.y += 2.9;
    smokeParticles.spawn(wp, new THREE.Vector3(rand(-0.3, 0.3), rand(1.6, 2.4), rand(-0.3, 0.3)), 0xdadada, rand(1.2, 2.0), rand(1.6, 2.4), 0.5, 2.2);
  }

  bird.userData.wingL.rotation.z = 0.2 + Math.sin(elapsed * 9) * 0.5;
  bird.userData.wingR.rotation.z = -0.2 - Math.sin(elapsed * 9) * 0.5;
  bird.position.x = spacedPoints[5].x + Math.sin(elapsed * 0.6) * 6;
  bird.position.z = spacedPoints[5].z + Math.cos(elapsed * 0.6) * 4;
  bird.position.y = 9.5 + Math.sin(elapsed * 1.3) * 0.6;
  bird.rotation.y = -elapsed * 0.6 + Math.PI / 2;

  water.material.map.offset.y -= dt * 0.08;

  [...bananas, ...nitroPickups].forEach((item, i) => {
    if (!item.mesh.visible) return;
    if (item.baseY !== undefined) item.mesh.rotation.y += dt * 1.2;
    else item.mesh.rotation.x += dt * 1.6;
    item.mesh.position.y += Math.sin(elapsed * 2.4 + i) * dt * 0.15;
  });
}

// -------------------------------------------------------------------------------------
// HUD drawing
// -------------------------------------------------------------------------------------
const avatarCanvas = document.getElementById('avatarCanvas');
const avatarCtx = avatarCanvas.getContext('2d');
(function drawAvatar() {
  const ctx = avatarCtx, s = 80;
  ctx.fillStyle = '#6a3fa0';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath(); ctx.arc(s / 2, s / 2 + 6, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2470';
  ctx.beginPath(); ctx.arc(s / 2, s / 2 - 8, 26, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(s / 2 - 9, s / 2 + 2, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s / 2 + 9, s / 2 + 2, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a3a1a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(s / 2, s / 2 + 10, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
})();

const arrowCanvas = document.getElementById('arrowCanvas');
const arrowCtx = arrowCanvas.getContext('2d');
function drawArrow(angle, sharpness) {
  const ctx = arrowCtx, s = 128, c = s / 2;
  ctx.clearRect(0, 0, s, s);
  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(angle);
  const grad = ctx.createLinearGradient(0, -34, 0, 24);
  const t = clamp(sharpness, 0, 1);
  const col1 = `rgb(${255}, ${Math.round(lerp(210, 60, t))}, ${Math.round(lerp(60, 20, t))})`;
  const col2 = `rgb(255, ${Math.round(lerp(150, 20, t))}, 0)`;
  grad.addColorStop(0, col1);
  grad.addColorStop(1, col2);
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(28, 20);
  ctx.lineTo(0, 4);
  ctx.lineTo(-28, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

const minimapCanvas = document.getElementById('minimapCanvas');
const minimapCtx = minimapCanvas.getContext('2d');
let minimapBounds = null;
function computeMinimapBounds() {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of spacedPoints) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
  }
  return { minX, maxX, minZ, maxZ };
}
minimapBounds = computeMinimapBounds();
function drawMinimap() {
  const ctx = minimapCtx, s = 168;
  ctx.clearRect(0, 0, s, s);
  ctx.save();
  ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,14,22,0.42)';
  ctx.fill();
  ctx.clip();

  const pad = 18;
  const w = minimapBounds.maxX - minimapBounds.minX, h = minimapBounds.maxZ - minimapBounds.minZ;
  const scale = Math.min((s - pad * 2) / w, (s - pad * 2) / h);
  const ox = (s - w * scale) / 2, oz = (s - h * scale) / 2;
  function toXY(p) {
    return [ox + (p.x - minimapBounds.minX) * scale, s - (oz + (p.z - minimapBounds.minZ) * scale)];
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  spacedPoints.forEach((p, i) => {
    const [x, y] = toXY(p);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();

  const colors = ['#ff4d6d', '#2a9e4a', '#ffd23a', '#d9871f'];
  aiRacers.forEach((r, i) => {
    const [x, y] = toXY(r.pos);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  });
  const [px, py] = toXY(player.pos);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(player.heading);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ff5050';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -6); ctx.lineTo(4, 5); ctx.lineTo(-4, 5); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2); ctx.stroke();
}

const gaugeCanvas = document.getElementById('gaugeCanvas');
const gaugeCtx = gaugeCanvas.getContext('2d');
function drawGauge(speedFrac, place, nitroCharges, boosting) {
  const ctx = gaugeCtx, s = 176, c = s / 2;
  ctx.clearRect(0, 0, s, s);
  const segCount = 10;
  const startAngle = Math.PI * 0.62, endAngle = Math.PI * 2.38; // sweeping arc, bottom-left to bottom-right over the top
  const filled = Math.round(clamp(speedFrac, 0, 1) * segCount);
  for (let i = 0; i < segCount; i++) {
    const a0 = lerp(startAngle, endAngle, i / segCount);
    const a1 = lerp(startAngle, endAngle, (i + 0.86) / segCount);
    const t = i / (segCount - 1);
    const on = i < filled;
    ctx.beginPath();
    ctx.arc(c, c, s / 2 - 10, a0, a1);
    ctx.arc(c, c, s / 2 - 28, a1, a0, true);
    ctx.closePath();
    if (on) {
      const col = t < 0.5 ? [255, Math.round(lerp(210, 150, t * 2)), 30] : [255, Math.round(lerp(150, 20, (t - 0.5) * 2)), 10];
      ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
    }
    ctx.fill();
  }
  ctx.fillStyle = boosting ? '#1a2a33' : '#14141a';
  ctx.beginPath();
  ctx.arc(c, c, s / 2 - 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 46px Trebuchet MS, Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const suffix = place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th';
  ctx.fillText(String(place), c, c - 6);
  ctx.font = '600 13px Trebuchet MS, Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(suffix + ' place', c, c + 20);

  // nitro bar beneath gauge
  const barW = 64, barH = 10, bx = c - barW / 2, by = s - 14;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(bx, by, barW, barH);
  const frac = nitroCharges / MAX_NITRO_CHARGES;
  ctx.fillStyle = boosting ? '#5fe0ff' : '#2a86c9';
  ctx.fillRect(bx, by, barW * clamp(frac, 0, 1), barH);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(bx, by, barW, barH);
}

const debugBarEl = document.getElementById('debugBar');
const timerEl = document.getElementById('timer');
const lapCurEl = document.getElementById('lapCur');
const lapTotalEl = document.getElementById('lapTotal');
document.getElementById('lapTotal').textContent = String(TOTAL_LAPS);
const countdownEl = document.getElementById('countdownText');
const hitFlashEl = document.getElementById('hitFlash');
const finishScreenEl = document.getElementById('finishScreen');
const finishTimeEl = document.getElementById('finishTime');
const finishPosEl = document.getElementById('finishPos');
const finishTitleEl = document.getElementById('finishTitle');

function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t * 1000) % 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

// -------------------------------------------------------------------------------------
// Race state machine: countdown -> racing -> finished
// -------------------------------------------------------------------------------------
const raceState = {
  phase: 'countdown', // countdown | racing | finished
  countdownT: 0,
  timer: 0,
  finished: false,
};
const COUNTDOWN_STAGES = [
  { t: 0.9, text: '' },
  { t: 1.9, text: 'Auf die Plätze!' },
  { t: 1.1, text: 'Fertig?' },
  { t: 1.4, text: 'Los!' },
];
let countdownStageIdx = -1;
let countdownStageTimer = 0;

function resetRace() {
  raceState.phase = 'countdown';
  raceState.countdownT = 0;
  raceState.timer = 0;
  raceState.finished = false;
  countdownStageIdx = -1;
  countdownStageTimer = 0;
  countdownEl.classList.remove('show');
  finishScreenEl.classList.remove('show');
  trafficLight.mat.color.set(0x550000);
  trafficLight.mat.emissive.set(0xff2200);

  allRacers.forEach((r, i) => {
    const startTangent = spacedTangents[START_IDX];
    const right = new THREE.Vector3().crossVectors(startTangent, new THREE.Vector3(0, 1, 0)).normalize();
    r.pos.copy(spacedPoints[START_IDX]);
    if (r.isPlayer) r.pos.addScaledVector(startTangent, -3);
    else {
      const idx = aiRacers.indexOf(r);
      r.pos.addScaledVector(startTangent, -8 - idx * 5).addScaledVector(right, (idx - 1) * 2.6);
    }
    r.heading = Math.atan2(startTangent.x, startTangent.z);
    r.speed = 0;
    r.lap = 1;
    r.hasReachedMidpoint = false;
    r.progress = 0;
    r.trackIdx = START_IDX;
    r.finished = false;
    r.finishTime = 0;
    r.nitro = r.isPlayer ? 1 : 0;
    r.boosting = false;
    r.stunTimer = 0;
    r.flipTimer = 0;
    r.drifting = false;
    r.driftChargeTime = 0;
  });
  bananas.forEach(b => { b.active = true; b.mesh.visible = true; });
  nitroPickups.forEach(n => { n.active = true; n.mesh.visible = true; });
}
resetRace();

function updateCountdown(dt) {
  countdownStageTimer -= dt;
  if (countdownStageTimer <= 0) {
    countdownStageIdx++;
    if (countdownStageIdx >= COUNTDOWN_STAGES.length) {
      raceState.phase = 'racing';
      countdownEl.classList.remove('show');
      trafficLight.mat.color.set(0x1a7a1a);
      trafficLight.mat.emissive.set(0x33ff33);
      playCountdownBeep(true);
      return;
    }
    const stage = COUNTDOWN_STAGES[countdownStageIdx];
    countdownStageTimer = stage.t;
    if (stage.text) {
      countdownEl.textContent = stage.text;
      countdownEl.classList.add('show');
      playCountdownBeep(false);
    } else {
      countdownEl.classList.remove('show');
    }
  }
}

// -------------------------------------------------------------------------------------
// Reset-to-track (R key) for stuck/flipped kart
// -------------------------------------------------------------------------------------
function resetKartToTrack(r) {
  const proj = projectToTrack(r.pos, r.trackIdx);
  r.pos.copy(proj.point);
  r.pos.y = 0;
  r.heading = Math.atan2(proj.tangent.x, proj.tangent.z);
  r.speed = 0;
  r.stunTimer = 0;
  r.flipTimer = 0;
  r.respawnTimer = 0.2;
  flashHit();
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') {
    if (raceState.phase === 'finished') {
      resetRace();
    } else {
      resetKartToTrack(player);
    }
  }
  if (e.code === 'Enter' && raceState.phase === 'finished') {
    resetRace();
  }
});

// -------------------------------------------------------------------------------------
// FPS / triangle stats (real, measured)
// -------------------------------------------------------------------------------------
const fpsWindow = [];
let fpsCur = 0, fpsAvg = 0, fpsMax = 0;
function updateStats(dt) {
  const instFps = dt > 0 ? 1 / dt : 0;
  fpsWindow.push(instFps);
  if (fpsWindow.length > 90) fpsWindow.shift();
  fpsCur = Math.round(instFps);
  fpsAvg = Math.round(fpsWindow.reduce((a, b) => a + b, 0) / fpsWindow.length);
  fpsMax = Math.round(Math.max(...fpsWindow));
}

// -------------------------------------------------------------------------------------
// Main animation loop
// -------------------------------------------------------------------------------------
const clock = new THREE.Clock();
let elapsed = 0;

function getPlayerInput() {
  const throttle = isDown('KeyW', 'ArrowUp') ? 1 : (isDown('KeyS', 'ArrowDown') ? -1 : 0);
  const steer = (isDown('KeyA', 'ArrowLeft') ? 1 : 0) - (isDown('KeyD', 'ArrowRight') ? 1 : 0);
  const drift = isDown('ShiftLeft', 'ShiftRight');
  const boostKey = isDown('Space');
  return { throttle, steer, drift, boostKey };
}

function computePlaces() {
  const sorted = [...allRacers].sort((a, b) => b.totalDistance - a.totalDistance);
  sorted.forEach((r, i) => { r.place = i + 1; });
}

function animate() {
  requestAnimationFrame(animate);
  const dtRaw = clock.getDelta();
  const dt = Math.min(dtRaw, 0.05);
  elapsed += dt;
  updateStats(dtRaw);

  if (raceState.phase === 'countdown') {
    updateCountdown(dt);
  } else if (raceState.phase === 'racing') {
    raceState.timer += dt;
  }

  const controlsActive = raceState.phase === 'racing';

  // player
  {
    const pInput = getPlayerInput();
    player.drifting = controlsActive && pInput.drift && Math.abs(player.speed) > 4;
    if (controlsActive && pInput.boostKey && player.nitro > 0 && !player.boosting) {
      player.boosting = true; player.boostTimer = NITRO_DURATION; player.nitro -= 1;
      playBoostWhoosh();
    }
    const proj = projectToTrack(player.pos, player.trackIdx);
    const physInput = {
      throttle: controlsActive ? pInput.throttle : 0,
      steer: controlsActive ? pInput.steer : 0,
      lateralHint: proj.lateral,
    };
    updatePhysics(player, physInput, dt);
    handleHazards(player, dt, true);
    updateProgress(player);
  }

  // AI
  for (const r of aiRacers) {
    const aiInput = driveAI(r, dt);
    r.drifting = controlsActive ? r.drifting : false;
    updatePhysics(r, { throttle: controlsActive ? aiInput.throttle : 0, steer: controlsActive ? aiInput.steer : 0, lateralHint: aiInput.lateralHint }, dt);
    handleHazards(r, dt, false);
    updateProgress(r);
  }

  computePlaces();

  for (const r of allRacers) updateKartVisual(r, dt, r.isPlayer);
  updateCamera(dt);
  updateSceneAnimation(dt, elapsed);

  dustParticles.update(dt); grassParticles.update(dt); sparkParticles.update(dt);
  nitroParticles.update(dt); smokeParticles.update(dt); impactParticles.update(dt);

  // engine audio
  const speedN = clamp(Math.abs(player.speed) / MAX_SPEED_ROAD, 0, 1);
  engineOsc.frequency.setTargetAtTime(60 + speedN * 220 + (player.boosting ? 90 : 0), actx.currentTime, 0.05);
  engineGain.gain.setTargetAtTime(controlsActive ? 0.05 + speedN * 0.09 : 0.02, actx.currentTime, 0.08);
  engineFilter.frequency.setTargetAtTime(500 + speedN * 2200, actx.currentTime, 0.08);
  driftGain.gain.setTargetAtTime(player.drifting ? 0.12 : 0.0, actx.currentTime, 0.05);

  // hit flash fade
  if (hitFlashT > 0) {
    hitFlashT -= dt;
    hitFlashEl.style.opacity = String(clamp(hitFlashT / 0.35, 0, 1) * 0.8);
  } else {
    hitFlashEl.style.opacity = '0';
  }

  // HUD: debug bar
  const tris = renderer.info.render.triangles;
  debugBarEl.textContent = `FPS: ${fpsCur}/${fpsAvg}/${fpsMax} – ${(tris / 1000).toFixed(0)} Tsd. Dreiecke, Ping: 0 ms`;

  // HUD: timer + laps
  timerEl.textContent = formatTime(raceState.timer);
  lapCurEl.textContent = String(Math.min(player.lap, TOTAL_LAPS));

  // HUD: waypoint arrow — direction to a lookahead point on the centerline
  {
    const lookIdx = (player.trackIdx + 26) % SPACED_N;
    const target = spacedPoints[lookIdx];
    const toTarget = new THREE.Vector3().subVectors(target, player.pos);
    const forward = player.forwardDir || new THREE.Vector3(0, 0, 1);
    const rightV = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0));
    const fwdDot = toTarget.dot(forward);
    const rightDot = toTarget.dot(rightV);
    const ang = Math.atan2(rightDot, Math.max(fwdDot, 0.001));
    const sharpness = clamp(Math.abs(ang) / (Math.PI * 0.45), 0, 1);
    drawArrow(ang, sharpness);
  }

  // HUD: minimap + gauge
  drawMinimap();
  const speedFrac = player.boosting ? 1 : clamp(Math.abs(player.speed) / MAX_SPEED_ROAD, 0, 1);
  drawGauge(speedFrac, player.place, player.nitro, player.boosting);

  // finish handling
  if (player.finished && raceState.phase !== 'finished') {
    raceState.phase = 'finished';
    finishScreenEl.classList.add('show');
    finishTimeEl.textContent = formatTime(player.finishTime);
    const suffix = player.place === 1 ? 'st' : player.place === 2 ? 'nd' : player.place === 3 ? 'rd' : 'th';
    finishPosEl.textContent = `${player.place}${suffix}`;
    finishTitleEl.textContent = player.place === 1 ? 'You Win!' : 'Finished!';
    playChime();
  }

  renderer.render(scene, camera);
}

// expose a small debug hook for automated testing
window.__GAME_DEBUG__ = () => ({
  phase: raceState.phase,
  timer: raceState.timer,
  playerSpeed: player.speed,
  playerPos: [player.pos.x, player.pos.y, player.pos.z],
  playerLap: player.lap,
  playerPlace: player.place,
  playerNitro: player.nitro,
  fps: fpsCur,
  triangles: renderer.info.render.triangles,
});

animate();
