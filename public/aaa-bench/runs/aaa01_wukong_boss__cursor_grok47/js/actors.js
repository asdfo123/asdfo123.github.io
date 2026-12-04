/** Sculpted hero and stone-wight boss, posed procedurally each frame. */

function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const a = keys[i - 1];
      const b = keys[i];
      let u = (t - a[0]) / (b[0] - a[0] || 1);
      u = u * u * (3 - 2 * u);
      return a[1] + (b[1] - a[1]) * u;
    }
  }
  return keys[keys.length - 1][1];
}

function mesh(THREE, geo, material, x, y, z, parent, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  parent.add(m);
  return m;
}

export function createHero(THREE, lib) {
  const mat = lib.materials;
  const root = new THREE.Group();
  const yaw = new THREE.Group();
  root.add(yaw);
  const bob = new THREE.Group();
  yaw.add(bob);

  function leg(side) {
    const hip = new THREE.Group();
    hip.position.set(0.12 * side, 0.92, 0);
    bob.add(hip);
    mesh(THREE, new THREE.CapsuleGeometry(0.075, 0.26, 2, 6), mat.indigo, 0, -0.2, 0, hip);
    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);
    hip.add(knee);
    mesh(THREE, new THREE.CapsuleGeometry(0.062, 0.24, 2, 6), mat.indigo, 0, -0.18, 0, knee);
    mesh(THREE, new THREE.BoxGeometry(0.12, 0.07, 0.24), mat.boot, 0, -0.36, 0.05, knee);
    mesh(THREE, new THREE.SphereGeometry(0.08, 8, 6), mat.fur, 0, 0.02, 0, hip, false);
    return { hip, knee };
  }
  const L = leg(-1);
  const R = leg(1);

  const torso = new THREE.Group();
  torso.position.set(0, 0.98, 0);
  bob.add(torso);
  mesh(THREE, new THREE.CapsuleGeometry(0.155, 0.28, 3, 8), mat.cloth, 0, 0.22, 0, torso);
  mesh(THREE, new THREE.BoxGeometry(0.28, 0.26, 0.16), mat.indigo, 0, 0.26, 0.03, torso);
  const sash = mesh(THREE, new THREE.TorusGeometry(0.155, 0.032, 6, 14), mat.sash, 0, 0.08, 0, torso, false);
  sash.rotation.x = Math.PI / 2;
  const skirt = mesh(THREE, new THREE.CylinderGeometry(0.14, 0.2, 0.18, 8), mat.indigo, 0, -0.02, 0, torso);
  skirt.rotation.x = 0.05;

  const head = new THREE.Group();
  head.position.set(0, 0.48, 0);
  torso.add(head);
  mesh(THREE, new THREE.SphereGeometry(0.132, 14, 12), mat.fur, 0, 0.02, -0.01, head);
  mesh(THREE, new THREE.SphereGeometry(0.085, 12, 10), mat.skin, 0, -0.01, 0.055, head, false);
  const snout = mesh(THREE, new THREE.SphereGeometry(0.042, 8, 6), mat.skin, 0, -0.03, 0.125, head, false);
  snout.scale.set(1.05, 0.65, 1.25);
  for (const s of [-1, 1]) {
    const ear = mesh(THREE, new THREE.SphereGeometry(0.055, 8, 6), mat.fur, s * 0.125, 0.05, 0, head, false);
    ear.scale.set(0.42, 1.05, 0.65);
    mesh(THREE, new THREE.SphereGeometry(0.016, 6, 5), mat.pupil, s * 0.032, 0.015, 0.13, head, false);
    mesh(THREE, new THREE.SphereGeometry(0.006, 4, 4), mat.eyeWhite, s * 0.036, 0.022, 0.142, head, false);
  }
  const band = mesh(THREE, new THREE.TorusGeometry(0.118, 0.014, 6, 16), mat.gold, 0, 0.045, 0.01, head, false);
  band.rotation.x = Math.PI / 2.05;
  for (let i = 0; i < 5; i++) {
    const cone = mesh(THREE, new THREE.ConeGeometry(0.038, 0.15, 5), mat.fur, (i - 2) * 0.035, 0.09, -0.09, head, false);
    cone.rotation.x = 0.55;
    cone.rotation.z = (i - 2) * 0.28;
  }

  const tail = new THREE.Group();
  tail.position.set(0, 0.02, -0.1);
  torso.add(tail);
  const t1 = mesh(THREE, new THREE.CapsuleGeometry(0.025, 0.2, 2, 4), mat.fur, 0, 0.06, -0.12, tail, false);
  t1.rotation.x = 1.1;
  mesh(THREE, new THREE.SphereGeometry(0.05, 6, 5), mat.fur, 0, 0.16, -0.22, tail, false);

  function arm(side) {
    const sh = new THREE.Group();
    sh.position.set(0.2 * side, 0.32, 0);
    torso.add(sh);
    mesh(THREE, new THREE.SphereGeometry(0.065, 8, 6), side > 0 ? mat.fur : mat.cloth, 0, 0, 0, sh, false);
    mesh(THREE, new THREE.CapsuleGeometry(0.048, 0.2, 2, 6), side > 0 ? mat.skin : mat.cloth, 0, -0.16, 0, sh);
    const elb = new THREE.Group();
    elb.position.set(0, -0.3, 0);
    sh.add(elb);
    mesh(THREE, new THREE.CapsuleGeometry(0.04, 0.18, 2, 5), mat.skin, 0, -0.14, 0, elb);
    const hand = new THREE.Group();
    hand.position.set(0, -0.26, 0);
    elb.add(hand);
    mesh(THREE, new THREE.SphereGeometry(0.042, 6, 5), mat.skin, 0, 0, 0, hand, false);
    return { sh, elb, hand };
  }
  const armL = arm(-1);
  const armR = arm(1);

  const staff = new THREE.Group();
  staff.position.set(0.18, 0.12, 0.08);
  torso.add(staff);
  mesh(THREE, new THREE.CylinderGeometry(0.02, 0.026, 1.9, 7), mat.wood, 0, 0.35, 0, staff);
  mesh(THREE, new THREE.CylinderGeometry(0.034, 0.034, 0.09, 7), mat.iron, 0, 1.28, 0, staff, false);
  mesh(THREE, new THREE.CylinderGeometry(0.036, 0.03, 0.1, 7), mat.iron, 0, -0.55, 0, staff, false);
  const ringA = mesh(THREE, new THREE.TorusGeometry(0.048, 0.01, 5, 10), mat.gold, 0, 1.05, 0, staff, false);
  ringA.rotation.x = Math.PI / 2;
  const ringB = mesh(THREE, new THREE.TorusGeometry(0.042, 0.008, 5, 10), mat.gold, 0, -0.28, 0, staff, false);
  ringB.rotation.x = Math.PI / 2;
  const tassel = new THREE.Group();
  tassel.position.set(0, 1.34, 0);
  staff.add(tassel);
  for (let i = 0; i < 3; i++) {
    mesh(THREE, new THREE.BoxGeometry(0.012, 0.18, 0.012), mat.sash, (i - 1) * 0.018, -0.1, 0, tassel, false);
  }
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffd28a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  mesh(THREE, new THREE.CylinderGeometry(0.055, 0.055, 1.7, 6), glowMat, 0, 0.4, 0, staff, false);

  function pose(p, time) {
    const moving = p.state === "run" || p.state === "sprint";
    const freq = p.state === "sprint" ? 14 : 9.2;
    const amp = moving ? 1 : 0;
    const s = Math.sin(time * freq);
    L.hip.rotation.set(s * 0.75 * amp, 0, 0);
    R.hip.rotation.set(-s * 0.75 * amp, 0, 0);
    L.knee.rotation.set(0.15 + Math.max(0, -s) * 0.85 * amp, 0, 0);
    R.knee.rotation.set(0.15 + Math.max(0, s) * 0.85 * amp, 0, 0);
    bob.position.y = moving ? Math.abs(s) * 0.055 : Math.sin(time * 2.1) * 0.012;
    torso.rotation.set(moving ? 0.1 : 0.04, moving ? s * 0.06 : 0, moving ? s * 0.04 : 0);
    head.rotation.set(moving ? -0.08 : Math.sin(time * 1.6) * 0.05, 0, 0);
    armL.sh.rotation.set(-0.35 + s * 0.4 * amp, 0.1, 0.45);
    armL.elb.rotation.set(0.55, 0, 0);
    armR.sh.rotation.set(-0.4 - s * 0.2 * amp, 0.25, -0.35);
    armR.elb.rotation.set(0.8, 0, 0);
    tail.rotation.y = Math.sin(time * 2.4) * 0.3;
    tassel.rotation.x = Math.sin(time * 5) * 0.25;
    staff.rotation.set(0.95, 0.35, -0.55);
    glowMat.opacity *= 0.86;

    const st = p.state;
    const t = p.stateT;
    if (st === "light1" || st === "light2" || st === "light3" || st === "heavy") {
      const dir = st === "light2" ? -1 : 1;
      const heavy = st === "heavy";
      const fin = st === "light3";
      staff.rotation.x = heavy
        ? kf(t, [[0, 0.2], [0.28, -0.55], [0.48, 1.65], [0.78, 1.05]])
        : fin
          ? kf(t, [[0, 0.4], [0.16, -0.35], [0.34, 1.55], [0.56, 0.95]])
          : kf(t, [[0, 0.7], [0.12, 1.15], [0.28, 1.25], [0.46, 0.9]]);
      staff.rotation.y = heavy
        ? kf(t, [[0, 0.2], [0.3, 0.15], [0.5, -0.1], [0.78, 0.2]])
        : kf(t, [[0, 0.5 * dir], [0.12, 1.15 * dir], [0.28, -1.25 * dir], [0.46, 0.1]]);
      staff.rotation.z = heavy ? kf(t, [[0, -0.2], [0.3, -0.1], [0.5, 0.15], [0.78, -0.4]]) : -0.15 * dir;
      armR.sh.rotation.x = staff.rotation.x - 0.8;
      armR.sh.rotation.y = staff.rotation.y * 0.45;
      armR.sh.rotation.z = -0.2;
      armL.sh.rotation.x = staff.rotation.x - 1.0;
      armL.sh.rotation.z = 0.55;
      torso.rotation.y = heavy
        ? kf(t, [[0, -0.15], [0.3, -0.3], [0.5, 0.4], [0.78, 0]])
        : kf(t, [[0, -0.3 * dir], [0.14, -0.45 * dir], [0.28, 0.55 * dir], [0.46, 0]]);
      torso.rotation.x = heavy || fin
        ? kf(t, [[0, 0], [0.28, -0.28], [0.48, 0.48], [0.75, 0.08]])
        : 0.16;
      const pulse = heavy && p.focusConsumed ? 0.85 : fin ? 0.35 : 0.12;
      if (t > 0.1 && t < 0.42) glowMat.opacity = pulse;
    }

    if (st === "dodge") {
      const u = Math.min(1, t / 0.46);
      const arc = Math.sin(u * Math.PI);
      torso.rotation.x = arc * 1.2;
      bob.position.y = arc * 0.32;
      staff.rotation.set(1.3, 0.2, -0.2);
      head.rotation.x = -0.35 * arc;
      armR.sh.rotation.x = -1.3;
      armL.sh.rotation.x = -1.1;
    }
    if (st === "drink") {
      const u = Math.sin(Math.min(1, t / 0.55) * Math.PI);
      armL.sh.rotation.set(-2.3 * u, 0.2, 0.15);
      head.rotation.x = -0.5 * u;
      torso.rotation.x = -0.1 * u;
    }
    if (st === "hitstun") {
      torso.rotation.x = 0.5;
      head.rotation.x = 0.45;
      armL.sh.rotation.x = 0.2;
      armR.sh.rotation.x = 0.15;
      staff.rotation.set(1.4, 0.6, -0.2);
    }
    if (st === "dead") {
      const u = Math.min(1, t / 0.7);
      torso.rotation.x = 0.2 + u * 1.25;
      bob.position.y = -0.15 * u;
      head.rotation.x = 0.7 * u;
      armL.sh.rotation.z = 1.0;
      armR.sh.rotation.z = -1.0;
      staff.rotation.set(1.8, 0.4, 0.4);
    }
  }

  return { root, yaw, pose };
}

export function createBoss(THREE, lib) {
  const mat = lib.materials;
  const root = new THREE.Group();
  const yaw = new THREE.Group();
  root.add(yaw);
  const body = new THREE.Group();
  yaw.add(body);

  const robePts = [
    new THREE.Vector2(1.05, 0.05),
    new THREE.Vector2(1.45, 0.55),
    new THREE.Vector2(1.72, 1.2),
    new THREE.Vector2(1.58, 1.85),
    new THREE.Vector2(1.15, 2.4),
    new THREE.Vector2(0.78, 2.85),
  ];
  mesh(THREE, new THREE.LatheGeometry(robePts, 32), mat.robe, 0, 0, 0, body);

  const belly = mesh(THREE, new THREE.SphereGeometry(1.02, 18, 14), mat.belly, 0, 1.65, 0.62, body);
  belly.scale.set(1.2, 0.95, 0.9);
  mesh(THREE, new THREE.SphereGeometry(0.72, 14, 10), mat.robe, 0, 2.45, 0.05, body);
  const sash = mesh(THREE, new THREE.TorusGeometry(1.05, 0.07, 6, 18), mat.gold, 0, 1.25, 0.2, body, false);
  sash.rotation.x = Math.PI / 2;

  const head = new THREE.Group();
  head.position.set(0, 4.15, 0.12);
  body.add(head);
  const skull = mesh(THREE, new THREE.SphereGeometry(1.2, 24, 18), mat.bossSkin, 0, 0, 0, head);
  skull.scale.set(1.12, 1.0, 0.98);

  for (const s of [-1, 1]) {
    const brow = mesh(THREE, new THREE.BoxGeometry(0.7, 0.16, 0.22), mat.bossSkin, s * 0.42, 0.38, 1.08, head, false);
    brow.rotation.z = s * -0.5;
    const eye = mesh(THREE, new THREE.SphereGeometry(0.16, 10, 8), mat.eyeWhite, s * 0.36, 0.1, 1.16, head, false);
    eye.scale.set(1.35, 0.48, 0.55);
    mesh(THREE, new THREE.SphereGeometry(0.07, 8, 6), mat.pupil, s * 0.36, 0.07, 1.24, head, false);
  }
  const nose = mesh(THREE, new THREE.ConeGeometry(0.2, 0.48, 7), mat.bossSkin, 0, -0.12, 1.28, head, false);
  nose.rotation.x = Math.PI / 2;
  const mouth = mesh(THREE, new THREE.TorusGeometry(0.34, 0.055, 6, 14, Math.PI), mat.pupil, 0, -0.48, 1.08, head, false);
  mouth.rotation.x = Math.PI / 1.7;
  mouth.rotation.z = Math.PI;
  for (const s of [-1, 1]) {
    const cheek = mesh(THREE, new THREE.SphereGeometry(0.2, 10, 8), mat.bossSkin, s * 0.48, -0.22, 0.92, head, false);
    cheek.scale.set(1.1, 0.75, 0.55);
    const ear = mesh(THREE, new THREE.SphereGeometry(0.22, 10, 8), mat.bossSkin, s * 1.05, 0.08, -0.1, head, false);
    ear.scale.set(0.32, 0.85, 0.45);
  }
  const medal = mesh(THREE, new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14), mat.gold, 0, 0.82, 1.12, head, false);
  medal.rotation.x = Math.PI / 2;
  mesh(THREE, new THREE.SphereGeometry(0.12, 10, 8), mat.gem, 0, 0.82, 1.22, head, false);
  const circ = mesh(THREE, new THREE.TorusGeometry(0.98, 0.05, 6, 22), mat.gold, 0, 0.58, 0, head, false);
  circ.rotation.x = Math.PI / 2.2;

  const crackData = [
    [0.15, 0.35, 1.12, 0.02, 0.7, 0.04, 0.4],
    [-0.62, -0.05, 0.9, -0.5, 0.55, 0.035, 0.2],
    [0.72, 0.5, 0.62, 0.8, 0.42, 0.03, -0.3],
    [0.05, -0.35, 1.05, 0.1, 0.36, 0.03, 1.2],
  ];
  for (const c of crackData) {
    const crack = mesh(THREE, new THREE.BoxGeometry(c[4], c[5], c[3] === 0 ? 0.04 : 0.04), mat.crack, c[0], c[1], c[2], head, false);
    crack.rotation.z = c[6];
    crack.scale.set(1, 1, 1);
  }

  function makeArm(side) {
    const sh = new THREE.Group();
    sh.position.set(1.62 * side, 2.55, 0.35);
    body.add(sh);
    mesh(THREE, new THREE.SphereGeometry(0.22, 8, 6), mat.robe, 0, 0, 0, sh, false);
    mesh(THREE, new THREE.CapsuleGeometry(0.26, 0.95, 3, 7), mat.bossLimb, 0, -0.72, 0, sh);
    const elb = new THREE.Group();
    elb.position.set(0, -1.2, 0);
    sh.add(elb);
    mesh(THREE, new THREE.CapsuleGeometry(0.24, 0.62, 2, 6), mat.bossLimb, 0, -0.48, 0, elb);
    const hand = new THREE.Group();
    hand.position.set(0, -0.95, 0.05);
    elb.add(hand);
    mesh(THREE, new THREE.BoxGeometry(0.62, 0.18, 0.72), mat.bossLimb, 0, 0, 0.12, hand);
    for (let f = 0; f < 4; f++) {
      const finger = mesh(THREE, new THREE.CapsuleGeometry(0.065, 0.28, 2, 4), mat.bossLimb, (f - 1.5) * 0.14, -0.08, 0.42, hand, false);
      finger.rotation.x = 0.55;
    }
    const thumb = mesh(THREE, new THREE.CapsuleGeometry(0.07, 0.22, 2, 4), mat.bossLimb, 0.32 * side, 0.02, 0.12, hand, false);
    thumb.rotation.z = -0.7 * side;
    const br = mesh(THREE, new THREE.TorusGeometry(0.3, 0.045, 5, 12), mat.gold, 0, 0.12, 0, hand, false);
    br.rotation.x = Math.PI / 2;
    return { sh, elb };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(0.62 * side, 1.05, 0.2);
    body.add(hip);
    mesh(THREE, new THREE.CapsuleGeometry(0.34, 0.4, 2, 6), mat.bossLimb, 0, -0.38, 0, hip);
    const knee = new THREE.Group();
    knee.position.set(0, -0.7, 0);
    hip.add(knee);
    mesh(THREE, new THREE.CapsuleGeometry(0.26, 0.32, 2, 6), mat.bossLimb, 0, -0.26, 0, knee);
    const foot = mesh(THREE, new THREE.SphereGeometry(0.34, 10, 8), mat.bossLimb, 0, -0.48, 0.2, knee);
    foot.scale.set(0.8, 0.42, 1.4);
    return { hip, knee };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  function idleLimbs() {
    armL.sh.rotation.set(-0.55, 0.25, -1.15);
    armR.sh.rotation.set(-0.55, -0.25, 1.15);
    armL.elb.rotation.set(0.35, 0, 0);
    armR.elb.rotation.set(0.35, 0, 0);
    legL.hip.rotation.set(-1.3, 0.1, 0.18);
    legR.hip.rotation.set(-1.3, -0.1, -0.18);
    legL.knee.rotation.set(1.85, 0, 0);
    legR.knee.rotation.set(1.85, 0, 0);
  }

  function pose(b, time) {
    const st = b.state;
    const t = b.stateT;
    body.rotation.set(0, 0, 0);
    body.position.set(0, Math.sin(time * 1.35) * 0.045, 0);
    body.scale.setScalar(1);
    head.rotation.set(Math.sin(time * 1.05) * 0.04, 0, 0);
    idleLimbs();

    if (st === "emerge") {
      const u = Math.min(1, t / 1.55);
      const e = 1 - Math.pow(1 - u, 3);
      body.position.y = -3.4 * (1 - e);
      body.rotation.x = (1 - e) * 0.35;
      armL.sh.rotation.x = -1.2;
      armR.sh.rotation.x = -1.8;
      armR.sh.rotation.z = -0.3;
    } else if (st === "walk") {
      const s = Math.sin(time * 3.6);
      body.position.y = Math.abs(s) * 0.1;
      body.rotation.z = s * 0.05;
      armL.sh.rotation.x = 0.4 + s * 0.25;
      armR.sh.rotation.x = 0.4 - s * 0.25;
    } else if (st === "slam") {
      armR.sh.rotation.x = kf(t, [[0, 0.4], [0.42, -2.55], [0.7, -2.6], [0.88, 0.7], [1.32, 0.45]]);
      armR.sh.rotation.z = -0.15;
      armR.elb.rotation.x = kf(t, [[0, 1.1], [0.42, 0.15], [0.9, 0.85], [1.32, 1.15]]);
      body.position.y = kf(t, [[0, 0.05], [0.42, 0.45], [0.88, -0.2], [1.32, 0]]);
      body.rotation.x = kf(t, [[0, 0], [0.4, -0.25], [0.88, 0.42], [1.32, 0]]);
      head.rotation.x = kf(t, [[0, 0], [0.4, -0.35], [0.88, 0.3], [1.32, 0]]);
    } else if (st === "sweep") {
      body.rotation.y = kf(t, [[0, 0.25], [0.32, 0.7], [0.66, -0.85], [1.15, 0]]);
      armR.sh.rotation.y = kf(t, [[0, 0.3], [0.3, 1.1], [0.66, -1.45], [1.15, -0.1]]);
      armR.sh.rotation.x = 0.15;
      armR.elb.rotation.x = 0.35;
      armR.sh.rotation.z = -0.1;
    } else if (st === "flop") {
      body.position.y = kf(t, [[0, 0], [0.42, 1.05], [0.82, -0.25], [1.5, 0]]);
      body.rotation.x = kf(t, [[0, 0], [0.4, -0.4], [0.82, 0.62], [1.5, 0.05]]);
      armL.sh.rotation.set(-1.7, 0.2, 0.9);
      armR.sh.rotation.set(-1.7, -0.2, -0.9);
      armL.elb.rotation.x = 0.3;
      armR.elb.rotation.x = 0.3;
    } else if (st === "grab") {
      armR.sh.rotation.x = kf(t, [[0, 0.4], [0.38, -1.65], [0.72, -1.5], [1.18, 0.45]]);
      armR.elb.rotation.x = kf(t, [[0, 1.2], [0.4, 0.1], [1.18, 1.1]]);
      armR.sh.rotation.z = -0.1;
      body.rotation.x = kf(t, [[0, 0], [0.45, 0.5], [1.18, 0]]);
      head.rotation.x = 0.25;
    } else if (st === "beam") {
      body.position.y = kf(t, [[0, 0], [0.45, 0.55], [1.15, 0.5], [1.45, -0.05], [1.6, 0]]);
      armL.sh.rotation.set(kf(t, [[0, 0.4], [0.55, -2.5], [1.2, -2.4], [1.6, 0.5]]), 0.2, 0.45);
      armR.sh.rotation.set(kf(t, [[0, 0.4], [0.55, -2.5], [1.2, -2.4], [1.6, 0.5]]), -0.2, -0.45);
      armL.elb.rotation.x = 0.2;
      armR.elb.rotation.x = 0.2;
      head.rotation.x = -0.3;
    } else if (st === "stagger") {
      const u = Math.min(1, t / 0.32);
      const e = u * u * (3 - 2 * u);
      body.rotation.x = -1.2 * e;
      body.position.y = 0.55 * e;
      armL.sh.rotation.set(-0.3, 0, 1.15);
      armR.sh.rotation.set(-0.3, 0, -1.15);
      armL.elb.rotation.x = 0.4;
      armR.elb.rotation.x = 0.4;
      legL.hip.rotation.set(-0.3, 0, 0.3);
      legR.hip.rotation.set(-0.2, 0, -0.3);
      legL.knee.rotation.set(0.4, 0, 0);
      legR.knee.rotation.set(0.35, 0, 0);
      head.rotation.x = -0.35;
    } else if (st === "getup") {
      const u = Math.min(1, t / 1.2);
      body.rotation.x = -1.2 * (1 - u);
      body.position.y = 0.55 * (1 - u) + Math.sin(u * Math.PI) * 0.25;
      armL.sh.rotation.x = -2.2 * (1 - u) + 0.4 * u;
      armR.sh.rotation.x = -2.2 * (1 - u) + 0.4 * u;
      armL.sh.rotation.z = 0.4;
      armR.sh.rotation.z = -0.4;
    } else if (st === "dead") {
      const u = Math.min(1, t / 1.8);
      body.rotation.x = -1.25;
      body.position.y = 0.4 - u * 1.6;
      head.rotation.z = u * 0.5;
      armL.sh.rotation.z = 1.2;
      armR.sh.rotation.z = -1.2;
    }

    if (b.frozen > 0 && st !== "stagger" && st !== "dead" && st !== "getup") {
      body.position.x = Math.sin(time * 46) * 0.035;
    }

    const hot = st === "slam" || st === "flop" || st === "beam" || st === "emerge" || st === "grab";
    mat.crack.emissiveIntensity = (hot ? 1.7 : 0.4) + Math.sin(time * 6) * 0.3;
    if (b.frozen > 0) {
      mat.bossSkin.emissive.setHex(0xffc56a);
      mat.bossSkin.emissiveIntensity = 0.65;
      mat.bossLimb.emissive.setHex(0xffd080);
      mat.bossLimb.emissiveIntensity = 0.4;
    } else if (b.hurtFlash > 0) {
      mat.bossSkin.emissive.setHex(0xfff1cc);
      mat.bossSkin.emissiveIntensity = 0.9;
      mat.bossLimb.emissiveIntensity = 0.15;
    } else {
      mat.bossSkin.emissive.setHex(0x2a1c10);
      mat.bossSkin.emissiveIntensity = hot ? 0.4 : 0.16;
      mat.bossLimb.emissive.setHex(0x101820);
      mat.bossLimb.emissiveIntensity = 0.12;
    }
  }

  return { root, yaw, body, pose };
}
