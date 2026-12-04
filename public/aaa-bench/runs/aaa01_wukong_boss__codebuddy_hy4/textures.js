// Procedural Canvas PBR texture factory — albedo + roughness + normal (sobel from height).
import * as THREE from '../../_shared/three.module.js';

let _seed = 20240607;
function rng() { _seed = (Math.imul(_seed, 1664525) + 1013904223) >>> 0; return _seed / 4294967296; }
const _grids = new Map();
function grid(f) {
  if (!_grids.has(f)) { const a = new Float32Array(f * f); for (let i = 0; i < a.length; i++) a[i] = rng(); _grids.set(f, a); }
  return _grids.get(f);
}
function vnoise(f, x, y) {
  const g = grid(f);
  const X = x * f, Y = y * f, x0 = Math.floor(X), y0 = Math.floor(Y);
  const fx = X - x0, fy = Y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const at = (i, j) => g[(((j % f) + f) % f) * f + (((i % f) + f) % f)];
  const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
function fbm(base, oct, x, y) { let amp = 0.5, sum = 0, f = base; for (let i = 0; i < oct; i++) { sum += amp * vnoise(f, x, y); amp *= 0.5; f *= 2; } return sum; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function makeCanvas(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; return c;
}
function toTex(canvas, srgb, repeat) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// Generic PBR builder. `fields` maps name -> [baseFreq, octaves].
// color(u,v,f): [r,g,b] 0..255 ; rough(u,v,f): 0..1 ; height(u,v,f): 0..1
function buildPBR({ size = 256, repeat = 1, fields, color, rough, height }) {
  const alb = makeCanvas(size), rgh = makeCanvas(size), hgt = makeCanvas(size);
  const aCtx = alb.getContext('2d'), rCtx = rgh.getContext('2d'), hCtx = hgt.getContext('2d');
  const aImg = aCtx.createImageData(size, size), rImg = rCtx.createImageData(size, size), hImg = hCtx.createImageData(size, size);
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const f = {};
      for (const k in fields) f[k] = fbm(fields[k][0], fields[k][1], u, v);
      f.grain = rng();
      const c = color(u, v, f), r = rough(u, v, f) * 255, h = height(u, v, f);
      const i = (y * size + x) * 4, hi = y * size + x;
      H[hi] = h;
      aImg.data[i] = clamp(c[0], 0, 255); aImg.data[i + 1] = clamp(c[1], 0, 255); aImg.data[i + 2] = clamp(c[2], 0, 255); aImg.data[i + 3] = 255;
      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = clamp(r, 0, 255); rImg.data[i + 3] = 255;
      const hv = clamp(h * 255, 0, 255); hImg.data[i] = hImg.data[i + 1] = hImg.data[i + 2] = hv; hImg.data[i + 3] = 255;
    }
  }
  aCtx.putImageData(aImg, 0, 0); rCtx.putImageData(rImg, 0, 0); hCtx.putImageData(hImg, 0, 0);

  // Sobel-derived normal map from height.
  const nrm = makeCanvas(size), nCtx = nrm.getContext('2d'), nImg = nCtx.createImageData(size, size);
  const sample = (x, y) => H[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const strength = 2.4;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (sample(x - 1, y) - sample(x + 1, y)) * strength;
    const dy = (sample(x, y - 1) - sample(x, y + 1)) * strength;
    const nx = dx, ny = dy, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    const i = (y * size + x) * 4;
    nImg.data[i] = clamp((nx / len * 0.5 + 0.5) * 255, 0, 255);
    nImg.data[i + 1] = clamp((ny / len * 0.5 + 0.5) * 255, 0, 255);
    nImg.data[i + 2] = clamp((nz / len * 0.5 + 0.5) * 255, 0, 255);
    nImg.data[i + 3] = 255;
  }
  nCtx.putImageData(nImg, 0, 0);
  return {
    map: toTex(alb, true, repeat),
    roughnessMap: toTex(rgh, false, repeat),
    normalMap: toTex(nrm, false, repeat),
  };
}

export function makeTextures() {
  // Forest ground: dark mud, moss patches, leaf litter, pebbles.
  const ground = buildPBR({
    size: 256, repeat: 9,
    fields: { n: [4, 5], moss: [3, 4], dirt: [8, 3], speck: [32, 2] },
    color: (u, v, f) => {
      const mossT = clamp((f.moss - 0.46) * 4.2, 0, 1);
      const mud = [46 + f.n * 26, 38 + f.n * 20, 28 + f.n * 16];
      const moss = [34 + f.n * 30, 62 + f.n * 46, 30 + f.n * 22];
      let c = mix3(mud, moss, mossT * 0.85);
      // leaf litter: warm ochre flecks
      if (f.speck > 0.66 && f.dirt > 0.5) c = mix3(c, [120 + f.grain * 40, 88 + f.grain * 30, 44], 0.55);
      // tiny stones
      if (f.speck < 0.14) c = mix3(c, [96, 98, 92], 0.4);
      const grain = (f.grain - 0.5) * 22;
      return [c[0] + grain, c[1] + grain, c[2] + grain];
    },
    rough: (u, v, f) => clamp(0.82 + (f.grain - 0.5) * 0.14 - f.moss * 0.06, 0.6, 1),
    height: (u, v, f) => clamp(0.35 + f.n * 0.4 + (f.speck > 0.68 ? 0.18 : 0) + (f.grain - 0.5) * 0.12, 0, 1),
  });
  // Mossy rock: cold grey slate with green moss in crevices.
  const rock = buildPBR({
    size: 256, repeat: 1,
    fields: { n: [5, 5], crack: [10, 3], moss: [4, 4], fine: [40, 2] },
    color: (u, v, f) => {
      let base = [70 + f.n * 60, 74 + f.n * 60, 70 + f.n * 56];
      // dark cracks
      const crack = Math.pow(Math.abs(f.crack - 0.5) < 0.045 ? 1 : 0, 1);
      base = mix3(base, [26, 28, 26], crack * 0.7);
      // moss where low + noise
      const m = clamp((f.moss - 0.52) * 4 + (0.5 - f.n) * 0.6, 0, 1);
      base = mix3(base, [46, 78, 34], m * 0.7);
      const g = (f.grain - 0.5) * 20;
      return [base[0] + g, base[1] + g, base[2] + g];
    },
    rough: (u, v, f) => clamp(0.9 - f.n * 0.15 + f.grain * 0.06, 0.6, 1),
    height: (u, v, f) => clamp(0.3 + f.n * 0.5 - (Math.abs(f.crack - 0.5) < 0.045 ? 0.3 : 0) + f.fine * 0.12, 0, 1),
  });
  // Dark gnarled bark.
  const bark = buildPBR({
    size: 256, repeat: 1,
    fields: { n: [6, 4], streak: [3, 2], fine: [40, 2] },
    color: (u, v, f) => {
      const s = clamp((f.streak - 0.42) * 5, 0, 1);
      let c = mix3([30, 26, 22], [58, 50, 40], f.n);
      c = mix3(c, [16, 14, 12], (1 - s) * 0.45);
      const moss = clamp((f.n - 0.6) * 2, 0, 1) * 0.3;
      c = mix3(c, [40, 60, 30], moss);
      const g = (f.grain - 0.5) * 14;
      return [c[0] + g, c[1] + g, c[2] + g];
    },
    rough: () => 0.95,
    height: (u, v, f) => clamp(0.35 + f.streak * 0.45 + f.fine * 0.12, 0, 1),
  });
  // Pale carved stone (pillars / stupa).
  const stone = buildPBR({
    size: 256, repeat: 1,
    fields: { n: [5, 5], crack: [9, 3], blotch: [3, 3], fine: [36, 2] },
    color: (u, v, f) => {
      let c = [168 + f.n * 44, 170 + f.n * 42, 160 + f.n * 40];
      c = mix3(c, [110, 112, 104], clamp((f.blotch - 0.55) * 3, 0, 1) * 0.4);
      if (Math.abs(f.crack - 0.5) < 0.03) c = mix3(c, [70, 72, 66], 0.75);
      const m = clamp((f.n - 0.62) * 2.4, 0, 1) * 0.28;
      c = mix3(c, [70, 100, 52], m);
      const g = (f.grain - 0.5) * 16;
      return [c[0] + g, c[1] + g, c[2] + g];
    },
    rough: (u, v, f) => clamp(0.86 - f.n * 0.1, 0.6, 1),
    height: (u, v, f) => clamp(0.4 + f.n * 0.35 - (Math.abs(f.crack - 0.5) < 0.03 ? 0.25 : 0) + f.fine * 0.1, 0, 1),
  });
  // Boss pale stone mask / mane.
  const paleStone = buildPBR({
    size: 256, repeat: 1,
    fields: { n: [5, 5], crack: [12, 3], fine: [40, 2] },
    color: (u, v, f) => {
      let c = [196 + f.n * 40, 198 + f.n * 38, 190 + f.n * 36];
      if (Math.abs(f.crack - 0.5) < 0.035) c = mix3(c, [96, 98, 92], 0.6);
      const g = (f.grain - 0.5) * 14;
      return [c[0] + g, c[1] + g, c[2] + g];
    },
    rough: (u, v, f) => clamp(0.8 - f.n * 0.12, 0.55, 1),
    height: (u, v, f) => clamp(0.4 + f.n * 0.4 + f.fine * 0.12, 0, 1),
  });
  // Reddish exposed flesh / hide.
  const flesh = buildPBR({
    size: 256, repeat: 1,
    fields: { n: [6, 5], blotch: [4, 3], fine: [40, 2] },
    color: (u, v, f) => {
      let c = [116 + f.n * 46, 62 + f.n * 30, 54 + f.n * 26];
      c = mix3(c, [150, 92, 78], clamp((f.blotch - 0.5) * 2, 0, 1) * 0.4);
      const g = (f.grain - 0.5) * 12;
      return [c[0] + g, c[1] + g, c[2] + g];
    },
    rough: () => 0.78,
    height: (u, v, f) => clamp(0.4 + f.n * 0.4 + f.fine * 0.1, 0, 1),
  });
  // Indigo monk robe (weave + trim speckle).
  const robe = buildPBR({
    size: 256, repeat: 1,
    fields: { n: [8, 4], weave: [40, 1], blotch: [3, 3] },
    color: (u, v, f) => {
      let c = [44 + f.n * 26, 50 + f.n * 30, 82 + f.n * 40];
      // woven thread lines
      const w = (Math.sin(u * 220) * Math.sin(v * 220)) * 0.5 + 0.5;
      c = mix3(c, [70, 76, 108], w * 0.18);
      c = mix3(c, [30, 34, 58], clamp((f.blotch - 0.55) * 2, 0, 1) * 0.35);
      const g = (f.grain - 0.5) * 8;
      return [c[0] + g, c[1] + g, c[2] + g];
    },
    rough: () => 0.85,
    height: (u, v, f) => clamp(0.45 + f.weave * 0.3 + f.n * 0.2, 0, 1),
  });
  // Gold metal (staff rings / trim).
  const gold = buildPBR({
    size: 128, repeat: 1,
    fields: { n: [8, 3], fine: [40, 1] },
    color: (u, v, f) => {
      const g = 176 + f.n * 60;
      return [g, g * 0.78, g * 0.4];
    },
    rough: (u, v, f) => clamp(0.32 + f.n * 0.2, 0.2, 0.7),
    height: (u, v, f) => clamp(0.4 + f.n * 0.3 + f.fine * 0.1, 0, 1),
  });
  // Dark fur.
  const fur = buildPBR({
    size: 128, repeat: 1,
    fields: { n: [10, 4], streak: [24, 2] },
    color: (u, v, f) => {
      const s = 46 + f.n * 34;
      return [s * 0.86, s * 0.9, s];
    },
    rough: () => 0.95,
    height: (u, v, f) => clamp(0.4 + f.streak * 0.4, 0, 1),
  });

  return { ground, rock, bark, stone, paleStone, flesh, robe, gold, fur, glow: radialGlow(), fern: fernFrond(), shaft: lightShaft(), soft: softDisc(), reticle: reticleTex() };
}

function radialGlow() {
  const c = makeCanvas(128), g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,248,222,1)');
  grd.addColorStop(0.18, 'rgba(255,226,160,0.85)');
  grd.addColorStop(0.45, 'rgba(255,180,90,0.28)');
  grd.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function softDisc() {
  const c = makeCanvas(64), g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); return t;
}
function lightShaft() {
  const c = makeCanvas(128), g = c.getContext('2d');
  // vertical gradient shaft, bright at top fading down, soft horizontal edges
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, 'rgba(255,244,214,0.0)');
  grd.addColorStop(0.15, 'rgba(255,244,214,0.5)');
  grd.addColorStop(0.6, 'rgba(255,236,196,0.14)');
  grd.addColorStop(1, 'rgba(255,236,196,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const hg = g.createLinearGradient(0, 0, 128, 0);
  hg.addColorStop(0, 'rgba(0,0,0,1)'); hg.addColorStop(0.5, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = hg; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function fernFrond() {
  const c = makeCanvas(128), g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.strokeStyle = '#3b6b2e'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(64, 124); g.quadraticCurveTo(60, 60, 64, 8); g.stroke();
  // leaflets
  for (let i = 0; i < 9; i++) {
    const t = i / 9, y = 118 - t * 108, len = 26 * (1 - t * 0.55);
    for (const s of [-1, 1]) {
      g.strokeStyle = `rgba(${52 + i * 4},${96 + i * 6},${38 + i * 3},0.95)`;
      g.lineWidth = 3.4 - t * 1.6;
      g.beginPath(); g.moveTo(64, y);
      g.quadraticCurveTo(64 + s * len * 0.6, y - 6, 64 + s * len, y - 14 - t * 4); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function reticleTex() {
  const c = makeCanvas(128), g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,214,140,0.95)'; g.lineWidth = 3;
  // four ornate arcs
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate(64, 64); g.rotate(k * Math.PI / 2);
    g.beginPath(); g.arc(0, 0, 40, -0.42, 0.42); g.stroke();
    g.beginPath(); g.moveTo(0, -50); g.lineTo(0, -42); g.stroke();
    g.restore();
  }
  g.fillStyle = 'rgba(255,214,140,0.9)';
  g.beginPath(); g.arc(64, 64, 3, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
