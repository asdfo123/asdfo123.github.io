// main.js — HELLBREAK: DOOM-style arena FPS
// Deterministic 1/60s fixed-timestep physics, headless-friendly, offline Three.js.
import * as THREE from '../../../_shared/three.module.js';
import { clamp, lerp, rand, randInt, glowMaterial } from './util.js';
import { buildArena, ARENA_R } from './arena.js';
import { buildDemon, animateDemon, buildWeapon, animateWeapon, buildPickup, animatePickup, buildProjectile } from './entities.js';
import { initAudio, sfx } from './audio.js';
import { buildHUD, updateHUD, showHitmarker, showCenter, showWave, showKill } from './hud.js';

// ---------------------------------------------------------------------------
// Renderer / scene / camera
// ---------------------------------------------------------------------------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });

// Software WebGL (SwiftShader, used by headless verification) is fill-rate bound.
// Detect it and dial down the expensive bits so the fixed-timestep sim can keep
// up in real time. Real GPUs keep full shadows, AA and resolution.
const gl = renderer.getContext();
let SOFTWARE_GL = false;
try {
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
  SOFTWARE_GL = /swiftshader|software|llvmpipe/i.test(unmasked + ' ' + gl.getParameter(gl.RENDERER));
} catch (e) { /* keep defaults if debug info unavailable */ }
const pixelRatio = SOFTWARE_GL ? 0.62 : Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !SOFTWARE_GL;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(92, window.innerWidth / window.innerHeight, 0.05, 400);
camera.rotation.order = 'YXZ';
scene.add(camera);

const arena = buildArena(scene);
const weapon = buildWeapon(camera);
const hud = buildHUD();

const EYE = 1.7;
const FIXED = 1 / 60;
const DEMON_SCALE = 0.62;

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
const input = { keys: Object.create(null), mdx: 0, mdy: 0, firing: false, locked: false, mouseSens: 0.0021 };
const K = (c) => input.keys[c] === true;
const autostart = new URLSearchParams(location.search).has('autostart');
let titleVisible = true;

window.addEventListener('keydown', (e) => {
  input.keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyR') restart();
  if (titleVisible && (e.code === 'Enter' || e.code === 'Space')) startGame();
  if (state.phase === 'play' && e.code === 'KeyF') gloryKill();
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });
window.addEventListener('mousemove', (e) => {
  if (!input.locked || state.phase !== 'play') return;
  input.mdx += e.movementX || 0;
  input.mdy += e.movementY || 0;
});
canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0) {
    input.firing = true;
    initAudio();
    if (state.phase === 'play' && !input.locked) requestLock();
  }
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) input.firing = false; });
document.addEventListener('pointerlockchange', () => {
  input.locked = document.pointerLockElement === canvas;
  const hint = document.getElementById('resume-hint');
  if (hint) hint.style.display = (state.phase === 'play' && !input.locked && !autostart) ? 'block' : 'none';
});
function requestLock() { try { canvas.requestPointerLock(); } catch (e) {} }
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Particle FX pool
// ---------------------------------------------------------------------------
class FX {
  constructor(n = 320) {
    this.pool = [];
    const group = new THREE.Group();
    scene.add(group);
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(glowMaterial(0xffffff, 1, 1));
      s.visible = false; s.position.set(0, -999, 0);
      group.add(s);
      this.pool.push({ s, life: 0, max: 1, vel: new THREE.Vector3(), grav: 0, r0: 0.2, r1: 0.6 });
    }
    this.idx = 0;
  }
  get() {
    for (let k = 0; k < this.pool.length; k++) {
      const p = this.pool[(this.idx + k) % this.pool.length];
      if (p.life <= 0) { this.idx = (this.idx + k + 1) % this.pool.length; return p; }
    }
    return this.pool[(this.idx++) % this.pool.length];
  }
  burst(pos, color, count, opt = {}) {
    const speed = opt.speed ?? 4, life = opt.life ?? 0.5, size = opt.size ?? 0.35, grav = opt.grav ?? 6;
    for (let i = 0; i < count; i++) {
      const p = this.get();
      p.life = p.max = life * rand(0.7, 1.3);
      p.s.material.color.setHex(color);
      p.s.material.opacity = 1; p.s.visible = true;
      p.s.position.copy(pos);
      p.r0 = size * rand(0.6, 1.3); p.r1 = p.r0 * (opt.grow ?? 1.7);
      p.s.scale.setScalar(p.r0);
      p.vel.set(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.4, 1.2));
      if (opt.dir) p.vel.addScaledVector(opt.dir, speed * 0.6);
      p.grav = grav;
    }
  }
  update(dt) {
    for (const p of this.pool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) { p.s.visible = false; continue; }
      const f = p.life / p.max;
      p.vel.y -= p.grav * dt;
      p.s.position.addScaledVector(p.vel, dt);
      p.s.material.opacity = f;
      p.s.scale.setScalar(lerp(p.r1, p.r0, f));
    }
  }
}
const fx = new FX();

const impacts = [];
function impact(pos, color, crit) {
  const s = new THREE.Sprite(glowMaterial(color, 1, 1));
  s.position.copy(pos); s.scale.setScalar(crit ? 0.9 : 0.55);
  scene.add(s);
  impacts.push({ s, t: 0, dur: crit ? 0.28 : 0.18 });
}
const tracers = [];
function tracer(from, to) {
  const g = new THREE.BufferGeometry().setFromPoints([from, to]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(l);
  tracers.push({ l, t: 0 });
}

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------
let state;
function freshState() {
  return {
    phase: 'title', time: 0,
    hpMax: 100, hp: 100, armorMax: 100, armor: 50,
    ammo: 8, ammoCap: 8, reserve: 48,
    lives: 2,
    dash: 2, dashMax: 2, dashRegen: 0, dashCd: 0,
    dashVel: new THREE.Vector3(), dashTime: 0,
    vel: new THREE.Vector3(), pos: new THREE.Vector3(0, 0, 8),
    yaw: Math.PI, pitch: 0, onGround: true,
    fireCd: 0, reloadCd: 0, shaking: 0, invuln: 0,
    damageFlash: 0, crossSpread: 0,
    canGlory: false, target: null,
    kills: 0, wave: 0, kills_this_wave: 0,
    spawnQueue: [], spawnTimer: 0, waveActive: false, betweenWaves: false, betweenTimer: 0,
    weaponName: 'SUPER SHOTGUN',
  };
}
let prevReload = 0;

const enemies = [];
const projectiles = [];
const pickups = [];

const WAVES = [
  { imps: 4, brutes: 0, boss: 0, label: 'WAVE 1  —  THE HARBINGERS' },
  { imps: 5, brutes: 2, boss: 0, label: 'WAVE 2  —  FLESH & IRON' },
  { imps: 6, brutes: 3, boss: 0, label: 'WAVE 3  —  THE HORDE' },
  { imps: 4, brutes: 1, boss: 1, label: 'FINAL WAVE  —  THE TYRANT' },
];

function clearEntities() {
  for (const e of enemies) scene.remove(e.g);
  for (const p of projectiles) scene.remove(p.g);
  for (const k of pickups) scene.remove(k.g);
  enemies.length = 0; projectiles.length = 0; pickups.length = 0;
  for (const im of impacts) scene.remove(im.s); impacts.length = 0;
  for (const tr of tracers) scene.remove(tr.l); tracers.length = 0;
}

// ---------------------------------------------------------------------------
// Spawning
// ---------------------------------------------------------------------------
function spawnPoint(minR = 11) {
  for (let i = 0; i < 24; i++) {
    const a = rand(0, Math.PI * 2);
    const r = rand(minR, ARENA_R - 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - state.pos.x, z - state.pos.z) > 9) return { x, z };
  }
  const a = rand(0, Math.PI * 2);
  return { x: Math.cos(a) * (ARENA_R - 3), z: Math.sin(a) * (ARENA_R - 3) };
}

function spawnEnemy(type) {
  const g = buildDemon(type);
  g.scale.multiplyScalar(DEMON_SCALE);
  const effScale = g.scale.x;
  const groundY = 3.6 * effScale;
  const p = spawnPoint(type === 'boss' ? 17 : 11);
  g.position.set(p.x, groundY, p.z);
  scene.add(g);
  const cfg = {
    imp:   { hp: 46,  speed: 3.6, melee: 8,  range: 2.0, ranged: false, name: 'IMP' },
    brute: { hp: 130, speed: 2.6, melee: 16, range: 2.4, ranged: true,  name: 'HELL KNIGHT' },
    boss:  { hp: 520, speed: 1.9, melee: 26, range: 3.2, ranged: true,  name: 'THE TYRANT' },
  }[type];
  const e = {
    g, type, hp: cfg.hp, hpMax: cfg.hp, speed: cfg.speed, melee: cfg.melee,
    range: cfg.range, ranged: cfg.ranged, name: cfg.name,
    effScale, groundY, alive: true, stagger: false,
    attackCd: rand(0.5, 1.5), rangedCd: rand(2.5, 4.5),
    vx: 0, vz: 0, deathT: 0, moving: 0, attacking: 0, phase: rand(0, 10),
  };
  g.userData.stagger = 0;
  enemies.push(e);
  fx.burst(new THREE.Vector3(p.x, groundY * 0.5, p.z), 0xff3010, 16, { speed: 5, life: 0.7, size: 0.5 });
  return e;
}

function startWave(n) {
  state.wave = n;
  state.kills_this_wave = 0;
  const w = WAVES[n];
  const q = [];
  for (let i = 0; i < w.imps; i++) q.push('imp');
  for (let i = 0; i < w.brutes; i++) q.push('brute');
  if (w.boss) q.push('boss');
  for (let i = q.length - 1; i > 0; i--) { const j = randInt(0, i); [q[i], q[j]] = [q[j], q[i]]; }
  if (q[0] !== 'boss' && w.boss) { /* keep shuffled */ }
  state.spawnQueue = q;
  state.spawnTimer = 0.5;
  state.waveActive = true;
  state.betweenWaves = false;
  showWave(hud, w.label, 2.4);
  sfx(w.boss ? 'boss' : 'wave');
}

// ---------------------------------------------------------------------------
// Combat helpers
// ---------------------------------------------------------------------------
function forward() {
  return new THREE.Vector3(-Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), -Math.cos(state.yaw) * Math.cos(state.pitch)).normalize();
}
function raySphere(o, d, c, r) {
  const mx = o.x - c.x, my = o.y - c.y, mz = o.z - c.z;
  const b = mx * d.x + my * d.y + mz * d.z;
  const cc = mx * mx + my * my + mz * mz - r * r;
  if (cc > 0 && b > 0) return -1;
  const disc = b * b - cc;
  if (disc < 0) return -1;
  let t = -b - Math.sqrt(disc);
  if (t < 0) t = -b + Math.sqrt(disc);
  return t < 0 ? -1 : t;
}
function rayPillar(o, d, px, pz, r) {
  const a = d.x * d.x + d.z * d.z;
  if (a < 1e-6) return -1;
  const fx = o.x - px, fz = o.z - pz;
  const b = 2 * (fx * d.x + fz * d.z);
  const c = fx * fx + fz * fz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t < 0 ? -1 : t;
}
function spreadDir(fwd, amt) {
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
  return fwd.clone().addScaledVector(right, rand(-amt, amt)).addScaledVector(up, rand(-amt, amt)).normalize();
}

function fire() {
  if (state.fireCd > 0 || state.reloadCd > 0) return;
  if (state.ammo <= 0) {
    state.fireCd = 0.3;
    if (state.reserve > 0) { state.reloadCd = 0.6; showCenter(hud, 'RELOADING', 0.5); sfx('empty'); }
    else sfx('empty');
    return;
  }
  state.ammo--;
  state.fireCd = 0.42;
  state.shaking = Math.max(state.shaking, 0.18);
  state.crossSpread = 1;
  sfx('shotgun');
  const u = weapon.userData;
  u.flash.material.opacity = 0.9;
  u.flash.scale.set(0.7, 0.7, 1);
  u.recoil = 1;

  const origin = camera.getWorldPosition(new THREE.Vector3());
  const fwd = forward();
  const muzzle = origin.clone().addScaledVector(fwd, 0.9);
  const PELLETS = 8, RANGE = 55;
  let anyHit = false;
  for (let i = 0; i < PELLETS; i++) {
    const d = spreadDir(fwd, i === 0 ? 0.008 : 0.052);
    let bestT = RANGE, hitE = null, crit = false, hitPoint = null;
    let blockT = RANGE;
    for (const p of arena.colliders) {
      const t = rayPillar(origin, d, p.x, p.z, p.r + 0.3);
      if (t > 0 && t < blockT) blockT = t;
    }
    for (const e of enemies) {
      if (!e.alive) continue;
      const bx = e.g.position.x, bz = e.g.position.z;
      const bodyC = new THREE.Vector3(bx, 1.6, bz);
      const bodyR = 1.05 * e.effScale + 0.9;
      const headC = new THREE.Vector3(bx, e.groundY + 1.55 * e.effScale, bz);
      const headR = 0.5 * e.effScale + 0.35;
      const th = raySphere(origin, d, headC, headR);
      const tb = raySphere(origin, d, bodyC, bodyR);
      let t = -1, isCrit = false;
      if (th > 0 && (tb < 0 || th <= tb)) { t = th; isCrit = true; }
      else if (tb > 0) t = tb;
      if (t > 0 && t < bestT && t < blockT) {
        bestT = t; hitE = e; crit = isCrit;
        hitPoint = origin.clone().addScaledVector(d, t);
      }
    }
    if (i < 3) {
      const end = hitPoint || origin.clone().addScaledVector(d, Math.min(bestT, 22));
      tracer(muzzle, end);
    }
    if (hitE) {
      anyHit = true;
      const dmg = (crit ? 18 : 10) * (1 / (1 + Math.max(0, bestT - 9) * 0.028));
      damageEnemy(hitE, dmg, crit, hitPoint, d);
    }
  }
  if (!anyHit) fx.burst(origin.clone().addScaledVector(fwd, 7), 0x554433, 4, { speed: 2, life: 0.3, size: 0.25, grav: 3 });
  fx.burst(muzzle.clone().add(new THREE.Vector3(0.15, -0.1, 0)), 0xffc040, 2, { speed: 2, life: 0.5, size: 0.14, grav: 9 });
  if (state.ammo <= 0 && state.reserve > 0) state.reloadCd = 0.65;
}

function damageEnemy(e, dmg, crit, point, dir) {
  e.hp -= dmg;
  e.g.userData.hitFlash = 0.12;
  showHitmarker(hud, crit);
  impact(point, crit ? 0x88ff44 : 0xff5030, crit);
  fx.burst(point, crit ? 0x66ff44 : 0xaa2010, crit ? 8 : 5, { speed: crit ? 6 : 4, life: 0.4, size: 0.25, dir });
  sfx('hit');
  if (e.hp <= e.hpMax * 0.3 && !e.stagger) { e.stagger = true; e.g.userData.stagger = 1; }
  if (e.hp <= 0) killEnemy(e, false);
}

function killEnemy(e, glory) {
  e.alive = false;
  state.kills++; state.kills_this_wave++;
  const pos = e.g.position.clone();
  pos.y = Math.max(0.7, e.groundY * 0.5);
  fx.burst(pos, glory ? 0x88ff44 : 0xcc2810, glory ? 36 : 22, { speed: 8, life: 0.85, size: 0.5, grav: 7 });
  fx.burst(pos, 0xff8030, 10, { speed: 5, life: 0.5, size: 0.35 });
  impact(pos, 0xff4020, true);
  sfx(glory ? 'glory' : 'kill');
  showKill(hud, (e.type === 'boss' ? '✦ ' : '') + e.name + (glory ? ' — GLORY KILL' : ' ELIMINATED'));
  const chance = e.type === 'boss' ? 1 : 0.75;
  if (Math.random() < chance) spawnPickup(Math.random() < 0.5 ? 'health' : 'ammo', pos.x, pos.z);
  if (e.type === 'boss') for (let i = 0; i < 3; i++) spawnPickup(i % 2 ? 'ammo' : 'health', pos.x + rand(-2, 2), pos.z + rand(-2, 2));
  scene.remove(e.g);
}

function spawnPickup(kind, x, z) {
  const g = buildPickup(kind);
  g.position.set(x, 0.95, z);
  g.userData.baseY = 0.95;
  scene.add(g);
  pickups.push({ g, kind, alive: true, life: 20 });
}

function gloryKill() {
  let best = null, bestD = 3.6;
  for (const e of enemies) {
    if (!e.alive || !e.stagger) continue;
    const d = Math.hypot(e.g.position.x - state.pos.x, e.g.position.z - state.pos.z);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (!best) return;
  state.hp = Math.min(state.hpMax, state.hp + 28);
  state.armor = Math.min(state.armorMax, state.armor + 15);
  state.reserve = Math.min(99, state.reserve + 4);
  state.shaking = Math.max(state.shaking, 0.3);
  showCenter(hud, 'GLORY KILL   +HEALTH  +ARMOR  +AMMO', 1.1, 'glory');
  killEnemy(best, true);
}

function hurtPlayer(dmg) {
  if (state.invuln > 0 || state.phase !== 'play') return;
  const absorbed = Math.min(state.armor, dmg * 0.5);
  state.armor -= absorbed;
  state.hp -= (dmg - absorbed);
  state.damageFlash = 0.7;
  state.shaking = Math.max(state.shaking, 0.25);
  sfx('hurt');
  if (state.hp <= 0) {
    state.hp = 0;
    if (state.lives > 0) {
      state.lives--;
      state.hp = state.hpMax; state.armor = state.armorMax * 0.5;
      state.invuln = 1.8;
      state.pos.set(0, 0, 8); state.vel.set(0, 0, 0);
      showCenter(hud, 'EXTRA LIFE — RESPAWNED', 1.6, 'warn');
      fx.burst(new THREE.Vector3(0, 1, 8), 0x36d8ff, 30, { speed: 7, life: 0.9, size: 0.5 });
    } else lose();
  }
}

// ---------------------------------------------------------------------------
// Fixed timestep step (1/60)
// ---------------------------------------------------------------------------
function step(dt) {
  if (state.phase !== 'play') return;
  state.time += dt;

  // look
  state.yaw -= input.mdx * input.mouseSens;
  state.pitch = clamp(state.pitch - input.mdy * input.mouseSens, -1.45, 1.45);
  input.mdx = 0; input.mdy = 0;

  // timers
  state.fireCd = Math.max(0, state.fireCd - dt);
  state.reloadCd = Math.max(0, state.reloadCd - dt);
  state.dashCd = Math.max(0, state.dashCd - dt);
  state.invuln = Math.max(0, state.invuln - dt);
  state.damageFlash = Math.max(-1, state.damageFlash - dt * 2.2);
  state.crossSpread = Math.max(0, state.crossSpread - dt * 4);
  state.shaking = Math.max(0, state.shaking - dt * 1.6);
  if (prevReload > 0 && state.reloadCd <= 0) {
    const take = Math.min(state.ammoCap - state.ammo, state.reserve);
    state.ammo += take; state.reserve -= take;
  }
  prevReload = state.reloadCd;

  if (state.dash < state.dashMax) {
    state.dashRegen += dt;
    if (state.dashRegen >= 2.4) { state.dashRegen = 0; state.dash++; }
  }

  // ---- movement ----
  const f = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
  const r = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
  const fw = (K('KeyW') || K('ArrowUp') ? 1 : 0) - (K('KeyS') || K('ArrowDown') ? 1 : 0);
  const st = (K('KeyD') || K('ArrowRight') ? 1 : 0) - (K('KeyA') || K('ArrowLeft') ? 1 : 0);
  const wish = new THREE.Vector3().addScaledVector(f, fw).addScaledVector(r, st);
  if (wish.lengthSq() > 1) wish.normalize();
  const speed = 8.5;
  const targetVX = wish.x * speed, targetVZ = wish.z * speed;

  // dash
  if ((K('ShiftLeft') || K('ShiftRight')) && state.dashCd <= 0 && state.dash > 0 && state.dashTime <= 0) {
    const dashDir = wish.lengthSq() > 0.01 ? wish.clone().normalize() : f.clone();
    state.dashVel.copy(dashDir).multiplyScalar(30);
    state.dashTime = 0.18;
    state.dashCd = 0.5;
    state.dash--;
    sfx('dash');
    state.shaking = Math.max(state.shaking, 0.12);
    fx.burst(new THREE.Vector3(state.pos.x, EYE, state.pos.z), 0x36d8ff, 12, { speed: 4, life: 0.4, size: 0.3, grav: 1 });
  }
  if (state.dashTime > 0) {
    state.dashTime -= dt;
    state.vel.x = state.dashVel.x; state.vel.z = state.dashVel.z;
  } else {
    const accel = state.onGround ? 14 : 4;
    state.vel.x += (targetVX - state.vel.x) * Math.min(1, accel * dt);
    state.vel.z += (targetVZ - state.vel.z) * Math.min(1, accel * dt);
    if (wish.lengthSq() < 0.01) { state.vel.x *= (1 - Math.min(1, 12 * dt)); state.vel.z *= (1 - Math.min(1, 12 * dt)); }
  }

  // jump / gravity
  if (K('Space') && state.onGround) {
    state.vel.y = 8.2; state.onGround = false; sfx('jump');
  }
  state.vel.y -= 22 * dt;
  state.pos.x += state.vel.x * dt;
  state.pos.z += state.vel.z * dt;
  state.pos.y += state.vel.y * dt;
  if (state.pos.y <= 0) { state.pos.y = 0; state.vel.y = 0; state.onGround = true; }

  // arena bounds (circular) + pillar collision
  const dist = Math.hypot(state.pos.x, state.pos.z);
  if (dist > ARENA_R - 0.6) {
    const nx = state.pos.x / dist, nz = state.pos.z / dist;
    state.pos.x = nx * (ARENA_R - 0.6); state.pos.z = nz * (ARENA_R - 0.6);
    state.vel.x *= 0.3; state.vel.z *= 0.3;
  }
  for (const p of arena.colliders) {
    const dx = state.pos.x - p.x, dz = state.pos.z - p.z;
    const d = Math.hypot(dx, dz), minD = p.r + 0.55;
    if (d < minD && d > 0.001) {
      state.pos.x = p.x + (dx / d) * minD;
      state.pos.z = p.z + (dz / d) * minD;
    }
  }

  // firing (auto-fire while held)
  if (input.firing && state.reloadCd <= 0) fire();

  // ---- enemy AI ----
  let canGlory = false;
  let gloryTarget = null;
  for (const e of enemies) {
    if (!e.alive) continue;
    e.attackCd = Math.max(0, e.attackCd - dt);
    e.rangedCd = Math.max(0, e.rangedCd - dt);
    const dx = state.pos.x - e.g.position.x, dz = state.pos.z - e.g.position.z;
    const d = Math.hypot(dx, dz);
    const dirx = d > 0.001 ? dx / d : 0, dirz = d > 0.001 ? dz / d : 0;
    let moving = 0, attacking = 0;
    if (e.stagger) {
      // staggered: stumble slowly, droop (glory-killable)
      e.vx = dirx * 0.6; e.vz = dirz * 0.6;
      if (d < 3.6) { canGlory = true; gloryTarget = e; }
    } else if (d > e.range) {
      e.vx = dirx * e.speed * (1 + (e.type === 'imp' ? 0.15 : 0));
      e.vz = dirz * e.speed;
      moving = 1;
      // strafe wobble
      e.vx += -dirz * Math.sin(state.time * 1.6 + e.phase) * 0.6;
      e.vz += dirx * Math.sin(state.time * 1.6 + e.phase) * 0.6;
      // ranged attack
      if (e.ranged && e.rangedCd <= 0 && d < 26) {
        e.rangedCd = rand(2.6, 4.2);
        attacking = 1;
        spawnProjectile(e);
      }
    } else {
      // in melee range: wind up then strike
      e.vx *= 0.85; e.vz *= 0.85;
      attacking = 1;
      if (e.attackCd <= 0) {
        e.attackCd = e.type === 'boss' ? 1.5 : rand(1.0, 1.6);
        hurtPlayer(e.melee);
        fx.burst(new THREE.Vector3(state.pos.x, EYE - 0.3, state.pos.z).addScaledVector(new THREE.Vector3(-dirx, 0, -dirz), 0.5), 0xff3020, 8, { speed: 3, life: 0.4, size: 0.3 });
      }
    }
    e.g.position.x += e.vx * dt;
    e.g.position.z += e.vz * dt;
    // keep in arena
    const ed = Math.hypot(e.g.position.x, e.g.position.z);
    if (ed > ARENA_R - 1) {
      e.g.position.x *= (ARENA_R - 1) / ed; e.g.position.z *= (ARENA_R - 1) / ed;
    }
    // Personal-space bubble: never let a demon's swinging arms/claws clip into
    // the near plane and engulf the screen. Push back to a readable distance.
    const ndx = e.g.position.x - state.pos.x, ndz = e.g.position.z - state.pos.z;
    const nd = Math.hypot(ndx, ndz);
    const minPlayerD = e.type === 'boss' ? 3.4 : 2.9;
    if (nd < minPlayerD && nd > 0.001) {
      e.g.position.x = state.pos.x + (ndx / nd) * minPlayerD;
      e.g.position.z = state.pos.z + (ndz / nd) * minPlayerD;
    }
    // face player
    e.g.rotation.y = Math.atan2(dx, dz);
    // bob to ground
    e.g.position.y = e.groundY + Math.abs(Math.sin(state.time * 6 + e.phase)) * 0.08 * moving;
    e.moving = lerp(e.moving, moving, Math.min(1, dt * 10));
    e.attacking = lerp(e.attacking, attacking, Math.min(1, dt * 8));
    // separation from other enemies
    for (const o of enemies) {
      if (o === e || !o.alive) continue;
      const ox = e.g.position.x - o.g.position.x, oz = e.g.position.z - o.g.position.z;
      const od = Math.hypot(ox, oz);
      const minD = (e.type === 'boss' ? 2.2 : 1.4) + (o.type === 'boss' ? 1.0 : 0);
      if (od < minD && od > 0.001) {
        e.g.position.x += (ox / od) * (minD - od) * 0.5;
        e.g.position.z += (oz / od) * (minD - od) * 0.5;
      }
    }
  }
  state.canGlory = canGlory;

  // pickups collect
  for (const k of pickups) {
    if (!k.alive) continue;
    k.life -= dt;
    const d = Math.hypot(k.g.position.x - state.pos.x, k.g.position.z - state.pos.z);
    if (d < 1.3) {
      k.alive = false;
      if (k.kind === 'health') { state.hp = Math.min(state.hpMax, state.hp + 30); showCenter(hud, '+30 HEALTH', 0.7); }
      else { state.reserve = Math.min(99, state.reserve + 8); showCenter(hud, '+8 SHELLS', 0.7); }
      sfx('pickup');
      fx.burst(k.g.position.clone(), k.kind === 'health' ? 0x44ff88 : 0xffc840, 14, { speed: 4, life: 0.5, size: 0.3 });
      scene.remove(k.g);
    } else if (k.life <= 0) { k.alive = false; scene.remove(k.g); }
  }

  // projectiles
  for (const p of projectiles) {
    if (!p.alive) continue;
    p.g.position.addScaledVector(p.dir, p.speed * dt);
    p.life -= dt;
    const d = Math.hypot(p.g.position.x - state.pos.x, p.g.position.z - state.pos.z);
    const dy = Math.abs(p.g.position.y - EYE);
    if (d < 0.9 && dy < 1.2) {
      p.alive = false;
      hurtPlayer(p.dmg);
      fx.burst(p.g.position.clone(), 0xff5a10, 16, { speed: 5, life: 0.5, size: 0.35 });
      impact(p.g.position.clone(), 0xff5a10, false);
      scene.remove(p.g);
    } else if (p.life <= 0 || Math.hypot(p.g.position.x, p.g.position.z) > ARENA_R + 2 || p.g.position.y < 0) {
      p.alive = false;
      fx.burst(p.g.position.clone(), 0x883010, 6, { speed: 2, life: 0.4, size: 0.25 });
      scene.remove(p.g);
    }
  }

  // ---- wave / spawn management ----
  if (state.waveActive) {
    if (state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnEnemy(state.spawnQueue.shift());
        state.spawnTimer = rand(0.7, 1.3);
      }
    } else {
      const alive = enemies.filter(e => e.alive).length;
      if (alive === 0) {
        state.waveActive = false;
        if (state.wave >= WAVES.length - 1) { win(); }
        else {
          state.betweenWaves = true;
          state.betweenTimer = 3.2;
          showCenter(hud, 'WAVE CLEARED', 1.6, 'clear');
          // reward
          state.hp = Math.min(state.hpMax, state.hp + 20);
          state.reserve = Math.min(99, state.reserve + 12);
        }
      }
    }
  } else if (state.betweenWaves) {
    state.betweenTimer -= dt;
    if (state.betweenTimer <= 0) startWave(state.wave + 1);
  }

  // ---- target for HUD: nearest enemy to crosshair ----
  let target = null, bestAlign = 0.975;
  const fo = forward();
  for (const e of enemies) {
    if (!e.alive) continue;
    const to = new THREE.Vector3(e.g.position.x - state.pos.x, (e.groundY + 1.4 * e.effScale) - (EYE + state.pos.y), e.g.position.z - state.pos.z).normalize();
    const align = to.dot(fo);
    if (align > bestAlign) { bestAlign = align; target = e; }
  }
  state.target = target ? { hp: target.hp, hpMax: target.hpMax, name: target.name, stagger: target.stagger } : null;
}

function spawnProjectile(e) {
  const g = buildProjectile();
  const from = e.g.position.clone();
  from.y = e.groundY + 1.4 * e.effScale;
  g.position.copy(from);
  scene.add(g);
  const target = new THREE.Vector3(state.pos.x, EYE + state.pos.y, state.pos.z);
  const dir = target.sub(from).normalize();
  projectiles.push({ g, dir, speed: e.type === 'boss' ? 13 : 11, dmg: e.type === 'boss' ? 18 : 10, life: 4, alive: true });
  sfx('fireball');
  fx.burst(from, 0xff5a10, 8, { speed: 3, life: 0.4, size: 0.3 });
}

// ---------------------------------------------------------------------------
// Win / lose / start / restart
// ---------------------------------------------------------------------------
function win() {
  state.phase = 'win';
  showCenter(hud, '', 0);
  const t = document.getElementById('end-title'), s = document.getElementById('end-sub');
  t.textContent = 'HELL CONQUERED'; t.className = 'win';
  s.innerHTML = `ALL ${WAVES.length} WAVES CLEARED &nbsp;·&nbsp; ${state.kills} DEMONS SLAIN<br><span>R — PLAY AGAIN</span>`;
  document.getElementById('end').classList.add('show');
  sfx('win');
  if (document.pointerLockElement) document.exitPointerLock();
}
function lose() {
  state.phase = 'lose';
  const t = document.getElementById('end-title'), s = document.getElementById('end-sub');
  t.textContent = 'YOU DIED'; t.className = 'lose';
  s.innerHTML = `YOU FELL ON WAVE ${state.wave + 1} &nbsp;·&nbsp; ${state.kills} KILLS<br><span>R — RESTART</span>`;
  document.getElementById('end').classList.add('show');
  sfx('lose');
  if (document.pointerLockElement) document.exitPointerLock();
}
function startGame() {
  if (state.phase !== 'title') return;
  titleVisible = false;
  document.getElementById('title').classList.add('hidden');
  state.phase = 'play';
  initAudio();
  startWave(0);
  if (!autostart) requestLock();
}
function restart() {
  clearEntities();
  state = freshState();
  prevReload = 0;
  titleVisible = false;
  document.getElementById('title').classList.add('hidden');
  document.getElementById('end').classList.remove('show');
  state.phase = 'play';
  initAudio();
  startWave(0);
  if (!autostart) requestLock();
}

// ---------------------------------------------------------------------------
// Render update (variable rate, decoupled from physics)
// ---------------------------------------------------------------------------
let elapsed = 0;
function render(dt, t) {
  elapsed += dt;
  arena.update(elapsed, Math.min(dt, 0.05));

  // camera transform
  const shake = state.shaking;
  const sx = (Math.random() - 0.5) * shake * 0.12;
  const sy = (Math.random() - 0.5) * shake * 0.12;
  camera.position.set(state.pos.x + sx, EYE + state.pos.y + sy, state.pos.z);
  // head bob
  const bob = Math.hypot(state.vel.x, state.vel.z) / 8.5;
  camera.position.y += Math.sin(elapsed * 11) * 0.035 * bob;
  camera.rotation.set(state.pitch, state.yaw, Math.sin(elapsed * 5.5) * 0.006 * bob, 'YXZ');

  // weapon
  const moveAmt = clamp(Math.hypot(state.vel.x, state.vel.z) / 8.5, 0, 1);
  animateWeapon(weapon, elapsed, Math.min(dt, 0.05), moveAmt, input.firing);

  // enemies
  for (const e of enemies) if (e.alive) animateDemon(e.g, elapsed, Math.min(dt, 0.05), e.moving, e.attacking);

  // pickups
  for (const k of pickups) if (k.alive) animatePickup(k.g, elapsed, Math.min(dt, 0.05));

  // projectiles glow pulse
  for (const p of projectiles) if (p.alive) {
    p.g.userData.glow.scale.setScalar(1.2 + Math.sin(elapsed * 18) * 0.3);
    p.g.rotation.y += dt * 4;
  }

  // fx
  fx.update(Math.min(dt, 0.05));
  for (let i = impacts.length - 1; i >= 0; i--) {
    const im = impacts[i];
    im.t += dt;
    const f = im.t / im.dur;
    if (f >= 1) { scene.remove(im.s); impacts.splice(i, 1); }
    else { im.s.material.opacity = 1 - f; im.s.scale.setScalar((im.dur > 0.2 ? 0.9 : 0.55) * (1 + f * 1.5)); }
  }
  for (let i = tracers.length - 1; i >= 0; i--) {
    const tr = tracers[i];
    tr.t += dt;
    if (tr.t > 0.08) { scene.remove(tr.l); tr.l.geometry.dispose(); tr.l.material.dispose(); tracers.splice(i, 1); }
    else tr.l.material.opacity = 0.85 * (1 - tr.t / 0.08);
  }

  // HUD
  updateHUD(hud, state, Math.min(dt, 0.05), elapsed);

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
// Main loop — fixed timestep accumulator
// ---------------------------------------------------------------------------
let simLast = performance.now();
let acc = 0;
// Cap simulation steps per frame to bound worst-case CPU, but allow enough
// catch-up for slow software renderers so the sim still runs in real time.
const MAX_STEPS = SOFTWARE_GL ? 12 : 5;

// Advance the fixed-timestep simulation by real elapsed wall time. Uses a single
// monotonic performance.now() clock (NOT rAF's frame-start timestamp, which can
// predate a same-frame timer and yield negative dt). Called from both the rAF
// loop and the timer fallback; because it always measures true elapsed time
// since the previous call, physics stays deterministic and real-time no matter
// who ticks it, and can never double-advance.
function advanceSim() {
  const now = performance.now();
  let dt = (now - simLast) / 1000;
  simLast = now;
  if (dt < 0) dt = 0;
  if (dt > 0.25) dt = 0.25; // clamp after tab-out
  acc += dt;
  let steps = 0;
  while (acc >= FIXED && steps < MAX_STEPS) { step(FIXED); acc -= FIXED; steps++; }
  if (steps >= MAX_STEPS) acc = 0; // drop the backlog, don't spiral
}

// Rendering uses its own clock, decoupled from physics. dt is always clamped to
// a small non-negative range so animation/particle decay never runs backwards.
let renderLast = performance.now();
function loop() {
  requestAnimationFrame(loop);
  advanceSim();
  const now = performance.now();
  let rdt = (now - renderLast) / 1000;
  renderLast = now;
  if (rdt < 0) rdt = 0;
  if (rdt > 0.05) rdt = 0.05;
  render(rdt, now / 1000);
}
// Some environments (notably headless Chromium with SwiftShader) throttle
// requestAnimationFrame even while the page is "visible" — physics then stalls
// and input feels dead. Keep the simulation ticking from a timer; rendering
// stays exclusively on rAF so we never double the GPU work.
setInterval(advanceSim, 16);

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
state = freshState();
if (autostart) {
  titleVisible = false;
  document.getElementById('title').classList.add('hidden');
  state.phase = 'play';
  startWave(0);
} else {
  // title click/Enter/Space handlers
  document.getElementById('title').addEventListener('click', () => { initAudio(); startGame(); });
}
// expose for headless verification
window.__HELLBREAK__ = {
  get state() { return state; },
  get enemyCount() { return enemies.filter(e => e.alive).length; },
  get projectileCount() { return projectiles.filter(p => p.alive).length; },
  get pickupCount() { return pickups.filter(p => p.alive).length; },
  step, render, fire, startGame, restart,
  input, renderer, scene, camera, get weapon() { return weapon; },
  get fxCount() { return fx.pool.filter(p => p.life > 0).length; },
};

requestAnimationFrame(loop);
