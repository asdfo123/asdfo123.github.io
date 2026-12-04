/** Sparks, dust, shock rings, flying rubble, and additive flashes. */

function makePoints(THREE, scene, count, size, additive) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) pos[i * 3 + 1] = -50;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    opacity: 0.9,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return {
    count,
    pos,
    col,
    vel: new Float32Array(count * 3),
    life: new Float32Array(count),
    max: new Float32Array(count),
    grav: new Float32Array(count),
    cursor: 0,
    geo,
    pts,
  };
}

export function createVfx(THREE, scene, glowMap) {
  const sparks = makePoints(THREE, scene, 280, 4.5, true);
  const dust = makePoints(THREE, scene, 180, 6, false);
  const motes = makePoints(THREE, scene, 70, 2.4, true);

  const color = new THREE.Color();

  function burst(sys, x, y, z, n, speed, life, gravity, hex, biasUp) {
    color.set(hex);
    for (let k = 0; k < n; k++) {
      const i = sys.cursor;
      sys.cursor = (sys.cursor + 1) % sys.count;
      const j = i * 3;
      sys.pos[j] = x + (Math.random() - 0.5) * 0.2;
      sys.pos[j + 1] = y;
      sys.pos[j + 2] = z + (Math.random() - 0.5) * 0.2;
      const th = Math.random() * Math.PI * 2;
      const up = (biasUp ?? 0.5) + Math.random() * 0.8;
      const sp = speed * (0.35 + Math.random() * 0.9);
      sys.vel[j] = Math.cos(th) * sp;
      sys.vel[j + 1] = up * speed * 0.55;
      sys.vel[j + 2] = Math.sin(th) * sp;
      sys.life[i] = life * (0.55 + Math.random() * 0.7);
      sys.max[i] = sys.life[i];
      sys.grav[i] = gravity;
      sys.col[j] = color.r;
      sys.col[j + 1] = color.g;
      sys.col[j + 2] = color.b;
    }
  }

  const ringGeo = new THREE.RingGeometry(0.55, 0.78, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = [];
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffb15a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const m = new THREE.Mesh(ringGeo, mat);
    m.visible = false;
    scene.add(m);
    rings.push({ m, life: 0, max: 1, grow: 4, base: 1 });
  }
  let ringCursor = 0;

  const debris = [];
  const debGeo = new THREE.DodecahedronGeometry(0.18, 0);
  for (let i = 0; i < 16; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0x6d675c, roughness: 0.9 });
    const m = new THREE.Mesh(debGeo, mat);
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    debris.push({ m, v: new THREE.Vector3(), life: 0, spin: new THREE.Vector3() });
  }

  const flashes = [];
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glowMap,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: 0xffcc88,
      opacity: 0,
    });
    const s = new THREE.Sprite(mat);
    s.visible = false;
    s.scale.set(2, 2, 1);
    scene.add(s);
    flashes.push({ s, life: 0, max: 0.3, grow: 4 });
  }
  let flashCursor = 0;

  // ambient motes seeded once
  for (let i = 0; i < motes.count; i++) {
    const j = i * 3;
    const ang = Math.random() * Math.PI * 2;
    const rad = 2 + Math.random() * 16;
    motes.pos[j] = Math.cos(ang) * rad;
    motes.pos[j + 1] = 0.4 + Math.random() * 6;
    motes.pos[j + 2] = Math.sin(ang) * rad;
    motes.vel[j] = (Math.random() - 0.5) * 0.25;
    motes.vel[j + 1] = 0.15 + Math.random() * 0.35;
    motes.vel[j + 2] = (Math.random() - 0.5) * 0.25;
    motes.life[i] = 2 + Math.random() * 4;
    motes.max[i] = motes.life[i];
    motes.grav[i] = -0.05;
    const warm = Math.random() > 0.5;
    motes.col[j] = warm ? 1 : 0.75;
    motes.col[j + 1] = warm ? 0.82 : 0.9;
    motes.col[j + 2] = warm ? 0.45 : 0.6;
  }

  function stepSys(sys, dt, recycleMotes) {
    const p = sys.pos;
    const v = sys.vel;
    for (let i = 0; i < sys.count; i++) {
      if (sys.life[i] <= 0) continue;
      sys.life[i] -= dt;
      const j = i * 3;
      v[j + 1] -= sys.grav[i] * dt;
      p[j] += v[j] * dt;
      p[j + 1] += v[j + 1] * dt;
      p[j + 2] += v[j + 2] * dt;
      if (sys.life[i] <= 0) {
        if (recycleMotes) {
          sys.life[i] = 3 + Math.random() * 4;
          sys.max[i] = sys.life[i];
          p[j + 1] = 0.2;
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.random() * 16;
          p[j] = Math.cos(ang) * rad;
          p[j + 2] = Math.sin(ang) * rad;
        } else {
          p[j + 1] = -50;
        }
      }
    }
    sys.geo.attributes.position.needsUpdate = true;
  }

  return {
    sparks(x, y, z, n, heavy) {
      burst(sparks, x, y, z, n, heavy ? 7 : 4.5, heavy ? 0.45 : 0.28, 9, heavy ? 0xffe0a0 : 0xffb060, 0.8);
    },
    dust(x, y, z, n, speed = 3) {
      burst(dust, x, y + 0.1, z, n, speed, 0.7, 2.5, 0xc8b48a, 0.9);
    },
    gold(x, y, z, n) {
      burst(sparks, x, y, z, n, 6, 0.6, 4, 0xffd27a, 1.2);
    },
    ring(x, z, grow, colorHex, dur = 0.45) {
      const r = rings[ringCursor];
      ringCursor = (ringCursor + 1) % rings.length;
      r.m.visible = true;
      r.m.position.set(x, 0.08, z);
      r.m.scale.setScalar(0.4);
      r.m.material.color.set(colorHex);
      r.m.material.opacity = 0.85;
      r.life = dur;
      r.max = dur;
      r.grow = grow;
    },
    debris(x, y, z, n) {
      for (let k = 0; k < n; k++) {
        const d = debris.find((o) => o.life <= 0);
        if (!d) break;
        d.life = 1.4 + Math.random() * 0.6;
        d.m.visible = true;
        d.m.position.set(x + (Math.random() - 0.5) * 1.2, y + Math.random() * 0.4, z + (Math.random() - 0.5) * 1.2);
        d.m.scale.setScalar(0.5 + Math.random() * 1.1);
        d.v.set((Math.random() - 0.5) * 8, 4 + Math.random() * 7, (Math.random() - 0.5) * 8);
        d.spin.set(Math.random() * 4, Math.random() * 3, Math.random() * 4);
      }
    },
    flash(x, y, z, scale, colorHex) {
      const f = flashes[flashCursor];
      flashCursor = (flashCursor + 1) % flashes.length;
      f.s.visible = true;
      f.s.position.set(x, y, z);
      f.s.material.color.set(colorHex);
      f.s.material.opacity = 0.95;
      f.s.scale.setScalar(scale);
      f.life = 0.28;
      f.max = 0.28;
      f.grow = scale;
    },
    update(dt) {
      stepSys(sparks, dt, false);
      stepSys(dust, dt, false);
      stepSys(motes, dt, true);
      for (const r of rings) {
        if (r.life <= 0) continue;
        r.life -= dt;
        const u = 1 - r.life / r.max;
        r.m.scale.setScalar(0.4 + u * r.grow);
        r.m.material.opacity = Math.max(0, 0.8 * (1 - u));
        if (r.life <= 0) r.m.visible = false;
      }
      for (const d of debris) {
        if (d.life <= 0) continue;
        d.life -= dt;
        d.v.y -= 16 * dt;
        d.m.position.addScaledVector(d.v, dt);
        d.m.rotation.x += d.spin.x * dt;
        d.m.rotation.y += d.spin.y * dt;
        if (d.m.position.y < 0.12) {
          d.m.position.y = 0.12;
          d.v.y *= -0.28;
          d.v.x *= 0.7;
          d.v.z *= 0.7;
        }
        if (d.life <= 0) d.m.visible = false;
      }
      for (const f of flashes) {
        if (f.life <= 0) continue;
        f.life -= dt;
        const u = 1 - f.life / f.max;
        f.s.scale.setScalar(f.grow * (1 + u * 0.8));
        f.s.material.opacity = Math.max(0, 0.9 * (1 - u));
        if (f.life <= 0) f.s.visible = false;
      }
    },
    reset() {
      for (const sys of [sparks, dust]) {
        sys.life.fill(0);
        for (let i = 0; i < sys.count; i++) sys.pos[i * 3 + 1] = -50;
        sys.geo.attributes.position.needsUpdate = true;
      }
      for (const r of rings) {
        r.life = 0;
        r.m.visible = false;
      }
      for (const d of debris) {
        d.life = 0;
        d.m.visible = false;
      }
      for (const f of flashes) {
        f.life = 0;
        f.s.visible = false;
      }
    },
  };
}
