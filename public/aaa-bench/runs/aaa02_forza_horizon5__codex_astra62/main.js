import * as T from '../../_shared/three.module.js';
import { V, shadowTex } from './art.js';
import { place, road, seed, clamp, lerp, LENGTH, gates } from './track.js';
import { createWorld, barrierLimit } from './world.js';
import { createCar } from './car.js';
import { Race, STEP, rpmOf } from './race.js';
import { MotorAudio } from './audio.js';

const $ = (id) => document.getElementById(id),
  canvas = $('view'),
  scene = new T.Scene();
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
const camera = new T.PerspectiveCamera(48, 1, 0.18, 2250),
  world = createWorld(scene, renderer),
  race = new Race(barrierLimit),
  audio = new MotorAudio();
const player = createCar({ hero: true });
const opponents = [0x1b5b69, 0xaf3a2d, 0x303a4f, 0xbdbbb1, 0xb1832f].map((color, i) =>
  createCar({ color, number: i + 11 }),
);
const allCars = [player, ...opponents],
  shadowMap = shadowTex();
for (const c of allCars) {
  scene.add(c.root);
  const s = new T.Mesh(
    new T.PlaneGeometry(3.25, 5.84),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  s.rotation.x = -Math.PI / 2;
  s.position.set(0, 0.034, 0);
  s.renderOrder = 1;
  c.root.add(s);
  const cast = new T.Mesh(
    new T.PlaneGeometry(3.6, 6.15),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.56,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  cast.rotation.x = -Math.PI / 2;
  cast.position.set(0.65, 0.029, 0.34);
  c.root.add(cast);
}
let frameW = 0,
  frameH = 0,
  paused = false,
  acc = 0,
  prevTime = performance.now(),
  toastEnd = 0,
  visualClock = 0,
  gearFlash = 0,
  camHeading = road(0).a,
  camInit = true;
let lastBest = null;
try {
  lastBest = JSON.parse(localStorage.getItem('solstice.sprint.best.v1') || 'null');
} catch {}
let idleRendered = false,
  detail = 1,
  slowFrames = 0,
  fastFrames = 0;
let isMute = false;
try {
  isMute = localStorage.getItem('solstice.sprint.mute') === '1';
} catch {}
audio.setMuted(isMute);
const keys = new Set(),
  touch = new Set();
let mouseDown = false,
  mouseAnchor = 0,
  mouseSteer = 0;
function unlock() {
  audio.unlock().catch(() => {});
}
function clearControls() {
  keys.clear();
  touch.clear();
  mouseDown = false;
  mouseSteer = 0;
}
function getInput() {
  return {
    throttle: keys.has('KeyW') || keys.has('ArrowUp') || mouseDown || touch.has('throttle'),
    brake: keys.has('KeyS') || keys.has('ArrowDown') || touch.has('brake'),
    handbrake: keys.has('Space'),
    steer: clamp(
      +(keys.has('KeyD') || keys.has('ArrowRight') || touch.has('right')) -
        +(keys.has('KeyA') || keys.has('ArrowLeft') || touch.has('left')) +
        mouseSteer,
      -1,
      1,
    ),
  };
}
function tell(msg, life = 1.4) {
  $('notice').textContent = msg;
  $('notice').classList.add('visible');
  toastEnd = visualClock + life;
}
function fmt(t) {
  const m = Math.floor(t / 60),
    s = Math.floor(t % 60),
    ms = Math.floor((t % 1) * 1000 + 0.00001);
  return (
    String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(ms).padStart(3, '0')
  );
}
function restart() {
  detail = 1;
  slowFrames = fastFrames = 0;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  particles.resize();
  idleRendered = false;
  race.reset();
  clearControls();
  paused = false;
  camInit = true;
  acc = 0;
  gearFlash = 0;
  particles.reset();
  $('modal').hidden = true;
  $('notice').classList.remove('visible');
  $('launch').style.opacity = '1';
  prevTime = performance.now();
  paint(1, 0);
}
function line(name, value) {
  return '<div class="line"><span>' + name + '</span><b>' + value + '</b></div>';
}
function pause() {
  if (!['ready', 'racing'].includes(race.state)) return;
  if (paused) {
    paused = false;
    $('modal').hidden = true;
    prevTime = performance.now();
    acc = 0;
    return;
  }
  paused = true;
  clearControls();
  $('modal').hidden = false;
  $('primary').focus({ preventScroll: true });
  $('panel-title').textContent = 'Race paused';
  $('panel-sub').textContent = 'Finish in the top three at Costa del Sol.';
  $('panel-body').innerHTML =
    line('Throttle / brake', 'W / S or ↑ / ↓') +
    line('Steer / handbrake', 'A / D or ← / →  ·  Space') +
    line('Mouse driving', 'Hold and drag to steer') +
    line('Sound / restart', 'M  /  R');
  $('primary').innerHTML = 'Resume race <span>↗</span>';
  $('secondary').textContent = 'Restart sprint';
  $('best').textContent = 'P or Esc to resume';
  audio.update(0, 0, false, 0, 0, true);
}
function finish() {
  const won = race.state === 'won';
  clearControls();
  $('modal').hidden = false;
  $('primary').focus({ preventScroll: true });
  $('panel-title').textContent = won
    ? race.rank === 1
      ? 'Race winner'
      : 'Podium finish'
    : race.state === 'timeout'
      ? 'Time expired'
      : 'Race complete';
  $('panel-sub').textContent = won
    ? 'Podium secured at Costa del Sol.'
    : 'The podium goes to the first three finishers.';
  $('panel-body').innerHTML =
    line('Final position', race.rank + ' / 6') +
    line('Race time', fmt(race.elapsed)) +
    line('Checkpoints', race.next + ' / ' + gates.length);
  $('primary').innerHTML = 'Race again <span>↗</span>';
  $('secondary').textContent = isMute ? 'Enable sound' : 'Mute sound';
  if (
    race.state !== 'timeout' &&
    (!lastBest ||
      race.rank < lastBest.rank ||
      (race.rank === lastBest.rank && race.elapsed < lastBest.time))
  ) {
    lastBest = { rank: race.rank, time: race.elapsed };
    try {
      localStorage.setItem('solstice.sprint.best.v1', JSON.stringify(lastBest));
    } catch {}
  }
  $('best').textContent = lastBest
    ? 'Personal best  ·  P' + lastBest.rank + '   ' + fmt(lastBest.time)
    : 'R to restart';
}
function mute() {
  isMute = !isMute;
  audio.setMuted(isMute);
  try {
    localStorage.setItem('solstice.sprint.mute', +isMute + '');
  } catch {}
  if ($('modal').hidden) tell(isMute ? 'Sound off' : 'Sound on', 0.8);
  else if (!paused) $('secondary').textContent = isMute ? 'Enable sound' : 'Mute sound';
}
$('primary').onclick = () => {
  unlock();
  if (paused) pause();
  else restart();
};
$('secondary').onclick = () => {
  if (paused) restart();
  else mute();
};
$('help').onclick = pause;
const controlCodes = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'KeyR',
  'KeyP',
  'Escape',
  'KeyM',
  'Enter',
];
addEventListener('keydown', (e) => {
  if (!controlCodes.includes(e.code)) return;
  if (e.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code)) return;
  e.preventDefault();
  unlock();
  if (!e.repeat) {
    if (e.code === 'KeyR') {
      restart();
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      pause();
      return;
    }
    if (e.code === 'KeyM') {
      mute();
      return;
    }
    if (e.code === 'Enter') {
      if (paused) pause();
      else if (!['racing', 'ready'].includes(race.state)) restart();
      else race.start();
      return;
    }
  }
  if (!paused) keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  clearControls();
  if (race.state === 'racing' && !paused) pause();
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.pointerType === 'touch') return;
  unlock();
  canvas.setPointerCapture(e.pointerId);
  mouseDown = true;
  mouseAnchor = e.clientX;
  mouseSteer = 0;
});
canvas.addEventListener('pointermove', (e) => {
  if (mouseDown) mouseSteer = clamp((e.clientX - mouseAnchor) / Math.max(60, frameW * 0.11), -1, 1);
});
canvas.addEventListener('lostpointercapture', () => {
  mouseDown = false;
  mouseSteer = 0;
});
canvas.addEventListener('pointerup', () => {
  mouseDown = false;
  mouseSteer = 0;
});
for (const btn of document.querySelectorAll('[data-input]')) {
  const name = btn.dataset.input;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    unlock();
    btn.setPointerCapture(e.pointerId);
    touch.add(name);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    btn.addEventListener(event, () => touch.delete(name));
}
function fxPool() {
  const r = seed(937),
    N = 96,
    states = Array.from({ length: N }, () => ({ life: 0 })),
    pos = new Float32Array(N * 3),
    size = new Float32Array(N),
    alpha = new Float32Array(N),
    colors = new Float32Array(N * 3);
  let cursor = 0;
  const g = new T.BufferGeometry();
  for (const [k, a, n] of [
    ['position', pos, 3],
    ['psize', size, 1],
    ['opacity', alpha, 1],
    ['tint', colors, 3],
  ])
    g.setAttribute(k, new T.BufferAttribute(a, n).setUsage(T.DynamicDrawUsage));
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { viewport: { value: 720 } },
    vertexShader:
      'attribute float psize; attribute float opacity; attribute vec3 tint; varying float vA; varying vec3 vC; uniform float viewport; void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(psize*viewport/max(.3,-mv.z),1.,100.);vA=opacity;vC=tint;}',
    fragmentShader:
      'varying float vA; varying vec3 vC; void main(){vec2 p=gl_PointCoord-.5;float d=dot(p,p)*4.;if(d>1.||vA<.001)discard;float n=sin(p.x*18.+sin(p.y*19.))*sin(p.y*16.);gl_FragColor=vec4(vC,vA*(1.-smoothstep(.02,1.,d+.035*n)));}',
  });
  const pts = new T.Points(g, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  scene.add(pts);
  function emit(s, d, kind) {
    const i = cursor++ % N,
      p = place(s, d, 0.24),
      e = states[i];
    e.life = e.max = kind === 'flash' ? 0.12 : 0.65 + r() * 0.4;
    e.x = p.x;
    e.y = p.y;
    e.z = p.z;
    e.vx = (r() - 0.5) * 1.5;
    e.vy = kind === 'flash' ? 0 : 0.4 + r() * 0.7;
    e.vz = (r() - 0.5) * 1.2;
    e.base = kind === 'flash' ? 0.13 : 0.15 + r() * 0.3;
    e.grow = kind === 'flash' ? 0 : 1.25;
    e.a = kind === 'flash' ? 0.92 : kind === 'smoke' ? 0.28 : 0.54;
    const c =
      kind === 'flash' ? [0.61, 0.43, 1] : kind === 'smoke' ? [0.76, 0.78, 0.8] : [0.76, 0.655, 0.48];
    colors.set(c, i * 3);
  }
  return {
    resize() {
      mat.uniforms.viewport.value = frameH * renderer.getPixelRatio();
    },
    event(e, p) {
      if (e === 'shift') for (let d of [-0.76, 0.76]) emit(p.s - 2.46, p.d + d, 'flash');
      if (e === 'bump') for (let j = 0; j < 7; j++) emit(p.s - 1, p.d + (r() - 0.5) * 1.5, 'smoke');
    },
    reset() {
      states.forEach((e) => (e.life = 0));
      alpha.fill(0);
      g.attributes.opacity.needsUpdate = true;
    },
    step(dt) {
      let p = race.car;
      if (p.v > 5 && (race.surface > 0.1 || race.slip > 0.66) && r() < 0.8) {
        for (let d of [-0.86, 0.86]) emit(p.s - 1.39, p.d + d, race.surface > 0.1 ? 'dust' : 'smoke');
      }
      for (const c of race.rivals) {
        if (c.s - p.s > -6 && c.s - p.s < 55 && c.brake && r() < 0.032)
          emit(c.s - 1.45, c.d + (r() > 0.5 ? 0.9 : -0.9), 'smoke');
      }
      for (let i = 0; i < N; i++) {
        const e = states[i];
        if (e.life <= 0) {
          alpha[i] = 0;
          continue;
        }
        e.life -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        const age = e.max - e.life;
        pos.set([e.x, e.y, e.z], i * 3);
        size[i] = e.base + age * e.grow;
        alpha[i] = Math.max(0, e.life / e.max) * e.a;
      }
      for (const a of Object.values(g.attributes)) a.needsUpdate = true;
    },
  };
}
const particles = fxPool();
const map = $('map'),
  ctx = map.getContext('2d');
const mapW = 450,
  mapH = 270;
function minimap(s, d, heading) {
  const point = place(s, d),
    scale = 1.64,
    ox = mapW * 0.49,
    oy = mapH * 0.76;
  const transform = (x, z) => {
    let dx = x - point.x,
      dz = z - point.z;
    return [
      ox + (dx * Math.cos(heading) + dz * Math.sin(heading)) * scale,
      oy + (-dx * Math.sin(heading) + dz * Math.cos(heading)) * scale,
    ];
  };
  const xy = (m, n = 0) => {
    let v = place(m, n);
    return transform(v.x, v.z);
  };
  ctx.clearRect(0, 0, mapW, mapH);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 4, mapW, mapH - 6, 6);
  ctx.clip();
  const fade = ctx.createRadialGradient(ox, oy, 4, ox, oy, 248);
  fade.addColorStop(0, 'rgba(16,28,30,.60)');
  fade.addColorStop(0.65, 'rgba(22,35,34,.38)');
  fade.addColorStop(1, 'rgba(27,39,34,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, mapW, mapH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let n = 0; n < 5; n++) {
    ctx.strokeStyle = 'rgba(231,226,201,.19)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let m = s - 120, i = 0; m < s + 270; m += 5, i++) {
      let lane = (n - 2) * 44 + 16 * Math.sin(m * 0.021 + n * 1.8) + 7 * Math.sin(m * 0.048 - n);
      if (Math.abs(lane) < 15) lane += 20;
      const [x, y] = xy(m, lane);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const route = new Path2D();
  for (let m = s - 90, i = 0; m <= Math.min(LENGTH + 1, s + 248); m += 3, i++) {
    let [x, y] = xy(m);
    i ? route.lineTo(x, y) : route.moveTo(x, y);
  }
  ctx.strokeStyle = 'rgba(21,31,31,.91)';
  ctx.lineWidth = 14;
  ctx.stroke(route);
  ctx.strokeStyle = '#eeeade';
  ctx.lineWidth = 8;
  ctx.stroke(route);
  ctx.strokeStyle = '#ffbe46';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  for (let m = s, i = 0; m <= Math.min(LENGTH + 1, s + 248); m += 3, i++) {
    let [x, y] = xy(m);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  if (race.next < gates.length) {
    let [x, y] = xy(gates[race.next]);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.7854);
    ctx.fillStyle = '#efb845';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = '#222e30';
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  for (const c of race.rivals) {
    let [x, y] = xy(c.s, c.d);
    ctx.beginPath();
    ctx.arc(x, y, 4.1, 0, 2 * Math.PI);
    ctx.strokeStyle = '#152329';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#f6f4ec';
    ctx.fill();
    ctx.stroke();
  }
  ctx.translate(ox, oy);
  ctx.rotate(race.car.yaw);
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(9, 9);
  ctx.lineTo(0, 5);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.fillStyle = '#fff7db';
  ctx.strokeStyle = '#323028';
  ctx.lineWidth = 3.8;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
const cameraPosition = V(0, 0, 0),
  lookAt = V(0, 0, 0);
function pose(c, model, alpha, hero = false) {
  const s = lerp(c.oldS, c.s, alpha),
    d = lerp(c.oldD, c.d, alpha),
    yaw = lerp(c.oldYaw, c.yaw, alpha),
    track = road(s);
  model.root.position.copy(place(s, d, 0.026));
  model.root.rotation.order = 'YXZ';
  model.root.rotation.y = -track.a - yaw;
  model.root.rotation.x = Math.atan2(road(s + 1).y - road(s - 1).y, 2);
  model.update(
    c.v,
    c.steer,
    c.brake,
    lerp(c.oldSpin, c.spin, alpha),
    hero ? clamp(c.lat * 0.0045, -0.045, 0.045) : c.lat * 0.004,
  );
  return { s, d, yaw, track };
}
function paint(alpha, dt) {
  const p = race.car,
    { s, d, yaw, track } = pose(p, player, alpha, true);
  for (let i = 0; i < opponents.length; i++) {
    const c = race.rivals[i],
      model = opponents[i];
    model.root.visible = c.s > s - 16 && c.s < s + 260;
    if (model.root.visible) pose(c, model, alpha);
  }
  const gridAngle = race.state === 'ready' ? 0.105 : 0.105 * Math.exp(-race.elapsed * 1.65);
  const heading = track.a + yaw * 0.43 + gridAngle;
  const smoothing = 1 - Math.exp(-Math.min(dt, 0.22) * 10);
  if (camInit) camHeading = heading;
  else camHeading = clamp(lerp(camHeading, heading, smoothing), heading - 0.21, heading + 0.21);
  const fl = clamp(p.v / 61, 0, 1),
    distance = 6.14 + 0.38 * fl + (frameW / frameH < 1.15 ? 1.32 : 0),
    height = 2.13 + 0.24 * fl;
  const pos = player.root.position,
    shake =
      (race.impact > 0 ? 0.031 * race.impact * Math.sin(race.ticks * 2.61) : 0) +
      race.surface * Math.sin(s * 2.1) * 0.023;
  cameraPosition.set(
    pos.x - Math.sin(camHeading) * distance,
    pos.y + height + shake,
    pos.z + Math.cos(camHeading) * distance,
  );
  lookAt.set(
    pos.x + Math.sin(track.a + yaw * 0.28 + gridAngle * 1.4) * 13.4,
    pos.y - 0.86 + (road(s + 14).y - track.y) * 0.68,
    pos.z - Math.cos(track.a + yaw * 0.28 + gridAngle * 1.4) * 13.4,
  );
  camera.position.copy(cameraPosition);
  camera.lookAt(lookAt);
  camera.rotateZ(-clamp(p.lat * 0.00095, -0.013, 0.013));
  camInit = false;
  const fov = 48 + fl * 4;
  if (Math.abs(camera.fov - fov) > 0.015) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  world.follow(pos, s, detail);
  $('pos').textContent = race.rank;
  $('time').textContent = fmt(race.elapsed);
  const percent = Math.min(100, Math.floor((s / LENGTH) * 100));
  $('percent').textContent = percent + '%';
  $('trackfill').style.width = percent + '%';
  $('speed').textContent = String(Math.round(p.v * 3.6)).padStart(3, '0');
  $('gear').textContent = p.v < 0.1 ? 'N' : race.gear;
  $('rpm').style.width = rpmOf(p.v) * 100 + '%';
  $('rpm').style.background =
    gearFlash > visualClock ? '#fff3b0' : rpmOf(p.v) > 0.9 ? '#ff7252' : 'var(--gold)';
  $('cp').innerHTML = String(Math.min(gates.length, race.next + 1)).padStart(2, '0') + ' <em>/ 10</em>';
  const next = gates[race.next],
    mark = $('waypoint');
  if (next) {
    const dist = Math.max(0, next - s),
      v = place(next, 0, 4.5).project(camera);
    const visible = v.z > 0 && v.z < 1 && Math.abs(v.x) < 0.86 && v.y < 0.64 && dist > 9;
    mark.style.visibility = visible ? 'visible' : 'hidden';
    if (visible) {
      mark.style.left = 50 + v.x * 50 + '%';
      mark.style.top = 50 - v.y * 50 + '%';
      $('waydist').innerHTML = Math.ceil(dist) + ' <small>M</small>';
      $('waylabel').textContent = next === LENGTH ? 'FINISH' : 'CHECKPOINT';
    }
  } else mark.style.visibility = 'hidden';
  minimap(s, d, camHeading);
  if (visualClock > toastEnd) $('notice').classList.remove('visible');
  renderer.render(scene, camera);
  scene.userData.dirty = false;
  idleRendered = race.state === 'ready' || paused || !['ready', 'racing'].includes(race.state);
}
function resize() {
  idleRendered = false;
  frameW = innerWidth;
  frameH = innerHeight;
  renderer.setSize(frameW, frameH, false);
  camera.aspect = frameW / frameH;
  camera.updateProjectionMatrix();
  particles.resize();
}
addEventListener('resize', resize);
resize();
function tick(input) {
  race.advance(STEP, input);
  if (race.state === 'racing') particles.step(STEP);
  for (const event of race.events) {
    audio.play(event);
    particles.event(event, race.car);
    if (event === 'start') $('launch').style.opacity = '0';
    else if (event === 'gate') tell('Checkpoint cleared', 0.78);
    else if (event === 'pass') tell('Overtake  +1', 0.9);
    else if (event === 'miss') tell('Missed gate · Rejoin', 1.2);
    else if (event === 'shift') gearFlash = visualClock + 0.17;
    else if (event === 'finish') finish();
  }
  race.events.length = 0;
}
function adjustResolution(dt) {
  if (race.state !== 'racing' || paused) return;
  slowFrames = dt > 0.055 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
  fastFrames = dt < 0.02 ? fastFrames + 1 : 0;
  let next = detail;
  if (slowFrames >= 5) {
    next = Math.max(0.67, detail - 0.11);
    slowFrames = 0;
  }
  if (fastFrames >= 160) {
    next = Math.min(1, detail + 0.07);
    fastFrames = 0;
  }
  if (next !== detail) {
    detail = next;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65) * detail);
    particles.resize();
  }
}
function loop(now) {
  const delta = (now - prevTime) / 1000;
  adjustResolution(delta);
  const elapsed = Math.min(0.22, Math.max(0, delta));
  prevTime = now;
  visualClock += elapsed;
  const input = getInput();
  if (!paused) {
    acc += elapsed;
    while (acc >= STEP) {
      tick(input);
      acc -= STEP;
    }
  }
  const p = race.car;
  audio.update(
    p.v,
    rpmOf(p.v),
    input.throttle,
    race.slip,
    race.surface,
    paused || !['ready', 'racing'].includes(race.state),
  );
  if (!idleRendered || scene.userData.dirty || (race.state === 'racing' && !paused))
    paint(paused ? 1 : acc / STEP, elapsed);
  requestAnimationFrame(loop);
}
if (new URLSearchParams(location.search).has('autostart')) race.start();
paint(1, 0);
requestAnimationFrame(loop);
