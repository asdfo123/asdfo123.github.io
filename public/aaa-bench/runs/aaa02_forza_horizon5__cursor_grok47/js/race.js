import { clamp, wrapAngle, lerp } from './util.js';
import { createCar } from './car.js';

const LAPS = 2;
const GAP = 14;

const AI_SPECS = [
  { color: 0xc52832, max: 63.5, plate: 'HZN 01' },
  { color: 0x1b2744, max: 62.2, plate: 'HZN 02' },
  { color: 0x161616, max: 61.2, plate: 'HZN 03' },
  { color: 0xd5d7de, max: 59.4, plate: 'HZN 06' },
  { color: 0xd06a28, max: 58.2, plate: 'HZN 07' },
  { color: 0x2a6e64, max: 57.0, plate: 'HZN 08' },
];

export function createRace(scene, world, textures, opts) {
  const cars = [];
  let aiN = 0;
  for (let i = 0; i < 7; i++) {
    const isPlayer = i === 3;
    const spec = isPlayer
      ? { color: 0xf4f5f2, plate: 'HZN 05', decals: true }
      : { ...AI_SPECS[aiN++], decals: false };
    const mesh = createCar(textures, spec);
    scene.add(mesh.root);
    cars.push({
      isPlayer,
      ai: isPlayer ? null : { max: spec.max, phase: i * 1.7 },
      mesh,
      x: 0, z: 0, y: 0, heading: 0, speed: 0, lat: 0, s: 0,
      lap: 0, armed: false, finishOrder: 0,
      hint: 0, latPos: 0, off: 0, stuck: 0,
      nitro: 100, steer: 0, boosting: false, braking: false, throttle: 0,
      slip: 0, pitch: 0, spark: 0, drafting: false, wrong: false,
      prevX: 0, prevZ: 0, prevY: 0, prevH: 0, _shownLap: 0,
      view: { x: 0, y: 0, z: 0, h: 0 },
    });
  }
  const player = cars[3];

  let phase = 'title';
  let countdown = 3.2;
  let raceT = 0;
  let finishCounter = 0;
  let result = null;
  let justGo = false;
  let flash = '';
  let flashT = 0;
  let recovered = 0;

  function score(car) {
    const along = car.armed ? car.s : car.s - world.length;
    return car.lap * world.length + along;
  }

  function placeCar(car, dist, lat, speed) {
    const p = world.sampleAt(dist);
    car.s = ((dist % world.length) + world.length) % world.length;
    car.x = p.x + p.rx * lat;
    car.z = p.z + p.rz * lat;
    car.y = p.y;
    car.heading = p.heading;
    car.speed = speed;
    car.lat = 0;
    car.lap = 0;
    car.armed = false;
    car.finishOrder = 0;
    car.off = 0;
    car.stuck = 0;
    car.nitro = 100;
    car.steer = 0;
    car.boosting = false;
    car.braking = false;
    car.slip = 0;
    car.spark = 0;
    car.drafting = false;
    car.wrong = false;
    car._shownLap = 0;
    const q = world.query(car.x, car.z, 0);
    car.hint = q.i;
    car.latPos = q.lat;
    car.prevX = car.x;
    car.prevZ = car.z;
    car.prevY = car.y;
    car.prevH = car.heading;
    car.view.x = car.x;
    car.view.y = car.y;
    car.view.z = car.z;
    car.view.h = car.heading;
  }

  function layout(speed) {
    for (let i = 0; i < cars.length; i++) {
      const dist = world.length - 24 - i * GAP;
      const lat = (i % 2 === 0) ? -1.65 : 1.65;
      placeCar(cars[i], dist, lat, speed);
    }
  }

  function crossForward(car) {
    if (!car.armed) {
      car.armed = true;
      return;
    }
    car.lap += 1;
    if (car.isPlayer && car.lap > 0 && car.lap < LAPS && car.lap !== car._shownLap) {
      flash = 'LAP ' + (car.lap + 1) + ' / ' + LAPS;
      flashT = 1.4;
    }
    car._shownLap = car.lap;
    if (car.lap >= LAPS && !car.finishOrder) {
      finishCounter += 1;
      car.finishOrder = finishCounter;
      if (car.isPlayer) {
        phase = 'done';
        result = car.finishOrder === 1 ? 'win' : 'fail';
      }
    }
  }

  function updateProgress(car) {
    const q = world.query(car.x, car.z, car.hint);
    car.hint = q.i;
    car.latPos = q.lat;
    let s = q.i * world.spacing + clamp(q.along, -world.spacing * 0.5, world.spacing * 0.5);
    s = ((s % world.length) + world.length) % world.length;
    let delta = s - car.s;
    if (delta > world.length * 0.5) delta -= world.length;
    if (delta < -world.length * 0.5) delta += world.length;
    if (Math.abs(delta) < 28) {
      car.s += delta;
      if (car.s >= world.length) {
        car.s -= world.length;
        crossForward(car);
      } else if (car.s < 0) {
        car.s += world.length;
        if (car.lap > 0) car.lap -= 1;
        else car.armed = false;
      }
    }
    const edge = Math.abs(q.lat) - (q.half + 0.35);
    car.off = clamp(edge / 6.2, 0, 1);
    if (q.wall && q.lat > q.half - 0.15) {
      const limit = q.half - 0.4;
      const pen = q.lat - limit;
      car.x -= q.rx * pen;
      car.z -= q.rz * pen;
      if (car.speed > 6) car.speed *= 0.93;
      car.lat *= 0.3;
      car.spark = 1;
    }
    const onRoad = Math.abs(q.lat) < q.half + 6;
    const targetY = onRoad ? q.y : world.terrainHeight(car.x, car.z);
    car.y += (targetY - car.y) * 0.45;
    const ahead = world.sampleAt(car.s + 6);
    const back = world.sampleAt(car.s - 6);
    car.pitch = Math.atan2(ahead.y - back.y, 12);
    car.wrong = Math.abs(wrapAngle(car.heading - q.heading)) > 2.05 && car.speed > 7 && onRoad;
    return q;
  }

  function recover(car) {
    const dist = car.s - 16;
    const p = world.sampleAt(dist);
    car.s = ((dist % world.length) + world.length) % world.length;
    car.x = p.x;
    car.z = p.z;
    car.y = p.y;
    car.heading = p.heading;
    car.speed = 18;
    car.lat = 0;
    car.stuck = 0;
    car.off = 0;
    const q = world.query(car.x, car.z, car.hint);
    car.hint = q.i;
    flash = 'RECOVERED';
    flashT = 1.1;
    recovered += 1;
    if (phase === 'race') raceT += 1.5;
  }

  function stepCar(car, input, dt) {
    car.steer += (input.steer - car.steer) * Math.min(1, dt * 12);
    const steer = car.steer;
    const throttle = input.throttle;
    const brake = input.brake;
    const hb = input.handbrake && Math.abs(car.speed) > 6;
    const boost = !!(input.boost && car.isPlayer && car.nitro > 0 && throttle > 0.2);
    car.boosting = boost;
    car.braking = brake > 0.15;
    car.throttle = throttle;
    if (car.isPlayer) {
      car.nitro = boost ? Math.max(0, car.nitro - 26 * dt) : Math.min(100, car.nitro + 9 * dt);
    }
    const off = car.off;
    const engine = (car.isPlayer ? 20.4 : 16.6) * (boost ? 1.42 : 1) * (1 - off * 0.55);
    let accel = throttle * engine;
    if (brake > 0) accel -= car.speed > 0.45 ? 42 * brake : 13 * brake;
    accel -= car.speed * 0.085;
    accel -= car.speed * Math.abs(car.speed) * 0.00205;
    if (off > 0) accel -= car.speed * off * 1.5;
    car.speed += accel * dt;
    const cap = (boost ? 84 : (car.isPlayer ? 71 : car.ai.max)) * (1 - off * 0.5);
    if (car.speed > cap) car.speed += (cap - car.speed) * Math.min(1, dt * 2.5);
    if (car.speed < -12) car.speed = -12;

    const steerAngle = steer * (0.52 / (1 + Math.abs(car.speed) * 0.014));
    let yaw = 0;
    if (Math.abs(car.speed) > 0.45) yaw = (car.speed / 2.62) * Math.tan(steerAngle);
    const low = steer * 1.15 * (1 - clamp(Math.abs(car.speed) / 8, 0, 1));
    let grip = hb ? 1.5 : 10.4;
    grip *= 1 - off * 0.7;
    if (hb) yaw += steer * 2.1;
    car.heading += (yaw + low) * dt;
    car.lat += yaw * car.speed * dt * 0.38;
    car.lat *= Math.exp(-grip * dt);
    if (Math.abs(car.speed) < 1) car.lat *= 0.8;

    const sh = Math.sin(car.heading);
    const ch = Math.cos(car.heading);
    car.x += (sh * car.speed + ch * car.lat) * dt;
    car.z += (ch * car.speed - sh * car.lat) * dt;
    car.slip = Math.abs(car.lat) + (hb ? Math.abs(steer) * Math.abs(car.speed) * 0.07 : 0);
  }

  function aiInput(car) {
    const look = 18 + Math.abs(car.speed) * 0.4;
    const ahead = world.sampleAt(car.s + look);
    const h0 = world.sampleAt(car.s).heading;
    const h1 = world.sampleAt(car.s + 40).heading;
    const curv = Math.abs(wrapAngle(h1 - h0));
    let targetLat = Math.sin(car.s * 0.011 + car.ai.phase) * ahead.half * 0.32;
    let avoid = 0;
    const mine = score(car);
    for (let i = 0; i < cars.length; i++) {
      const o = cars[i];
      if (o === car) continue;
      const gap = score(o) - mine;
      if (gap > -5 && gap < 22 && Math.abs((o.latPos || 0) - (car.latPos || 0)) < 2.6) {
        avoid += (o.latPos || 0) >= (car.latPos || 0) ? -1 : 1;
      }
    }
    targetLat = clamp(targetLat + avoid * 2.15, -ahead.half + 1.35, ahead.half - 1.35);
    const tx = ahead.x + ahead.rx * targetLat - car.x;
    const tz = ahead.z + ahead.rz * targetLat - car.z;
    const err = wrapAngle(Math.atan2(tx, tz) - car.heading);
    const steer = clamp(err * 1.65, -1, 1);
    let tgt = car.ai.max * (1 - clamp(curv * 0.9, 0, 0.55));
    const gapP = mine - score(player);
    if (gapP > 110) tgt *= 0.93;
    else if (gapP < -50) tgt *= 1.045;
    for (let i = 0; i < cars.length; i++) {
      const o = cars[i];
      if (o === car) continue;
      const gap = score(o) - mine;
      if (gap > 0 && gap < 9 && Math.abs((o.latPos || 0) - (car.latPos || 0)) < 1.45) {
        tgt = Math.min(tgt, Math.abs(o.speed) * 0.98);
      }
    }
    let throttle = 0.5;
    let brake = 0;
    if (car.speed < tgt - 0.7) throttle = 1;
    else if (car.speed > tgt + 2.4) {
      throttle = 0;
      brake = clamp((car.speed - tgt) / 9, 0, 1);
    }
    return { steer, throttle, brake, handbrake: false, boost: false };
  }

  function separateCars() {
    for (let n = 0; n < 2; n++) {
      for (let i = 0; i < cars.length; i++) {
        for (let j = i + 1; j < cars.length; j++) {
          const a = cars[i];
          const b = cars[j];
          let dx = b.x - a.x;
          let dz = b.z - a.z;
          let d = Math.hypot(dx, dz);
          const min = 2.12;
          if (d >= min) continue;
          if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
          const pen = (min - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * pen;
          a.z -= nz * pen;
          b.x += nx * pen;
          b.z += nz * pen;
          a.speed *= 0.986;
          b.speed *= 0.986;
          a.spark = 1;
          b.spark = 1;
        }
      }
    }
  }

  function collideWorld() {
    const circles = world.colliders.circles;
    for (let c = 0; c < cars.length; c++) {
      const car = cars[c];
      for (let i = 0; i < circles.length; i++) {
        const o = circles[i];
        let dx = car.x - o.x;
        let dz = car.z - o.z;
        const d = Math.hypot(dx, dz);
        const min = o.r + 1.02;
        if (d >= min || d < 1e-4) continue;
        const pen = min - d;
        car.x += (dx / d) * pen;
        car.z += (dz / d) * pen;
        car.speed *= 0.97;
        car.spark = 1;
      }
    }
  }

  function drafting(dt) {
    player.drafting = false;
    if (phase !== 'race' && phase !== 'done') return;
    const mine = score(player);
    for (let i = 0; i < cars.length; i++) {
      const o = cars[i];
      if (o === player) continue;
      const gap = score(o) - mine;
      if (gap > 2.5 && gap < 16 && Math.abs((o.latPos || 0) - player.latPos) < 1.55 && player.speed > 20) {
        player.drafting = true;
        player.speed += 3.1 * dt;
        player.nitro = Math.min(100, player.nitro + 5 * dt);
        break;
      }
    }
  }

  if (opts.autostart) {
    layout(46);
    phase = 'race';
  } else {
    layout(0);
    phase = 'title';
  }

  function step(dt, input) {
    flashT = Math.max(0, flashT - dt);
    if (flashT <= 0) flash = '';
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      car.prevX = car.x;
      car.prevZ = car.z;
      car.prevY = car.y;
      car.prevH = car.heading;
    }
    if (phase === 'title') return;
    if (phase === 'countdown') {
      countdown -= dt;
      if (countdown <= 0) {
        phase = 'race';
        raceT = 0;
        justGo = true;
        flash = 'GO';
        flashT = 1.05;
      }
      return;
    }
    const live = phase === 'race' || phase === 'done';
    if (!live) return;
    if (phase === 'race') raceT += dt;
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const inp = car.isPlayer ? input : aiInput(car);
      stepCar(car, inp, dt);
    }
    separateCars();
    collideWorld();
    for (let i = 0; i < cars.length; i++) updateProgress(cars[i]);
    drafting(dt);
    if (phase === 'race' && player.off > 0.7 && Math.abs(player.speed) < 3.5) player.stuck += dt;
    else player.stuck = Math.max(0, player.stuck - dt * 0.5);
    if (phase === 'race' && (player.stuck > 2.3 || Math.abs(player.latPos) > 36)) recover(player);
  }

  function render(alpha, dt, time) {
    const a = clamp(alpha, 0, 1);
    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const x = lerp(car.prevX, car.x, a);
      const y = lerp(car.prevY, car.y, a);
      const z = lerp(car.prevZ, car.z, a);
      const h = car.prevH + wrapAngle(car.heading - car.prevH) * a;
      car.view.x = x;
      car.view.y = y;
      car.view.z = z;
      car.view.h = h;
      car.mesh.root.position.set(x, y, z);
      car.mesh.root.rotation.y = h;
      car.mesh.updateVisual(dt, {
        speed: car.speed,
        steer: car.steer,
        throttle: car.throttle,
        brake: car.braking ? 1 : 0,
        boost: car.boosting,
        lat: car.lat,
        pitch: car.pitch,
        time,
      });
    }
  }

  function placeOf(car) {
    const s = score(car);
    let p = 1;
    for (let i = 0; i < cars.length; i++) if (cars[i] !== car && score(cars[i]) > s + 0.05) p += 1;
    return p;
  }

  return {
    cars,
    player,
    get phase() { return phase; },
    get countdown() { return countdown; },
    get raceT() { return raceT; },
    get result() { return result; },
    get flash() { return flashT > 0 ? flash : ''; },
    get laps() { return LAPS; },
    consumeGo() {
      if (!justGo) return false;
      justGo = false;
      return true;
    },
    start() {
      if (phase !== 'title') return;
      phase = 'countdown';
      countdown = 3;
      flash = '';
    },
    restart() {
      finishCounter = 0;
      raceT = 0;
      result = null;
      flash = 'GO';
      flashT = 0.7;
      justGo = true;
      layout(0);
      phase = 'race';
    },
    placeOf,
    step,
    render,
  };
}
