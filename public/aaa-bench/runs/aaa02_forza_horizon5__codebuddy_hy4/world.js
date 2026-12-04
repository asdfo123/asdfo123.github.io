import * as THREE from 'three';
import { makeSky } from './textures.js';
import {
  makeCactus, makePalm, makeScrub, makeRock, makePole, makeTent,
  makeFlagBanner, makeCheckpointPole, makeGate, makeFestivalArch,
  makeMountains, makeClouds, makeChevronBoard
} from './models.js';

function rand(seed) { let s = seed >>> 0; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// Place a mesh on the ground at a track-relative u and lateral offset.
function place(track, group, u, lateral, yOffset = 0, faceTangent = false, sgn = 1) {
  const s = track.sampleAt(u);
  const pos = s.p.clone().addScaledVector(s.side, lateral);
  group.position.set(pos.x, pos.y + yOffset, pos.z);
  if (faceTangent) group.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) * sgn;
  return s;
}

export function buildWorld(scene, track, opts = {}) {
  const q = opts.quality ?? 1;
  const group = new THREE.Group();
  scene.add(group);
  const r = rand(12345);

  // ---- Sky dome ----
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1200, 32, 16),
    new THREE.MeshBasicMaterial({ map: makeSky(), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(sky);
  scene.add(makeMountains());
  scene.add(makeClouds());

  // ---- Lighting ----
  const hemi = new THREE.HemisphereLight(0xbfe0ff, 0xc9a978, 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.3);
  sun.position.set(120, 180, -80);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const S = 90;
  sun.shadow.camera.left = -S; sun.shadow.camera.right = S;
  sun.shadow.camera.top = S; sun.shadow.camera.bottom = -S;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 600;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  const ambient = new THREE.AmbientLight(0xffffff, 0.25);
  scene.add(ambient);

  // Sun glow sprite
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(0.2, 'rgba(255,244,200,0.6)');
      g.addColorStop(1, 'rgba(255,240,190,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(),
    color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  sunGlow.position.set(400, 300, -700);
  sunGlow.scale.set(260, 260, 1);
  scene.add(sunGlow);

  // Fog for atmospheric depth
  scene.fog = new THREE.FogExp2(0xcfe0e8, 0.0016);

  // ---- Roadside scenery: dense near road, sparse far ----
  const sceneryCount = Math.floor(420 * q);
  for (let i = 0; i < sceneryCount; i++) {
    const u = r();
    const side = r() > 0.5 ? 1 : -1;
    const lateral = side * (track.ROAD_W / 2 + track.SHOULDER_W + 1.5 + r() * 60);
    let obj, scale;
    const pick = r();
    if (pick < 0.18) { obj = makeCactus(0.8 + r() * 1.6); }
    else if (pick < 0.30) { obj = makePalm(0.8 + r() * 0.9); }
    else if (pick < 0.72) { obj = makeScrub(0.6 + r() * 1.8); }
    else if (pick < 0.9) { obj = makeRock(0.5 + r() * 1.4); }
    else { obj = makePole(); }
    place(track, obj, u, lateral, 0);
    obj.rotation.y += r() * Math.PI * 2;
    group.add(obj);
  }

  // ---- Distant cactus clusters & rocks scattered far out ----
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI * 2, dist = 300 + r() * 500;
    const obj = r() > 0.5 ? makeCactus(0.6 + r()) : makeScrub(1 + r() * 2);
    obj.position.set(Math.cos(a) * dist, -1.4, Math.sin(a) * dist);
    group.add(obj);
  }

  // ---- Telephone / light poles along road every ~ 35m ----
  const poleStep = 0.022;
  for (let u = 0; u < 1; u += poleStep) {
    const obj = makePole();
    place(track, obj, u, (track.ROAD_W / 2 + track.SHOULDER_W + 2.2), 0);
    group.add(obj);
  }

  // ---- Festival zone (~ u 0.30 - 0.55): tents, banners, chevrons, flags ----
  for (let i = 0; i < 7; i++) {
    const u = 0.30 + i * 0.035;
    const tent = makeTent(1 + r() * 0.5);
    place(track, tent, u, -(track.ROAD_W / 2 + track.SHOULDER_W + 9 + r() * 5), 0, true);
    group.add(tent);
  }
  for (let i = 0; i < 6; i++) {
    const u = 0.31 + i * 0.04;
    const flag = makeFlagBanner('HORIZON', '#12a6c9', '#0a4f8a', 6 + r() * 2);
    place(track, flag, u, (track.ROAD_W / 2 + track.SHOULDER_W + 3 + r() * 2), 0);
    group.add(flag);
  }
  for (let i = 0; i < 5; i++) {
    const u = 0.33 + i * 0.045;
    const cp = makeCheckpointPole();
    place(track, cp, u, -(track.ROAD_W / 2 + track.SHOULDER_W + 2.0), 0);
    group.add(cp);
  }
  for (const u of [0.29, 0.52, 0.60, 0.78]) {
    const cb = makeChevronBoard();
    place(track, cb, u, -(track.ROAD_W / 2 + track.SHOULDER_W + 1.6), 0, false);
    group.add(cb);
  }
  // grass tufts / bushes near festival edges
  for (let i = 0; i < 80; i++) {
    const u = 0.29 + r() * 0.28;
    const side = r() > 0.5 ? 1 : -1;
    const bush = makeScrub(0.5 + r() * 1.1);
    place(track, bush, u, side * (track.ROAD_W / 2 + track.SHOULDER_W + 2 + r() * 6), 0);
    group.add(bush);
  }

  // ---- Festival arch at start/finish ----
  const arch = makeFestivalArch(20);
  place(track, arch, 0.0, 0, 0, true);
  group.add(arch);

  // ---- Checkpoint gates ----
  // 8 gates evenly around the loop; gate 0 = start/finish line.
  const GATE_US = [0.0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];
  const gates = [];
  GATE_US.forEach((u, i) => {
    const gate = makeGate(track.ROAD_W + 3);
    const s = place(track, gate, u, 0, 0, true);
    group.add(gate);
    gates.push({ u, mesh: gate, index: i, s });
  });

  // ---- Distant festival structures (geometric shards like the reference) ----
  const shardMat = new THREE.MeshStandardMaterial({ color: 0x183f3a, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const u = 0.34 + r() * 0.2;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(4 + r() * 4, 5 + r() * 4, 3), shardMat);
    place(track, shard, u, (track.ROAD_W / 2 + track.SHOULDER_W + 16 + r() * 12), 0);
    shard.rotation.y = r() * 6; shard.rotation.z = (r() - 0.5) * 0.5;
    group.add(shard);
  }

  return { group, sun, hemi, sky, gates, GATE_US, sunTarget: sun.target };
}
