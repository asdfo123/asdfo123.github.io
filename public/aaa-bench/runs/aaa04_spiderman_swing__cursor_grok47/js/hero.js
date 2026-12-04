import * as THREE from '../../../_shared/three.module.js';

function suitTex(base, line) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) {
    const x = (Math.sin(i * 12.1) * 43758) % 256;
    const y = (Math.sin(i * 4.7) * 22111) % 256;
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(Math.abs(x), Math.abs(y), 2, 2);
  }
  g.strokeStyle = line;
  g.lineWidth = 3;
  const cx = 128, cy = 128;
  for (let r = 22; r < 170; r += 24) {
    g.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const rr = r * (0.9 + 0.1 * Math.sin(i * 2.1));
      const x = cx + Math.cos(a) * rr * 0.62;
      const y = cy + Math.sin(a) * rr * 0.78;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.stroke();
  }
  g.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * 160, cy + Math.sin(a) * 180);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function emblemTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 160;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 160);
  g.strokeStyle = '#1a0a0c';
  g.fillStyle = '#14080a';
  g.lineWidth = 6;
  g.beginPath();
  g.ellipse(64, 78, 22, 30, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(64, 48, 14, 16, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i - 3.5) * 0.32;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 12, 70 + Math.sin(a) * 10);
    g.quadraticCurveTo(
      64 + Math.cos(a) * 40, 70 + Math.sin(a) * 48,
      64 + Math.cos(a) * 58, 80 + Math.sin(a) * 70
    );
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function limb(radius, length, mat) {
  const g = new THREE.Group();
  const cyl = Math.max(0.04, length - radius * 2);
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, cyl, 2, 8), mat);
  mesh.position.y = -length / 2;
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

function dampRot(obj, x, y, z, k, dt) {
  const a = 1 - Math.exp(-k * dt);
  obj.rotation.x += (x - obj.rotation.x) * a;
  obj.rotation.y += (y - obj.rotation.y) * a;
  obj.rotation.z += (z - obj.rotation.z) * a;
}

export function createHero() {
  const red = new THREE.MeshStandardMaterial({
    map: suitTex('#c11222', '#4a0610'),
    roughness: 0.52,
    metalness: 0.08,
    emissive: 0x8a1830,
    emissiveIntensity: 0.65,
  });
  const blue = new THREE.MeshStandardMaterial({
    map: suitTex('#15284a', '#070d1c'),
    roughness: 0.5,
    metalness: 0.12,
    emissive: 0x061018,
    emissiveIntensity: 0.2,
  });
  const black = new THREE.MeshStandardMaterial({
    color: 0x121216,
    roughness: 0.42,
    metalness: 0.22,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf5fbff, toneMapped: false });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9c0c8, metalness: 0.8, roughness: 0.28 });

  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.2), blue);
  pelvis.position.y = 0.98;
  tilt.add(pelvis);

  const abs = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.18), red);
  abs.position.y = 1.18;
  tilt.add(abs);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.24), red);
  chest.position.y = 1.42;
  tilt.add(chest);

  const emblem = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.32),
    new THREE.MeshBasicMaterial({ map: emblemTex(), transparent: true, depthWrite: false })
  );
  emblem.position.set(0, 1.42, 0.125);
  tilt.add(emblem);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.22), black);
  belt.position.y = 1.06;
  tilt.add(belt);

  for (const s of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), red);
    pad.scale.set(1.1, 0.7, 0.9);
    pad.position.set(s * 0.26, 1.55, 0);
    tilt.add(pad);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), red);
  head.scale.set(0.92, 1.05, 0.95);
  head.position.y = 1.74;
  tilt.add(head);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), eyeMat);
  eyeL.scale.set(1.35, 0.62, 0.7);
  eyeL.position.set(-0.055, 1.76, 0.12);
  tilt.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.055;
  tilt.add(eyeR);
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1a1c22 });
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 6), pupilMat);
    p.position.set(s * 0.055, 1.755, 0.155);
    tilt.add(p);
  }

  const shoulderL = new THREE.Group();
  shoulderL.position.set(-0.28, 1.52, 0);
  const shoulderR = new THREE.Group();
  shoulderR.position.set(0.28, 1.52, 0);
  tilt.add(shoulderL, shoulderR);

  const upperL = limb(0.075, 0.34, blue);
  const foreL = limb(0.062, 0.32, blue);
  foreL.position.y = -0.34;
  const handL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.08), black);
  handL.position.y = -0.32;
  foreL.add(handL);
  const shootL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6), metal);
  shootL.rotation.x = Math.PI / 2;
  shootL.position.set(0, -0.28, 0.05);
  foreL.add(shootL);
  upperL.add(foreL);
  shoulderL.add(upperL);

  const upperR = limb(0.075, 0.34, blue);
  const foreR = limb(0.062, 0.32, blue);
  foreR.position.y = -0.34;
  const handR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.08), black);
  handR.position.y = -0.32;
  foreR.add(handR);
  const shootR = shootL.clone();
  foreR.add(shootR);
  upperR.add(foreR);
  shoulderR.add(upperR);

  const wristL = new THREE.Object3D();
  wristL.position.set(0, -0.36, 0.02);
  foreL.add(wristL);
  const wristR = new THREE.Object3D();
  wristR.position.set(0, -0.36, 0.02);
  foreR.add(wristR);

  const hipL = new THREE.Group();
  hipL.position.set(-0.1, 0.92, 0);
  const hipR = new THREE.Group();
  hipR.position.set(0.1, 0.92, 0);
  tilt.add(hipL, hipR);
  const thighL = limb(0.09, 0.42, blue);
  const shinL = limb(0.07, 0.4, blue);
  shinL.position.y = -0.42;
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.18), black);
  bootL.position.set(0, -0.4, 0.03);
  shinL.add(bootL);
  thighL.add(shinL);
  hipL.add(thighL);

  const thighR = limb(0.09, 0.42, blue);
  const shinR = limb(0.07, 0.4, blue);
  shinR.position.y = -0.42;
  const bootR = bootL.clone();
  shinR.add(bootR);
  thighR.add(shinR);
  hipR.add(thighR);

  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xd5e4ff,
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0,
    0.15, -0.55, 0.05,
    1.05, -0.05, -0.15,
  ], 3));
  wingGeo.computeVertexNormals();
  const wingL = new THREE.Mesh(wingGeo, wingMat);
  wingL.position.set(-0.28, 1.5, 0);
  wingL.scale.x = -1;
  const wingR = new THREE.Mesh(wingGeo, wingMat.clone());
  wingR.position.set(0.28, 1.5, 0);
  tilt.add(wingL, wingR);

  const runPhase = { v: 0 };

  function update(dt, s) {
    const feetY = s.pos.y - 1.2;
    root.position.set(s.pos.x, feetY, s.pos.z);
    const hs = Math.hypot(s.vel.x, s.vel.z);
    const face = hs > 5 ? Math.atan2(s.vel.x, s.vel.z) : s.heading;
    // shortest yaw
    let dy = face - root.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    root.rotation.y += dy * (1 - Math.exp(-8 * dt));

    const pitch = Math.atan2(-s.vel.y, Math.max(1, hs));
    let targetPitch = THREE.MathUtils.clamp(pitch * 0.9, -0.7, 1.25);
    let lz = 0.25, rz = -0.25, lx = 0.15, rx = 0.15;
    let le = -0.3, re = -0.3;
    let hipSwing = 0;
    const glide = !s.swinging && !s.diving && !s.grounded && hs > 18 && s.vel.y < 8;

    if (s.swinging) {
      targetPitch = THREE.MathUtils.clamp(pitch * 0.75, -0.4, 0.9);
      if (s.arm > 0) {
        rz = -2.55;
        rx = -0.35;
        re = -0.15;
        lz = 0.5;
        lx = 0.4;
      } else {
        lz = 2.55;
        lx = -0.35;
        le = -0.15;
        rz = -0.5;
        rx = 0.4;
      }
      hipSwing = 0.35;
    } else if (s.diving) {
      targetPitch = 1.15;
      lx = 0.7; rx = 0.7;
      lz = 0.35; rz = -0.35;
      le = -1.1; re = -1.1;
      hipSwing = 0.15;
    } else if (glide) {
      targetPitch = 0.35;
      lz = 1.45; rz = -1.45;
      lx = -0.2; rx = -0.2;
      le = -0.2; re = -0.2;
    } else if (s.grounded && hs > 2) {
      targetPitch = 0.18;
      runPhase.v += dt * (8 + hs);
      hipSwing = Math.sin(runPhase.v) * 0.55;
      lx = 0.45; rx = 0.45;
    } else if (!s.grounded) {
      targetPitch = THREE.MathUtils.clamp(pitch * 0.5, -0.2, 0.7);
      lz = 0.45; rz = -0.45;
    }

    dampRot(tilt, targetPitch, 0, 0, 8, dt);
    dampRot(shoulderL, lx, 0, lz, 10, dt);
    dampRot(shoulderR, rx, 0, rz, 10, dt);
    dampRot(foreL, le, 0, 0, 10, dt);
    dampRot(foreR, re, 0, 0, 10, dt);
    dampRot(hipL, hipSwing, 0, 0, 10, dt);
    dampRot(hipR, -hipSwing, 0, 0, 10, dt);
    dampRot(shinL, Math.max(0, -hipSwing) * 0.8, 0, 0, 10, dt);
    dampRot(shinR, Math.max(0, hipSwing) * 0.8, 0, 0, 10, dt);

    const wingOp = glide ? 0.42 : 0;
    wingL.material.opacity += (wingOp - wingL.material.opacity) * (1 - Math.exp(-6 * dt));
    wingR.material.opacity = wingL.material.opacity;
    const spread = glide ? 1 : 0.2;
    wingL.scale.x = -spread;
    wingR.scale.x = spread;
  }

  return { root, wristL, wristR, update };
}
