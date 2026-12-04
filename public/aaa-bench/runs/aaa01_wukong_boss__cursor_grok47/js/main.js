import * as THREE from "../../../_shared/three.module.js";
import { createLibrary } from "./textures.js";
import { createWorld } from "./world.js";
import { createHero, createBoss } from "./actors.js";
import { createVfx } from "./vfx.js";
import { createAudio } from "./audio.js";

const STEP = 1 / 60;
const LIGHT = {
  light1: { dur: 0.46, a0: 0.14, a1: 0.28, chain: 0.26, dmg: 14, poise: 11 },
  light2: { dur: 0.44, a0: 0.12, a1: 0.26, chain: 0.24, dmg: 17, poise: 12 },
  light3: { dur: 0.56, a0: 0.16, a1: 0.34, chain: 99, dmg: 26, poise: 18 },
  heavy: { dur: 0.8, a0: 0.42, a1: 0.58, chain: 99, dmg: 38, poise: 40 },
};
const ATK = {
  slam: { dur: 1.32, h0: 0.74, h1: 0.94, dmg: 24 },
  sweep: { dur: 1.15, h0: 0.5, h1: 0.74, dmg: 20 },
  flop: { dur: 1.5, h0: 0.8, h1: 1.0, dmg: 32 },
  grab: { dur: 1.18, h0: 0.58, h1: 0.8, dmg: 28 },
  beam: { dur: 1.62, h0: 1.06, h1: 1.28, dmg: 26 },
};

const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x24302a);
scene.fog = new THREE.Fog(0x2e3b34, 18, 54);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.12, 150);
camera.position.set(0, 4.5, 14);

const lib = createLibrary(THREE);
setupEnvironment();

const hemi = new THREE.HemisphereLight(0xc9d4cc, 0x3a3424, 0.92);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d4, 1.65);
sun.position.set(-14, 26, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 72;
sun.shadow.camera.left = -24;
sun.shadow.camera.right = 24;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xb7c6d4, 0.85);
fill.position.set(10, 12, 16);
scene.add(fill);
const rim = new THREE.DirectionalLight(0xffc48a, 0.5);
rim.position.set(4, 9, -16);
scene.add(rim);
const goldL = new THREE.PointLight(0xffb060, 3.5, 18, 1.5);
goldL.position.set(0, 3.4, -1);
scene.add(goldL);

const world = createWorld(THREE, lib, scene);
const hero = createHero(THREE, lib);
const bossMesh = createBoss(THREE, lib);
scene.add(hero.root);
scene.add(bossMesh.root);

const blobGeo = new THREE.CircleGeometry(1, 20);
blobGeo.rotateX(-Math.PI / 2);
const heroBlob = new THREE.Mesh(blobGeo, lib.materials.shadow);
heroBlob.scale.setScalar(0.7);
const bossBlob = new THREE.Mesh(blobGeo, lib.materials.shadow.clone());
bossBlob.material.opacity = 0.4;
bossBlob.scale.setScalar(2.4);
scene.add(heroBlob);
scene.add(bossBlob);

const vfx = createVfx(THREE, scene, lib.glowMap);
const audio = createAudio();

const tellGeo = new THREE.RingGeometry(0.7, 0.92, 40);
tellGeo.rotateX(-Math.PI / 2);
const tell = new THREE.Mesh(
  tellGeo,
  new THREE.MeshBasicMaterial({
    color: 0xff9a3c,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
tell.visible = false;
scene.add(tell);
const beamMark = new THREE.Mesh(
  tellGeo,
  new THREE.MeshBasicMaterial({
    color: 0xffe08a,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
beamMark.visible = false;
scene.add(beamMark);

const player = {
  x: 1.1, z: 5.6, vx: 0, vz: 0, yaw: Math.PI * 0.95,
  hp: 120, hpMax: 120, stam: 100, stamMax: 100, focus: 0, sips: 3,
  state: "idle", stateT: 0, iframes: 0, stamDelay: 0, spellCd: 0,
  hitThis: false, focusConsumed: false, healed: false, hurtFlash: 0,
};
const boss = {
  x: -0.3, z: -1.8, yaw: 0.2,
  hp: 560, hpMax: 560, poise: 100,
  state: "idle", stateT: 0, frozen: 0, hitThis: false, impactFx: false,
  burst: false, hurtFlash: 0, idleLeft: 0.8, walkLeft: 0,
  mark: { x: 0, z: 0 },
};

let mode = "title";
let acc = 0;
let steps = 0;
let visualTime = 0;
let camYaw = Math.PI;
let mouseDX = 0;
let shake = 0;
let hitstop = 0;
let glow = 2.2;
let lastFoot = 0;
let endShown = false;
let calloutUntil = 0;
let rng = 90210;

const keys = new Set();
const buf = { light: 0, heavy: 0, dodge: 0, spell: 0, gourd: 0 };
const camPos = new THREE.Vector3(0, 5, 14);
const lookPos = new THREE.Vector3(0, 2, 0);

const el = {
  hp: document.getElementById("hpFill"),
  stam: document.getElementById("stamFill"),
  boss: document.getElementById("bossFill"),
  pips: [...document.querySelectorAll("#pips .pip")],
  sips: [...document.querySelectorAll("#sips .sip")],
  spell: document.getElementById("spellHex"),
  spellIco: document.getElementById("spellIco"),
  needle: document.getElementById("needle"),
  vignette: document.getElementById("vignette"),
  title: document.getElementById("title"),
  end: document.getElementById("end"),
  endTitle: document.getElementById("endTitle"),
  endSub: document.getElementById("endSub"),
  callout: document.getElementById("callout"),
  hint: document.getElementById("hint"),
  floaters: document.getElementById("floaters"),
};

function rand() {
  rng = (rng * 16807) % 2147483647;
  return (rng - 1) / 2147483646;
}
function dampAngle(a, b, lambda, dt) {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * (1 - Math.exp(-lambda * dt));
}
function wrap(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
function distPB() {
  return Math.hypot(player.x - boss.x, player.z - boss.z);
}

function setupEnvironment() {
  const cols = ["#b7c4c8", "#6d8a52", "#e6d3ae", "#1c261c", "#f0eadc", "#445246"];
  const images = cols.map((col) => {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const g = c.getContext("2d");
    g.fillStyle = col;
    g.fillRect(0, 0, 16, 16);
    return c;
  });
  const cube = new THREE.CubeTexture(images);
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromCubemap(cube).texture;
  scene.environmentIntensity = 0.42;
  pmrem.dispose();
}

function separate(ent, radius, ox, oz, or) {
  let dx = ent.x - ox;
  let dz = ent.z - oz;
  let d = Math.hypot(dx, dz);
  const min = radius + or;
  if (d < min) {
    if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
    const push = (min - d) / d;
    ent.x += dx * push;
    ent.z += dz * push;
  }
}
function collide(ent, radius, withBoss) {
  for (const o of world.obstacles) separate(ent, radius, o.x, o.z, o.r);
  if (withBoss) separate(ent, radius, boss.x, boss.z, boss.state === "stagger" ? 2.5 : 1.75);
  const d = Math.hypot(ent.x, ent.z);
  const max = world.radius;
  if (d > max) {
    ent.x *= max / d;
    ent.z *= max / d;
  }
}

function wishDir() {
  let ix = 0;
  let iz = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) iz += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) iz -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
  const fx = Math.sin(camYaw);
  const fz = Math.cos(camYaw);
  const rx = -Math.cos(camYaw);
  const rz = Math.sin(camYaw);
  let x = fx * iz + rx * ix;
  let z = fz * iz + rz * ix;
  const len = Math.hypot(x, z);
  if (len > 1e-4) { x /= len; z /= len; }
  return { x, z, len };
}

function faceBoss() {
  player.yaw = Math.atan2(boss.x - player.x, boss.z - player.z);
}

function resetGame() {
  player.x = 0;
  player.z = 6.6;
  player.vx = 0;
  player.vz = 0;
  player.yaw = Math.PI;
  player.hp = player.hpMax;
  player.stam = player.stamMax;
  player.focus = 0;
  player.sips = 3;
  player.state = "idle";
  player.stateT = 0;
  player.iframes = 0;
  player.stamDelay = 0;
  player.spellCd = 0;
  player.hitThis = false;
  player.focusConsumed = false;
  player.healed = false;
  player.hurtFlash = 0;
  boss.x = 0.2;
  boss.z = -2.4;
  boss.yaw = 0;
  boss.hp = boss.hpMax;
  boss.poise = 100;
  boss.state = "emerge";
  boss.stateT = 0;
  boss.frozen = 0;
  boss.hitThis = false;
  boss.impactFx = false;
  boss.burst = false;
  boss.hurtFlash = 0;
  boss.idleLeft = 0.7;
  mode = "play";
  hitstop = 0;
  shake = 0;
  glow = 2;
  endShown = false;
  calloutUntil = visualTime + 2.4;
  camYaw = Math.PI;
  el.end.style.display = "none";
  el.title.style.display = "none";
  document.body.dataset.mode = "play";
  document.body.dataset.fadehint = "0";
  vfx.reset();
  el.floaters.innerHTML = "";
}

function startFromTitle() {
  if (mode !== "title") return;
  audio.resume();
  resetGame();
}

function showEnd(win) {
  if (endShown) return;
  endShown = true;
  el.endTitle.textContent = win ? "THE WIGHT CRUMBLES" : "FALLEN IN THE MOSS";
  el.endSub.textContent = win
    ? "The gold light thins. The clearing keeps the silence."
    : "The giant's shadow covers the path. Rise and try the staff again.";
  el.end.style.display = "flex";
  document.body.dataset.mode = win ? "victory" : "defeat";
}

function startLight(which) {
  if (player.stam < 8) return;
  player.stam -= 8;
  player.stamDelay = 0.35;
  player.state = which;
  player.stateT = 0;
  player.hitThis = false;
  player.focusConsumed = false;
  faceBoss();
  audio.whoosh();
}
function startHeavy() {
  if (player.stam < 20) return;
  player.stam -= 20;
  player.stamDelay = 0.5;
  player.state = "heavy";
  player.stateT = 0;
  player.hitThis = false;
  player.focusConsumed = player.focus >= 1;
  if (player.focusConsumed) player.focus -= 1;
  faceBoss();
  audio.whoosh();
}
function startDodge() {
  if (player.stam < 26) return;
  player.stam -= 26;
  player.stamDelay = 0.5;
  player.state = "dodge";
  player.stateT = 0;
  player.iframes = 0.3;
  const w = wishDir();
  if (w.len > 0.2) {
    player.dodgeX = w.x;
    player.dodgeZ = w.z;
  } else {
    player.dodgeX = -Math.sin(player.yaw);
    player.dodgeZ = -Math.cos(player.yaw);
  }
  audio.dodge();
  vfx.dust(player.x, 0.15, player.z, 7, 2.4);
}
function startDrink() {
  if (player.sips <= 0 || player.hp >= player.hpMax) return;
  if (player.state === "dead") return;
  player.sips -= 1;
  player.state = "drink";
  player.stateT = 0;
  player.healed = false;
}
function castSpell() {
  if (player.spellCd > 0 || boss.state === "emerge" || boss.state === "dead") return;
  if (distPB() > 16) return;
  player.spellCd = 13.5;
  boss.frozen = 3.2;
  if (ATK[boss.state]) {
    boss.state = "idle";
    boss.stateT = 0;
  }
  audio.spell();
  vfx.ring(boss.x, boss.z, 6.5, 0xffe08a, 0.7);
  vfx.gold(boss.x, 3.2, boss.z, 22);
  glow = Math.max(glow, 8);
  shake = Math.max(shake, 0.12);
}

function cancelOk() {
  const st = player.state;
  if (st === "idle" || st === "run" || st === "sprint") return true;
  if (st === "hitstun" && player.stateT > 0.34) return true;
  if (st === "drink" && player.stateT > 0.48) return true;
  if (st === "dodge" && player.stateT > 0.38) return true;
  const spec = LIGHT[st];
  if (spec && player.stateT >= spec.chain) return true;
  return false;
}
function nextLight() {
  if (player.state === "light1" && player.stateT >= LIGHT.light1.chain) return "light2";
  if (player.state === "light2" && player.stateT >= LIGHT.light2.chain) return "light3";
  return "light1";
}

function hurtPlayer(dmg) {
  if (player.hp <= 0 || player.iframes > 0 || player.state === "dead") return false;
  player.hp = Math.max(0, player.hp - dmg);
  player.hurtFlash = 0.4;
  const ang = Math.atan2(player.x - boss.x, player.z - boss.z);
  player.vx = Math.sin(ang) * 7.5;
  player.vz = Math.cos(ang) * 7.5;
  audio.hurt();
  shake = Math.max(shake, 0.32);
  vfx.sparks(player.x, 1.2, player.z, 12, false);
  if (player.hp <= 0) {
    player.state = "dead";
    player.stateT = 0;
    audio.defeat();
  } else {
    player.state = "hitstun";
    player.stateT = 0;
  }
  return true;
}

function damageBoss(dmg, poiseHit) {
  if (boss.state === "dead" || boss.state === "emerge") return;
  boss.hp -= dmg;
  boss.poise -= poiseHit;
  boss.hurtFlash = 0.14;
  const hx = player.x + Math.sin(player.yaw) * 1.45;
  const hz = player.z + Math.cos(player.yaw) * 1.45;
  const hy = boss.state === "stagger" ? 1.1 : 1.45;
  const heavy = player.state === "heavy";
  vfx.sparks(hx, hy, hz, heavy ? 20 : 9, heavy);
  vfx.dust(hx, 0.3, hz, 6, 2.2);
  audio.hit(heavy || player.state === "light3");
  shake = Math.max(shake, heavy ? 0.26 : 0.09);
  hitstop = heavy ? 0.06 : player.state === "light3" ? 0.04 : 0.022;
  spawnFloater(hx, hy + 0.4, hz, Math.round(dmg));
  glow = Math.max(glow, heavy ? 9 : 4);
  if (!player.focusConsumed && player.state !== "heavy") {
    player.focus = Math.min(3, player.focus + (player.state === "light3" ? 0.36 : 0.24));
  }
  if (boss.hp <= 0) {
    boss.hp = 0;
    boss.state = "dead";
    boss.stateT = 0;
    boss.frozen = 0;
    vfx.debris(boss.x, 2.2, boss.z, 12);
    vfx.gold(boss.x, 2.6, boss.z, 30);
    vfx.ring(boss.x, boss.z, 8, 0xffd8a0, 0.7);
    audio.roar();
    shake = 0.5;
    glow = 16;
    return;
  }
  if (boss.poise <= 0 && boss.state !== "stagger" && boss.state !== "getup") {
    boss.poise = 0;
    boss.state = "stagger";
    boss.stateT = 0;
    boss.frozen = 0;
    boss.hitThis = true;
    audio.roar();
    audio.slam();
    shake = 0.42;
    vfx.dust(boss.x, 0.5, boss.z, 18, 5);
    vfx.debris(boss.x, 1.4, boss.z, 7);
    glow = 10;
  }
}

function tryPlayerHit() {
  const spec = LIGHT[player.state];
  if (!spec || player.hitThis) return;
  if (player.stateT < spec.a0 || player.stateT > spec.a1) return;
  const bossR = boss.state === "stagger" ? 3.35 : 2.2;
  const reach = player.state === "heavy" ? 3.35 : 2.75;
  const face = Math.atan2(boss.x - player.x, boss.z - player.z);
  if (distPB() < reach + bossR && Math.abs(wrap(face - player.yaw)) < 1.2) {
    player.hitThis = true;
    let dmg = spec.dmg;
    let poise = spec.poise;
    if (player.state === "heavy" && player.focusConsumed) {
      dmg = 68;
      poise = 82;
    }
    if (boss.frozen > 0) dmg *= 1.22;
    if (boss.state === "stagger") dmg *= 1.4;
    damageBoss(dmg, poise);
  }
}

function bossImpactPoint() {
  const fx = Math.sin(boss.yaw);
  const fz = Math.cos(boss.yaw);
  if (boss.state === "beam") return { x: boss.mark.x, z: boss.mark.z, y: 0.2 };
  if (boss.state === "flop") return { x: boss.x, z: boss.z, y: 0.3 };
  return { x: boss.x + fx * 2.15, z: boss.z + fz * 2.15, y: 0.4 };
}

function tryBossHit() {
  const spec = ATK[boss.state];
  if (!spec) return;
  if (boss.stateT >= spec.h0 && !boss.impactFx) {
    boss.impactFx = true;
    const p = bossImpactPoint();
    if (boss.state === "beam") {
      vfx.gold(p.x, 2.4, p.z, 18);
      vfx.flash(p.x, 3.2, p.z, 2.4, 0xffe0a0);
      glow = Math.max(glow, 14);
      audio.slam();
    } else if (boss.state === "flop" || boss.state === "slam") {
      vfx.dust(p.x, 0.2, p.z, 16, 6);
      vfx.debris(p.x, 0.6, p.z, boss.state === "flop" ? 8 : 5);
      vfx.ring(p.x, p.z, boss.state === "flop" ? 7 : 4.2, 0xffb060, 0.45);
      audio.slam();
      shake = Math.max(shake, boss.state === "flop" ? 0.38 : 0.28);
    } else {
      vfx.dust(p.x, 0.4, p.z, 8, 3);
      audio.whoosh();
    }
  }
  if (boss.hitThis || boss.stateT < spec.h0 || boss.stateT > spec.h1) return;
  const fx = Math.sin(boss.yaw);
  const fz = Math.cos(boss.yaw);
  let hit = false;
  const d = distPB();
  const face = Math.atan2(player.x - boss.x, player.z - boss.z);
  const ad = Math.abs(wrap(face - boss.yaw));
  if (boss.state === "slam") {
    hit = Math.hypot(player.x - (boss.x + fx * 2.1), player.z - (boss.z + fz * 2.1)) < 3.05;
  } else if (boss.state === "sweep") {
    hit = d < 4.35 && ad < 1.2;
  } else if (boss.state === "flop") {
    hit = d < 5.05;
  } else if (boss.state === "grab") {
    hit = d < 3.2 && ad < 0.58;
  } else if (boss.state === "beam") {
    hit = Math.hypot(player.x - boss.mark.x, player.z - boss.mark.z) < 2.15;
  }
  if (hit) {
    boss.hitThis = true;
    hurtPlayer(spec.dmg);
  }
}

function pickAttack() {
  const d = distPB();
  const r = rand();
  if (d > 8.2) return r < 0.6 ? "beam" : "walk";
  if (d > 5.1) return r < 0.35 ? "flop" : r < 0.7 ? "beam" : "walk";
  const bag = ["slam", "sweep", "grab", "flop", "sweep", "slam"];
  return bag[Math.floor(rand() * bag.length)];
}
function beginBoss(name) {
  if (name === "walk") {
    boss.state = "walk";
    boss.stateT = 0;
    boss.walkLeft = 0.55 + rand() * 0.5;
    return;
  }
  boss.state = name;
  boss.stateT = 0;
  boss.hitThis = false;
  boss.impactFx = false;
  if (name === "beam") {
    boss.mark.x = player.x;
    boss.mark.z = player.z;
  }
  audio.tell();
}

function updateBoss(dt) {
  if (boss.hurtFlash > 0) boss.hurtFlash -= dt;
  if (boss.frozen > 0) boss.frozen -= dt;
  if (boss.state === "dead") {
    boss.stateT += dt;
    if (boss.stateT > 1.25 && mode === "play") {
      mode = "victory";
      audio.victory();
      showEnd(true);
    }
    return;
  }
  const held = boss.frozen > 0 && boss.state !== "stagger" && boss.state !== "getup" && boss.state !== "emerge";
  if (held) {
    const face = Math.atan2(player.x - boss.x, player.z - boss.z);
    boss.yaw = dampAngle(boss.yaw, face, 2, dt);
    if (boss.frozen <= 0) {
      boss.state = "idle";
      boss.stateT = 0;
      boss.idleLeft = 0.4;
    }
    return;
  }
  boss.stateT += dt;
  if (boss.state !== "stagger" && boss.state !== "getup") {
    boss.poise = Math.min(100, boss.poise + 7 * dt);
  }
  const face = Math.atan2(player.x - boss.x, player.z - boss.z);
  const turn = boss.state === "walk" || boss.state === "idle" || boss.state === "emerge" ? 4.2 : 1.05;
  if (boss.state !== "stagger" && boss.state !== "getup") {
    boss.yaw = dampAngle(boss.yaw, face, turn, dt);
  }

  if (boss.state === "emerge") {
    if (!boss.burst && boss.stateT > 0.28) {
      boss.burst = true;
      vfx.debris(boss.x, 1.2, boss.z, 12);
      vfx.gold(boss.x, 2.4, boss.z, 36);
      vfx.flash(boss.x, 3.5, boss.z, 3.2, 0xffd9a0);
      vfx.ring(boss.x, boss.z, 9, 0xffc56a, 0.7);
      audio.slam();
      audio.roar();
      shake = 0.5;
      glow = 22;
    }
    if (boss.stateT > 1.55) {
      boss.state = "idle";
      boss.stateT = 0;
      boss.idleLeft = 0.55;
      calloutUntil = visualTime + 1.8;
    }
    return;
  }
  if (boss.state === "walk") {
    const d = distPB();
    if (d > 3.35) {
      boss.x += Math.sin(boss.yaw) * 3.35 * dt;
      boss.z += Math.cos(boss.yaw) * 3.35 * dt;
      collide(boss, 1.45, false);
    }
    boss.walkLeft -= dt;
    if (d < 3.55 || boss.walkLeft <= 0) {
      let next = pickAttack();
      if (next === "walk") next = d > 6.5 ? "beam" : "slam";
      beginBoss(next);
    }
    return;
  }
  if (boss.state === "idle") {
    boss.idleLeft -= dt;
    if (boss.idleLeft <= 0) beginBoss(pickAttack());
    return;
  }
  if (boss.state === "stagger") {
    if (boss.stateT > 2.5) {
      boss.state = "getup";
      boss.stateT = 0;
      boss.poise = 100;
      vfx.gold(boss.x, 2, boss.z, 18);
      vfx.flash(boss.x, 3.4, boss.z, 2.6, 0xffe2b0);
      audio.roar();
      glow = 12;
    }
    return;
  }
  if (boss.state === "getup") {
    if (boss.stateT > 1.2) {
      boss.state = "idle";
      boss.stateT = 0;
      boss.idleLeft = 0.42;
      vfx.ring(boss.x, boss.z, 5, 0xffe0a0, 0.4);
    }
    return;
  }
  tryBossHit();
  const spec = ATK[boss.state];
  if (spec && boss.stateT >= spec.dur) {
    boss.state = "idle";
    boss.stateT = 0;
    boss.idleLeft = 0.28 + rand() * 0.32;
  }
}

function updatePlayer(dt) {
  if (player.iframes > 0) player.iframes -= dt;
  if (player.spellCd > 0) player.spellCd -= dt;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  player.stateT += dt;

  if (player.state === "dead") {
    player.vx *= Math.exp(-3 * dt);
    player.vz *= Math.exp(-3 * dt);
    player.x += player.vx * dt;
    player.z += player.vz * dt;
    if (player.stateT > 0.9 && mode === "play") {
      mode = "defeat";
      showEnd(false);
    }
    return;
  }

  if (player.stamDelay > 0) player.stamDelay -= dt;
  else player.stam = Math.min(player.stamMax, player.stam + 24 * dt);

  for (const k of Object.keys(buf)) buf[k] = Math.max(0, buf[k] - dt);

  if (cancelOk()) {
    if (buf.dodge > 0) { buf.dodge = 0; startDodge(); }
    else if (buf.heavy > 0) { buf.heavy = 0; startHeavy(); }
    else if (buf.light > 0) { buf.light = 0; startLight(nextLight()); }
    else if (buf.spell > 0) { buf.spell = 0; castSpell(); }
    else if (buf.gourd > 0) { buf.gourd = 0; startDrink(); }
  }

  const sprintHeld = keys.has("ShiftLeft") || keys.has("ShiftRight");
  if (player.state === "dodge") {
    const u = player.stateT / 0.46;
    const sp = u < 0.6 ? 15 : 15 * Math.max(0, 1 - (u - 0.6) / 0.4);
    player.vx = player.dodgeX * sp;
    player.vz = player.dodgeZ * sp;
    player.yaw = dampAngle(player.yaw, Math.atan2(player.dodgeX, player.dodgeZ), 12, dt);
    if (player.stateT > 0.46) player.state = "idle";
  } else if (LIGHT[player.state]) {
    const lunging = player.stateT > 0.12 && player.stateT < 0.32;
    const sp = lunging ? (player.state === "heavy" ? 1.2 : 2.4) : 0.35;
    player.vx = Math.sin(player.yaw) * sp;
    player.vz = Math.cos(player.yaw) * sp;
    tryPlayerHit();
    const spec = LIGHT[player.state];
    if (player.stateT > spec.dur) {
      player.state = "idle";
      player.focusConsumed = false;
    }
  } else if (player.state === "drink") {
    player.vx *= Math.exp(-8 * dt);
    player.vz *= Math.exp(-8 * dt);
    faceBossSoft(dt, 6);
    if (player.stateT > 0.24 && !player.healed) {
      player.healed = true;
      player.hp = Math.min(player.hpMax, player.hp + 42);
      audio.heal();
      vfx.gold(player.x, 1.3, player.z, 10);
    }
    if (player.stateT > 0.62) player.state = "idle";
  } else if (player.state === "hitstun") {
    player.vx *= Math.exp(-5 * dt);
    player.vz *= Math.exp(-5 * dt);
    if (player.stateT > 0.38) player.state = "idle";
  } else {
    const w = wishDir();
    const moving = w.len > 0.2;
    const sprint = moving && sprintHeld && player.stam > 1;
    const max = sprint ? 9.1 : 5.7;
    if (moving) {
      player.vx = w.x * max;
      player.vz = w.z * max;
      player.yaw = dampAngle(player.yaw, Math.atan2(w.x, w.z), 14, dt);
      player.state = sprint ? "sprint" : "run";
      if (sprint) {
        player.stam = Math.max(0, player.stam - 22 * dt);
        player.stamDelay = 0.45;
      }
      if (visualTime - lastFoot > (sprint ? 0.26 : 0.38)) {
        lastFoot = visualTime;
        audio.foot();
        vfx.dust(player.x, 0.05, player.z, 3, 1.4);
      }
    } else {
      player.vx *= Math.exp(-14 * dt);
      player.vz *= Math.exp(-14 * dt);
      player.state = "idle";
      faceBossSoft(dt, 7);
    }
  }

  player.x += player.vx * dt;
  player.z += player.vz * dt;
  collide(player, 0.42, true);
}

function faceBossSoft(dt, k) {
  const target = Math.atan2(boss.x - player.x, boss.z - player.z);
  player.yaw = dampAngle(player.yaw, target, k, dt);
}

function physics(dt) {
  if (hitstop > 0) {
    hitstop -= dt;
    return;
  }
  if (mode !== "play") return;
  steps += 1;
  updatePlayer(dt);
  if (mode === "play") updateBoss(dt);
}

function updateCamera(dt) {
  if (mode === "title") {
    const ang = visualTime * 0.16;
    const desired = new THREE.Vector3(Math.sin(ang) * 14, 5.6, Math.cos(ang) * 14);
    camPos.lerp(desired, 1 - Math.exp(-1.6 * dt));
    camera.position.copy(camPos);
    camera.lookAt(0, 2.8, -1.2);
    return;
  }
  camYaw += mouseDX;
  mouseDX = 0;
  const desiredYaw = Math.atan2(boss.x - player.x, boss.z - player.z);
  camYaw = dampAngle(camYaw, desiredYaw, 2.2, dt);
  const lookX = player.x + (boss.x - player.x) * 0.2;
  const lookZ = player.z + (boss.z - player.z) * 0.2;
  const lookY = boss.state === "stagger" ? 1.6 : 1.7;
  const dist = boss.state === "emerge" ? 9.4 : boss.state === "dead" ? 10 : 7.7;
  const pitch = 0.46;
  const cp = Math.cos(pitch);
  const desired = new THREE.Vector3(
    lookX - Math.sin(camYaw) * dist * cp,
    lookY + Math.sin(pitch) * dist * 0.78,
    lookZ - Math.cos(camYaw) * dist * cp
  );
  if (shake > 0) {
    desired.x += (Math.random() - 0.5) * shake;
    desired.y += (Math.random() - 0.5) * shake * 0.55;
    shake = Math.max(0, shake - dt * 1.35);
  }
  camPos.lerp(desired, 1 - Math.exp(-7 * dt));
  lookPos.lerp(new THREE.Vector3(lookX, lookY, lookZ), 1 - Math.exp(-9 * dt));
  camera.position.copy(camPos);
  camera.lookAt(lookPos);
}

function updateTelegraphs() {
  const spec = ATK[boss.state];
  const show = mode === "play" && spec && boss.stateT < spec.h0 && boss.frozen <= 0;
  tell.visible = show && boss.state !== "beam";
  beamMark.visible = mode === "play" && boss.state === "beam";
  if (tell.visible) {
    const p = bossImpactPoint();
    const u = boss.stateT / spec.h0;
    const wide = boss.state === "flop" ? 5.2 : boss.state === "sweep" ? 3.6 : boss.state === "grab" ? 1.5 : 2.6;
    tell.position.set(boss.state === "flop" ? boss.x : p.x, 0.08, boss.state === "flop" ? boss.z : p.z);
    tell.scale.setScalar(0.35 + u * wide);
    tell.material.opacity = 0.25 + u * 0.65;
    tell.material.color.set(boss.state === "flop" ? 0xff5a32 : 0xffae55);
  }
  if (beamMark.visible) {
    const u = Math.min(1, boss.stateT / ATK.beam.h0);
    beamMark.position.set(boss.mark.x, 0.09, boss.mark.z);
    beamMark.scale.setScalar(3.4 - u * 2.3);
    beamMark.material.opacity = 0.35 + u * 0.6;
  }
  if (boss.frozen > 0 && boss.state !== "dead") {
    tell.visible = true;
    tell.position.set(boss.x, 0.1, boss.z);
    tell.scale.setScalar(3.2 + Math.sin(visualTime * 8) * 0.15);
    tell.material.opacity = 0.55;
    tell.material.color.set(0xffe7a8);
  }
}

function spawnFloater(x, y, z, text) {
  if (el.floaters.childElementCount > 8) el.floaters.firstChild.remove();
  const node = document.createElement("div");
  node.className = "floater";
  node.textContent = String(text);
  el.floaters.appendChild(node);
  node._life = 0.7;
  node._x = x;
  node._y = y;
  node._z = z;
}
const _proj = new THREE.Vector3();
function updateFloaters(dt) {
  const nodes = [...el.floaters.children];
  for (const node of nodes) {
    node._life -= dt;
    node._y += dt * 1.3;
    if (node._life <= 0) { node.remove(); continue; }
    _proj.set(node._x, node._y, node._z).project(camera);
    const sx = (_proj.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-_proj.y * 0.5 + 0.5) * window.innerHeight;
    node.style.transform = `translate(${sx}px, ${sy}px)`;
    node.style.opacity = String(Math.min(1, node._life * 2));
  }
}

function updateHud() {
  const hpPct = Math.max(0, player.hp / player.hpMax);
  el.hp.style.width = `${hpPct * 100}%`;
  el.hp.classList.toggle("low", hpPct < 0.35);
  el.stam.style.width = `${Math.max(0, player.stam / player.stamMax) * 100}%`;
  const bp = Math.max(0, boss.hp / boss.hpMax);
  el.boss.style.width = `${bp * 100}%`;
  el.boss.classList.toggle("flash", boss.hurtFlash > 0);
  el.pips.forEach((pip, i) => {
    const f = Math.max(0, Math.min(1, player.focus - i));
    pip.classList.toggle("on", f > 0.85);
    pip.style.opacity = String(0.35 + f * 0.65);
  });
  el.sips.forEach((sip, i) => sip.classList.toggle("on", i < player.sips));
  const ready = player.spellCd <= 0;
  el.spell.classList.toggle("ready", ready);
  el.spellIco.textContent = ready ? "印" : Math.ceil(player.spellCd).toString();
  const rel = Math.atan2(boss.x - player.x, boss.z - player.z) - camYaw;
  el.needle.style.transform = `rotate(${rel}rad)`;
  el.vignette.classList.toggle("hurt", player.hurtFlash > 0 || (player.hp > 0 && player.hp < player.hpMax * 0.3 && Math.sin(visualTime * 6) > 0));
  el.callout.classList.toggle("show", visualTime < calloutUntil && (boss.state === "emerge" || boss.state === "idle"));
  if (mode === "play" && visualTime > 9) document.body.dataset.fadehint = "1";
  document.body.dataset.mode = mode;
}

function syncMeshes() {
  hero.root.position.set(player.x, 0, player.z);
  hero.yaw.rotation.y = player.yaw;
  hero.pose(player, visualTime);
  bossMesh.root.position.set(boss.x, 0, boss.z);
  bossMesh.yaw.rotation.y = boss.yaw;
  bossMesh.pose(boss, visualTime);
  heroBlob.position.set(player.x, 0.025, player.z);
  bossBlob.position.set(boss.x, 0.03, boss.z);
  const pulse = boss.state === "beam" ? 7 : boss.state === "emerge" ? 4 : boss.frozen > 0 ? 5 : 0;
  glow = Math.max(pulse, glow - 0.16);
  goldL.intensity = 0.8 + glow * 0.28;
  goldL.position.set(boss.x, boss.state === "stagger" ? 1.4 : 3.3, boss.z);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let frameDt = (now - last) / 1000;
  last = now;
  if (frameDt < 0) frameDt = 0;
  if (frameDt > 0.25) frameDt = 0.25;
  visualTime += frameDt;
  if (mode === "title") {
    vfx.update(frameDt);
  } else {
    acc += frameDt;
    let guard = 0;
    while (acc >= STEP && guard < 12) {
      physics(STEP);
      vfx.update(STEP);
      acc -= STEP;
      guard += 1;
    }
    if (acc > STEP) acc = acc % STEP;
  }
  syncMeshes();
  updateCamera(frameDt);
  updateTelegraphs();
  updateFloaters(frameDt);
  updateHud();
  renderer.render(scene, camera);
  window.__game.ready = true;
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  audio.resume();
  if (mode === "title" && (e.code === "Enter" || e.code === "Space")) {
    startFromTitle();
    return;
  }
  if (e.code === "KeyR" && mode !== "title") {
    audio.resume();
    resetGame();
    return;
  }
  keys.add(e.code);
  if (mode !== "play") return;
  if (e.code === "KeyJ" || e.code === "KeyU") buf.light = 0.16;
  if (e.code === "KeyK") buf.heavy = 0.16;
  if (e.code === "Space") buf.dodge = 0.16;
  if (e.code === "KeyQ") buf.spell = 0.16;
  if (e.code === "KeyF") buf.gourd = 0.16;
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("mousedown", (e) => {
  audio.resume();
  if (mode === "title") { startFromTitle(); return; }
  if (mode !== "play") return;
  if (e.button === 0) buf.light = 0.16;
  if (e.button === 2) buf.heavy = 0.16;
  if (canvas.requestPointerLock) canvas.requestPointerLock();
});
window.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement === canvas) mouseDX += e.movementX * 0.0024;
});
document.getElementById("begin").addEventListener("click", startFromTitle);
document.getElementById("again").addEventListener("click", () => { audio.resume(); resetGame(); });
el.title.addEventListener("click", (e) => {
  if (e.target.id === "begin") return;
  startFromTitle();
});

window.__game = {
  get steps() { return steps; },
  get mode() { return mode; },
  get player() { return { x: player.x, z: player.z, hp: player.hp, state: player.state, yaw: player.yaw }; },
  get boss() { return { x: boss.x, z: boss.z, hp: boss.hp, state: boss.state, poise: boss.poise }; },
  ready: false,
  STEP,
};

if (new URLSearchParams(location.search).has("autostart")) {
  el.title.style.display = "none";
  resetGame();
}

requestAnimationFrame(frame);
