import * as THREE from 'three';
import { buildTrack } from './track.js';
import { buildWorld } from './world.js';
import { makeCar } from './models.js';
import { AudioEngine } from './audio.js';
import { Particles, SpeedStreaks } from './vfx.js';

// =====================================================================
//  HORIZON SPRINT — a standalone Three.js arcade checkpoint racer
//  Physics: track-relative (curvilinear). Speed drives progress along the
//  spline; steering controls lateral lane position with momentum + drift.
//  Deterministic fixed 1/60s timestep, decoupled from render.
// =====================================================================

const FIXED_DT = 1 / 60;
const MAX_SUBSTEPS = 5;
const MAX_SPEED = 80;            // m/s (~288 km/h)
const START_TIME = 42;
const CHECKPOINT_BONUS = 6.5;
const TOTAL_LAPS = 2;
const NUM_RIVALS = 3;
const START_U = 0.002;

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

// ---------- DOM ----------
const $ = id => document.getElementById(id);
const dom = {
  app: $('app'), title: $('title'), result: $('result'), loading: $('loading'),
  startBtn: $('startBtn'), againBtn: $('againBtn'), hud: $('hud'),
  posVal: $('posVal'), lapVal: $('lapVal'), gateVal: $('gateVal'),
  timer: $('timer'), split: $('split'), speedVal: $('speedVal'),
  gear: $('gear'), needle: $('needle'), nitroFill: $('nitroFill'),
  nitroTrack: $('nitroTrack'), topSpeedVal: $('topSpeedVal'),
  toast: $('toast'), wrongway: $('wrongway'), countdown: $('countdown'),
  driftBadge: $('driftBadge'), flash: $('flash'),
  resultTitle: $('resultTitle'), resultSub: $('resultSub'), resultKicker: $('resultKicker'),
  rTime: $('rTime'), rPos: $('rPos'), rTop: $('rTop'), rGates: $('rGates'),
  ticks: $('ticks'),
};

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
dom.app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 1600);

// ---------- World ----------
const track = buildTrack(scene, 1.0);
const world = buildWorld(scene, track, { quality: 1.0 });

// ---------- VFX + Audio ----------
const particles = new Particles(scene, 1100);
const streaks = new SpeedStreaks(scene);
const audio = new AudioEngine();

// ---------- Cars ----------
const HERO_COLORS = { primary: 0x33363e, secondary: 0xeceef2, accent: 0xcf2a1c };
const RIVAL_COLORS = [
  { primary: 0xc42d1c, secondary: 0x8a1c12, accent: 0xffcf3a },
  { primary: 0x16243f, secondary: 0x0e1830, accent: 0x39a0ff },
  { primary: 0x2b2b30, secondary: 0x191a1e, accent: 0xc7f23a },
];

const hero = makeCar(HERO_COLORS);
scene.add(hero);
const rivals = [];
for (let i = 0; i < NUM_RIVALS; i++) {
  const car = makeCar(RIVAL_COLORS[i]);
  scene.add(car);
  rivals.push({
    car, u: (i + 1) * 0.006, speed: 34 + i * 2.5, targetSpeed: 36 + i * 3,
    lane: [-3.3, 3.3, 0][i], laneTarget: [-3.3, 3.3, 0][i],
    totalU: 0, color: RIVAL_COLORS[i], wheelSpin: 0,
  });
}

// ---------- Game state ----------
const keys = new Set();
const state = {
  phase: 'title',        // title | countdown | race | finish
  time: START_TIME,
  elapsed: 0,
  countdown: 3.0,
  gatesPassed: 0,
  lap: 1,
  totalU: 0,             // monotonic curve-laps traveled (start ≈ 0)
  best: null,
  topSpeed: 0,
  driftCharge: 0,
  boosting: false,
  wrongWay: false,
  shake: 0,
  camMode: 0,
  mouseLook: 0,
  combo: 0,
};

// Canonical player state is track-relative.
const player = {
  u: START_U,            // 0..1 curve parameter
  lateral: 0,            // meters from centerline (+ right)
  speed: 0,              // m/s along track (signed)
  lateralVel: 0,
  steer: 0,
  drift: 0,
  nitro: 1,
  onRoad: true,
  // derived world transform
  x: 0, y: 0, z: 0, yaw: 0,
};

// ---------- Input ----------
const START_KEYS = ['Enter', 'Space'];
window.addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Space'].includes(e.key) ||
      ['w', 'a', 's', 'd', 'r', 'c'].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === 'r') restart();
  if (k === 'c') state.camMode = (state.camMode + 1) % 3;
  if (state.phase === 'title' && START_KEYS.includes(e.key)) startGame();
  else if (state.phase === 'finish' && START_KEYS.includes(e.key)) restart();
});
window.addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener('blur', () => keys.clear());

dom.startBtn.addEventListener('click', startGame);
dom.againBtn.addEventListener('click', restart);
dom.result.addEventListener('click', e => { if (e.target === dom.result) restart(); });

let dragging = false, lastMX = 0;
renderer.domElement.addEventListener('pointerdown', e => { dragging = true; lastMX = e.clientX; audio.init(); audio.resume(); });
window.addEventListener('pointerup', () => dragging = false);
window.addEventListener('pointermove', e => {
  if (dragging) { state.mouseLook = clamp(state.mouseLook + (e.clientX - lastMX) * 0.003, -0.9, 0.9); lastMX = e.clientX; }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- Helpers ----------
function fmtTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function ordinal(n) { return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : n + 'th'; }

function toast(msg, color) {
  dom.toast.textContent = msg;
  dom.toast.style.borderColor = color || '#c7f23a';
  dom.toast.style.color = color || '#c7f23a';
  dom.toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => dom.toast.classList.remove('show'), 1300);
}
function flash(alpha = 0.5) {
  dom.flash.style.transition = 'none';
  dom.flash.style.opacity = alpha;
  requestAnimationFrame(() => { dom.flash.style.transition = 'opacity .4s'; dom.flash.style.opacity = 0; });
}

// Compute the derived world transform from (u, lateral).
function syncWorldTransform() {
  const s = track.sampleAt(player.u);
  const px = s.p.x + s.side.x * player.lateral;
  const pz = s.p.z + s.side.z * player.lateral;
  player.x = px; player.y = s.p.y; player.z = pz;
  // heading follows track tangent + steering/drift visual offset
  const baseYaw = Math.atan2(s.tangent.x, s.tangent.z);
  const slide = clamp(player.lateralVel * 0.018, -0.35, 0.35);
  player.yaw = baseYaw + player.steer * 0.10 + slide;
  return s;
}

// ---------- Reset / Start ----------
function placeAtStart() {
  player.u = START_U; player.lateral = 0; player.speed = 0;
  player.lateralVel = 0; player.steer = 0; player.drift = 0;
  player.nitro = 1; player.onRoad = true;
  syncWorldTransform();
}

function resetState() {
  state.time = START_TIME; state.elapsed = 0; state.countdown = 3.0;
  state.gatesPassed = 0; state.lap = 1; state.totalU = 0;
  state.topSpeed = 0; state.driftCharge = 0; state.boosting = false;
  state.wrongWay = false; state.shake = 0; state.combo = 0;
  placeAtStart();
  rivals.forEach((rv, i) => {
    rv.u = 0.006 + i * 0.006; rv.totalU = 0;
    rv.speed = 32 + i * 2; rv.targetSpeed = 34 + i * 3;
    rv.lane = [-3.3, 3.3, 0][i]; rv.laneTarget = rv.lane; rv.wheelSpin = 0;
    placeRival(rv);
  });
  world.gates.forEach(g => { g.mesh.userData.pink.emissiveIntensity = 0.35; });
  updateHUD();
}

function startGame() {
  audio.init(); audio.resume();
  dom.title.classList.add('hidden');
  dom.result.classList.add('hidden');
  resetState();
  state.phase = 'countdown';
  stepPhysics._lastN = -1;
  dom.countdown.style.display = 'block';
  dom.countdown.classList.remove('go');
}
function restart() {
  audio.init(); audio.resume();
  dom.title.classList.add('hidden');
  dom.result.classList.add('hidden');
  resetState();
  state.phase = 'countdown';
  stepPhysics._lastN = -1;
  dom.countdown.style.display = 'block';
  dom.countdown.classList.remove('go');
}

// ---------- Rival placement ----------
function placeRival(rv) {
  const s = track.sampleAt(rv.u);
  const px = s.p.x + s.side.x * rv.lane;
  const pz = s.p.z + s.side.z * rv.lane;
  rv.car.position.set(px, s.p.y, pz);
  rv.car.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
  for (const w of rv.car.userData.wheels) w.mesh.rotation.x = rv.wheelSpin;
}

// ---------- Physics (fixed 1/60 step) ----------
function stepPhysics(dt) {
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    const el = dom.countdown;
    if (state.countdown <= 0) {
      state.phase = 'race';
      el.style.display = 'none';
      toast('GO!', '#c7f23a');
      audio.countdown(true);
      flash(0.35);
    } else if (n !== stepPhysics._lastN) {
      stepPhysics._lastN = n;
      el.textContent = String(n);
      audio.countdown(false);
    }
    return;
  }
  if (state.phase !== 'race') return;

  // ---- input ----
  const up = keys.has('w') || keys.has('ArrowUp');
  const down = keys.has('s') || keys.has('ArrowDown');
  const left = keys.has('a') || keys.has('ArrowLeft');
  const right = keys.has('d') || keys.has('ArrowRight');
  const handbrake = keys.has(' ') || keys.has('Space');
  const wantBoost = keys.has('Shift') || keys.has('ShiftLeft') || keys.has('ShiftRight');
  const throttle = up ? 1 : 0;
  const brake = down ? 1 : 0;
  const steerInput = (right ? 1 : 0) - (left ? 1 : 0);
  player.steer = lerp(player.steer, steerInput, 1 - Math.pow(0.0008, dt));

  // ---- longitudinal speed ----
  const speed01 = clamp(Math.abs(player.speed) / MAX_SPEED, 0, 1);
  let accel = throttle * (36 - speed01 * 17);
  accel -= brake * (player.speed > 0.5 ? 52 : 18);
  accel -= Math.sign(player.speed) * (2.0 + speed01 * speed01 * 7);

  const offRoad = Math.abs(player.lateral) > track.ROAD_W / 2 - 0.3;
  if (offRoad) {
    accel -= Math.sign(player.speed) * 24;
    player.speed *= 0.975;
    if (Math.random() < 0.55) particles.dust(player.x, player.y + 0.2, player.z, 2, 1.4);
  }

  state.boosting = false;
  if (wantBoost && player.nitro > 0.02 && player.speed > 3) {
    accel += 34;
    player.nitro = clamp(player.nitro - dt * 0.32, 0, 1);
    state.boosting = true;
    if (Math.random() < 0.8) {
      const back = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      particles.boostFlame(player.x + back.x * 2.3, player.y + 0.45, player.z + back.z * 2.3, back, 2);
    }
  } else {
    player.nitro = clamp(player.nitro + dt * 0.13, 0, 1);
  }
  if (state.driftCharge > 0.5) {
    player.nitro = clamp(player.nitro + dt * 0.25, 0, 1);
    state.driftCharge -= dt * 0.5;
  }
  player.speed = clamp(player.speed + accel * dt, -14, MAX_SPEED + (state.boosting ? 12 : 0));

  // ---- lateral steering / drift ----
  const steerAuthority = clamp(Math.abs(player.speed) / 16, 0, 1);
  player.drift = lerp(player.drift, handbrake && Math.abs(player.speed) > 10 ? 1 : 0, 1 - Math.pow(0.02, dt));
  const maxLateral = (9 + player.drift * 8) * steerAuthority;
  const targetLatVel = player.steer * maxLateral;
  const grip = handbrake ? 2.2 : 6.5;
  player.lateralVel = lerp(player.lateralVel, targetLatVel, 1 - Math.pow(0.0001 / grip, dt));
  // extra slide while drifting
  if (player.drift > 0.3 && Math.abs(player.speed) > 12) {
    player.lateralVel += player.steer * player.speed * dt * 0.5;
    state.driftCharge = clamp(state.driftCharge + dt * 0.7, 0, 1.5);
    if (Math.random() < 0.6) particles.dust(player.x, player.y + 0.1, player.z, 1, 0.8);
  }
  player.lateral += player.lateralVel * dt;

  // ---- walls / soft barriers ----
  const wallLimit = track.ROAD_W / 2 + track.SHOULDER_W + 1.2;
  if (Math.abs(player.lateral) > wallLimit) {
    player.lateral = Math.sign(player.lateral) * wallLimit;
    player.lateralVel *= -0.3;
    player.speed *= 0.93;
    state.shake = Math.min(1, state.shake + 0.3);
    if (Math.random() < 0.3) particles.sparks(player.x, player.y + 0.4, player.z, 4);
    if (!stepPhysics._crashT || performance.now() - stepPhysics._crashT > 500) {
      audio.crash(); stepPhysics._crashT = performance.now();
    }
  }
  player.onRoad = Math.abs(player.lateral) <= track.ROAD_W / 2;

  // ---- forward progress (curvilinear) ----
  const du = player.speed * dt / track.LENGTH;
  player.u += du;
  player.u = ((player.u % 1) + 1) % 1;
  state.totalU += du;
  state.wrongWay = du < -0.00002 && player.speed < -1;

  syncWorldTransform();
  const s = track.sampleAt(player.u);

  // ---- rival collisions (lateral proximity + similar progress) ----
  for (const rv of rivals) {
    let dU = Math.abs(rv.u - player.u);
    dU = Math.min(dU, 1 - dU);
    const dLane = Math.abs(rv.lane - player.lateral);
    if (dU * track.LENGTH < 3.2 && dLane < 1.9 && Math.abs(player.speed) > 6) {
      // bump: push apart laterally + scrub speed
      const push = Math.sign(player.lateral - rv.lane || 1) * 2.5;
      player.lateralVel += push;
      player.speed *= 0.9;
      state.shake = Math.min(1, state.shake + 0.2);
      if (Math.random() < 0.4) particles.sparks(player.x, player.y + 0.5, player.z, 5);
      if (!stepPhysics._crashT || performance.now() - stepPhysics._crashT > 400) {
        audio.crash(); stepPhysics._crashT = performance.now();
      }
    }
  }

  // ---- hero car visuals ----
  hero.position.set(player.x, player.y, player.z);
  hero.rotation.set(0, player.yaw, 0);
  const roll = clamp(-player.steer * speed01 * 0.10 - player.lateralVel * 0.012, -0.16, 0.16);
  hero.rotation.z = lerp(hero.rotation.z, roll, 0.18);
  hero.rotation.x = lerp(hero.rotation.x, clamp(-accel * 0.0014, -0.05, 0.05), 0.12);
  const spin = player.speed * dt / 0.42;
  for (const w of hero.userData.wheels) {
    w.mesh.rotation.x += spin;
    if (w.front) w.mesh.rotation.y = player.steer * 0.4;
  }
  hero.userData.brakeLight.emissiveIntensity = brake ? 1.5 : 0.2;

  // ---- checkpoints ----
  const GU = world.GATE_US;
  const GATES_PER_LAP = GU.length;              // 8
  const totalGates = GATES_PER_LAP * TOTAL_LAPS; // 16
  if (du > 0) {
    const crossed = Math.floor((state.totalU + START_U) * GATES_PER_LAP);
    while (state.gatesPassed < crossed && state.gatesPassed < totalGates) {
      onCheckpoint(state.gatesPassed + 1);
    }
  }

  // ---- rivals AI ----
  updateRivals(dt);

  // ---- clock ----
  state.elapsed += dt;
  state.time -= dt;
  state.topSpeed = Math.max(state.topSpeed, Math.abs(player.speed) * 3.6);
  state.shake = Math.max(0, state.shake - dt * 1.6);

  audio.update(speed01, throttle, player.drift * (Math.abs(player.lateralVel) > 1 ? 1 : 0.4), state.boosting, offRoad);
  particles.step(dt);

  if (state.time <= 0) { state.time = 0; endRace(false); }
}

function onCheckpoint(idx) {
  state.gatesPassed = idx;
  const GU = world.GATE_US;
  const GATES_PER_LAP = GU.length;
  const totalGates = GATES_PER_LAP * TOTAL_LAPS;
  state.time += CHECKPOINT_BONUS;
  audio.chime();
  flash(0.18);
  const g = world.gates[idx % GATES_PER_LAP];
  g.mesh.userData.pink.emissiveIntensity = 1.7;
  setTimeout(() => { g.mesh.userData.pink.emissiveIntensity = 0.35; }, 650);
  if (idx % GATES_PER_LAP === 0 && idx < totalGates) {
    state.lap = 1 + idx / GATES_PER_LAP;
    toast('LAP ' + state.lap + '  +' + CHECKPOINT_BONUS.toFixed(0) + 's', '#c7f23a');
  } else {
    toast('CHECKPOINT  +' + CHECKPOINT_BONUS.toFixed(0) + 's', '#39d4f0');
  }
  for (let i = 0; i < 20; i++) {
    particles.sparks(g.s.p.x + (Math.random() - 0.5) * 6, g.s.p.y + 3 + Math.random() * 3, g.s.p.z + (Math.random() - 0.5) * 6, 1);
  }
  if (idx >= totalGates) endRace(true);
}

function updateRivals(dt) {
  rivals.forEach((rv, i) => {
    rv.speed = lerp(rv.speed, rv.targetSpeed, dt * 0.7);
    const du = rv.speed * dt / track.LENGTH;
    rv.u += du; rv.u = ((rv.u % 1) + 1) % 1;
    rv.totalU += du;
    rv.laneTarget = [-3.0, 3.0, 0][i] + Math.sin(state.elapsed * 0.5 + i * 2) * 1.2;
    rv.lane = lerp(rv.lane, rv.laneTarget, dt * 0.9);
    rv.wheelSpin += du * track.LENGTH / 0.42;
    placeRival(rv);
  });
}

function getPosition() {
  let pos = 1;
  for (const rv of rivals) if (rv.totalU > state.totalU + 0.002) pos++;
  return pos;
}

// ---------- End race ----------
function endRace(win) {
  state.phase = 'finish';
  const pos = getPosition();
  const t = state.elapsed;
  if (win) {
    if (state.best == null || t < state.best) state.best = t;
    audio.win();
    dom.resultKicker.textContent = 'RACE COMPLETE · HORIZON FESTIVAL';
    dom.resultTitle.textContent = 'FINISH!';
    dom.resultTitle.classList.remove('fail');
    dom.resultSub.textContent = pos === 1 ? 'P1 — Dominant drive through the desert!' : 'Solid run. Chase P1 next time!';
  } else {
    audio.fail();
    dom.resultKicker.textContent = 'OUT OF TIME';
    dom.resultTitle.textContent = 'TIME OUT';
    dom.resultTitle.classList.add('fail');
    dom.resultSub.textContent = 'The clock beat you. Chain more checkpoints for time.';
  }
  dom.rTime.textContent = fmtTime(t);
  dom.rPos.textContent = ordinal(pos);
  dom.rTop.textContent = Math.round(state.topSpeed);
  dom.rGates.textContent = state.gatesPassed;
  dom.result.classList.remove('hidden');
  audio.update(0, 0, 0, false, false);
}

// ---------- Camera (spring follow, 3 modes) ----------
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
function updateCamera(dt) {
  const speed01 = clamp(Math.abs(player.speed) / MAX_SPEED, 0, 1);
  const s = track.sampleAt(player.u);
  const fwd = s.tangent.clone();
  const back = fwd.clone().negate();

  let dist, height, lookAhead, fov;
  if (state.camMode === 1) { dist = -0.3; height = 1.2; lookAhead = 22; fov = 76; }
  else if (state.camMode === 2) { dist = 12.5; height = 6.0; lookAhead = 16; fov = 56; }
  else { dist = 7.0; height = 3.0; lookAhead = 14; fov = 64; }

  const goal = new THREE.Vector3(
    player.x + back.x * dist, player.y + height + speed01 * 0.6, player.z + back.z * dist
  );
  camPos.lerp(goal, 1 - Math.pow(0.0009, dt));
  if (state.shake > 0.01) {
    camPos.x += (Math.random() - 0.5) * state.shake * 0.28;
    camPos.y += (Math.random() - 0.5) * state.shake * 0.28;
  }
  camera.position.copy(camPos);

  // look further down the track (into the curve) for a natural racing feel
  const ahead = track.sampleAt(player.u + 0.012 + speed01 * 0.01);
  const lookGoal = new THREE.Vector3(
    lerp(player.x, ahead.p.x, 0.7),
    player.y + 1.3 + (state.camMode === 2 ? 0.5 : 0),
    lerp(player.z, ahead.p.z, 0.7)
  );
  camLook.lerp(lookGoal, 1 - Math.pow(0.0006, dt));
  if (Math.abs(state.mouseLook) > 0.001) {
    const right = new THREE.Vector3(fwd.z, 0, -fwd.x);
    camLook.addScaledVector(right, state.mouseLook * 16);
    state.mouseLook = lerp(state.mouseLook, 0, 1 - Math.pow(0.25, dt));
  }
  camera.lookAt(camLook);

  const targetFov = fov + speed01 * 11 + (state.boosting ? 9 : 0);
  camera.fov = lerp(camera.fov, targetFov, 1 - Math.pow(0.01, dt));
  camera.updateProjectionMatrix();

  world.sky.position.copy(camPos);
  world.sun.position.set(camPos.x + 120, camPos.y + 180, camPos.z - 80);
  world.sunTarget.position.set(camPos.x, camPos.y, camPos.z);
  world.sunTarget.updateMatrixWorld();

  streaks.update(camPos, fwd, speed01);
}

// ---------- HUD ----------
function buildTicks() {
  let svg = '';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    const cx = 95, cy = 96, r1 = 66, r2 = 74;
    const x1 = cx + Math.cos(a) * r1, y1 = cy + Math.sin(a) * r1;
    const x2 = cx + Math.cos(a) * r2, y2 = cy + Math.sin(a) * r2;
    svg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="rgba(255,255,255,.35)" stroke-width="2"/>`;
  }
  dom.ticks.innerHTML = svg;
}
buildTicks();

function updateHUD() {
  const kmh = Math.max(0, Math.round(Math.abs(player.speed) * 3.6));
  dom.speedVal.textContent = kmh;
  const angle = -117 + (kmh / 300) * 234;
  dom.needle.style.transform = `rotate(${clamp(angle, -117, 117)}deg)`;
  dom.nitroFill.style.width = (player.nitro * 100).toFixed(1) + '%';
  dom.nitroTrack.classList.toggle('boosting', state.boosting);
  dom.timer.textContent = fmtTime(Math.max(0, state.time));
  dom.timer.classList.toggle('low', state.time < 8 && state.phase === 'race');
  dom.posVal.textContent = ordinal(getPosition());
  dom.lapVal.textContent = state.lap + '/' + TOTAL_LAPS;
  dom.gateVal.textContent = state.gatesPassed + ' / ' + (world.GATE_US.length * TOTAL_LAPS);
  dom.topSpeedVal.textContent = Math.round(state.topSpeed) + ' km/h';
  dom.gear.innerHTML = player.speed < -0.3 ? 'GEAR <b>R</b>' : 'GEAR <b>' + (kmh < 1 ? 'N' : Math.min(6, 1 + Math.floor(kmh / 50))) + '</b>';
  dom.wrongway.style.display = state.wrongWay ? 'block' : 'none';
  const drifting = player.drift > 0.45 && Math.abs(player.speed) > 12;
  dom.driftBadge.style.opacity = drifting ? 1 : 0;
  if (drifting) dom.driftBadge.textContent = 'DRIFT  +' + Math.round(state.driftCharge * 100) + '% BOOST';
  dom.split.textContent = state.best != null ? `BEST — ${fmtTime(state.best)}` : 'BEST — --:--';
}

// ---------- Main loop (fixed timestep accumulator) ----------
let accumulator = 0;
let lastTime = performance.now();
let frames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let delta = (now - lastTime) / 1000;
  lastTime = now;
  if (delta > 0.25) delta = 0.25;
  accumulator += delta;

  let steps = 0;
  while (accumulator >= FIXED_DT && steps < MAX_SUBSTEPS) {
    stepPhysics(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === MAX_SUBSTEPS) accumulator = 0;

  updateCamera(delta);
  const t = now * 0.003;
  world.gates.forEach((g, i) => {
    g.mesh.userData.orbs.forEach((o, j) => o.material.color.setHSL((t + j * 0.08 + i * 0.13) % 1, 0.9, 0.7));
  });
  if (state.phase === 'race' || state.phase === 'countdown' || state.phase === 'finish') updateHUD();
  renderer.render(scene, camera);
  frames++;
}

// ---------- Boot ----------
dom.loading.classList.add('hidden');
placeAtStart();
syncWorldTransform();
hero.position.set(player.x, player.y, player.z);
hero.rotation.y = player.yaw;
const initSample = track.sampleAt(START_U);
const initBack = initSample.tangent.clone().negate();
camPos.set(player.x + initBack.x * 7.0, player.y + 3.0, player.z + initBack.z * 7.0);
camLook.set(player.x, player.y + 1.3, player.z);
camera.position.copy(camPos);
camera.lookAt(camLook);
updateHUD();
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has('autostart')) startGame();

// expose for verification / debugging
window.__game = {
  get state() { return state; }, get player() { return player; },
  keys, track, world, rivals, hero, camera, renderer, scene, audio,
  startGame, restart, stepPhysics, updateHUD, updateCamera, syncWorldTransform,
  get frames() { return frames; },
  FIXED_DT, MAX_SPEED, CHECKPOINT_BONUS, fmtTime, START_U,
};
