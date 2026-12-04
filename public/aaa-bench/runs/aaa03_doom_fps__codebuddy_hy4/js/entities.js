// entities.js — sculpted demons, weapon viewmodel, pickups, projectile/decal FX
import * as THREE from '../../../_shared/three.module.js';
import { materials, mesh, box, cyl, sph, rand, randInt, pick, glowMaterial } from './util.js';

const M = () => materials();

// ---------------------------------------------------------------------------
// DEMON — multi-part sculpted brute. Returns a group with animation handles.
// type: 'imp' | 'brute' | 'boss'
// ---------------------------------------------------------------------------
export function buildDemon(type) {
  const m = M();
  const cfg = {
    imp:   { scale: 0.85, body: m.flesh,    plate: m.fleshDark, horn: m.bone, eye: 0xff6a20, weak: 0x66ff44, hp: 40,  speed: 3.4, glow: 0xff4a18 },
    brute: { scale: 1.25, body: m.flesh,    plate: m.armor,     horn: m.bone, eye: 0xff3010, weak: 0x66ff44, hp: 110, speed: 2.4, glow: 0xff2a08 },
    boss:  { scale: 1.9,  body: m.fleshDark,plate: m.armor,     horn: m.bone, eye: 0xff2010, weak: 0x88ff44, hp: 420, speed: 1.8, glow: 0xff1800 },
  }[type];

  const g = new THREE.Group();
  const parts = {};
  const S = cfg.scale;

  // ---- Torso: layered sculpted mass ----
  const torso = new THREE.Group();
  g.add(torso); parts.torso = torso;
  // ribcage
  const chest = mesh(sph(0.95, 16, 12), cfg.body, 0, 0, 0);
  chest.scale.set(1.15, 1.15, 0.8);
  torso.add(chest);
  // abdominal plates
  for (let i = 0; i < 3; i++) {
    const ab = mesh(sph(0.62 - i * 0.08, 12, 10), cfg.body, 0, -0.55 - i * 0.42, 0.05);
    ab.scale.set(1.1, 0.65, 0.85);
    torso.add(ab);
    const ridge = mesh(box(0.7, 0.14, 0.5), cfg.plate, 0, -0.55 - i * 0.42, 0.42);
    torso.add(ridge);
  }
  // pectorals
  for (let s = -1; s <= 1; s += 2) {
    const pec = mesh(sph(0.5, 12, 10), cfg.body, s * 0.42, 0.35, 0.35);
    pec.scale.set(1.0, 0.75, 0.7);
    torso.add(pec);
  }
  // shoulder armor / pauldrons
  for (let s = -1; s <= 1; s += 2) {
    const sh = mesh(new THREE.DodecahedronGeometry(0.55, 0), cfg.plate, s * 1.05, 0.55, 0);
    sh.scale.set(1.2, 0.9, 1.1);
    sh.rotation.z = s * 0.3;
    torso.add(sh);
    // spikes off pauldron
    for (let k = 0; k < 3; k++) {
      const sp = mesh(cyl(0.02, 0.13, 0.6, 5), cfg.horn, s * (1.15 + k * 0.12), 0.85 + k * 0.12, (k - 1) * 0.35);
      sp.rotation.z = s * (0.5 + k * 0.2);
      torso.add(sp);
    }
  }
  // spine ridges down the back
  for (let i = 0; i < 5; i++) {
    const sp = mesh(cyl(0.02, 0.2, 0.5, 5), cfg.horn, 0, 0.7 - i * 0.42, -0.7);
    sp.rotation.x = -0.5;
    torso.add(sp);
  }

  // ---- Head: horned skull with glowing weak point ----
  const head = new THREE.Group();
  head.position.set(0, 1.55, 0.1);
  g.add(head); parts.head = head;
  const skull = mesh(sph(0.52, 14, 12), cfg.body, 0, 0, 0);
  skull.scale.set(1.05, 1.0, 0.95);
  head.add(skull);
  // brow ridge
  const brow = mesh(box(0.9, 0.2, 0.45), cfg.plate, 0, 0.18, 0.35);
  brow.rotation.x = -0.15;
  head.add(brow);
  // jaw / muzzle
  const jaw = mesh(box(0.6, 0.3, 0.55), cfg.plate, 0, -0.32, 0.32);
  head.add(jaw);
  // teeth
  for (let i = -2; i <= 2; i++) {
    head.add(mesh(cyl(0.02, 0.06, 0.18, 4), m.bone, i * 0.12, -0.22, 0.6));
  }
  // glowing eyes
  const eyes = [];
  for (let s = -1; s <= 1; s += 2) {
    const eye = mesh(sph(0.11, 8, 8), new THREE.MeshBasicMaterial({ color: cfg.eye }), s * 0.22, 0.08, 0.46);
    head.add(eye); eyes.push(eye);
    const eg = new THREE.Sprite(glowMaterial(cfg.eye, 0.9, 1.5));
    eg.position.copy(eye.position); eg.position.z += 0.05; eg.scale.set(0.55, 0.55, 1);
    head.add(eg);
  }
  // horns
  for (let s = -1; s <= 1; s += 2) {
    const horn = mesh(cyl(0.02, 0.2, 0.95, 7), cfg.horn, s * 0.4, 0.6, -0.1);
    horn.rotation.z = -s * 0.5; horn.rotation.x = -0.2;
    head.add(horn);
    const tip = mesh(cyl(0.02, 0.1, 0.4, 6), cfg.horn, s * 0.62, 1.0, -0.2);
    tip.rotation.z = -s * 0.9;
    head.add(tip);
  }
  // WEAK POINT: glowing green rune core (glory-kill target)
  const weak = mesh(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: cfg.weak }), 0, 0.1, 0.5);
  head.add(weak); parts.weak = weak;
  const weakGlow = new THREE.Sprite(glowMaterial(cfg.weak, 0.85, 2));
  weakGlow.position.copy(weak.position); weakGlow.scale.set(1.2, 1.2, 1);
  head.add(weakGlow); parts.weakGlow = weakGlow;

  // ---- Arms (animated swing) ----
  const arms = [];
  for (let s = -1; s <= 1; s += 2) {
    const arm = new THREE.Group();
    arm.position.set(s * 1.05, 0.6, 0);
    g.add(arm); arms.push({ g: arm, s });
    const upper = mesh(cyl(0.28, 0.22, 0.9, 8), cfg.body, 0, -0.45, 0);
    upper.rotation.z = s * 0.12; arm.add(upper);
    const elbow = mesh(new THREE.DodecahedronGeometry(0.3, 0), cfg.plate, 0, -0.9, 0);
    arm.add(elbow);
    const fore = mesh(cyl(0.3, 0.24, 0.85, 8), cfg.body, s * 0.08, -1.35, 0);
    fore.rotation.z = -s * 0.15; arm.add(fore);
    // forearm armor plates
    for (let k = 0; k < 3; k++) {
      const ap = mesh(box(0.5, 0.12, 0.55), cfg.plate, s * 0.08, -1.1 - k * 0.22, 0.05);
      arm.add(ap);
    }
    // clawed hand
    const hand = mesh(new THREE.DodecahedronGeometry(0.34, 0), cfg.body, s * 0.12, -1.85, 0.05);
    hand.scale.set(1.1, 1.0, 0.8); arm.add(hand);
    for (let c = -1; c <= 1; c++) {
      const claw = mesh(cyl(0.02, 0.09, 0.5, 5), cfg.horn, s * 0.12 + c * 0.18, -2.15, 0.2);
      claw.rotation.x = 0.5;
      arm.add(claw);
    }
    // spikes on forearm
    for (let k = 0; k < 2; k++) {
      const sp = mesh(cyl(0.02, 0.12, 0.4, 5), cfg.horn, s * 0.35, -1.2 - k * 0.35, -0.1);
      sp.rotation.z = s * 1.2;
      arm.add(sp);
    }
  }
  parts.arms = arms;

  // ---- Legs (digitigrade, animated walk) ----
  const legs = [];
  for (let s = -1; s <= 1; s += 2) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.45, -1.6, 0);
    g.add(leg); legs.push({ g: leg, s });
    const thigh = mesh(cyl(0.38, 0.28, 1.0, 8), cfg.body, 0, -0.5, 0);
    thigh.rotation.z = s * 0.1; leg.add(thigh);
    const knee = mesh(new THREE.DodecahedronGeometry(0.32, 0), cfg.plate, s * 0.1, -1.0, 0.1);
    leg.add(knee);
    const shin = mesh(cyl(0.3, 0.2, 1.0, 8), cfg.body, -s * 0.1, -1.5, -0.15);
    shin.rotation.z = -s * 0.15; leg.add(shin);
    // shin plates
    for (let k = 0; k < 3; k++) leg.add(mesh(box(0.42, 0.1, 0.45), cfg.plate, -s * 0.1, -1.2 - k * 0.3, 0.02));
    const foot = mesh(box(0.5, 0.25, 0.8), cfg.plate, -s * 0.1, -2.0, 0.25);
    leg.add(foot);
    for (let c = -1; c <= 1; c++) {
      const claw = mesh(cyl(0.02, 0.08, 0.35, 5), cfg.horn, -s * 0.1 + c * 0.16, -2.0, 0.62);
      claw.rotation.x = Math.PI / 2;
      leg.add(claw);
    }
  }
  parts.legs = legs;

  // ---- Tail ----
  const tail = new THREE.Group();
  tail.position.set(0, -1.4, -0.7);
  g.add(tail); parts.tail = tail;
  for (let i = 0; i < 6; i++) {
    const seg = mesh(cyl(0.16 - i * 0.02, 0.18 - i * 0.02, 0.42, 7), cfg.body, 0, 0, -i * 0.4);
    seg.rotation.x = Math.PI / 2;
    tail.add(seg);
    if (i > 2) {
      const sp = mesh(cyl(0.02, 0.1, 0.3, 5), cfg.horn, 0, 0.2, -i * 0.4);
      tail.add(sp);
    }
  }

  // ---- Boss extras: bigger crown, back spikes, aura ----
  if (type === 'boss') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = mesh(cyl(0.02, 0.24, 1.4, 6), cfg.horn, Math.cos(a) * 0.9, 0.4 + (i % 3) * 0.4, Math.sin(a) * 0.7);
      sp.rotation.z = Math.cos(a) * -0.5; sp.rotation.x = Math.sin(a) * 0.5;
      torso.add(sp);
    }
    const aura = new THREE.Sprite(glowMaterial(0xff3010, 0.35, 8));
    aura.position.set(0, 0, -0.3); aura.scale.set(7, 7, 1);
    g.add(aura); parts.aura = aura;
  }

  // No dynamic body light: glow is sold via emissive weak point + additive aura
  // sprites, which cost nothing on software WebGL. Kept null for animation guards.
  parts.bodyLight = null;

  g.scale.setScalar(S);
  // userData for animation
  g.userData = { parts, cfg, type, phase: rand(0, 10), hitFlash: 0, stagger: 0 };
  return g;
}

// Animate a demon. dt, t, moving (0..1), attacking (0..1)
export function animateDemon(g, t, dt, moving, attacking) {
  const p = g.userData.parts;
  const ph = g.userData.phase;
  const gait = t * (6 + moving * 6) + ph;
  const sw = Math.sin(gait);
  const amp = 0.25 + moving * 0.5;
  // legs
  for (let i = 0; i < p.legs.length; i++) {
    const L = p.legs[i];
    L.g.rotation.x = sw * amp * (i === 0 ? 1 : -1);
  }
  // arms swing + attack raise
  for (let i = 0; i < p.arms.length; i++) {
    const A = p.arms[i];
    const base = -sw * amp * (i === 0 ? -1 : 1) * 0.8;
    A.g.rotation.x = base - attacking * 1.6 * (i === 0 ? 1 : 0.6);
    A.g.rotation.z = A.s * (0.1 + Math.sin(gait * 0.5) * 0.05 + attacking * 0.3);
  }
  // torso bob / lean
  p.torso.rotation.z = Math.sin(gait * 0.5) * 0.04;
  p.torso.position.y = Math.abs(Math.sin(gait)) * 0.08 * moving;
  p.torso.rotation.x = -moving * 0.12 + attacking * 0.15;
  // head tracking bob
  p.head.rotation.y = Math.sin(t * 1.5 + ph) * 0.15;
  p.head.rotation.x = Math.sin(gait * 0.5) * 0.05;
  // tail sway
  p.tail.rotation.y = Math.sin(t * 2 + ph) * 0.4;
  p.tail.rotation.x = Math.sin(t * 1.3 + ph) * 0.15;
  // weak point pulse
  const wp = 1 + Math.sin(t * 6 + ph) * 0.25;
  p.weak.scale.setScalar(wp);
  p.weakGlow.scale.setScalar(1.1 * wp + 0.3);
  if (p.weak.material) p.weak.material.color.setScalar(0.8 + 0.2 * Math.sin(t * 8 + ph));
  // stagger (glory-kill ready): droop + flash green
  if (g.userData.stagger > 0) {
    p.torso.rotation.x = 0.3;
    p.head.rotation.x = 0.4;
    for (const A of p.arms) A.g.rotation.x = 0.6;
    p.weakGlow.scale.setScalar(2.4 + Math.sin(t * 14) * 0.6);
  }
  // hit flash (boss light only; regular demons flash via weakGlow scale)
  if (g.userData.hitFlash > 0) {
    g.userData.hitFlash -= dt;
    const f = Math.max(0, g.userData.hitFlash) / 0.12;
    if (p.bodyLight) { p.bodyLight.color.setRGB(1, 0.5 + f * 0.5, 0.5 + f * 0.5); p.bodyLight.intensity = 3 + f * 8; }
    p.weakGlow.scale.multiplyScalar(1 + f * 0.8);
  } else if (p.bodyLight) {
    p.bodyLight.color.setHex(g.userData.cfg.glow);
    p.bodyLight.intensity = 8;
  }
  if (p.aura) p.aura.material.opacity = 0.3 + Math.sin(t * 3) * 0.1;
}

// ---------------------------------------------------------------------------
// WEAPON — super-shotgun viewmodel (attached to camera)
// ---------------------------------------------------------------------------
export function buildWeapon(camera) {
  const m = M();
  const g = new THREE.Group();
  camera.add(g);
  // positioned lower-right in view space
  g.position.set(0.42, -0.42, -0.9);

  // main receiver
  const rec = mesh(box(0.32, 0.3, 0.72), m.metalDark, 0, 0, 0);
  g.add(rec);
  // upper barrel housing
  const housing = mesh(box(0.26, 0.2, 0.55), m.metal, 0, 0.14, -0.12);
  g.add(housing);
  // twin barrels
  const barrels = [];
  for (let s = -1; s <= 1; s += 2) {
    const b = mesh(cyl(0.075, 0.075, 0.95, 12), m.metalDark, s * 0.085, 0.14, -0.5);
    b.rotation.x = Math.PI / 2;
    g.add(b); barrels.push(b);
    // muzzle ring
    const ring = mesh(new THREE.TorusGeometry(0.085, 0.025, 6, 12), m.metal, s * 0.085, 0.14, -0.97);
    g.add(ring);
  }
  // barrel shroud / vents
  for (let i = 0; i < 5; i++) {
    g.add(mesh(box(0.3, 0.03, 0.04), m.metal, 0, 0.25, -0.25 - i * 0.11));
  }
  // side plates with rivets
  for (let s = -1; s <= 1; s += 2) {
    const plate = mesh(box(0.03, 0.24, 0.6), m.armor, s * 0.17, 0, 0.02);
    g.add(plate);
    for (let i = 0; i < 4; i++) {
      g.add(mesh(sph(0.022, 6, 6), m.metal, s * 0.19, 0.07, -0.22 + i * 0.15));
    }
  }
  // glowing cyan runes / ammo indicator
  const runes = [];
  for (let i = 0; i < 3; i++) {
    const r = mesh(box(0.012, 0.06, 0.06), m.rune, 0.163, 0.02, -0.15 + i * 0.13);
    g.add(r); runes.push(r);
    const rg = new THREE.Sprite(glowMaterial(0x36d8ff, 0.5, 0.5));
    rg.position.set(0.18, 0.02, -0.15 + i * 0.13); rg.scale.set(0.22, 0.22, 1);
    g.add(rg);
  }
  // grip / stock
  const grip = mesh(box(0.2, 0.4, 0.22), m.metalDark, 0, -0.3, 0.22);
  grip.rotation.x = -0.3;
  g.add(grip);
  const stock = mesh(box(0.24, 0.22, 0.35), m.armor, 0, -0.05, 0.5);
  g.add(stock);
  // top sight
  g.add(mesh(box(0.06, 0.08, 0.1), m.metal, 0, 0.26, -0.5));
  // energy cell (glowing)
  const cell = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 8), m.glass, 0, -0.05, -0.15);
  cell.rotation.x = Math.PI / 2;
  g.add(cell);
  const cellGlow = new THREE.Sprite(glowMaterial(0x36d8ff, 0.7, 0.6));
  cellGlow.position.set(0, -0.05, -0.15); cellGlow.scale.set(0.5, 0.5, 1);
  g.add(cellGlow);

  // muzzle flash sprite (hidden by default). Additive sprite only — a dedicated
  // PointLight here would stack with the arena lights and stall software WebGL.
  const flash = new THREE.Sprite(glowMaterial(0xffb040, 0, 1));
  flash.position.set(0, 0.14, -1.05); flash.scale.set(0.1, 0.1, 1);
  g.add(flash);

  g.userData = {
    flash, barrels, runes, cellGlow,
    basePos: g.position.clone(), recoil: 0, sway: 0, bob: 0,
  };
  return g;
}

export function animateWeapon(g, t, dt, moveAmount, firing) {
  const u = g.userData;
  // recoil spring
  u.recoil = Math.max(0, u.recoil - dt * 6);
  const rec = u.recoil;
  // idle sway + movement bob
  u.bob += dt * (3 + moveAmount * 9);
  const bx = Math.sin(u.bob) * 0.012 * (0.3 + moveAmount);
  const by = Math.abs(Math.cos(u.bob)) * 0.014 * (0.3 + moveAmount);
  const idleX = Math.sin(t * 1.1) * 0.006;
  const idleY = Math.sin(t * 0.8) * 0.005;
  g.position.set(
    u.basePos.x + bx + idleX,
    u.basePos.y + by + idleY - rec * 0.06,
    u.basePos.z + rec * 0.22
  );
  g.rotation.x = -rec * 0.35;
  g.rotation.z = rec * 0.06 + Math.sin(t * 0.6) * 0.005;
  // muzzle flash decay (additive sprite only — no dynamic light, for perf)
  if (u.flash.material.opacity > 0) {
    u.flash.material.opacity = Math.max(0, u.flash.material.opacity - dt * 22);
    const s = 0.35 + u.flash.material.opacity * 0.55;
    u.flash.scale.set(s, s, 1);
  }
  // runes pulse
  for (let i = 0; i < u.runes.length; i++) {
    u.runes[i].material.emissiveIntensity;
  }
  u.cellGlow.material.opacity = 0.6 + Math.sin(t * 4) * 0.2;
}

// ---------------------------------------------------------------------------
// PICKUPS — floating glowing orbs
// ---------------------------------------------------------------------------
export function buildPickup(kind) {
  const m = M();
  const g = new THREE.Group();
  const color = kind === 'health' ? 0x44ff88 : (kind === 'ammo' ? 0xffc840 : 0x36d8ff);
  const core = mesh(new THREE.IcosahedronGeometry(0.28, 1),
    new THREE.MeshBasicMaterial({ color }), 0, 0, 0);
  g.add(core);
  const shell = mesh(new THREE.IcosahedronGeometry(0.42, 0),
    new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.5 }), 0, 0, 0);
  g.add(shell);
  const halo = new THREE.Sprite(glowMaterial(color, 0.8, 2));
  halo.scale.set(1.6, 1.6, 1);
  g.add(halo);
  const ring = mesh(new THREE.TorusGeometry(0.5, 0.03, 6, 24),
    new THREE.MeshBasicMaterial({ color }), 0, 0, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  // Glow is emissive + additive sprite only; no per-pickup PointLight (perf).
  g.userData = { kind, core, shell, halo, ring, phase: rand(0, 10) };
  return g;
}

export function animatePickup(g, t, dt) {
  const u = g.userData;
  g.rotation.y += dt * 1.5;
  g.position.y = u.baseY + Math.sin(t * 2 + u.phase) * 0.18;
  u.core.rotation.x += dt; u.core.rotation.z += dt * 0.7;
  u.shell.rotation.y -= dt * 0.8;
  u.ring.rotation.z += dt * 0.6;
  const p = 1 + Math.sin(t * 5 + u.phase) * 0.15;
  u.halo.scale.set(1.5 * p, 1.5 * p, 1);
  u.halo.material.opacity = 0.65 + Math.sin(t * 5 + u.phase) * 0.25;
}

// ---------------------------------------------------------------------------
// PROJECTILE — demon fireball
// ---------------------------------------------------------------------------
export function buildProjectile() {
  const g = new THREE.Group();
  const core = mesh(sph(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffb030 }), 0, 0, 0);
  g.add(core);
  const glow = new THREE.Sprite(glowMaterial(0xff5a10, 0.9, 2));
  glow.scale.set(1.3, 1.3, 1);
  g.add(glow);
  // Additive sprite glow only — no per-projectile PointLight (perf).
  g.userData = { glow, core };
  return g;
}

// ---------------------------------------------------------------------------
// Blood / impact decal (short-lived sprite burst)
// ---------------------------------------------------------------------------
export function buildImpact(color = 0xff3020) {
  const s = new THREE.Sprite(glowMaterial(color, 0.9, 1));
  return s;
}
