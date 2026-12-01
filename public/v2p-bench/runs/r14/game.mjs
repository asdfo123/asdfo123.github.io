import * as THREE from '../../_shared/three.module.js';
import { bridgeStart, bridgeEnd, clamp, frame, length, mix, onBridge, place, random,
  samples, stations, terrainY, width, wrap } from './course.mjs';
import { makeScenery, sunlight } from './scenery.mjs';
import { makeEffects, makeItems, makeKart, makeStarter } from './kart.mjs';
import { raceAudio } from './sound.mjs';

const $ = id => document.getElementById(id);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#94aebb', .00183);
const camera = new THREE.PerspectiveCamera(60, 1, .15, 1570);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
let resolution = Math.min(window.devicePixelRatio, 1.5);
renderer.setPixelRatio(resolution);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('viewport').appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight('#c2d9ff', '#777863', 1.33);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0cf', 2.25);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -62;
sun.shadow.camera.right = 62;
sun.shadow.camera.top = 62;
sun.shadow.camera.bottom = -62;
sun.shadow.camera.near = 3;
sun.shadow.camera.far = 220;
sun.shadow.normalBias = .18;
sun.shadow.bias = -.00025;
scene.add(sun, sun.target);

const drawScenery = makeScenery(scene);
const kart = makeKart(scene);
const drawStarter = makeStarter(scene);
const effects = makeEffects(scene, renderer);
const audio = raceAudio();
const rng = random(316);
const specs = [];
function row(kind, s, lanes) {
  for (const lane of lanes) specs.push({ kind, s: s + (kind === 'hazard' ? rng() * 2.1 : 0), lane });
}
row('nitro', stations[2] + 5, [-6, 0, 6]);
row('nitro', stations[4] + 18, [-6.1, 1, 6.0]);
row('hazard', stations[5] - 9, [-2.7, 5.7]);
row('nitro', stations[6] + 5, [-5.8, -.3, 5.5]);
row('hazard', stations[7] + 18, [-6.8, .9, 5.5]);
row('nitro', stations[8] + 24, [-5.7, 0, 5.8]);
row('hazard', stations[10] + 19, [-3.2, 5.3]);
row('nitro', stations[12] + 4, [-6.3, 0, 6.3]);
row('hazard', stations[13] + 1, [-5.8, 2.3]);
row('nitro', stations[15] + 19, [-6, -1.3, 5.4]);
row('hazard', stations[17] - 6, [-6.5, .65]);
row('nitro', stations[18] - 4, [-5.8, .6, 5.8]);
row('hazard', bridgeStart + 41, [-5.9, 3.1]);
row('nitro', bridgeStart + 73, [-6.3, 0, 6.3]);
row('nitro', bridgeEnd - 16, [-5.6, -.6, 5.9]);
row('hazard', stations[22] + 7, [-3.4, 4.4]);
row('nitro', stations[23] + 16, [-5.6, 0, 5.7]);
row('hazard', stations[25] + 9, [-6.0, 1.4, 6.0]);
row('nitro', stations[26] - 11, [-6.1, 0, 5.7]);
const items = makeItems(scene, specs);

const keymap = {
  KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'drift', ShiftLeft: 'boost', ShiftRight: 'boost', KeyR: 'recover', Enter: 'retry',
};
const keys = new Set();
const pressed = action => [...keys].some(code => keymap[code] === action);
const state = {};
const finishGate = [length * .23, length * .50, length * .76];
const view = { look: new THREE.Vector3(), reset: true };
const start = -5.6;
let best = Infinity;
try {
  const previous = parseFloat(localStorage.getItem('alder-ridge.best'));
  if (Number.isFinite(previous) && previous > 0) best = previous;
} catch {}

function reset() {
  Object.assign(state, {
    phase: 'countdown', count: 2.5, time: 0, s: start, lane: 0, speed: 0, heading: 0, slip: 0,
    wheelSpin: 0, steer: 0, ground: place(start).y, air: 0, vY: 0, spin: 0, nitro: 0,
    drifting: false, driftCharge: 0, driftBoost: 0, boost: false, lastDrift: false, lastShift: false, bump: 0,
    gate: 0, notice: '', noticeTime: 0, disabled: 0, grassTime: 0, reversing: 0, hasDriven: false, surface: 'dirt',
  });
  items.forEach(item => { item.active = true; item.g.visible = true; });
  effects.clear();
  view.reset = true;
  $('results').hidden = true;
  $('hud').classList.remove('is-racing');
  $('music').classList.remove('show');
}
function recover() {
  if (state.phase !== 'race' || state.disabled > 0) return;
  const s = Math.max(start, state.s - 2.2);
  Object.assign(state, {
    s, lane: 0, speed: Math.max(0, state.speed * .25), steer: 0, slip: 0, heading: 0,
    ground: place(s).y, air: .28, vY: 2, spin: 0, drifting: false, driftCharge: 0, disabled: .63,
    notice: 'Back on course', noticeTime: .94, grassTime: 0, reversing: 0,
  });
  view.reset = true;
  audio.cue('recover');
}
function timeLabel(value) {
  const ms = Math.floor(value * 1000);
  const digits = (n, width) => String(n).padStart(width, '0');
  return digits(Math.floor(ms / 60000), 2) + ':' + digits(Math.floor(ms / 1000) % 60, 2) + '.' + digits(ms % 1000, 3);
}
function finish() {
  state.phase = 'finish';
  state.drifting = state.boost = false;
  state.driftBoost = 0;
  $('result-time').textContent = timeLabel(state.time);
  const record = state.time < best;
  if (record) {
    best = state.time;
    try { localStorage.setItem('alder-ridge.best', String(best)); } catch {}
  }
  $('best-time').textContent = (record ? 'New best  ' : 'Best  ') + timeLabel(best);
  $('results').hidden = false;
  audio.cue('finish');
}
window.addEventListener('keydown', event => {
  const action = keymap[event.code];
  if (!action) return;
  event.preventDefault();
  audio.unlock();
  keys.add(event.code);
  if (!event.repeat && action === 'recover') recover();
  if (!event.repeat && action === 'retry' && state.phase === 'finish') reset();
});
window.addEventListener('keyup', event => {
  if (!keymap[event.code]) return;
  event.preventDefault();
  keys.delete(event.code);
});
window.addEventListener('blur', () => keys.clear());
$('retry').addEventListener('click', () => { audio.unlock(); reset(); });

const fenceAt = (s, lane) =>
  lane > 0 && s > stations[9] + 9 && s < stations[13] + 15 ? 1.65 :
    lane < 0 && s > stations[10] - 12 && s < stations[12] + 7 ? 3.12 :
      lane < 0 && s > stations[14] + 12 && s < stations[17] + 7 ? 2.17 :
        lane > 0 && s > stations[22] + 14 && s < stations[24] + 2 ? 3.62 : 0;
function itemCollisions() {
  if (state.air > .97 || state.disabled > 0) return;
  const s = wrap(state.s);
  for (const item of items) {
    if (!item.active || Math.abs(item.s - s) > 1.32 || Math.abs(item.lane - state.lane) > 1.26) continue;
    if (item.kind === 'nitro') {
      if (state.nitro >= .985) continue;
      state.nitro = Math.min(1, state.nitro + .32);
      effects.burst(item.g.position, 3);
      audio.cue('pickup');
      state.notice = 'Boost charged'; state.noticeTime = .72;
    } else {
      state.speed *= .44;
      state.spin = .74; state.vY = 3.7; state.air = .11;
      state.driftCharge = 0; state.driftBoost = 0; state.drifting = false;
      effects.burst(item.g.position, 4);
      audio.cue('hit');
    }
    item.active = false; item.g.visible = false;
  }
}

function drive(dt) {
  const running = state.phase === 'race';
  const gas = running && pressed('gas'), brake = running && pressed('brake');
  const driftKey = running && pressed('drift'), shift = running && pressed('boost');
  const steer = running ? +pressed('right') - +pressed('left') : 0;
  if (gas || brake) state.hasDriven = true;
  const current = frame(state.s), ahead = frame(state.s + 5.5), currentWidth = width(state.s);
  const curvature = Math.atan2(ahead.tx * current.tz - ahead.tz * current.tx, ahead.tx * current.tx + ahead.tz * current.tz) / 5.5;
  const paved = onBridge(state.s);
  const offRoad = !paved && Math.abs(state.lane) > currentWidth + .22;
  state.surface = paved ? 'stone' : offRoad ? 'grass' : 'dirt';
  if (driftKey && !state.lastDrift && Math.abs(state.speed) > 8 && !state.spin) {
    state.vY = 3.35;
    state.drifting = true;
  }
  if (state.drifting) {
    if (driftKey && state.speed > 8 && !offRoad && state.spin <= 0) {
      state.driftCharge += Math.abs(state.steer) * dt;
    } else {
      if (state.driftCharge > .37 && !offRoad && !state.spin) {
        state.driftBoost = .43 + Math.min(.78, state.driftCharge * .49);
        audio.cue('boost');
      }
      state.drifting = false; state.driftCharge = 0;
    }
  }
  state.lastDrift = driftKey;
  const nitroOn = shift && gas && state.nitro > .001 && !state.spin && state.speed > 5;
  if (nitroOn) {
    state.nitro = Math.max(0, state.nitro - dt * .345);
    if (!state.lastShift) audio.cue('boost');
  } else if (shift && !state.lastShift && state.nitro <= .001 && running) {
    state.notice = 'Collect blue boost cells'; state.noticeTime = 1.15;
  }
  state.lastShift = shift && (!gas || nitroOn || state.nitro <= .001);
  state.driftBoost = Math.max(0, state.driftBoost - dt);
  state.boost = nitroOn || state.driftBoost > 0;

  const max = state.boost ? 57 : offRoad ? 17 : 45.4;
  const slope = (ahead.y - current.y) / 5.5, oldSpeed = state.speed;
  if (gas && !state.spin) {
    state.speed += (state.speed < 0 ? 35 : (state.boost ? 32 : 20) - clamp(state.speed / 4.5, 0, 12)) * dt;
  } else if (brake && !state.spin) {
    state.speed -= (state.speed > 1 ? 33 : 10.5) * dt;
  } else {
    const coast = running ? 3.3 + Math.abs(state.speed) * .095 : 13 + Math.abs(state.speed) * .37;
    state.speed = Math.sign(state.speed) * Math.max(0, Math.abs(state.speed) - coast * dt);
  }
  if (Math.abs(state.speed) > .5) state.speed -= slope * 12 * dt;
  if (state.speed > max) state.speed = Math.max(max, state.speed - (offRoad ? 30 : 14) * dt);
  state.speed = Math.max(-11.5, state.speed);
  if (state.spin > 0) state.speed *= Math.max(0, 1 - dt * .7);
  state.spin = Math.max(0, state.spin - dt);
  state.bump = Math.max(0, state.bump - dt);
  state.disabled = Math.max(0, state.disabled - dt);
  const rate = clamp(Math.abs(state.speed) / 10, 0, 1);
  state.steer += (steer - state.steer) * Math.min(1, dt * 11);
  const target = state.steer * (state.drifting ? .57 : .31);
  const camber = curvature * state.speed * (state.drifting ? .53 : .24);
  const settle = !steer && !state.drifting ? 8.5 : 6;
  state.heading += (target + camber - state.heading) * Math.min(1, dt * settle);
  const traction = state.drifting ? 3.45 : offRoad ? 5 : 9;
  state.slip += (state.heading - state.slip) * Math.min(1, dt * traction);
  const oldS = state.s;
  state.lane += Math.sin(state.slip) * state.speed * dt * rate;
  state.s = Math.max(-47, state.s + Math.cos(state.slip) * (state.speed + oldSpeed) * dt * .5);
  const s = wrap(state.s), laneSign = Math.sign(state.lane);
  const barrier = fenceAt(s, state.lane);
  const maxLane = onBridge(s) ? width(s) - 1.05 : width(s) + (barrier || 9.5);
  if (Math.abs(state.lane) > maxLane) {
    state.lane = laneSign * maxLane;
    if ((barrier || onBridge(s)) && Math.abs(state.slip) > .12 && state.bump <= 0 && Math.abs(state.speed) > 6) {
      state.speed *= .67;
      state.slip *= -.34; state.heading *= -.32; state.bump = .38;
      const p = place(state.s, state.lane);
      effects.burst(p, 4);
      audio.cue('hit');
    }
  }
  if (running && offRoad && Math.abs(state.lane) > currentWidth + 5.8 && Math.abs(state.speed) < 16) {
    state.grassTime += dt;
    if (state.grassTime > 1.4) recover();
  } else state.grassTime = 0;

  const p = place(state.s, state.lane);
  const ground = onBridge(state.s) || Math.abs(state.lane) <= width(state.s) ? p.y : terrainY(p.x, p.z);
  const verticalDrop = state.ground - ground;
  if (state.air > 0 || state.vY > 0 || verticalDrop > .13) {
    state.vY -= dt * 18.1;
    state.air = Math.max(0, state.air + state.vY * dt + verticalDrop);
  }
  if (!state.air && state.vY < 0) state.vY = 0;
  state.ground = ground;
  state.wheelSpin += state.speed * dt / .42;

  if (!running) return;
  state.reversing = state.speed < -2 && Math.abs(state.s - oldS) > .002 ? state.reversing + dt : 0;
  itemCollisions();
  if (state.gate < finishGate.length && oldS < finishGate[state.gate] && state.s >= finishGate[state.gate]) state.gate++;
  if (state.gate === finishGate.length && oldS < length && state.s >= length) finish();
}
function stepRace(dt) {
  state.noticeTime = Math.max(0, state.noticeTime - dt);
  if (state.phase === 'countdown') {
    state.count -= dt;
    if (state.count < 1.05 && state.count + dt >= 1.05) audio.cue('ready');
    if (state.count > 0) return;
    state.phase = 'race'; $('hud').classList.add('is-racing'); audio.cue('go');
  }
  if (state.phase === 'race') state.time += dt;
  drive(dt);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}
window.addEventListener('resize', resize);
resize();

const polar = (r, a) => [153 + r * Math.cos(a * Math.PI / 180), 108 + r * Math.sin(a * Math.PI / 180)];
function wedge(lo, hi, inner, outer) {
  const a = polar(outer, lo), b = polar(outer, hi), c = polar(inner, hi), d = polar(inner, lo);
  return `M ${a} A ${outer} ${outer} 0 0 1 ${b} L ${c} A ${inner} ${inner} 0 0 0 ${d} Z`;
}
const speedColors = ['#fff14a', '#ffe232', '#ffcb21', '#ffb416', '#ff9c13', '#ff8411', '#ff6911', '#ff4d10', '#ff301b'];
const sectors = speedColors.map((color, i) => {
  const hi = 137 + (i + 1) * 17.65;
  const d = wedge(hi - 16.85, hi, 53, 89);
  const svgNode = () => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    node.setAttribute('d', d);
    return node;
  };
  const base = svgNode(); base.setAttribute('fill', '#261e16'); base.setAttribute('opacity', '.27');
  $('speed-back').appendChild(base);
  const lit = svgNode(); lit.setAttribute('fill', color);
  $('speed-bar').appendChild(lit);
  return lit;
});
$('nitro-back').setAttribute('d', `M ${polar(78, 114)} A 78 78 0 0 0 ${polar(78, 25)}`);
const minX = Math.min(...samples.map(p => p.x)), maxX = Math.max(...samples.map(p => p.x));
const minZ = Math.min(...samples.map(p => p.z)), maxZ = Math.max(...samples.map(p => p.z));
const mapPoint = (x, z) => [9 + 257 * (x - minX) / (maxX - minX), 7 + 208 * (z - minZ) / (maxZ - minZ)];
const route = samples.filter((_, i) => i % 4 === 0).map(p => mapPoint(p.x, p.z));
const layout = 'M' + route.join(' L ') + ' Z';
$('map-road').setAttribute('d', layout);
$('map-shadow').setAttribute('d', layout);
const mapA = place(0, -4), mapB = place(0, 4);
$('map-start').setAttribute('d', `M ${mapPoint(mapA.x, mapA.z)} L ${mapPoint(mapB.x, mapB.z)}`);
const racers = [state];
let arrow = 0;
function hud(dt) {
  const racing = state.phase === 'race';
  const results = state.phase === 'finish';
  const counting = state.phase === 'countdown';
  $('time').textContent = timeLabel(state.time);
  const raceLaps = 1;
  const lap = Math.min(raceLaps, Math.floor(Math.max(0, state.s) / length) + 1);
  $('lap-count').textContent = lap + ' / ' + raceLaps;
  $('position').textContent = 1 + racers.filter(racer => racer.s > state.s).length;
  const player = place(state.s, state.lane), m = mapPoint(player.x, player.z);
  $('map-player').setAttribute('cx', m[0]); $('map-player').setAttribute('cy', m[1]);
  const strength = Math.abs(state.speed) / 52 * sectors.length;
  sectors.forEach((sector, i) => sector.setAttribute('opacity', clamp((strength - i) * 2.1, 0, 1)));
  $('nitro-bar').setAttribute('d', state.nitro > .001 ?
    `M ${polar(78, 114)} A 78 78 0 0 0 ${polar(78, 114 - 89 * state.nitro)}` : '');
  const f = frame(state.s), next = frame(state.s + 22 + Math.max(0, state.speed) * .22);
  const turn = Math.atan2(f.tx * next.tz - f.tz * next.tx, f.tx * next.tx + f.tz * next.tz);
  const guide = clamp((turn - state.heading * .55 - state.lane * .017) * 63, -46, 46);
  arrow += (guide - arrow) * Math.min(1, dt * 9);
  $('direction').style.setProperty('--angle', arrow.toFixed(2) + 'deg');
  $('direction').style.opacity = racing && !onBridge(state.s) ? '1' : '0';
  $('callout').textContent = counting ? state.count > 1.05 ? 'On your marks!' : 'Ready?' : racing && state.time < .72 ? 'Go!' : '';
  $('notice').textContent = racing && state.reversing > 1.15 ? 'Wrong way' : racing && state.noticeTime > 0 ? state.notice : '';
  const idle = !results && (counting || racing && !state.hasDriven && state.time > 2.0);
  $('controls').classList.toggle('show', idle);
  $('music').classList.toggle('show', racing && state.hasDriven && state.time > .72 && state.time < 7.4);
}

const shadowFocus = new THREE.Vector3(1e4, 0, 1e4);
const eyeTarget = new THREE.Vector3();
const aim = new THREE.Vector3();
const visualForward = {};
function render(dt, t) {
  const f = frame(state.s);
  const p = place(state.s, state.lane);
  p.y = state.ground + state.air;
  const pace = clamp(Math.abs(state.speed) / 48, 0, 1);
  const steeringYaw = Math.atan2(f.tx, f.tz) - state.heading;
  const spin = (state.spin ? (1 - state.spin / .74) * Math.PI * 2 : 0);
  kart.root.position.copy(p);
  kart.root.position.y += .034 + (.013 + .025 * pace) * Math.sin(t * 44 + state.s * .4);
  kart.root.rotation.y = steeringYaw + spin;
  const forward = frame(state.s + 2.8);
  kart.root.rotation.x = -Math.atan2(forward.y - f.y, 2.8) - state.vY * .046;
  kart.body.rotation.z = state.steer * (.07 + pace * (state.drifting ? .13 : .05));
  kart.driver.rotation.z = -state.steer * (.05 + pace * .15);
  kart.scarf.rotation.x = -.68 - pace * .37 + pace * Math.sin(t * 19) * .13;
  kart.ears.forEach((ear, i) => ear.rotation.x = -.16 - pace * .54 + .055 * Math.sin(t * 7.8 + i * 1.7));
  for (const { joint, front, roller } of kart.wheels) {
    joint.rotation.y = front ? -state.steer * .33 : 0;
    roller.rotation.x = state.wheelSpin;
  }

  const trailing = 9.36 + pace * 7.0 + (state.boost ? 2.3 : 0);
  const pitchHeight = 3.63 + pace * 1.50;
  const before = frame(state.s - trailing);
  const cameraLimit = width(state.s) - 3.0;
  const cameraLane = clamp(state.lane, -cameraLimit, cameraLimit);
  const follow = place(state.s, cameraLane);
  const viewSlip = state.slip * (state.drifting ? .13 : .25);
  const tx = f.tx * Math.cos(viewSlip) + f.nx * Math.sin(viewSlip);
  const tz = f.tz * Math.cos(viewSlip) + f.nz * Math.sin(viewSlip);
  eyeTarget.set(
    mix(follow.x - tx * trailing, before.x + before.nx * cameraLane, .58),
    mix(state.ground, before.y, .62) + pitchHeight + state.air * .37,
    mix(follow.z - tz * trailing, before.z + before.nz * cameraLane, .58)
  );
  const focus = frame(state.s + 15 + pace * 13);
  aim.set(mix(p.x + tx * 9, focus.x + focus.nx * state.lane, .18 + pace * .12),
    mix(state.ground, focus.y, .44) + 1.50 + state.air * .34,
    mix(p.z + tz * 9, focus.z + focus.nz * state.lane, .18 + pace * .12));
  const amount = view.reset ? 1 : 1 - Math.exp(-dt * (state.speed < 4 ? 8 : 12));
  camera.position.lerp(eyeTarget, amount); view.look.lerp(aim, amount);
  camera.lookAt(view.look); view.reset = false;
  const fov = 58 + pace * 11 + (state.boost ? 3 : 0);
  if (Math.abs(camera.fov - fov) > .03) {
    camera.fov = mix(camera.fov, fov, Math.min(1, dt * 5)); camera.updateProjectionMatrix();
  }
  const center = aim.clone().lerp(p, .4);
  if (shadowFocus.distanceToSquared(center) > 8.5 ** 2) {
    shadowFocus.copy(center);
    sun.target.position.copy(center);
    sun.position.copy(center).addScaledVector(sunlight, 102);
    renderer.shadowMap.needsUpdate = true;
  }

  drawScenery(t, camera.position);
  drawStarter(t, state.phase === 'countdown' ? state.count : -state.time);
  items.forEach(({ prop, kind, i }) => {
    if (kind !== 'nitro') return;
    prop.position.y = .21 + (.5 + .5 * Math.sin(t * 3.7 + i * 1.4)) * .30;
    prop.rotation.y = t * 1.68 + i * .63;
  });
  visualForward.tx = Math.sin(steeringYaw);
  visualForward.tz = Math.cos(steeringYaw);
  visualForward.nx = -visualForward.tz;
  visualForward.nz = visualForward.tx;
  if (state.s < stations[9] && pace > .4 && rng() < dt * 10) {
    const start = place(state.s + 17 + rng() * 17, (rng() - .5) * 24);
    effects.emit(start.x, start.y + 2 + rng() * 5, start.z, .9, -.32 - rng() * .7, .35,
      1.8 + rng() * 3.2, .16 + rng() * .2, rng() < .5 ? 5 : 6, .56);
  }
  effects.update(dt, kart.root, visualForward, state.speed, state.drifting, state.boost, state.surface, t);
  audio.update(state.speed, pressed('gas'), state.drifting, state.boost, state.surface, state.phase === 'race' && state.hasDriven);
  hud(dt);
  renderer.render(scene, camera);
}

const frameRates = [];
let perfTime = 0, sampleTime = 0, sampleFrames = 0, stableTime = 0;
function performanceReadout(dt) {
  if (dt <= 0 || dt > 1.3) return;
  frameRates.push(1 / dt);
  if (frameRates.length > 48) frameRates.shift();
  sampleTime += dt; sampleFrames++;
  if (sampleTime > 1.15 && sampleFrames > 2) {
    const rate = sampleFrames / sampleTime;
    const native = Math.min(window.devicePixelRatio, 1.5);
    stableTime = rate > 54 ? stableTime + sampleTime : 0;
    const current = resolution;
    if (rate < 24) resolution = Math.max(.58, resolution * .83);
    else if (stableTime > 5.5) resolution = Math.min(native, resolution * 1.11);
    if (resolution !== current) {
      renderer.setPixelRatio(resolution);
      stableTime = 0;
    }
    sampleFrames = 0; sampleTime = 0;
  }
  perfTime += dt;
  if (perfTime < .29) return;
  perfTime = 0;
  const read = n => Math.round(n);
  const avg = frameRates.length / frameRates.reduce((sum, fps) => sum + 1 / fps, 0);
  const fps = [Math.min(...frameRates), avg, Math.max(...frameRates)].map(read).join(' / ');
  $('performance').textContent = 'FPS ' + fps + '  ·  ' + read(renderer.info.render.triangles / 1000) + 'k triangles';
}
let last = 0, accumulator = 0, clock = 0;
const fixed = 1 / 90;
function loop(now) {
  const elapsed = last ? Math.max(0, (now - last) / 1000) : .016;
  const dt = Math.min(.65, elapsed);
  last = now; clock += dt; accumulator += dt;
  while (accumulator >= fixed) {
    stepRace(fixed);
    accumulator -= fixed;
  }
  render(dt, clock);
  performanceReadout(elapsed);
  requestAnimationFrame(loop);
}
reset();
render(1, 0);
last = performance.now();
document.addEventListener('visibilitychange', () => { last = 0; });
requestAnimationFrame(loop);
