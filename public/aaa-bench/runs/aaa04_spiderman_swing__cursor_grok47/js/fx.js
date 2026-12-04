import * as THREE from '../../../_shared/three.module.js';

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _ringScale = new THREE.Vector3();

function placeSpan(mesh, a, b, radius) {
  _dir.subVectors(b, a);
  const len = _dir.length();
  if (len < 0.15) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  _dir.multiplyScalar(1 / len);
  mesh.position.copy(a).addScaledVector(_dir, len * 0.5);
  mesh.scale.set(radius, len, radius);
  if (_dir.y < -0.999) mesh.quaternion.set(1, 0, 0, 0);
  else mesh.quaternion.setFromUnitVectors(Y_AXIS, _dir);
}

export function createFX(scene, camera, rings, beacon) {
  const N = 280;
  const positions = new Float32Array(N * 3);
  const colors = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.42,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  }));
  points.frustumCulled = false;
  scene.add(points);
  const parts = [];
  for (let i = 0; i < N; i++) {
    parts.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, r: 1, g: 1, b: 1 });
    positions[i * 3 + 1] = -999;
  }

  function emit(x, y, z, vx, vy, vz, life, r = 1, g = 0.95, b = 0.8) {
    for (let i = 0; i < N; i++) {
      const p = parts[i];
      if (p.life > 0) continue;
      p.x = x; p.y = y; p.z = z;
      p.vx = vx; p.vy = vy; p.vz = vz;
      p.life = life; p.max = life;
      p.r = r; p.g = g; p.b = b;
      return;
    }
  }

  function burst(x, y, z, color) {
    const c = color || [1, 0.9, 0.55];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const u = Math.random();
      emit(
        x, y, z,
        Math.cos(a) * (4 + u * 10),
        (Math.random() - 0.2) * 8,
        Math.sin(a) * (4 + u * 10),
        0.35 + Math.random() * 0.35,
        c[0], c[1], c[2]
      );
    }
  }

  const webMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.95 });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xd7ecff,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const web = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), webMat);
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), glowMat);
  web.frustumCulled = false;
  glow.frustumCulled = false;
  web.visible = false;
  glow.visible = false;
  scene.add(web, glow);

  const speedGroup = new THREE.Group();
  camera.add(speedGroup);
  const speedLines = [];
  const speedMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  for (let i = 0; i < 32; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 1), speedMat.clone());
    m.position.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, -10 - Math.random() * 28);
    m.scale.z = 2 + Math.random() * 7;
    m.frustumCulled = false;
    speedGroup.add(m);
    speedLines.push(m);
  }

  const ringGeo = new THREE.TorusGeometry(5.2, 0.18, 8, 28);
  const ringGeo2 = new THREE.TorusGeometry(3.6, 0.08, 6, 20);
  rings.forEach((r, i) => {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 ? 0xfff2c4 : 0x9ad7ff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    const inner = new THREE.Mesh(ringGeo2, mat);
    mesh.add(inner);
    mesh.position.set(r.x, r.y, r.z);
    scene.add(mesh);
    r.mesh = mesh;
    r.inner = inner;
  });

  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(beacon.x, beacon.y, beacon.z);
  const diamond = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.7, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd24a, toneMapped: false })
  );
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.08, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe7a0, transparent: true, opacity: 0.8, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  halo.rotation.x = Math.PI / 2;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 2.4, 90, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffcc66,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
  );
  beam.position.y = 40;
  beaconGroup.add(diamond, halo, beam);
  scene.add(beaconGroup);

  function update(dt, time, speed) {
    for (let i = 0; i < N; i++) {
      const p = parts[i];
      if (p.life <= 0) {
        positions[i * 3 + 1] = -9999;
        continue;
      }
      p.life -= dt;
      p.vy -= 6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const f = Math.max(0, p.life / p.max);
      positions[i * 3] = p.x;
      positions[i * 3 + 1] = p.y;
      positions[i * 3 + 2] = p.z;
      colors[i * 3] = p.r * f;
      colors[i * 3 + 1] = p.g * f;
      colors[i * 3 + 2] = p.b * f;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;

    const show = Math.min(1, Math.max(0, (speed - 26) / 45));
    for (const m of speedLines) {
      m.position.z += dt * (16 + speed * 0.45);
      if (m.position.z > -2) {
        m.position.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6.5, -14 - Math.random() * 30);
        m.scale.z = 1.5 + Math.random() * 8;
      }
      m.material.opacity = show * (0.15 + Math.random() * 0.15);
    }

    diamond.rotation.y += dt * 1.6;
    diamond.rotation.x = Math.sin(time * 1.5) * 0.25;
    halo.rotation.z += dt * 0.8;
    const pulse = 1 + Math.sin(time * 3) * 0.08;
    diamond.scale.setScalar(pulse);

    const scv = _ringScale;
    rings.forEach((r) => {
      if (!r.mesh) return;
      r.mesh.rotation.z += dt * (r.got ? 0.4 : 1.4);
      r.inner.rotation.z -= dt * 2.2;
      const target = r.got ? 0.12 : 0.92;
      r.mesh.material.opacity += (target - r.mesh.material.opacity) * 0.15;
      const sc = r.got ? 0.45 : 1;
      scv.set(sc, sc, sc);
      r.mesh.scale.lerp(scv, 0.1);
    });
  }

  return {
    update,
    emit,
    burst,
    dust(x, y, z, impact) {
      const n = Math.min(14, 4 + impact * 0.2);
      for (let i = 0; i < n; i++) {
        emit(x, y + 0.2, z, (Math.random() - 0.5) * 8, Math.random() * 4, (Math.random() - 0.5) * 8, 0.45, 0.7, 0.65, 0.55);
      }
    },
    web(a, b) {
      placeSpan(web, a, b, 0.07);
      placeSpan(glow, a, b, 0.28);
      glowMat.opacity = 0.3;
    },
    webHide() {
      web.visible = false;
      glow.visible = false;
    },
  };
}
