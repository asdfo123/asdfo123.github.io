import * as THREE from '../../../_shared/three.module.js';

const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 18);
tireGeo.rotateZ(Math.PI / 2);
const rimGeo = new THREE.CircleGeometry(0.22, 20);
const flameGeo = new THREE.ConeGeometry(0.07, 0.42, 7);
flameGeo.translate(0, 0.18, 0);
flameGeo.rotateX(-Math.PI / 2);

let shared = null;

function materials(textures) {
  if (shared) return shared;
  shared = {
    black: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.46, metalness: 0.18 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x0d141c, roughness: 0.06, metalness: 0.92, envMapIntensity: 1.35,
    }),
    tire: new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.86, metalness: 0.02 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd5d7dc, roughness: 0.22, metalness: 1 }),
    flame: new THREE.MeshBasicMaterial({
      color: 0xff7a2a, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }),
    rim: new THREE.MeshStandardMaterial({
      map: textures.rim, color: 0xe6e7ec, roughness: 0.32, metalness: 0.85,
    }),
  };
  return shared;
}

function box(parent, w, h, d, x, y, z, mat, rx, ry, rz, shadow) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx || 0, ry || 0, rz || 0);
  m.castShadow = shadow !== false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function makeWheel(M) {
  const steer = new THREE.Group();
  const spin = new THREE.Group();
  steer.add(spin);
  const tire = new THREE.Mesh(tireGeo, M.tire);
  tire.castShadow = true;
  spin.add(tire);
  const rim = new THREE.Mesh(rimGeo, M.rim);
  rim.rotation.y = Math.PI / 2;
  rim.position.x = 0.132;
  spin.add(rim);
  const rimIn = new THREE.Mesh(rimGeo, M.rim);
  rimIn.rotation.y = -Math.PI / 2;
  rimIn.position.x = -0.132;
  spin.add(rimIn);
  return { steer, spin };
}

export function createCar(textures, spec) {
  const M = materials(textures);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const paint = new THREE.MeshPhysicalMaterial({
    color: spec.color,
    metalness: 0.42,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.15,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0x2a0000,
    emissive: 0xff2418,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x0a1c44,
    emissive: 0x3d7bff,
    emissiveIntensity: 0.05,
    roughness: 0.4,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff,
    emissive: 0xfff4d8,
    emissiveIntensity: 0.55,
    roughness: 0.25,
  });

  box(body, 1.58, 0.40, 1.85, 0, 0.50, 0.02, paint);
  box(body, 0.34, 0.34, 0.95, 0.78, 0.52, 1.22, paint);
  box(body, 0.34, 0.34, 0.95, -0.78, 0.52, 1.22, paint);
  box(body, 0.38, 0.40, 1.05, 0.80, 0.56, -1.12, paint);
  box(body, 0.38, 0.40, 1.05, -0.80, 0.56, -1.12, paint);

  const haunchG = new THREE.SphereGeometry(0.36, 14, 10);
  for (const side of [1, -1]) {
    for (const [z, sy] of [[1.28, 0.72], [-1.18, 0.82]]) {
      const h = new THREE.Mesh(haunchG, paint);
      h.scale.set(0.95, sy, 1.25);
      h.position.set(side * 0.72, 0.50, z);
      h.castShadow = true;
      body.add(h);
    }
  }

  box(body, 1.52, 0.10, 1.25, 0, 0.72, 1.28, paint, -0.09);
  box(body, 1.78, 0.26, 0.38, 0, 0.40, 1.92, paint);
  box(body, 1.86, 0.045, 0.16, 0, 0.26, 2.08, M.black, 0, 0, 0, false);
  box(body, 0.72, 0.14, 0.06, 0, 0.40, 2.12, M.black, 0, 0, 0, false);
  box(body, 0.38, 0.09, 0.06, 0.58, 0.52, 2.10, headMat, -0.12, 0.15, 0, false);
  box(body, 0.38, 0.09, 0.06, -0.58, 0.52, 2.10, headMat, -0.12, -0.15, 0, false);

  box(body, 1.46, 0.36, 1.25, 0, 0.84, -0.02, paint);
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.58), M.glass);
  wind.position.set(0, 1.05, 0.58);
  wind.rotation.x = -0.58;
  body.add(wind);
  const rearWin = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.55), M.glass);
  rearWin.position.set(0, 1.08, -0.72);
  rearWin.rotation.x = 0.72;
  body.add(rearWin);
  for (const side of [1, -1]) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.30), M.glass);
    sw.position.set(side * 0.74, 1.06, -0.02);
    sw.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    body.add(sw);
    box(body, 0.06, 0.42, 0.08, side * 0.66, 1.02, 0.48, M.black, 0.15, 0, side * 0.08, false);
  }
  box(body, 1.18, 0.07, 1.02, 0, 1.30, -0.08, M.black);
  box(body, 1.36, 0.10, 0.70, 0, 0.98, -0.92, paint, 0.48);
  box(body, 1.70, 0.28, 0.30, 0, 0.58, -1.74, paint);
  box(body, 1.66, 0.20, 0.28, 0, 0.34, -1.86, M.black);
  box(body, 1.05, 0.10, 0.20, 0, 0.24, -1.96, M.black, 0, 0, 0, false);
  for (const x of [-0.28, 0, 0.28]) {
    box(body, 0.04, 0.10, 0.16, x, 0.24, -1.98, M.black, 0, 0, 0, false);
  }

  const tail = box(body, 1.46, 0.065, 0.045, 0, 0.78, -1.88, tailMat, 0, 0, 0, false);
  const third = box(body, 0.52, 0.03, 0.03, 0, 1.16, -0.55, tailMat, 0.4, 0, 0, false);
  box(body, 0.06, 0.22, 0.06, 0.46, 1.02, -1.32, M.black, 0, 0, 0, false);
  box(body, 0.06, 0.22, 0.06, -0.46, 1.02, -1.32, M.black, 0, 0, 0, false);
  box(body, 1.46, 0.045, 0.34, 0, 1.16, -1.40, M.black, -0.28);
  box(body, 0.035, 0.16, 0.32, 0.74, 1.15, -1.40, M.black, -0.28, 0, 0, false);
  box(body, 0.035, 0.16, 0.32, -0.74, 1.15, -1.40, M.black, -0.28, 0, 0, false);

  for (const x of [0.48, -0.48]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.16, 10), M.chrome);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(x, 0.30, -2.02);
    body.add(ex);
  }

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.22),
    new THREE.MeshStandardMaterial({ map: textures.plate(spec.plate), roughness: 0.55, metalness: 0.05 })
  );
  plate.position.set(0, 0.50, -1.99);
  plate.rotation.y = Math.PI;
  body.add(plate);

  if (spec.decals) {
    for (const [x, mark] of [[-0.62, 'K'], [0.62, '10']]) {
      const d = new THREE.Mesh(
        new THREE.PlaneGeometry(0.20, 0.14),
        new THREE.MeshStandardMaterial({
          map: textures.decal(mark), roughness: 0.6, transparent: true, depthWrite: false,
        })
      );
      d.position.set(x, 0.46, -1.985);
      d.rotation.y = Math.PI;
      body.add(d);
    }
  }

  box(body, 0.10, 0.10, 1.45, 0.86, 0.30, 0.05, M.black, 0, 0, 0, false);
  box(body, 0.10, 0.10, 1.45, -0.86, 0.30, 0.05, M.black, 0, 0, 0, false);
  box(body, 0.18, 0.08, 0.12, 0.86, 0.96, 0.42, M.black, 0, 0, 0, false);
  box(body, 0.18, 0.08, 0.12, -0.86, 0.96, 0.42, M.black, 0, 0, 0, false);

  const glowL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), glowMat);
  glowL.position.set(-0.55, 0.22, -1.7);
  body.add(glowL);
  const glowR = glowL.clone();
  glowR.position.x = 0.55;
  glowR.material = glowMat;
  body.add(glowR);

  const flameL = new THREE.Mesh(flameGeo, M.flame);
  flameL.position.set(0.48, 0.30, -2.12);
  flameL.visible = false;
  body.add(flameL);
  const flameR = flameL.clone();
  flameR.position.x = -0.48;
  body.add(flameR);

  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(1.35, 16),
    new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.18, depthWrite: false,
    })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.scale.set(1.65, 2.15, 1);
  blob.position.set(0, 0.045, -0.4);
  blob.material.polygonOffset = true;
  blob.material.polygonOffsetFactor = -6;
  blob.material.polygonOffsetUnits = -6;
  blob.material.opacity = 0.42;
  blob.renderOrder = 2;
  root.add(blob);

  const wheels = {
    fl: makeWheel(M),
    fr: makeWheel(M),
    rl: makeWheel(M),
    rr: makeWheel(M),
  };
  wheels.fl.steer.position.set(0.84, 0.34, 1.38);
  wheels.fr.steer.position.set(-0.84, 0.34, 1.38);
  wheels.rl.steer.position.set(0.86, 0.34, -1.32);
  wheels.rr.steer.position.set(-0.86, 0.34, -1.32);
  root.add(wheels.fl.steer, wheels.fr.steer, wheels.rl.steer, wheels.rr.steer);

  let spin = 0;

  function updateVisual(dt, st) {
    spin += (st.speed / 0.34) * dt;
    for (const w of [wheels.fl, wheels.fr, wheels.rl, wheels.rr]) w.spin.rotation.x = spin;
    const sa = st.steer * 0.34;
    wheels.fl.steer.rotation.y = sa;
    wheels.fr.steer.rotation.y = sa;
    const braking = st.brake > 0.15;
    tailMat.emissiveIntensity = braking ? 3.4 : 0.85;
    glowMat.emissiveIntensity = braking ? 1.8 : 0.04;
    flameL.visible = st.boost;
    flameR.visible = st.boost;
    const fs = st.boost ? 0.7 + Math.random() * 0.7 : 0.01;
    flameL.scale.set(1, 1, fs);
    flameR.scale.set(1, 1, fs * (0.75 + Math.random() * 0.4));
    body.rotation.z = -st.steer * 0.05 - st.lat * 0.015;
    body.rotation.x = (st.pitch || 0) * 0.85 + (st.throttle - st.brake) * 0.02;
    body.position.y = Math.sin(st.time * 17.0) * 0.007 * Math.min(1, Math.abs(st.speed) / 18);
  }

  return { root, updateVisual };
}
