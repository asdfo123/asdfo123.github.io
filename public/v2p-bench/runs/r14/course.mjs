import * as THREE from '../../_shared/three.module.js';

export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
export function random(seed) {
  return () => {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash(x, y) {
  let n = Math.imul(x, 12582917) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const tx = smooth(0, 1, x - ix), ty = smooth(0, 1, y - iy);
  return mix(mix(hash(ix, iy), hash(ix + 1, iy), tx), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), tx), ty);
}
export function fbm(x, z) {
  return .56 * noise(x, z) + .28 * noise(x * 2.07 + 9, z * 2.07) +
    .11 * noise(x * 4.21, z * 4.21 + 7) + .05 * noise(x * 8.46, z * 8.46);
}

const waypoints = [
  [0, 13, 20], [-2, 12, -36], [1, 9, -91], [34, 7, -135],
  [28, 5, -184], [-13, 5, -224], [-62, 6, -248], [-99, 8, -283],
  [-103, 10, -330], [-70, 13, -365], [-17, 17, -373], [41, 23, -353],
  [102, 26, -340], [156, 33, -370], [205, 38, -391], [248, 41, -365],
  [266, 39, -315], [253, 37, -266], [223, 33, -218], [209, 32, -166],
  [212, 30, -110], [227, 27, -47], [211, 23, 12], [162, 18, 67],
  [94, 13, 100], [30, 10, 113], [-17, 11, 96], [-32, 12, 65],
];
const spline = new THREE.CatmullRomCurve3(waypoints.map(p => new THREE.Vector3(...p)), true, 'catmullrom', .43);
spline.arcLengthDivisions = 4800;
export const length = spline.getLength();
const divisions = Math.ceil(length / 1.6);
export const step = length / divisions;
export const samples = spline.getSpacedPoints(divisions);
export const wrap = s => ((s % length) + length) % length;
export const stations = waypoints.map(([x, , z]) => {
  let nearest = Infinity, station = 0;
  samples.slice(0, -1).forEach((p, i) => {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < nearest) { nearest = d; station = i * step; }
  });
  return station;
});
export const bridgeStart = stations[18] + 9;
export const bridgeEnd = stations[21] - 7;
export const onBridge = s => wrap(s) >= bridgeStart && wrap(s) <= bridgeEnd;
export function width(s) {
  s = wrap(s);
  return 9.15 + .75 * Math.sin(s * .025) + 2.15 * (smooth(bridgeStart - 9, bridgeStart + 13, s) - smooth(bridgeEnd - 15, bridgeEnd + 9, s));
}
export function frame(s) {
  s = wrap(s);
  const idx = s / step;
  const i = Math.floor(idx), t = idx - i;
  const a = samples[i], b = samples[i + 1];
  const before = samples[(i - 1 + divisions) % divisions];
  const after = samples[(i + 2) % divisions];
  const dx = mix(b.x - before.x, after.x - a.x, t);
  const dz = mix(b.z - before.z, after.z - a.z, t);
  const d = Math.hypot(dx, dz);
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), tx: dx / d, tz: dz / d, nx: -dz / d, nz: dx / d };
}
export function roadY(f, s, lane = 0) {
  const phase = s * Math.PI * 2 / length;
  return f.y + .13 * Math.cos(clamp(lane / width(s), -1, 1) * Math.PI / 2) +
    Math.sin(phase * 91) * .025 + Math.sin(phase * 27 + lane * .24) * .052;
}
export function place(s, lane = 0) {
  const f = frame(s);
  return new THREE.Vector3(f.x + f.nx * lane, roadY(f, s, lane), f.z + f.nz * lane);
}

const cell = 20;
const grid = new Map();
const gridKey = (x, z) => x + z * 8192;
for (let i = 0; i < divisions; i++) {
  const p = samples[i], x = Math.floor(p.x / cell), z = Math.floor(p.z / cell);
  for (let j = -4; j <= 4; j++) {
    for (let k = -4; k <= 4; k++) {
      const key = gridKey(x + j, z + k);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(i);
    }
  }
}
export function nearest(x, z) {
  const list = grid.get(gridKey(Math.floor(x / cell), Math.floor(z / cell)));
  let best = Infinity, index = 0, fraction = 0;
  if (list) {
    for (const i of list) {
      const a = samples[i], b = samples[i + 1];
      const dx = b.x - a.x, dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const dist = (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2;
      if (dist < best) { best = dist; index = i; fraction = t; }
    }
  }
  return { distance: Math.sqrt(best), s: (index + fraction) * step };
}

export const riverZ = x => -136 + 14 * Math.sin((x - 33) * .017) + 6 * Math.sin(x * .038);
function naturalGround(x, z) {
  const radius = Math.hypot(x - 70, (z + 145) * .95);
  const angle = Math.atan2(z + 145, x - 70);
  const folds = 37 * Math.sin(angle * 5.0) + 30 * Math.cos(angle * 9.0);
  const mountainNoise = fbm(x * .009, z * .009);
  const mountain = smooth(280, 685, radius + folds) * (39 + 172 * mountainNoise);
  const distant = smooth(630, 1030, radius - folds) * (18 + 139 * fbm(x * .0049 + 90, z * .0049));
  const hills = -4 + 27 * fbm(x * .013 + 38, z * .013) + 8 * Math.sin(z * .012 + x * .009) +
    4.2 * Math.sin(x * .025 - z * .019);
  const river = 1 - smooth(6, 55, Math.abs(z - riverZ(x)));
  const channel = river * smooth(125, 183, x) * (1 - smooth(430, 590, x));
  return mix(hills, -5 + 1.5 * noise(x * .02, z * .03), channel) + mountain + distant;
}
export function terrainY(x, z, at = nearest(x, z)) {
  const base = naturalGround(x, z);
  if (at.distance > 65) return base;
  const s = at.s, f = frame(s);
  const lane = (x - f.x) * f.nx + (z - f.z) * f.nz;
  const edge = Math.max(0, at.distance - width(s) - .3);
  const firstForest = 1 - smooth(stations[7], stations[9], s) + smooth(length - 68, length - 15, s);
  const camber = -lane * (.35 * firstForest + .11 * Math.sin(s * .036));
  const roughness = smooth(0, 13, edge) * ((fbm(x * .18, z * .18) - .5) * 5 + 1.2 * Math.sin(edge * .35));
  const shoulder = roadY(f, s, lane) - .28 + camber * smooth(0, 19, edge) + roughness;
  const underBridge = smooth(bridgeStart - 10, bridgeStart + 19, s) * (1 - smooth(bridgeEnd - 20, bridgeEnd + 10, s));
  return mix(shoulder, base, Math.max(underBridge, smooth(0, 59, edge)));
}
