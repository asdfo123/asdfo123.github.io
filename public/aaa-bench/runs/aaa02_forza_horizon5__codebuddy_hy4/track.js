import * as THREE from 'three';
import { makeAsphalt, makeAsphaltRough, makeSand, makeGrass, makeBarrier, makeChevron } from './textures.js';

// A gently winding desert road through a festival zone.
// Control points define centerline; we build a continuous ribbon mesh.
export function buildTrack(scene, quality = 1) {
  const group = new THREE.Group();
  scene.add(group);

  // Build a long closed-ish loop with sweeping curves, hills and a festival section.
  const pts = [];
  const N = 40;
  for (let i = 0; i < N; i++) {
    const t = i / N * Math.PI * 2;
    // large meandering loop, radius ~ 240 m, with wiggle
    const rad = 240 + 46 * Math.sin(t * 3 + 0.6) + 22 * Math.sin(t * 5);
    let x = Math.cos(t) * rad;
    let z = Math.sin(t) * rad;
    // gentle elevation — kept small so the road always stays above the
    // flat desert ground plane (y = -1.6) and is never buried by it.
    const y = 0.7 * Math.sin(t * 2) + 0.3 * Math.sin(t * 4 + 1);
    pts.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  const SEG = Math.floor(900 * quality);
  const samples = [];
  for (let i = 0; i <= SEG; i++) {
    const u = i / SEG;
    const p = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    // side vector (perpendicular in XZ plane)
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    samples.push({ u, p, tangent, side });
  }
  const LENGTH = curve.getLength();

  const ROAD_W = 11.5;      // full asphalt width
  const SHOULDER_W = 5.0;   // sand shoulder each side
  const LANE = ROAD_W / 2;

  // ---- Asphalt ribbon ----
  const positions = [], uvs = [], normals = [], indices = [];
  const halfW = ROAD_W / 2;
  for (let i = 0; i <= SEG; i++) {
    const s = samples[i];
    const l = s.p.clone().addScaledVector(s.side, -halfW);
    const r = s.p.clone().addScaledVector(s.side, halfW);
    positions.push(l.x, l.y + 0.02, l.z, r.x, r.y + 0.02, r.z);
    normals.push(0, 1, 0, 0, 1, 0);
    const v = s.u * LENGTH / 12; // texture repeats ~ every 12m
    uvs.push(0, v, 1, v);
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
    indices.push(a, c, b, b, c, d);
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  roadGeo.setIndex(indices);
  const asphalt = makeAsphalt(); asphalt.repeat.set(1, 1);
  const rough = makeAsphaltRough();
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt, roughnessMap: rough, roughness: 0.95, metalness: 0.02,
    color: 0xffffff,
  });
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  group.add(road);

  // ---- Sand shoulders (two ribbons) ----
  const sandMat = new THREE.MeshStandardMaterial({ map: makeSand(), roughness: 1, color: 0xd8bd90 });
  // tint the big sand texture using repeat to tile
  sandMat.map.repeat.set(6, 60);
  for (const sgn of [-1, 1]) {
    const sp = [], su = [], sn = [], si = [];
    for (let i = 0; i <= SEG; i++) {
      const s = samples[i];
      const inner = s.p.clone().addScaledVector(s.side, sgn * halfW);
      const outer = s.p.clone().addScaledVector(s.side, sgn * (halfW + SHOULDER_W));
      inner.y += 0.0; outer.y -= 0.25;
      sp.push(inner.x, inner.y, inner.z, outer.x, outer.y, outer.z);
      sn.push(0, 1, 0, 0, 1, 0);
      const v = s.u * LENGTH / 12;
      su.push(0, v, 1, v);
    }
    for (let i = 0; i < SEG; i++) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      si.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
    g.setIndex(si);
    const m = new THREE.Mesh(g, sandMat);
    m.receiveShadow = true;
    group.add(m);
  }

  // ---- Vast desert ground plane (far terrain) ----
  const sandTex = makeSand(); sandTex.repeat.set(60, 60);
  const groundMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, color: 0xcdb085 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.6;
  ground.receiveShadow = true;
  group.add(ground);

  // ---- Lane markings: dashed yellow center line + white edge lines ----
  function ribbon(offset, width, colorMat, y = 0.06) {
    const p = [], uv = [], nn = [], idx = [];
    const w = width / 2;
    for (let i = 0; i <= SEG; i++) {
      const s = samples[i];
      const a = s.p.clone().addScaledVector(s.side, offset - w);
      const b = s.p.clone().addScaledVector(s.side, offset + w);
      p.push(a.x, a.y + y, a.z, b.x, b.y + y, b.z);
      nn.push(0, 1, 0, 0, 1, 0);
      const v = s.u * LENGTH / 4;
      uv.push(0, v, 1, v);
    }
    for (let i = 0; i < SEG; i++) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return new THREE.Mesh(g, colorMat);
  }

  // Edge lines (solid white)
  const whiteLine = new THREE.MeshBasicMaterial({ color: 0xf0ece0 });
  group.add(ribbon(-halfW + 0.35, 0.16, whiteLine, 0.065));
  group.add(ribbon(halfW - 0.35, 0.16, whiteLine, 0.065));

  // Dashed yellow center lines (double-ish) via instanced quads along track
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xf3c020 });
  const dashGeo = new THREE.PlaneGeometry(0.14, 3.0);
  const dashCount = Math.floor(LENGTH / 7);
  const dashes = new THREE.InstancedMesh(dashGeo, yellowMat, dashCount * 2);
  const dummy = new THREE.Object3D();
  let di = 0;
  for (let k = 0; k < dashCount; k++) {
    const u = k / dashCount;
    const s = sampleAt(samples, u);
    for (const off of [-0.22, 0.22]) {
      const pos = s.p.clone().addScaledVector(s.side, off);
      dummy.position.set(pos.x, pos.y + 0.07, pos.z);
      dummy.rotation.set(-Math.PI / 2, 0, Math.atan2(s.tangent.x, s.tangent.z));
      dummy.updateMatrix();
      dashes.setMatrixAt(di++, dummy.matrix);
    }
  }
  dashes.instanceMatrix.needsUpdate = true;
  group.add(dashes);

  // ---- Rumble / kerb strips on some corners (festival feel) ----
  // Represented by thin colored edge markers near festival region.

  // ---- Concrete barriers along a stretch (festival walls) ----
  const barrierMat = new THREE.MeshStandardMaterial({ map: makeBarrier(), roughness: 0.9, color: 0x8a8a88 });
  const chevronMat = new THREE.MeshBasicMaterial({ map: makeChevron(), side: THREE.DoubleSide });
  // place barriers on outside of selected corners for ~ a fraction of track
  for (let k = 0; k < 150; k++) {
    const u = 0.30 + (k / 150) * 0.22; // festival stretch
    const s = sampleAt(samples, u);
    const off = (ROAD_W / 2 + SHOULDER_W + 0.6);
    const pos = s.p.clone().addScaledVector(s.side, -off);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.0, 0.5), barrierMat);
    bar.position.set(pos.x, pos.y + 0.5, pos.z);
    bar.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    bar.castShadow = true; bar.receiveShadow = true;
    group.add(bar);
  }
  for (let k = 0; k < 150; k++) {
    const u = 0.62 + (k / 150) * 0.18;
    const s = sampleAt(samples, u);
    const off = (ROAD_W / 2 + SHOULDER_W + 0.6);
    const pos = s.p.clone().addScaledVector(s.side, off);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.0, 0.5), barrierMat);
    bar.position.set(pos.x, pos.y + 0.5, pos.z);
    bar.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    bar.castShadow = true; bar.receiveShadow = true;
    group.add(bar);
  }
  // Chevron boards at a few sharp corners
  for (const u of [0.31, 0.50, 0.63, 0.79]) {
    const s = sampleAt(samples, u);
    const pos = s.p.clone().addScaledVector(s.side, -(ROAD_W / 2 + SHOULDER_W + 1.2));
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), chevronMat);
    board.position.set(pos.x, pos.y + 1.6, pos.z);
    board.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + Math.PI / 2;
    group.add(board);
  }

  // Festival grass verges near the event stretch
  const grassMat = new THREE.MeshStandardMaterial({ map: makeGrass(), roughness: 1, color: 0x9ab85a });
  grassMat.map.repeat.set(1, 40);
  for (let k = 0; k < 90; k++) {
    const u = 0.30 + (k / 90) * 0.22;
    const s = sampleAt(samples, u);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(SHOULDER_W + 3, 3.6), grassMat);
    const pos = s.p.clone().addScaledVector(s.side, (ROAD_W / 2 + SHOULDER_W + 2.2));
    g.rotation.set(-Math.PI / 2, 0, Math.atan2(s.tangent.x, s.tangent.z));
    g.position.set(pos.x, pos.y - 0.1, pos.z);
    group.add(g);
  }

  // Sampling helpers
  function sampleAt(arr, u) {
    const f = ((u % 1) + 1) % 1 * (arr.length - 1);
    const i = Math.floor(f), frac = f - i;
    const a = arr[i], b = arr[(i + 1) % arr.length];
    const p = a.p.clone().lerp(b.p, frac);
    const tangent = a.tangent.clone().lerp(b.tangent, frac).normalize();
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    return { u, p, tangent, side };
  }

  return {
    group, curve, samples, LENGTH, ROAD_W, SHOULDER_W,
    sampleAt(u) { return sampleAt(this.samples, u); },
    // convert world position to nearest track u & lateral offset (for off-road / progress)
    nearest(x, z, hintU = null) {
      let best = null, bestD = Infinity;
      // coarse search around hint, else full
      let start = 0, end = samples.length - 1;
      if (hintU != null) {
        const c = Math.floor((((hintU % 1) + 1) % 1) * (samples.length - 1));
        start = Math.max(0, c - 60); end = Math.min(samples.length - 1, c + 60);
      }
      for (let i = start; i <= end; i += 2) {
        const s = samples[i];
        const dx = x - s.p.x, dz = z - s.p.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; best = s; }
      }
      // refine
      if (best) {
        const i = samples.indexOf(best);
        for (let j = Math.max(0, i - 2); j <= Math.min(samples.length - 1, i + 2); j++) {
          const s = samples[j];
          const dx = x - s.p.x, dz = z - s.p.z;
          const d = dx * dx + dz * dz;
          if (d < bestD) { bestD = d; best = s; }
        }
      }
      const lateral = best ? (x - best.p.x) * best.side.x + (z - best.p.z) * best.side.z : 0;
      return { u: best ? best.u : 0, lateral, dist: Math.sqrt(bestD), p: best.p, tangent: best.tangent, side: best.side };
    }
  };
}
