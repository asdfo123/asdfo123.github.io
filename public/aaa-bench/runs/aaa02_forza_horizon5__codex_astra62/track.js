import * as T from '../../_shared/three.module.js';
export const LENGTH = 1650,
  WIDTH = 6.4;
export const gates = [108, 266, 425, 603, 776, 965, 1140, 1328, 1504, LENGTH];
const knots = [
  [-160, -0.08],
  [0, -0.04],
  [52, 0.025],
  [105, 0.15],
  [177, 0.73],
  [240, 1.02],
  [295, 0.94],
  [365, 0.55],
  [415, 0.12],
  [492, 0.0],
  [548, -0.3],
  [625, -0.83],
  [702, -0.92],
  [772, -0.62],
  [843, -0.42],
  [902, -0.25],
  [979, 0.25],
  [1040, 0.43],
  [1100, 0.37],
  [1170, -0.08],
  [1260, -0.24],
  [1325, -0.13],
  [1390, 0.23],
  [1450, 0.36],
  [1520, 0.24],
  [1605, -0.04],
  [1780, -0.12],
];
function heading(s) {
  let i = 1;
  while (i < knots.length - 1 && knots[i][0] < s) i++;
  const [a, b] = knots[i - 1],
    [c, d] = knots[i];
  let t = T.MathUtils.clamp((s - a) / (c - a), 0, 1);
  return b + (d - b) * t * t * (3 - 2 * t);
}
const start = -160,
  step = 2,
  pts = [];
let x = 0,
  z = 160;
for (let s = start; s <= 1790; s += step) {
  let a = heading(s);
  pts.push({ x, z, a, s });
  let mid = heading(s + 1);
  x += Math.sin(mid) * step;
  z -= Math.cos(mid) * step;
}
export function elevation(s) {
  return 1.7 * Math.sin(s / 118) + 1.6 * Math.sin(s / 229 + 0.3) + 0.38 * Math.sin(s / 42);
}
export function road(s) {
  const f = T.MathUtils.clamp((s - start) / step, 0, pts.length - 1.001),
    i = Math.floor(f),
    t = f - i,
    a = pts[i],
    b = pts[i + 1];
  return {
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
    a: a.a + (b.a - a.a) * t,
    y: elevation(s),
  };
}
export function offsetHeight(s, d) {
  const edge = Math.max(0, Math.abs(d) - WIDTH);
  let t = Math.min(1, edge / 15);
  return (
    -0.12 * Math.min(1, edge * 0.8) +
    t *
      (0.35 * Math.sin(s * 0.043 + d * 0.09) +
        0.33 * Math.sin(d * 0.26 - s * 0.021) +
        0.018 * edge +
        0.009 * edge * Math.sin(s * 0.018 + d * 0.06))
  );
}
export function place(s, d = 0, h = 0) {
  const p = road(s);
  // Align distant terrain rows with the map so a tight corner cannot fold a hillside back onto the road.
  const t = Math.min(1, Math.max(0, (Math.abs(d) - 38) / 100));
  const outward = t * t * (3 - 2 * t);
  return new T.Vector3(
    p.x + d * (Math.cos(p.a) * (1 - outward) + outward),
    p.y +
      offsetHeight(s, d) +
      Math.max(0, Math.abs(d) - 90) *
        (0.045 + 0.025 * Math.sin(s * 0.017 + d * 0.07) + 0.02 * Math.sin(d * 0.05 - s * 0.018)) +
      h,
    p.z + d * Math.sin(p.a) * (1 - outward),
  );
}
export function curvature(s) {
  return (heading(s + 3) - heading(s - 3)) / 6;
}
export function seed(n) {
  return function () {
    n |= 0;
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = T.MathUtils.clamp,
  lerp = T.MathUtils.lerp;
