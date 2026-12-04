// util.js — random, math, procedural canvas texture generation, shared helpers
import * as THREE from '../../../_shared/three.module.js';

export const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// deterministic PRNG for texture generation (stable visuals)
export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ---- Canvas texture helpers -------------------------------------------------

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function toTex(canvas, { srgb = false, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Build a height field from a callback, derive a normal map from it.
function heightToNormal(height, size, strength = 2.0) {
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      // normal vector
      let nx = -dx, ny = -dy, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Generic procedural material set: cracked/rough surface with veins & specks.
// style: 'stone' | 'metal' | 'flesh' | 'armor' | 'ground'
function buildSurface(style, size = 256) {
  const rng = mulberry32(1337 + style.length * 977);
  const albedo = makeCanvas(size);
  const rough = makeCanvas(size);
  const ac = albedo.getContext('2d');
  const rc = rough.getContext('2d');

  // NOTE: keep albedo fairly bright — these maps are multiplied by material.color,
  // so a dark map * dark tint crushes to black. Bright maps + white-ish tints read well.
  const palettes = {
    stone:  { base: [128, 122, 114], lo: [78, 74, 70],  hi: [186, 178, 164], rough: 205, veins: [70, 60, 50] },
    ground: { base: [110, 96, 82],  lo: [64, 56, 48],  hi: [158, 140, 118], rough: 220, veins: [70, 52, 40] },
    metal:  { base: [120, 118, 112], lo: [72, 70, 66],  hi: [190, 186, 176], rough: 130, veins: [48, 46, 44] },
    armor:  { base: [92, 100, 112],  lo: [52, 58, 68],  hi: [156, 168, 184], rough: 155, veins: [34, 38, 46] },
    flesh:  { base: [168, 78, 66],  lo: [104, 38, 34], hi: [216, 126, 104], rough: 180, veins: [96, 30, 28] },
  };
  const P = palettes[style];

  // fill albedo with mottled base using layered value noise via random blobs
  ac.fillStyle = `rgb(${P.base.join(',')})`;
  ac.fillRect(0, 0, size, size);
  // large soft blotches
  for (let i = 0; i < 90; i++) {
    const x = rng() * size, y = rng() * size, r = rng() * 34 + 6;
    const g = ac.createRadialGradient(x, y, 0, x, y, r);
    const up = rng() > 0.5;
    const col = up ? P.hi : P.lo;
    g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${0.20 + rng() * 0.25})`);
    g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    ac.fillStyle = g;
    ac.beginPath(); ac.arc(x, y, r, 0, Math.PI * 2); ac.fill();
  }
  // fine grain
  const grain = ac.getImageData(0, 0, size, size);
  for (let i = 0; i < grain.data.length; i += 4) {
    const n = (rng() - 0.5) * 34;
    grain.data[i] = clamp(grain.data[i] + n, 0, 255);
    grain.data[i + 1] = clamp(grain.data[i + 1] + n, 0, 255);
    grain.data[i + 2] = clamp(grain.data[i + 2] + n, 0, 255);
  }
  ac.putImageData(grain, 0, 0);

  // cracks / veins (drawn on albedo, fed into height)
  const height = new Float32Array(size * size);
  for (let i = 0; i < height.length; i++) height[i] = rng() * 0.35;
  ac.lineCap = 'round';
  const crackCount = style === 'metal' || style === 'armor' ? 14 : 26;
  for (let i = 0; i < crackCount; i++) {
    let x = rng() * size, y = rng() * size;
    let ang = rng() * Math.PI * 2;
    const segs = randInt(6, 20);
    ac.strokeStyle = `rgba(${P.veins.join(',')},${0.5 + rng() * 0.4})`;
    ac.lineWidth = rng() * 1.6 + 0.4;
    ac.beginPath(); ac.moveTo(x, y);
    for (let s = 0; s < segs; s++) {
      ang += (rng() - 0.5) * 0.9;
      x += Math.cos(ang) * (4 + rng() * 7);
      y += Math.sin(ang) * (4 + rng() * 7);
      ac.lineTo(x, y);
      const ix = ((Math.floor(y) % size) + size) % size;
      const iy = ix;
      // stamp dark along crack into height
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const px = (((Math.floor(x) + ox) % size) + size) % size;
        const py = (((Math.floor(y) + oy) % size) + size) % size;
        height[py * size + px] = Math.min(height[py * size + px], 0.05);
      }
    }
    ac.stroke();
  }
  // specks & rivets for metal/armor
  if (style === 'metal' || style === 'armor') {
    for (let i = 0; i < 30; i++) {
      const x = rng() * size, y = rng() * size, r = rng() * 2.5 + 1.2;
      ac.fillStyle = `rgba(150,150,148,${0.3 + rng() * 0.4})`;
      ac.beginPath(); ac.arc(x, y, r, 0, Math.PI * 2); ac.fill();
      ac.fillStyle = 'rgba(12,12,14,0.6)';
      ac.beginPath(); ac.arc(x + 0.6, y + 0.6, r * 0.5, 0, Math.PI * 2); ac.fill();
    }
    // panel seams
    ac.strokeStyle = 'rgba(10,10,12,0.55)'; ac.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      const p = (i / 4) * size;
      ac.beginPath(); ac.moveTo(p, 0); ac.lineTo(p, size); ac.stroke();
      ac.beginPath(); ac.moveTo(0, p); ac.lineTo(size, p); ac.stroke();
    }
  }
  // blood spatters for flesh
  if (style === 'flesh') {
    for (let i = 0; i < 40; i++) {
      const x = rng() * size, y = rng() * size, r = rng() * 6 + 1;
      ac.fillStyle = `rgba(${40 + rng() * 60},${8},${8},${0.25 + rng() * 0.4})`;
      ac.beginPath(); ac.arc(x, y, r, 0, Math.PI * 2); ac.fill();
    }
  }

  // roughness map: base value + noise, darker where cracks (smoother worn edges)
  rc.fillStyle = `rgb(${P.rough},${P.rough},${P.rough})`;
  rc.fillRect(0, 0, size, size);
  const rimg = rc.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const h = height[y * size + x];
    const v = clamp(P.rough + (rng() - 0.5) * 45 - (0.35 - h) * 30, 40, 245);
    rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = v;
    rimg.data[i + 3] = 255;
  }
  rc.putImageData(rimg, 0, 0);

  const normal = heightToNormal(height, size, style === 'metal' || style === 'armor' ? 1.4 : 2.4);
  return {
    map: toTex(albedo, { srgb: true }),
    roughnessMap: toTex(rough),
    normalMap: toTex(normal),
    normalScale: new THREE.Vector2(0.7, 0.7),
  };
}

// tileable emissive / glow sprite (radial falloff) for particles & lights
let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const size = 128;
  const c = makeCanvas(size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

// soft circular sprite material for additive glows
export function glowMaterial(color, opacity = 1, size = 1) {
  return new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true,
  });
}

// ---- Material library -------------------------------------------------------
let MATS = null;
export function materials() {
  if (MATS) return MATS;
  const stone = buildSurface('stone');
  const ground = buildSurface('ground');
  const metal = buildSurface('metal');
  const armor = buildSurface('armor');
  const flesh = buildSurface('flesh');

  const mk = (s, extra) => new THREE.MeshStandardMaterial(Object.assign({
    map: s.map, roughnessMap: s.roughnessMap, normalMap: s.normalMap,
    normalScale: s.normalScale, roughness: 0.9, metalness: 0.05,
  }, extra || {}));

  MATS = {
    stone: mk(stone, { color: 0xd8d0c4, roughness: 0.92 }),
    stoneDark: mk(stone, { color: 0x8a8278, roughness: 0.95 }),
    ground: mk(ground, { color: 0xc4b09a, roughness: 0.98 }),
    metal: mk(metal, { color: 0xe0dcd2, roughness: 0.55, metalness: 0.55 }),
    metalDark: mk(metal, { color: 0x9a958c, roughness: 0.6, metalness: 0.6 }),
    armor: mk(armor, { color: 0xb8c8dc, roughness: 0.55, metalness: 0.55 }),
    flesh: mk(flesh, { color: 0xf0b0a0, roughness: 0.85, metalness: 0.0 }),
    fleshDark: mk(flesh, { color: 0xc08878, roughness: 0.9 }),
    bone: mk(stone, { color: 0xf0e0c0, roughness: 0.8 }),
    // emissive
    lava: new THREE.MeshStandardMaterial({ color: 0xff5a10, emissive: 0xff3a00, emissiveIntensity: 2.4, roughness: 0.6 }),
    lavaDim: new THREE.MeshStandardMaterial({ color: 0x7a2000, emissive: 0xff2a00, emissiveIntensity: 1.3, roughness: 0.8 }),
    rune: new THREE.MeshBasicMaterial({ color: 0x36d8ff }),
    runeGlow: new THREE.MeshBasicMaterial({ color: 0x9af0ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    greenGlow: new THREE.MeshBasicMaterial({ color: 0x66ff44 }),
    redGlow: new THREE.MeshBasicMaterial({ color: 0xff3020 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xc8a030, emissive: 0x6a4400, emissiveIntensity: 0.4, roughness: 0.5, metalness: 0.8 }),
    eyeGlow: new THREE.MeshBasicMaterial({ color: 0xff5a20 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0a1a22, emissive: 0x0a3a4a, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.4 }),
  };
  return MATS;
}

// reusable geometry helpers
export function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
export function cyl(rt, rb, h, seg = 12) { return new THREE.CylinderGeometry(rt, rb, h, seg); }
export function sph(r, w = 16, h = 12) { return new THREE.SphereGeometry(r, w, h); }
export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
