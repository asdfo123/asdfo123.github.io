import * as THREE from '../../../_shared/three.module.js';
import { createCity } from './city.js';
import { createHero } from './hero.js';
import { createFX } from './fx.js';
import { createAudio } from './audio.js';

const DT = 1 / 60;
const GRAVITY = 34;
const LETHAL = 40;
const FEET = 1.2;

const down = Object.create(null);
const mouse = { left: false, right: false, dx: 0, dy: 0 };
let queuedZip = false;
let userSwing = false;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x120c0e, 1);
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.2, 7500);
scene.add(camera);

const city = createCity(scene);
const audio = createAudio();
const hero = createHero();
scene.add(hero.root);

const rings = [];
{
  const a = city.spawn;
  const b = city.beacon;
  for (let i = 1; i <= 8; i++) {
    const t = i / 9;
    let x = a.x + (b.x - a.x) * t + Math.sin(i * 1.7) * 34;
    let z = a.z + (b.z - a.z) * t + Math.cos(i * 1.35) * 26;
    let y = 58 + Math.sin(i * 1.2) * 24;
    const roof = city.roofAt(x, z);
    if (y < roof + 14) y = roof + 20;
    rings.push({ x, y, z, got: false });
  }
}
const fx = createFX(scene, camera, rings, city.beacon);
rings.forEach((r) => {
  if (r.mesh) r.mesh.lookAt(city.beacon.x, r.y, city.beacon.z);
});

const blob = new THREE.Mesh(
  new THREE.CircleGeometry(0.85, 16),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
);
blob.rotation.x = -Math.PI / 2;
scene.add(blob);

const S = {
  phase: 'title',
  pos: new THREE.Vector3(),
  prev: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  heading: 0,
  swinging: false,
  anchor: new THREE.Vector3(),
  rope: 40,
  arm: 1,
  diving: false,
  wasDive: false,
  grounded: false,
  intro: 0,
  time: 0,
  score: 0,
  combo: 1,
  comboT: 0,
  swings: 0,
  swingAge: 0,
  top: 0,
  zipCd: 0,
  shake: 0,
  reason: '',
};

const _hand = new THREE.Vector3();
const _look = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _renderPos = new THREE.Vector3();
let steps = 0;
let worldTime = 0;
let camReady = false;
let lastCamHeading = 0;
let roll = 0;
let acc = 0;
let lastNow = performance.now();

const el = {
  title: document.getElementById('title'),
  end: document.getElementById('end'),
  endKicker: document.getElementById('end-kicker'),
  endTitle: document.getElementById('end-title'),
  endStats: document.getElementById('end-stats'),
  rank: document.getElementById('rank'),
  marker: document.getElementById('marker'),
  dist: document.getElementById('marker-dist'),
  district: document.getElementById('district'),
  speed: document.getElementById('speed'),
  bar: document.getElementById('bar-fill'),
  score: document.getElementById('score'),
  combo: document.getElementById('combo'),
  time: document.getElementById('time'),
  hint: document.getElementById('hint'),
  vignette: document.getElementById('vignette'),
  map: document.getElementById('minimap'),
};
const mapCtx = el.map.getContext('2d');

function wrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function rotateVel(d) {
  const c = Math.cos(d), s = Math.sin(d);
  const x = S.vel.x * c + S.vel.z * s;
  const z = -S.vel.x * s + S.vel.z * c;
  S.vel.x = x;
  S.vel.z = z;
}

function resetRun() {
  const sp = city.spawn;
  S.pos.set(sp.x, sp.y, sp.z);
  S.prev.copy(S.pos);
  S.vel.set(sp.vx, sp.vy, sp.vz);
  S.heading = Math.atan2(S.vel.x, S.vel.z);
  S.swinging = false;
  S.grounded = false;
  S.diving = false;
  S.wasDive = false;
  S.score = 0;
  S.combo = 1;
  S.comboT = 0;
  S.time = 0;
  S.top = Math.hypot(S.vel.x, S.vel.z);
  S.swings = 0;
  S.swingAge = 0;
  S.zipCd = 0;
  S.shake = 0;
  S.intro = 0;
  S.attachCd = 0;
  S.reason = '';
  S.rope = 40;
  rings.forEach((r) => { r.got = false; });
  camReady = false;
  el.end.classList.add('hide');
}

function tryAttach(avoid) {
  const hit = city.raycastFan(S.pos, S.heading, S.vel, avoid);
  if (!hit) return false;
  S.anchor.set(hit.x, hit.y, hit.z);
  const d = Math.hypot(hit.x - S.pos.x, hit.y - S.pos.y, hit.z - S.pos.z);
  S.rope = Math.max(13, d * 0.98);
  S.swinging = true;
  S.swingAge = 0;
  S.grounded = false;
  S.arm = S.arm > 0 ? 0 : 1;
  S.swings += 1;
  audio.thwip();
  fx.burst(hit.x, hit.y, hit.z, [0.85, 0.92, 1]);
  return true;
}

function releaseSwing() {
  if (!S.swinging) return;
  S.swinging = false;
  const sp = S.vel.length();
  if (sp > 2) S.vel.multiplyScalar(1.05);
  if (S.vel.y > 0) S.vel.y += 1.1;
  audio.release();
}

function tryZip() {
  if (S.zipCd > 0 || S.phase !== 'playing') return;
  const pitch = 0.34;
  const dx = Math.sin(S.heading) * Math.cos(pitch);
  const dy = Math.sin(pitch);
  const dz = Math.cos(S.heading) * Math.cos(pitch);
  const hit = city.raycast(S.pos.x, S.pos.y, S.pos.z, dx, dy, dz, 145);
  S.zipCd = 0.42;
  audio.zip();
  S.shake = 0.14;
  if (hit && hit.y > S.pos.y - 4) {
    const lx = hit.x - S.pos.x, ly = hit.y - S.pos.y, lz = hit.z - S.pos.z;
    const len = Math.hypot(lx, ly, lz) || 1;
    const sp = Math.min(74, 36 + S.vel.length() * 0.22);
    S.vel.x = S.vel.x * 0.3 + (lx / len) * sp;
    S.vel.y = S.vel.y * 0.3 + (ly / len) * sp;
    S.vel.z = S.vel.z * 0.3 + (lz / len) * sp;
    S.anchor.set(hit.x, hit.y, hit.z);
    S.rope = Math.max(12, len * 0.7);
    S.swinging = true;
    S.swingAge = 0;
    S.grounded = false;
    S.arm = S.arm > 0 ? 0 : 1;
    fx.burst(S.pos.x, S.pos.y, S.pos.z, [1, 1, 1]);
  } else {
    S.vel.x += dx * 26;
    S.vel.y += 10;
    S.vel.z += dz * 26;
  }
}

function fail(reason) {
  if (S.phase !== 'playing') return;
  S.phase = 'dead';
  S.reason = reason;
  S.swinging = false;
  S.vel.multiplyScalar(0.2);
  if (reason === 'RIVER') audio.splash();
  else audio.crash();
  showEnd(false);
}

function win() {
  if (S.phase !== 'playing') return;
  S.phase = 'won';
  S.swinging = false;
  audio.win();
  fx.burst(city.beacon.x, city.beacon.y, city.beacon.z, [1, 0.85, 0.4]);
  showEnd(true);
}

function rankFor(t) {
  if (t < 52 && S.top > 40) return 'S';
  if (t < 75) return 'A';
  if (t < 110) return 'B';
  return 'C';
}

function showEnd(ok) {
  el.end.classList.remove('hide');
  el.hint.style.opacity = '0';
  if (ok) {
    const rank = rankFor(S.time);
    el.endKicker.textContent = 'BEACON REACHED';
    el.endTitle.textContent = 'OBJECTIVE COMPLETE';
    el.rank.textContent = 'RANK ' + rank;
    el.endStats.innerHTML = `${S.time.toFixed(1)}s &nbsp;·&nbsp; top ${Math.round(S.top * 3.6)} km/h<br>score ${Math.floor(S.score)} &nbsp;·&nbsp; ${S.swings} webs &nbsp;·&nbsp; rings ${rings.filter((r) => r.got).length}/8`;
  } else {
    el.endKicker.textContent = 'RUN OVER';
    el.endTitle.textContent = S.reason === 'RIVER' ? 'THE RIVER WINS' : 'SLAMMED';
    el.rank.textContent = 'TRY AGAIN';
    el.endStats.innerHTML = `${S.time.toFixed(1)}s in the air &nbsp;·&nbsp; score ${Math.floor(S.score)}<br>${Math.round(distToBeacon())}m still out`;
  }
}

function distToBeacon() {
  const b = city.beacon;
  return Math.hypot(S.pos.x - b.x, S.pos.y - b.y, S.pos.z - b.z);
}

function beginPlaying() {
  resetRun();
  S.phase = 'playing';
  el.title.classList.add('hide');
  el.end.classList.add('hide');
  el.hint.style.opacity = '1';
  userSwing = !!(down.Space || mouse.left);
  S.intro = userSwing ? 0 : 2.7;
  tryAttach(null);
}

function restart() {
  if (S.phase === 'title') beginPlaying();
  else beginPlaying();
}

function pushWalls() {
  const list = city.gather(S.pos.x, S.pos.z, 32);
  const radius = 0.62;
  const feet = S.pos.y - FEET;
  for (let iter = 0; iter < 2; iter++) {
    for (let n = 0; n < list.length; n++) {
      const b = list[n];
      if (b.y1 <= feet + 0.28) continue;
      if (S.pos.y + 0.65 < b.y0) continue;
      const minx = b.x - b.hw, maxx = b.x + b.hw;
      const minz = b.z - b.hd, maxz = b.z + b.hd;
      let cx = S.pos.x < minx ? minx : (S.pos.x > maxx ? maxx : S.pos.x);
      let cz = S.pos.z < minz ? minz : (S.pos.z > maxz ? maxz : S.pos.z);
      let dx = S.pos.x - cx;
      let dz = S.pos.z - cz;
      const inside = dx === 0 && dz === 0;
      if (inside) {
        const dl = S.pos.x - minx, dr = maxx - S.pos.x, df = S.pos.z - minz, db = maxz - S.pos.z;
        const m = Math.min(dl, dr, df, db);
        if (m === dl) { S.pos.x = minx - radius; if (S.vel.x > 0) S.vel.x = 0; }
        else if (m === dr) { S.pos.x = maxx + radius; if (S.vel.x < 0) S.vel.x = 0; }
        else if (m === df) { S.pos.z = minz - radius; if (S.vel.z > 0) S.vel.z = 0; }
        else { S.pos.z = maxz + radius; if (S.vel.z < 0) S.vel.z = 0; }
        continue;
      }
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      const d = Math.sqrt(d2) || 1;
      const push = radius - d;
      dx /= d; dz /= d;
      S.pos.x += dx * push;
      S.pos.z += dz * push;
      const vn = S.vel.x * dx + S.vel.z * dz;
      if (vn < 0) {
        S.vel.x -= dx * vn;
        S.vel.z -= dz * vn;
        if (-vn > 64 && !S.swinging) fail('SLAMMED');
        else if (-vn > 12) fx.dust(S.pos.x, feet, S.pos.z, -vn);
      }
    }
  }
}

function constrain() {
  let ox = S.anchor.x - S.pos.x;
  let oy = S.anchor.y - S.pos.y;
  let oz = S.anchor.z - S.pos.z;
  let d = Math.hypot(ox, oy, oz) || 1;
  if (d > S.rope) {
    const nx = ox / d, ny = oy / d, nz = oz / d;
    const corr = d - S.rope;
    S.pos.x += nx * corr;
    S.pos.y += ny * corr;
    S.pos.z += nz * corr;
    ox = S.anchor.x - S.pos.x;
    oy = S.anchor.y - S.pos.y;
    oz = S.anchor.z - S.pos.z;
    d = Math.hypot(ox, oy, oz) || 1;
  }
  if (d < S.rope - 0.08) return;
  const nx = ox / d, ny = oy / d, nz = oz / d;
  const radial = S.vel.x * nx + S.vel.y * ny + S.vel.z * nz;
  if (radial < 0) {
    S.vel.x -= nx * radial;
    S.vel.y -= ny * radial;
    S.vel.z -= nz * radial;
  }
}

function step(dt, zipNow) {
  if (S.phase !== 'playing') return;
  S.prev.copy(S.pos);
  S.time += dt;
  S.swingAge += dt;
  if (S.zipCd > 0) S.zipCd -= dt;
  if (S.intro > 0) S.intro -= dt;

  const wantSwing = !!(down.Space || mouse.left || (!userSwing && S.intro > 0));
  S.diving = !!(down.ShiftLeft || down.ShiftRight) && !S.grounded;
  if (S.diving && !S.wasDive) audio.dive();
  S.wasDive = S.diving;

  const turn = (down.KeyD || down.ArrowRight ? 1 : 0) - (down.KeyA || down.ArrowLeft ? 1 : 0);
  const forward = (down.KeyW || down.ArrowUp ? 1 : 0) - (down.KeyS || down.ArrowDown ? 1 : 0);
  const yaw = turn * 1.85 * dt;
  if (yaw) {
    S.heading += yaw;
    if (Math.hypot(S.vel.x, S.vel.z) > 2.5) rotateVel(yaw);
  }

  if (zipNow) tryZip();
  if (wantSwing && !S.swinging) {
    if (S.attachCd <= 0) {
      if (!tryAttach(null)) S.attachCd = 0.16;
    }
  } else if (!wantSwing && S.swinging) releaseSwing();
  if (S.attachCd > 0) S.attachCd -= dt;

  if (S.swinging && wantSwing && S.swingAge > 0.48) {
    const ax = S.anchor.x - S.pos.x;
    const az = S.anchor.z - S.pos.z;
    const dot = S.vel.x * ax + S.vel.z * az;
    if (dot < -140 && S.vel.y > -1) {
      const avoid = { x: S.anchor.x, y: S.anchor.y, z: S.anchor.z };
      S.swinging = false;
      if (!tryAttach(avoid)) {
        if (S.vel.y > 0) S.vel.y += 0.8;
      }
    }
  }

  S.vel.y -= GRAVITY * dt;

  if (S.swinging) {
    if (forward > 0) S.rope = Math.max(12, S.rope - 26 * dt);
    if (forward < 0) S.rope = Math.min(155, S.rope + 18 * dt);
    S.pos.addScaledVector(S.vel, dt);
    constrain();
    constrain();
    if (forward > 0 && S.pos.y < S.anchor.y - 6) {
      const hm = Math.hypot(S.vel.x, S.vel.z) || 1;
      S.vel.x += (S.vel.x / hm) * 12 * dt;
      S.vel.z += (S.vel.z / hm) * 12 * dt;
    }
  } else {
    const fx = Math.sin(S.heading);
    const fz = Math.cos(S.heading);
    if (!S.grounded) {
      if (S.diving) {
        S.vel.y -= GRAVITY * 1.65 * dt;
        S.vel.x += fx * 50 * dt;
        S.vel.z += fz * 50 * dt;
      } else {
        const hs = Math.hypot(S.vel.x, S.vel.z);
        if (hs > 22) {
          const lift = Math.min(GRAVITY * 0.9, hs * 0.42);
          S.vel.y += lift * dt;
        }
        S.vel.x += fx * forward * 14 * dt;
        S.vel.z += fz * forward * 14 * dt;
      }
      const drag = S.diving ? 0.12 : 0.06;
      S.vel.x -= S.vel.x * drag * dt;
      S.vel.z -= S.vel.z * drag * dt;
    } else {
      const tx = fx * forward * 13;
      const tz = fz * forward * 13;
      const k = Math.min(1, 9 * dt);
      S.vel.x += (tx - S.vel.x) * k;
      S.vel.z += (tz - S.vel.z) * k;
      S.vel.y = 0;
      if (wantSwing && !S.swinging) {
        S.vel.y = 12;
        S.grounded = false;
      }
    }
    S.pos.addScaledVector(S.vel, dt);
  }

  const sp = S.vel.length();
  const cap = S.diving ? 96 : 80;
  if (sp > cap) S.vel.multiplyScalar(cap / sp);

  if (S.phase !== 'playing') return;
  pushWalls();
  if (S.swinging) constrain();

  const gh = city.groundHeight(S.pos.x, S.pos.y, S.pos.z);
  const feet = S.pos.y - FEET;
  if (feet < gh) {
    const impact = -S.vel.y;
    if (!S.swinging && impact > LETHAL) {
      S.pos.y = gh + FEET;
      fail('SLAMMED');
      return;
    }
    S.pos.y = gh + FEET;
    if (S.vel.y < 0) S.vel.y = 0;
    if (!S.grounded && impact > 6) {
      audio.land(impact);
      fx.dust(S.pos.x, gh, S.pos.z, impact);
      S.shake = Math.min(0.35, impact * 0.005);
    }
    S.grounded = true;
    if (!S.swinging) {
      S.vel.x *= 0.9;
      S.vel.z *= 0.9;
    }
  } else if (feet > gh + 0.55) {
    S.grounded = false;
  }

  if (S.phase !== 'playing') return;
  if ((city.isWater(S.pos.x, S.pos.z) && feet < 1.05) || S.pos.y < -8) {
    fail('RIVER');
    return;
  }

  const hs = Math.hypot(S.vel.x, S.vel.z);
  S.score += hs * dt * 1.5;
  if (hs > S.top) S.top = hs;
  if (S.grounded) {
    S.comboT -= dt;
    if (S.comboT <= 0) S.combo = 1;
  }

  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    if (r.got) continue;
    const d = Math.hypot(S.pos.x - r.x, S.pos.y - r.y, S.pos.z - r.z);
    if (d < 8) {
      r.got = true;
      S.combo = Math.min(9, S.combo + 1);
      S.comboT = 4.5;
      S.score += 220 * S.combo;
      audio.ring();
      fx.burst(r.x, r.y, r.z, [1, 0.9, 0.5]);
    }
  }

  if (distToBeacon() < 16) win();
}

function cameraDesired(pos, dt) {
  const hs = Math.hypot(S.vel.x, S.vel.z);
  const face = hs > 6 ? Math.atan2(S.vel.x, S.vel.z) : S.heading;
  const alt = Math.max(0, pos.y);
  const elev = THREE.MathUtils.clamp(0.36 + alt * 0.0015 + (S.diving ? 0.14 : 0) + Math.min(0.16, hs * 0.0016), 0.3, 0.78);
  const dist = THREE.MathUtils.clamp(12 + alt * 0.05 + hs * 0.09, 10, 32);
  const back = face + Math.PI;
  _desired.set(
    pos.x + Math.sin(back) * Math.cos(elev) * dist,
    pos.y + Math.sin(elev) * dist * 0.92 + 1.2,
    pos.z + Math.cos(back) * Math.cos(elev) * dist
  );
  const dx = _desired.x - pos.x;
  const dy = _desired.y - pos.y;
  const dz = _desired.z - pos.z;
  const len = Math.hypot(dx, dy, dz) || 1;
  const hit = city.raycast(pos.x, pos.y, pos.z, dx / len, dy / len, dz / len, len);
  if (hit && hit.t < len - 0.8) {
    const t = Math.max(2.2, hit.t - 0.7);
    _desired.set(pos.x + (dx / len) * t, pos.y + (dy / len) * t, pos.z + (dz / len) * t);
  }
  if (!camReady) {
    _camPos.copy(_desired);
    camReady = true;
    lastCamHeading = face;
  } else {
    const k = 1 - Math.exp(-4.2 * dt);
    _camPos.lerp(_desired, k);
  }
  const yawRate = wrap(face - lastCamHeading) / Math.max(dt, 0.001);
  lastCamHeading = face;
  roll += (THREE.MathUtils.clamp(-yawRate * 0.045, -0.22, 0.22) - roll) * (1 - Math.exp(-4 * dt));
  _look.set(
    pos.x + Math.sin(face) * (6 + Math.min(8, hs * 0.08)),
    pos.y + 0.4,
    pos.z + Math.cos(face) * (6 + Math.min(8, hs * 0.08))
  );
  return face;
}

function drawMap(face) {
  const g = mapCtx;
  const w = el.map.width, h = el.map.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = '#0c2744';
  g.fillRect(0, 0, w, h);
  const scale = (w * 0.5) / 380;
  g.save();
  g.translate(w / 2, h / 2);
  g.rotate(-face);
  g.fillStyle = '#1f6b3a';
  const pk = city.park;
  g.fillRect((pk.x - pk.w / 2 - S.pos.x) * scale, -(pk.z + pk.d / 2 - S.pos.z) * scale, pk.w * scale, pk.d * scale);
  g.fillStyle = '#1a3358';
  const fps = city.footprints;
  for (let i = 0; i < fps.length; i++) {
    const b = fps[i];
    const dx = (b.x - S.pos.x) * scale;
    const dz = -(b.z - S.pos.z) * scale;
    if (dx < -w || dx > w || dz < -h || dz > h) continue;
    g.fillRect(dx - b.hw * scale, dz - b.hd * scale, b.hw * 2 * scale, b.hd * 2 * scale);
  }
  g.fillStyle = '#ffd24a';
  const bx = (city.beacon.x - S.pos.x) * scale;
  const bz = -(city.beacon.z - S.pos.z) * scale;
  g.save();
  g.translate(bx, bz);
  g.rotate(Math.PI / 4);
  g.fillRect(-4, -4, 8, 8);
  g.restore();
  g.fillStyle = '#9ad7ff';
  for (let i = 0; i < rings.length; i++) {
    if (rings[i].got) continue;
    g.fillRect((rings[i].x - S.pos.x) * scale - 1.5, -(rings[i].z - S.pos.z) * scale - 1.5, 3, 3);
  }
  g.restore();
  g.fillStyle = '#f4f7fb';
  g.beginPath();
  g.moveTo(w / 2, h / 2 - 9);
  g.lineTo(w / 2 - 5, h / 2 + 6);
  g.lineTo(w / 2 + 5, h / 2 + 6);
  g.closePath();
  g.fill();
  g.font = '11px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const letters = [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['W', -Math.PI / 2]];
  for (let i = 0; i < letters.length; i++) {
    const a = letters[i][1] - face;
    const r = w / 2 - 12;
    g.fillStyle = letters[i][0] === 'N' ? '#ffd24a' : '#b7e6ff';
    g.fillText(letters[i][0], w / 2 + Math.sin(a) * r, h / 2 - Math.cos(a) * r);
  }
}

function updateHud(face) {
  const dist = distToBeacon();
  el.dist.textContent = Math.round(dist) + 'm';
  el.district.textContent = city.district(S.pos.x, S.pos.z);
  const kmh = Math.round(S.vel.length() * 3.6);
  el.speed.innerHTML = `${kmh}<span>KM/H</span>`;
  el.bar.style.width = Math.min(100, (S.vel.length() / 90) * 100) + '%';
  el.score.textContent = String(Math.floor(S.score));
  el.combo.textContent = 'x' + S.combo;
  el.time.textContent = S.time.toFixed(1);
  const showHint = S.phase === 'playing' && S.time < 9;
  el.hint.style.opacity = showHint ? '1' : '0';
  const vig = 0.42 + Math.min(0.4, S.vel.length() / 180) + (S.phase === 'dead' ? 0.25 : 0);
  el.vignette.style.opacity = String(vig);

  const v = _look.set(city.beacon.x, city.beacon.y + 2, city.beacon.z).project(camera);
  const margin = 56;
  let x = (v.x * 0.5 + 0.5) * window.innerWidth;
  let y = (-v.y * 0.5 + 0.5) * window.innerHeight;
  const behind = v.z > 1;
  if (behind) {
    x = window.innerWidth - x;
    y = window.innerHeight - y;
  }
  x = Math.max(margin, Math.min(window.innerWidth - margin, x));
  y = Math.max(margin, Math.min(window.innerHeight - 150, y));
  el.marker.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
  el.marker.style.opacity = dist < 22 ? '0' : '1';
  drawMap(face);
}

function render(alpha, dt) {
  _renderPos.lerpVectors(S.prev, S.pos, S.phase === 'playing' ? alpha : 1);
  if (S.phase === 'title') {
    const bob = Math.sin(worldTime * 1.4) * 0.6;
    _renderPos.copy(S.pos);
    _renderPos.y += bob;
  }
  const hs = Math.hypot(S.vel.x, S.vel.z);
  const glide = !S.swinging && !S.diving && !S.grounded && hs > 18 && S.vel.y < 8;
  hero.update(dt, {
    pos: _renderPos,
    vel: S.vel,
    heading: S.heading,
    swinging: S.swinging && S.phase === 'playing',
    diving: S.diving && S.phase === 'playing',
    grounded: S.grounded,
    arm: S.arm,
    anchor: S.anchor,
  });
  hero.root.updateMatrixWorld(true);

  if (S.swinging && S.phase === 'playing') {
    const wrist = S.arm > 0 ? hero.wristR : hero.wristL;
    wrist.getWorldPosition(_hand);
    fx.web(_hand, S.anchor);
    if ((steps & 1) === 0) {
      fx.emit(_hand.x, _hand.y, _hand.z, (Math.random() - 0.5) * 2, -2, (Math.random() - 0.5) * 2, 0.35, 0.9, 0.95, 1);
    }
  } else {
    fx.webHide();
  }
  if (hs > 32 && S.phase === 'playing') {
    fx.emit(
      _renderPos.x, _renderPos.y - 0.4, _renderPos.z,
      -S.vel.x * 0.05, 0, -S.vel.z * 0.05,
      0.25, 1, 1, 1
    );
  }

  const titleFace = S.heading + Math.sin(worldTime * 0.18) * 0.35;
  const face = S.phase === 'title'
    ? titleFace
    : cameraDesired(_renderPos, dt);
  if (S.phase === 'title') {
    const elev = 0.42;
    const dist = 22;
    _camPos.set(
      _renderPos.x + Math.sin(titleFace + Math.PI) * Math.cos(elev) * dist,
      _renderPos.y + Math.sin(elev) * dist,
      _renderPos.z + Math.cos(titleFace + Math.PI) * Math.cos(elev) * dist
    );
    _look.copy(_renderPos);
    roll = 0;
  }
  if (S.shake > 0) {
    S.shake = Math.max(0, S.shake - dt);
    _camPos.x += (Math.random() - 0.5) * S.shake * 2;
    _camPos.y += (Math.random() - 0.5) * S.shake * 2;
  }
  camera.position.copy(_camPos);
  camera.up.set(0, 1, 0);
  camera.lookAt(_look);
  camera.rotateZ(roll);
  camera.updateMatrixWorld();
  const targetFov = 68 + Math.min(16, S.vel.length() * 0.15) + (S.diving ? 8 : 0);
  camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-3 * dt));
  camera.updateProjectionMatrix();

  city.sky.position.copy(camera.position);
  const gh = city.groundHeight(_renderPos.x, _renderPos.y, _renderPos.z);
  const feet = _renderPos.y - FEET;
  blob.position.set(_renderPos.x, gh + 0.15, _renderPos.z);
  const drop = Math.max(0, feet - gh);
  blob.material.opacity = Math.max(0, 0.42 - drop / 40);
  blob.scale.setScalar(1 + Math.min(1.8, drop * 0.04));

  city.update(dt, worldTime);
  fx.update(dt, worldTime, S.vel.length());
  audio.setMotion(S.vel.length(), S.swinging, S.diving);
  updateHud(S.phase === 'title' ? titleFace : (hs > 6 ? Math.atan2(S.vel.x, S.vel.z) : S.heading));
  renderer.render(scene, camera);
}

function frame(now) {
  let dt = (now - lastNow) / 1000;
  lastNow = now;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 0;
  worldTime += dt;

  if ((mouse.dx || mouse.dy) && S.phase === 'playing') {
    const yaw = -mouse.dx * 0.0024;
    mouse.dx = 0;
    mouse.dy = 0;
    S.heading += yaw;
    if (Math.hypot(S.vel.x, S.vel.z) > 2) rotateVel(yaw);
  } else {
    mouse.dx = 0;
    mouse.dy = 0;
  }

  let zipNow = queuedZip;
  queuedZip = false;
  if (S.phase === 'playing') {
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 5) {
      step(DT, zipNow);
      zipNow = false;
      acc -= DT;
      n++;
      steps++;
    }
  } else {
    acc = 0;
    if (S.phase === 'title') {
      const sp = city.spawn;
      S.pos.set(sp.x, sp.y, sp.z);
      S.prev.copy(S.pos);
      S.vel.set(sp.vx * 0.15, 0, sp.vz * 0.15);
      S.heading = Math.atan2(sp.vx, sp.vz);
    }
  }
  render(acc / DT, dt);
  requestAnimationFrame(frame);
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  audio.unlock();
  if (e.repeat) {
    down[e.code] = true;
    return;
  }
  if (e.code === 'KeyR') {
    down[e.code] = true;
    restart();
    return;
  }
  if ((e.code === 'Space' || e.code === 'Enter') && S.phase !== 'playing') {
    down[e.code] = true;
    userSwing = true;
    beginPlaying();
    return;
  }
  if (e.code === 'KeyF') queuedZip = true;
  if (e.code === 'Space') userSwing = true;
  down[e.code] = true;
});
window.addEventListener('keyup', (e) => { down[e.code] = false; });
window.addEventListener('mousedown', (e) => {
  audio.unlock();
  if (e.button === 0) {
    mouse.left = true;
    userSwing = true;
    if (S.phase !== 'playing') beginPlaying();
    else renderer.domElement.requestPointerLock();
  }
  if (e.button === 2) {
    mouse.right = true;
    queuedZip = true;
  }
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.left = false;
  if (e.button === 2) mouse.right = false;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement) {
    mouse.dx += e.movementX;
    mouse.dy += e.movementY;
  }
});
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
window.addEventListener('blur', () => {
  for (const k in down) down[k] = false;
  mouse.left = false;
  mouse.right = false;
});

const spawn = city.spawn;
S.pos.set(spawn.x, spawn.y, spawn.z);
S.prev.copy(S.pos);
S.heading = Math.atan2(spawn.vx, spawn.vz);
S.vel.set(spawn.vx * 0.2, 0, spawn.vz * 0.2);

if (new URLSearchParams(location.search).has('autostart')) beginPlaying();

window.__GAME = {
  get phase() { return S.phase; },
  get pos() { return S.pos; },
  get vel() { return S.vel; },
  get speed() { return S.vel.length(); },
  get swinging() { return S.swinging; },
  get heading() { return S.heading; },
  get time() { return S.time; },
  get score() { return S.score; },
  get steps() { return steps; },
  get grounded() { return S.grounded; },
  get beacon() { return city.beacon; },
  keys: down,
  restart,
};

requestAnimationFrame(frame);
