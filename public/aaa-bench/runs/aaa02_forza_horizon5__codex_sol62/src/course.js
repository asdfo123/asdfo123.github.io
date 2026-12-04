import * as T from '../../../_shared/three.module.js';

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, value) => {
  const t = clamp((value - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let bits = Math.imul(seed ^ seed >>> 15, seed | 1);
    bits ^= bits + Math.imul(bits ^ bits >>> 7, bits | 61);
    return ((bits ^ bits >>> 14) >>> 0) / 4294967296;
  };
}

const points = [
  [0, 0, 102], [0, .5, 0], [9, 1.6, -152], [24, 4, -268],
  [68, 5.4, -365], [140, 5.1, -410], [212, 3.8, -465], [241, 3.6, -552],
  [205, 4.7, -652], [149, 7, -733], [130, 9, -855], [170, 11, -1020],
  [238, 15, -1150], [350, 21, -1190], [470, 23, -1164], [584, 26, -1178],
  [648, 28, -1274], [680, 29, -1422], [704, 27, -1571], [744, 28, -1730],
];
const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal');
curve.arcLengthDivisions = 1600;
export const courseLength = curve.getLength();
export const start = 68;
export const finish = courseLength - 62;
export const gates = [231, 459, 716, 1012, 1274, 1557, 1905, finish];
export const roadHalf = 5.85;
export const verge = 8.4;
const step = 2;
const samples = [];
for (let s = 0; s <= courseLength + step; s += step) {
  const t = Math.min(s / courseLength, 1);
  const p = curve.getPointAt(t);
  const dir = curve.getTangentAt(t);
  samples.push({x: p.x, y: p.y, z: p.z, a: Math.atan2(dir.x, -dir.z), slope: dir.y});
}
export function road(s) {
  const place = clamp(s, 0, courseLength - .001) / step;
  const i = Math.floor(place), t = place - i;
  const a = samples[i], b = samples[i + 1];
  const heading = mix(a.a, b.a, t);
  return {
    x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t),
    a: heading, rx: Math.cos(heading), rz: Math.sin(heading), slope: mix(a.slope, b.slope, t),
  };
}
export const bend = s => (road(s + 7).a - road(s - 7).a) / 14;
export const festival = s => (s > 194 && s < 309) || (s > 375 && s < 505) || (s > 674 && s < 770) || s > finish - 106;
export const barrier = s => festival(s) || (s > 522 && s < 602);
export function roadPoint(s, offset = 0, lift = 0) {
  const at = road(s);
  return new T.Vector3(at.x + at.rx * offset, at.y + lift - .045 * Math.abs(offset) / roadHalf, at.z + at.rz * offset);
}
const field = new Map();
const cellSize = 30;
const fieldKey = (x, z) => x * 10000 + z;
const axis = value => Math.floor(value / cellSize);
for (let i = 0; i < samples.length; i += 2) {
  const p = samples[i];
  for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) {
    const key = fieldKey(axis(p.x) + dx, axis(p.z) + dz);
    if (!field.has(key)) field.set(key, []);
    field.get(key).push(i);
  }
}
export function terrainAt(x, z) {
  const rough = Math.sin(x * .118 - z * .071) * .64 + Math.cos(x * .055 + z * .104) * .88;
  const waves = Math.sin(x * .024 + z * .014) * 2.1 + Math.cos(x * .011 - z * .017) * 1.1;
  const region = clamp(-z / 66, -1, 28);
  let nearest, distance = Infinity;
  const bucket = field.get(fieldKey(axis(x), axis(z)));
  if (bucket) for (const i of bucket) {
    const p = samples[i], dx = x - p.x, dz = z - p.z;
    const dist2 = dx * dx + dz * dz;
    if (dist2 < distance) {
      distance = dist2;
      nearest = p;
    }
  }
  if (!nearest) return region + rough + waves + Math.sin(x * .008 + z * .004) * 7;
  const d = Math.sqrt(distance);
  const grade = nearest.y + nearest.slope * ((x - nearest.x) * Math.sin(nearest.a) - (z - nearest.z) * Math.cos(nearest.a));
  const base = mix(grade, region, smooth(23, 83, d));
  return base - .26 + (rough + waves) * smooth(9, 22, d) + Math.sin(x * .008 + z * .004) * 7 * smooth(30, 88, d);
}
