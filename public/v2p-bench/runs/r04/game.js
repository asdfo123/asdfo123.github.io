import * as THREE from '../../_shared/three.module.js';
import { at, near, distance, samples, clamp, lerp, smoothstep, mixAngle, wrap, groundY, roadY, riverY, riverZ, riverHalf, bridgeAt, sector } from './route.js';
import { portrait, surfaceMaterials } from './art.js';
import { buildScenery, railAt, sunlight } from './scenery.js';
import { buildKart, buildItems, effects } from './kart.js';
import { createAudio } from './audio.js';

const $ = id => document.getElementById(id);
const ui = Object.fromEntries(['viewport', 'clock', 'lap', 'guide', 'race-info', 'instruments', 'speed', 'charge', 'charge-value',
  'section', 'map', 'dial', 'driver', 'callout', 'signal-word', 'signal-note', 'notification', 'result', 'finish-time', 'finish-detail',
  'replay', 'best', 'telemetry', 'audio-status'].map(id => [id, $(id)]));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.13;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
ui.viewport.append(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x8caebf, .0047);
const camera = new THREE.PerspectiveCamera(60, 1, .15, 750);
const hemi = new THREE.HemisphereLight(0xd3e6ff, 0x7c6a51, 1.47);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe7bd, 2.61);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -34;
sun.shadow.camera.right = 34;
sun.shadow.camera.bottom = -34;
sun.shadow.camera.top = 34;
sun.shadow.camera.near = 4;
sun.shadow.camera.far = 151;
sun.shadow.normalBias = .098;
sun.shadow.bias = -.00018;
scene.add(sun, sun.target);

const materials = surfaceMaterials();
const world = buildScenery(scene, materials);
const kart = buildKart(scene, materials);
const pickups = buildItems(scene);
const particles = effects(scene);
const audio = createAudio();

portrait(ui.driver);
const mapG = ui.map.getContext('2d');
const dialG = ui.dial.getContext('2d');
const mapWidth = ui.map.width;
const mapHeight = ui.map.height;
const extent = samples.reduce((box, p) => ({
  left: Math.min(box.left, p.x), right: Math.max(box.right, p.x), top: Math.min(box.top, p.z), bottom: Math.max(box.bottom, p.z)
}), { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity });
const mapScale = Math.min((mapWidth - 114) / (extent.right - extent.left), (mapHeight - 46) / (extent.bottom - extent.top));
const mapX = x => 29 + (x - extent.left) * mapScale * 1.18;
const mapZ = z => 19 + (z - extent.top) * mapScale;
const trackShape = new Path2D();
samples.forEach((p, i) => {
  if (i === 0) trackShape.moveTo(mapX(p.x), mapZ(p.z));
  else trackShape.lineTo(mapX(p.x), mapZ(p.z));
});
trackShape.closePath();
const dialColors = ['#ffe278', '#fbd66a', '#ffcd58', '#ffc14e', '#ffb346', '#f8a03b', '#f88e36', '#e97836', '#e96735', '#e85b31', '#db5037'];

function drawMap(s) {
  mapG.clearRect(0, 0, mapWidth, mapHeight);
  mapG.lineJoin = 'round';
  mapG.lineCap = 'round';
  mapG.lineWidth = 18;
  mapG.strokeStyle = '#142723bd';
  mapG.stroke(trackShape);
  mapG.lineWidth = 9;
  mapG.strokeStyle = '#c0ccb8cf';
  mapG.stroke(trackShape);
  const start = at(0);
  mapG.save();
  mapG.translate(mapX(start.x), mapZ(start.z));
  mapG.rotate(Math.atan2(start.rz, start.rx));
  mapG.fillStyle = '#222d26';
  mapG.fillRect(-15, -8, 30, 16);
  mapG.fillStyle = '#fff4d3';
  for (let row = 0; row < 2; row++) {
    for (let x = 0; x < 5; x++) {
      if ((row + x) % 2 === 0) mapG.fillRect(-15 + 6 * x, row * 7 - 7, 6, 7);
    }
  }
  mapG.restore();
  for (const cp of checkpoints) {
    const p = at(cp);
    mapG.fillStyle = cp <= (checkpoints[race.checkpoint - 1] || 0) ? '#ffce71' : '#6c8477';
    mapG.beginPath();
    mapG.arc(mapX(p.x), mapZ(p.z), 4.4, 0, Math.PI * 2);
    mapG.fill();
  }
  mapG.save();
  mapG.translate(mapX(s.x), mapZ(s.z));
  mapG.rotate(s.heading);
  mapG.shadowColor = '#14201e';
  mapG.shadowBlur = 9;
  mapG.strokeStyle = '#503a21';
  mapG.lineWidth = 3;
  mapG.fillStyle = '#ffce71';
  mapG.beginPath();
  mapG.moveTo(0, -15);
  mapG.lineTo(9, 8);
  mapG.lineTo(0, 4);
  mapG.lineTo(-9, 8);
  mapG.closePath();
  mapG.fill();
  mapG.stroke();
  mapG.restore();
}

function drawDial(speed, boosting) {
  const x = 230, y = 218;
  dialG.clearRect(0, 0, 460, 440);
  const a = Math.PI * 1.01;
  const arc = Math.PI * 1.46;
  const from = a - arc * .31;
  const grad = dialG.createRadialGradient(x, y, 51, x, y, 209);
  grad.addColorStop(0, '#15272265');
  grad.addColorStop(.77, '#152722b4');
  grad.addColorStop(1, '#15272200');
  dialG.fillStyle = grad;
  dialG.fillRect(13, 7, 435, 422);
  const fill = clamp(speed / 165, 0, 1) * dialColors.length;
  for (let i = 0; i < dialColors.length; i++) {
    const start = from + arc * i / dialColors.length;
    const end = from + arc * (i + 1) / dialColors.length - .042;
    dialG.lineWidth = i < 9 ? 21 : 24;
    dialG.strokeStyle = '#e1ddae36';
    dialG.beginPath();
    dialG.arc(x, y, 151, start, end);
    dialG.stroke();
    if (fill > i) {
      dialG.strokeStyle = boosting === 1 ? '#88edff' : dialColors[i];
      dialG.beginPath();
      dialG.arc(x, y, 151, start, lerp(start, end, Math.min(1, (fill - i) + .18)));
      dialG.stroke();
    }
  }
}

const startFrom = -4.55;
const checkpoints = [.10, .22, .34, .46, .58, .70, .82, .93].map(f => f * distance);
const race = { phase: 'counting', time: 0, until: 2.55, checkpoint: 0, started: false, stage: -1, cells: 0, recoveries: 0 };
let best;
try {
  const stored = Number(localStorage.getItem('alder-pass-best'));
  if (stored > 0 && Number.isFinite(stored)) best = stored;
} catch { /* Play is available if storage is blocked. */ }

const keys = new Set();
const input = {
  accelerate: ['KeyW', 'ArrowUp'], brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  boost: ['ShiftLeft', 'ShiftRight'], drift: ['Space']
};
const registered = new Set([...Object.values(input).flat(), 'KeyR', 'KeyE', 'KeyM', 'F2']);
const held = action => input[action].some(key => keys.has(key));

let state;
let nearKart;
let prevTick = performance.now();
let animTime = 0;
let noticeUntil = 0;
let musicUntil = 0;
let musicShown = false;
let bumpsAt = -2;
let cameraSnap = true;
let cameraAngle = 0;
let lastShadow = new THREE.Vector3(Infinity, Infinity, Infinity);
let shadowTime = -1;
let clockShown = '';
let hudTime = 0;
let fps = 60;
let quality = 1;
let qualityCheck = 1.5;
const cameraAim = new THREE.Vector3();
const targetPos = new THREE.Vector3();
const targetAim = new THREE.Vector3();

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 1.55) * quality;
  renderer.setPixelRatio(ratio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const headingAt = p => Math.atan2(p.fx, -p.fz);
function freshState() {
  const p = at(startFrom);
  return {
    x: p.x, y: roadY(p, 0) + .027, z: p.z, heading: headingAt(p),
    vx: 0, vz: 0, speed: 0, air: 0, airSpeed: 0, roll: 0, pitch: 0, steer: 0,
    rumble: 0, charge: 19, spin: 0, spinSide: 1, drifting: false, driftHeld: false,
    driftTime: 0, turbo: 0, boosting: 0, throttle: false, braking: false, lastSafe: p.s,
    grassTime: 0, protection: 0, offroad: false, wrong: 0, bump: 0
  };
}
function timeText(seconds) {
  const ms = Math.max(0, Math.floor(seconds * 1000));
  return String(Math.floor(ms / 60000)).padStart(2, '0') + ':'
    + String(Math.floor(ms / 1000) % 60).padStart(2, '0') + '.' + String(ms % 1000).padStart(3, '0');
}

function showNotice(text, dur = 1.45) {
  ui.notification.textContent = text;
  noticeUntil = animTime + dur;
}

function restart() {
  Object.assign(race, { phase: 'counting', time: 0, until: 2.55, checkpoint: 0, started: false, stage: -1, cells: 0, recoveries: 0 });
  state = freshState();
  nearKart = near(state.x, state.z, true);
  pickups.reset();
  particles.reset();
  ui.result.hidden = true;
  ui['race-info'].hidden = true;
  ui.instruments.hidden = true;
  ui.guide.hidden = true;
  ui.callout.hidden = false;
  ui['audio-status'].hidden = true;
  ui.notification.textContent = '';
  ui.lap.textContent = 'LAP 1 / 1';
  ui.clock.textContent = timeText(0);
  ui.best.textContent = best ? 'BEST ' + timeText(best) : '';
  clockShown = '';
  noticeUntil = 0;
  bumpsAt = -2;
  musicShown = false;
  cameraSnap = true;
  updateCountdown(0);
  updateHud(true);
}

function recover() {
  if (race.phase !== 'running') return;
  const p = at(state.lastSafe - 2);
  state.x = p.x;
  state.z = p.z;
  state.y = roadY(p, 0) + .027;
  state.heading = headingAt(p);
  state.vx = state.vz = state.speed = state.air = state.airSpeed = state.spin = state.driftTime = state.grassTime = 0;
  state.roll = state.pitch = 0;
  state.protection = 1.15;
  state.wrong = 0;
  race.time += 2;
  race.recoveries++;
  nearKart = near(state.x, state.z, true);
  cameraSnap = true;
  showNotice('Back on course · +2.0 s', 2.0);
  audio.cue('bump');
}

function showMusic() {
  if (musicShown || race.phase !== 'running') return;
  musicShown = true;
  musicUntil = animTime + 4.3;
  ui['audio-status'].hidden = false;
}

function press(e) {
  if (!registered.has(e.code)) return;
  e.preventDefault();
  const fresh = !keys.has(e.code);
  keys.add(e.code);
  audio.connect();
  if (!fresh || e.repeat) return;
  if (e.code === 'KeyR') restart();
  if (e.code === 'KeyE') recover();
  if (e.code === 'KeyM') {
    const muted = audio.toggle();
    showNotice(muted ? 'Sound off' : 'Sound on');
    if (muted) ui['audio-status'].hidden = true;
    else showMusic();
  }
  if (e.code === 'F2') ui.telemetry.hidden = !ui.telemetry.hidden;
}
window.addEventListener('keydown', press);
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
ui.replay.addEventListener('click', () => {
  audio.connect();
  restart();
});

function updateCountdown(dt) {
  if (race.phase !== 'counting') return;
  race.until -= dt;
  const stage = race.until > 1.28 ? 0 : race.until > 0 ? 1 : 2;
  if (stage === race.stage) return;
  race.stage = stage;
  world.lights(stage);
  ui['signal-word'].textContent = ['ON YOUR MARK', 'GET SET', 'GO!'][stage];
  ui['signal-note'].textContent = ['One lap through Alder Pass', 'Hold accelerate for launch', ''][stage];
  audio.cue(['mark', 'set', 'go'][stage]);
  if (stage === 2) {
    race.phase = 'running';
    ui['race-info'].hidden = false;
    ui.instruments.hidden = false;
    ui.guide.hidden = false;
  }
}

function hit(kind, s, severity = 1) {
  if (animTime - bumpsAt < .31 && kind === 'bump') return;
  bumpsAt = animTime;
  state.bump = .17 * severity;
  audio.cue(kind);
  particles.burst(s.x, s.y + .25, s.z, kind === 'cell' ? 'nitro' : 'crash');
}

function collect(s) {
  for (const item of pickups.shots) {
    if (!item.live || Math.abs(item.y - (s.y + s.air)) > 1.5) continue;
    const radius = item.hazard ? 1.03 : 1.27;
    if ((item.x - s.x) ** 2 + (item.z - s.z) ** 2 > radius * radius) continue;
    if (item.hazard) {
      if (s.protection > 0 || s.air > .36) continue;
      s.spin = .74;
      s.spinSide = (nearKart.offset < item.offset ? -1 : 1);
      s.charge = Math.max(0, s.charge - 12);
      s.vx *= .56;
      s.vz *= .56;
      s.protection = .97;
      showNotice('Road spinner · Watch your line');
      hit('hazard', s, 1.3);
    } else {
      s.charge = Math.min(100, s.charge + 29);
      race.cells++;
      showNotice('Boost cell · +29%');
      hit('cell', s, .25);
    }
    item.live = false;
  }
}

function resolveRoadLimits(s, p) {
  const side = p.offset < 0 ? -1 : 1;
  const rail = railAt(p.s, side);
  const reach = rail ? p.half + rail.inset - .74 : p.half + 13;
  if (Math.abs(p.offset) > reach) {
    const correction = Math.min(7, Math.abs(p.offset) - reach);
    const approach = (s.vx * p.rx + s.vz * p.rz) * side;
    s.x -= p.rx * correction * side;
    s.z -= p.rz * correction * side;
    if (approach > 0) {
      s.vx -= p.rx * approach * 1.32 * side;
      s.vz -= p.rz * approach * 1.32 * side;
      s.vx *= rail ? .68 : .82;
      s.vz *= rail ? .68 : .82;
      if (approach > 2.2) hit('bump', s, Math.min(1.25, approach * .10));
    }
  }
  if (Math.abs(p.offset) > p.half - .6) {
    for (const object of world.colliders) {
      const dx = s.x - object.x, dz = s.z - object.z;
      const radius = object.radius + .57;
      const d = dx * dx + dz * dz;
      if (d >= radius * radius || d < .00001) continue;
      const length = Math.sqrt(d), nx = dx / length, nz = dz / length;
      s.x += nx * (radius - length);
      s.z += nz * (radius - length);
      const colliding = s.vx * nx + s.vz * nz;
      if (colliding < -1.1) {
        s.vx = (s.vx - nx * colliding * 1.35) * .50;
        s.vz = (s.vz - nz * colliding * 1.35) * .50;
        hit('bump', s, Math.min(1.35, -colliding * .13));
      }
    }
  }
}

function finish() {
  race.phase = 'finished';
  state.boosting = 0;
  state.drifting = false;
  state.vx = state.vz = state.speed = 0;
  const record = !best || race.time < best;
  if (record) {
    best = race.time;
    try { localStorage.setItem('alder-pass-best', String(best)); }
    catch { /* The current result remains visible if storage is blocked. */ }
  }
  const word = race.cells === 1 ? 'cell' : 'cells';
  const rest = race.recoveries ? ' · ' + race.recoveries + (race.recoveries === 1 ? ' recovery' : ' recoveries') : '';
  ui['finish-time'].textContent = timeText(race.time);
  ui['finish-detail'].textContent = (record ? 'Personal best' : 'Best ' + timeText(best)) + ' · ' + race.cells + ' boost ' + word + rest;
  ui.lap.textContent = 'LAP COMPLETE';
  ui.best.textContent = 'BEST ' + timeText(best);
  ui.result.hidden = false;
  ui.guide.hidden = true;
  ui['audio-status'].hidden = true;
  ui.replay.focus({ preventScroll: true });
  audio.cue('finish');
}

function progress(prev, next, s) {
  const travelled = wrap(next.s - prev.s);
  if (travelled > 7.5 || travelled < .0001 || Math.abs(next.offset) > next.half + 2.1 || s.speed < 1.4 || s.spin > 0) return;
  const crossed = point => {
    const step = wrap(point - prev.s);
    return step > 0.00001 && step <= travelled;
  };
  const checkpoint = checkpoints[race.checkpoint];
  if (checkpoint !== undefined && crossed(checkpoint)) race.checkpoint++;
  if (crossed(0)) {
    if (!race.started) race.started = true;
    else if (race.checkpoint >= checkpoints.length) finish();
    else if (race.time > 8) {
      race.checkpoint = 0;
      showNotice('Checkpoint missed · Follow the full course', 3.3);
    }
  }
}

function simulate(dt) {
  if (race.phase !== 'running') {
    state.throttle = held('accelerate');
    state.rumble = state.throttle ? .52 : .12;
    return;
  }
  const p = nearKart;
  const s = state;
  const steer = Number(held('right')) - Number(held('left'));
  const throttle = held('accelerate');
  const brake = held('brake');
  const absSpeed = Math.hypot(s.vx, s.vz);
  const driftKey = held('drift');
  s.steer = lerp(s.steer, steer, 1 - Math.exp(-14 * dt));
  s.throttle = throttle;
  s.braking = brake && s.speed > 1;
  s.bump = Math.max(0, s.bump - dt * .8);
  s.protection = Math.max(0, s.protection - dt);
  s.turbo = Math.max(0, s.turbo - dt);
  s.offroad = Math.abs(p.offset) > p.half + .1;
  const spinning = s.spin > 0;
  if (!spinning && driftKey && !s.driftHeld && absSpeed > 8.0 && s.air <= .01 && !s.offroad) s.airSpeed = 3.25;
  const drift = !spinning && driftKey && absSpeed > 10.2 && !s.offroad && (Math.abs(s.steer) > .22 || s.driftTime > .19);
  if (drift) s.driftTime += dt;
  if (!drift && s.drifting) {
    if (s.driftTime > .52 && !spinning && !s.offroad) {
      s.turbo = clamp(.32 + s.driftTime * .33, .43, 1.15);
      if (s.driftTime > .82) showNotice('Drift boost');
      audio.cue('boost');
    }
    s.driftTime = 0;
  }
  s.driftHeld = driftKey;
  s.drifting = drift;
  const nitro = held('boost') && s.charge > .04 && throttle && !spinning;
  const boosting = nitro ? 1 : !spinning && s.turbo > 0 ? 2 : 0;
  if (boosting && !s.boosting && nitro) audio.cue('boost');
  s.boosting = boosting;
  if (nitro) s.charge = Math.max(0, s.charge - dt * 21);

  if (spinning) {
    s.spin = Math.max(0, s.spin - dt);
    s.heading += dt * (s.spinSide * 8.49);
    if (s.spin === 0) s.heading += mixAngle(s.heading, headingAt(p)) * .58;
  } else {
    const reverse = s.speed < -0.4 || (brake && !throttle && absSpeed < .4);
    const steerAmount = (drift ? 1.53 : 1.15) + Math.min(absSpeed, 12) * .058;
    const grip = smoothstep(absSpeed, 0, 7.5);
    s.heading += s.steer * steerAmount * grip * (reverse ? -.78 : 1) * dt;
    if (!steer && !drift && !reverse && throttle && s.air < .1) {
      const target = at(p.s + clamp(absSpeed * .32, 3, 12));
      const fix = mixAngle(s.heading, headingAt(target) - clamp(p.offset * .063, -.42, .42));
      const assist = smoothstep(absSpeed, 2, 13) * (s.offroad ? .85 : .98);
      if (Math.abs(fix) < 1.44) s.heading += clamp(fix * 2.4, -.69, .69) * dt * assist;
    }
  }

  const fx = Math.sin(s.heading), fz = -Math.cos(s.heading);
  const rx = -fz, rz = fx;
  let forward = s.vx * fx + s.vz * fz;
  let lateral = s.vx * rx + s.vz * rz;
  const speedCap = s.offroad ? 13.7 : (boosting === 1 ? 47 : boosting === 2 ? 43 : 35.8);
  if (!spinning && throttle) {
    const accel = (boosting ? 32 : s.offroad ? 13.8 : 24) * (1 - .62 * clamp(forward / speedCap, 0, 1));
    forward += accel * dt;
  }
  if (!spinning && brake) forward -= (forward > .25 ? 34 : 9.0) * dt;
  if (!brake && !throttle) forward *= Math.exp(-dt * .77);
  if (s.offroad || spinning || forward > speedCap) {
    const target = Math.min(forward, spinning ? 7.0 : speedCap);
    forward = lerp(forward, target, 1 - Math.exp(-dt * (s.offroad ? 2.05 : 3.05)));
  }
  forward = Math.max(-7.3, forward);
  lateral *= Math.exp(-dt * (s.air > .025 ? 2.2 : spinning ? 2.75 : drift ? 2.65 : s.offroad ? 7.8 : 13.5));
  s.vx = fx * forward + rx * lateral;
  s.vz = fz * forward + rz * lateral;
  s.speed = forward;
  s.x += s.vx * dt;
  s.z += s.vz * dt;
  let next = near(s.x, s.z, true);
  resolveRoadLimits(s, next);
  next = near(s.x, s.z, true);
  nearKart = next;

  s.airSpeed -= 17.5 * dt;
  s.air += s.airSpeed * dt;
  if (s.air <= 0) s.air = s.airSpeed = 0;
  let surface = roadY(next, next.offset);
  if (Math.abs(next.offset) > next.half + .06 && !bridgeAt(next.s)) {
    const amount = smoothstep(Math.abs(next.offset) - next.half, .05, 1.8);
    surface = lerp(surface, groundY(s.x, s.z, next), amount);
  }
  s.y = surface + .027;
  const look = at(next.s + 1.3), back = at(next.s - 1.3);
  s.pitch = lerp(s.pitch, Math.atan2(look.y - back.y, 2.60) * Math.cos(mixAngle(headingAt(next), s.heading)), 1 - Math.exp(-10 * dt));
  s.roll = lerp(s.roll, -.10 * s.steer * clamp(absSpeed / 20, 0, 1) * (drift ? 1.65 : 1) + s.bump * .20, 1 - Math.exp(-7 * dt));
  s.rumble = clamp(absSpeed / 25, .09, 1) * (s.offroad ? 1.4 : bridgeAt(next.s)?.stone === false ? 1.6 : .84);
  s.grassTime = s.offroad ? s.grassTime + dt : 0;
  const angle = Math.abs(mixAngle(s.heading, headingAt(next)));
  s.wrong = absSpeed > 6 && angle > 2.02 ? Math.min(2, s.wrong + dt) : Math.max(0, s.wrong - dt * 2.4);
  if (!s.offroad && !spinning && angle < .82 && Math.abs(next.offset) < next.half - 1.3 && absSpeed > 3.3) s.lastSafe = next.s;
  if (s.grassTime > 3.25 && Math.abs(next.offset) > next.half + 6 ||
    !bridgeAt(next.s) && Math.abs(s.z - riverZ(s.x)) < riverHalf(s.x) * .84 && s.y < riverY(s.x) + .28) {
    recover();
    return;
  }
  collect(s);
  progress(p, next, s);
}

function updateCamera(dt) {
  const s = state;
  const movement = race.phase === 'running' ? clamp(Math.abs(s.speed) / 33, 0, 1) : 0;
  const pathHeading = headingAt(nearKart);
  const focusAngle = s.spin > 0 ? pathHeading : s.heading + .13 * mixAngle(s.heading, pathHeading);
  if (cameraSnap) cameraAngle = focusAngle;
  else cameraAngle += mixAngle(cameraAngle, focusAngle) * (1 - Math.exp(-5.7 * dt));
  const back = 5.82 + movement * 5.08 + (s.boosting ? .7 : 0);
  const follow = 2.48 + movement * 1.82;
  const fx = Math.sin(cameraAngle), fz = -Math.cos(cameraAngle);
  const x = s.x - fx * back, z = s.z - fz * back;
  const camTrack = near(x, z);
  const y = Math.max(s.y + follow, groundY(x, z, camTrack) + 1.35);
  targetPos.set(x, y + s.air * .30, z);
  targetAim.set(s.x + fx * (5.1 + movement * 5.7), s.y + .80 + s.air * .47 + s.pitch * 2, s.z + fz * (5.1 + movement * 5.7));
  if (cameraSnap) {
    camera.position.copy(targetPos);
    cameraAim.copy(targetAim);
    cameraSnap = false;
  } else {
    camera.position.lerp(targetPos, 1 - Math.exp(-10 * dt));
    cameraAim.lerp(targetAim, 1 - Math.exp(-10 * dt));
  }
  camera.lookAt(cameraAim);
  const fov = (window.innerWidth / window.innerHeight < 1.2 ? 68 : 57) + movement * 4.1 + (s.boosting ? 4.1 : 0);
  camera.fov = lerp(camera.fov, fov, 1 - Math.exp(-6 * dt));
  camera.updateProjectionMatrix();
  if ((lastShadow.distanceToSquared(kart.root.position) > 4 || s.speed > .5 && animTime - shadowTime > .27) && animTime - shadowTime > .085 || shadowTime < 0) {
    lastShadow.copy(kart.root.position);
    sun.target.position.set(s.x + fx * 12, s.y, s.z + fz * 12);
    sun.position.copy(sun.target.position).addScaledVector(sunlight, 72);
    renderer.shadowMap.needsUpdate = true;
    shadowTime = animTime;
  }
}

function updateHud(force = false) {
  if (race.phase === 'running' || race.phase === 'finished') {
    const display = timeText(race.time);
    if (display !== clockShown) ui.clock.textContent = clockShown = display;
  }
  if (!force && animTime < hudTime) return;
  hudTime = animTime + .049;
  const s = state;
  drawMap(s);
  ui.section.textContent = sector(nearKart.s).toUpperCase();
  if (race.phase === 'running' || race.phase === 'finished') {
    const speed = Math.round(Math.hypot(s.vx, s.vz) * 3.6);
    ui.speed.textContent = speed;
    ui.charge.style.width = s.charge + '%';
    ui['charge-value'].textContent = Math.ceil(s.charge) + '%';
    const look = at(nearKart.s + clamp(Math.abs(s.speed) * .71, 10, 27));
    const correct = Math.atan2(look.x - s.x, -(look.z - s.z));
    ui.guide.style.setProperty('--heading', mixAngle(cameraAngle, correct) * 180 / Math.PI + 'deg');
    drawDial(speed, s.boosting);
    if (s.wrong > .7 && animTime > noticeUntil) ui.notification.textContent = 'Wrong way';
  }
  if (!ui.telemetry.hidden) {
    ui.telemetry.textContent = Math.round(fps) + ' FPS  ·  ' + Math.round(renderer.info.render.triangles / 1000) + 'K TRIANGLES';
  }
  if (s.wrong <= .7 && animTime > noticeUntil) ui.notification.textContent = '';
  if (musicUntil && animTime > musicUntil) ui['audio-status'].hidden = true;
}

function frame(now) {
  const realDt = (now - prevTick) / 1000;
  prevTick = now;
  if (document.hidden) {
    requestAnimationFrame(frame);
    return;
  }
  const dt = clamp(realDt, .001, .16);
  fps = lerp(fps, 1 / Math.max(.001, realDt), .065);
  animTime += dt;
  if (animTime > qualityCheck) {
    qualityCheck = animTime + 2.1;
    if (fps < 23 && quality > .62) {
      quality = Math.max(.62, quality - .17);
      resize();
    }
  }
  const counting = race.phase === 'counting';
  updateCountdown(realDt);
  if (race.phase === 'running') {
    race.time += Math.max(0, counting ? -race.until : realDt);
    if (race.time > .76) ui.callout.hidden = true;
    if (state.throttle) showMusic();
  }
  const substeps = Math.ceil(dt / .0167);
  for (let i = 0; i < substeps; i++) simulate(dt / substeps);
  kart.update(state, dt, animTime);
  updateCamera(dt);
  world.update(animTime, camera, state);
  pickups.update(animTime, state);
  particles.update(state, dt, window.innerHeight);
  audio.update(state, race.phase);
  updateHud();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => { prevTick = performance.now(); });
restart();
prevTick = performance.now();
requestAnimationFrame(frame);
