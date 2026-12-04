// game.js — WEBLINE: dusk-city web-swinging game. Orchestrates world, hero, fx, audio, HUD.
import * as THREE from '../../_shared/three.module.js';
import { buildWorld } from './world.js';
import { buildHero, animateHero } from './hero.js';
import { buildFX } from './fx.js';
import { createAudio } from './audio.js';

// ==================================================================== setup
const app = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
// Cap DPR for fill-rate (software renderers still run the game correctly at 1x).
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.5, 4200);
scene.add(camera);

const world = buildWorld(scene, renderer);
const hero = buildHero();
hero.scale.setScalar(1.7);           // readable silhouette from the high chase camera
scene.add(hero);
// a dedicated key + rim light following the hero so the red/blue suit always reads
const heroKey = new THREE.DirectionalLight(0xfff0d8, 1.5);
const heroRim = new THREE.DirectionalLight(0x6fa8ff, 0.9);
scene.add(heroKey, heroRim, heroKey.target, heroRim.target);
const fx = buildFX(scene, camera);
const audio = createAudio();

// ==================================================================== state
const FIXED_DT = 1 / 60;
const MAX_SUBSTEPS = 8;
const G = 15;               // gentle gravity — the suit glides, it doesn't plummet
const DRAG = 0.10;          // low drag so momentum carries through swings
const MAX_SPEED = 150;      // speed cap keeps steering responsive and collisions fair
const CRUISE_Y = 175;       // neutral glide altitude the hero gently settles toward
const START_POS = new THREE.Vector3(0, 175, 580);
const ROUTE = world.waypoints.map(w => w.pos.clone());

const S = {
  mode: 'title',            // title | playing | win | fail
  t: 0,                     // sim time
  timeLeft: 62,
  score: 0,
  combo: 1,
  bestCombo: 1,
  wpIndex: 0,
  nearTimer: 0,
  failReason: '',
  // physics
  pos: START_POS.clone(),
  vel: new THREE.Vector3(0, 0, -55),
  heading: Math.PI,          // yaw: 0 = +z, grows toward -z. Start flying -z into the city.
  pitch: 0,                  // steer pitch (dive/climb), -1..1
  lean: 0,                   // steer lean, -1..1
  // web
  swinging: false,
  anchor: null,
  ropeLen: 0,
  // camera
  camPos: new THREE.Vector3(),
  camLook: new THREE.Vector3(),
  bank: 0,
  shake: 0,
  fov: 78,
};

// input
const keys = {};
let webHeld = false;
let mouseX = 0, mouseY = 0;   // -1..1
let pointerActive = false;

// ==================================================================== helpers
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _fwd = new THREE.Vector3();
function forward(out) { return out.set(Math.sin(S.heading), 0, Math.cos(S.heading)); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }

// ==================================================================== reset
function reset() {
  S.mode = 'playing';
  S.t = 0; S.timeLeft = 62; S.score = 0; S.combo = 1; S.bestCombo = 1;
  S.wpIndex = 0; S.nearTimer = 0; S.failReason = '';
  S.pos.copy(START_POS);
  S.vel.set(0, 0, -42);
  S.heading = Math.PI; S.pitch = 0; S.lean = 0;
  S.swinging = false; S.anchor = null; S.ropeLen = 0;
  S.bank = 0; S.shake = 0; S.fov = 78;
  fx.updateWeb(_v, _v2, false, 0);
  fx.setAnchor(_v, false);
  world.setActiveWaypoint(0);
  // place camera behind hero immediately
  forward(_fwd);
  S.camPos.copy(S.pos).addScaledVector(_fwd, -26).add(new THREE.Vector3(0, 12, 0));
  S.camLook.copy(S.pos);
  camera.position.copy(S.camPos);
  camera.up.set(0, 1, 0);
  camera.lookAt(S.camLook);
  hideOverlays();
  showHUD(true);
  audio.start();
}

function hideOverlays() {
  ['title', 'win', 'fail'].forEach(id => document.getElementById(id).classList.add('hidden'));
}
function showHUD(v) {
  document.getElementById('hud').style.opacity = v ? '1' : '0';
  document.getElementById('vignette').style.opacity = v ? '1' : '0';
}

// ==================================================================== input handlers
function keyName(e) { return e.code || e.key; }
function onKeyDown(e) {
  const k = keyName(e);
  keys[k] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) e.preventDefault();
  // start / restart
  if (S.mode === 'title' && (k === 'Enter' || k === 'Space')) { startGame(); return; }
  if (k === 'KeyR') { startGame(); return; }
  if (k === 'Space') { webHeld = true; }
  if (k === 'ShiftLeft' || k === 'ShiftRight') { /* dive boost is polled */ }
}
function onKeyUp(e) {
  const k = keyName(e);
  keys[k] = false;
  if (k === 'Space') { webHeld = false; }
}
window.addEventListener('keydown', onKeyDown);
window.addEventListener('keyup', onKeyUp);

renderer.domElement.addEventListener('mousedown', (e) => { if (e.button === 0) webHeld = true; });
window.addEventListener('mouseup', (e) => { if (e.button === 0) webHeld = false; });
window.addEventListener('mousemove', (e) => {
  mouseX = (e.clientX / window.innerWidth) * 2 - 1;
  mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  pointerActive = true;
});
// touch fallback for mobile-ish verification
renderer.domElement.addEventListener('touchstart', () => { webHeld = true; }, { passive: true });
window.addEventListener('touchend', () => { webHeld = false; });

document.getElementById('startbtn').addEventListener('click', startGame);
document.getElementById('winbtn').addEventListener('click', startGame);
document.getElementById('failbtn').addEventListener('click', startGame);
document.getElementById('title').addEventListener('click', (e) => {
  if (e.target.id === 'title') startGame();
});

function startGame() { audio.sfx.ui(); reset(); }

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ==================================================================== web swing physics (fixed step)
const webPrev = { held: false };

function fireWeb() {
  forward(_fwd);
  const a = world.nearestAnchor(S.pos, _fwd);
  if (!a) return false;
  S.anchor = a.clone();
  S.ropeLen = S.pos.distanceTo(S.anchor);
  S.swinging = true;
  audio.sfx.webShoot();
  fx.burst(S.anchor, 0xbfe8ff, 16, 10);
  return true;
}

function releaseWeb(zip) {
  if (!S.swinging) return;
  S.swinging = false;
  S.anchor = null;
  audio.sfx.webRelease();
  if (zip) {
    // zip boost along current velocity — the satisfying "let go" acceleration
    forward(_fwd);
    const sp = S.vel.length();
    S.vel.addScaledVector(_fwd, 26 + sp * 0.12);
    S.vel.y += 6;
    audio.sfx.zip();
    fx.burst(S.pos, 0xffd9a0, 14, 16);
    S.shake = Math.min(1, S.shake + 0.4);
  }
}

function stepPhysics(dt) {
  S.t += dt;
  S.timeLeft -= dt;

  // ---- steering from keyboard + mouse
  let pitchIn = 0, leanIn = 0;
  if (keys['KeyW'] || keys['ArrowUp']) pitchIn += 1;      // dive
  if (keys['KeyS'] || keys['ArrowDown']) pitchIn -= 1;    // climb
  if (keys['KeyA'] || keys['ArrowLeft']) leanIn -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) leanIn += 1;
  if (pointerActive) {
    leanIn += mouseX * 0.9;
    pitchIn += mouseY * 0.5;
  }
  const diveBoost = (keys['ShiftLeft'] || keys['ShiftRight']) ? 1 : 0;
  pitchIn = clamp(pitchIn, -1, 1);
  leanIn = clamp(leanIn, -1, 1);
  S.pitch = lerp(S.pitch, pitchIn, 1 - Math.pow(0.001, dt));
  S.lean = lerp(S.lean, leanIn, 1 - Math.pow(0.0001, dt));

  // heading turn rate scales with speed (responsive but stable)
  const speed = S.vel.length();
  const turnRate = (1.05 + Math.min(1.0, speed * 0.005)) * S.lean;
  S.heading += turnRate * dt;
  forward(_fwd);

  // ---- auto forward thrust: the hero always drives forward through the canyon.
  // Diminishes as speed rises so terminal velocity stays predictable.
  const fwdSpeed = S.vel.x * _fwd.x + S.vel.z * _fwd.z;
  const thrust = (28 + diveBoost * 26) * Math.max(0, 1 - fwdSpeed / 120);
  S.vel.addScaledVector(_fwd, thrust * dt);

  // ---- vertical glide model: the suit glides toward a cruise altitude.
  // W/pitch dives (down + speed), S/pitch climbs (up, slower). Gravity is gentle
  // and a restoring spring holds a neutral altitude so the player rarely plummets.
  const dive = S.pitch; // +1 dive, -1 climb
  const glideSpring = (CRUISE_Y - S.pos.y) * 0.55;   // pull toward cruise altitude
  S.vel.y += (glideSpring - G - dive * 34) * dt;
  // dive trades altitude for forward speed; climb trades speed for height
  S.vel.addScaledVector(_fwd, dive * 16 * dt);

  // ---- web input (edge detection)
  if (webHeld && !webPrev.held) {
    if (!S.swinging) fireWeb();
  }
  if (!webHeld && webPrev.held) {
    releaseWeb(true); // release + zip
  }
  webPrev.held = webHeld;

  // ---- drag
  const dragF = Math.max(0, 1 - DRAG * dt);
  S.vel.multiplyScalar(dragF);
  S.vel.y *= Math.max(0, 1 - 0.9 * dt);   // extra vertical damping = stable glide

  // ---- web constraint: pendulum rope (keep hero at fixed distance from anchor)
  if (S.swinging && S.anchor) {
    _v.subVectors(S.pos, S.anchor);       // from anchor to hero
    const dist = _v.length();
    if (dist > 0.001) {
      _v.multiplyScalar(1 / dist);       // radial direction
      if (dist > S.ropeLen) {
        // snap back to rope length (rigid constraint)
        S.pos.addScaledVector(_v, -(dist - S.ropeLen));
        const radialV = S.vel.dot(_v);
        if (radialV > 0) S.vel.addScaledVector(_v, -radialV);
      }
      // forward pump + lift so a swing carries you UP and FORWARD, not down
      S.vel.addScaledVector(_fwd, 20 * dt);
      S.vel.y += 26 * dt;
      // gentle rope shortening while holding = rising arc (web zip-in)
      S.ropeLen = Math.max(34, S.ropeLen - 8 * dt);
    }
    // auto-release once we've swung well past / above the anchor
    _v2.subVectors(S.anchor, S.pos);
    if (_v2.dot(_fwd) < -8 || S.pos.y > S.anchor.y + 46) {
      releaseWeb(false);
    }
  }

  // ---- speed cap (keeps the game controllable)
  const sp2 = S.vel.length();
  if (sp2 > MAX_SPEED) S.vel.multiplyScalar(MAX_SPEED / sp2);

  // ---- integrate
  S.pos.addScaledVector(S.vel, dt);

  // ---- ground / building collision
  if (S.pos.y < 6) { fail('YOU HIT THE STREET'); return; }
  const hit = world.buildingCollision(S.pos, 2.2);
  if (hit) {
    // Only a genuinely hard, high-speed collision ends the run. Otherwise graze:
    // resolve to the nearest face, kill velocity INTO the wall and deflect the
    // hero tangentially so it SLIDES past the tower instead of getting pinned.
    if (sp2 > 138) { fail('WALL IMPACT'); return; }
    fx.burst(S.pos, 0xffa050, 8, 12);
    const dl = Math.abs(S.pos.x - hit.minX), dr = Math.abs(hit.maxX - S.pos.x);
    const db = Math.abs(S.pos.z - hit.minZ), df = Math.abs(hit.maxZ - S.pos.z);
    const m = Math.min(dl, dr, db, df);
    const pad = 3.0;
    if (m === dl) {           // hit the -x face
      S.pos.x = hit.minX - pad;
      S.vel.x = -Math.abs(S.vel.x) * 0.4 - 6;      // push outward
      S.vel.z += Math.sign(S.vel.z || 1) * 10;       // slide along the wall
    } else if (m === dr) {    // hit the +x face
      S.pos.x = hit.maxX + pad;
      S.vel.x = Math.abs(S.vel.x) * 0.4 + 6;
      S.vel.z += Math.sign(S.vel.z || 1) * 10;
    } else if (m === db) {    // hit the -z face
      S.pos.z = hit.minZ - pad;
      S.vel.z = -Math.abs(S.vel.z) * 0.4 - 6;
      // steer gently around the tower rather than pushing straight in
      S.vel.x += (S.pos.x < hit.x ? -1 : 1) * 14;
    } else {                  // hit the +z face
      S.pos.z = hit.maxZ + pad;
      S.vel.z = Math.abs(S.vel.z) * 0.4 + 6;
      S.vel.x += (S.pos.x < hit.x ? -1 : 1) * 14;
    }
    S.vel.y += 4;             // small bounce up and over
    S.combo = 1;
  }

  // ---- combo: passing close to tall towers builds flow
  let near = false;
  for (const b of world.buildings) {
    if (Math.abs(S.pos.x - b.x) < b.w / 2 + 16 && Math.abs(S.pos.z - b.z) < b.d / 2 + 16 &&
        S.pos.y < b.topY && S.pos.y > 20) { near = true; break; }
  }
  if (near) {
    S.nearTimer += dt;
    if (S.nearTimer > 0.7) {
      S.combo = Math.min(9, S.combo + 1);
      S.bestCombo = Math.max(S.bestCombo, S.combo);
      S.nearTimer = 0;
      S.score += 25 * S.combo;
    }
  } else {
    S.nearTimer = 0;
    // combo slowly decays when not flowing
    if (S.t % 4 < dt && S.combo > 1) S.combo -= 1;
  }

  // ---- waypoint check (fly through the ring)
  const wp = world.waypoints[S.wpIndex];
  if (wp) {
    const dx = S.pos.x - wp.pos.x, dy = S.pos.y - wp.pos.y, dz = S.pos.z - wp.pos.z;
    // ring faces the player on the horizontal plane: check radial distance in x/z plus y window
    const radial = Math.hypot(dx, dz);
    if (radial < wp.radius * 1.15 && Math.abs(dy) < wp.radius * 1.3) {
      passWaypoint(wp);
    }
  }

  // ---- timer
  if (S.timeLeft <= 0) { fail('TIME EXPIRED'); return; }

  // ---- ambient effects
  fx.pushTrail(S.pos);
  audio.setSpeed(speed);
}

function passWaypoint(wp) {
  S.score += Math.round(500 * S.combo);
  S.combo = Math.min(9, S.combo + 1);
  S.bestCombo = Math.max(S.bestCombo, S.combo);
  S.timeLeft += 11;
  fx.burst(wp.pos, 0xffc23a, 60, 40);
  fx.burst(wp.pos, 0xffffff, 30, 24);
  audio.sfx.ring();
  S.shake = 1;
  flash();
  S.wpIndex++;
  if (S.wpIndex >= world.waypoints.length) { win(); return; }
  world.setActiveWaypoint(S.wpIndex);
}

function win() {
  S.mode = 'win';
  audio.sfx.win();
  document.getElementById('win-score').textContent = S.score.toLocaleString();
  document.getElementById('win-combo').textContent = 'x' + S.bestCombo;
  document.getElementById('win').classList.remove('hidden');
}
function fail(reason) {
  S.mode = 'fail';
  S.failReason = reason;
  audio.sfx.crash();
  fx.burst(S.pos, 0xff5030, 50, 30);
  S.shake = 1.5;
  document.getElementById('fail-reason').textContent = reason;
  document.getElementById('fail-score').textContent = S.score.toLocaleString();
  document.getElementById('fail-wp').textContent = S.wpIndex + ' / ' + world.waypoints.length;
  document.getElementById('fail').classList.remove('hidden');
}

let flashT = 0;
function flash() {
  flashT = 1;
  document.getElementById('flash').style.opacity = '0.9';
}

// ==================================================================== camera (fixed step, spring follow)
function updateCamera(dt) {
  forward(_fwd);
  const speed = S.vel.length();

  // desired camera: behind + above the hero, along velocity-ish direction
  const back = -26 - Math.min(16, speed * 0.05);
  const up = 11 + Math.abs(S.pitch) * 6;
  _v.copy(S.pos).addScaledVector(_fwd, back);
  _v.y += up;

  // spring follow (frame-rate independent)
  const k = 1 - Math.pow(0.0009, dt);
  S.camPos.lerp(_v, k);

  // look point slightly ahead of the hero toward the active waypoint
  const wp = world.waypoints[Math.min(S.wpIndex, world.waypoints.length - 1)];
  _v2.copy(S.pos).addScaledVector(_fwd, 26);
  if (wp) _v2.lerp(wp.pos, 0.18);
  S.camLook.lerp(_v2, 1 - Math.pow(0.0004, dt));

  camera.position.copy(S.camPos);

  // dramatic banking: roll tied to lean + turn rate, like the reference
  const bankTarget = -S.lean * 0.55 + Math.sin(S.t * 0.4) * 0.02;
  S.bank = lerp(S.bank, bankTarget, 1 - Math.pow(0.002, dt));

  // camera shake
  let sx = 0, sy = 0;
  if (S.shake > 0.001) {
    sx = (Math.random() - 0.5) * S.shake * 3;
    sy = (Math.random() - 0.5) * S.shake * 3;
    S.shake *= Math.pow(0.02, dt);
    camera.position.x += sx; camera.position.y += sy;
  }

  // build a roll-aware up vector so the horizon tilts
  const upv = new THREE.Vector3(Math.sin(S.bank), Math.cos(S.bank), 0);
  camera.up.copy(upv);
  camera.lookAt(S.camLook);

  // FOV widens with speed for a sense of velocity
  const fovTarget = 72 + Math.min(26, speed * 0.10) + (S.swinging ? 4 : 0);
  S.fov = lerp(S.fov, fovTarget, 1 - Math.pow(0.01, dt));
  if (Math.abs(camera.fov - S.fov) > 0.01) {
    camera.fov = S.fov; camera.updateProjectionMatrix();
  }
}

// ==================================================================== render interpolation & HUD
function render(alpha) {
  // hero transform (no interpolation needed at these speeds; sim is 60Hz)
  hero.position.copy(S.pos);
  // keep hero lights locked to the character
  heroKey.position.set(S.pos.x + 30, S.pos.y + 40, S.pos.z + 25);
  heroKey.target.position.copy(S.pos);
  heroRim.position.set(S.pos.x - 25, S.pos.y + 10, S.pos.z - 35);
  heroRim.target.position.copy(S.pos);
  // face velocity direction, with pitch from vertical velocity
  const yaw = S.heading;
  hero.rotation.set(0, 0, 0);
  hero.rotateY(yaw);
  const vpitch = clamp(Math.atan2(S.vel.y, Math.max(20, Math.hypot(S.vel.x, S.vel.z))) * 0.6, -0.7, 0.7);
  hero.rotateX(vpitch);

  animateHero(hero, { pitch: S.pitch, lean: S.lean, swinging: S.swinging,
    speed: S.vel.length(), t: S.t }, FIXED_DT);

  // web strand from the raised right hand to the anchor
  if (S.swinging && S.anchor) {
    hero.updateMatrixWorld(true);
    const wrist = new THREE.Vector3();
    hero.userData.webOrigin.getWorldPosition(wrist);
    fx.updateWeb(wrist, S.anchor, true, S.t);
    fx.setAnchor(S.anchor, true);
  } else {
    fx.updateWeb(_v, _v2, false, S.t);
    fx.setAnchor(_v, false);
  }

  world.update(FIXED_DT, S.pos);
  fx.updateDust(FIXED_DT, S.vel.length());
  fx.updateSpeedLines(FIXED_DT, S.vel.length(), S.t);
  fx.updateSparks(FIXED_DT);

  // flash decay
  if (flashT > 0) {
    flashT -= FIXED_DT * 3;
    document.getElementById('flash').style.opacity = String(Math.max(0, flashT) * 0.9);
  }

  updateHUD();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- HUD
const el = id => document.getElementById(id);
function updateHUD() {
  const speed = S.vel.length();
  el('scoreval').textContent = S.score.toLocaleString();
  el('comboval').textContent = 'x' + S.combo;
  el('speedval').innerHTML = Math.round(speed * 1.7) + ' <small>KM/H</small>';
  const tm = Math.max(0, S.timeLeft);
  el('timer').textContent = tm.toFixed(1);
  el('timer').classList.toggle('low', tm < 10);
  el('wp-progress').textContent = S.wpIndex + ' / ' + world.waypoints.length;

  // world-space waypoint marker projected to screen
  const wp = world.waypoints[S.wpIndex];
  const marker = el('marker');
  if (wp && S.mode === 'playing') {
    _v.copy(wp.pos).project(camera);
    const behind = _v.z > 1;
    const dist = Math.round(S.pos.distanceTo(wp.pos));
    let px = (_v.x * 0.5 + 0.5) * window.innerWidth;
    let py = (-_v.y * 0.5 + 0.5) * window.innerHeight;
    let off = false;
    if (behind || px < 40 || px > window.innerWidth - 40 || py < 80 || py > window.innerHeight - 40) {
      off = true;
      // clamp to edge
      px = clamp(px, 60, window.innerWidth - 60);
      py = clamp(py, 100, window.innerHeight - 60);
    }
    marker.style.left = px + 'px';
    marker.style.top = py + 'px';
    marker.style.opacity = '1';
    marker.classList.toggle('offscreen', off);
    el('marker-dist').textContent = dist + 'm';
  } else {
    marker.style.opacity = '0';
  }
  drawMinimap();
}

// ---------------------------------------------------------------- minimap
const mmCanvas = el('minimap');
const mm = mmCanvas.getContext('2d');
function drawMinimap() {
  const W = mmCanvas.width, H = mmCanvas.height;
  mm.clearRect(0, 0, W, H);
  // dark blue grid background
  mm.fillStyle = '#0a1a34'; mm.fillRect(0, 0, W, H);
  const scale = 0.34;                 // world units -> px
  const cx = W / 2, cy = H / 2;
  const toXY = (x, z) => [cx + (x - S.pos.x) * scale, cy + (z - S.pos.z) * scale];
  // street blocks (rotated with player heading for a compass-style map)
  const cos = Math.cos(-S.heading), sin = Math.sin(-S.heading);
  const rot = (x, z) => { const dx = x - S.pos.x, dz = z - S.pos.z;
    return [cx + (dx * cos - dz * sin) * scale, cy + (dx * sin + dz * cos) * scale]; };
  mm.strokeStyle = 'rgba(90,150,220,0.25)'; mm.lineWidth = 1;
  // building footprints
  mm.fillStyle = 'rgba(60,110,180,0.30)';
  for (const b of world.buildings) {
    const [x, y] = rot(b.x, b.z);
    if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
    const w = b.w * scale, h = b.d * scale;
    mm.fillRect(x - w / 2, y - h / 2, w, h);
  }
  // route / active waypoint
  const wp = world.waypoints[S.wpIndex];
  if (wp) {
    const [wx, wy] = rot(wp.pos.x, wp.pos.z);
    mm.strokeStyle = '#ffc23a'; mm.lineWidth = 2;
    mm.beginPath(); mm.arc(clamp(wx, 10, W - 10), clamp(wy, 10, H - 10), 7, 0, Math.PI * 2); mm.stroke();
    mm.fillStyle = '#ffc23a'; mm.font = 'bold 12px sans-serif';
    mm.fillText('◆', clamp(wx, 10, W - 10) - 6, clamp(wy, 10, H - 10) + 4);
  }
  // player arrow (always center, pointing up)
  mm.fillStyle = '#eaf6ff';
  mm.beginPath();
  mm.moveTo(cx, cy - 9); mm.lineTo(cx - 6, cy + 7); mm.lineTo(cx + 6, cy + 7); mm.closePath(); mm.fill();
  mm.strokeStyle = '#5fe6ff'; mm.lineWidth = 1.5; mm.stroke();
  // border glow
  mm.strokeStyle = 'rgba(95,230,255,0.5)'; mm.lineWidth = 2; mm.strokeRect(1, 1, W - 2, H - 2);
}

// ==================================================================== main loop (fixed timestep)
let acc = 0, last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  let frameDt = (now - last) / 1000;
  last = now;
  if (frameDt > 0.25) frameDt = 0.25;   // clamp after tab-switch stalls
  acc += frameDt;

  if (S.mode === 'playing') {
    let steps = 0;
    while (acc >= FIXED_DT && steps < MAX_SUBSTEPS) {
      stepPhysics(FIXED_DT);
      updateCamera(FIXED_DT);
      acc -= FIXED_DT;
      steps++;
      if (S.mode !== 'playing') { acc = 0; break; }
    }
    if (steps === MAX_SUBSTEPS) acc = 0; // avoid spiral of death
    render(acc / FIXED_DT);
  } else {
    // still animate the world subtly on overlays
    world.update(FIXED_DT, S.pos);
    fx.updateDust(FIXED_DT, 40);
    fx.updateSpeedLines(FIXED_DT, 0, S.t);
    fx.updateSparks(FIXED_DT);
    hero.position.copy(S.pos);
    renderer.render(scene, camera);
    acc = 0;
  }
}

// ==================================================================== boot
// initial camera state
forward(_fwd);
S.camPos.copy(S.pos).addScaledVector(_fwd, -26).add(new THREE.Vector3(0, 12, 0));
S.camLook.copy(S.pos);
camera.position.copy(S.camPos);
camera.lookAt(S.camLook);
world.setActiveWaypoint(0);

el('loading').style.display = 'none';
showHUD(false);

const params = new URLSearchParams(location.search);
if (params.has('autostart')) {
  reset();
} else {
  document.getElementById('title').classList.remove('hidden');
}

// expose a tiny hook for automated verification (no gameplay effect)
window.__WEBLINE__ = {
  get state() { return { mode: S.mode, pos: S.pos.toArray(), speed: S.vel.length(),
    score: S.score, combo: S.combo, wp: S.wpIndex, time: S.timeLeft,
    swinging: S.swinging }; },
  start: startGame,
  setWeb: (v) => { webHeld = v; },
  key: (k, v) => { keys[k] = v; },
  // verification-only: place the hero just before the active ring
  warpToRing: () => {
    const wp = world.waypoints[S.wpIndex];
    if (!wp) return false;
    S.pos.set(wp.pos.x, wp.pos.y, wp.pos.z - 8);
    S.vel.set(0, 0, 40);
    return true;
  },
  // verification-only: trigger the fail state
  forceFail: (reason = 'TIME EXPIRED') => { if (S.mode === 'playing') fail(reason); },
};

requestAnimationFrame(loop);
