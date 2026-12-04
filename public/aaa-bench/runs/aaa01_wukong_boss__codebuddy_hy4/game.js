// =====================================================================
//  STONE WARDEN — a third-person staff duel in a misty forest.
//  Deterministic fixed-timestep (1/60) simulation, decoupled from render.
// =====================================================================
import * as THREE from '../../_shared/three.module.js';
import { makeTextures } from './textures.js';
import { buildMaterials, buildHero, buildBoss, buildArena, buildLightShafts } from './models.js';
import { Particles, FlashPool, SpeedLines } from './vfx.js';
import { Audio } from './audio.js';

const STEP = 1 / 60;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (a, b, d) => a < b ? Math.min(b, a + d) : Math.max(b, a - d);
function turnTo(cur, target, maxStep) {
  let d = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return cur + clamp(d, -maxStep, maxStep);
}
function kf(u, keys) {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (u <= keys[i][0]) {
      const t = (u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0] || 1);
      return lerp(keys[i - 1][1], keys[i][1], t);
    }
  }
  return keys[keys.length - 1][1];
}
const ease = t => t * t * (3 - 2 * t);

const HERO_ATK = {
  light1: { dur: 0.42, hit: 0.15, dmg: 20, reach: 3.0, knock: 2.4, stamina: 12, focus: 0.34 },
  light2: { dur: 0.38, hit: 0.13, dmg: 23, reach: 3.0, knock: 2.6, stamina: 12, focus: 0.34 },
  light3: { dur: 0.58, hit: 0.26, dmg: 34, reach: 3.3, knock: 5.5, stamina: 16, focus: 0.5 },
  heavy:  { dur: 0.80, hit: 0.46, dmg: 58, reach: 3.5, knock: 7.5, stamina: 30, focus: 1.0 },
};
const BOSS_ATK = {
  slam:   { wind: 1.05, dur: 0.62, radius: 4.3, dmg: 24, label: 'GROUND SLAM' },
  swipe:  { wind: 0.85, dur: 0.55, radius: 4.9, dmg: 19, label: 'SWEEPING CLAW' },
  charge: { wind: 0.95, dur: 0.72, radius: 2.8, dmg: 27, label: 'STONE CHARGE' },
};

function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

class Game {
  constructor() {
    this.canvas = document.getElementById('gl');
    this.setupRenderer();
    this.T = makeTextures();
    this.M = buildMaterials(this.T);
    this.rand = mulberry(9182734);
    this.setupScene();
    this.buildWorld();
    this.buildEntities();
    this.vfx = new Particles(this.scene, this.T, 1100);
    this.flash = new FlashPool(this.scene, this.T);
    this.speed = new SpeedLines(this.scene);
    this.audio = new Audio();
    this.cacheHUD();
    this.bindInput();
    this.started = false; this.over = false;
    this.reset();
    const autostart = new URLSearchParams(location.search).has('autostart');
    if (autostart) this.start(true); else this.showTitle();
    this.last = null; // set from the first rAF timestamp (never from performance.now — they can diverge)
    this.acc = 0;
    this.raf = this.raf.bind(this);
    requestAnimationFrame(this.raf);
    window.__game = this;
  }

  setupRenderer() {
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setSize(window.innerWidth, window.innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.06;
    this.renderer = r;
  }

  setupScene() {
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x5a6659, 0.024);
    this.scene = scene;
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(160, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        vertexShader: `varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vP; void main(){
          float h=normalize(vP).y;
          vec3 bot=vec3(0.09,0.11,0.09), mid=vec3(0.32,0.37,0.32), top=vec3(0.62,0.66,0.6);
          vec3 c=mix(bot,mid,smoothstep(-0.35,0.2,h));
          c=mix(c,top,smoothstep(0.1,0.8,h));
          gl_FragColor=vec4(c,1.0);
        }`,
      })
    );
    sky.frustumCulled = false; scene.add(sky);

    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.1, 400);
    this.camera.position.set(0, 4, 16);

    scene.add(new THREE.AmbientLight(0x59634f, 0.32));
    scene.add(new THREE.HemisphereLight(0xaeb9a4, 0x1a1d15, 0.55));
    const sun = new THREE.DirectionalLight(0xffeccb, 2.0);
    sun.position.set(-9, 17, -15); sun.target.position.set(0, 0, -2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 70;
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target); this.sun = sun;
    const rim = new THREE.DirectionalLight(0xffd9a0, 1.5);
    rim.position.set(6, 9, -20); rim.target.position.set(0, 2, 0);
    scene.add(rim, rim.target);
    const fill = new THREE.DirectionalLight(0x8a9aa6, 0.28);
    fill.position.set(2, 6, 18); scene.add(fill);
    this.enrageLight = new THREE.PointLight(0xff6a1e, 0, 20, 2);
    this.enrageLight.position.set(0, 2.5, -3); scene.add(this.enrageLight);
  }

  buildWorld() {
    const T = this.T, M = this.M, scene = this.scene;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xffefc8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
    halo.position.set(-7, 11, -26); halo.scale.set(34, 34, 1); scene.add(halo); this.halo = halo;
    const halo2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xfff6dc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 }));
    halo2.position.set(-7, 10.5, -25); halo2.scale.set(12, 12, 1); scene.add(halo2);

    buildArena(T, M, scene, this.rand);
    this.shafts = buildLightShafts(T, scene);

    this.danger = new THREE.Mesh(new THREE.CircleGeometry(1, 48),
      new THREE.MeshBasicMaterial({ color: 0xff3916, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.danger.rotation.x = -Math.PI / 2; this.danger.position.y = 0.07; this.danger.scale.setScalar(0.01);
    scene.add(this.danger);
    this.dangerRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.dangerRing.rotation.x = -Math.PI / 2; this.dangerRing.position.y = 0.08;
    scene.add(this.dangerRing);
  }

  buildEntities() {
    const T = this.T, M = this.M, scene = this.scene;
    const hero = buildHero(M); scene.add(hero.root); this.heroModel = hero;
    const boss = buildBoss(M); scene.add(boss.root); this.bossModel = boss;

    const blobMat = new THREE.MeshBasicMaterial({ map: T.soft, color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false });
    this.heroBlob = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.3), blobMat);
    this.heroBlob.rotation.x = -Math.PI / 2; this.heroBlob.position.y = 0.04; scene.add(this.heroBlob);
    this.bossBlob = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.6), blobMat.clone());
    this.bossBlob.rotation.x = -Math.PI / 2; this.bossBlob.position.y = 0.045; scene.add(this.bossBlob);

    this.reticle = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.reticle, transparent: true, depthWrite: false, depthTest: false, opacity: 0.9 }));
    this.reticle.scale.set(1.1, 1.1, 1); this.reticle.renderOrder = 10;
    scene.add(this.reticle);
  }

  cacheHUD() {
    const $ = id => document.getElementById(id);
    this.hud = {
      bossFill: $('bossFill'), bossBar: $('bossBar'), bossName: $('bossName'),
      hpFill: $('hpFill'), stamFill: $('stamFill'), focusDots: $('focusDots'),
      combo: $('combo'), warn: $('warn'), vignette: $('dmgv'), phase: $('phase'),
      title: $('title'), end: $('end'), endTitle: $('endTitle'), endSub: $('endSub'),
      white: $('white'), numeric: $('numeric'),
    };
  }

  bindInput() {
    this.keys = {};
    this.press = {};
    this.mouseDX = 0; this.dragActive = false; this.lastMX = 0;
    const kd = e => {
      const k = e.key.toLowerCase();
      if (!this.keys[k]) this.press[k] = true;
      this.keys[k] = true;
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
      if (k === 'r') this.reset();
      if (!this.started && (k === 'enter' || k === ' ')) this.start(false);
      else if (this.over && (k === 'enter' || k === ' ')) this.reset();
      this.audio.init();
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    window.addEventListener('blur', () => { this.keys = {}; });
    const cv = this.canvas;
    cv.addEventListener('contextmenu', e => e.preventDefault());
    cv.addEventListener('mousedown', e => {
      this.audio.init();
      if (!this.started) { this.start(false); return; }
      if (e.button === 0) { this.press.light = true; this.dragActive = true; this.lastMX = e.clientX; }
      if (e.button === 2) { this.press.heavy = true; this.dragActive = true; this.lastMX = e.clientX; }
    });
    window.addEventListener('mouseup', () => { this.dragActive = false; });
    window.addEventListener('mousemove', e => {
      if (document.pointerLockElement) this.mouseDX += e.movementX;
      else if (this.dragActive) { this.mouseDX += (e.clientX - this.lastMX); this.lastMX = e.clientX; }
    });
    cv.addEventListener('wheel', e => { this.camDist = clamp(this.camDist + e.deltaY * 0.008, 6, 12); e.preventDefault(); }, { passive: false });
    this.hud.title.addEventListener('click', () => { this.audio.init(); this.start(false); });
    this.hud.end.addEventListener('click', () => { this.audio.init(); this.reset(); });
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  showTitle() {
    this.started = false; this.over = false;
    this.hud.title.classList.remove('hidden');
    this.hud.end.classList.add('hidden');
  }
  start(auto) {
    this.started = true; this.over = false;
    this.hud.title.classList.add('hidden');
    this.hud.end.classList.add('hidden');
    // Web Audio must be unlocked by a real gesture — never create the context at load time.
    // Key/mouse handlers call audio.init(); autostart simply enters gameplay silently.
    if (!auto) { this.audio.init(); this.audio.sparkle(); }
  }

  reset() {
    // A restart must re-enter the playable loop — win()/lose() set over=true,
    // which otherwise freezes update() in the game-over branch forever.
    this.over = false;
    this.hero = {
      pos: new THREE.Vector3(0, 0, 8.5), vel: new THREE.Vector3(),
      facing: Math.PI, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100,
      focus: 0, state: 'idle', t: 0, combo: 0, comboTimer: 0, queued: false,
      atk: null, hitDone: false, invuln: 0, hurtCd: 0, dodgeDir: new THREE.Vector3(),
      dead: false, runPhase: 0, charged: false,
    };
    this.boss = {
      pos: new THREE.Vector3(0, 0, -3), facing: 0, hp: 520, maxHp: 520,
      state: 'idle', t: 0, atk: null, hitDone: false, enraged: false,
      staggerMeter: 0, dead: false, chargeTarget: new THREE.Vector3(), walkPhase: 0,
      corePulse: 0, attackCount: 0, idleTimer: 1.2,
    };
    // Deterministic simulation: reseed the gameplay RNG on every reset so a
    // given input sequence always produces an identical run (fixed-timestep).
    this.rand = mulberry(9182734);
    this.camYaw = 0; this.camDist = 7.6;
    this._camYawSmoothed = undefined; // camera-yaw smoothing must not leak between runs
    this.mouseDX = 0;
    this.camera.fov = 56; this.camera.updateProjectionMatrix();
    this.camPos = new THREE.Vector3(0, 4, 17);
    this.camLook = new THREE.Vector3(0, 2, 0);
    this.lockOn = true;
    this.shake = 0; this.hitStop = 0; this.whiteFlash = 0; this.dmgFlash = 0;
    this.time = 0;
    this.bossModel.parts.aura.material.opacity = 0;
    this.enrageLight.intensity = 0;
    this.reticle.visible = true;
    this.hud.end.classList.add('hidden');
    this.hud.white.style.opacity = 0;
    this.hud.vignette.style.opacity = 0;
    this.hud.phase.classList.remove('show');
    this.press = {};
    this.updateHUD(0);
  }

  readIntents() {
    const k = this.keys, p = this.press;
    this.intent = {
      fwd: (k['w'] || k['arrowup'] ? 1 : 0) - (k['s'] || k['arrowdown'] ? 1 : 0),
      str: (k['d'] || k['arrowright'] ? 1 : 0) - (k['a'] || k['arrowleft'] ? 1 : 0),
      light: !!(p['j'] || p.light),
      heavy: !!(p['k'] || p.heavy),
      dodge: !!(p[' '] || p['shift']),
      lock: !!(p['q'] || p['tab']),
    };
    this.press = {};
  }

  update(dt) {
    this.time += dt;
    if (!this.started) {
      this.updateCamera(dt); this.vfx.update(dt, this.time); this.flash.update(dt);
      this.speed.update(dt, this.camera); this.applyTransforms();
      this.updateHeroAnim(dt); this.updateBossAnim(dt);
      return;
    }
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      this.vfx.update(dt * 0.25, this.time); this.flash.update(dt);
      this.speed.update(dt, this.camera); this.updateCamera(dt); this.decayFX(dt);
      return;
    }
    if (this.over) {
      this.updateBossAnim(dt); this.updateHeroAnim(dt);
      this.vfx.update(dt, this.time); this.flash.update(dt); this.speed.update(dt, this.camera);
      this.updateCamera(dt); this.decayFX(dt); this.applyTransforms(); this.updateHUD(dt);
      return;
    }
    this.readIntents();
    if (this.intent.lock) { this.lockOn = !this.lockOn; this.reticle.visible = this.lockOn; }
    this.updateHero(dt);
    this.updateBoss(dt);
    this.updateCombat(dt);
    this.updateCamera(dt);
    this.applyTransforms();
    this.updateHeroAnim(dt);
    this.updateBossAnim(dt);
    this.vfx.update(dt, this.time);
    this.flash.update(dt);
    this.speed.update(dt, this.camera);
    this.decayFX(dt);
    this.updateHUD(dt);
  }

  decayFX(dt) {
    this.shake = Math.max(0, this.shake - dt * 3.4);
    this.dmgFlash = Math.max(0, this.dmgFlash - dt * 2.6);
    this.whiteFlash = Math.max(0, this.whiteFlash - dt * 2.2);
    this.hud.white.style.opacity = this.whiteFlash.toFixed(3);
    this.hud.vignette.style.opacity = (this.dmgFlash * 0.85).toFixed(3);
  }

  // ---------------------------------------------------------------- HERO
  updateHero(dt) {
    const h = this.hero, I = this.intent;
    h.t += dt;
    h.invuln = Math.max(0, h.invuln - dt);
    h.hurtCd = Math.max(0, h.hurtCd - dt);
    h.comboTimer = Math.max(0, h.comboTimer - dt);
    if (h.comboTimer <= 0) h.combo = 0;
    if (h.state !== 'dodge' && h.state !== 'attack' && h.state !== 'hurt')
      h.stamina = Math.min(h.maxStamina, h.stamina + dt * 32);
    else h.stamina = Math.min(h.maxStamina, h.stamina + dt * 6);

    const st = h.state;
    if (st === 'idle' || st === 'run') {
      if (I.dodge && h.stamina >= 26) { this.startDodge(); return; }
      if (I.heavy && h.stamina >= HERO_ATK.heavy.stamina) { this.startAttack('heavy'); return; }
      if (I.light && h.stamina >= HERO_ATK.light1.stamina) { this.startAttack('light1'); return; }
      const dir = this.moveDir(I.fwd, I.str);
      const speed = 5.6;
      const target = dir.clone().multiplyScalar(speed * Math.min(1, dir.length()));
      h.vel.x = approach(h.vel.x, target.x, dt * 36);
      h.vel.z = approach(h.vel.z, target.z, dt * 36);
      h.pos.x += h.vel.x * dt; h.pos.z += h.vel.z * dt;
      const moving = Math.hypot(h.vel.x, h.vel.z) > 0.35;
      h.state = moving ? 'run' : 'idle'; h.t = 0;
      if (moving) h.runPhase += dt * 11;
      const targetYaw = this.lockOn
        ? Math.atan2(this.boss.pos.x - h.pos.x, this.boss.pos.z - h.pos.z)
        : Math.atan2(h.vel.x, h.vel.z);
      h.facing = turnTo(h.facing, targetYaw, dt * 12);
      this.clampHero();
      return;
    }
    if (st === 'attack') {
      const a = h.atk, def = HERO_ATK[a];
      if (h.t < def.dur * 0.62) {
        const f = new THREE.Vector3(Math.sin(h.facing), 0, Math.cos(h.facing));
        const lunge = a === 'heavy' ? 2.0 : 2.8;
        h.pos.addScaledVector(f, lunge * dt);
      }
      if (I.light && a.startsWith('light') && h.combo < 3 && h.t > def.hit * 0.55) h.queued = true;
      if (!h.hitDone && h.t >= def.hit) { h.hitDone = true; this.resolveHeroHit(a, def); }
      if (h.t >= def.dur) {
        if (h.queued && a !== 'heavy' && h.combo < 3) {
          this.startAttack(a === 'light1' ? 'light2' : 'light3');
        } else { h.state = 'idle'; h.t = 0; h.atk = null; h.queued = false; }
      }
      h.facing = turnTo(h.facing, Math.atan2(this.boss.pos.x - h.pos.x, this.boss.pos.z - h.pos.z), dt * 7);
      this.clampHero();
      return;
    }
    if (st === 'dodge') {
      h.pos.addScaledVector(h.dodgeDir, 11.5 * dt);
      if (h.t >= 0.44) { h.state = 'idle'; h.t = 0; }
      this.clampHero();
      return;
    }
    if (st === 'hurt') {
      h.pos.addScaledVector(h.vel, dt);
      h.vel.multiplyScalar(1 - Math.min(1, dt * 5));
      if (h.t >= 0.42) { h.state = 'idle'; h.t = 0; }
      return;
    }
  }

  startAttack(type) {
    const h = this.hero, def = HERO_ATK[type];
    h.state = 'attack'; h.t = 0; h.atk = type; h.hitDone = false; h.queued = false;
    h.stamina -= def.stamina;
    if (type === 'light1') h.combo = 0;
    h.combo++; h.comboTimer = 1.6;
    h.charged = (type === 'heavy' && h.focus >= 2.99);
    if (h.charged) h.focus = 0;
    this.audio.whoosh(type === 'heavy');
    if (h.charged) { this.vfx.embers(h.pos.x, 1.3, h.pos.z, 12); this.audio.sparkle(); }
  }

  startDodge() {
    const h = this.hero, I = this.intent;
    h.stamina -= 26; h.state = 'dodge'; h.t = 0;
    const fwd = this.moveDir(I.fwd, I.str);
    if (fwd.lengthSq() < 0.01) fwd.set(h.pos.x - this.boss.pos.x, 0, h.pos.z - this.boss.pos.z);
    h.dodgeDir.copy(fwd.normalize());
    h.invuln = 0.34;
    this.vfx.dust(h.pos.x, 0.15, h.pos.z, 16, 0.8);
    this.speed.trigger();
    this.audio.dodge();
  }

  moveDir(fwd, str) {
    const c = new THREE.Vector3().subVectors(this.camLook, this.camPos); c.y = 0; c.normalize();
    const right = new THREE.Vector3().crossVectors(c, new THREE.Vector3(0, 1, 0)).normalize();
    const d = new THREE.Vector3().addScaledVector(c, fwd).addScaledVector(right, str);
    if (d.lengthSq() > 1) d.normalize();
    return d;
  }
  clampHero() {
    const h = this.hero, r = Math.hypot(h.pos.x, h.pos.z);
    if (r > 17) { h.pos.x *= 17 / r; h.pos.z *= 17 / r; h.vel.multiplyScalar(0.3); }
  }

  resolveHeroHit(type, def) {
    const h = this.hero, b = this.boss;
    const dx = b.pos.x - h.pos.x, dz = b.pos.z - h.pos.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const reach = def.reach + 1.5;
    const f = new THREE.Vector3(Math.sin(h.facing), 0, Math.cos(h.facing));
    const facingDot = (dx * f.x + dz * f.z) / d;
    let dmg = h.charged ? 105 : def.dmg;
    const hx = h.pos.x + f.x * 1.7, hz = h.pos.z + f.z * 1.7;
    if (d <= reach && facingDot > -0.1 && !b.dead) {
      b.hp = Math.max(0, b.hp - dmg);
      h.focus = Math.min(3, h.focus + def.focus);
      b.staggerMeter += dmg;
      // knockback boss slightly
      b.pos.x += (dx / d) * def.knock * 0.05;
      b.pos.z += (dz / d) * def.knock * 0.05;
      this.flash.pop(b.pos.x, 2.6, b.pos.z, type === 'heavy' ? 3.4 : 2.2, 0.26, h.charged ? 0xffefb0 : 0xffd08a);
      this.vfx.sparks(b.pos.x, 2.4, b.pos.z, h.charged ? 46 : (type === 'heavy' ? 34 : 22), h.charged ? 1.5 : 1);
      this.vfx.dust(b.pos.x, 0.2, b.pos.z, 8, 0.7);
      this.audio.impact(type === 'heavy');
      if (type === 'heavy' || h.charged) { this.audio.sparkle(); this.shake = 0.6; this.hitStop = 0.06; this.whiteFlash = 0.35; }
      else this.shake = 0.25;
      // stagger boss out of windup if meter high
      if (b.staggerMeter > 150 && b.state !== 'enrage' && b.state !== 'dead' && b.hp > 0) {
        b.staggerMeter = 0; b.state = 'stagger'; b.t = 0; b.atk = null;
        this.flash.pop(b.pos.x, 3.2, b.pos.z, 3, 0.3, 0xfff0c0);
        this.audio.bossRoar();
      }
      // enrage at 50%
      if (!b.enraged && b.hp <= b.maxHp * 0.5 && b.hp > 0) this.triggerEnrage();
      if (b.hp <= 0) this.win();
    } else {
      // whiff: small staff-tip spark
      this.vfx.sparks(hx, 1.3, hz, 4, 0.5);
      this.audio.whoosh(false);
    }
    // combo HUD popup
    if (d <= reach && facingDot > -0.1) {
      this.hud.combo.textContent = h.charged ? 'FULLY CHARGED  ·  ' + dmg : (h.combo > 1 ? h.combo + ' HIT COMBO  ·  ' + dmg : '' + dmg);
      this.hud.combo.classList.remove('show'); void this.hud.combo.offsetWidth; this.hud.combo.classList.add('show');
    }
  }

  triggerEnrage() {
    const b = this.boss;
    b.enraged = true;
    b.state = 'enrage'; b.t = 0; b.atk = null;
    this.audio.enrage();
    this.shake = 1.0; this.whiteFlash = 0.5;
    this.hud.phase.textContent = '—  THE WARDEN AWAKENS  —';
    this.hud.phase.classList.add('show');
    for (let i = 0; i < 40; i++) this.vfx.embers(b.pos.x, 1 + this.rand() * 3, b.pos.z, 1);
    this.flash.pop(b.pos.x, 2.5, b.pos.z, 6, 0.7, 0xff8a30);
  }

  // ---------------------------------------------------------------- BOSS
  updateBoss(dt) {
    const b = this.boss, h = this.hero;
    b.t += dt;
    b.corePulse += dt * 3;
    const dx = h.pos.x - b.pos.x, dz = h.pos.z - b.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const toHero = Math.atan2(dx, dz);

    // aura / light ramp
    const auraTarget = b.enraged && !b.dead ? 0.5 : 0;
    const aura = this.bossModel.parts.aura.material;
    aura.opacity = lerp(aura.opacity, auraTarget, Math.min(1, dt * 4));
    this.enrageLight.intensity = lerp(this.enrageLight.intensity, b.enraged && !b.dead ? 3.2 + Math.sin(this.time * 6) * 0.8 : 0, Math.min(1, dt * 4));
    this.enrageLight.position.set(b.pos.x, 2.5, b.pos.z);
    if (b.enraged && !b.dead && this.rand() < dt * 14) this.vfx.embers(b.pos.x, 0.3, b.pos.z, 1);

    const st = b.state;
    if (st === 'idle') {
      b.facing = turnTo(b.facing, toHero, dt * 1.6);
      b.idleTimer -= dt;
      // walk toward player if far
      if (dist > 4.2) {
        const sp = (b.enraged ? 2.6 : 1.85);
        const mv = Math.min(sp * dt, dist - 3.4);
        b.pos.x += (dx / dist) * mv; b.pos.z += (dz / dist) * mv;
        b.walkPhase += dt * 4;
      }
      if (b.idleTimer <= 0 && dist < 9) this.beginBossAttack(dist);
      return;
    }
    if (st === 'stagger') {
      if (b.t >= 0.7) { b.state = 'idle'; b.t = 0; b.idleTimer = 0.5; }
      return;
    }
    if (st === 'enrage') {
      if (b.t >= 1.6) { b.state = 'idle'; b.t = 0; b.idleTimer = 0.5; this.hud.phase.classList.remove('show'); }
      return;
    }
    if (st === 'dead') return;

    // attack states: windup -> active -> recover
    const def = BOSS_ATK[b.atk];
    if (st === 'windup') {
      // telegraph disc follows boss (for slam/swipe) or points at charge target
      const windT = b.t / def.wind;
      if (b.atk === 'charge') {
        this.danger.scale.setScalar(0.01);
        this.dangerRing.scale.setScalar(0.01);
      }
      // face hero slowly during windup (less for charge which locks direction)
      if (b.atk !== 'charge') b.facing = turnTo(b.facing, toHero, dt * 1.2);
      else if (b.t < 0.25) { b.chargeTarget.set(h.pos.x, 0, h.pos.z); }
      if (b.t >= def.wind) { b.state = 'active'; b.t = 0; b.hitDone = false; this.onBossActive(def); }
      return;
    }
    if (st === 'active') {
      if (b.atk === 'charge') {
        // lunge toward chargeTarget
        const cdx = b.chargeTarget.x - b.pos.x, cdz = b.chargeTarget.z - b.pos.z;
        const cd = Math.hypot(cdx, cdz) || 0.001;
        if (cd > 0.3 && b.t < def.dur * 0.8) {
          b.pos.x += (cdx / cd) * 15 * dt; b.pos.z += (cdz / cd) * 15 * dt;
          if (this.rand() < dt * 30) this.vfx.dust(b.pos.x, 0.15, b.pos.z, 2, 0.6);
        }
        // continuous contact damage
        if (!b.hitDone) { this.bossContactDamage(def); }
      }
      if (b.t >= def.dur) { b.state = 'recover'; b.t = 0; }
      return;
    }
    if (st === 'recover') {
      if (b.t >= (b.enraged ? 0.5 : 0.75)) {
        b.state = 'idle'; b.t = 0; b.idleTimer = b.enraged ? 0.45 : 0.85; b.atk = null;
        b.attackCount++;
      }
      return;
    }
  }

  beginBossAttack(dist) {
    const b = this.boss;
    let pick;
    if (dist > 6.5) pick = 'charge';
    else pick = this.rand() < (b.enraged ? 0.45 : 0.3) ? 'swipe' : 'slam';
    b.atk = pick; b.state = 'windup'; b.t = 0; b.hitDone = false;
    const def = BOSS_ATK[pick];
    this.hud.warn.textContent = '⚠  ' + def.label;
    this.hud.warn.classList.add('show');
    this.audio.bossRoar();
    if (pick === 'charge') b.chargeTarget.copy(this.hero.pos);
  }

  onBossActive(def) {
    const b = this.boss;
    this.hud.warn.classList.remove('show');
    if (b.atk === 'slam') {
      this.audio.bossSlam();
      this.shake = 0.9;
      this.vfx.debris(b.pos.x, 0.3, b.pos.z, 18);
      this.vfx.dust(b.pos.x, 0.2, b.pos.z, 26, 1.6);
      this.flash.pop(b.pos.x, 0.6, b.pos.z, 4, 0.3, 0xffc070);
      this.bossAreaDamage(def);
    } else if (b.atk === 'swipe') {
      this.audio.whoosh(true);
      this.vfx.dust(b.pos.x, 0.5, b.pos.z, 12, 1.2);
      this.bossAreaDamage(def);
    } else {
      this.audio.bossSlam(); this.shake = 0.5;
      this.vfx.dust(b.pos.x, 0.2, b.pos.z, 10, 1.0);
    }
  }

  bossAreaDamage(def) {
    const b = this.boss, h = this.hero;
    const dx = h.pos.x - b.pos.x, dz = h.pos.z - b.pos.z;
    const d = Math.hypot(dx, dz) || 0.001;
    // swipe hits an arc in front; slam is a radial shockwave
    let inZone = d < def.radius;
    if (b.atk === 'swipe') {
      const f = new THREE.Vector3(Math.sin(b.facing), 0, Math.cos(b.facing));
      const dot = (dx * f.x + dz * f.z) / d;
      inZone = d < def.radius && dot > 0.15;
    }
    if (inZone) this.damageHero(def.dmg, dx / d, dz / d);
  }
  bossContactDamage(def) {
    const b = this.boss, h = this.hero;
    const d = Math.hypot(h.pos.x - b.pos.x, h.pos.z - b.pos.z);
    if (d < def.radius && !b.hitDone) {
      b.hitDone = true;
      const dx = (h.pos.x - b.pos.x) / (d || 1), dz = (h.pos.z - b.pos.z) / (d || 1);
      this.damageHero(def.dmg, dx, dz);
    }
  }

  damageHero(dmg, nx, nz) {
    const h = this.hero;
    if (h.invuln > 0 || h.hurtCd > 0 || h.dead) return;
    h.hp = Math.max(0, h.hp - dmg);
    h.hurtCd = 0.6;
    h.state = 'hurt'; h.t = 0;
    h.vel.set(nx * 7, 0, nz * 7);
    this.dmgFlash = 0.95; this.shake = 0.55; this.hitStop = 0.05;
    this.vfx.sparks(h.pos.x, 1.2, h.pos.z, 12, 0.7);
    this.flash.pop(h.pos.x, 1.3, h.pos.z, 1.8, 0.22, 0xff5a30);
    this.audio.hurt();
    if (h.hp <= 0) this.lose();
  }

  // ---------------------------------------------------------------- COMBAT glue
  updateCombat(dt) {
    const b = this.boss;
    // danger telegraph disc (windup)
    let showDanger = 0;
    if (b.state === 'windup' && (b.atk === 'slam' || b.atk === 'swipe')) {
      const def = BOSS_ATK[b.atk];
      const p = clamp(b.t / def.wind, 0, 1);
      showDanger = 1;
      this.danger.position.set(b.pos.x, 0.07, b.pos.z);
      this.dangerRing.position.set(b.pos.x, 0.08, b.pos.z);
      const s = def.radius * (0.35 + p * 0.65);
      this.danger.scale.setScalar(s);
      this.dangerRing.scale.setScalar(s);
      this.danger.material.opacity = 0.10 + p * 0.30;
      this.dangerRing.material.opacity = 0.35 + p * 0.5;
      this.dangerRing.rotation.z += dt * 2;
      // charge line for charge attack instead
    } else if (b.state === 'windup' && b.atk === 'charge') {
      const def = BOSS_ATK[b.atk];
      const p = clamp(b.t / def.wind, 0, 1);
      this.danger.position.set(b.pos.x, 0.07, b.pos.z);
      const dir = new THREE.Vector3().subVectors(b.chargeTarget, b.pos); dir.y = 0;
      const len = Math.max(1, dir.length());
      this.danger.scale.setScalar(1.4);
      this.danger.position.set(b.pos.x + dir.x * 0.5, 0.07, b.pos.z + dir.z * 0.5);
      this.danger.material.opacity = 0.08 + p * 0.22;
      this.dangerRing.material.opacity = 0;
    }
    if (!showDanger && !(b.state === 'windup' && b.atk === 'charge')) {
      this.danger.material.opacity = lerp(this.danger.material.opacity, 0, Math.min(1, dt * 8));
      this.dangerRing.material.opacity = lerp(this.dangerRing.material.opacity, 0, Math.min(1, dt * 8));
    }
  }

  // ---------------------------------------------------------------- CAMERA
  updateCamera(dt) {
    const h = this.hero, b = this.boss;
    // camera yaw: lock-on blends toward boss->hero direction; free orbit via mouse drag.
    this.camYaw -= this.mouseDX * 0.0022;
    this.mouseDX = 0;
    let yaw;
    if (this.lockOn) {
      const desired = Math.atan2(h.pos.x - b.pos.x, h.pos.z - b.pos.z);
      // blend user offset into the locked framing
      yaw = desired + this.camYaw * 0.35;
    } else {
      yaw = this.camYaw + Math.PI;
    }
    // smooth camera yaw toward target
    if (this._camYawSmoothed === undefined) this._camYawSmoothed = yaw;
    this._camYawSmoothed = turnTo(this._camYawSmoothed, yaw, dt * 3.2);
    const cy = this._camYawSmoothed;

    // pivot between hero and boss (framing both), biased to hero
    const look = new THREE.Vector3().lerpVectors(h.pos, b.pos, 0.38);
    look.y = 2.35;
    this.camLook.lerp(look, Math.min(1, dt * 6));
    // camera placed behind hero relative to boss
    const dist = this.camDist;
    const desiredPos = new THREE.Vector3(
      this.camLook.x + Math.sin(cy) * dist,
      3.15 + dist * 0.10,
      this.camLook.z + Math.cos(cy) * dist
    );
    this.camPos.lerp(desiredPos, Math.min(1, dt * 5));
    // dodge FOV kick + speed
    const targetFov = h.state === 'dodge' ? 64 : 56;
    this.camera.fov = lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
    this.camera.updateProjectionMatrix();
    // shake
    const sh = this.shake;
    const sx = (this.rand() - 0.5) * sh * 0.5, sy = (this.rand() - 0.5) * sh * 0.4;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook.x + sx * 0.3, this.camLook.y + sy * 0.3, this.camLook.z);
  }

  applyTransforms() {
    const h = this.hero, b = this.boss;
    this.heroModel.root.position.set(h.pos.x, 0, h.pos.z);
    this.heroModel.root.rotation.y = h.facing;
    this.bossModel.root.position.set(b.pos.x, 0, b.pos.z);
    this.bossModel.root.rotation.y = b.facing;
    this.heroBlob.position.set(h.pos.x, 0.04, h.pos.z);
    this.bossBlob.position.set(b.pos.x, 0.045, b.pos.z);
    // reticle above boss head, billboard (sprite), follows boss
    this.reticle.position.set(b.pos.x, 5.2, b.pos.z);
    // reticle pulse on enrage
    this.reticle.material.opacity = this.lockOn ? (0.6 + Math.sin(this.time * 4) * 0.25) : 0;
  }

  // ---------------------------------------------------------------- ANIMATION (procedural)
  updateHeroAnim(dt) {
    const h = this.hero, p = this.heroModel.parts;
    const t = this.time;
    // reset poses
    const idle = h.state === 'idle';
    const run = h.state === 'run';
    const dodge = h.state === 'dodge';
    const hurt = h.state === 'hurt';
    const dead = h.state === 'dead';
    // torso bob
    let bob = Math.sin(t * 2.2) * 0.02;
    if (run) bob = Math.abs(Math.sin(h.runPhase)) * 0.06;
    const torso = p.torso;
    torso.position.y = 0.92 + bob;
    torso.rotation.z = Math.sin(t * 1.6) * 0.015;
    torso.rotation.x = 0.06 + (run ? 0.12 : 0);
    // head look
    p.head.rotation.y = Math.sin(t * 1.3) * 0.08;
    p.head.rotation.x = -0.04;
    p.crest.rotation.z = Math.sin(t * 3) * 0.06;
    p.tail.rotation.z = Math.sin(t * 2) * 0.25;
    // legs
    let legA = 0, knee = 0;
    if (run) { legA = Math.sin(h.runPhase) * 0.7; knee = Math.max(0, Math.sin(h.runPhase)) * 0.5; }
    else if (dodge) { legA = 0.8; knee = 0.9; }
    p.legL.rotation.x = legA; p.legR.rotation.x = -legA;
    p.legL.rotation.z = 0.04; p.legR.rotation.z = -0.04;
    // body crouch on dodge / hurt
    const crouch = dodge ? 0.35 : hurt ? 0.2 : 0;
    this.heroModel.root.position.y = -crouch * 0.35;
    torso.rotation.x += crouch * 0.5;
    if (dodge) this.heroModel.root.rotation.x = -0.7 * Math.sin(Math.min(1, h.t / 0.44) * Math.PI);
    else this.heroModel.root.rotation.x = lerp(this.heroModel.root.rotation.x, 0, Math.min(1, dt * 14));
    // arms + staff driven by attack state
    let armsSwing = 0, staffSpin = 0, staffLift = 0;
    if (h.state === 'attack') {
      const a = h.atk, def = HERO_ATK[a];
      const u = clamp(h.t / def.dur, 0, 1);
      if (a === 'light1') {
        staffSpin = kf(u, [[0, -1.4], [0.35, 0.3], [0.6, 1.7], [1, 1.3]]);
        armsSwing = kf(u, [[0, -0.4], [0.4, 0.9], [1, 0.6]]);
      } else if (a === 'light2') {
        staffSpin = kf(u, [[0, 1.3], [0.4, -1.6], [1, -1.0]]);
        armsSwing = kf(u, [[0, 0.6], [0.4, -0.9], [1, -0.5]]);
      } else if (a === 'light3') {
        staffSpin = kf(u, [[0, -1.0], [0.3, -2.6], [0.55, 2.4], [1, 1.6]]);
        staffLift = Math.sin(u * Math.PI) * 0.6;
        armsSwing = kf(u, [[0, -0.5], [0.5, 1.2], [1, 0.8]]);
        this.heroModel.root.rotation.y = h.facing + Math.sin(u * Math.PI * 2) * 0.5; // spin
      } else { // heavy overhead slam
        staffSpin = kf(u, [[0, 0.8], [0.5, -2.8], [0.62, -2.8], [0.75, 0.3], [1, 0.3]]);
        staffLift = kf(u, [[0, 0.2], [0.55, 1.0], [0.75, -0.6], [1, -0.4]]);
        armsSwing = kf(u, [[0, -0.3], [0.55, -1.6], [0.78, 1.1], [1, 0.8]]);
      }
      if (h.charged) torso.rotation.x += Math.sin(u * Math.PI) * 0.2;
    } else if (run) {
      armsSwing = Math.sin(h.runPhase) * 0.35;
      staffSpin = 0.6 + Math.sin(h.runPhase) * 0.1;
    } else if (dodge) {
      staffSpin = 1.2; armsSwing = 1.0;
    } else {
      // Resting diagonal hold: laid across the back/shoulders so the gold staff
      // silhouettes clearly from the rear chase camera instead of hiding in the robe.
      staffSpin = 0.35 + Math.sin(t * 1.5) * 0.04;
      armsSwing = 0.05;
    }
    if (dead) { staffSpin = 1.5; armsSwing = 0; torso.rotation.x = 1.3; this.heroModel.root.rotation.z = 1.2; }
    p.armR.rotation.x = armsSwing;
    p.armL.rotation.x = armsSwing * 0.8 - 0.1;
    p.armR.rotation.z = -0.2 - armsSwing * 0.1;
    p.armL.rotation.z = 0.25;
    // staff: pivot on torso, spin around local Y, tilt
    const st = p.staffPivot;
    st.rotation.y = staffSpin;
    st.rotation.x = 0.3 - staffLift;
    st.rotation.z = 1.25 + staffLift * 0.4;
    st.position.set(0.42, 0.42 + staffLift * 0.3, 0.16);
    // staff end gems glow pulse on full focus
    const focusGlow = h.focus >= 2.99 ? 1 : 0;
    // (materials are shared; pulse via scale of nothing — use reticle/hud instead)
  }

  updateBossAnim(dt) {
    const b = this.boss, p = this.bossModel.parts, t = this.time;
    const torso = p.torso;
    // base hunched breathing
    torso.position.y = 1.55 + Math.sin(t * 1.4) * 0.04;
    torso.rotation.x = 0.12 + Math.sin(t * 1.1) * 0.02;
    p.head.rotation.x = -0.1 + Math.sin(t * 1.3) * 0.03;
    p.head.rotation.y = Math.sin(t * 0.7) * 0.12;
    // core glow pulse
    p.core.scale.setScalar(0.9 + Math.sin(b.corePulse) * 0.12 + (b.enraged ? 0.3 : 0));
    // aura ring rotate
    p.aura.rotation.z += dt * 0.6;
    p.aura.scale.setScalar(1 + Math.sin(t * 2) * 0.04);

    let legA = 0, armRaise = 0, armSweep = 0, lean = 0;
    const st = b.state;
    if (st === 'idle') {
      const w = Math.sin(b.walkPhase) * 0.35;
      legA = w;
      armRaise = 0.1 + Math.sin(t * 1.2) * 0.05;
      lean = 0.05;
    } else if (st === 'windup') {
      const def = BOSS_ATK[b.atk];
      const u = clamp(b.t / def.wind, 0, 1);
      if (b.atk === 'slam') {
        armRaise = -1.9 * ease(u); lean = -0.25 * u;
        torso.rotation.x = 0.12 - 0.3 * u;
      } else if (b.atk === 'swipe') {
        armSweep = -1.6 * ease(u); lean = 0.15 * u;
      } else {
        armRaise = -0.6 * u; lean = -0.3 * u; // crouch before charge
      }
    } else if (st === 'active') {
      const def = BOSS_ATK[b.atk];
      const u = clamp(b.t / def.dur, 0, 1);
      if (b.atk === 'slam') {
        armRaise = kf(u, [[0, -1.9], [0.25, 1.3], [1, 1.1]]);
        torso.rotation.x = kf(u, [[0, -0.18], [0.25, 0.55], [1, 0.4]]);
        lean = kf(u, [[0, -0.25], [0.25, 0.35], [1, 0.2]]);
      } else if (b.atk === 'swipe') {
        armSweep = kf(u, [[0, -1.6], [0.35, 2.0], [1, 1.6]]);
        lean = 0.15;
      } else {
        lean = 0.4; armRaise = -0.3;
        legA = Math.sin(b.t * 30) * 0.5;
      }
    } else if (st === 'recover') {
      const u = clamp(b.t / 0.75, 0, 1);
      armRaise = lerp(1.1, 0.1, u); lean = lerp(0.2, 0.05, u);
      legA = 0;
    } else if (st === 'stagger') {
      const u = clamp(b.t / 0.7, 0, 1);
      lean = -0.35 * (1 - u); torso.rotation.x = 0.12 - 0.35 * (1 - u);
      armRaise = 0.5 * (1 - u);
      p.head.rotation.x = -0.4 * (1 - u);
    } else if (st === 'enrage') {
      const u = clamp(b.t / 1.6, 0, 1);
      armRaise = -1.4 * Math.sin(u * Math.PI);
      lean = -0.2 * Math.sin(u * Math.PI);
      torso.rotation.x = 0.12 - 0.4 * Math.sin(u * Math.PI);
      p.head.rotation.x = -0.5 * Math.sin(u * Math.PI);
      this.bossModel.root.position.y = Math.sin(u * Math.PI) * 0.15;
    } else if (st === 'dead') {
      const u = clamp(b.t / 1.6, 0, 1);
      lean = 0.7 * ease(u);
      torso.rotation.x = 0.12 + 1.1 * ease(u);
      p.head.rotation.x = 0.6 * ease(u);
      armRaise = 1.2 * ease(u);
      this.bossModel.root.position.y = -0.4 * ease(u);
    }
    // legs
    p.legL.rotation.x = legA; p.legR.rotation.x = -legA;
    // arms: right does slam/sweep, left follows
    p.armR.rotation.x = armRaise; p.armR.rotation.z = armSweep;
    p.armL.rotation.x = armRaise * 0.9; p.armL.rotation.z = armSweep * 0.8;
    torso.rotation.z = lean * 0.3;
    // enrage tint on core material is emissive already; boost via scale
  }

  // ---------------------------------------------------------------- HUD / states
  updateHUD(dt) {
    const h = this.hero, b = this.boss;
    this.hud.bossFill.style.width = (b.hp / b.maxHp * 100).toFixed(1) + '%';
    this.hud.hpFill.style.width = (h.hp / h.maxHp * 100).toFixed(1) + '%';
    this.hud.stamFill.style.width = (h.stamina / h.maxStamina * 100).toFixed(1) + '%';
    // focus dots
    const dots = this.hud.focusDots.children;
    for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('on', h.focus >= i + 1);
    // boss bar color on enrage
    this.hud.bossName.textContent = b.enraged ? '石 · 觉醒  ·  THE AWAKENED WARDEN' : '石卫  ·  THE STONE WARDEN';
    this.hud.bossFill.style.background = b.enraged
      ? 'linear-gradient(90deg,#ff6a1e,#ffcf6a)' : 'linear-gradient(90deg,#e9e4d2,#fff7e2)';
  }

  win() {
    const b = this.boss;
    b.state = 'dead'; b.t = 0; b.dead = true;
    this.over = true;
    this.audio.victory();
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        this.vfx.sparks(b.pos.x + (this.rand() - 0.5) * 3, 1 + this.rand() * 3, b.pos.z, 20, 1.4);
        this.flash.pop(b.pos.x, 2, b.pos.z, 4, 0.4, 0xffe08a);
      }, i * 120);
    }
    this.whiteFlash = 0.7;
    this.hud.endTitle.textContent = 'VICTORY';
    this.hud.endTitle.className = 'victory';
    this.hud.endSub.textContent = 'The Stone Warden falls.  ·  按 R 再战 / press R to fight again';
    this.hud.end.classList.remove('hidden');
  }
  lose() {
    const h = this.hero;
    h.state = 'dead'; h.dead = true;
    this.over = true;
    this.audio.defeat();
    this.hud.endTitle.textContent = 'DEFEATED';
    this.hud.endTitle.className = 'defeat';
    this.hud.endSub.textContent = 'The forest keeps another soul.  ·  按 R 再战 / press R to try again';
    this.hud.end.classList.remove('hidden');
  }

  // ---------------------------------------------------------------- MAIN LOOP (fixed timestep)
  raf(now) {
    requestAnimationFrame(this.raf);
    if (this.last === null) this.last = now;
    let frame = (now - this.last) / 1000;
    this.last = now;
    // Clamp to [0, 0.25]: never simulate negative time (rAF timestamps can lag),
    // and cap the catch-up after a tab-switch or a slow software-rendered frame.
    if (frame < 0) frame = 0;
    if (frame > 0.25) frame = 0.25;
    this.acc += frame;
    let sub = 0;
    while (this.acc >= STEP && sub < 8) {
      this.update(STEP);
      this.acc -= STEP;
      sub++;
    }
    if (sub === 8) this.acc = 0; // avoid spiral of death
    this.renderer.render(this.scene, this.camera);
  }
}

new Game();
