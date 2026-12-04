import { clamp, lerp, curvature, gates, LENGTH, WIDTH } from './track.js';
export const STEP = 1 / 60,
  TIME_LIMIT = 80;
export const grid = [
  { s: 10.9, d: 2.35, top: 34.6 },
  { s: 20.4, d: -1.95, top: 39.2 },
  { s: 28.2, d: 2.25, top: 36.5 },
  { s: 40, d: -1.6, top: 39.6 },
  { s: 53, d: 2.19, top: 40.8 },
];
const init = (s, d) => ({
  s,
  d,
  oldS: s,
  oldD: d,
  yaw: 0,
  oldYaw: 0,
  v: 0,
  lat: 0,
  steer: 0,
  spin: 0,
  oldSpin: 0,
  finished: false,
  brake: false,
});
export function gearOf(v) {
  return v < 12 ? 1 : v < 22 ? 2 : v < 33 ? 3 : v < 43 ? 4 : v < 52 ? 5 : 6;
}
export function rpmOf(v) {
  const ranges = [
      [0, 12],
      [12, 22],
      [22, 33],
      [33, 43],
      [43, 52],
      [52, 65],
    ],
    g = gearOf(v),
    [lo, hi] = ranges[g - 1];
  return clamp((g === 1 ? 0.16 : 0.49) + ((v - lo) / (hi - lo)) * (g === 1 ? 0.84 : 0.51), 0.12, 1);
}
export class Race {
  constructor(edge = () => 17) {
    this.edge = edge;
    this.reset();
  }
  reset() {
    this.car = init(0, -1.75);
    this.car.yaw = this.car.oldYaw = 0.032;
    this.rivals = grid.map((x) => init(x.s, x.d));
    this.state = 'ready';
    this.elapsed = 0;
    this.next = 0;
    this.ticks = 0;
    this.events = [];
    this.impact = 0;
    this.finishRank = 0;
    this.slip = 0;
    this.gear = 1;
    this.surface = 0;
    this.lastPos = 6;
    this.passCooldown = 0;
  }
  start() {
    if (this.state !== 'ready') return;
    this.state = 'racing';
    this.car.v = 13.5;
    this.rivals.forEach((r, i) => (r.v = 13 + i * 0.5));
    this.events.push('start');
  }
  get rank() {
    return this.finishRank || 1 + this.rivals.filter((r) => r.finished || r.s > this.car.s).length;
  }
  sync(c) {
    c.oldS = c.s;
    c.oldD = c.d;
    c.oldYaw = c.yaw;
    c.oldSpin = c.spin;
  }
  advance(dt, input) {
    if (this.state === 'ready' && input.throttle) this.start();
    if (this.state !== 'racing') return;
    const p = this.car;
    this.sync(p);
    this.ticks++;
    this.elapsed = this.ticks * STEP;
    this.impact = Math.max(0, this.impact - dt);
    this.passCooldown = Math.max(0, this.passCooldown - dt);
    const u = clamp(input.steer, -1, 1);
    p.steer = lerp(p.steer, u, 1 - Math.exp(-dt * (u ? 10 : 13)));
    const dirt = clamp((Math.abs(p.d) - WIDTH + 0.22) / 1.2, 0, 1);
    this.surface = dirt;
    const curve = curvature(p.s),
      v = p.v,
      g = gearOf(v),
      throttle = input.throttle ? 1 : 0,
      braking = input.brake ? 1 : 0,
      hand = input.handbrake ? 1 : 0;
    const traction = clamp(1 - 0.42 * dirt - 0.33 * hand, 0.22, 1);
    const ratios = [10.5, 9.4, 8.1, 7.4, 6.5, 5.3];
    const turning = Math.abs(p.steer);
    const resistance =
      0.36 +
      v * 0.01 +
      v * v * 0.00168 +
      dirt * (3.2 + v * 0.18) +
      turning * (0.2 + v * 0.021) +
      hand * (3 + v * 0.054);
    const accel =
      throttle * ratios[g - 1] * (1 - dirt * 0.39) * (braking ? 0.07 : 1) -
      resistance -
      braking * (16.8 - 0.1 * v) * (1 - dirt * 0.17);
    p.v = clamp(v + accel * dt, 0, 63);
    p.brake = !!(braking || hand);
    const drive = clamp(v / 8, 0, 1),
      steerRate = (1.4 - 0.0102 * v) * traction * (1 + 0.74 * hand),
      yawDamp = hand ? 1.35 : 2.55;
    p.yaw = clamp(
      p.yaw + dt * (p.steer * steerRate * drive - curve * v * (0.74 + dirt * 0.15) - p.yaw * yawDamp),
      -0.68,
      0.68,
    );
    const desired = p.v * Math.sin(p.yaw);
    p.lat = lerp(p.lat, desired, 1 - Math.exp(-dt * (hand ? 3.4 : 6.9) * traction));
    p.d += p.lat * dt;
    p.s += p.v * Math.max(0.68, Math.cos(p.yaw)) * dt;
    p.spin += (p.v / 0.353) * dt;
    const side = Math.sign(p.d) || 1,
      edge = this.edge(p.s, side);
    if (Math.abs(p.d) > edge) {
      p.d = edge * side;
      p.yaw *= p.yaw * side > 0 ? 0.43 : 1;
      if (p.lat * side > 1.4 && this.impact === 0) {
        p.v *= 0.81;
        this.impact = 0.65;
        this.events.push('bump');
      }
      p.lat = Math.min(0, p.lat * side) * side;
    }
    this.slip = clamp(
      hand * drive * 0.85 +
        Math.abs(p.yaw) * 0.54 +
        ((Math.abs(curve) * v * v) / 13) * Math.abs(p.steer) * 0.61,
      0,
      1,
    );
    for (let i = 0; i < this.rivals.length; i++) {
      const c = this.rivals[i],
        cfg = grid[i];
      this.sync(c);
      const curveAhead = Math.max(
        Math.abs(curvature(c.s + 9)),
        Math.abs(curvature(c.s + 24)),
        Math.abs(curvature(c.s + 41)),
      );
      const target = cfg.top + Math.sin(c.s / 89 + i * 3) * 1.4 - Math.min(13, curveAhead * 950);
      let lane =
        cfg.d + Math.sin(c.s / 37 + i * 2.6) * 0.68 + clamp(curvature(c.s + 7) * 120, -0.94, 0.94);
      const ahead = [p, ...this.rivals].find(
        (a) => a !== c && a.s - c.s > 0 && a.s - c.s < 12 && Math.abs(a.d - c.d) < 2.1,
      );
      if (ahead) lane += c.d < ahead.d ? -1.6 : 1.6;
      if (c.finished) lane *= 0.95;
      const desiredLat = clamp((clamp(lane, -4.9, 4.9) - c.d) * 1.15, -2.9, 2.9);
      c.lat = lerp(c.lat, desiredLat, 0.048);
      c.d += c.lat * dt;
      c.yaw = Math.atan2(c.lat, Math.max(8, c.v));
      c.brake = c.v > target + 0.8;
      c.v += clamp((target - c.v) * 0.74, -8.2, 6.1 + i * 0.23) * dt;
      c.s += c.v * dt;
      c.spin += (c.v / 0.353) * dt;
      if (!c.finished && c.s >= LENGTH) {
        c.finished = true;
      }
      if (this.impact <= 0 && Math.abs(c.s - p.s) < 4.18 && Math.abs(c.d - p.d) < 1.93) {
        const dz = c.s - p.s,
          sideHit = p.d === c.d ? (i % 2 ? 1 : -1) : Math.sign(p.d - c.d);
        if (Math.abs(dz) > 2.84) {
          if (dz > 0) {
            p.s = Math.min(p.s, c.s - 4.19);
            p.v = Math.max(7, Math.min(p.v * 0.91, c.v - 1.4));
            c.v += 0.75;
          } else {
            p.v = Math.max(p.v, c.v + 0.2);
            c.v *= 0.87;
          }
        }
        p.d += sideHit * (0.16 + (0.8 - Math.min(0.8, Math.abs(c.d - p.d))) * 0.4);
        p.lat += sideHit * 1.1;
        c.d -= sideHit * 0.19;
        this.impact = 0.55;
        this.events.push('bump');
      }
    }
    if (p.s >= gates[this.next]) {
      if (Math.abs(p.d) > 7.15) {
        p.s = gates[this.next] - 13;
        p.oldS = p.s;
        p.d = clamp(p.d, -5.4, 5.4);
        p.oldD = p.d;
        p.v = Math.min(p.v, 16);
        p.lat = 0;
        p.yaw = 0;
        this.events.push('miss');
      } else {
        this.next++;
        if (this.next === gates.length) {
          this.finishRank = this.rank;
          this.state = this.rank <= 3 ? 'won' : 'lost';
          this.events.push('finish');
        } else this.events.push('gate');
      }
    }
    const pos = this.rank;
    if (pos < this.lastPos) {
      if (this.passCooldown === 0) {
        this.events.push('pass');
        this.passCooldown = 1.8;
      }
    }
    this.lastPos = pos;
    const nextGear = gearOf(p.v);
    if (nextGear > this.gear) this.events.push('shift');
    this.gear = nextGear;
    if (this.elapsed >= TIME_LIMIT && this.state === 'racing') {
      this.finishRank = this.rank;
      this.state = 'timeout';
      this.events.push('finish');
    }
  }
}
