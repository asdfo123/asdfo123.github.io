// world.js — dusk metropolis: skyscrapers, park, river, sky, lighting, waypoint rings
import * as THREE from '../../_shared/three.module.js';
import {
  facadeVariants, makeStreetTexture, makeGlowTexture, makeSkyTexture,
  makeBillboardTexture, makeRoofTexture, rng,
} from './textures.js';

const TILE_W = 40;   // world units per facade texture tile (16 windows across)
const TILE_H = 80;   // world units per facade tile (32 window rows)
const BLOCK = 92;    // grid spacing (building + street)
const GRID = 7;      // -GRID..GRID

// Build a unit box whose UVs are scaled per-face so windows tile at consistent world size.
function buildingGeometry(w, h, d, uOff, vOff) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const uv = g.attributes.uv;
  // face order: px, nx, py, ny, pz, nz — 4 verts each
  const faces = [
    [d / TILE_W, h / TILE_H], // +x
    [d / TILE_W, h / TILE_H], // -x
    [w / TILE_W, d / TILE_W], // +y roof
    [w / TILE_W, d / TILE_W], // -y
    [w / TILE_W, h / TILE_H], // +z
    [w / TILE_W, h / TILE_H], // -z
  ];
  for (let f = 0; f < 6; f++) {
    const su = faces[f][0], sv = faces[f][1];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * su + uOff, uv.getY(k) * sv + vOff);
    }
  }
  uv.needsUpdate = true;
  return g;
}

export function buildWorld(scene, renderer) {
  const R = rng(20241204);
  const world = new THREE.Group();
  scene.add(world);

  // ---------------------------------------------------------------- sky
  const skyTex = makeSkyTexture();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(2600, 32, 20),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.renderOrder = -1;
  world.add(sky);

  // atmospheric fog — dusty dusk haze
  const fogColor = new THREE.Color('#7b6a6e');
  scene.fog = new THREE.FogExp2(fogColor, 0.00095);

  // ---------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight(0x7590c0, 0x2a1c18, 0.85);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb478, 1.75);
  sun.position.set(500, 240, 160);
  world.add(sun);
  world.add(sun.target);
  const fill = new THREE.DirectionalLight(0x8098c8, 0.35);
  fill.position.set(-400, 180, -300);
  world.add(fill);
  const sunGlow = makeGlowTexture('rgba(255,214,166,0.95)', 'rgba(255,180,120,0)');
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunGlow, color: 0xffd0a0, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false,
  }));
  sunSprite.scale.set(900, 900, 1);
  sunSprite.position.set(1500, 260, -1400);
  world.add(sunSprite);

  // ---------------------------------------------------------------- facades
  const variants = facadeVariants(4);
  const facadeMats = variants.map(v => new THREE.MeshStandardMaterial({
    map: v.map,
    emissiveMap: v.emissiveMap,
    emissive: new THREE.Color(0xffcf94),
    emissiveIntensity: 1.15,
    roughnessMap: v.roughnessMap,
    roughness: 0.78,
    metalness: 0.18,
    normalMap: v.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0xffffff,
  }));

  const buildings = [];
  const bodyGroup = new THREE.Group();
  world.add(bodyGroup);

  // park region (grid cells) — carve out a green central park like the reference
  const isPark = (gx, gz) => gx >= 2 && gx <= 4 && gz >= -1 && gz <= 1;

  for (let gx = -GRID; gx <= GRID; gx++) {
    for (let gz = -GRID; gz <= GRID; gz++) {
      if (isPark(gx, gz)) continue;
      // thin out the outskirts a little + random gaps for variety
      const radial = Math.hypot(gx, gz) / GRID;
      if (R() < 0.06 + radial * 0.10) continue;

      const w = 34 + R() * 30;
      const d = 34 + R() * 30;
      // downtown height falloff + occasional landmark supertall
      const centerBonus = Math.max(0, 1 - radial) * 190;
      let h = 55 + R() * 95 + centerBonus;
      if (R() < 0.07) h += 140 + R() * 130; // landmark towers
      h = Math.min(h, 470);

      const x = gx * BLOCK + (R() - 0.5) * 14;
      const z = gz * BLOCK + (R() - 0.5) * 14;

      const vi = Math.floor(R() * facadeMats.length);
      const geo = buildingGeometry(w, h, d, R(), R());
      const mesh = new THREE.Mesh(geo, facadeMats[vi]);
      mesh.position.set(x, h / 2, z);
      mesh.scale.set(w, h, d);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      bodyGroup.add(mesh);

      // setback crown on some tall towers
      if (h > 210 && R() < 0.5) {
        const cw = w * 0.62, cd = d * 0.62, ch = 18 + R() * 40;
        const crown = new THREE.Mesh(buildingGeometry(cw, ch, cd, R(), R()), facadeMats[vi]);
        crown.position.set(x, h + ch / 2, z);
        crown.scale.set(cw, ch, cd);
        bodyGroup.add(crown);
        h += ch;
      }

      const b = {
        x, z, w, d, h,
        minX: x - w / 2, maxX: x + w / 2,
        minZ: z - d / 2, maxZ: z + d / 2,
        topY: h,
      };
      buildings.push(b);
    }
  }

  // ---------------------------------------------------------------- rooftops (instanced, 1 draw call)
  const roofTex = makeRoofTexture();
  const roofMat = new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.95, color: 0x9a9aa2 });
  const roofGeo = new THREE.BoxGeometry(1, 1, 1);
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, buildings.length);
  const m4 = new THREE.Matrix4();
  buildings.forEach((b, i) => {
    m4.makeScale(b.w * 1.01, 1.4, b.d * 1.01);
    m4.setPosition(b.x, b.topY, b.z);
    roofs.setMatrixAt(i, m4);
  });
  roofs.instanceMatrix.needsUpdate = true;
  world.add(roofs);

  // rooftop props (AC boxes / vents) on a subset — instanced
  const propCount = Math.floor(buildings.length * 0.9);
  const propMat = new THREE.MeshStandardMaterial({ color: 0x4a4b52, roughness: 0.85, metalness: 0.25 });
  const props = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), propMat, propCount);
  let pi = 0;
  for (const b of buildings) {
    if (pi >= propCount) break;
    const pw = 5 + R() * 8, ph = 3 + R() * 5, pd = 5 + R() * 8;
    m4.makeScale(pw, ph, pd);
    m4.setPosition(b.x + (R() - 0.5) * b.w * 0.5, b.topY + ph / 2 + 0.7, b.z + (R() - 0.5) * b.d * 0.5);
    props.setMatrixAt(pi++, m4);
  }
  props.count = pi;
  props.instanceMatrix.needsUpdate = true;
  world.add(props);

  // bright antennas on landmark towers
  const antMat = new THREE.MeshBasicMaterial({ color: 0xff5a6a });
  for (const b of buildings) {
    if (b.topY > 300 && R() < 0.7) {
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.1, 26, 6),
        new THREE.MeshStandardMaterial({ color: 0x6a6a72, metalness: 0.6, roughness: 0.5 }));
      ant.position.set(b.x, b.topY + 13, b.z);
      world.add(ant);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), antMat);
      tip.position.set(b.x, b.topY + 27, b.z);
      world.add(tip);
    }
  }

  // ---------------------------------------------------------------- ground / streets
  const street = makeStreetTexture();
  street.map.repeat.set(44, 44);
  street.normalMap.repeat.set(44, 44);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4200, 4200),
    new THREE.MeshStandardMaterial({
      map: street.map, normalMap: street.normalMap, color: 0x8f8a86,
      roughness: 0.94, metalness: 0.05,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  world.add(ground);

  // glowing avenue strips (the warm light ribbons seen in the video) — instanced
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xffb060, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const avenueCount = (GRID * 2 + 1) * 2;
  const avenues = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMat, avenueCount);
  let ai = 0;
  for (let g = -GRID; g <= GRID; g++) {
    // longitudinal strips (along z) between blocks
    m4.makeScale(9, BLOCK * (GRID * 2 + 1), 1);
    m4.setPosition(g * BLOCK + BLOCK / 2, 0.6, 0);
    // rotate plane to lie flat: use makeRotationX then scale
    const q = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    const sc = new THREE.Matrix4().makeScale(9, BLOCK * (GRID * 2 + 1), 1);
    const rot = new THREE.Matrix4().compose(
      new THREE.Vector3(g * BLOCK + BLOCK / 2, 0.6, 0),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)),
      new THREE.Vector3(9, BLOCK * (GRID * 2 + 1), 1)
    );
    avenues.setMatrixAt(ai++, rot);
    const rot2 = new THREE.Matrix4().compose(
      new THREE.Vector3(0, 0.6, g * BLOCK + BLOCK / 2),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2)),
      new THREE.Vector3(9, BLOCK * (GRID * 2 + 1), 1)
    );
    avenues.setMatrixAt(ai++, rot2);
  }
  avenues.count = ai;
  avenues.instanceMatrix.needsUpdate = true;
  world.add(avenues);

  // ---------------------------------------------------------------- central park
  const parkMinX = 2 * BLOCK - BLOCK / 2, parkMaxX = 4 * BLOCK + BLOCK / 2;
  const parkMinZ = -1 * BLOCK - BLOCK / 2, parkMaxZ = 1 * BLOCK + BLOCK / 2;
  const park = new THREE.Mesh(
    new THREE.PlaneGeometry(parkMaxX - parkMinX, parkMaxZ - parkMinZ),
    new THREE.MeshStandardMaterial({ color: 0x24351f, roughness: 1 })
  );
  park.rotation.x = -Math.PI / 2;
  park.position.set((parkMinX + parkMaxX) / 2, 0.4, (parkMinZ + parkMaxZ) / 2);
  world.add(park);
  // pond
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(38, 32),
    new THREE.MeshStandardMaterial({ color: 0x123038, roughness: 0.18, metalness: 0.5,
      emissive: 0x0a3840, emissiveIntensity: 0.5 })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set((parkMinX + parkMaxX) / 2 - 30, 0.5, (parkMinZ + parkMaxZ) / 2 + 20);
  world.add(pond);
  // trees (instanced foliage + trunks)
  const treeN = 130;
  const foliage = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0x2f4a26, roughness: 1, flatShading: true }), treeN);
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.5, 0.7, 5, 5),
    new THREE.MeshStandardMaterial({ color: 0x3a2c1e, roughness: 1 }), treeN);
  for (let i = 0; i < treeN; i++) {
    const tx = parkMinX + 8 + R() * (parkMaxX - parkMinX - 16);
    const tz = parkMinZ + 8 + R() * (parkMaxZ - parkMinZ - 16);
    const s = 5 + R() * 6;
    m4.makeScale(s, s * 1.2, s); m4.setPosition(tx, 5 + s, tz);
    foliage.setMatrixAt(i, m4);
    m4.makeScale(1, 1, 1); m4.setPosition(tx, 2.5, tz);
    trunks.setMatrixAt(i, m4);
  }
  foliage.instanceMatrix.needsUpdate = true; trunks.instanceMatrix.needsUpdate = true;
  world.add(foliage, trunks);

  // ---------------------------------------------------------------- river along the west edge
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 3000),
    new THREE.MeshStandardMaterial({ color: 0x1c2c3c, roughness: 0.22, metalness: 0.55,
      emissive: 0x102030, emissiveIntensity: 0.35 })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(-1250, 0.35, 0);
  world.add(river);

  // ---------------------------------------------------------------- neon billboards
  const billboardGlow = makeGlowTexture('rgba(255,255,255,0.5)', 'rgba(255,255,255,0)');
  for (let i = 0; i < 16; i++) {
    const b = buildings[Math.floor(R() * buildings.length)];
    const tex = makeBillboardTexture(100 + i);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95 });
    const bw = 16 + R() * 16, bh = bw * 0.55;
    const bb = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat);
    const face = Math.floor(R() * 4);
    const y = Math.min(b.topY - 10, 70 + R() * (b.topY - 80));
    if (face === 0) { bb.position.set(b.x, y, b.maxZ + 0.6); }
    else if (face === 1) { bb.position.set(b.x, y, b.minZ - 0.6); bb.rotation.y = Math.PI; }
    else if (face === 2) { bb.position.set(b.maxX + 0.6, y, b.z); bb.rotation.y = Math.PI / 2; }
    else { bb.position.set(b.minX - 0.6, y, b.z); bb.rotation.y = -Math.PI / 2; }
    world.add(bb);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: billboardGlow,
      color: 0xff60d0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.set(bw * 2.2, bh * 2.6, 1);
    halo.position.copy(bb.position);
    world.add(halo);
  }

  // ---------------------------------------------------------------- waypoint rings
  const route = [
    [0, 150, 430],
    [-190, 165, 210],
    [150, 130, -30],
    [300, 185, -300],
    [-30, 145, -520],
    [-320, 175, -700],
  ];
  const waypoints = [];
  const ringGeo = new THREE.TorusGeometry(1, 0.055, 10, 48);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.22,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  route.forEach((w, idx) => {
    const grp = new THREE.Group();
    grp.position.set(w[0], w[1], w[2]);
    const radius = 27;
    const ring = new THREE.Mesh(ringGeo, ringMat.clone());
    ring.scale.set(radius, radius, radius);
    grp.add(ring);
    // inner rotating ring
    const ring2 = new THREE.Mesh(ringGeo, ringMat.clone());
    ring2.scale.set(radius * 0.82, radius * 0.82, radius * 0.82);
    ring2.material.opacity = 0.45;
    grp.add(ring2);
    // soft glow disc
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.95, 32), coreMat.clone());
    disc.position.z = 0;
    grp.add(disc);
    // glow halo
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: billboardGlow, color: 0xffc23a,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.55 }));
    halo.scale.set(radius * 3.4, radius * 3.4, 1);
    grp.add(halo);
    // light beam column
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.5, radius * 0.15, 240, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffb030, transparent: true, opacity: 0.045,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
    );
    beam.position.y = -120;
    grp.add(beam);
    world.add(grp);
    waypoints.push({ pos: new THREE.Vector3(w[0], w[1], w[2]), radius, group: grp,
      ring, ring2, disc, halo, beam, index: idx, active: false });
  });

  // ---------------------------------------------------------------- web anchor candidates
  // upper corners / roof edges of buildings — where webs can attach
  const anchors = [];
  for (const b of buildings) {
    const hy = b.topY * 0.82;
    const e = 0.5;
    anchors.push(new THREE.Vector3(b.minX - e, hy, b.minZ - e));
    anchors.push(new THREE.Vector3(b.maxX + e, hy, b.minZ - e));
    anchors.push(new THREE.Vector3(b.minX - e, hy, b.maxZ + e));
    anchors.push(new THREE.Vector3(b.maxX + e, hy, b.maxZ + e));
    anchors.push(new THREE.Vector3(b.x, b.topY + 2, b.z));
  }

  // ---------------------------------------------------------------- helpers
  const _tmp = new THREE.Vector3();
  function nearestAnchor(p, fwd) {
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      _tmp.subVectors(a, p);
      const dist = _tmp.length();
      if (dist < 34 || dist > 230) continue;
      if (a.y < p.y + 14) continue; // must be above the hero
      const dir = _tmp.multiplyScalar(1 / dist);
      const ahead = dir.x * fwd.x + dir.z * fwd.z; // prefer anchors ahead
      const up = dir.y;
      const score = ahead * 2.2 + up * 1.0 - Math.abs(dist - 110) * 0.006;
      if (score > bestScore) { bestScore = score; best = a; }
    }
    return best;
  }

  function buildingCollision(p, radius) {
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (p.y > b.topY + 2 || p.y < -2) continue;
      if (p.x > b.minX - radius && p.x < b.maxX + radius &&
          p.z > b.minZ - radius && p.z < b.maxZ + radius) return b;
    }
    return null;
  }

  let time = 0;
  function update(dt, heroPos) {
    time += dt;
    // sun shadow rig follows the hero so the local lighting stays crisp
    sun.position.set(heroPos.x + 420, 260, heroPos.z + 150);
    sun.target.position.set(heroPos.x, 0, heroPos.z);
    sun.target.updateMatrixWorld();
    // animate waypoint rings
    for (const w of waypoints) {
      w.ring.rotation.z += dt * 0.5;
      w.ring2.rotation.z -= dt * 0.8;
      w.ring2.rotation.x = Math.sin(time * 0.6 + w.index) * 0.25;
      const pulse = 0.75 + Math.sin(time * 2.2 + w.index * 0.7) * 0.25;
      w.halo.material.opacity = w.active ? 0.5 * pulse + 0.35 : 0.10;
      w.disc.material.opacity = w.active ? 0.20 + pulse * 0.12 : 0.05;
      w.beam.material.opacity = w.active ? 0.06 : 0.012;
      w.ring.material.opacity = w.active ? 0.95 : 0.22;
      w.ring2.material.opacity = w.active ? 0.45 : 0.08;
      w.group.lookAt(heroPos.x, w.pos.y, heroPos.z); // rings face the player
    }
  }

  function setActiveWaypoint(i) {
    waypoints.forEach((w, k) => { w.active = (k === i); });
  }

  return {
    group: world, buildings, anchors, waypoints, sun, sky,
    nearestAnchor, buildingCollision, update, setActiveWaypoint,
    parkCenter: new THREE.Vector3((parkMinX + parkMaxX) / 2, 0, (parkMinZ + parkMaxZ) / 2),
    bounds: GRID * BLOCK,
  };
}
