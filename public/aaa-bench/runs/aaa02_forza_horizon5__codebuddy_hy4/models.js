import * as THREE from 'three';
import {
  makeCarPaint, makeGlass, makeTire, makeBanner, makeCheckpointFlag,
  makePlate, makeGlow, makeChevron
} from './textures.js';

// ---------- helpers ----------
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const _matCache = new Map();
function mat(color, opts = {}) {
  const key = color + '|' + JSON.stringify(opts);
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.1, ...opts });
    _matCache.set(key, m);
  }
  return m;
}

// Loft a rounded-rect cross-section along the car's length (Z axis).
// rings: [{z, hw, top, bot}] from front (-Z) to rear (+Z)
function loft(rings, material, segments = 20, exponent = 0.62) {
  const pos = [], idx = [], uvs = [];
  const R = rings.length;
  for (let r = 0; r < R; r++) {
    const ring = rings[r];
    const halfH = (ring.top - ring.bot) / 2;
    const cy = (ring.top + ring.bot) / 2;
    for (let s = 0; s <= segments; s++) {
      const t = s / segments * Math.PI * 2;
      const c = Math.cos(t), sn = Math.sin(t);
      const wx = ring.hw * Math.sign(c) * Math.pow(Math.abs(c), exponent);
      const hy = halfH * Math.sign(sn) * Math.pow(Math.abs(sn), exponent);
      pos.push(wx, cy + hy, ring.z);
      uvs.push(s / segments, r / (R - 1));
    }
  }
  const stride = segments + 1;
  for (let r = 0; r < R - 1; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  // caps
  const frontCenter = pos.length / 3;
  pos.push(0, (rings[0].top + rings[0].bot) / 2, rings[0].z); uvs.push(0.5, 0.5);
  const rearCenter = pos.length / 3;
  pos.push(0, (rings[R - 1].top + rings[R - 1].bot) / 2, rings[R - 1].z); uvs.push(0.5, 0.5);
  for (let s = 0; s < segments; s++) {
    idx.push(frontCenter, s + 1, s);
    const base = (R - 1) * stride;
    idx.push(rearCenter, base + s, base + s + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, material);
}

function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}
function cyl(rt, rb, h, m, seg = 16, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  mesh.position.set(x, y, z);
  return mesh;
}

// ---------- wheel ----------
function makeWheel() {
  const g = new THREE.Group();
  const tire = makeTire();
  const tireMat = new THREE.MeshStandardMaterial({ map: tire, roughness: 0.9, color: 0x222224 });
  const t = cyl(0.42, 0.42, 0.30, tireMat, 20);
  t.rotation.z = Math.PI / 2;
  t.castShadow = true;
  g.add(t);
  // rim face (both sides)
  const rimMat = mat(0xb8bcc4, { metalness: 0.85, roughness: 0.28 });
  for (const sx of [-1, 1]) {
    const disc = cyl(0.30, 0.30, 0.02, rimMat, 20, sx * 0.155, 0, 0);
    disc.rotation.z = Math.PI / 2;
    g.add(disc);
    // 5 spokes
    for (let i = 0; i < 5; i++) {
      const spoke = box(0.055, 0.27, 0.03, rimMat, sx * 0.17, 0, 0);
      spoke.rotation.x = i * Math.PI * 2 / 5;
      // position spoke radially
      const a = i * Math.PI * 2 / 5;
      spoke.position.set(sx * 0.17, Math.cos(a) * 0.12, Math.sin(a) * 0.12);
      g.add(spoke);
    }
    const hub = cyl(0.075, 0.075, 0.035, mat(0x44464a, { metalness: 0.7 }), 12, sx * 0.175, 0, 0);
    hub.rotation.z = Math.PI / 2; g.add(hub);
  }
  // brake disc + red caliper hint
  const brake = cyl(0.24, 0.24, 0.015, mat(0x6a6a6e, { metalness: 0.6, roughness: 0.5 }), 16, 0, 0, 0);
  brake.rotation.z = Math.PI / 2; g.add(brake);
  return g;
}

// ---------- full car ----------
// opts: { primary, secondary (lower/two-tone), accent, hero }
export function makeCar(opts = {}) {
  const primary = opts.primary ?? 0x2c2e34;
  const secondary = opts.secondary ?? 0xe9e9ec;
  const accent = opts.accent ?? 0xcf2a1c;
  const car = new THREE.Group();

  const paintMat = new THREE.MeshStandardMaterial({
    map: makeCarPaint(primary), color: 0xffffff, roughness: 0.32, metalness: 0.55,
  });
  const paintMat2 = new THREE.MeshStandardMaterial({
    map: makeCarPaint(secondary), color: 0xffffff, roughness: 0.38, metalness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    map: makeGlass(), color: 0x99aec2, roughness: 0.12, metalness: 0.5,
    transparent: true, opacity: 0.92, envMapIntensity: 1,
  });
  const darkMat = mat(0x141518, { roughness: 0.6 });
  const chromeMat = mat(0xc9ccd2, { metalness: 0.9, roughness: 0.2 });
  const redLens = new THREE.MeshStandardMaterial({ color: 0x8c0f0a, emissive: 0xff2a14, emissiveIntensity: 0.55, roughness: 0.3 });
  const whiteLens = new THREE.MeshStandardMaterial({ color: 0xf6f7ff, emissive: 0xcfe0ff, emissiveIntensity: 0.5, roughness: 0.25 });
  const plateTex = makePlate();
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5, metalness: 0.15 });

  // ---- main lower body (belt line ~0.86) ----
  const lower = loft([
    { z: -2.32, hw: 0.80, top: 0.60, bot: 0.30 },
    { z: -2.10, hw: 0.92, top: 0.72, bot: 0.26 },
    { z: -1.60, hw: 0.98, top: 0.82, bot: 0.24 },
    { z: -0.80, hw: 0.99, top: 0.86, bot: 0.24 },
    { z: 0.20, hw: 0.99, top: 0.86, bot: 0.24 },
    { z: 1.30, hw: 0.99, top: 0.86, bot: 0.24 },
    { z: 2.10, hw: 0.95, top: 0.84, bot: 0.26 },
    { z: 2.32, hw: 0.84, top: 0.74, bot: 0.30 },
  ], paintMat);
  lower.castShadow = true; lower.receiveShadow = true;
  car.add(lower);

  // ---- two-tone lower white panels (rocker + bumpers) ----
  // side skirts
  for (const sx of [-1, 1]) {
    const skirt = box(0.10, 0.16, 3.9, paintMat2, sx * 0.96, 0.32, 0.0);
    car.add(skirt);
  }
  // front lower splitter
  car.add(box(1.7, 0.14, 0.45, paintMat2, 0, 0.30, -2.12));
  // rear bumper white panel
  const rearPanel = box(1.72, 0.30, 0.12, paintMat2, 0, 0.60, 2.30);
  car.add(rearPanel);

  // ---- cabin / greenhouse (glass) ----
  const cabin = loft([
    { z: -0.85, hw: 0.80, top: 0.88, bot: 0.84 },
    { z: -0.35, hw: 0.84, top: 1.10, bot: 0.84 },
    { z: 0.10, hw: 0.85, top: 1.34, bot: 0.84 },
    { z: 0.85, hw: 0.84, top: 1.36, bot: 0.84 },
    { z: 1.45, hw: 0.80, top: 1.20, bot: 0.84 },
    { z: 1.95, hw: 0.70, top: 0.90, bot: 0.84 },
  ], glassMat, 20, 0.7);
  car.add(cabin);
  // painted roof panel
  const roof = box(1.44, 0.06, 1.35, paintMat, 0, 1.35, 0.45);
  car.add(roof);
  // A / B / C pillars (thin)
  const pillarMat = mat(primary, { roughness: 0.4, metalness: 0.4 });
  for (const sx of [-1, 1]) {
    const aP = box(0.07, 0.5, 0.09, pillarMat, sx * 0.82, 1.10, -0.30); aP.rotation.x = -0.5; car.add(aP);
    const bP = box(0.07, 0.5, 0.07, pillarMat, sx * 0.84, 1.10, 0.80); car.add(bP);
    const cP = box(0.07, 0.4, 0.09, pillarMat, sx * 0.72, 1.08, 1.55); cP.rotation.x = 0.7; car.add(cP);
  }

  // ---- front details: grille, headlights, intakes ----
  const grille = box(1.25, 0.34, 0.06, darkMat, 0, 0.55, -2.30);
  car.add(grille);
  // vertical grille slats
  for (let i = -5; i <= 5; i++) car.add(box(0.05, 0.30, 0.07, chromeMat, i * 0.1, 0.55, -2.34));
  for (const sx of [-1, 1]) {
    const hl = box(0.52, 0.16, 0.10, whiteLens, sx * 0.58, 0.66, -2.28);
    car.add(hl);
    const intake = box(0.40, 0.18, 0.08, darkMat, sx * 0.62, 0.36, -2.28);
    car.add(intake);
  }

  // ---- rear details ----
  // tail light bar (thin red strip across)
  const tailBar = box(1.55, 0.10, 0.06, redLens, 0, 0.79, 2.33);
  car.add(tailBar);
  for (const sx of [-1, 1]) {
    const tl = box(0.46, 0.17, 0.08, redLens, sx * 0.60, 0.76, 2.32);
    car.add(tl);
  }
  // black diffuser
  car.add(box(1.6, 0.22, 0.18, darkMat, 0, 0.36, 2.30));
  // exhaust tips
  for (const sx of [-1, 1]) {
    const ex = cyl(0.075, 0.075, 0.18, chromeMat, 10, sx * 0.55, 0.34, 2.40);
    ex.rotation.x = Math.PI / 2; car.add(ex);
  }
  // license plate
  const plate = box(0.62, 0.16, 0.03, plateMat, 0, 0.60, 2.38);
  car.add(plate);
  // small badge
  car.add(box(0.22, 0.06, 0.04, chromeMat, 0, 0.92, 2.34));

  // ---- rear wing / spoiler ----
  const wingMat = mat(primary, { metalness: 0.5, roughness: 0.35 });
  const wing = box(1.72, 0.07, 0.34, wingMat, 0, 1.02, 2.12);
  car.add(wing);
  for (const sx of [-1, 1]) {
    car.add(box(0.07, 0.24, 0.10, wingMat, sx * 0.72, 0.90, 2.08));
    const endplate = box(0.04, 0.16, 0.32, darkMat, sx * 0.86, 1.04, 2.12);
    car.add(endplate);
  }

  // ---- mirrors ----
  for (const sx of [-1, 1]) {
    car.add(box(0.20, 0.10, 0.12, paintMat, sx * 1.02, 0.92, -0.55));
  }

  // ---- wheels ----
  const wheels = [];
  const wheelZ = [-1.45, 1.5];
  for (const wz of wheelZ) for (const sx of [-1, 1]) {
    const w = makeWheel();
    w.position.set(sx * 0.94, 0.42, wz);
    car.add(w);
    wheels.push({ mesh: w, front: wz < 0, sx });
  }

  // ---- underbody glow / brake light state ----
  const brakeLight = new THREE.MeshStandardMaterial({ color: 0x6a0a06, emissive: 0xff1200, emissiveIntensity: 0.2, roughness: 0.3 });
  const brakeBar = box(1.5, 0.05, 0.02, brakeLight, 0, 0.96, 2.30);
  car.add(brakeBar);

  // soft contact shadow disc (grounded shadow)
  const shadowTex = makeGlow(0x000000);
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.0),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.45, depthWrite: false, color: 0x000000 })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.02;
  car.add(contact);

  car.userData = { wheels, brakeLight, tailBar, redLens, whiteLens, primary, secondary, accent };
  return car;
}

// ---------- scenery ----------
function rand(seed) { let s = seed >>> 0; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export function makeCactus(scale = 1) {
  const g = new THREE.Group();
  const green = mat(0x4b6b34, { roughness: 0.85 });
  const greenDark = mat(0x3a5628, { roughness: 0.9 });
  const trunk = cyl(0.30, 0.38, 4.2, green, 10, 0, 2.1, 0);
  trunk.castShadow = true; g.add(trunk);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.30, 10, 8), green);
  cap.position.y = 4.2; cap.scale.y = 0.7; g.add(cap);
  // arms
  const r = rand(Math.floor(scale * 1000) + 7);
  const nArms = 1 + Math.floor(r() * 3);
  for (let i = 0; i < nArms; i++) {
    const side = r() > 0.5 ? 1 : -1;
    const h = 1.4 + r() * 1.6;
    const arm = new THREE.Group();
    const horiz = cyl(0.16, 0.18, 0.9, green, 8, side * 0.45, h, 0);
    horiz.rotation.z = Math.PI / 2; arm.add(horiz);
    const vert = cyl(0.16, 0.18, 1.5, green, 8, side * 0.9, h + 0.75, 0);
    vert.castShadow = true; arm.add(vert);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), green);
    tip.position.set(side * 0.9, h + 1.5, 0); arm.add(tip);
    g.add(arm);
  }
  // rib lines
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const rib = box(0.02, 4.0, 0.02, greenDark, Math.cos(a) * 0.31, 2.1, Math.sin(a) * 0.31);
    g.add(rib);
  }
  g.scale.setScalar(scale);
  return g;
}

export function makePalm(scale = 1) {
  const g = new THREE.Group();
  const trunkMat = mat(0x7a6141, { roughness: 0.95 });
  const trunk = cyl(0.16, 0.28, 5.4, trunkMat, 8, 0, 2.7, 0);
  trunk.castShadow = true; g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4c7a35, roughness: 0.85, side: THREE.DoubleSide });
  const r = rand(31);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.7), leafMat);
    leaf.position.set(Math.cos(a) * 1.0, 5.3, Math.sin(a) * 1.0);
    leaf.rotation.set(-0.5 - r() * 0.3, -a, 0.2);
    g.add(leaf);
  }
  g.scale.setScalar(scale);
  return g;
}

export function makeScrub(scale = 1) {
  const g = new THREE.Group();
  const m = mat(0x6b7440, { roughness: 1 });
  const r = rand(Math.floor(scale * 997) + 3);
  const n = 4 + Math.floor(r() * 4);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + r() * 0.35, 0), m);
    b.position.set((r() - 0.5) * 0.9, 0.3 + r() * 0.25, (r() - 0.5) * 0.9);
    b.scale.y = 0.7; g.add(b);
  }
  g.scale.setScalar(scale);
  return g;
}

export function makeRock(scale = 1) {
  const m = mat(0x9a8767, { roughness: 1 });
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 0), m);
  rock.scale.set(1 + Math.random() * 0.6, 0.6, 1);
  rock.castShadow = true;
  rock.scale.multiplyScalar(scale);
  return rock;
}

export function makePole() {
  const g = new THREE.Group();
  const m = mat(0x3a3a38, { metalness: 0.3 });
  const pole = cyl(0.07, 0.10, 7.0, m, 8, 0, 3.5, 0);
  pole.castShadow = true; g.add(pole);
  const arm = box(1.4, 0.08, 0.08, m, 0.5, 6.8, 0); g.add(arm);
  return g;
}

export function makeTent(scale = 1) {
  const g = new THREE.Group();
  const white = mat(0xf2f0ea, { roughness: 0.9, side: THREE.DoubleSide });
  const base = box(5, 0.2, 4, mat(0xdedbd0), 0, 0.1, 0); g.add(base);
  // peaked roof: two slanted planes + triangular gables
  const roofGeo = new THREE.BufferGeometry();
  const hw = 2.7, hd = 2.2, peak = 3.4, wall = 1.6;
  const v = [
    -hw, wall, -hd, hw, wall, -hd, 0, peak, -hd,
    -hw, wall, hd, hw, wall, hd, 0, peak, hd,
  ];
  roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  roofGeo.setIndex([0, 1, 2, 5, 3, 4, 0, 3, 5, 0, 5, 2, 2, 5, 4, 2, 4, 1]);
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, white);
  roof.castShadow = true; g.add(roof);
  // side walls
  for (const sx of [-1, 1]) g.add(box(0.08, wall, hd * 2, white, sx * hw, wall / 2, 0));
  g.scale.setScalar(scale);
  return g;
}

export function makeFlagBanner(text, c1, c2, height = 6) {
  const g = new THREE.Group();
  const poleMat = mat(0x9aa0a6, { metalness: 0.6, roughness: 0.4 });
  const pole = cyl(0.04, 0.05, height, poleMat, 8, 0, height / 2, 0);
  g.add(pole);
  const flagMat = new THREE.MeshStandardMaterial({ map: makeBanner(text, c1, c2), side: THREE.DoubleSide, roughness: 0.85, transparent: true });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, height * 0.62), flagMat);
  flag.position.set(0.48, height * 0.6, 0);
  g.add(flag);
  return g;
}

export function makeCheckpointPole() {
  const g = new THREE.Group();
  const poleMat = mat(0x2a2a2c, { metalness: 0.5 });
  const pole = cyl(0.10, 0.13, 6.0, poleMat, 8, 0, 3.0, 0);
  g.add(pole);
  const flagMat = new THREE.MeshStandardMaterial({ map: makeCheckpointFlag(), side: THREE.DoubleSide, roughness: 0.8 });
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 3.6), flagMat);
  flag.position.set(0.44, 3.6, 0);
  g.add(flag);
  // top glow orb (pink)
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xff4fae, emissive: 0xff2a9a, emissiveIntensity: 1.4 }));
  orb.position.y = 6.1; g.add(orb);
  g.userData.orb = orb;
  return g;
}

// A whole pink checkpoint gate spanning the road, with arch beam + banners.
export function makeGate(width = 14) {
  const g = new THREE.Group();
  const pink = new THREE.MeshStandardMaterial({ color: 0xe83f96, emissive: 0x8a1552, emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.3 });
  const frameMat = mat(0x1e1e22, { metalness: 0.5, roughness: 0.4 });
  const half = width / 2;
  for (const sx of [-1, 1]) {
    const post = cyl(0.22, 0.26, 6.2, frameMat, 10, sx * half, 3.1, 0);
    g.add(post);
    // glowing strip on post
    const strip = box(0.10, 5.6, 0.10, pink, sx * half, 3.1, 0.24);
    g.add(strip);
    const foot = box(0.9, 0.3, 0.9, frameMat, sx * half, 0.15, 0);
    g.add(foot);
  }
  const beam = box(width + 0.5, 0.5, 0.5, frameMat, 0, 6.0, 0);
  g.add(beam);
  const beamGlow = box(width, 0.22, 0.55, pink, 0, 5.78, 0);
  g.add(beamGlow);
  // side banner flags
  for (const sx of [-1, 1]) {
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 2.4),
      new THREE.MeshStandardMaterial({ map: makeBanner('CHECKPOINT', '#e83f96', '#7a1466'), side: THREE.DoubleSide, transparent: true }));
    bm.position.set(sx * (half - 0.7), 4.3, 0.3);
    g.add(bm);
  }
  // floating glow orbs along beam
  const orbs = [];
  for (let i = -4; i <= 4; i++) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff6fc0 }));
    o.position.set(i * 1.4, 6.0, 0.36);
    g.add(o); orbs.push(o);
  }
  g.userData = { pink, orbs, beamGlow };
  return g;
}

// Festival arch / big structure at start-finish.
export function makeFestivalArch(width = 22) {
  const g = new THREE.Group();
  const metal = mat(0x2b2d33, { metalness: 0.6, roughness: 0.4 });
  const half = width / 2;
  for (const sx of [-1, 1]) {
    const leg = cyl(0.5, 0.65, 9.0, metal, 10, sx * half, 4.5, 0);
    g.add(leg);
    g.add(box(1.6, 0.5, 1.6, metal, sx * half, 0.25, 0));
  }
  const top = box(width + 1, 1.4, 1.2, metal, 0, 9.0, 0); g.add(top);
  // banner panel
  const bannerMat = new THREE.MeshStandardMaterial({
    map: makeBanner('HORIZON FESTIVAL', '#11a7cc', '#0b3f8a'), side: THREE.DoubleSide, roughness: 0.8,
  });
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(width - 2, 2.4), bannerMat);
  banner.position.set(0, 8.0, 0.7); g.add(banner);
  // triangle festival flags on top
  const flagColors = [0x18b6d8, 0xe83f96, 0xb6e21b, 0xf3c020];
  for (let i = 0; i < 14; i++) {
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 3),
      new THREE.MeshStandardMaterial({ color: flagColors[i % 4], side: THREE.DoubleSide }));
    tri.position.set(-width / 2 + 1 + i * (width - 2) / 13, 10.2, 0);
    tri.rotation.z = Math.PI; g.add(tri);
  }
  return g;
}

// Distant mountain silhouettes (low-poly cones) for the horizon.
export function makeMountains() {
  const g = new THREE.Group();
  const m = mat(0x8a9aa0, { roughness: 1, flatShading: true });
  const m2 = mat(0x6e8088, { roughness: 1, flatShading: true });
  const r = rand(404);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    const dist = 700 + r() * 180;
    const h = 40 + r() * 70;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(30 + r() * 40, h, 5), i % 2 ? m : m2);
    cone.position.set(Math.cos(a) * dist, h / 2 - 6, Math.sin(a) * dist);
    g.add(cone);
  }
  return g;
}

// Cloud sprites floating high.
export function makeClouds() {
  const g = new THREE.Group();
  const tex = makeGlow(0xffffff);
  const r = rand(808);
  for (let i = 0; i < 26; i++) {
    const a = r() * Math.PI * 2, dist = 250 + r() * 500;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.5 + r() * 0.3, depthWrite: false }));
    s.position.set(Math.cos(a) * dist, 90 + r() * 70, Math.sin(a) * dist);
    s.scale.set(90 + r() * 90, 28 + r() * 22, 1);
    g.add(s);
  }
  return g;
}

// Chevron board on a standalone post.
export function makeChevronBoard() {
  const g = new THREE.Group();
  const post = cyl(0.08, 0.08, 2.0, mat(0x3a3a38), 8, 0, 1.0, 0); g.add(post);
  const boardMat = new THREE.MeshBasicMaterial({ map: makeChevron(), side: THREE.DoubleSide });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.0), boardMat);
  board.position.y = 2.0; g.add(board);
  return g;
}
