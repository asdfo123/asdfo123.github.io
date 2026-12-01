import * as THREE from '../../_shared/three.module.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

const root = $('game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b8d9);
scene.fog = new THREE.Fog(0x86a4a5, 90, 520);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.08, 2400);
camera.position.set(0, 5, 14);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.domElement.className = 'webgl';
root.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x26382a, 1.65);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b0, 3.1);
sun.position.set(-90, 150, 90);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -170;
sun.shadow.camera.right = 170;
sun.shadow.camera.top = 170;
sun.shadow.camera.bottom = -170;
scene.add(sun);

function canvasTexture(draw, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const grassTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#344d28'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 3800; i++) {
    const x = Math.random() * w, y = Math.random() * h;
    const g = 34 + Math.random() * 60;
    ctx.fillStyle = `rgba(${26 + Math.random() * 30},${g + 25},${22 + Math.random() * 24},${.3 + Math.random() * .45})`;
    ctx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 4);
  }
}, 512, 512);
grassTex.repeat.set(45, 45);
const dirtTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#814719'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) {
    const v = 85 + Math.random() * 80;
    ctx.fillStyle = `rgba(${v + 45},${v * .52},${v * .22},${.18 + Math.random() * .38})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 8, 1 + Math.random() * 3);
  }
}, 512, 512);
dirtTex.repeat.set(6, 82);
const concreteTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#9b9a88'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 1400; i++) {
    const v = 90 + Math.random() * 80;
    ctx.fillStyle = `rgba(${v},${v},${v * .88},${.14 + Math.random() * .28})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 16, 1 + Math.random() * 2);
  }
}, 512, 512);
concreteTex.repeat.set(6, 30);
const waterTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#1d6172'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(140,231,230,.45)'; ctx.lineWidth = 2;
  for (let y = 7; y < h; y += 18) {
    ctx.beginPath();
    for (let x = -10; x <= w + 10; x += 24) ctx.quadraticCurveTo(x + 8, y - 5, x + 18, y);
    ctx.stroke();
  }
}, 512, 512);
waterTex.repeat.set(16, 35);

const mat = {
  grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }),
  dirt: new THREE.MeshStandardMaterial({ map: dirtTex, roughness: .95 }),
  concrete: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: .8 }),
  water: new THREE.MeshStandardMaterial({ map: waterTex, roughness: .18, metalness: .05, color: 0x71bfca }),
  dark: new THREE.MeshStandardMaterial({ color: 0x18241d, roughness: .92 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x4e2d18, roughness: 1 }),
  pine: new THREE.MeshStandardMaterial({ color: 0x173f2b, roughness: .95 }),
  pine2: new THREE.MeshStandardMaterial({ color: 0x2b6336, roughness: .9 }),
  autumn: new THREE.MeshStandardMaterial({ color: 0xb95724, roughness: .95 }),
  autumn2: new THREE.MeshStandardMaterial({ color: 0xd58c2d, roughness: .95 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x404942, roughness: 1 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x704421, roughness: 1 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe9e5d6, roughness: .75 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xffbc1d, emissive: 0x673500, emissiveIntensity: .3, roughness: .4 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x28a8ff, emissive: 0x075d96, emissiveIntensity: 1.3, roughness: .3 }),
  car: new THREE.MeshStandardMaterial({ color: 0x3328a7, emissive: 0x160d5d, emissiveIntensity: .32, roughness: .45, metalness: .35 }),
  carAccent: new THREE.MeshStandardMaterial({ color: 0xe752d1, emissive: 0x631b8f, emissiveIntensity: .45, roughness: .35 }),
  tire: new THREE.MeshStandardMaterial({ color: 0x121416, roughness: .96 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x101e36, emissive: 0x071b3d, emissiveIntensity: .45, roughness: .2, metalness: .35 }),
};

const controlPoints = [
  new THREE.Vector3(0, 0.3, 0), new THREE.Vector3(0, 0.45, -48), new THREE.Vector3(15, 0.2, -105), new THREE.Vector3(-18, 0.4, -165),
  new THREE.Vector3(-34, 1.2, -225), new THREE.Vector3(1, 0.4, -280), new THREE.Vector3(52, 0.8, -332), new THREE.Vector3(85, 0.2, -388),
  new THREE.Vector3(42, 0.25, -438), new THREE.Vector3(-32, 0.3, -482), new THREE.Vector3(-90, 1.1, -530), new THREE.Vector3(-104, 0.5, -592),
  new THREE.Vector3(-68, 0.9, -652), new THREE.Vector3(10, 0.6, -716), new THREE.Vector3(86, 0.8, -778), new THREE.Vector3(147, 0.35, -837),
  new THREE.Vector3(125, 0.4, -900), new THREE.Vector3(60, 0.4, -958), new THREE.Vector3(-7, 0.8, -1018), new THREE.Vector3(-89, 0.5, -1074),
  new THREE.Vector3(-137, 1.0, -1135), new THREE.Vector3(-118, 0.65, -1200), new THREE.Vector3(-51, 0.55, -1261), new THREE.Vector3(36, 0.65, -1305),
  new THREE.Vector3(94, 0.6, -1360), new THREE.Vector3(52, 0.5, -1418), new THREE.Vector3(-31, 0.85, -1460), new THREE.Vector3(-76, 0.4, -1515),
];
const route = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', .35);
const routeSamples = 360;
const routePts = Array.from({ length: routeSamples + 1 }, (_, i) => route.getPoint(i / routeSamples));
const routeLength = route.getLength();
const sampleAt = (t) => route.getPointAt(clamp(t, 0, 1));
const tangentAt = (t) => route.getTangentAt(clamp(t, 0, 1)).normalize();
const lateralAt = (t) => new THREE.Vector3(-tangentAt(t).z, 0, tangentAt(t).x).normalize();
const terrainY = (t) => sampleAt(t).y;

// Procedural valley ground and distant mountain plates.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1450, 1900, 1, 1), mat.grass);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -1.55, -740);
ground.receiveShadow = true;
scene.add(ground);

const water = new THREE.Mesh(new THREE.PlaneGeometry(350, 540), mat.water);
water.rotation.x = -Math.PI / 2;
water.position.set(58, -1.18, -1060);
water.receiveShadow = true;
scene.add(water);

function makeMountain(x, z, sx, sy, sz, color) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  m.scale.set(sx, sy, sz); m.position.set(x, sy * .45 - 1, z); m.rotation.y = Math.random() * 1.5; scene.add(m); return m;
}
for (let i = 0; i < 22; i++) {
  const side = i % 2 ? 1 : -1;
  makeMountain(side * (250 + Math.random() * 110), -100 + i * -110, 65 + Math.random() * 80, 90 + Math.random() * 100, 100, i % 3 ? 0x506c69 : 0x6c7770);
}

// Road ribbon follows the exact route used by the car and minimap.
const roadVertices = [], roadUvs = [], roadIndices = [];
for (let i = 0; i <= routeSamples; i++) {
  const t = i / routeSamples, p = sampleAt(t), side = lateralAt(t);
  const width = 8.4 + Math.sin(t * 17) * .35;
  const y = p.y + .04;
  roadVertices.push(p.x - side.x * width, y, p.z - side.z * width, p.x + side.x * width, y, p.z + side.z * width);
  roadUvs.push(0, t * 25, 1, t * 25);
  if (i < routeSamples) { const n = i * 2; roadIndices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
}
const roadGeo = new THREE.BufferGeometry();
roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVertices, 3));
roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
roadGeo.setIndex(roadIndices); roadGeo.computeVertexNormals();
const road = new THREE.Mesh(roadGeo, mat.dirt); road.receiveShadow = true; scene.add(road);

function createCheckerLine(t) {
  const p = sampleAt(t), side = lateralAt(t), tan = tangentAt(t);
  const group = new THREE.Group(); group.position.copy(p); group.position.y += .09;
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), tan);
  const tileW = 1.15, tileD = 1.8;
  for (let i = -7; i < 7; i++) {
    const tile = new THREE.Mesh(new THREE.BoxGeometry(tileW, .035, tileD), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xefe9d9 : 0x171a18, roughness: .8 }));
    tile.position.set(i * tileW + tileW / 2, .015, 0); tile.castShadow = true; group.add(tile);
  }
  scene.add(group);
}
createCheckerLine(0.008); createCheckerLine(.996);

const shared = {
  trunk: new THREE.CylinderGeometry(.22, .35, 3.8, 6),
  pineA: new THREE.ConeGeometry(2.2, 5.8, 7), pineB: new THREE.ConeGeometry(1.65, 4.9, 7), pineC: new THREE.ConeGeometry(1.05, 3.8, 7),
  rock: new THREE.DodecahedronGeometry(1, 0),
  post: new THREE.CylinderGeometry(.11, .15, 1.6, 5), rail: new THREE.CylinderGeometry(.12, .12, 4.2, 6),
};

function makeTree(pos, scale, autumn = false, pine = false) {
  const g = new THREE.Group(); g.position.copy(pos); g.scale.setScalar(scale);
  const trunk = new THREE.Mesh(shared.trunk, mat.trunk); trunk.position.y = 1.8; trunk.castShadow = true; g.add(trunk);
  if (pine) {
    const a = new THREE.Mesh(shared.pineA, mat.pine), b = new THREE.Mesh(shared.pineB, mat.pine2), c = new THREE.Mesh(shared.pineC, mat.pine);
    a.position.y = 5.1; b.position.y = 7.2; c.position.y = 8.9; [a, b, c].forEach(x => { x.castShadow = true; g.add(x); });
  } else {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.8, 1), autumn ? (Math.random() > .5 ? mat.autumn : mat.autumn2) : mat.pine2);
    crown.position.y = 5.7; crown.scale.y = 1.25; crown.castShadow = true; g.add(crown);
  }
  scene.add(g); return g;
}

function makeRock(pos, scale = 1) {
  const r = new THREE.Mesh(shared.rock, mat.rock); r.position.copy(pos); r.position.y += scale * .45; r.scale.set(scale * 1.4, scale, scale * .9); r.rotation.set(Math.random(), Math.random(), Math.random()); r.castShadow = true; r.receiveShadow = true; scene.add(r); return r;
}

for (let i = 0; i < 205; i++) {
  const t = .015 + Math.random() * .97, p = sampleAt(t), side = lateralAt(t), far = 18 + Math.random() * 48;
  const sideSign = Math.random() > .5 ? 1 : -1;
  const pos = p.clone().addScaledVector(side, sideSign * far); pos.y = -1.2 + Math.random() * 1.2;
  if (Math.random() < .64) makeTree(pos, .75 + Math.random() * 1.35, Math.random() < .34, Math.random() < .58);
  else makeRock(pos, .7 + Math.random() * 2.8);
}

// Wooden valley fences, concentrated around the open farm and bridge approaches.
function addFence(t0, t1, sideSign) {
  for (let t = t0; t < t1; t += .014) {
    const p = sampleAt(t), s = lateralAt(t), pos = p.clone().addScaledVector(s, sideSign * 12.1); pos.y = p.y;
    const post = new THREE.Mesh(shared.post, mat.wood); post.position.copy(pos); post.position.y += .8; post.castShadow = true; scene.add(post);
    if (t > t0) {
      const prev = sampleAt(t - .014), mid = pos.clone().lerp(prev.clone().addScaledVector(s, sideSign * 12.1), .5); const rail = new THREE.Mesh(shared.rail, mat.wood);
      rail.position.copy(mid); rail.position.y += .9; rail.rotation.z = Math.PI / 2; rail.lookAt(pos.x, rail.position.y, pos.z); rail.castShadow = true; scene.add(rail);
    }
  }
}
addFence(.36, .55, 1); addFence(.58, .74, -1); addFence(.78, .94, 1);

// Farmhouse near the final open valley.
const house = new THREE.Group(); house.position.set(190, 0, -1320); house.rotation.y = -.18;
const houseBody = new THREE.Mesh(new THREE.BoxGeometry(26, 10, 18), new THREE.MeshStandardMaterial({ color: 0x8a5940, roughness: .92 })); houseBody.position.y = 5; houseBody.castShadow = true; house.add(houseBody);
const roof = new THREE.Mesh(new THREE.ConeGeometry(18, 9, 4), new THREE.MeshStandardMaterial({ color: 0x473b35, roughness: .9 })); roof.rotation.y = Math.PI / 4; roof.position.y = 14; roof.scale.z = .7; roof.castShadow = true; house.add(roof);
const door = new THREE.Mesh(new THREE.BoxGeometry(3, 5, .2), mat.dark); door.position.set(0, 2.5, 9.1); house.add(door); scene.add(house);

// Bridge and concrete dam section.
function makeBridge(t0, t1) {
  for (let t = t0; t < t1; t += .018) {
    const p = sampleAt(t), s = lateralAt(t);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(18, .55, 9), new THREE.MeshStandardMaterial({ color: 0x5e6b70, roughness: .85 }));
    beam.position.copy(p); beam.position.y -= .12; beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), tangentAt(t)); beam.castShadow = true; scene.add(beam);
    for (const sign of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7, 1.4), mat.concrete); pillar.position.copy(p).addScaledVector(s, sign * 6); pillar.position.y = -3.8; pillar.castShadow = true; scene.add(pillar);
    }
  }
}
makeBridge(.43, .48);

// Route objects: banana peels are hazards, blue orbs are boost pickups.
const hazards = [];
const pickups = [];
function makeHazard(t, offset = 0) {
  const p = sampleAt(t), s = lateralAt(t), g = new THREE.Group();
  g.position.copy(p).addScaledVector(s, offset); g.position.y += .25; g.rotation.y = Math.random() * TAU;
  for (let i = 0; i < 3; i++) {
    const peel = new THREE.Mesh(new THREE.TorusGeometry(.65, .16, 6, 12, Math.PI * .9), mat.yellow);
    peel.scale.set(1.1, .35, .7); peel.rotation.set(Math.PI / 2, i * 2.1, i * .35); peel.position.set((i - 1) * .34, i * .05, (i % 2) * .25); peel.castShadow = true; g.add(peel);
  }
  g.userData = { t, offset, hit: false }; scene.add(g); hazards.push(g);
}
function makePickup(t, offset = 0) {
  const p = sampleAt(t), s = lateralAt(t), g = new THREE.Group();
  g.position.copy(p).addScaledVector(s, offset); g.position.y += 1.2; g.userData = { t, offset, taken: false, baseY: g.position.y };
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.68, .12, 8, 18), mat.blue); ring.rotation.x = Math.PI / 2; ring.castShadow = true; g.add(ring);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(.43), mat.blue); core.castShadow = true; g.add(core); scene.add(g); pickups.push(g);
}
[[.12, -2.4], [.245, 3.3], [.37, -3.9], [.52, 2.8], [.66, -2], [.79, 3.6], [.9, -1.8]].forEach(x => makeHazard(x[0], x[1]));
[[.08, 2.2], [.19, -1.8], [.31, 1.4], [.45, -2.6], [.58, 2.8], [.72, -2.9], [.84, 1.8], [.94, -1.5]].forEach(x => makePickup(x[0], x[1]));

// Player buggy.
const player = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(2.65, .62, 4.3), mat.car); body.position.y = 1.0; body.castShadow = true; player.add(body);
const nose = new THREE.Mesh(new THREE.BoxGeometry(2.25, .25, 1.25), mat.carAccent); nose.position.set(0, 1.26, -1.3); nose.castShadow = true; player.add(nose);
const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, .85, 1.7), mat.glass); cabin.position.set(0, 1.65, .38); cabin.castShadow = true; player.add(cabin);
const spoiler = new THREE.Mesh(new THREE.BoxGeometry(3.05, .16, .35), mat.carAccent); spoiler.position.set(0, 1.65, 1.65); spoiler.castShadow = true; player.add(spoiler);
const wheelGeo = new THREE.CylinderGeometry(.53, .53, .32, 12); const wheels = [];
for (const x of [-1.28, 1.28]) for (const z of [-1.32, 1.32]) { const w = new THREE.Mesh(wheelGeo, mat.tire); w.rotation.z = Math.PI / 2; w.position.set(x, .58, z); w.castShadow = true; player.add(w); wheels.push(w); }
const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, .15, .15), new THREE.MeshStandardMaterial({ color: 0xff4f36, emissive: 0xff1700, emissiveIntensity: 1.8 })); lamp.position.set(0, .97, 2.17); player.add(lamp);
const exhaust = new THREE.PointLight(0xff6c23, 2.2, 7, 2); exhaust.position.set(0, .72, 2.4); player.add(exhaust); scene.add(player);

// Dust / boost particles.
const particleCount = 180;
const particlePos = new Float32Array(particleCount * 3), particleCol = new Float32Array(particleCount * 3), particleLife = new Float32Array(particleCount);
const particleGeo = new THREE.BufferGeometry(); particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3)); particleGeo.setAttribute('color', new THREE.BufferAttribute(particleCol, 3));
const particleMat = new THREE.PointsMaterial({ size: .28, vertexColors: true, transparent: true, opacity: .78, depthWrite: false, blending: THREE.AdditiveBlending });
const particles = new THREE.Points(particleGeo, particleMat); scene.add(particles);
function burstParticle(color = [1, .46, .1]) {
  for (let i = 0; i < particleCount; i++) if (particleLife[i] <= 0) { particleLife[i] = .45 + Math.random() * .75; const j = i * 3; particlePos[j] = player.position.x + (Math.random() - .5) * 1.2; particlePos[j + 1] = player.position.y + .5 + Math.random() * .25; particlePos[j + 2] = player.position.z + 2 + Math.random() * .9; particleCol[j] = color[0]; particleCol[j + 1] = color[1]; particleCol[j + 2] = color[2]; break; }
}
function updateParticles(dt, speed, boosting) {
  for (let i = 0; i < particleCount; i++) { const j = i * 3; if (particleLife[i] > 0) { particleLife[i] -= dt; particlePos[j + 1] += dt * .85; particlePos[j] += (Math.random() - .5) * dt * 2; particlePos[j + 2] += dt * (2 + speed * .08); } }
  if (speed > 8 && Math.random() < dt * (boosting ? 38 : 22)) burstParticle(boosting ? [1, .3, .08] : [.85, .65, .25]);
  particleGeo.attributes.position.needsUpdate = true; particleGeo.attributes.color.needsUpdate = true;
}

const keys = Object.create(null);
addEventListener('keydown', (e) => { keys[e.code] = true; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (e.code === 'KeyR') resetRun(true); });
addEventListener('keyup', (e) => { keys[e.code] = false; });

let audioCtx = null, engineOsc = null, engineGain = null;
function initAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new AudioContext(); engineOsc = audioCtx.createOscillator(); engineGain = audioCtx.createGain();
    engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 72; engineGain.gain.value = .0001; engineOsc.connect(engineGain).connect(audioCtx.destination); engineOsc.start();
  } catch (err) { audioCtx = null; }
}
function blip(freq = 500, duration = .12, gain = .04, type = 'triangle') {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(gain, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + duration); o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + duration);
}
function updateAudio(speed, boosting) { if (!audioCtx || !engineOsc) return; engineOsc.frequency.setTargetAtTime(68 + speed * 3.1 + (boosting ? 70 : 0), audioCtx.currentTime, .06); engineGain.gain.setTargetAtTime(.009 + speed / 2200, audioCtx.currentTime, .08); }

let state = 'idle', countdown = 0, raceTime = 0, progress = 0, lateral = 0, speed = 0, boost = 100, hits = 0, collected = 0, last = performance.now(), cameraShake = 0;
const message = $('message'), startScreen = $('start-screen'), finishScreen = $('finish-screen');
function showMessage(text, duration = .9, sub = '') { message.innerHTML = `${text}${sub ? `<span class="sub">${sub}</span>` : ''}`; message.classList.add('show'); setTimeout(() => message.classList.remove('show'), duration * 1000); }
function resetRun(start = false) {
  state = start ? 'countdown' : 'idle'; countdown = start ? 3.0 : 0; raceTime = 0; progress = 0; lateral = 0; speed = 0; boost = 100; hits = 0; collected = 0; cameraShake = 0;
  hazards.forEach(h => { h.userData.hit = false; h.visible = true; }); pickups.forEach(p => { p.userData.taken = false; p.visible = true; });
  startScreen.classList.toggle('visible', !start); finishScreen.classList.remove('visible');
  if (start) { initAudio(); showMessage('Auf die Plätze', .85); blip(280, .18, .07); }
  player.position.copy(sampleAt(0)); player.position.y += .22; player.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), tangentAt(0));
}
function startRace() { resetRun(true); }
function finishRace() { state = 'finished'; speed = 0; if (audioCtx) engineGain.gain.setTargetAtTime(.0001, audioCtx.currentTime, .2); blip(740, .34, .09); $('finish-time').textContent = formatTime(raceTime); $('finish-stats').textContent = `${collected} / ${pickups.length} boost cells collected  •  ${hits} hazard${hits === 1 ? '' : 's'} hit`; finishScreen.classList.add('visible'); }
$('start-btn').addEventListener('click', startRace); $('restart-btn').addEventListener('click', startRace);

function formatTime(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60), ms = Math.floor((t % 1) * 1000); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`; }
function headingAngle(t) { const tan = tangentAt(t); return Math.atan2(tan.x, -tan.z); }
function updateMinimap() {
  const c = $('minimap'), ctx = c.getContext('2d'), w = c.width, h = c.height; ctx.clearRect(0, 0, w, h); ctx.fillStyle = 'rgba(3,13,16,.38)'; ctx.fillRect(0, 0, w, h);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity; routePts.forEach(p => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); });
  const pad = 14, sx = (w - pad * 2) / (maxX - minX), sy = (h - pad * 2) / (maxZ - minZ), sc = Math.min(sx, sy);
  const map = p => [pad + (p.x - minX) * sc, h - pad - (p.z - minZ) * sc];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.24)'; ctx.lineWidth = 10; ctx.beginPath(); routePts.forEach((p, i) => { const [x, y] = map(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,222,155,.75)'; ctx.lineWidth = 2; ctx.beginPath(); routePts.forEach((p, i) => { const [x, y] = map(p); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke();
  pickups.forEach(p => { if (!p.visible) return; const [x, y] = map(sampleAt(p.userData.t)); ctx.fillStyle = '#27baff'; ctx.beginPath(); ctx.arc(x, y, 2.1, 0, TAU); ctx.fill(); });
  const [px, py] = map(player.position); ctx.fillStyle = '#ff6331'; ctx.beginPath(); ctx.arc(px, py, 4.2, 0, TAU); ctx.fill();
}

function updateHud() {
  $('timer').textContent = formatTime(raceTime);
  $('boost-value').firstChild.textContent = Math.round(boost);
  $('boost-gauge').style.background = `conic-gradient(from 225deg, #ffd51c 0deg, #ff7417 ${boost * 1.8}deg, rgba(10,15,16,.35) ${boost * 1.8}deg 180deg, transparent 180deg)`;
  const angle = headingAngle(progress); $('direction').style.transform = `translateX(-50%) rotate(${angle * 0.22}rad)`;
  updateMinimap();
}

function updateRace(dt) {
  if (state === 'countdown') {
    countdown -= dt;
    if (countdown <= 2.05 && countdown > 1.05 && !message.classList.contains('show')) { showMessage('Fertig?', .85); blip(370, .16, .06); }
    if (countdown <= 1.05 && countdown > 0.0 && !message.classList.contains('show')) { showMessage('Los!', .9); blip(620, .22, .08); }
    if (countdown <= 0) { state = 'racing'; raceTime = 0; }
    return;
  }
  if (state !== 'racing') return;
  raceTime += dt;
  const throttle = keys.KeyW || keys.ArrowUp, brake = keys.KeyS || keys.ArrowDown;
  const steer = (keys.KeyA || keys.ArrowLeft ? -1 : 0) + (keys.KeyD || keys.ArrowRight ? 1 : 0);
  const boosting = (keys.Space || keys.ShiftLeft || keys.ShiftRight) && boost > 0.5 && !brake;
  const target = brake ? 2 : boosting ? 61 : throttle ? 43 : 25;
  speed = lerp(speed, target, 1 - Math.exp(-dt * (boosting ? 3.8 : 2.4)));
  if (boosting) { boost = clamp(boost - dt * 25, 0, 100); exhaust.intensity = 5.6; exhaust.color.setHex(0xff3a12); } else { boost = clamp(boost + dt * (throttle ? 4.1 : 7.5), 0, 100); exhaust.intensity = 2.2; exhaust.color.setHex(0xff6c23); }
  if (brake) speed = Math.max(0, speed - dt * 12);
  lateral += steer * dt * (4.4 + speed * .055); lateral *= Math.exp(-dt * (Math.abs(steer) ? .15 : 1.1)); lateral = clamp(lateral, -9.5, 9.5);
  const offroad = Math.abs(lateral) > 7.0; if (offroad) speed = Math.min(speed, 29);
  progress += speed * dt / routeLength; if (progress >= .995) { progress = .995; finishRace(); return; }
  const p = sampleAt(progress), s = lateralAt(progress), tan = tangentAt(progress); player.position.copy(p).addScaledVector(s, lateral); player.position.y += .22; player.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), tan), 1 - Math.exp(-dt * 10));
  wheels.forEach(w => { w.rotation.x -= speed * dt * .6; });
  hazards.forEach(h => {
    if (!h.visible || h.userData.hit) return;
    const dp = Math.abs(h.userData.t - progress) * routeLength;
    if (dp < 4.2 && Math.abs(h.userData.offset - lateral) < 2.7) { h.userData.hit = true; hits++; speed *= .38; lateral += h.userData.offset > 0 ? -1.4 : 1.4; cameraShake = .28; blip(105, .16, .08, 'square'); }
  });
  pickups.forEach(pk => {
    if (!pk.visible || pk.userData.taken) return;
    const dp = Math.abs(pk.userData.t - progress) * routeLength;
    if (dp < 4 && Math.abs(pk.userData.offset - lateral) < 2.6) { pk.userData.taken = true; pk.visible = false; collected++; boost = clamp(boost + 27, 0, 100); burstParticle([.1, .7, 1]); blip(850, .12, .05); }
  });
  updateAudio(speed, boosting); updateParticles(dt, speed, boosting);
}

function updateScene(dt) {
  const targetP = sampleAt(progress), targetT = tangentAt(progress), back = targetT.clone().multiplyScalar(-10.6), camTarget = targetP.clone().addScaledVector(targetT, 5.5); camTarget.y += 2.5;
  const desiredCam = targetP.clone().add(back); desiredCam.y += 4.8 + Math.min(speed * .018, 1.1); desiredCam.addScaledVector(lateralAt(progress), lateral * .42);
  camera.position.lerp(desiredCam, 1 - Math.exp(-dt * 5.2)); if (cameraShake > 0) { cameraShake = Math.max(0, cameraShake - dt); camera.position.x += (Math.random() - .5) * cameraShake; camera.position.y += (Math.random() - .5) * cameraShake; }
  camera.lookAt(camTarget);
  hazards.forEach((h, i) => { if (h.visible) h.rotation.y += dt * (i % 2 ? -1.4 : 1.4); });
  pickups.forEach((p, i) => { if (p.visible) { p.rotation.y += dt * 2.8; p.rotation.x += dt * (i % 2 ? 1 : -1); p.position.y = p.userData.baseY + Math.sin(performance.now() * .003 + i) * .23; } });
  updateHud();
}

function tick(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; updateRace(dt); updateScene(dt); renderer.render(scene, camera); requestAnimationFrame(tick); }
resetRun(false); updateHud(); requestAnimationFrame(tick);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
