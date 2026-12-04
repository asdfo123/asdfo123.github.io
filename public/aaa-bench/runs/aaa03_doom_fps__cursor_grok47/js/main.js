import * as THREE from "../../../_shared/three.module.js";
import { createAudio } from "./audio.js";

const AUTOSTART = new URLSearchParams(location.search).has("autostart");
const STEP = 1 / 60;
const EYE = 1.62;
const PR = 0.36;
const PH = 1.7;
const STEP_H = 0.48;

const $ = (id) => document.getElementById(id);
const canvas = $("c");
const titleEl = $("title");
const endEl = $("end");
const pauseEl = $("pause");
const hurtEl = $("hurt");
const hpNum = $("hpnum");
const armNum = $("armnum");
const ammoNum = $("ammonum");
const ammoLabel = $("ammolabel");
const grenNum = $("grennum");
const livesEl = $("lives");
const hpBar = $("hpbar");
const arBar = $("arbar");
const furyBar = $("furybar");
const bossWrap = $("boss-wrap");
const bossBar = $("bossbar");
const lowEl = $("lowhealth");
const promptEl = $("prompt");
const crossEl = $("cross");
const hitEl = $("hitmarker");
const dashFill = $("dashfill");
const markerEl = $("marker");
const mdistEl = $("mdist");
const toastEl = $("toast");
const bannerEl = $("banner");
const wepEls = [...document.querySelectorAll(".weps .w")];

const audio = createAudio();
const keys = new Set();
const colliders = [];
const enemies = [];
const projs = [];
const gibs = [];
const decals = [];
const tracers = [];
const pickups = [];

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const D = new THREE.Vector3();
const E = new THREE.Vector3();
const T1 = new THREE.Vector3();
const T2 = new THREE.Vector3();
const Q = new THREE.Quaternion();
const EU = new THREE.Euler(0, 0, 0, "YXZ");

let renderer, scene, camera, lavaMat, skyMat, portalMat;
let gunLight, muzzleLight, slamRing;
let frames = 0;
let visualTime = 0;
let simTime = 0;
let acc = 0;
let last = performance.now();
let mode = "title";
let paused = false;
let lockRequired = !AUTOSTART;
let curW = 1;
let nextW = 1;
let switchT = 0;
let mouseDown = false;
let flashT = 0;
let shake = 0;
let hurtFlash = 0;
let fovKick = 0;
let hitMarkerT = 0;
let toastT = 0;
let hitstop = 0;
let invuln = 0;
let fury = 0;
let berserk = 0;
let kills = 0;
let glories = 0;
let shots = 0;
let shotHits = 0;
let lives = 2;
let winT = 0;
let downT = 0;
let spawnT = 8;
let chainFiring = false;
let boss = null;
let bobPhase = 0;
let swayX = 0;
let swayY = 0;
let mouseDX = 0;
let mouseDY = 0;
let lastFov = 86;

const ammo = { shells: 32, cells: 160, bullets: 220, rockets: 8, grenades: 3 };
const ammoMax = { shells: 64, cells: 320, bullets: 450, rockets: 18, grenades: 5 };
const player = {
  x: 0, y: 0, z: 7.6, px: 0, py: 0, pz: 7.6,
  vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0.04,
  hp: 100, armor: 50, onGround: true, jumps: 0,
  dashT: 0, dashCd: 0, dashX: 0, dashZ: 0,
  busy: 0, meleeCd: 0, fireCd: 0, dryCd: 0, grenCd: 0, fistT: 0,
  lungeX: null, lungeZ: null, gloryVictim: null, gloryAt: 0,
};

const GEO = {};
function geo(key, make) {
  if (!GEO[key]) GEO[key] = make();
  return GEO[key];
}
const boxG = (w, h, d) => geo(`b${w}_${h}_${d}`, () => new THREE.BoxGeometry(w, h, d));
const capG = (r, l) => geo(`c${r}_${l}`, () => new THREE.CapsuleGeometry(r, l, 5, 12));
const sphG = (r, s) => geo(`s${r}_${s}`, () => new THREE.SphereGeometry(r, Math.max(16, s), Math.max(12, s)));
const coneG = (r, h) => geo(`n${r}_${h}`, () => new THREE.ConeGeometry(r, h, 12));
const cylG = (rt, rb, h, s) => geo(`y${rt}_${rb}_${h}_${s}`, () => new THREE.CylinderGeometry(rt, rb, h, Math.max(16, s)));

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }

function hash2(ix, iy) {
  let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, px, py) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const wrap = (v, p) => ((v % p) + p) % p;
  const xa = wrap(x0, px), ya = wrap(y0, py);
  const xb = wrap(x0 + 1, px), yb = wrap(y0 + 1, py);
  const a = hash2(xa, ya) + (hash2(xb, ya) - hash2(xa, ya)) * ux;
  const b = hash2(xa, yb) + (hash2(xb, yb) - hash2(xa, yb)) * ux;
  return a + (b - a) * uy;
}
function fbm(u, v, seed) {
  let val = 0, amp = 0.55, freq = 4;
  for (let i = 0; i < 5; i++) {
    val += amp * vnoise(u * freq + seed, v * freq + seed * 1.7, freq, freq);
    freq *= 2;
    amp *= 0.5;
  }
  return val;
}

function makeMaps(size, seed, shade) {
  const hgt = new Float32Array(size * size);
  const alb = document.createElement("canvas");
  alb.width = alb.height = size;
  const actx = alb.getContext("2d");
  const img = actx.createImageData(size, size);
  const roughC = document.createElement("canvas");
  roughC.width = roughC.height = size;
  const rimg = roughC.getContext("2d").createImageData(size, size);
  const emisC = document.createElement("canvas");
  emisC.width = emisC.height = size;
  const eimg = emisC.getContext("2d").createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const n = fbm(u, v, seed);
      const n2 = fbm(u, v, seed + 19);
      hgt[y * size + x] = n;
      const col = shade(n, n2, x, y, size);
      const i = (y * size + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = 255;
      const rough = col[3];
      rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rough;
      rimg.data[i + 3] = 255;
      eimg.data[i] = col[4] || 0;
      eimg.data[i + 1] = col[5] || 0;
      eimg.data[i + 2] = col[6] || 0;
      eimg.data[i + 3] = 255;
    }
  }
  actx.putImageData(img, 0, 0);
  roughC.getContext("2d").putImageData(rimg, 0, 0);
  emisC.getContext("2d").putImageData(eimg, 0, 0);
  const ncan = document.createElement("canvas");
  ncan.width = ncan.height = size;
  const nimg = ncan.getContext("2d").createImageData(size, size);
  const str = 1.15;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hl = hgt[y * size + ((x - 1 + size) % size)];
      const hr = hgt[y * size + ((x + 1) % size)];
      const hd = hgt[((y + 1) % size) * size + x];
      const hu = hgt[((y - 1 + size) % size) * size + x];
      let nx = (hl - hr) * str, ny = (hu - hd) * str, nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      nimg.data[i] = (nx * 0.5 + 0.5) * 255;
      nimg.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      nimg.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      nimg.data[i + 3] = 255;
    }
  }
  ncan.getContext("2d").putImageData(nimg, 0, 0);
  const toTex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: toTex(alb, true), normal: toTex(ncan, false), rough: toTex(roughC, false), emis: toTex(emisC, true) };
}

function radialTex(stops) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  stops.forEach(([t, col]) => grd.addColorStop(t, col));
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bannerTex() {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#6a140c";
  g.fillRect(0, 0, 128, 256);
  g.strokeStyle = "#2a0706";
  g.lineWidth = 10;
  g.strokeRect(8, 8, 112, 240);
  g.fillStyle = "#1a0606";
  g.beginPath();
  g.moveTo(64, 48);
  g.lineTo(96, 150);
  g.lineTo(64, 128);
  g.lineTo(32, 150);
  g.fill();
  g.fillStyle = "#e8b15a";
  g.beginPath();
  g.arc(48, 92, 6, 0, Math.PI * 2);
  g.arc(80, 92, 6, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function envTex() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, "#1a0608");
  grd.addColorStop(0.45, "#e25816");
  grd.addColorStop(1, "#2a0a06");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const stone = makeMaps(512, 3, (n, n2) => {
  let r = 36 + n * 42, g = 26 + n * 20, b = 22 + n * 12;
  const pit = n2 > 0.68;
  if (pit) { r *= 0.45; g *= 0.38; b *= 0.36; }
  const crack = n > 0.62 && n2 > 0.46 && n2 < 0.54;
  if (crack) { r = 48; g = 14; b = 8; }
  const blood = n > 0.8 && n2 < 0.28;
  if (blood) { r = 118; g = 22; b = 16; }
  const ember = crack && n2 > 0.5;
  return [r, g, b, 120 + n * 70, ember ? 255 : 0, ember ? 80 : 0, ember ? 16 : 0];
});
const fleshMap = makeMaps(256, 11, (n, n2) => {
  let r = 88 + n * 48, g = 18 + n * 14, b = 16 + n * 10;
  if (n2 > 0.62) { r = 92; g = 22; b = 24; }
  const vein = Math.abs(n2 - 0.38) < 0.035;
  if (vein) { r = 78; g = 12; b = 18; }
  const bruise = n < 0.35;
  if (bruise) { r *= 0.72; g *= 0.7; b *= 0.75; }
  return [r, g, b, 70 + n * 40, bruise ? 18 : 28, 6, 6];
});
const metalMap = makeMaps(256, 21, (n, n2, x, y, size) => {
  const panel = (y % 48 < 2) || (x % 80 < 2);
  let v = 48 + n * 40;
  if (panel) v *= 0.55;
  const scratch = Math.abs(Math.sin(x * 0.7 + n2 * 8) ) > 0.97;
  if (scratch) v = 140;
  return [v * 0.85, v * 0.95, v + 12, scratch ? 40 : 70 + n * 80, 0, 0, 0];
});
const clothMap = makeMaps(256, 29, (n, n2) => {
  let r = 62 + n * 28, g = 58 + n * 22, b = 48 + n * 16;
  if (n2 > 0.66) { r = 96; g = 28; b = 22; }
  if (n < 0.32) { r *= 0.55; g *= 0.55; b *= 0.5; }
  return [r, g, b, 200, 0, 0, 0];
});

const glowMap = radialTex([[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,220,180,0.8)"], [1, "rgba(255,120,40,0)"]]);
const bloodDecalMap = radialTex([[0, "rgba(120,8,8,0.95)"], [0.45, "rgba(80,0,0,0.7)"], [1, "rgba(40,0,0,0)"]]);
const scorchMap = radialTex([[0, "rgba(20,10,8,0.9)"], [0.5, "rgba(10,6,4,0.55)"], [1, "rgba(0,0,0,0)"]]);

function std(opts) {
  return new THREE.MeshStandardMaterial(opts);
}
const mats = {
  stone: std({ map: stone.map, normalMap: stone.normal, roughnessMap: stone.rough, emissiveMap: stone.emis, emissive: 0xff4400, emissiveIntensity: 0.16, roughness: 0.94, metalness: 0.04 }),
  wall: std({ map: stone.map, normalMap: stone.normal, roughnessMap: stone.rough, color: 0x6a554c, roughness: 0.96, metalness: 0.03 }),
  flesh: std({ map: fleshMap.map, normalMap: fleshMap.normal, roughnessMap: fleshMap.rough, emissive: 0x1a0404, emissiveIntensity: 0.12, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.18 }),
  fleshDark: std({ map: fleshMap.map, normalMap: fleshMap.normal, roughnessMap: fleshMap.rough, color: 0x4a2828, emissive: 0x100202, emissiveIntensity: 0.1, roughness: 0.9, metalness: 0.02 }),
  cloth: std({ map: clothMap.map, normalMap: clothMap.normal, roughnessMap: clothMap.rough, roughness: 0.9, metalness: 0.0 }),
  armor: std({ map: metalMap.map, normalMap: metalMap.normal, roughnessMap: metalMap.rough, color: 0x8eb4d8, roughness: 0.38, metalness: 0.86, envMapIntensity: 1 }),
  plate: std({ map: metalMap.map, normalMap: metalMap.normal, roughnessMap: metalMap.rough, color: 0x2c3238, roughness: 0.46, metalness: 0.9, envMapIntensity: 0.7, emissive: 0x0c1014, emissiveIntensity: 0.25 }),
  metalGun: std({ map: metalMap.map, normalMap: metalMap.normal, roughnessMap: metalMap.rough, color: 0x9aa0a6, roughness: 0.42, metalness: 0.9, envMapIntensity: 0.9 }),
  metalDark: std({ map: metalMap.map, normalMap: metalMap.normal, roughnessMap: metalMap.rough, color: 0x5c6168, roughness: 0.5, metalness: 0.8 }),
  horn: std({ color: 0x221814, roughness: 0.62, metalness: 0.15 }),
  tooth: std({ color: 0xf0ddb0, roughness: 0.4, metalness: 0.05 }),
  eyeRed: std({ color: 0xff3300, emissive: 0xff2200, emissiveIntensity: 1.05, roughness: 0.35 }),
  eyeCyan: std({ color: 0x66ffff, emissive: 0x22eeff, emissiveIntensity: 1.35, roughness: 0.28 }),
  eyeYellow: std({ color: 0xffcc44, emissive: 0xffaa22, emissiveIntensity: 1.0, roughness: 0.35 }),
  trimRed: std({ color: 0x8a1c14, roughness: 0.45, metalness: 0.4, emissive: 0x3a0806, emissiveIntensity: 0.4 }),
  emitYellow: std({ color: 0xffe14a, emissive: 0xffc400, emissiveIntensity: 2, roughness: 0.3 }),
  emitCyan: std({ color: 0x9af6ff, emissive: 0x33eeff, emissiveIntensity: 2.4, roughness: 0.25 }),
  crystal: std({ color: 0xbff7ff, emissive: 0x2288aa, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88 }),
  fire: std({ color: 0xffaa44, emissive: 0xff5500, emissiveIntensity: 3.2, roughness: 0.4 }),
  plasmaBall: std({ color: 0xd8ffff, emissive: 0x66ffff, emissiveIntensity: 3.5, roughness: 0.2 }),
  banner: std({ map: bannerTex(), roughness: 0.85, metalness: 0.05, side: THREE.DoubleSide }),
  tracer: new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
  decalBlood: new THREE.MeshBasicMaterial({ map: bloodDecalMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  decalScorch: new THREE.MeshBasicMaterial({ map: scorchMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  flash: new THREE.MeshBasicMaterial({ map: glowMap, color: 0xffe2b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  shaft: new THREE.MeshBasicMaterial({ color: 0x9ae8ff, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  pickup: std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.2 }),
};
mats.stone.normalScale.set(0.85, 0.85);
mats.wall.normalScale.set(0.7, 0.7);
mats.flesh.normalScale.set(0.55, 0.55);
mats.armor.normalScale.set(0.4, 0.4);
mats.metalGun.normalScale.set(0.35, 0.35);

skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vDir;
    uniform float uTime;
    float hash(vec3 p){
      p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float noise(vec3 x){
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i+vec3(1.0,0.0,0.0)), f.x),
                     mix(hash(i+vec3(0.0,1.0,0.0)), hash(i+vec3(1.0,1.0,0.0)), f.x), f.y),
                 mix(mix(hash(i+vec3(0.0,0.0,1.0)), hash(i+vec3(1.0,0.0,1.0)), f.x),
                     mix(hash(i+vec3(0.0,1.0,1.0)), hash(i+vec3(1.0,1.0,1.0)), f.x), f.y), f.z);
    }
    void main() {
      vec3 dir = normalize(vDir);
      float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 zenith = vec3(0.09, 0.012, 0.02);
      vec3 midc = vec3(0.42, 0.07, 0.025);
      vec3 horizon = vec3(0.98, 0.34, 0.08);
      vec3 col = mix(horizon, midc, smoothstep(0.0, 0.38, h));
      col = mix(col, zenith, smoothstep(0.28, 0.9, h));
      float n = noise(dir * 3.4 + vec3(uTime * 0.02, 0.0, uTime * 0.01));
      col += vec3(0.62, 0.18, 0.03) * smoothstep(0.48, 0.78, n) * (1.0 - h);
      float sun = pow(max(dot(dir, normalize(vec3(-0.2, 0.18, -0.7))), 0.0), 16.0);
      col += vec3(1.0, 0.48, 0.12) * sun;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
lavaMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = uv;
      vec4 w = modelMatrix * vec4(position, 1.0);
      vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    varying vec2 vUv;
    varying vec3 vWorld;
    uniform float uTime;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){
      vec2 i = floor(p); vec2 f = fract(p);
      f = f*f*(3.0-2.0*f);
      float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
      return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
    }
    float fbm(vec2 p){
      float v = 0.0; float a = 0.5;
      for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
      return v;
    }
    void main() {
      vec2 uv = vUv * 2.4;
      float n = fbm(uv + vec2(uTime * 0.07, uTime * 0.03));
      float n2 = fbm(uv * 1.8 - vec2(uTime * 0.05));
      float hot = smoothstep(0.42, 0.82, n * 0.65 + n2 * 0.5);
      vec3 col = mix(vec3(0.35, 0.05, 0.01), vec3(1.0, 0.42, 0.05), hot);
      col = mix(col, vec3(1.0, 0.92, 0.55), smoothstep(0.62, 1.0, hot));
      col *= 1.45;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
lavaMat.toneMapped = false;
portalMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec2 vUv;
    uniform float uTime;
    void main() {
      vec2 p = vUv - 0.5;
      float r = length(p);
      float a = atan(p.y, p.x);
      float wave = 0.5 + 0.5 * sin(a * 6.0 - uTime * 2.8 + r * 28.0);
      float ring = smoothstep(0.5, 0.12, r);
      vec3 col = mix(vec3(0.05, 0.45, 1.0), vec3(0.75, 1.0, 1.0), wave);
      float alpha = ring * (0.25 + 0.75 * wave) * smoothstep(0.5, 0.2, r);
      gl_FragColor = vec4(col, alpha);
    }`,
});

function boot() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: false, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x2a0c08, 1);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a100c, 0.0175);
  scene.background = new THREE.Color(0x2a0c08);
  camera = new THREE.PerspectiveCamera(86, window.innerWidth / Math.max(1, window.innerHeight), 0.06, 280);
  camera.rotation.order = "YXZ";
  scene.add(camera);

  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const src = envTex();
    scene.environment = pmrem.fromEquirectangular(src).texture;
    scene.environmentIntensity = 0.62;
    pmrem.dispose();
  } catch (err) { /* reflections are optional */ }

  const hemi = new THREE.HemisphereLight(0xff7a3a, 0x2a0a08, 0.58);
  scene.add(hemi);
  scene.add(new THREE.AmbientLight(0x3a1410, 0.22));
  const dir = new THREE.DirectionalLight(0xffc8a4, 2.15);
  dir.position.set(18, 34, 12);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  dir.shadow.camera.left = -30;
  dir.shadow.camera.right = 30;
  dir.shadow.camera.top = 30;
  dir.shadow.camera.bottom = -30;
  dir.shadow.camera.near = 2;
  dir.shadow.camera.far = 80;
  dir.shadow.bias = -0.00035;
  dir.shadow.normalBias = 0.045;
  scene.add(dir);
  scene.add(dir.target);
  const fill = new THREE.DirectionalLight(0x7ad0ff, 0.55);
  fill.position.set(-10, 14, -24);
  scene.add(fill);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  buildWorld();
  buildWeapons();
  buildPools();

  const emberN = 140;
  const epos = new Float32Array(emberN * 3);
  const ecol = new Float32Array(emberN * 3);
  for (let i = 0; i < emberN; i++) {
    epos[i * 3] = (Math.random() - 0.5) * 38;
    epos[i * 3 + 1] = Math.random() * 7;
    epos[i * 3 + 2] = (Math.random() - 0.5) * 38;
    const cyan = Math.random() > 0.82;
    ecol[i * 3] = cyan ? 0.45 : 1;
    ecol[i * 3 + 1] = cyan ? 0.85 : 0.35 + Math.random() * 0.3;
    ecol[i * 3 + 2] = cyan ? 1 : 0.08;
  }
  const egeo = new THREE.BufferGeometry();
  egeo.setAttribute("position", new THREE.BufferAttribute(epos, 3));
  egeo.setAttribute("color", new THREE.BufferAttribute(ecol, 3));
  const embers = new THREE.Points(egeo, new THREE.PointsMaterial({
    size: 0.09, vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.85,
  }));
  embers.frustumCulled = false;
  scene.add(embers);
  embers.userData.pos = epos;

  muzzleLight = new THREE.PointLight(0xffb070, 0, 9, 2);
  scene.add(muzzleLight);

  window.addEventListener("resize", resize);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => { keys.clear(); mouseDown = false; chainFiring = false; audio.chaingun(false); });
  canvas.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", (e) => { if (e.button === 0) mouseDown = false; });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("wheel", (e) => { e.preventDefault(); if (mode === "play" && !paused) switchTo(curW + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
  document.addEventListener("pointerlockchange", onLock);
  document.addEventListener("pointerlockerror", () => { lockRequired = false; paused = false; pauseEl.classList.remove("show"); });
  titleEl.addEventListener("mousedown", (e) => { e.stopPropagation(); begin(); });

  resetWorld();
  if (AUTOSTART) begin();
  requestAnimationFrame(frame);

  function frame(now) {
    requestAnimationFrame(frame);
    let fd = (now - last) / 1000;
    last = now;
    if (fd > 0.05) fd = 0.05;
    visualTime += fd;
    if (hitstop > 0) {
      hitstop -= fd;
      renderFrame(1);
      return;
    }
    if (!paused && (mode === "play" || mode === "down")) {
      acc += fd;
      let n = 0;
      while (acc >= STEP && n < 5) {
        update(STEP);
        acc -= STEP;
        n++;
      }
      if (n === 5) acc = 0;
    } else {
      idle(fd);
    }
    const alpha = (mode === "play" || mode === "down") ? acc / STEP : 1;
    updateEmbers(fd, embers);
    renderFrame(alpha);
  }
}

function resize() {
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function addBox(cx, y0, cz, w, h, d, mat, opt = {}) {
  const mesh = new THREE.Mesh(boxG(w, h, d), mat);
  mesh.position.set(cx, y0 + h / 2, cz);
  mesh.castShadow = opt.cast !== false;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (opt.collide !== false) {
    colliders.push({ type: "box", minX: cx - w / 2, maxX: cx + w / 2, minY: y0, maxY: y0 + h, minZ: cz - d / 2, maxZ: cz + d / 2 });
  }
  return mesh;
}
function addCyl(x, z, r, h, mat, opt = {}) {
  const mesh = new THREE.Mesh(cylG(r, r * 1.06, h, 8), mat);
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  if (opt.collide !== false) colliders.push({ type: "cyl", x, z, r: r + 0.05, minY: 0, maxY: h });
  const cap = new THREE.Mesh(cylG(r * 1.25, r * 1.25, 0.22, 8), mats.wall);
  cap.position.set(x, h + 0.05, z);
  cap.castShadow = true;
  scene.add(cap);
  return mesh;
}

function buildWorld() {
  const rep = (t, x, y) => { const c = t.clone(); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.repeat.set(x, y); c.needsUpdate = true; return c; };
  mats.wall.map = rep(stone.map, 2, 1);
  mats.wall.normalMap = rep(stone.normal, 2, 1);
  mats.wall.roughnessMap = rep(stone.rough, 2, 1);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mats.stone);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.material = mats.stone.clone();
  floor.material.map = rep(stone.map, 5, 5);
  floor.material.normalMap = rep(stone.normal, 5, 5);
  floor.material.roughnessMap = rep(stone.rough, 5, 5);
  floor.material.emissiveMap = rep(stone.emis, 5, 5);
  scene.add(floor);

  addBox(0, 0, -20.7, 42.4, 7.6, 1.3, mats.wall);
  addBox(0, 0, 20.7, 42.4, 7.6, 1.3, mats.wall);
  addBox(-20.7, 0, 0, 1.3, 7.6, 42.4, mats.wall);
  addBox(20.7, 0, 0, 1.3, 7.6, 42.4, mats.wall);
  for (let i = -3; i <= 3; i++) {
    addBox(i * 5.4, 7.4, -20.7, 2.4, i % 2 === 0 ? 1.8 : 0.7, 1.3, mats.wall, { collide: false });
    addBox(i * 5.4, 7.4, 20.7, 2.4, i % 2 ? 1.6 : 0.6, 1.3, mats.wall, { collide: false });
  }

  const lava = (x, z, w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lavaMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.045, z);
    scene.add(m);
  };
  lava(-14.6, 0, 6.6, 3.3);
  lava(-4.5, 0, 4.8, 3.3);
  lava(4.5, 0, 4.8, 3.3);
  lava(14.6, 0, 6.6, 3.3);
  lava(0, 4.15, 22, 2.5);
  addBox(0, 0.07, 4.15, 3.3, 0.32, 3.1, mats.wall);
  const pool = (x, z, r) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 24), lavaMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.045, z);
    scene.add(m);
  };
  pool(-13.2, 16.1, 3.05);
  pool(15.2, -8.2, 3.15);

  addBox(-9, 0.06, 0, 3.5, 0.3, 4.3, mats.wall);
  addBox(0, 0.06, 0, 3.5, 0.3, 4.3, mats.wall);
  addBox(9, 0.06, 0, 3.5, 0.3, 4.3, mats.wall);

  const pillars = [[-5, 2], [5, 2], [-8, -5], [8, -6], [-4, 9.2], [6.2, 10.2], [-15, -13], [15.5, -14.5]];
  pillars.forEach(([x, z]) => {
    addCyl(x, z, 0.62, 6.2, mats.wall);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.08, 6, 12), mats.trimRed);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 4.4, z);
    scene.add(ring);
  });

  addBox(-14.4, 0, 5.2, 5.2, 1.4, 4.6, mats.wall);
  for (let i = 0; i < 4; i++) addBox(-11.55 - i * 0.48, 0, 5.2, 0.52, 0.36 * (i + 1), 3.1, mats.wall);
  addBox(14.3, 0, 11.2, 4.6, 2.25, 4.4, mats.wall);

  const light = (x, y, z, color, inten, dist) => {
    const l = new THREE.PointLight(color, inten, dist, 2);
    l.position.set(x, y, z);
    scene.add(l);
  };
  light(0, 1.2, 0, 0xff6a22, 28, 14);
  light(-13, 1.1, 16, 0xff5a18, 22, 11);
  light(15, 1.1, -8, 0xff5a18, 22, 11);
  light(0, 3.2, -18.5, 0x66e8ff, 26, 16);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.32, 10, 28), mats.wall);
  ring.position.set(0, 2.7, -19.15);
  ring.castShadow = true;
  scene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.08, 8, 24), mats.emitCyan);
  ring2.position.set(0, 2.7, -19.05);
  scene.add(ring2);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.0, 40), portalMat);
  disc.position.set(0, 2.7, -19.15);
  scene.add(disc);
  for (let i = -1; i <= 1; i++) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 7), mats.shaft);
    s.position.set(i * 0.7, 4.2, -18.2);
    s.rotation.z = i * 0.18;
    scene.add(s);
  }
  [[-2.2, -17.4, 1.8], [2.4, -17.2, 2.3], [-3.4, -18.6, 1.3], [3.5, -18.4, 1.5], [0, -16.6, 2.6]].forEach(([x, z, h]) => {
    const m = new THREE.Mesh(coneG(0.32 + h * 0.08, h), mats.crystal);
    m.position.set(x, h / 2, z);
    m.castShadow = true;
    scene.add(m);
    if (h > 1.6) colliders.push({ type: "cyl", x, z, r: 0.34, minY: 0, maxY: h });
  });

  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rad = 48 + (i % 3) * 5;
    const h = 12 + (i % 5) * 4;
    const m = new THREE.Mesh(coneG(5 + (i % 3) * 1.4, h), mats.wall);
    m.position.set(Math.cos(a) * rad, h * 0.28, Math.sin(a) * rad);
    m.castShadow = false;
    scene.add(m);
  }

  [[-8, 4.2, -18], [8, 4.2, -18], [-18.6, 3.4, 0], [18.6, 3.4, 4]].forEach(([x, y, z], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.4), mats.banner);
    m.position.set(x, y, z);
    m.rotation.y = i < 2 ? 0 : Math.PI / 2;
    scene.add(m);
  });
  [[-6, 8], [7, -2], [0, 16], [-16, -6]].forEach(([x, z]) => {
    for (let i = 0; i < 5; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.026, 6, 8), mats.metalDark);
      link.position.set(x, 6.4 - i * 0.2, z);
      link.rotation.y = i * 0.5;
      scene.add(link);
    }
  });
  for (let i = 0; i < 18; i++) {
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22 + (i % 4) * 0.08, 0), mats.wall);
    const ang = i * 1.7;
    const rad = 6 + (i % 5) * 2.2;
    rock.position.set(Math.cos(ang) * rad, 0.16, Math.sin(ang) * rad * 0.8 + 2);
    rock.scale.set(1.2, 0.65, 1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
  }
  [[-11.5, 8.2], [3.2, -3], [12.4, 2.2]].forEach(([x, z]) => {
    const g = new THREE.Group();
    const skull = new THREE.Mesh(sphG(0.22, 8), mats.tooth);
    skull.position.y = 0.28;
    g.add(skull);
    const jaw = new THREE.Mesh(boxG(0.24, 0.08, 0.16), mats.tooth);
    jaw.position.set(0, 0.12, 0.08);
    g.add(jaw);
    g.position.set(x, 0, z);
    g.rotation.y = x;
    scene.add(g);
  });

  placeStatue(-7.6, -16.4, 0.5);
  placeStatue(7.8, -16.2, -0.4);

  slamRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.85, 40), new THREE.MeshBasicMaterial({
    color: 0xff3300, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  slamRing.rotation.x = -Math.PI / 2;
  slamRing.visible = false;
  scene.add(slamRing);

}

function placeStatue(x, z, yaw) {
  const s = buildCreature("imp");
  s.scale.setScalar(1.65);
  s.position.set(x, 0.75, z);
  s.rotation.y = yaw;
  s.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(s);
  addBox(x, 0, z, 1.5, 0.75, 1.5, mats.wall);
  colliders.push({ type: "cyl", x, z, r: 0.7, minY: 0.75, maxY: 3.4 });
}

function part(parent, geometry, mat, x, y, z, opt = {}) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  if (opt.rx) m.rotation.x = opt.rx;
  if (opt.ry) m.rotation.y = opt.ry;
  if (opt.rz) m.rotation.z = opt.rz;
  if (opt.sx) m.scale.set(opt.sx, opt.sy || opt.sx, opt.sz || opt.sx);
  m.castShadow = opt.cast !== false;
  m.receiveShadow = true;
  if (opt.flesh) m.userData.flesh = 1;
  parent.add(m);
  return m;
}
function glowSprite(color, scale) {
  const m = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowMap, color, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: 0.5, toneMapped: true,
  }));
  m.scale.setScalar(scale);
  return m;
}

function buildCreature(type) {
  const g = new THREE.Group();
  const bossy = type === "boss";
  const husk = type === "husk";
  const S = bossy ? 3.05 : husk ? 0.96 : 1.05;
  const flesh = mats.flesh;
  const dark = mats.fleshDark;
  const hip = new THREE.Group();
  hip.position.y = (husk ? 0.86 : 0.95) * S;
  g.add(hip);
  const torso = new THREE.Group();
  torso.position.y = 0.12 * S;
  hip.add(torso);
  part(torso, capG((husk ? 0.22 : 0.3) * S, (husk ? 0.34 : 0.46) * S), husk ? mats.cloth : flesh, 0, 0.46 * S, 0, { flesh: husk ? 0 : 1 });
  part(torso, sphG(0.22 * S, 8), husk ? mats.cloth : dark, 0, 0.78 * S, 0, { flesh: husk ? 0 : 1, sx: 1.15, sy: 0.7, sz: 0.9 });
  if (!husk) part(torso, boxG(0.3 * S, 0.16 * S, 0.12 * S), dark, 0, 0.62 * S, 0.22 * S, { flesh: 1 });
  if (bossy) {
    part(torso, boxG(0.62 * S, 0.42 * S, 0.12 * S), mats.plate, 0, 0.5 * S, 0.24 * S);
    part(torso, sphG(0.1 * S, 10), mats.emitCyan, 0, 0.46 * S, 0.32 * S, { cast: false });
    for (let i = 0; i < 4; i++) {
      const spike = part(torso, coneG(0.045 * S, 0.28 * S), mats.horn, -0.18 * S + i * 0.12 * S, 0.55 * S, 0.26 * S);
      spike.rotation.x = -0.6;
    }
    const paL = part(torso, boxG(0.38 * S, 0.2 * S, 0.42 * S), mats.plate, -0.46 * S, 0.74 * S, 0.02 * S);
    paL.rotation.z = 0.65; paL.rotation.y = 0.25;
    const paR = part(torso, boxG(0.38 * S, 0.2 * S, 0.42 * S), mats.plate, 0.46 * S, 0.74 * S, 0.02 * S);
    paR.rotation.z = -0.65; paR.rotation.y = -0.25;
  }
  if (husk) {
    part(torso, boxG(0.5, 0.55, 0.12), mats.cloth, 0, 0.35, 0.22);
    part(torso, boxG(0.18, 0.22, 0.08), flesh, 0.12, 0.4, 0.28, { flesh: 1 });
  }
  const head = new THREE.Group();
  head.position.set(0, (husk ? 0.82 : 0.95) * S, 0.02 * S);
  torso.add(head);
  part(head, sphG((husk ? 0.2 : 0.26) * S, 10), husk ? flesh : flesh, 0, 0.06 * S, 0.02 * S, { flesh: 1, sx: 1.05, sy: husk ? 1.15 : 1.22, sz: 1.08 });
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.02 * S, 0.06 * S);
  head.add(jaw);
  part(jaw, sphG(0.15 * S, 8), flesh, 0, -0.07 * S, 0.1 * S, { flesh: 1, sx: 1.3, sy: 0.5, sz: 1.05 });
  if (!husk) {
    const hn = bossy ? 8 : 4;
    for (let i = 0; i < hn; i++) {
      const t = part(jaw, coneG(0.03 * S, 0.14 * S), mats.tooth, -0.09 * S + (i % (hn / 2)) * 0.06 * S, 0.02 * S, 0.16 * S, { cast: false });
      t.rotation.x = Math.PI;
    }
  }
  const eyeMat = bossy ? mats.eyeCyan : husk ? mats.eyeYellow : mats.eyeRed;
  const eyeCol = bossy ? 0x66ffff : husk ? 0xffcc44 : 0xff3300;
  part(head, sphG(0.05 * S, 8), eyeMat, -0.09 * S, 0.1 * S, 0.18 * S, { cast: false });
  part(head, sphG(0.05 * S, 8), eyeMat, 0.09 * S, 0.1 * S, 0.18 * S, { cast: false });
  const gl = glowSprite(eyeCol, (bossy ? 0.22 : 0.12) * S);
  gl.position.set(-0.09 * S, 0.1 * S, 0.22 * S);
  head.add(gl);
  const gr = glowSprite(eyeCol, (bossy ? 0.22 : 0.12) * S);
  gr.position.set(0.09 * S, 0.1 * S, 0.22 * S);
  head.add(gr);
  if (!husk) {
    const h1 = part(head, coneG(0.07 * S, (bossy ? 0.7 : 0.42) * S), mats.horn, -0.16 * S, 0.28 * S, -0.02 * S);
    h1.rotation.z = 0.55; h1.rotation.x = -0.45;
    const h2 = part(head, coneG(0.07 * S, (bossy ? 0.7 : 0.42) * S), mats.horn, 0.16 * S, 0.28 * S, -0.02 * S);
    h2.rotation.z = -0.55; h2.rotation.x = -0.45;
    if (bossy) {
      const h3 = part(head, coneG(0.05 * S, 0.4 * S), mats.horn, 0, 0.34 * S, -0.08 * S);
      h3.rotation.x = -0.8;
    }
  }
  const mouth = new THREE.Object3D();
  mouth.position.set(0, -0.02 * S, 0.32 * S);
  head.add(mouth);

  function arm(side) {
    const pivot = new THREE.Group();
    pivot.position.set((bossy ? 0.62 : 0.4) * S * side, 0.66 * S, 0);
    torso.add(pivot);
    const upperMat = bossy ? mats.plate : flesh;
    part(pivot, capG(0.085 * S, 0.28 * S), upperMat, 0, -0.24 * S, 0, { flesh: bossy ? 0 : 1 });
    part(pivot, capG(0.07 * S, 0.26 * S), bossy ? mats.fleshDark : dark, 0, -0.56 * S, 0.02 * S, { flesh: 1 });
    if (bossy) part(pivot, boxG(0.14 * S, 0.1 * S, 0.14 * S), mats.plate, 0, -0.4 * S, 0);
    for (let i = -1; i <= 1; i++) {
      const c = part(pivot, coneG(0.025 * S, (bossy ? 0.28 : 0.16) * S), mats.horn, i * 0.05 * S, -0.78 * S, 0.06 * S, { cast: false });
      c.rotation.x = -1.2;
    }
    pivot.rotation.z = -0.18 * side;
    pivot.rotation.x = -0.25;
    return pivot;
  }
  const armL = arm(-1);
  const armR = arm(1);
  function leg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(0.16 * S * side, 0.02 * S, 0);
    hip.add(pivot);
    part(pivot, capG((husk ? 0.09 : 0.11) * S, 0.3 * S), husk ? mats.cloth : flesh, 0, -0.26 * S, 0, { flesh: husk ? 0 : 1 });
    part(pivot, capG(0.08 * S, 0.26 * S), dark, 0, -0.62 * S, 0, { flesh: 1 });
    part(pivot, boxG(0.14 * S, 0.08 * S, 0.28 * S), mats.horn, 0, -0.86 * S, 0.06 * S);
    return pivot;
  }
  const legL = leg(-1);
  const legR = leg(1);
  if (!husk) {
    const tail = part(torso, capG(0.06 * S, 0.45 * S), dark, 0, 0.15 * S, -0.32 * S, { flesh: 1 });
    tail.rotation.x = 0.9;
  }
  g.userData.parts = { torso, head, jaw, armL, armR, legL, legR, mouth, torsoBase: torso.position.y, jawBase: bossy ? 0.45 : 0.15 };
  return g;
}

function prepMats(root) {
  root.traverse((o) => {
    if (o.isMesh && o.material) {
      o.material = o.material.clone();
      if (o.material.emissive) {
        o.userData.em = o.material.emissive.clone();
        o.userData.emi = o.material.emissiveIntensity || 0;
      }
      if (o.userData.flesh && o.material.color) {
        const k = 0.86 + Math.random() * 0.28;
        o.material.color.multiplyScalar(k);
      }
    }
  });
}

function buildWeapons() {
  const weapons = {};
  const flashMat = mats.flash.clone();
  function flashPlane() {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), flashMat);
    f.visible = false;
    f.renderOrder = 3;
    return f;
  }
  function barrel(parent, x, y, z, len, rad) {
    const m = part(parent, cylG(rad, rad, len, 8), mats.metalGun, x, y, z);
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  const sg = new THREE.Group();
  const rec = part(sg, capG(0.055, 0.26), mats.metalGun, 0, 0.02, -0.02);
  rec.rotation.x = Math.PI / 2;
  barrel(sg, 0.028, 0.045, -0.32, 0.42, 0.028);
  barrel(sg, -0.028, 0.045, -0.32, 0.42, 0.028);
  const pump = part(sg, boxG(0.09, 0.04, 0.14), mats.metalDark, 0, -0.015, -0.14);
  const stock = part(sg, capG(0.038, 0.16), mats.metalDark, 0, -0.01, 0.2);
  stock.rotation.x = Math.PI / 2;
  const grip = part(sg, boxG(0.045, 0.15, 0.05), mats.metalDark, 0, -0.11, 0.06);
  grip.rotation.x = 0.5;
  part(sg, boxG(0.01, 0.014, 0.03), mats.emitYellow, 0, 0.085, -0.06, { cast: false });
  part(sg, boxG(0.12, 0.018, 0.08), mats.trimRed, 0, -0.045, 0.02, { cast: false });
  const sgFlash = flashPlane();
  sgFlash.position.set(0, 0.045, -0.6);
  sg.add(sgFlash);
  sg.userData = { pump, flash: sgFlash, pumpBase: pump.position.z };
  weapons[1] = sg;

  const pl = new THREE.Group();
  part(pl, boxG(0.09, 0.11, 0.46), mats.metalDark, 0, 0, -0.05);
  barrel(pl, 0, 0.02, -0.36, 0.4, 0.025);
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 6, 12), mats.emitCyan);
    coil.position.set(0, 0.02, -0.12 - i * 0.09);
    pl.add(coil);
  }
  part(pl, boxG(0.07, 0.1, 0.08), mats.emitCyan, 0, -0.02, 0.12, { cast: false });
  const gripP = part(pl, boxG(0.045, 0.14, 0.05), mats.metalGun, 0, -0.12, 0.06);
  gripP.rotation.x = 0.4;
  const plFlash = flashPlane();
  plFlash.position.set(0, 0.02, -0.58);
  plFlash.material = mats.flash.clone();
  plFlash.material.color.set(0xbff6ff);
  pl.add(plFlash);
  pl.userData = { flash: plFlash };
  weapons[2] = pl;

  const cg = new THREE.Group();
  part(cg, boxG(0.16, 0.16, 0.32), mats.metalGun, 0, 0, 0.02);
  part(cg, boxG(0.1, 0.18, 0.16), mats.metalDark, 0, -0.02, 0.16);
  const spin = new THREE.Group();
  spin.position.set(0, 0.02, -0.22);
  cg.add(spin);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    barrel(spin, Math.cos(a) * 0.06, Math.sin(a) * 0.06, -0.16, 0.48, 0.016);
  }
  part(cg, cylG(0.035, 0.035, 0.5, 8), mats.trimRed, 0, 0.02, -0.38).rotation.x = -Math.PI / 2;
  const gripC = part(cg, boxG(0.05, 0.16, 0.06), mats.metalDark, 0, -0.16, 0.08);
  gripC.rotation.x = 0.4;
  const cgFlash = flashPlane();
  cgFlash.position.set(0, 0.02, -0.66);
  cg.add(cgFlash);
  cg.userData = { spin, flash: cgFlash, spinRate: 0 };
  weapons[3] = cg;

  const rk = new THREE.Group();
  part(rk, boxG(0.14, 0.16, 0.34), mats.metalGun, 0, 0, 0.02);
  barrel(rk, 0, 0.03, -0.32, 0.55, 0.055);
  part(rk, coneG(0.06, 0.16), mats.trimRed, 0, 0.03, -0.66).rotation.x = -Math.PI / 2;
  part(rk, boxG(0.16, 0.04, 0.12), mats.trimRed, 0, 0.1, -0.05, { cast: false });
  const gripR = part(rk, boxG(0.05, 0.15, 0.06), mats.metalDark, 0, -0.14, 0.08);
  gripR.rotation.x = 0.35;
  const rkFlash = flashPlane();
  rkFlash.position.set(0, 0.03, -0.78);
  rk.add(rkFlash);
  rk.userData = { flash: rkFlash };
  weapons[4] = rk;

  const fist = new THREE.Group();
  part(fist, boxG(0.16, 0.12, 0.18), mats.metalGun, 0, 0, 0);
  part(fist, boxG(0.14, 0.08, 0.1), mats.armor, 0, 0.02, -0.12);
  for (let i = 0; i < 4; i++) part(fist, boxG(0.035, 0.05, 0.08), mats.metalDark, -0.06 + i * 0.04, -0.02, -0.16);
  part(fist, boxG(0.04, 0.03, 0.06), mats.emitYellow, 0.02, 0.07, -0.02, { cast: false });
  fist.position.set(0.05, -0.22, -0.35);
  weapons.fist = fist;

  Object.values(weapons).forEach((w) => {
    w.traverse((o) => {
      o.layers.set(1);
      if (o.isMesh && o.material) {
        o.material = o.material.clone();
        o.material.depthTest = false;
        o.material.depthWrite = false;
        o.renderOrder = 50;
        if (o.material.metalness > 0.4) {
          o.material.emissive = new THREE.Color(0x3a342e);
          o.material.emissiveIntensity = Math.max(o.material.emissiveIntensity || 0, 0.45);
        }
        const em = o.material.emissive;
        if (em && em.r > 0.85 && em.g > 0.55 && em.b < 0.25) o.material.emissiveIntensity = 0.65;
      }
    });
    w.scale.setScalar(0.9);
    camera.add(w);
    w.visible = false;
  });
  weapons[1].visible = true;
  const gunDir = new THREE.DirectionalLight(0xfff1e4, 1.45);
  gunDir.position.set(0.45, 1.1, 0.35);
  gunDir.layers.set(1);
  camera.add(gunDir);
  gunLight = new THREE.PointLight(0xfff2e0, 0.55, 2.4, 2);
  gunLight.position.set(0.15, -0.05, -0.3);
  gunLight.layers.set(1);
  camera.add(gunLight);
  camera.layers.enable(1);
  camera.userData.weapons = weapons;
}

function buildPools() {
  const kinds = ["fire", "plasma", "rocket", "grenade"];
  kinds.forEach((kind) => {
    const count = kind === "fire" ? 14 : kind === "plasma" ? 16 : 6;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Group();
      if (kind === "fire") {
        mesh.add(new THREE.Mesh(sphG(0.2, 8), mats.fire));
        const s = glowSprite(0xff5500, 1.05);
        mesh.add(s);
      } else if (kind === "plasma") {
        mesh.add(new THREE.Mesh(sphG(0.09, 8), mats.plasmaBall));
        mesh.add(glowSprite(0x66eeff, 0.5));
      } else if (kind === "rocket") {
        const body = new THREE.Mesh(cylG(0.07, 0.07, 0.36, 8), mats.metalGun);
        body.rotation.x = -Math.PI / 2;
        mesh.add(body);
        const nose = new THREE.Mesh(coneG(0.075, 0.16), mats.trimRed);
        nose.rotation.x = -Math.PI / 2;
        nose.position.z = -0.24;
        mesh.add(nose);
      } else {
        mesh.add(new THREE.Mesh(sphG(0.12, 8), mats.metalDark));
        const band = new THREE.Mesh(cylG(0.125, 0.125, 0.04, 8), mats.trimRed);
        band.rotation.x = Math.PI / 2;
        mesh.add(band);
      }
      mesh.visible = false;
      scene.add(mesh);
      projs.push({ kind, mesh, alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, dmg: 0, team: "player", radius: 0.2, grav: kind === "grenade" });
    }
  });
  for (let i = 0; i < 20; i++) {
    const mesh = new THREE.Mesh(sphG(0.12, 5), mats.flesh.clone());
    mesh.visible = false;
    scene.add(mesh);
    gibs.push({ mesh, alive: false, life: 0, vx: 0, vy: 0, vz: 0 });
  }
  const tracerGeo = cylG(0.02, 0.02, 1, 5);
  tracerGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 18; i++) {
    const mesh = new THREE.Mesh(tracerGeo, mats.tracer.clone());
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    tracers.push({ mesh, life: 0 });
  }
  const decalGeo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 24; i++) {
    const mesh = new THREE.Mesh(decalGeo, mats.decalBlood.clone());
    mesh.visible = false;
    scene.add(mesh);
    decals.push({ mesh, life: 0 });
  }
}

const bloodP = makeParticles(420, false);
const sparkP = makeParticles(320, true);
function makeParticles(max, additive) {
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 4);
  for (let i = 0; i < max; i++) { pos[i * 3 + 1] = -400; col[i * 4 + 3] = 0; }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  const mat = new THREE.PointsMaterial({
    size: additive ? 0.14 : 0.11,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: !additive,
    opacity: 0.95,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  return { pos, col, vel: new Float32Array(max * 3), life: new Float32Array(max), maxL: new Float32Array(max), alive: new Uint8Array(max), geo: g, points, cursor: 0, max };
}

function mountParticles() {
  scene.add(bloodP.points);
  scene.add(sparkP.points);
}

function burst(pool, x, y, z, n, speed, col, life, up) {
  for (let k = 0; k < n; k++) {
    const i = pool.cursor;
    pool.cursor = (pool.cursor + 1) % pool.max;
    pool.alive[i] = 1;
    pool.life[i] = life * (0.6 + Math.random() * 0.6);
    pool.maxL[i] = pool.life[i];
    pool.pos[i * 3] = x; pool.pos[i * 3 + 1] = y; pool.pos[i * 3 + 2] = z;
    pool.vel[i * 3] = (Math.random() - 0.5) * speed;
    pool.vel[i * 3 + 1] = (up || 0.4) * speed * Math.random();
    pool.vel[i * 3 + 2] = (Math.random() - 0.5) * speed;
    pool.col[i * 4] = col[0]; pool.col[i * 4 + 1] = col[1]; pool.col[i * 4 + 2] = col[2]; pool.col[i * 4 + 3] = 1;
  }
}
function updateParticles(pool, dt, grav) {
  const p = pool.pos, c = pool.col, v = pool.vel;
  for (let i = 0; i < pool.max; i++) {
    if (!pool.alive[i]) continue;
    pool.life[i] -= dt;
    if (pool.life[i] <= 0) {
      pool.alive[i] = 0;
      c[i * 4 + 3] = 0;
      p[i * 3 + 1] = -400;
      continue;
    }
    v[i * 3 + 1] -= grav * dt;
    p[i * 3] += v[i * 3] * dt;
    p[i * 3 + 1] += v[i * 3 + 1] * dt;
    p[i * 3 + 2] += v[i * 3 + 2] * dt;
    c[i * 4 + 3] = clamp(pool.life[i] / pool.maxL[i], 0, 1);
  }
  pool.geo.attributes.position.needsUpdate = true;
  pool.geo.attributes.color.needsUpdate = true;
}

function eyePos(out) { return out.set(player.x, player.y + EYE, player.z); }
function aimDir(out) {
  EU.set(player.pitch, player.yaw, 0);
  Q.setFromEuler(EU);
  return out.set(0, 0, -1).applyQuaternion(Q);
}
function flatForward(out) {
  aimDir(out);
  out.y = 0;
  if (out.lengthSq() < 1e-5) out.set(0, 0, -1);
  else out.normalize();
  return out;
}
function rightDir(out) {
  EU.set(0, player.yaw, 0);
  Q.setFromEuler(EU);
  return out.set(1, 0, 0).applyQuaternion(Q);
}

function overlapInfo(px, py, pz, radius, height) {
  let best = null;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (py >= c.maxY || py + height <= c.minY) continue;
    let nx, nz, pen;
    if (c.type === "cyl") {
      const ox = px - c.x, oz = pz - c.z;
      const d = Math.hypot(ox, oz);
      const minD = radius + c.r;
      if (d >= minD) continue;
      if (d > 1e-4) { nx = ox / d; nz = oz / d; }
      else { nx = 1; nz = 0; }
      pen = minD - d;
    } else {
      const cx = clamp(px, c.minX, c.maxX);
      const cz = clamp(pz, c.minZ, c.maxZ);
      const ox = px - cx, oz = pz - cz;
      const d = Math.hypot(ox, oz);
      if (d >= radius) continue;
      if (d > 1e-4) { nx = ox / d; nz = oz / d; pen = radius - d; }
      else {
        const left = px - c.minX, right = c.maxX - px, back = pz - c.minZ, front = c.maxZ - pz;
        if (Math.min(left, right) < Math.min(back, front)) {
          if (left < right) { nx = -1; nz = 0; pen = left + radius; }
          else { nx = 1; nz = 0; pen = right + radius; }
        } else if (back < front) { nx = 0; nz = -1; pen = back + radius; }
        else { nx = 0; nz = 1; pen = front + radius; }
      }
    }
    if (!best || pen > best.pen) best = { pen, nx, nz, maxY: c.maxY, minY: c.minY };
  }
  return best;
}

function moveBody(px, py, pz, vx, vy, vz, dt, radius, height) {
  let onGround = false;
  px += vx * dt;
  pz += vz * dt;
  for (let iter = 0; iter < 4; iter++) {
    const hit = overlapInfo(px, py, pz, radius, height);
    if (!hit) break;
    const rise = hit.maxY - py;
    if (rise > 0.001 && rise <= STEP_H) {
      const old = py;
      py = hit.maxY + 0.001;
      if (!overlapInfo(px, py, pz, radius, height)) continue;
      py = old;
    }
    const push = Math.min(hit.pen + 0.001, 0.45);
    px += hit.nx * push;
    pz += hit.nz * push;
    const vn = vx * hit.nx + vz * hit.nz;
    if (vn < 0) { vx -= hit.nx * vn; vz -= hit.nz * vn; }
  }
  const prevY = py;
  py += vy * dt;
  for (let iter = 0; iter < 3; iter++) {
    const hit = overlapInfo(px, py, pz, radius, height);
    if (!hit) break;
    if (vy <= 0 && prevY >= hit.maxY - 0.08) {
      py = hit.maxY + 0.001;
      vy = 0;
      onGround = true;
      break;
    } else if (vy > 0 && prevY + height <= hit.minY + 0.08) {
      py = hit.minY - height - 0.001;
      vy = 0;
      break;
    } else {
      px += hit.nx * Math.min(hit.pen + 0.001, 0.4);
      pz += hit.nz * Math.min(hit.pen + 0.001, 0.4);
    }
  }
  if (py <= 0) {
    py = 0;
    if (vy < 0) vy = 0;
    onGround = true;
  }
  return { px, py, pz, vx, vy, vz, onGround };
}

function inLava(x, z) {
  if (Math.abs(z) < 1.7 && Math.abs(x) < 18) {
    if (Math.abs(x + 9) < 1.9 || Math.abs(x) < 1.9 || Math.abs(x - 9) < 1.9) return false;
    return true;
  }
  if (Math.abs(z - 4.15) < 1.2 && Math.abs(x) < 10.6 && Math.abs(x) > 1.75) return true;
  if ((x + 13.2) ** 2 + (z - 16.1) ** 2 < 3.05 ** 2) return true;
  if ((x - 15.2) ** 2 + (z + 8.2) ** 2 < 3.15 ** 2) return true;
  return false;
}

function rayAABB(ox, oy, oz, dx, dy, dz, b) {
  let tmin = -1e9, tmax = 1e9;
  let nx = 0, ny = 0, nz = 0;
  const slabs = [[dx, ox, b.minX, b.maxX, 0], [dy, oy, b.minY, b.maxY, 1], [dz, oz, b.minZ, b.maxZ, 2]];
  for (let i = 0; i < 3; i++) {
    const d = slabs[i][0], o = slabs[i][1], min = slabs[i][2], max = slabs[i][3], axis = slabs[i][4];
    if (Math.abs(d) < 1e-8) {
      if (o < min || o > max) return null;
      continue;
    }
    let t1 = (min - o) / d, t2 = (max - o) / d, nSign = -1;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; nSign = 1; }
    if (t1 > tmin) {
      tmin = t1;
      nx = axis === 0 ? nSign : 0;
      ny = axis === 1 ? nSign : 0;
      nz = axis === 2 ? nSign : 0;
    }
    tmax = Math.min(tmax, t2);
    if (tmax < tmin) return null;
  }
  if (tmax < 0 || tmin < 0) return null;
  return { t: tmin, nx, ny, nz };
}
function rayCyl(ox, oy, oz, dx, dy, dz, c) {
  const lx = ox - c.x, lz = oz - c.z;
  const a = dx * dx + dz * dz;
  let best = null;
  if (a > 1e-8) {
    const b = 2 * (lx * dx + lz * dz);
    const cc = lx * lx + lz * lz - c.r * c.r;
    const disc = b * b - 4 * a * cc;
    if (disc >= 0) {
      const s = Math.sqrt(disc);
      const ts = [(-b - s) / (2 * a), (-b + s) / (2 * a)];
      for (let k = 0; k < 2; k++) {
        const t = ts[k];
        if (t < 0) continue;
        const y = oy + dy * t;
        if (y < c.minY || y > c.maxY) continue;
        const nx = ox + dx * t - c.x, nz = oz + dz * t - c.z;
        const len = Math.hypot(nx, nz) || 1;
        best = { t, nx: nx / len, ny: 0, nz: nz / len };
        break;
      }
    }
  }
  if (Math.abs(dy) > 1e-6) {
    const planes = [c.maxY, c.minY];
    for (let k = 0; k < 2; k++) {
      const t = (planes[k] - oy) / dy;
      if (t < 0) continue;
      const hx = ox + dx * t - c.x, hz = oz + dz * t - c.z;
      if (hx * hx + hz * hz <= c.r * c.r && (!best || t < best.t)) {
        best = { t, nx: 0, ny: k === 0 ? 1 : -1, nz: 0 };
      }
    }
  }
  return best;
}
function raycastWorld(ox, oy, oz, dx, dy, dz, maxT) {
  let best = null;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const hit = c.type === "box" ? rayAABB(ox, oy, oz, dx, dy, dz, c) : rayCyl(ox, oy, oz, dx, dy, dz, c);
    if (!hit || hit.t > maxT) continue;
    if (!best || hit.t < best.t) best = hit;
  }
  if (best) {
    best.x = ox + dx * best.t;
    best.y = oy + dy * best.t;
    best.z = oz + dz * best.t;
  }
  return best;
}
function spheresOf(e) {
    if (e.type === "boss") return [{ y: e.y + 2.1, r: 1.7 }, { y: e.y + 4.2, r: 2.1 }, { y: e.y + 6.4, r: 1.45 }];
  if (e.type === "imp") return [{ y: e.y + 0.7, r: 0.42 }, { y: e.y + 1.3, r: 0.48 }, { y: e.y + 1.95, r: 0.32 }];
  return [{ y: e.y + 0.5, r: 0.32 }, { y: e.y + 1.05, r: 0.36 }, { y: e.y + 1.5, r: 0.22 }];
}
function rayEnemies(ox, oy, oz, dx, dy, dz, maxT) {
  let best = null;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dying) continue;
    const spheres = spheresOf(e);
    for (let s = 0; s < spheres.length; s++) {
      const cx = e.x, cy = spheres[s].y, cz = e.z, rad = spheres[s].r;
      const lx = cx - ox, ly = cy - oy, lz = cz - oz;
      const tca = lx * dx + ly * dy + lz * dz;
      if (tca < 0 || tca > maxT) continue;
      const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
      if (d2 > rad * rad) continue;
      const thc = Math.sqrt(Math.max(0, rad * rad - d2));
      const t = tca - thc > 0 ? tca - thc : tca + thc;
      if (t > 0 && t < maxT && (!best || t < best.t)) best = { t, e, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t };
    }
  }
  return best;
}

function spawnEnemy(type, x, z) {
  const mesh = buildCreature(type);
  prepMats(mesh);
  scene.add(mesh);
  const maxHp = type === "boss" ? 1600 : type === "imp" ? 100 : 52;
  const e = {
    type, mesh, x, y: 0, z, px: x, py: 0, pz: z,
    vx: 0, vz: 0, yaw: 0, hp: maxHp, maxHp,
    radius: type === "boss" ? 1.9 : type === "imp" ? 0.48 : 0.38,
    height: type === "boss" ? 7.1 : type === "imp" ? 2.35 : 1.8,
    speed: type === "boss" ? 3.3 : type === "imp" ? 4.6 : 6.1,
    state: "chase", stateT: 0.4 + Math.random(),
    attackCd: 1.2 + Math.random(),
    slamCd: 2.5, volleyCd: 1.4,
    staggered: false, didStagger: false, staggerPct: type === "husk" ? 0.42 : 0.34,
    finalStagger: false, st1: false, st2: false,
    dying: false, removeT: 0, hitFlash: 0,
    seed: Math.random() * 10, phase: Math.random() * 6,
    armPose: 0, armTarget: 0, jawOpen: 0, moving: false,
    parts: mesh.userData.parts,
    enraged: false,
  };
  mesh.position.set(x, 0, z);
  enemies.push(e);
  if (type === "boss") boss = e;
  return e;
}

function applyFlash(e) {
  const pulse = e.staggered ? 0.35 + Math.sin(visualTime * 14 + e.seed) * 0.35 : 0;
  e.mesh.traverse((o) => {
    if (!o.isMesh || !o.material || !o.material.emissive || !o.userData.em) return;
    if (e.hitFlash > 0) {
      o.material.emissive.setRGB(1, 0.9, 0.8);
      o.material.emissiveIntensity = 1.4;
    } else if (pulse > 0.2 && !o.material.emissive.equals(o.userData.em) || e.staggered) {
      o.material.emissive.setRGB(0.85, 0.12, 0.05);
      o.material.emissiveIntensity = pulse;
    } else {
      o.material.emissive.copy(o.userData.em);
      o.material.emissiveIntensity = o.userData.emi;
    }
  });
}

function animateCreature(e, dt) {
  const p = e.parts;
  if (!p) return;
  e.phase += dt * (e.moving ? 9.5 : 2.4) * (e.enraged ? 1.25 : 1);
  const swing = e.staggered || e.dying ? 0 : Math.sin(e.phase) * (e.moving ? 0.75 : 0.05);
  e.armPose = lerp(e.armPose, e.armTarget || 0, Math.min(1, dt * 10));
  if (p.legL) p.legL.rotation.x = -swing;
  if (p.legR) p.legR.rotation.x = swing;
  if (p.armL) p.armL.rotation.x = -0.25 + swing * 0.5 + e.armPose;
  if (p.armR) p.armR.rotation.x = -0.25 - swing * 0.45 + e.armPose * 0.35;
  if (p.torso) p.torso.position.y = p.torsoBase + Math.sin(e.phase * 2) * (e.moving ? 0.03 : 0.015) * (e.type === "boss" ? 1.4 : 1);
  if (p.jaw) p.jaw.rotation.x = (p.jawBase || 0.15) + Math.sin(visualTime * 3 + e.seed) * 0.06 + (e.jawOpen || 0);
  if (e.dying) {
    e.mesh.rotation.x = Math.min(1.15, (e.mesh.rotation.x || 0) + dt * 2.4);
  } else if (e.staggered) {
    e.mesh.rotation.x = 0.28;
    e.mesh.rotation.z = Math.sin(visualTime * 10) * 0.05;
  } else {
    e.mesh.rotation.x = 0;
    e.mesh.rotation.z = 0;
  }
}

function face(e, tx, tz, dt, rate) {
  const target = Math.atan2(tx - e.x, tz - e.z);
  let d = target - e.yaw;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  e.yaw += d * Math.min(1, dt * (rate || 6));
  e.mesh.rotation.y = e.yaw;
}

function steer(e, tx, tz) {
  let dx = tx - e.x, dz = tz - e.z;
  const len = Math.hypot(dx, dz) || 1;
  dx /= len; dz /= len;
  const spd = e.speed * (e.enraged ? 1.28 : 1) * (e.staggered ? 0 : 1);
  const nx = e.x + dx * 0.8, nz = e.z + dz * 0.8;
  if (overlapInfo(nx, e.y, nz, e.radius, e.height * 0.6)) {
    const lx = -dz, lz = dx;
    if (!overlapInfo(e.x + lx * 0.8, e.y, e.z + lz * 0.8, e.radius, e.height * 0.6)) { dx = lx; dz = lz; }
    else if (!overlapInfo(e.x - lx * 0.8, e.y, e.z - lz * 0.8, e.radius, e.height * 0.6)) { dx = -lx; dz = -lz; }
    else { dx = 0; dz = 0; }
  }
  e.vx = dx * spd;
  e.vz = dz * spd;
  e.moving = spd > 0.2 && (dx !== 0 || dz !== 0);
}

function launchFire(e, spread) {
  if (!e.parts || !e.parts.mouth) return;
  e.mesh.position.set(e.x, e.y, e.z);
  e.mesh.rotation.y = e.yaw;
  e.mesh.updateMatrixWorld(true);
  e.parts.mouth.getWorldPosition(A);
  const tx = player.x - A.x;
  const ty = player.y + 1.15 - A.y;
  const tz = player.z - A.z;
  const len = Math.hypot(tx, ty, tz) || 1;
  const j = spread || 0.08;
  const dx = tx / len + (Math.random() - 0.5) * j;
  const dy = ty / len + (Math.random() - 0.5) * j * 0.4;
  const dz = tz / len + (Math.random() - 0.5) * j;
  const sp = e.type === "boss" ? 17 : 15.5;
  const dmg = e.type === "boss" ? 16 : 13;
  spawnProj("fire", A.x + dx * 0.8, A.y + dy * 0.4, A.z + dz * 0.8, dx * sp, dy * sp, dz * sp, dmg, "enemy", 0.28);
  audio.fireball();
  burst(sparkP, A.x, A.y, A.z, 6, 3, [1, 0.4, 0.1], 0.25, 0.4);
}

function updateEnemies(dt) {
  const lesser = enemies.filter((e) => !e.dying && e.type !== "boss").length;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    e.px = e.x; e.py = e.y; e.pz = e.z;
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.dying) {
      e.removeT -= dt;
      animateCreature(e, dt);
      applyFlash(e);
      if (e.removeT <= 0) e.remove = true;
      continue;
    }
    e.stateT -= dt;
    e.attackCd -= dt;
    if (e.type === "boss") { e.slamCd -= dt; e.volleyCd -= dt; }
    const dx = player.x - e.x, dz = player.z - e.z;
    const dist = Math.hypot(dx, dz);
    e.armTarget = 0;
    e.jawOpen = 0;
    if (e.state === "stagger") {
      e.staggered = true;
      e.vx = 0; e.vz = 0; e.moving = false;
      face(e, player.x, player.z, dt, 3);
      if (e.stateT <= 0) {
        if (e.type === "boss" && e.finalStagger) e.stateT = 1;
        else { e.staggered = false; e.state = "chase"; e.enraged = true; }
      }
    } else if (e.state === "windup") {
      e.vx *= 0.8; e.vz *= 0.8; e.moving = false;
      face(e, player.x, player.z, dt, 8);
      e.armTarget = -1.35;
      e.jawOpen = e.type === "boss" ? 0.55 : 0.25;
      if (e.stateT <= 0) {
        if (e.type === "boss" && e.windKind === "volley") {
          launchFire(e, 0.05);
          launchFire(e, 0.16);
          launchFire(e, 0.16);
          e.volleyCd = 3.1;
        } else if (e.type === "boss" && e.windKind === "slam") {
          doSlam(e);
          e.slamCd = 7.2;
        } else if (e.type === "husk" || dist < 2.4) {
          if (dist < (e.type === "boss" ? 3.6 : 2.15)) damagePlayer(e.type === "boss" ? 24 : e.type === "imp" ? 15 : 11);
          e.attackCd = e.type === "husk" ? 0.75 : 1.1;
        } else {
          launchFire(e, 0.1);
          e.attackCd = e.enraged ? 1.7 : 2.35;
        }
        e.state = "recover";
        e.stateT = 0.28;
      }
    } else if (e.state === "recover") {
      e.vx = 0; e.vz = 0; e.moving = false;
      face(e, player.x, player.z, dt, 5);
      if (e.stateT <= 0) e.state = "chase";
    } else {
      let tx = player.x, tz = player.z;
      if (e.type === "boss") {
        if (player.z > -2) { tx = clamp(player.x, -11, 11); tz = -6.2; }
        else { tx = player.x + Math.sin(simTime * 0.45) * 3.5; tz = player.z; }
        tx = clamp(tx, -13, 13);
        tz = clamp(tz, -16, -4);
        if (dist < 7 && player.z < -2) { tx = e.x + Math.cos(simTime * 0.6) * 4; tz = e.z; }
      } else if (e.type === "imp") {
        if (dist < 6) { tx = e.x - dx / (dist || 1) * 2; tz = e.z - dz / (dist || 1) * 2; }
        else if (dist > 14) { /* approach */ }
        else { tx = player.x + Math.cos(simTime + e.seed) * 2.5; tz = player.z + Math.sin(simTime * 0.8 + e.seed) * 2.5; }
      }
      if (!e.staggered) steer(e, tx, tz);
      face(e, player.x, player.z, dt, e.type === "husk" ? 8 : 5);
      if (e.attackCd <= 0 && e.stateT <= 0) {
        if (e.type === "boss") {
          if (dist < 6.2 && e.slamCd <= 0 && player.z < 1) { e.state = "windup"; e.stateT = 0.72; e.windKind = "slam"; e.vx = 0; e.vz = 0; }
          else if (dist < 28 && e.volleyCd <= 0) { e.state = "windup"; e.stateT = 0.42; e.windKind = "volley"; }
          else if (dist < 3.5) { e.state = "windup"; e.stateT = 0.32; e.windKind = "melee"; }
        } else if (e.type === "husk") {
          if (dist < 2.0) { e.state = "windup"; e.stateT = 0.22; e.windKind = "melee"; }
          else if (dist < 8 && Math.random() < 0.02) { e.vx *= 2.4; e.vz *= 2.4; }
        } else if (dist < 2.15) {
          e.state = "windup"; e.stateT = 0.28; e.windKind = "melee";
        } else if (dist < 20) {
          e.state = "windup"; e.stateT = 0.34; e.windKind = "fire";
        }
      }
    }
    let vy = e.y <= 0.02 ? -3 : e.vy || 0;
    if (e.y > 0.05) vy -= 21 * dt;
    e.vy = vy;
    const moved = moveBody(e.x, e.y, e.z, e.vx, e.vy, e.vz || 0, dt, e.radius, e.height);
    e.x = moved.px; e.y = moved.py; e.z = moved.pz; e.vy = moved.vy;
    if (e.type === "boss" && e.z > -3.2) e.z = -3.2;
    animateCreature(e, dt);
    applyFlash(e);
  }
  for (let i = 0; i < enemies.length; i++) {
    for (let j = i + 1; j < enemies.length; j++) {
      const a = enemies[i], b = enemies[j];
      if (a.dying || b.dying) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      const min = a.radius + b.radius * 0.85;
      if (d > 0.001 && d < min) {
        const push = (min - d) * 0.5;
        const nx = dx / d, nz = dz / d;
        if (a.type !== "boss") { a.x -= nx * push; a.z -= nz * push; }
        if (b.type !== "boss") { b.x += nx * push; b.z += nz * push; }
      }
    }
  }
  if (mode === "play" && boss && !boss.dying) {
    spawnT -= dt;
    if (spawnT <= 0 && lesser < 6) {
      spawnT = 6.5;
      const pads = [[-16, 15], [16, 14], [-16, -1], [16, 2], [0, -16], [-8, 16], [8, -15]];
      let best = pads[0], bd = -1;
      for (const p of pads) {
        const d = Math.hypot(p[0] - player.x, p[1] - player.z);
        if (d > bd && !inLava(p[0], p[1])) { bd = d; best = p; }
      }
      if (bd > 7) {
        spawnEnemy(Math.random() < 0.55 ? "imp" : "husk", best[0], best[1]);
        burst(sparkP, best[0], 1.2, best[1], 12, 4, [0.4, 0.8, 1], 0.4, 1);
      }
    }
  }
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].remove) {
      const e = enemies[i];
      scene.remove(e.mesh);
      e.mesh.traverse((o) => { if (o.material && o.material.dispose && o.userData.em) o.material.dispose(); });
      if (e === boss) boss = null;
      enemies.splice(i, 1);
    }
  }
}

function doSlam(e) {
  slamRing.visible = true;
  slamRing.position.set(e.x, 0.08, e.z);
  slamRing.scale.setScalar(1);
  slamRing.material.opacity = 0.9;
  slamRing.userData.life = 0.45;
  slamRing.userData.grow = 8.5;
  const d = Math.hypot(player.x - e.x, player.z - e.z);
  if (player.onGround && d < 7.2) damagePlayer(28 * (1 - d / 8));
  audio.explode();
  shake = Math.min(0.4, shake + 0.18);
  burst(sparkP, e.x, 0.4, e.z, 18, 8, [1, 0.35, 0.08], 0.4, 0.8);
}

function damagePlayer(amount) {
  if (amount <= 0 || invuln > 0 || mode !== "play" || winT > 0) return;
  let d = amount;
  if (player.armor > 0) {
    const abs = Math.min(player.armor, d * 0.6);
    player.armor -= abs;
    d -= abs;
  }
  player.hp -= d;
  hurtFlash = 1;
  shake = Math.min(0.45, shake + 0.08 + amount * 0.003);
  audio.hurt();
  if (player.hp <= 0) {
    player.hp = 0;
    if (lives > 0) {
      lives--;
      mode = "down";
      downT = 1.05;
      audio.down();
      shout("LIFE LOST");
      audio.chaingun(false);
    } else {
      mode = "dead";
      showEnd(false);
      audio.die();
    }
  }
}

function dmgMul() { return berserk > 0 ? 1.45 : 1; }

function damageEnemy(e, dmg, x, y, z) {
  if (!e || e.dying || mode !== "play") return;
  dmg *= dmgMul();
  if (e.staggered && e.type === "boss") dmg *= 1.55;
  e.hp -= dmg;
  e.hitFlash = 0.09;
  shotHits++;
  hitMarkerT = 0.07;
  burst(bloodP, x, y, z, 8, 3.5, [0.55, 0.02, 0.03], 0.35, 0.6);
  if (e.type === "boss") {
    const r = Math.max(0, e.hp) / e.maxHp;
    if (r <= 0.18 && !e.finalStagger) { e.finalStagger = true; startStagger(e, 99); shout("EXECUTE"); }
    else if (r <= 0.36 && !e.st2) { e.st2 = true; startStagger(e, 2.3); shout("STAGGERED"); }
    else if (r <= 0.66 && !e.st1) { e.st1 = true; startStagger(e, 2.0); shout("STAGGERED"); }
  } else if (!e.didStagger && e.hp > 0 && e.hp <= e.maxHp * e.staggerPct) {
    e.didStagger = true;
    startStagger(e, e.type === "husk" ? 3.2 : 4.1);
  }
  if (e.hp <= 0) killEnemy(e, false);
}
function startStagger(e, time) {
  if (e.dying) return;
  e.staggered = true;
  e.state = "stagger";
  e.stateT = time;
  e.vx = 0; e.vz = 0;
}
function killEnemy(e, glory) {
  if (e.dying) return;
  e.dying = true;
  e.staggered = false;
  e.hp = 0;
  kills++;
  fury = Math.min(100, fury + (glory ? 32 : 9));
  if (fury >= 100 && berserk <= 0) { berserk = 5.5; fury = 40; shout("BERSERK"); }
  const gy = e.y + (e.type === "boss" ? 2.4 : 1.1);
  spawnGibs(e.x, gy, e.z, e.type === "boss" ? 14 : 7, e.type === "boss" ? 0.55 : 0.28);
  burst(bloodP, e.x, gy, e.z, glory ? 28 : 14, 6, [0.6, 0.02, 0.04], 0.5, 1);
  if (glory) {
    glories++;
    player.hp = Math.min(100, player.hp + (e.type === "boss" ? 45 : 25));
    player.armor = Math.min(100, player.armor + (e.type === "boss" ? 18 : 8));
    ammo.shells = Math.min(ammoMax.shells, ammo.shells + 8);
    ammo.cells = Math.min(ammoMax.cells, ammo.cells + 22);
    ammo.bullets = Math.min(ammoMax.bullets, ammo.bullets + 36);
    if (Math.random() < 0.4) ammo.grenades = Math.min(ammoMax.grenades, ammo.grenades + 1);
    audio.glory();
    shout("GLORY KILL");
    hitstop = e.type === "boss" ? 0.1 : 0.045;
    shake = Math.max(shake, e.type === "boss" ? 0.4 : 0.16);
    e.mesh.visible = false;
    e.removeT = 0.08;
    spawnDecal(e.x, 0.04, e.z, 0, 1, 0, "blood");
  } else {
    audio.melee();
    e.removeT = 0.8;
    if (Math.random() < 0.75) {
      const kind = player.hp < 55 ? "hp" : (Math.random() < 0.5 ? "shells" : "cells");
      spawnPickup(kind, e.x + (Math.random() - 0.5), e.z + (Math.random() - 0.5), 0.45);
    }
  }
  if (e.type === "boss") {
    winT = 1.45;
    explode(e.x, e.y + 2, e.z, 5.5, 0, false);
    audio.roar();
    if (mode !== "play") {
      mode = "play";
      player.hp = Math.max(1, player.hp);
      invuln = Math.max(invuln, 2);
    }
  }
}

function spawnGibs(x, y, z, n, scale) {
  let left = n;
  for (let i = 0; i < gibs.length && left > 0; i++) {
    const g = gibs[i];
    if (g.alive) continue;
    g.alive = true;
    g.life = 1.4 + Math.random() * 0.6;
    g.mesh.visible = true;
    g.mesh.position.set(x, y, z);
    g.mesh.scale.setScalar(scale * (0.6 + Math.random()));
    g.vx = (Math.random() - 0.5) * 7;
    g.vy = 2 + Math.random() * 5;
    g.vz = (Math.random() - 0.5) * 7;
    left--;
  }
}
function spawnDecal(x, y, z, nx, ny, nz, kind) {
  let d = null;
  for (let i = 0; i < decals.length; i++) if (decals[i].life <= 0) { d = decals[i]; break; }
  if (!d) d = decals[0];
  d.life = kind === "blood" ? 10 : 7;
  d.mesh.visible = true;
  d.mesh.material.map = kind === "blood" ? bloodDecalMap : scorchMap;
  d.mesh.material.opacity = 0.9;
  d.mesh.position.set(x + nx * 0.03, Math.max(0.03, y + ny * 0.03), z + nz * 0.03);
  d.mesh.lookAt(x - nx, y - ny, z - nz);
  d.mesh.rotateZ(Math.random() * 3);
  d.mesh.scale.setScalar(kind === "blood" ? 0.7 + Math.random() * 0.9 : 0.55 + Math.random() * 0.5);
}
function spawnTracer(x0, y0, z0, x1, y1, z1, color) {
  let t = null;
  for (let i = 0; i < tracers.length; i++) if (tracers[i].life <= 0) { t = tracers[i]; break; }
  if (!t) t = tracers[0];
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz) || 0.001;
  t.mesh.visible = true;
  t.mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  t.mesh.scale.set(1, 1, len);
  T1.set(0, 0, 1); T2.set(dx / len, dy / len, dz / len);
  t.mesh.quaternion.setFromUnitVectors(T1, T2);
  t.mesh.material.color.setHex(color);
  t.life = 0.04;
}

function spawnProj(kind, x, y, z, vx, vy, vz, dmg, team, radius) {
  let p = null;
  for (let i = 0; i < projs.length; i++) if (!projs[i].alive && projs[i].kind === kind) { p = projs[i]; break; }
  if (!p) return;
  p.alive = true;
  p.x = x; p.y = y; p.z = z;
  p.vx = vx; p.vy = vy; p.vz = vz;
  p.dmg = dmg; p.team = team; p.radius = radius || 0.2;
  p.life = kind === "grenade" ? 1.15 : kind === "rocket" ? 2.4 : 2.6;
  p.mesh.visible = true;
  p.mesh.position.set(x, y, z);
}
function killProj(p) { p.alive = false; p.mesh.visible = false; }

function explode(x, y, z, radius, dmg, hurtPlayer) {
  audio.explode();
  shake = Math.min(0.5, shake + 0.12 + radius * 0.02);
  burst(sparkP, x, y, z, 22, 9, [1, 0.45, 0.12], 0.45, 0.7);
  burst(bloodP, x, y, z, 8, 4, [0.4, 0.05, 0.02], 0.3, 0.5);
  spawnDecal(x, 0.05, z, 0, 1, 0, "scorch");
  muzzleLight.position.set(x, y, z);
  muzzleLight.intensity = 30;
  if (dmg > 0) {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dying) continue;
      const d = Math.hypot(e.x - x, e.y + 1 - y, e.z - z);
      if (d < radius) damageEnemy(e, dmg * (1 - d / radius), e.x, e.y + 1, e.z);
    }
    if (hurtPlayer) {
      const d = Math.hypot(player.x - x, player.y + 1 - y, player.z - z);
      if (d < radius) damagePlayer(dmg * (1 - d / radius) * 0.7);
    }
  }
}

function updateProjs(dt) {
  for (let i = 0; i < projs.length; i++) {
    const p = projs[i];
    if (!p.alive) continue;
    if (p.grav) p.vy -= 16 * dt;
    const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
    p.life -= dt;
    let hit = null;
    if (p.team === "player") {
      for (let k = 0; k < enemies.length; k++) {
        const e = enemies[k];
        if (e.dying) continue;
        const spheres = spheresOf(e);
        for (let s = 0; s < spheres.length; s++) {
          const dx = nx - e.x, dy = ny - spheres[s].y, dz = nz - e.z;
          if (dx * dx + dy * dy + dz * dz < (spheres[s].r + p.radius) * (spheres[s].r + p.radius)) { hit = e; break; }
        }
        if (hit) break;
      }
    } else {
      const dx = nx - player.x, dy = ny - (player.y + 1.0), dz = nz - player.z;
      if (dx * dx + dy * dy + dz * dz < 0.55 * 0.55) {
        damagePlayer(p.dmg);
        burst(sparkP, nx, ny, nz, 8, 3, [1, 0.4, 0.1], 0.25, 0.4);
        killProj(p);
        continue;
      }
    }
    const world = overlapInfo(nx, ny - 0.15, nz, p.radius, 0.3);
    if (p.kind === "grenade") {
      p.x = nx; p.y = ny; p.z = nz;
      if (p.y < 0.28) { p.y = 0.28; p.vy = Math.abs(p.vy) * 0.42; p.vx *= 0.72; p.vz *= 0.72; }
      if (world) {
        p.x += world.nx * (world.pen + 0.02);
        p.z += world.nz * (world.pen + 0.02);
        const vn = p.vx * world.nx + p.vz * world.nz;
        if (vn < 0) { p.vx -= 1.5 * vn * world.nx; p.vz -= 1.5 * vn * world.nz; }
      }
      if (hit || p.life <= 0) { explode(p.x, p.y, p.z, 4.3, 78, true); killProj(p); continue; }
    } else if (hit) {
      if (p.kind === "rocket") explode(nx, ny, nz, 4.4, p.dmg, true);
      else {
        damageEnemy(hit, p.dmg, nx, ny, nz);
        burst(sparkP, nx, ny, nz, 5, 2, p.kind === "plasma" ? [0.5, 0.9, 1] : [1, 0.4, 0.1], 0.2, 0.3);
      }
      killProj(p);
      continue;
    } else if (world || p.life <= 0) {
      if (p.kind === "rocket") explode(p.x, p.y, p.z, 4.2, p.dmg * 0.65, true);
      else if (p.kind === "fire") burst(sparkP, nx, ny, nz, 8, 3, [1, 0.35, 0.08], 0.25, 0.5);
      else burst(sparkP, nx, ny, nz, 4, 2, [0.5, 1, 1], 0.15, 0.2);
      if (world) spawnDecal(nx, ny, nz, world.nx, 0, world.nz, "scorch");
      killProj(p);
      continue;
    } else {
      p.x = nx; p.y = ny; p.z = nz;
    }
    if (p.kind !== "grenade" && Math.random() < 0.7) {
      const col = p.kind === "plasma" ? [0.4, 0.85, 1] : p.kind === "rocket" ? [1, 0.6, 0.2] : [1, 0.35, 0.05];
      burst(sparkP, p.x, p.y, p.z, 1, 0.4, col, 0.18, 0.2);
    }
    p.mesh.position.set(p.x, p.y, p.z);
    if (p.kind === "rocket" || p.kind === "plasma") p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
    p.mesh.rotation.z += dt * 8;
  }
}

function spawnPickup(type, x, z, y) {
  let p = null;
  for (let i = 0; i < pickups.length; i++) if (!pickups[i].alive) { p = pickups[i]; break; }
  if (!p) {
    if (pickups.length > 14) return;
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), mats.pickup.clone());
    mesh.castShadow = false;
    scene.add(mesh);
    p = { mesh, alive: false };
    pickups.push(p);
  }
  p.alive = true;
  p.type = type;
  p.x = x; p.y = y == null ? 0.55 : y; p.z = z;
  p.life = 16;
  p.mesh.visible = true;
  const col = type === "hp" ? 0x66ff88 : type === "armor" ? 0x79e7ff : type === "rockets" || type === "grenade" ? 0xff8844 : 0xffd15a;
  p.mesh.material.color.setHex(col);
  p.mesh.material.emissive.setHex(col);
}
function updatePickups(dt) {
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (!p.alive) continue;
    p.life -= dt;
    const dx = player.x - p.x, dy = player.y + 0.8 - p.y, dz = player.z - p.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 3.2 && d > 0.001) {
      p.x += (dx / d) * dt * 5;
      p.z += (dz / d) * dt * 5;
      p.y += dy * dt * 3;
    }
    if (d < 1.15) {
      if (p.type === "hp") player.hp = Math.min(100, player.hp + 18);
      else if (p.type === "armor") player.armor = Math.min(100, player.armor + 20);
      else if (p.type === "shells") ammo.shells = Math.min(ammoMax.shells, ammo.shells + 8);
      else if (p.type === "cells") ammo.cells = Math.min(ammoMax.cells, ammo.cells + 30);
      else if (p.type === "bullets") ammo.bullets = Math.min(ammoMax.bullets, ammo.bullets + 40);
      else if (p.type === "rockets") ammo.rockets = Math.min(ammoMax.rockets, ammo.rockets + 2);
      else if (p.type === "grenade") ammo.grenades = Math.min(ammoMax.grenades, ammo.grenades + 1);
      audio.pickup();
      p.alive = false;
      p.mesh.visible = false;
      continue;
    }
    if (p.life <= 0) { p.alive = false; p.mesh.visible = false; continue; }
    p.mesh.position.set(p.x, p.y + Math.sin(visualTime * 3 + p.x) * 0.08, p.z);
    p.mesh.rotation.y += dt * 2;
    p.mesh.material.opacity = p.life < 3 ? 0.35 + Math.sin(visualTime * 16) * 0.35 : 1;
    p.mesh.material.transparent = true;
  }
}

function canGlory(e) {
  if (!e || e.dying || !e.staggered) return false;
  if (e.type === "boss") return e.hp / e.maxHp <= 0.2;
  return true;
}
function gloryTarget() {
  let best = null, bestD = 1e9;
  flatForward(A);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!canGlory(e)) continue;
    const dx = e.x - player.x, dz = e.z - player.z;
    const d = Math.hypot(dx, dz);
    const reach = e.type === "boss" ? 4.3 : 2.75;
    if (d > reach || d < 0.001) continue;
    const dot = (dx * A.x + dz * A.z) / d;
    if (dot < 0.2) continue;
    if (d < bestD) { best = e; bestD = d; }
  }
  return best;
}
function meleeTarget() {
  let best = null, bestD = 2.35;
  flatForward(A);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dying) continue;
    const dx = e.x - player.x, dz = e.z - player.z;
    const d = Math.hypot(dx, dz);
    if (d > bestD || d < 0.001) continue;
    if ((dx * A.x + dz * A.z) / d < 0.15) continue;
    best = e; bestD = d;
  }
  return best;
}

function melee() {
  if (mode !== "play" || paused || player.busy > 0 || player.meleeCd > 0) return;
  const g = gloryTarget();
  if (g) {
    player.busy = 0.46;
    player.meleeCd = 0.48;
    const dx = g.x - player.x, dz = g.z - player.z;
    const d = Math.hypot(dx, dz) || 1;
    player.lungeX = g.x - (dx / d) * (g.radius * 0.75 + 0.35);
    player.lungeZ = g.z - (dz / d) * (g.radius * 0.75 + 0.35);
    player.gloryVictim = g;
    player.gloryAt = 0.14;
    player.fistT = 0.46;
    audio.melee();
    return;
  }
  player.busy = 0.2;
  player.meleeCd = 0.38;
  player.fistT = 0.2;
  const e = meleeTarget();
  audio.melee();
  if (e) {
    damageEnemy(e, 44, e.x, e.y + 1.1, e.z);
    shake = Math.max(shake, 0.08);
  }
}

function tryJump() {
  if (mode !== "play" || paused || player.busy > 0) return;
  if (player.onGround) {
    player.vy = 8.75;
    player.onGround = false;
    player.jumps = 1;
    audio.jump();
  } else if (player.jumps < 2) {
    player.vy = 7.7;
    player.jumps = 2;
    audio.jump();
    burst(sparkP, player.x, player.y + 0.1, player.z, 6, 2, [1, 0.6, 0.3], 0.25, 0.2);
  }
}
function tryDash() {
  if (mode !== "play" || paused || player.busy > 0 || player.dashCd > 0) return;
  flatForward(A);
  rightDir(B);
  let x = 0, z = 0;
  if (keys.has("KeyW")) { x += A.x; z += A.z; }
  if (keys.has("KeyS")) { x -= A.x; z -= A.z; }
  if (keys.has("KeyD")) { x += B.x; z += B.z; }
  if (keys.has("KeyA")) { x -= B.x; z -= B.z; }
  if (x === 0 && z === 0) { x = A.x; z = A.z; }
  const len = Math.hypot(x, z) || 1;
  player.dashX = (x / len) * 23.5;
  player.dashZ = (z / len) * 23.5;
  player.dashT = 0.16;
  player.dashCd = 0.8;
  invuln = Math.max(invuln, 0.15);
  fovKick = 9;
  audio.dash();
  burst(sparkP, player.x, player.y + 1, player.z, 8, 4, [0.7, 0.9, 1], 0.2, 0.2);
}

function ammoKey() {
  return curW === 1 ? "shells" : curW === 2 ? "cells" : curW === 3 ? "bullets" : "rockets";
}
function switchTo(i) {
  let n = ((i - 1) % 4 + 4) % 4 + 1;
  if (n === curW || switchT > 0 || player.busy > 0) return;
  nextW = n;
  switchT = 0.18;
}
function showWeapon(i) {
  const w = camera.userData.weapons;
  for (let k = 1; k <= 4; k++) w[k].visible = k === i;
  w.fist.visible = false;
  curW = i;
}

function tryFire(edge) {
  if (mode !== "play" || paused || player.busy > 0 || switchT > 0) return;
  if (player.fireCd > 0) return;
  const key = ammoKey();
  if (ammo[key] <= 0) {
    if (player.dryCd <= 0) { audio.dry(); player.dryCd = 0.22; }
    return;
  }
  if ((curW === 1 || curW === 4) && !edge) return;
  if (curW === 1) fireShotgun();
  else if (curW === 2) firePlasma();
  else if (curW === 3) fireChain();
  else fireRocket();
}
function aimPoint(maxDist) {
  eyePos(A);
  aimDir(B);
  const world = raycastWorld(A.x, A.y, A.z, B.x, B.y, B.z, maxDist);
  const hit = rayEnemies(A.x, A.y, A.z, B.x, B.y, B.z, world ? world.t : maxDist);
  const t = hit ? hit.t : world ? world.t : maxDist;
  return C.copy(A).addScaledVector(B, t);
}
function muzzleOrigin(out) {
  eyePos(A);
  aimDir(B);
  rightDir(D);
  return out.copy(A).addScaledVector(B, 0.65).addScaledVector(D, 0.16).add(E.set(0, -0.08, 0));
}
function fireShotgun() {
  ammo.shells--;
  player.fireCd = 0.62;
  shots++;
  flashT = 0.045;
  fovKick = Math.min(8, fovKick + 2.2);
  shake = Math.min(0.3, shake + 0.05);
  hitstop = 0.028;
  audio.shotgun();
  eyePos(A);
  aimDir(B);
  muzzleLight.position.copy(A);
  muzzleLight.intensity = 36;
  const wep = camera.userData.weapons[1];
  if (wep.userData.pump) wep.userData.pump.position.z = wep.userData.pumpBase + 0.08;
  for (let i = 0; i < 9; i++) {
    const spread = 0.072;
    D.copy(B);
    D.x += (Math.random() - 0.5) * spread;
    D.y += (Math.random() - 0.5) * spread;
    D.z += (Math.random() - 0.5) * spread;
    D.normalize();
    const world = raycastWorld(A.x, A.y, A.z, D.x, D.y, D.z, 40);
    const maxT = world ? world.t : 40;
    const hit = rayEnemies(A.x, A.y, A.z, D.x, D.y, D.z, maxT);
    const t = hit ? hit.t : maxT;
    const hx = A.x + D.x * t, hy = A.y + D.y * t, hz = A.z + D.z * t;
    if (i % 2 === 0) spawnTracer(A.x + B.x * 0.4, A.y - 0.1, A.z + B.z * 0.4, hx, hy, hz, 0xffd2a0);
    if (hit) {
      const fall = clamp(1 - hit.t / 26, 0.4, 1);
      damageEnemy(hit.e, 9 * fall, hx, hy, hz);
    } else if (world) {
      spawnDecal(world.x, world.y, world.z, world.nx, world.ny, world.nz, "scorch");
      burst(sparkP, world.x, world.y, world.z, 3, 2.5, [1, 0.7, 0.4], 0.15, 0.4);
    }
  }
}
function firePlasma() {
  ammo.cells--;
  player.fireCd = 0.1;
  shots++;
  flashT = 0.03;
  audio.plasma();
  const target = aimPoint(70);
  muzzleOrigin(A);
  B.copy(target).sub(A).normalize();
  spawnProj("plasma", A.x, A.y, A.z, B.x * 48, B.y * 48, B.z * 48, 16, "player", 0.12);
  muzzleLight.position.copy(eyePos(C));
  muzzleLight.intensity = 16;
}
function fireChain() {
  ammo.bullets--;
  player.fireCd = 0.055;
  shots++;
  flashT = 0.02;
  chainFiring = true;
  const wep = camera.userData.weapons[3];
  wep.userData.spinRate = 28;
  eyePos(A);
  aimDir(B);
  D.copy(B);
  D.x += (Math.random() - 0.5) * 0.04;
  D.y += (Math.random() - 0.5) * 0.04;
  D.z += (Math.random() - 0.5) * 0.04;
  D.normalize();
  const world = raycastWorld(A.x, A.y, A.z, D.x, D.y, D.z, 55);
  const maxT = world ? world.t : 55;
  const hit = rayEnemies(A.x, A.y, A.z, D.x, D.y, D.z, maxT);
  const t = hit ? hit.t : maxT;
  const hx = A.x + D.x * t, hy = A.y + D.y * t, hz = A.z + D.z * t;
  spawnTracer(A.x, A.y - 0.05, A.z, hx, hy, hz, 0xffe08a);
  if (hit) damageEnemy(hit.e, 7, hx, hy, hz);
  else if (world) {
    if (Math.random() < 0.35) spawnDecal(world.x, world.y, world.z, world.nx, world.ny, world.nz, "scorch");
    burst(sparkP, world.x, world.y, world.z, 2, 2, [1, 0.8, 0.4], 0.12, 0.3);
  }
  if (Math.random() < 0.25) {
    muzzleLight.position.copy(A);
    muzzleLight.intensity = 12;
  }
}
function fireRocket() {
  ammo.rockets--;
  player.fireCd = 0.78;
  shots++;
  flashT = 0.05;
  shake = Math.min(0.25, shake + 0.06);
  audio.rocket();
  const target = aimPoint(80);
  muzzleOrigin(A);
  B.copy(target).sub(A).normalize();
  spawnProj("rocket", A.x, A.y, A.z, B.x * 30, B.y * 30, B.z * 30, 120, "player", 0.2);
}
function throwGrenade() {
  if (mode !== "play" || paused || player.busy > 0 || ammo.grenades <= 0 || player.grenCd > 0) return;
  ammo.grenades--;
  player.grenCd = 0.5;
  audio.rocket();
  eyePos(A);
  aimDir(B);
  rightDir(D);
  A.addScaledVector(B, 0.5).addScaledVector(D, 0.2);
  spawnProj("grenade", A.x, A.y, A.z, B.x * 12 + D.x, B.y * 12 + 5.5, B.z * 12, 70, "player", 0.18);
}

function updatePlayer(dt) {
  if (keys.has("ArrowLeft")) player.yaw += 1.7 * dt;
  if (keys.has("ArrowRight")) player.yaw -= 1.7 * dt;
  if (keys.has("ArrowUp")) player.pitch += 1.35 * dt;
  if (keys.has("ArrowDown")) player.pitch -= 1.35 * dt;
  player.pitch = clamp(player.pitch, -1.15, 1.15);
  player.px = player.x; player.py = player.y; player.pz = player.z;
  if (player.dashCd > 0) player.dashCd -= dt;
  if (player.fireCd > 0) player.fireCd -= dt;
  if (player.meleeCd > 0) player.meleeCd -= dt;
  if (player.grenCd > 0) player.grenCd -= dt;
  if (player.dryCd > 0) player.dryCd -= dt;
  if (player.busy > 0) player.busy -= dt;
  if (invuln > 0) invuln -= dt;
  if (berserk > 0) berserk -= dt;
  fury = Math.max(0, fury - dt * 5);
  if (player.gloryVictim) {
    player.gloryAt -= dt;
    if (player.gloryAt <= 0) {
      const v = player.gloryVictim;
      player.gloryVictim = null;
      if (v && !v.dying) killEnemy(v, true);
    }
  }
  if (player.busy <= 0) player.lungeX = null;
  if (player.busy > 0 && player.lungeX != null) {
    player.vx = (player.lungeX - player.x) * 12;
    player.vz = (player.lungeZ - player.z) * 12;
  } else if (player.dashT > 0) {
    player.dashT -= dt;
    player.vx = player.dashX;
    player.vz = player.dashZ;
  } else if (player.busy <= 0) {
    flatForward(A);
    rightDir(B);
    let ix = 0, iz = 0;
    if (keys.has("KeyW")) { ix += A.x; iz += A.z; }
    if (keys.has("KeyS")) { ix -= A.x; iz -= A.z; }
    if (keys.has("KeyD")) { ix += B.x; iz += B.z; }
    if (keys.has("KeyA")) { ix -= B.x; iz -= B.z; }
    const len = Math.hypot(ix, iz);
    if (len > 0) { ix /= len; iz /= len; }
    const accel = player.onGround ? 80 : 32;
    player.vx += ix * accel * dt;
    player.vz += iz * accel * dt;
    const fr = player.onGround ? 14 : 2.2;
    const damp = Math.max(0, 1 - fr * dt);
    if (len === 0) { player.vx *= damp; player.vz *= damp; }
    const maxS = 10.4;
    const h = Math.hypot(player.vx, player.vz);
    if (h > maxS) { player.vx = player.vx / h * maxS; player.vz = player.vz / h * maxS; }
  }
  if (player.onGround && player.vy <= 0 && player.busy <= 0) player.vy = -3.5;
  if (!player.onGround) player.vy -= 21 * dt;
  player.vy = Math.max(player.vy, -32);
  const moved = moveBody(player.x, player.y, player.z, player.vx, player.vy, player.vz, dt, PR, PH);
  player.x = moved.px; player.y = moved.py; player.z = moved.pz;
  player.vx = moved.vx; player.vy = moved.vy; player.vz = moved.vz;
  const landed = moved.onGround && !player.onGround && player.vy <= 0;
  player.onGround = moved.onGround;
  if (player.onGround) player.jumps = 0;
  if (landed && Math.abs(player.vy) > 6) shake = Math.min(0.2, shake + 0.05);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dying) continue;
    const dx = player.x - e.x, dz = player.z - e.z;
    const d = Math.hypot(dx, dz) || 0.001;
    const min = PR + e.radius * 0.82;
    if (d < min) {
      player.x += (dx / d) * (min - d);
      player.z += (dz / d) * (min - d);
    }
  }
  const fix = overlapInfo(player.x, player.y, player.z, PR, PH);
  if (fix) { player.x += fix.nx * Math.min(fix.pen, 0.3); player.z += fix.nz * Math.min(fix.pen, 0.3); }
  if (inLava(player.x, player.z) && player.y < 0.28) {
    if ((player.lavaT || 0) <= 0) { damagePlayer(14); player.lavaT = 0.32; burst(sparkP, player.x, 0.3, player.z, 4, 2, [1, 0.4, 0.1], 0.2, 1); }
  }
  if (player.lavaT > 0) player.lavaT -= dt;
  const speed = Math.hypot(player.vx, player.vz);
  if (player.onGround && speed > 1) bobPhase += dt * speed * 1.55;
  if (mouseDown) tryFire(false);
  chainFiring = mouseDown && curW === 3 && ammo.bullets > 0 && player.busy <= 0 && mode === "play";
  if (switchT > 0) {
    const prev = switchT;
    switchT -= dt;
    if (prev > 0.09 && switchT <= 0.09) showWeapon(nextW);
    if (switchT < 0) switchT = 0;
  }
  if (winT > 0) {
    winT -= dt;
    if (winT <= 0 && mode === "play") { mode = "win"; showEnd(true); audio.win(); audio.chaingun(false); }
  }
}

function updateFx(dt) {
  updateParticles(bloodP, dt, 12);
  updateParticles(sparkP, dt, 2);
  shake = Math.max(0, shake - dt * 1.8);
  hurtFlash = Math.max(0, hurtFlash - dt * 1.6);
  fovKick = Math.max(0, fovKick - dt * 18);
  if (hitMarkerT > 0) hitMarkerT -= dt;
  if (toastT > 0) toastT -= dt;
  if (muzzleLight.intensity > 0) muzzleLight.intensity = Math.max(0, muzzleLight.intensity - dt * 220);
  if (flashT > 0) flashT -= dt;
  for (let i = 0; i < gibs.length; i++) {
    const g = gibs[i];
    if (!g.alive) continue;
    g.life -= dt;
    g.vy -= 14 * dt;
    g.mesh.position.x += g.vx * dt;
    g.mesh.position.y += g.vy * dt;
    g.mesh.position.z += g.vz * dt;
    g.mesh.rotation.x += dt * 6;
    if (g.mesh.position.y < 0.08) { g.mesh.position.y = 0.08; g.vy *= -0.3; g.vx *= 0.6; g.vz *= 0.6; }
    if (g.life <= 0) { g.alive = false; g.mesh.visible = false; }
  }
  for (let i = 0; i < tracers.length; i++) {
    if (tracers[i].life > 0) {
      tracers[i].life -= dt;
      tracers[i].mesh.material.opacity = tracers[i].life / 0.04;
      if (tracers[i].life <= 0) tracers[i].mesh.visible = false;
    }
  }
  for (let i = 0; i < decals.length; i++) if (decals[i].life > 0) decals[i].life -= dt;
  if (slamRing && slamRing.userData.life > 0) {
    slamRing.userData.life -= dt;
    const k = 1 + (0.45 - slamRing.userData.life) * (slamRing.userData.grow || 8);
    slamRing.scale.setScalar(Math.max(0.2, k));
    slamRing.material.opacity = Math.max(0, slamRing.userData.life * 2);
    if (slamRing.userData.life <= 0) slamRing.visible = false;
  }
  const w = camera.userData.weapons;
  if (w) {
    const cg = w[3];
    cg.userData.spinRate = Math.max(0, cg.userData.spinRate - dt * 10);
    if (chainFiring) cg.userData.spinRate = 28;
    cg.userData.spin.rotation.z += cg.userData.spinRate * dt;
    const sg = w[1];
    if (sg.userData.pump) sg.userData.pump.position.z = lerp(sg.userData.pump.position.z, sg.userData.pumpBase, Math.min(1, dt * 8));
    for (let k = 1; k <= 4; k++) if (w[k].userData.flash) w[k].userData.flash.visible = flashT > 0 && curW === k;
  }
}

function update(dt) {
  simTime += dt;
  if (mode === "down") {
    downT -= dt;
    updateEnemies(dt);
    updateProjs(dt);
    updateFx(dt);
    audio.chaingun(false);
    if (downT <= 0) respawn();
    return;
  }
  if (mode !== "play") return;
  updatePlayer(dt);
  updateEnemies(dt);
  updateProjs(dt);
  updatePickups(dt);
  updateFx(dt);
  audio.chaingun(chainFiring);
  audio.lowHealth(player.hp > 0 && player.hp < 30 && mode === "play");
  audio.setIntensity(boss && !boss.dying ? 1 - boss.hp / boss.maxHp : 0);
  audio.update();
}

function idle(dt) {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dying) continue;
    e.moving = false;
    animateCreature(e, dt);
  }
  if (slamRing && slamRing.userData.life > 0) slamRing.userData.life = 0;
}

function updateEmbers(dt, embers) {
  const p = embers.userData.pos;
  for (let i = 0; i < p.length; i += 3) {
    p[i + 1] += dt * (0.45 + (i % 5) * 0.05);
    p[i] += Math.sin(visualTime + i) * dt * 0.15;
    if (p[i + 1] > 8) p[i + 1] = 0.15;
  }
  embers.geometry.attributes.position.needsUpdate = true;
}

function renderFrame(alpha) {
  frames++;
  skyMat.uniforms.uTime.value = visualTime;
  lavaMat.uniforms.uTime.value = visualTime;
  portalMat.uniforms.uTime.value = visualTime;
  const x = lerp(player.px, player.x, alpha);
  const y = lerp(player.py, player.y, alpha);
  const z = lerp(player.pz, player.z, alpha);
  const speed = Math.hypot(player.vx, player.vz);
  const bob = player.onGround ? Math.sin(bobPhase) * Math.min(speed, 10) * 0.012 : 0;
  swayX = lerp(swayX, clamp(-mouseDX * 0.0008, -0.08, 0.08), 0.15);
  swayY = lerp(swayY, clamp(-mouseDY * 0.0005, -0.05, 0.05), 0.15);
  mouseDX *= 0.8; mouseDY *= 0.8;
  camera.position.set(x, y + EYE + bob, z);
  if (mode === "title") camera.position.y += Math.sin(visualTime * 1.3) * 0.035;
  camera.rotation.set(player.pitch + swayY - Math.min(0.08, shake * 0.15), player.yaw + swayX, 0, "YXZ");
  if (shake > 0) {
    camera.position.x += Math.sin(visualTime * 73) * shake * 0.18;
    camera.position.y += Math.cos(visualTime * 59) * shake * 0.18;
  }
  const fov = 86 + fovKick;
  if (Math.abs(fov - lastFov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); lastFov = fov; }
  const w = camera.userData.weapons;
  if (w) {
    const drop = switchT > 0 ? Math.sin((switchT / 0.18) * Math.PI) * 0.18 : 0;
    const fist = w.fist;
    const showFist = player.fistT > 0 && player.busy > 0;
    if (player.fistT > 0) player.fistT = Math.max(0, player.fistT - (visualTime ? 0 : 0));
    fist.visible = showFist;
    for (let k = 1; k <= 4; k++) w[k].visible = !showFist && k === curW;
    const gun = w[curW];
    const base = curW === 4 ? [0.42, -0.34, -0.58] : curW === 3 ? [0.46, -0.32, -0.52] : curW === 2 ? [0.4, -0.3, -0.55] : [0.42, -0.3, -0.58];
    const kick = flashT > 0 ? 0.05 : 0;
    gun.position.set(base[0] + swayX, base[1] + bob * 0.4 - drop + swayY, base[2] + kick);
    gun.rotation.set(swayY * 0.4, swayX * 0.6, swayX * -0.3);
    if (showFist) {
      const u = clamp(player.busy / 0.46, 0, 1);
      const punch = Math.sin((1 - u) * Math.PI);
      fist.position.set(0.02 + swayX, -0.2, -0.32 - punch * 0.55);
      fist.rotation.set(-0.4 + punch * 0.6, 0.2, 0.1);
    }
  }
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.mesh.visible) continue;
    e.mesh.position.set(lerp(e.px, e.x, alpha), lerp(e.py, e.y, alpha), lerp(e.pz, e.z, alpha));
    const s = 1 + Math.max(0, e.hitFlash) * 0.06;
    e.mesh.scale.setScalar((e.type === "boss" ? 1 : 1) * s);
  }
  updateHud();
  renderer.render(scene, camera);
}

function updateHud() {
  const hp = Math.max(0, Math.ceil(player.hp));
  hpNum.textContent = String(hp);
  hpNum.className = hp <= 30 ? "low" : hp <= 60 ? "mid" : "";
  armNum.textContent = String(Math.max(0, Math.ceil(player.armor)));
  const key = ammoKey();
  const labels = { shells: "SHELLS", cells: "CELLS", bullets: "BULLETS", rockets: "ROCKETS" };
  ammoNum.textContent = String(ammo[key]);
  ammoLabel.textContent = labels[key];
  grenNum.textContent = String(ammo.grenades);
  livesEl.textContent = String(Math.max(0, lives));
  hpBar.style.width = clamp(player.hp, 0, 100) + "%";
  arBar.style.width = clamp(player.armor, 0, 100) + "%";
  furyBar.style.width = (berserk > 0 ? 100 : fury) + "%";
  const showBoss = boss && !boss.dying && (mode === "play" || mode === "down" || mode === "win");
  bossWrap.classList.toggle("show", !!showBoss);
  if (showBoss) bossBar.style.width = clamp(boss.hp / boss.maxHp, 0, 1) * 100 + "%";
  const low = player.hp > 0 && player.hp <= 30 && (mode === "play" || mode === "down");
  lowEl.classList.toggle("show", low);
  const gt = mode === "play" && !paused ? gloryTarget() : null;
  promptEl.classList.toggle("show", !!gt);
  const aimed = mode === "play" && aimHot();
  crossEl.classList.toggle("hot", aimed);
  hitEl.classList.toggle("on", hitMarkerT > 0);
  dashFill.style.width = (player.dashCd <= 0 ? 100 : (1 - player.dashCd / 0.8) * 100) + "%";
  hurtEl.style.opacity = String(Math.max(hurtFlash * 0.75, low ? 0.38 : 0, mode === "down" ? 0.65 : 0, invuln > 0 && Math.sin(visualTime * 28) > 0 ? 0.18 : 0));
  toastEl.classList.toggle("show", toastT > 0);
  if (boss && !boss.dying && mode !== "title") {
    C.set(boss.x, boss.y + 7.4, boss.z);
    const dx = C.x - camera.position.x, dy = C.y - camera.position.y, dz = C.z - camera.position.z;
    aimDir(B);
    const inFront = dx * B.x + dy * B.y + dz * B.z > 0;
    C.project(camera);
    const w = window.innerWidth, h = window.innerHeight;
    let sx = (C.x * 0.5 + 0.5) * w;
    let sy = (-C.y * 0.5 + 0.5) * h;
    if (!inFront) { sx = w - sx; sy = h * 0.15; }
    sx = clamp(sx, 24, w - 24);
    sy = clamp(sy, 24, h - 24);
    markerEl.classList.add("show");
    markerEl.style.left = sx + "px";
    markerEl.style.top = sy + "px";
    mdistEl.textContent = Math.round(Math.hypot(boss.x - player.x, boss.z - player.z)) + "m";
  } else markerEl.classList.remove("show");
  wepEls.forEach((el, i) => el.classList.toggle("on", i + 1 === curW));
}
function aimHot() {
  eyePos(A);
  aimDir(B);
  const world = raycastWorld(A.x, A.y, A.z, B.x, B.y, B.z, 40);
  const hit = rayEnemies(A.x, A.y, A.z, B.x, B.y, B.z, world ? world.t : 40);
  return !!hit;
}
function shout(text) {
  bannerEl.textContent = text;
  bannerEl.classList.remove("pop");
  void bannerEl.offsetWidth;
  bannerEl.classList.add("pop");
}
function toast(text) {
  toastEl.textContent = text;
  toastT = 3.2;
}

function showEnd(victory) {
  endEl.classList.add("show");
  endEl.classList.toggle("win", victory);
  endEl.classList.toggle("dead", !victory);
  $("endtitle").textContent = victory ? "TITAN SLAIN" : "RIPPED APART";
  $("endkicker").textContent = victory ? "RIFT SEALED" : "THE RIFT HUNGERS";
  $("endsub").textContent = victory ? "The Maw Titan falls back into the fire." : "No lives left. The arena keeps your bones.";
  const t = Math.max(0, simTime);
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const accu = shots > 0 ? Math.round((shotHits / Math.max(1, shots * (curW === 1 ? 3 : 1))) * 100) : 0;
  $("endstats").textContent = `TIME ${m}:${String(s).padStart(2, "0")}    KILLS ${kills}    GLORY ${glories}`;
  audio.chaingun(false);
  chainFiring = false;
  if (document.exitPointerLock) document.exitPointerLock();
}

function respawn() {
  player.x = 0; player.y = 0; player.z = 7.6;
  player.px = 0; player.py = 0; player.pz = 7.6;
  player.vx = player.vy = player.vz = 0;
  player.hp = 85;
  player.armor = Math.max(20, player.armor);
  player.busy = 0;
  player.gloryVictim = null;
  invuln = 2.5;
  mode = "play";
  for (let i = 0; i < projs.length; i++) if (projs[i].team === "enemy") killProj(projs[i]);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.dying) continue;
    const dx = e.x - player.x, dz = e.z - player.z, d = Math.hypot(dx, dz) || 1;
    if (d < 7) { e.x += (dx / d) * (7 - d); e.z += (dz / d) * (7 - d); }
  }
}

function clearTransients() {
  for (let i = 0; i < projs.length; i++) killProj(projs[i]);
  for (let i = 0; i < gibs.length; i++) { gibs[i].alive = false; gibs[i].mesh.visible = false; }
  for (let i = 0; i < decals.length; i++) { decals[i].life = 0; decals[i].mesh.visible = false; }
  for (let i = 0; i < tracers.length; i++) { tracers[i].life = 0; tracers[i].mesh.visible = false; }
  for (let i = 0; i < pickups.length; i++) { pickups[i].alive = false; pickups[i].mesh.visible = false; }
  bloodP.alive.fill(0); sparkP.alive.fill(0);
}

function resetWorld() {
  for (let i = enemies.length - 1; i >= 0; i--) {
    scene.remove(enemies[i].mesh);
    enemies[i].mesh.traverse((o) => { if (o.isMesh && o.material && o.userData.em) o.material.dispose(); });
  }
  enemies.length = 0;
  boss = null;
  clearTransients();
  player.x = 0; player.y = 0; player.z = 9.4;
  player.px = 0; player.py = 0; player.pz = 9.4;
  player.vx = player.vy = player.vz = 0;
  player.yaw = 0; player.pitch = 0.06;
  player.hp = 100; player.armor = 50;
  player.onGround = true; player.jumps = 0;
  player.dashT = 0; player.dashCd = 0; player.busy = 0; player.meleeCd = 0; player.fireCd = 0; player.grenCd = 0; player.fistT = 0;
  player.lungeX = null; player.gloryVictim = null;
  ammo.shells = 32; ammo.cells = 160; ammo.bullets = 220; ammo.rockets = 8; ammo.grenades = 3;
  lives = 2; kills = 0; glories = 0; shots = 0; shotHits = 0;
  fury = 0; berserk = 0; winT = 0; downT = 0; spawnT = 8;
  shake = 0; hurtFlash = 0; invuln = 0; simTime = 0;
  switchT = 0; curW = 1; nextW = 1;
  if (camera.userData.weapons) showWeapon(1);
  spawnEnemy("boss", 0.4, -6.4);
  spawnEnemy("imp", -4.2, 2.6);
  spawnEnemy("imp", 4.6, 1.8);
  spawnEnemy("imp", -8.2, -2.2);
  spawnEnemy("imp", 8.6, -0.6);
  spawnEnemy("husk", -6.4, 6.2);
  spawnEnemy("husk", 6.2, 5.6);
  spawnEnemy("husk", -13.2, 1.2);
  spawnEnemy("husk", 12.6, 3.4);
  spawnPickup("armor", 14.3, 11.2, 2.7);
  spawnPickup("rockets", -14.4, 5.2, 1.9);
  spawnPickup("hp", 6.4, -14.2, 0.5);
  endEl.classList.remove("show", "win", "dead");
  chainFiring = false;
  audio.chaingun(false);
}

function begin() {
  if (mode === "win" || mode === "dead") return;
  const first = mode !== "play";
  mode = "play";
  paused = false;
  pauseEl.classList.remove("show");
  titleEl.style.display = "none";
  document.body.classList.add("playing");
  keys.delete("Space");
  if (!AUTOSTART) {
    audio.start();
    if (first) audio.roar();
  }
  if (first) toast("SLAY THE MAW TITAN");
  if (!AUTOSTART) requestLock();
}
function requestLock() {
  if (canvas.requestPointerLock) {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => { lockRequired = false; });
  }
}
function onLock() {
  const locked = document.pointerLockElement === canvas;
  if (lockRequired && mode === "play" && !locked && !AUTOSTART) {
    paused = true;
    pauseEl.classList.add("show");
    mouseDown = false;
    audio.chaingun(false);
  }
}
function onMouseDown(e) {
  if (e.button === 2) { e.preventDefault(); melee(); return; }
  if (e.button !== 0) return;
  if (mode === "title") { begin(); return; }
  if (paused) { paused = false; pauseEl.classList.remove("show"); requestLock(); return; }
  if (mode === "win" || mode === "dead" || mode === "down") return;
  mouseDown = true;
  audio.start();
  tryFire(true);
  if (lockRequired && document.pointerLockElement !== canvas) requestLock();
}
function onMouseMove(e) {
  if (document.pointerLockElement !== canvas) return;
  const dx = e.movementX || 0, dy = e.movementY || 0;
  player.yaw -= dx * 0.00215;
  player.pitch -= dy * 0.00205;
  player.pitch = clamp(player.pitch, -1.15, 1.15);
  mouseDX += dx; mouseDY += dy;
}
function onKeyDown(e) {
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
  if (e.repeat) { keys.add(e.code); return; }
  keys.add(e.code);
  if (mode === "title" && (e.code === "Enter" || e.code === "Space")) { begin(); keys.delete("Space"); return; }
  if ((mode === "win" || mode === "dead") && (e.code === "KeyR" || e.code === "Enter" || e.code === "Space")) {
    resetWorld();
    mode = "play";
    begin();
    return;
  }
  if (e.code === "KeyR" && mode !== "title") { resetWorld(); mode = "play"; document.body.classList.add("playing"); titleEl.style.display = "none"; toast("SLAY THE MAW TITAN"); return; }
  if (paused || mode !== "play") return;
  if (e.code === "Digit1") switchTo(1);
  else if (e.code === "Digit2") switchTo(2);
  else if (e.code === "Digit3") switchTo(3);
  else if (e.code === "Digit4") switchTo(4);
  else if (e.code === "KeyF") melee();
  else if (e.code === "KeyG") throwGrenade();
  else if (e.code === "Space") tryJump();
  else if (e.code === "ShiftLeft" || e.code === "ShiftRight") tryDash();
  else if (e.code === "Escape") { /* pointer lock exit pauses via event */ }
}

window.__ERRORS = [];
window.addEventListener("error", (ev) => window.__ERRORS.push(String(ev.message)));
window.addEventListener("unhandledrejection", (ev) => window.__ERRORS.push(String(ev.reason)));

try {
  boot();
  mountParticles();
} catch (err) {
  const pre = document.createElement("pre");
  pre.textContent = (err && err.stack) || String(err);
  pre.style.cssText = "position:fixed;inset:0;z-index:20;background:#300;color:#fff;padding:16px;white-space:pre-wrap";
  document.body.appendChild(pre);
  throw err;
}

window.__GAME = {
  get frames() { return frames; },
  state() {
    return {
      mode, paused, frames,
      x: player.x, y: player.y, z: player.z,
      yaw: player.yaw, pitch: player.pitch,
      hp: player.hp, armor: player.armor, lives,
      weapon: curW,
      ammo: { shells: ammo.shells, cells: ammo.cells, bullets: ammo.bullets, rockets: ammo.rockets, grenades: ammo.grenades },
      bossHp: boss && !boss.dying ? boss.hp : 0,
      enemies: enemies.filter((e) => !e.dying).length,
      kills, glories, shots,
    };
  },
};
