import * as THREE from '../../../_shared/three.module.js';
import { clamp, lerp } from './util.js';
import { createTextures, tuneTextures } from './textures.js';
import { createWorld } from './track.js';
import { createRace } from './race.js';
import { createAudio } from './audio.js';
import { createFX } from './fx.js';

const FIXED_DT = 1 / 60;

const canvas = document.getElementById('c');
const posNum = document.getElementById('posNum');
const posSuf = document.getElementById('posSuf');
const lapLine = document.getElementById('lapLine');
const timeLine = document.getElementById('timeLine');
const msgEl = document.getElementById('msg');
const gearEl = document.getElementById('gear');
const spdEl = document.getElementById('spd');
const boostFill = document.getElementById('boostFill');
const mapCanvas = document.getElementById('map');
const mapCtx = mapCanvas.getContext('2d');
const hintEl = document.getElementById('hint');
const titleEl = document.getElementById('title');
const resultEl = document.getElementById('result');
const resTitle = document.getElementById('resTitle');
const resSub = document.getElementById('resSub');
const resBtn = document.getElementById('resBtn');
const vignette = document.getElementById('vignette');

const params = new URLSearchParams(location.search);
const autostart = params.has('autostart');

const keys = new Set();
let lookX = 0;
let lookY = 0;
let dragging = false;
let lastCount = null;
let hintTime = 0;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0xc7def0, 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc7def0);
scene.fog = new THREE.Fog(0xc7def0, 260, 1500);

const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.15, 4000);
const camPos = new THREE.Vector3(0, 4, -8);
const lookAt = new THREE.Vector3();

const hemi = new THREE.HemisphereLight(0xd7ecff, 0x8d6a3e, 0.28);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d2, 4.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sh = sun.shadow.camera;
sh.near = 0.5;
sh.far = 360;
sh.left = -64;
sh.right = 64;
sh.top = 64;
sh.bottom = -64;
sh.updateProjectionMatrix();
sun.shadow.bias = -0.00018;
sun.shadow.normalBias = 0.012;
scene.add(sun);
scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xb7c9dc, 0.18);
fill.position.set(30, 18, -20);
scene.add(fill);

const textures = createTextures();
tuneTextures(renderer, textures);
scene.environment = makeEnv(renderer);
const world = createWorld(scene, textures);
const race = createRace(scene, world, textures, { autostart });
const audio = createAudio();
const fx = createFX(scene, textures.soft);

const SUN = new THREE.Vector3();
{
  const h = world.startHeading;
  const fxv = Math.sin(h);
  const fzv = Math.cos(h);
  const rx = Math.cos(h);
  const rz = -Math.sin(h);
  SUN.set(-fxv * 0.22 - rx * 0.96, 0.58, -fzv * 0.22 - rz * 0.96).normalize();
  world.setSun(SUN);
  fill.position.set(-SUN.x * 40, 22, -SUN.z * 40);
}

if (autostart) titleEl.style.display = 'none';

function makeEnv(renderer) {
  const envScene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vP;
      void main() {
        float h = vP.y;
        vec3 sky = mix(vec3(0.86, 0.78, 0.62), vec3(0.32, 0.55, 0.90), smoothstep(-0.02, 0.55, h));
        vec3 ground = vec3(0.48, 0.38, 0.26);
        vec3 col = h > 0.0 ? sky : ground;
        float sun = pow(max(dot(vP, normalize(vec3(-0.35, 0.78, 0.25))), 0.0), 50.0);
        col += vec3(1.0, 0.96, 0.86) * sun;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(16, 20, 12), mat));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(envScene, 0.045);
  pmrem.dispose();
  return target.texture;
}

function ordinal(n) {
  const j = n % 10;
  const k = n % 100;
  if (j === 1 && k !== 11) return 'st';
  if (j === 2 && k !== 12) return 'nd';
  if (j === 3 && k !== 13) return 'rd';
  return 'th';
}

function fmtTime(t) {
  if (t < 0) t = 0;
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const f = Math.floor((t - Math.floor(t)) * 100);
  return m + ':' + String(s).padStart(2, '0') + '.' + String(f).padStart(2, '0');
}

function gearOf(speed) {
  if (speed < -1) return 'R';
  const kmh = speed * 3.6;
  if (kmh < 2) return 'N';
  if (kmh < 42) return '1';
  if (kmh < 78) return '2';
  if (kmh < 118) return '3';
  if (kmh < 158) return '4';
  if (kmh < 205) return '5';
  return '6';
}

function readInput() {
  if (race.phase !== 'race' && race.phase !== 'done') {
    return { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
  }
  let steer = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) steer -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) steer += 1;
  if (window.__ASSIST && window.__GAME) {
    const err = window.__GAME.guide();
    steer = Math.max(-1, Math.min(1, err * 2.8));
    return { steer, throttle: 1, brake: 0, handbrake: false, boost: false };
  }
  return {
    steer,
    throttle: (keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0,
    brake: (keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0,
    handbrake: keys.has('Space'),
    boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
}

function emitFX(dt) {
  const dust = [0.76, 0.58, 0.34];
  const smoke = [0.82, 0.82, 0.84];
  for (let i = 0; i < race.cars.length; i++) {
    const car = race.cars[i];
    const h = car.view.h;
    const sh = Math.sin(h);
    const ch = Math.cos(h);
    const burst = (side, back, col, size, ttl) => {
      const x = car.view.x - sh * back + ch * side;
      const z = car.view.z - ch * back - sh * side;
      fx.spawn(
        x, car.view.y + 0.28, z,
        -sh * Math.abs(car.speed) * 0.12 + (Math.random() - 0.5) * 1.6,
        0.5 + Math.random() * 1.2,
        -ch * Math.abs(car.speed) * 0.12 + (Math.random() - 0.5) * 1.6,
        col[0], col[1], col[2], size, ttl
      );
    };
    if (car.spark > 0) {
      burst(0, 0.4, [1, 0.72, 0.28], 12, 0.22);
      burst(0.4, 0.2, [1, 0.85, 0.45], 8, 0.18);
      car.spark = 0;
    }
    const drift = car.slip > 5 && Math.abs(car.speed) > 12;
    const dirt = car.off > 0.28 && Math.abs(car.speed) > 8;
    if (drift && Math.random() < dt * 48) {
      burst(0.85, 1.25, smoke, 16, 0.5);
      burst(-0.85, 1.25, smoke, 16, 0.5);
    }
    if (dirt && Math.random() < dt * 36) {
      burst(0.8, 1.2, dust, 20, 0.65);
      burst(-0.8, 1.2, dust, 20, 0.65);
    }
  }
}

function drawMap() {
  const w = mapCanvas.width;
  const h = mapCanvas.height;
  const b = world.bounds;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 1.28;
  const X = (x) => w / 2 + ((x - cx) / span) * (w - 36);
  const Y = (z) => h / 2 - ((z - cz) / span) * (h - 36);
  mapCtx.clearRect(0, 0, w, h);
  mapCtx.save();
  mapCtx.beginPath();
  mapCtx.arc(w / 2, h / 2, w / 2 - 3, 0, Math.PI * 2);
  mapCtx.clip();
  mapCtx.fillStyle = '#14202b';
  mapCtx.fillRect(0, 0, w, h);
  mapCtx.beginPath();
  const samples = world.samples;
  mapCtx.moveTo(X(samples[0].x), Y(samples[0].z));
  for (let i = 1; i < samples.length; i += 2) mapCtx.lineTo(X(samples[i].x), Y(samples[i].z));
  mapCtx.closePath();
  mapCtx.fillStyle = 'rgba(232, 198, 112, 0.16)';
  mapCtx.fill();
  mapCtx.strokeStyle = '#e7c56a';
  mapCtx.lineWidth = 8;
  mapCtx.lineJoin = 'round';
  mapCtx.stroke();
  mapCtx.strokeStyle = '#f7f4ee';
  mapCtx.lineWidth = 2.5;
  mapCtx.stroke();
  mapCtx.restore();
  for (let i = 0; i < race.cars.length; i++) {
    const car = race.cars[i];
    if (car.isPlayer) continue;
    mapCtx.fillStyle = car.finishOrder ? '#f0c14a' : '#ffd98a';
    mapCtx.fillRect(X(car.view.x) - 2.2, Y(car.view.z) - 2.2, 4.4, 4.4);
  }
  const p = race.player;
  mapCtx.save();
  mapCtx.translate(X(p.view.x), Y(p.view.z));
  mapCtx.rotate(p.view.h);
  mapCtx.fillStyle = '#ffffff';
  mapCtx.beginPath();
  mapCtx.moveTo(0, -7);
  mapCtx.lineTo(4.5, 6);
  mapCtx.lineTo(-4.5, 6);
  mapCtx.fill();
  mapCtx.restore();
}

function updateHUD(dt) {
  const p = race.player;
  const place = race.placeOf(p);
  posNum.textContent = String(place);
  posSuf.textContent = ordinal(place);
  const lapShow = Math.min(race.laps, p.finishOrder ? race.laps : p.lap + 1);
  lapLine.textContent = 'LAP ' + lapShow + ' / ' + race.laps;
  timeLine.textContent = fmtTime(race.raceT);
  spdEl.textContent = String(Math.round(Math.abs(p.speed) * 3.6));
  gearEl.textContent = gearOf(p.speed);
  boostFill.style.width = clamp(p.nitro, 0, 100) + '%';
  boostFill.style.background = p.boosting ? 'linear-gradient(90deg,#ff8a3d,#ffe08a)' : 'linear-gradient(90deg,#f0c14a,#fff1c2)';

  let text = '';
  let cls = '';
  if (race.phase === 'countdown') {
    const n = Math.max(1, Math.ceil(race.countdown - 1e-4));
    text = String(n);
    if (n !== lastCount && n >= 1 && n <= 3) {
      lastCount = n;
      audio.countdown(n);
    }
  } else if (race.consumeGo()) {
    audio.countdown(0);
    text = 'GO';
  } else if (race.flash) {
    text = race.flash;
    if (text === 'WRONG WAY' || text === 'OFF ROAD') cls = 'warn';
  } else if (p.wrong) {
    text = 'WRONG WAY';
    cls = 'warn';
  } else if (p.off > 0.5) {
    text = 'OFF ROAD';
    cls = 'warn';
  } else if (p.drafting) {
    text = 'DRAFT';
    cls = 'draft';
  }
  if (race.phase === 'countdown') cls = '';
  msgEl.className = cls;
  msgEl.textContent = text;

  if (race.phase === 'race') hintTime += dt;
  hintEl.style.opacity = hintTime > 7 ? '0' : '0.85';
  vignette.style.opacity = String(0.42 + clamp(p.speed / 90, 0, 1) * 0.35);

  titleEl.style.display = race.phase === 'title' ? '' : 'none';
  if (race.phase === 'done' && race.result) {
    resultEl.classList.remove('hidden');
    const win = race.result === 'win';
    resTitle.textContent = win ? 'YOU WIN' : 'FINISHED ' + place + ordinal(place);
    resSub.textContent = (win ? '1st' : place + ordinal(place)) + ' · ' + fmtTime(race.raceT);
    resTitle.style.color = win ? '#f0c14a' : '#f7f3ea';
  } else {
    resultEl.classList.add('hidden');
  }
  drawMap();
  updateLights();
}

function updateLights() {
  let mode = 'dim';
  if (race.phase === 'countdown') mode = 'red';
  else if (race.phase === 'race' && race.raceT < 1.15) mode = 'green';
  for (let i = 0; i < world.bulbs.length; i++) {
    const m = world.bulbs[i];
    if (mode === 'red') {
      m.emissive.setHex(0xff2a18);
      m.emissiveIntensity = 2.4;
    } else if (mode === 'green') {
      m.emissive.setHex(0x3dff78);
      m.emissiveIntensity = 2.5;
    } else {
      m.emissive.setHex(0x663322);
      m.emissiveIntensity = 0.18;
    }
  }
}

function updateCamera(dt) {
  const p = race.player;
  const h = p.view.h;
  const sh = Math.sin(h);
  const ch = Math.cos(h);
  const back = 5.7;
  const up = 2.05;
  const side = p.steer * 0.65 + lookX * 2.4;
  const desired = new THREE.Vector3(
    p.view.x - sh * back + ch * side,
    p.view.y + up + lookY * 0.6,
    p.view.z - ch * back - sh * side
  );
  if (p.off > 0.35) {
    desired.x += Math.sin(performance.now() * 0.045) * 0.06 * p.off;
    desired.y += Math.cos(performance.now() * 0.038) * 0.035 * p.off;
  }
  const gy = world.terrainHeight(desired.x, desired.z);
  if (desired.y < gy + 0.9) desired.y = gy + 0.9;
  const k = 1 - Math.exp(-6.2 * dt);
  if (!updateCamera.ready) {
    camPos.copy(desired);
    updateCamera.ready = true;
  } else {
    camPos.lerp(desired, k);
  }
  const lookSide = p.steer * 1.3 + lookX * 3.2;
  lookAt.set(
    p.view.x + sh * 12 + ch * lookSide,
    p.view.y + 1.05 - lookY * 0.45,
    p.view.z + ch * 12 - sh * lookSide
  );
  camera.position.copy(camPos);
  camera.up.set(0, 1, 0);
  camera.lookAt(lookAt);
  camera.rotateZ(-p.steer * 0.055 - p.lat * 0.01);
  const fovT = 63 + clamp(Math.abs(p.speed) / 78, 0, 1) * 11 + (p.boosting ? 4.5 : 0);
  camera.fov = lerp(camera.fov, fovT, 1 - Math.exp(-3.5 * dt));
  camera.updateProjectionMatrix();

  sun.position.set(p.view.x + SUN.x * 90, p.view.y + SUN.y * 90, p.view.z + SUN.z * 90);
  sun.target.position.set(p.view.x, p.view.y, p.view.z);
  sun.target.updateMatrixWorld();
  sun.shadow.camera.updateProjectionMatrix();
  world.follow(camera);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  audio.unlock();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyR') race.restart();
  if ((e.code === 'Enter' || e.code === 'Space') && race.phase === 'title') race.start();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.button === 2) dragging = true;
  if (race.phase === 'title') race.start();
});
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  lookX = clamp(lookX - e.movementX * 0.0045, -0.75, 0.75);
  lookY = clamp(lookY - e.movementY * 0.003, -0.4, 0.4);
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
titleEl.addEventListener('click', () => {
  audio.unlock();
  race.start();
});
resBtn.addEventListener('click', () => {
  audio.unlock();
  race.restart();
});

let acc = 0;
let last = performance.now();
let simTime = 0;

function frame(now) {
  let frameDt = (now - last) / 1000;
  last = now;
  if (frameDt > 0.05) frameDt = 0.05;
  if (!dragging) {
    lookX *= Math.exp(-2.8 * frameDt);
    lookY *= Math.exp(-2.8 * frameDt);
  }
  acc += frameDt;
  let steps = 0;
  const input = readInput();
  while (acc >= FIXED_DT && steps < 5) {
    race.step(FIXED_DT, input);
    acc -= FIXED_DT;
    steps += 1;
    simTime += FIXED_DT;
  }
  const alpha = acc / FIXED_DT;
  race.render(alpha, frameDt, simTime);
  world.update(simTime);
  emitFX(frameDt);
  fx.update(frameDt);
  updateCamera(frameDt);
  updateHUD(frameDt);
  audio.update(race.player.speed, race.player.throttle, race.player.slip, race.player.boosting);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

window.__GAME = {
  get phase() { return race.phase; },
  get speed() { return race.player.speed; },
  get heading() { return race.player.heading; },
  get x() { return race.player.x; },
  get z() { return race.player.z; },
  get y() { return race.player.y; },
  get place() { return race.placeOf(race.player); },
  get lap() { return race.player.lap; },
  get nitro() { return race.player.nitro; },
  restart() { race.restart(); },
  guide() {
    const q = world.query(race.player.x, race.player.z, race.player.hint || 0);
    let err = q.heading - race.player.heading;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    return err;
  },
};

requestAnimationFrame(frame);
