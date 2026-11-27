import * as THREE from '../../_shared/three.module.js';
import { buildTemple, makeGold, makeSeal, makeTorch, makeLighting, makeEffects } from './world.js';

const canvas = document.querySelector('#world');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch {
  document.querySelector('#fallback').hidden = false;
}
if (renderer) run();

function run() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6b67a);
  scene.fog = new THREE.FogExp2(0x9e6335, .026);
  const camera = new THREE.PerspectiveCamera(58, 1, .045, 55);
  camera.rotation.order = 'YXZ';
  renderer.shadowMap.enabled = true;
  const gl = renderer.getContext();
  const rendererInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const software = rendererInfo && /swiftshader|llvmpipe|software/i.test(gl.getParameter(rendererInfo.UNMASKED_RENDERER_WEBGL));
  renderer.shadowMap.type = software ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.autoClear = false;

  const lighting = makeLighting(scene, renderer);
  if (software) lighting.sun.shadow.mapSize.set(1280, 1280);
  const temple = buildTemple(scene);
  const gold = makeGold(lighting.environment);
  const first = makeSeal(scene, gold, temple.first, .78);
  const second = makeSeal(scene, gold, temple.second, 1);
  const stamp = makeSeal(scene, gold, temple.first, .78, true);
  stamp.root.visible = false;
  const view = new THREE.Scene();
  const viewCamera = new THREE.PerspectiveCamera(58, 1, .02, 6);
  view.add(viewCamera);
  view.add(new THREE.HemisphereLight(0xffead0, 0x6f2916, 1.65));
  const handLight = new THREE.DirectionalLight(0xffd3a1, 1.7);
  handLight.position.set(-1, 2, -1);
  view.add(handLight);
  const torch = makeTorch(view, gold);
  const effects = makeEffects(scene, temple.first, temple.second);
  const sound = makeAudio();

  const objective = document.querySelector('#objective');
  const chapter = document.querySelector('#chapter');
  const ticks = [...document.querySelectorAll('.steps span')];
  const prompt = document.querySelector('#prompt');
  const promptText = prompt.querySelector('span');
  const reticle = document.querySelector('#reticle');
  const notice = document.querySelector('#notice');
  const flash = document.querySelector('#flash');
  const ending = document.querySelector('#ending');
  const replay = document.querySelector('#replay');

  const keys = new Set();
  const bound = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyE', 'KeyR']);
  const position = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const target = new THREE.Vector3();
  const lightPosition = new THREE.Vector3();
  const start = new THREE.Vector3(1.26, 1.66, 5.05);

  let yaw, pitch, stage, pickedAt, openedAt, ended, walkPhase, stepDistance, toastUntil;
  let activeTarget = null;
  let runningTime = 0;
  let lastTime = performance.now();
  let drag = null;

  function resize() {
    const width = innerWidth;
    const height = innerHeight;
    const pixelBudget = software ? 390000 : 1800000;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, software ? .86 : 1.55, Math.sqrt(pixelBudget / (width * height))));
    renderer.setSize(width, height, false);
    camera.aspect = viewCamera.aspect = width / height;
    camera.fov = viewCamera.fov = width / height < 1 ? 66 : 58;
    camera.updateProjectionMatrix();
    viewCamera.updateProjectionMatrix();
  }

  function updateObjective() {
    objective.textContent = ['Take the sun flame', 'Awaken the second seal', 'Enter the inner passage', 'Temple awakened'][stage];
    chapter.textContent = stage === 3 ? 'Journey complete' : `Objective · 0${stage + 1} / 03`;
    ticks.forEach((tick, i) => tick.classList.toggle('done', i < stage));
  }

  function reset() {
    position.copy(start);
    yaw = .32;
    pitch = -.084;
    stage = 0;
    pickedAt = openedAt = -Infinity;
    ended = false;
    walkPhase = stepDistance = toastUntil = 0;
    ending.classList.remove('show');
    ending.setAttribute('aria-hidden', 'true');
    notice.classList.remove('show');
    first.root.visible = true;
    stamp.root.visible = false;
    torch.root.visible = false;
    temple.gate.position.y = 0;
    temple.doorGlow.intensity = 0;
    effects.reset();
    updateObjective();
    renderer.shadowMap.needsUpdate = true;
  }

  function toast(message) {
    notice.textContent = message;
    notice.classList.add('show');
    toastUntil = runningTime + 3.25;
  }

  function aimedAt(point) {
    target.set(point.x - position.x, point.y - camera.position.y, point.z - position.z);
    const distance = target.length();
    const facing = target.dot(forward) / Math.max(distance, .01);
    return position.z > point.z - .12 && distance < 2.34 && facing > (distance < 1.22 ? .4 : .69);
  }

  function updateTarget() {
    camera.getWorldDirection(forward);
    activeTarget = stage === 0 && aimedAt(temple.first) ? 'Take the flame'
      : stage === 1 && aimedAt(temple.second) ? 'Raise the flame to the seal' : null;
    prompt.hidden = !activeTarget;
    reticle.classList.toggle('ready', Boolean(activeTarget));
    if (activeTarget && promptText.textContent !== activeTarget) promptText.textContent = activeTarget;
  }

  function interact() {
    if (ended) return;
    updateTarget();
    if (stage === 0 && activeTarget) {
      stage = 1;
      pickedAt = runningTime;
      first.root.visible = false;
      stamp.root.visible = true;
      torch.root.visible = true;
      effects.ignite(runningTime);
      sound.ignite();
      toast('Carry the flame across the courtyard.');
      updateObjective();
    } else if (stage === 1 && activeTarget) {
      stage = 2;
      openedAt = runningTime;
      effects.awaken(runningTime);
      sound.awaken();
      toast('The inner gate is opening.');
      updateObjective();
    } else if (stage < 2 && !activeTarget) {
      toast(stage === 0 ? 'Approach the bronze sun on the nearest pillar.' : 'Approach the bronze seal across the sunlit floor.');
    }
    updateTarget();
  }

  function blocked(x, z) {
    const r = .23;
    if (x < -5.82 + r || x > 5.82 - r || z > 6.27 - r) return true;
    return temple.obstacles.some(o => {
      if (o.gate && runningTime - openedAt > 2.25) return false;
      const dx = x - THREE.MathUtils.clamp(x, o.x0, o.x1);
      const dz = z - THREE.MathUtils.clamp(z, o.z0, o.z1);
      return dx * dx + dz * dz < r * r;
    });
  }

  function move(dt) {
    if (ended) return 0;
    const turn = Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'));
    const tilt = Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'));
    yaw += turn * dt * 1.74;
    pitch = THREE.MathUtils.clamp(pitch + tilt * dt * 1.24, -1.10, 1.13);
    const front = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const side = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    if (!front && !side) return 0;
    const speed = 2.75 * dt / Math.hypot(front, side);
    const dx = (Math.cos(yaw) * side - Math.sin(yaw) * front) * speed;
    const dz = (-Math.sin(yaw) * side - Math.cos(yaw) * front) * speed;
    const fromX = position.x;
    const fromZ = position.z;
    if (!blocked(position.x + dx, position.z)) position.x += dx;
    if (!blocked(position.x, position.z + dz)) position.z += dz;
    const distance = Math.hypot(position.x - fromX, position.z - fromZ);
    walkPhase += distance * 8.75;
    stepDistance += distance;
    if (stepDistance > .68) {
      stepDistance %= .68;
      sound.step();
    }
    return distance / Math.max(.001, dt * 2.75);
  }

  function finish() {
    stage = 3;
    ended = true;
    keys.clear();
    updateObjective();
    sound.finish();
    ending.classList.add('show');
    ending.setAttribute('aria-hidden', 'false');
  }

  addEventListener('resize', resize);
  addEventListener('blur', () => { keys.clear(); drag = null; });
  addEventListener('keydown', event => {
    if (!bound.has(event.code)) return;
    event.preventDefault();
    sound.resume();
    keys.add(event.code);
    if (!event.repeat && event.code === 'KeyE') interact();
    if (!event.repeat && event.code === 'KeyR' && ended) reset();
  });
  addEventListener('keyup', event => keys.delete(event.code));
  canvas.addEventListener('pointerdown', event => {
    sound.resume();
    drag = { x: event.clientX, y: event.clientY, travel: 0, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId || ended) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.travel += Math.hypot(dx, dy);
    drag.x = event.clientX;
    drag.y = event.clientY;
    yaw -= dx * .004;
    pitch = THREE.MathUtils.clamp(pitch - dy * .004, -1.10, 1.13);
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId && drag.travel < 6 && activeTarget) interact();
    drag = null;
  });
  canvas.addEventListener('pointercancel', () => { drag = null; });
  replay.addEventListener('click', reset);

  resize();
  reset();
  let bob = 0;

  function frame(now) {
    const elapsed = Math.min((now - lastTime) / 1000, .18);
    lastTime = now;
    runningTime += elapsed;

    const subdivisions = Math.max(1, Math.ceil(elapsed / .032));
    let gait = 0;
    for (let i = 0; i < subdivisions; i++) gait += move(elapsed / subdivisions);
    gait /= subdivisions;
    const dt = elapsed;
    bob = THREE.MathUtils.damp(bob, gait, 10, dt);
    camera.position.copy(position);
    camera.position.y += Math.sin(walkPhase) * .024 * bob;
    camera.rotation.set(pitch, yaw, Math.cos(walkPhase * .5) * .008 * bob, 'YXZ');
    updateTarget();
    if (toastUntil && runningTime > toastUntil) {
      notice.classList.remove('show');
      toastUntil = 0;
    }

    const sincePickup = runningTime - pickedAt;
    const sinceAwake = runningTime - openedAt;
    const flameOn = stage > 0;
    sound.flame(flameOn);
    if (flameOn) {
      const lift = THREE.MathUtils.smoothstep(sincePickup, 0, .62);
      const raise = sinceAwake < .82 ? Math.sin(Math.max(0, sinceAwake) / .82 * Math.PI) : 0;
      torch.root.position.set(Math.min(.355, camera.aspect * .33) + Math.sin(walkPhase * .5) * .018 * bob - .11 * raise,
        -.279 - (1 - lift) * .5 + Math.cos(walkPhase) * .018 * bob + .075 * raise, -.82 - .13 * raise);
      torch.root.rotation.set(Math.sin(runningTime * 1.65) * .025, -.10 - raise * .2, -.075 + Math.sin(walkPhase * .5) * .065 * bob);
      torch.animate(runningTime, bob);
      lightPosition.set(torch.root.position.x, torch.root.position.y + .23, torch.root.position.z);
      camera.localToWorld(lightPosition);
      const igniteFade = 1 - THREE.MathUtils.smoothstep(sincePickup, 0, .65);
      effects.torch.position.copy(lightPosition);
      if (igniteFade > 0) {
        target.copy(temple.first);
        target.z += .4;
        effects.torch.position.lerp(target, igniteFade);
      }
      effects.torch.intensity = 12 * igniteFade * igniteFade + (6.8 + Math.sin(runningTime * 15) * 1.75 + Math.sin(runningTime * 27.4) * .9) * lift;
    }

    if (stage >= 2) {
      const bloom = THREE.MathUtils.smoothstep(sinceAwake, .18, 1.42);
      const relax = THREE.MathUtils.smoothstep(sinceAwake, 2.8, 4.25);
      second.animate(bloom, relax, runningTime);
      const gateRatio = THREE.MathUtils.smoothstep(sinceAwake, .65, 3.03);
      const gateHeight = gateRatio * 2.8;
      if (temple.gate.position.y !== gateHeight) {
        temple.gate.position.y = gateHeight;
        renderer.shadowMap.needsUpdate = true;
      }
      temple.doorGlow.intensity = gateRatio * 7;
      flash.style.opacity = String(sinceAwake < 1.45 ? .34 * Math.pow(Math.sin(Math.PI * sinceAwake / 1.45), 3) : 0);
      if (!ended && position.z < -7.42 && position.x > .6 && position.x < 2.8) finish();
    } else {
      second.animate(0, 0, runningTime);
      flash.style.opacity = '0';
    }

    effects.update(runningTime, stage);
    renderer.clear();
    renderer.render(scene, camera);
    if (flameOn) {
      renderer.clearDepth();
      renderer.render(view, viewCamera);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function makeAudio() {
  let context, master, crackle, sample;
  function resume() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    context = new Audio();
    master = context.createGain();
    master.gain.value = .33;
    master.connect(context.destination);
    sample = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
    const data = sample.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise(110, .17, 0, true);
    crackle = noise(950, 0, 0, true);
    context.resume().catch(() => {});
  }

  function noise(freq, volume, length, loop = false, delay = 0, type = 'lowpass') {
    const at = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = sample;
    source.loop = loop;
    filter.type = type;
    filter.frequency.value = freq;
    gain.gain.setValueAtTime(loop ? volume : .001, at);
    if (!loop) {
      gain.gain.exponentialRampToValueAtTime(volume, at + .025);
      gain.gain.exponentialRampToValueAtTime(.001, at + length);
    }
    source.connect(filter).connect(gain).connect(master);
    source.start(at, Math.random() * .7);
    if (!loop) source.stop(at + length + .03);
    return gain;
  }

  function tone(freq, delay, length, volume, type = 'sine', end = freq) {
    const at = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, at);
    oscillator.frequency.exponentialRampToValueAtTime(end, at + length);
    envelope.gain.setValueAtTime(.001, at);
    envelope.gain.exponentialRampToValueAtTime(volume, at + .055);
    envelope.gain.exponentialRampToValueAtTime(.001, at + length);
    oscillator.connect(envelope).connect(master);
    oscillator.start(at);
    oscillator.stop(at + length + .02);
  }
  let flameState = false;
  return {
    resume,
    flame(on) {
      if (crackle && flameState !== on) {
        flameState = on;
        crackle.gain.setTargetAtTime(on ? .064 : 0, context.currentTime, .12);
      }
    },
    step() {
      if (!context) return;
      noise(240 + Math.random() * 130, .28, .16);
      noise(1160, .1, .09, false, .01, 'bandpass');
    },
    ignite() {
      if (!context) return;
      noise(660, .6, .62);
      tone(293, .05, .62, .23, 'sine', 438);
      tone(622, .11, 1.1, .13);
    },
    awaken() {
      if (!context) return;
      noise(205, .67, 2.65, false, .55);
      tone(65, .34, 2.7, .27, 'triangle', 43);
      [147, 220, 294, 370, 440, 587].forEach((f, i) => tone(f, i * .15, 1.85, .105));
      noise(1750, .31, 1.35, false, .14, 'bandpass');
    },
    finish() {
      if (!context) return;
      [220, 330, 440, 554, 659].forEach((f, i) => tone(f, i * .16, 1.75, .13));
    }
  };
}
