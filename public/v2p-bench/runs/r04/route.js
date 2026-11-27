import * as THREE from '../../_shared/three.module.js';

export const { clamp, lerp, smoothstep } = THREE.MathUtils;
export const fract = value => value - Math.floor(value);
export const mixAngle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function randomSeed(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ seed >>> 15, 1 | seed);
    n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n;
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

const routePoints = [
  [0, 25, 3.4], [0, 0, 3.1], [-7, -37, 3.0], [-1, -69, 2.4],
  [20, -95, 4.0], [16, -128, 6.8], [-9, -150, 8.8], [-17, -177, 9.2],
  [11, -205, 7.9], [49, -222, 6.3], [83, -213, 6.6], [105, -184, 9.3],
  [138, -168, 14.3], [170, -176, 19.4], [191, -153, 23.4], [190, -116, 19.8],
  [176, -77, 14.2], [178, -37, 12.0], [165, -3, 6.8], [139, 25, 4.2],
  [106, 35, 4.1], [77, 20, 3.6], [56, 5, 3.0], [33, 13, 3.7],
  [24, 37, 5.1], [9, 53, 4.5], [-1, 46, 3.8]
];
const curve = new THREE.CatmullRomCurve3(
  routePoints.map(([x, z, y]) => new THREE.Vector3(x, y, z)), true, 'centripetal'
);
curve.arcLengthDivisions = 3600;
export const distance = curve.getLength();
const count = 900;
const step = distance / count;
export const samples = [];
for (let i = 0; i < count; i++) samples.push(curve.getPointAt(i / count));
for (let i = 0; i < count; i++) {
  const point = samples[i];
  const prev = samples[(i + count - 1) % count];
  const next = samples[(i + 1) % count];
  const length = Math.hypot(next.x - prev.x, next.z - prev.z);
  point.fx = (next.x - prev.x) / length;
  point.fz = (next.z - prev.z) / length;
  point.rx = -point.fz;
  point.rz = point.fx;
  point.s = i * step;
  point.half = 6.6 + 0.7 * Math.sin(i / count * Math.PI * 8 + 0.9) + 0.3 * Math.cos(i / count * Math.PI * 20);
}
export const wrap = metres => (metres % distance + distance) % distance;

export function at(metres) {
  const fraction = wrap(metres) / step;
  const a = samples[Math.floor(fraction)];
  const b = samples[(Math.floor(fraction) + 1) % count];
  const t = fraction % 1;
  return {
    x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t),
    fx: lerp(a.fx, b.fx, t), fz: lerp(a.fz, b.fz, t),
    rx: lerp(a.rx, b.rx, t), rz: lerp(a.rz, b.rz, t),
    half: lerp(a.half, b.half, t), s: wrap(metres)
  };
}

const grid = new Map();
const gridSize = 10;
const gridKey = (x, z) => (x + 10000) * 20000 + z + 10000;
for (const p of samples) {
  const ix = Math.floor(p.x / gridSize);
  const iz = Math.floor(p.z / gridSize);
  for (let dx = -5; dx <= 5; dx++) {
    for (let dz = -5; dz <= 5; dz++) {
      const key = gridKey(ix + dx, iz + dz);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(p);
    }
  }
}

export function near(x, z, always = false) {
  const ix = Math.floor(x / gridSize);
  const iz = Math.floor(z / gridSize);
  const candidates = grid.get(gridKey(ix, iz)) || (always ? samples : null);
  if (!candidates) return null;
  let closest;
  let best = Infinity;
  for (const p of candidates) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) {
      best = d;
      closest = p;
    }
  }
  const dx = x - closest.x;
  const dz = z - closest.z;
  const longitudinal = clamp(dx * closest.fx + dz * closest.fz, -step * 0.63, step * 0.63);
  return {
    ...at(closest.s + longitudinal),
    offset: dx * closest.rx + dz * closest.rz,
    error: Math.sqrt(best)
  };
}

const bridgeAnchors = [[19, -116], [-16, -161], [178, -39]];
export const bridges = bridgeAnchors.map(([x, z], i) => {
  const centre = near(x, z, true).s;
  return { centre, from: centre - [12, 6, 19][i], to: centre + [12, 6, 18][i], stone: i === 2 };
});
export const bridgeAt = s => bridges.find(b => s >= b.from && s < b.to);
export const sections = [
  { from: 0, name: 'Alder Grove' },
  { from: bridges[0].from - 17, name: 'Cascade Cut' },
  { from: bridges[1].to + 19, name: 'Copperwood Ridge' },
  { from: distance * .40, name: 'Hillside Pasture' },
  { from: distance * .54, name: 'High Meadow' },
  { from: bridges[2].from - 16, name: 'Slatewater Viaduct' },
  { from: bridges[2].to + 21, name: 'Foxglove Bend' },
  { from: distance * .91, name: 'Alder Grove' }
];
export const sector = s => sections.reduce((name, part) => s >= part.from ? part.name : name, sections[0].name);
export const crossLine = 0;

function hash(x, z) {
  let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0;
  n = Math.imul(n ^ n >>> 13, 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}
export function noise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const xf = smoothstep(x - ix, 0, 1);
  const zf = smoothstep(z - iz, 0, 1);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), xf), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), xf), zf);
}

export const riverZ = x => -117 + (x - 18) * .48 + Math.sin((x - 25) * .055) * 5;
export const riverY = x => 1.65 - Math.min(4.1, Math.max(0, (x - 22) * .025));
export const riverHalf = x => lerp(3.1, 10.7, smoothstep(x, 28, 164));

const terrainPeaks = [
  [-42, -50, 41, 34, 57], [44, -120, 33, 42, 36], [-44, -144, 37, 31, 42],
  [-51, -217, 35, 49, 41], [13, -262, 32, 61, 36], [129, -230, 27, 29, 53],
  [202, -209, 35, 27, 43], [231, -118, 39, 25, 57], [113, -116, 30, 29, 49],
  [107, 61, 25, 49, 24], [47, -32, 17, 18, 65], [227, 2, 26, 44, 39],
  [-56, 30, 31, 26, 59]
];

export function roadY(sample, offset) {
  return sample.y - Math.min(1.35, (offset / sample.half) ** 2) * .23;
}

const cut = at(bridges[1].centre);

export function groundY(x, z, sample = near(x, z)) {
  let base = -0.9 + noise(x * .018, z * .018) * 9.5 + noise(x * .068, z * .068) * 2.1;
  for (const [px, pz, height, wx, wz] of terrainPeaks) {
    const rx = (x - px) / wx;
    const rz = (z - pz) / wz;
    const d = rx * rx + rz * rz;
    if (d < 5.1) base += height * Math.exp(-d * 1.55);
  }
  if (sample) {
    const blend = smoothstep(sample.error - sample.half, -0.2, 18);
    base = lerp(roadY(sample, sample.offset) - .095, base, blend);
  }
  const riverDist = Math.abs(z - riverZ(x));
  const edge = riverHalf(x);
  if (riverDist < edge * 2.2) {
    const channel = 1 - smoothstep(riverDist, edge * .72, edge * 1.97);
    const bed = riverY(x) - 1.7 + (noise(x * .21, z * .21) - .5) * .65;
    base = lerp(base, bed, channel);
  }
  const gully = Math.exp(-(((x - cut.x) / 14) ** 2 + ((z - cut.z - (x - cut.x) * -.36) / 3.1) ** 2));
  return base - 3.2 * gully;
}
