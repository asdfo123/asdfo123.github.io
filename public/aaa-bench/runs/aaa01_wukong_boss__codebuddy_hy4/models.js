// Multi-part sculpted characters, weapons and environment props.
import * as THREE from '../../_shared/three.module.js';

export function buildMaterials(T) {
  const std = (tex, color, extra = {}) => new THREE.MeshStandardMaterial({
    map: tex.map, roughnessMap: tex.roughnessMap, normalMap: tex.normalMap,
    color: color ?? 0xffffff, roughness: 0.9, metalness: 0.0,
    normalScale: new THREE.Vector2(0.7, 0.7), ...extra,
  });
  const M = {
    ground: std(T.ground, 0xffffff, { normalScale: new THREE.Vector2(0.5, 0.5) }),
    rock: std(T.rock, 0xffffff),
    bark: std(T.bark, 0xffffff, { normalScale: new THREE.Vector2(1.0, 1.0) }),
    stone: std(T.stone, 0xffffff),
    paleStone: std(T.paleStone, 0xffffff),
    flesh: std(T.flesh, 0xffffff),
    robe: std(T.robe, 0xffffff),
    gold: std(T.gold, 0xffffff, { metalness: 0.75, roughness: 0.4 }),
    fur: std(T.fur, 0xffffff),
    // solid tints
    robeDark: new THREE.MeshStandardMaterial({ color: 0x2b2f52, roughness: 0.9 }),
    robeLight: new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.92 }),
    sash: new THREE.MeshStandardMaterial({ color: 0x9c2b26, roughness: 0.85 }),
    wrap: new THREE.MeshStandardMaterial({ color: 0xb9ae90, roughness: 0.95 }),
    darkIron: new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.55, metalness: 0.7 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x6b7178, roughness: 0.4, metalness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ map: T.bark.map, roughnessMap: T.bark.roughnessMap, normalMap: T.bark.normalMap, color: 0x8a6a44, roughness: 0.8 }),
    skinDark: new THREE.MeshStandardMaterial({ color: 0x3a3632, roughness: 0.85 }),
    bossHide: new THREE.MeshStandardMaterial({ color: 0x35302c, roughness: 0.95 }),
    bossClaw: new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: 0.7 }),
    bone: new THREE.MeshStandardMaterial({ color: 0xd8d2bc, roughness: 0.8 }),
    ember: new THREE.MeshStandardMaterial({ color: 0xff7a26, emissive: 0xff5510, emissiveIntensity: 2.4, roughness: 0.5 }),
    eye: new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0xffa020, emissiveIntensity: 3.0, roughness: 0.3 }),
    moss: new THREE.MeshStandardMaterial({ color: 0x2c4a1e, roughness: 1 }),
    fern: new THREE.MeshStandardMaterial({ map: T.fern, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }),
  };
  return M;
}

// ---- helpers ----
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m); return m;
}
function sph(r, mat, p, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, p, x, y, z);
  m.scale.set(sx, sy, sz); return m;
}
function caps(rt, len, mat, p, x, y, z) {
  return mesh(new THREE.CapsuleGeometry(rt, len, 6, 12), mat, p, x, y, z);
}
function cyl(r1, r2, h, mat, p, x, y, z, seg = 12) {
  return mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat, p, x, y, z);
}
function box(w, h, d, mat, p, x, y, z) {
  return mesh(new THREE.BoxGeometry(w, h, d), mat, p, x, y, z);
}
function cone(r, h, mat, p, x, y, z, seg = 10) {
  return mesh(new THREE.ConeGeometry(r, h, seg), mat, p, x, y, z);
}

// =====================================================================
// HERO: monkey warrior with staff. Returns { root, parts, staff } for animation.
// Local space: +Z forward, standing on y=0, ~1.75 units tall.
// =====================================================================
export function buildHero(M) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const parts = {};

  // pelvis / torso
  parts.hips = sph(0.26, M.robeDark, body, 0, 0.92, 0, 1.1, 0.8, 0.85);
  const torso = new THREE.Group(); torso.position.set(0, 0.92, 0); body.add(torso); parts.torso = torso;
  sph(0.34, M.robe, torso, 0, 0.38, 0, 1.15, 1.25, 0.9);
  sph(0.3, M.robeDark, torso, 0, 0.62, 0, 1.05, 0.55, 0.9);

  // layered robe skirt (tapered cloth over legs)
  const skirt = cyl(0.34, 0.46, 0.62, M.robe, torso, 0, -0.12, 0, 14); parts.skirt = skirt;
  // robe front panels + cream trim
  const panel = box(0.26, 0.5, 0.06, M.robeLight, torso, 0, -0.1, 0.33); panel.rotation.x = -0.06;
  box(0.3, 0.07, 0.08, M.sash, torso, 0, 0.16, 0.33);
  // red sash belt + hanging tails
  box(0.74, 0.13, 0.5, M.sash, torso, 0, 0.14, 0);
  const tail = box(0.1, 0.5, 0.04, M.sash, torso, -0.16, -0.16, 0.3); tail.rotation.z = 0.18;
  const tail2 = box(0.09, 0.42, 0.04, M.sash, torso, 0.17, -0.13, 0.3); tail2.rotation.z = -0.22;

  // shoulder pauldrons (dark iron + gold studs)
  for (const s of [-1, 1]) {
    sph(0.17, M.darkIron, torso, s * 0.36, 0.6, 0, 1.2, 0.8, 1.1);
    sph(0.06, M.gold, torso, s * 0.45, 0.64, 0.02);
  }
  // beaded necklace + pendant
  for (let i = 0; i < 11; i++) {
    const a = (i / 10) * Math.PI * 1.15 + Math.PI * 0.42;
    sph(0.035, M.bone, torso, Math.cos(a) * 0.2, 0.52 - Math.abs(Math.sin(a)) * 0.06, Math.sin(a) * 0.2 + 0.12);
  }
  sph(0.055, M.gold, torso, 0, 0.42, 0.29);

  // arms (groups pivot at shoulder)
  const armL = new THREE.Group(), armR = new THREE.Group();
  armL.position.set(-0.38, 0.55, 0); armR.position.set(0.38, 0.55, 0);
  torso.add(armL, armR); parts.armL = armL; parts.armR = armR;
  for (const [a, s] of [[armL, -1], [armR, 1]]) {
    caps(0.105, 0.34, M.robe, a, s * 0.06, -0.24, 0);
    sph(0.1, M.robeDark, a, s * 0.09, -0.44, 0, 1, 0.9, 1);
    // wrapped forearm
    caps(0.085, 0.26, M.wrap, a, s * 0.1, -0.62, 0);
    // fur hand
    sph(0.095, M.fur, a, s * 0.1, -0.82, 0.02);
  }

  // head (monkey): fur skull, muzzle, ears, brow, crest
  const head = new THREE.Group(); head.position.set(0, 0.9, 0.02); torso.add(head); parts.head = head;
  sph(0.22, M.fur, head, 0, 0.14, 0, 1, 1.05, 0.95);
  sph(0.2, M.skinDark, head, 0, 0.12, 0.1, 0.92, 0.9, 1.05); // face
  sph(0.14, M.skinDark, head, 0, 0.04, 0.2, 0.85, 0.6, 0.8); // muzzle
  sph(0.045, M.skinDark, head, 0, 0.08, 0.31, 1, 0.7, 1.2); // nose bridge
  for (const s of [-1, 1]) {
    sph(0.08, M.fur, head, s * 0.22, 0.14, 0, 0.5, 1, 1); // ears
    // glowing eyes
    sph(0.042, M.eye, head, s * 0.085, 0.18, 0.245, 1, 0.8, 0.6);
    sph(0.02, M.darkIron, head, s * 0.085, 0.18, 0.275, 1, 1.2, 0.4); // pupil
    // brow ridge
    const brow = box(0.13, 0.04, 0.06, M.fur, head, s * 0.09, 0.24, 0.24); brow.rotation.z = s * 0.2;
  }
  // headband + tall phoenix crest
  const band = cyl(0.225, 0.225, 0.07, M.gold, head, 0, 0.27, 0, 16);
  const crest = new THREE.Group(); crest.position.set(0, 0.3, -0.02); head.add(crest); parts.crest = crest;
  for (let i = 0; i < 3; i++) {
    const f = cone(0.055 - i * 0.01, 0.42 - i * 0.07, M.gold, crest, (i - 1) * 0.08, 0.2 + i * 0.02, -0.02 - i * 0.03);
    f.rotation.x = -0.35 - i * 0.1;
  }
  // two long ribbon tails
  for (const s of [-1, 1]) {
    const rib = box(0.05, 0.5, 0.02, M.sash, head, s * 0.12, 0.02, -0.22); rib.rotation.x = 0.5; rib.rotation.z = s * 0.3;
  }

  // legs (groups pivot at hip)
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.15, 0.86, 0); legR.position.set(0.15, 0.86, 0);
  body.add(legL, legR); parts.legL = legL; parts.legR = legR;
  for (const [l, s] of [[legL, -1], [legR, 1]]) {
    caps(0.13, 0.42, M.robeDark, l, 0, -0.3, 0);
    // wrapped shin
    caps(0.1, 0.36, M.wrap, l, 0, -0.68, 0);
    // fur foot
    sph(0.12, M.fur, l, 0, -0.9, 0.08, 1, 0.6, 1.5);
    box(0.16, 0.05, 0.26, M.darkIron, l, 0, -0.93, 0.1);
  }

  // tail (curved segments)
  const tailG = new THREE.Group(); tailG.position.set(0, 0.9, -0.22); body.add(tailG); parts.tail = tailG;
  let prev = null;
  for (let i = 0; i < 6; i++) {
    const seg = sph(0.075 - i * 0.008, M.fur, tailG, 0, -i * 0.13, -0.1 - i * 0.06);
    seg.rotation.x = 0.3;
    if (prev) prev.userData.child = seg;
    prev = seg;
  }
  tailG.rotation.x = 0.5;

  // STAFF (Ruyi Jingu Bang): brass-inlaid wood, gold caps, rings, red grip.
  // Deliberately a touch thicker/longer so it silhouettes against the dark robe
  // from the rear chase camera. Position/rotation here are a fallback; the live
  // pose is driven every frame in updateHeroAnim().
  const staff = new THREE.Group(); parts.staffPivot = staff;
  const staffWood = M.wood.clone(); staffWood.color.setHex(0xb98f52);
  const shaft = cyl(0.045, 0.045, 2.5, staffWood, staff, 0, 0, 0, 12);
  cyl(0.052, 0.052, 0.16, M.gold, staff, 0, 0, 0, 12); // central gold band
  for (const y of [-1.22, 1.22]) {
    cyl(0.058, 0.058, 0.2, M.gold, staff, 0, y, 0, 12);
    cyl(0.07, 0.058, 0.06, M.gold, staff, 0, y + (y > 0 ? 0.12 : -0.12), 0, 12);
    for (let k = 0; k < 2; k++) {
      const ring = mesh(new THREE.TorusGeometry(0.062, 0.014, 6, 14), M.gold, staff, 0, y + (y > 0 ? -0.15 : 0.15), 0);
      ring.rotation.x = Math.PI / 2;
    }
  }
  // grip wrap
  cyl(0.05, 0.05, 0.4, M.sash, staff, 0, -0.05, 0, 12);
  // glowing end gems
  sph(0.06, M.ember, staff, 0, 1.32, 0); sph(0.06, M.ember, staff, 0, -1.32, 0);
  staff.position.set(0.45, 0.28, 0.1); staff.rotation.set(0.3, 0, 1.1);
  torso.add(staff);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, parts, staff };
}

// =====================================================================
// BOSS: giant stone yaoguai. ~4.6 units tall, hunched, huge arms.
// =====================================================================
export function buildBoss(M) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const parts = {};

  // legs
  const legL = new THREE.Group(), legR = new THREE.Group();
  legL.position.set(-0.62, 1.55, 0); legR.position.set(0.62, 1.55, 0);
  body.add(legL, legR); parts.legL = legL; parts.legR = legR;
  for (const [l, s] of [[legL, -1], [legR, 1]]) {
    sph(0.55, M.bossHide, l, 0, -0.35, 0, 1, 1.25, 1.05); // thigh
    sph(0.42, M.bossHide, l, s * 0.05, -1.0, 0.05, 1, 1.1, 1); // shin
    // knee stone plate
    sph(0.36, M.paleStone, l, s * 0.05, -0.72, 0.35, 1, 0.7, 0.6);
    // broad foot with claws
    sph(0.45, M.bossHide, l, s * 0.08, -1.45, 0.25, 1.15, 0.55, 1.5);
    for (let k = -1; k <= 1; k++) {
      const cl = cone(0.1, 0.3, M.bone, l, s * 0.08 + k * 0.22, -1.5, 0.62, 8);
      cl.rotation.x = Math.PI / 2;
    }
  }

  // massive torso (hunched)
  const torso = new THREE.Group(); torso.position.set(0, 1.55, 0); body.add(torso); parts.torso = torso;
  sph(0.95, M.bossHide, torso, 0, 1.0, 0, 1.25, 1.15, 1.0); // dark upper chest/shoulders
  sph(1.0, M.flesh, torso, 0, 0.55, 0.18, 1.15, 1.0, 0.95); // reddish belly
  sph(0.8, M.bossHide, torso, 0, 0.15, 0, 1.2, 0.8, 1.0); // waist
  // belly folds / scars
  for (let i = 0; i < 3; i++) {
    const fold = mesh(new THREE.TorusGeometry(0.72 - i * 0.06, 0.06, 6, 18), M.bossHide, torso, 0, 0.35 + i * 0.28, 0.55);
    fold.rotation.x = Math.PI / 2; fold.scale.set(1.1, 1, 0.6);
  }
  // pale stone chest plate + glowing cracks
  sph(0.55, M.paleStone, torso, 0, 1.15, 0.62, 1.1, 0.9, 0.5);
  parts.core = sph(0.16, M.ember, torso, 0, 1.05, 0.9, 1, 1, 0.5);
  // shoulder boulders
  for (const s of [-1, 1]) {
    sph(0.62, M.paleStone, torso, s * 1.05, 1.35, 0, 1, 0.9, 1.05);
    // horn spikes
    for (let k = 0; k < 3; k++) {
      const h = cone(0.16 - k * 0.03, 0.5, M.bone, torso, s * (0.9 + k * 0.12), 1.65 + k * 0.06, -0.1, 8);
      h.rotation.z = s * (0.4 + k * 0.15);
    }
  }

  // arms — huge club-like, pivot at shoulders
  const armL = new THREE.Group(), armR = new THREE.Group();
  armL.position.set(-1.15, 1.35, 0); armR.position.set(1.15, 1.35, 0);
  torso.add(armL, armR); parts.armL = armL; parts.armR = armR;
  for (const [a, s] of [[armL, -1], [armR, 1]]) {
    sph(0.45, M.bossHide, a, s * 0.1, -0.35, 0, 1, 1.2, 1); // upper arm
    sph(0.5, M.paleStone, a, s * 0.2, -1.0, 0, 1.15, 1.15, 1.1); // forearm stone
    sph(0.55, M.bossHide, a, s * 0.24, -1.6, 0.08, 1.2, 0.85, 1.15); // fist
    // knuckle studs
    for (let k = -1; k <= 1; k++) sph(0.13, M.bone, a, s * 0.24 + k * 0.3, -1.72, 0.5, 1, 0.8, 0.7);
    // stone wrist bands
    const band = mesh(new THREE.TorusGeometry(0.48, 0.09, 6, 14), M.darkIron, a, s * 0.2, -1.25, 0);
    band.rotation.x = Math.PI / 2;
  }

  // head: pale stone mask, dark mane, horns, glowing eyes
  const head = new THREE.Group(); head.position.set(0, 2.15, 0.12); torso.add(head); parts.head = head;
  sph(0.62, M.bossHide, head, 0, 0, -0.15, 1.15, 1.15, 1); // dark mane/skull
  sph(0.52, M.paleStone, head, 0, 0.05, 0.28, 1, 1.05, 0.75); // mask face
  // mask markings — angry slanted brows + narrow glowing slits (menacing glare,
  // deliberately NOT round "cute" eyes)
  for (const s of [-1, 1]) {
    // heavy brow ridge angled down toward the center (furrowed, angry)
    const brow = box(0.34, 0.11, 0.1, M.darkIron, head, s * 0.22, 0.24, 0.6);
    brow.rotation.z = -s * 0.32;
    // narrow glowing eye slit, tilted to match the brow
    const eye = sph(0.1, M.eye, head, s * 0.21, 0.11, 0.63, 1.45, 0.34, 0.5);
    eye.rotation.z = -s * 0.32;
    // thin vertical pupil slit
    const pupil = sph(0.045, M.bossClaw, head, s * 0.21, 0.11, 0.675, 0.35, 1.1, 0.35);
    pupil.rotation.z = -s * 0.32;
    // large ears / horns
    const ear = cone(0.22, 0.7, M.bone, head, s * 0.58, 0.35, -0.05, 9);
    ear.rotation.z = s * 0.7;
    // cheek tusks
    const tusk = cone(0.09, 0.32, M.bone, head, s * 0.3, -0.22, 0.55, 8);
    tusk.rotation.x = Math.PI; tusk.rotation.z = s * 0.2;
  }
  // central nasal ridge / furrow between brows
  box(0.06, 0.16, 0.07, M.bossClaw, head, 0, 0.12, 0.64);
  // jaw + teeth
  sph(0.34, M.bossHide, head, 0, -0.28, 0.36, 1, 0.6, 0.8);
  for (let k = -2; k <= 2; k++) cone(0.05, 0.16, M.bone, head, k * 0.11, -0.32, 0.62, 6).rotation.x = Math.PI;
  // top horn crown
  const crown = cone(0.32, 0.7, M.paleStone, head, 0, 0.7, -0.05, 10); crown.rotation.x = -0.2;
  // back mane spikes
  for (let k = -3; k <= 3; k++) {
    const sp = cone(0.12, 0.55, M.bossHide, head, k * 0.18, 0.15 + Math.cos(k) * 0.1, -0.5, 7);
    sp.rotation.x = -0.6;
  }

  // glowing aura ring at feet (enrage indicator, hidden normally)
  parts.aura = mesh(new THREE.RingGeometry(1.6, 2.6, 40), new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), root, 0, 0.06, 0);
  parts.aura.rotation.x = -Math.PI / 2;

  root.traverse(o => { if (o.isMesh && o.material !== M.eye) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, parts };
}

// =====================================================================
// ENVIRONMENT props
// =====================================================================
export function buildArena(T, M, scene, rand) {
  const group = new THREE.Group(); scene.add(group);
  const R = 30; // arena radius

  // Ground: large disc with gentle undulation via vertex displacement.
  const gg = new THREE.CircleGeometry(R, 96, 0, Math.PI * 2);
  const pos = gg.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const d = Math.hypot(x, y);
    const h = Math.sin(x * 0.18) * Math.cos(y * 0.2) * 0.28 + Math.sin(x * 0.5 + y * 0.4) * 0.12;
    pos.setZ(i, h * clamp01(1 - d / R) + Math.max(0, d - 18) * 0.16);
  }
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, M.ground);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);

  // darker earth ring / far ground beyond
  const far = new THREE.Mesh(new THREE.RingGeometry(R - 0.2, R + 40, 64), new THREE.MeshStandardMaterial({ color: 0x14170f, roughness: 1 }));
  far.rotation.x = -Math.PI / 2; far.position.y = -0.05; far.receiveShadow = true; group.add(far);

  // Mossy boulders around the rim
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.3;
    const r = 16 + rand() * 12;
    const s = 1.2 + rand() * 2.6;
    const b = new THREE.Mesh(rockGeo, M.rock);
    b.position.set(Math.cos(a) * r, s * 0.35 - 0.4, Math.sin(a) * r);
    b.scale.set(s * (0.8 + rand() * 0.5), s * (0.6 + rand() * 0.5), s * (0.8 + rand() * 0.5));
    b.rotation.set(rand(), rand() * 6, rand());
    b.castShadow = b.receiveShadow = true; group.add(b);
    // subtle moss patches on top (small, dark, not giant hills)
    for (let m = 0; m < 2; m++) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(s * (0.2 + rand() * 0.12), 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), M.moss);
      cap.position.set(b.position.x + (rand() - 0.5) * s * 0.5, b.position.y + s * (0.32 + rand() * 0.12), b.position.z + (rand() - 0.5) * s * 0.5);
      cap.scale.set(1, 0.4, 1); cap.receiveShadow = true; group.add(cap);
    }
  }

  // Gnarled trees (trunk + branches), clustered at rim
  const treeSpots = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const r = 20 + rand() * 9;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    treeSpots.push([x, z]);
    const tree = new THREE.Group(); tree.position.set(x, 0, z); group.add(tree);
    const h = 7 + rand() * 7;
    const trunk = cyl(0.35 + rand() * 0.25, 0.6 + rand() * 0.3, h, M.bark, tree, 0, h / 2, 0, 9);
    trunk.rotation.z = (rand() - 0.5) * 0.12;
    // branches
    for (let k = 0; k < 5; k++) {
      const bh = h * (0.45 + rand() * 0.45);
      const ba = rand() * Math.PI * 2;
      const bl = 2 + rand() * 3.5;
      const br = cyl(0.06, 0.2, bl, M.bark, tree, Math.cos(ba) * 0.3, bh, Math.sin(ba) * 0.3, 7);
      br.rotation.z = Math.cos(ba) * (0.6 + rand() * 0.5);
      br.rotation.x = Math.sin(ba) * (0.6 + rand() * 0.5);
      // twig clusters
      for (let t = 0; t < 3; t++) {
        const tw = cyl(0.02, 0.06, bl * 0.5, M.bark, tree, Math.cos(ba) * (0.3 + bl * 0.4), bh + bl * 0.35, Math.sin(ba) * (0.3 + bl * 0.4), 5);
        tw.rotation.z = (rand() - 0.5) * 1.4; tw.rotation.x = (rand() - 0.5) * 1.4;
      }
    }
    // moss at base
    sph(0.7, M.moss, tree, 0, 0.15, 0, 1.2, 0.4, 1.2);
  }

  // White stone pillars / stupas (recurring landmark)
  const pillarSpots = [[9, -8], [-11, -6], [14, 5], [-8, 12], [4, 15]];
  for (const [x, z] of pillarSpots) {
    const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
    const h = 4.5 + rand() * 2.5;
    cyl(0.95, 1.15, 0.4, M.stone, g, 0, 0.2, 0, 8); // base
    cyl(0.72, 0.82, h, M.stone, g, 0, h / 2 + 0.4, 0, 8); // shaft
    // carved ring bands
    for (const yy of [0.9, h * 0.55, h - 0.2]) cyl(0.85, 0.85, 0.16, M.stone, g, 0, yy, 0, 8);
    // capital / top
    cyl(1.0, 0.8, 0.5, M.stone, g, 0, h + 0.6, 0, 8);
    cone(0.5, 0.9, M.stone, g, 0, h + 1.3, 0, 8);
    // cracks & moss patches
    sph(0.45, M.moss, g, 0.6, 0.5, 0.4, 1, 0.5, 0.6);
    g.rotation.y = rand() * Math.PI;
  }

  // Fallen mossy logs
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2, r = 10 + rand() * 8;
    const log = cyl(0.3, 0.36, 3 + rand() * 2.5, M.bark, group, Math.cos(a) * r, 0.3, Math.sin(a) * r, 8);
    log.rotation.z = Math.PI / 2; log.rotation.y = rand() * Math.PI;
    const ml = cyl(0.31, 0.31, 2.5, M.moss, group, log.position.x, 0.45, log.position.z, 8);
    ml.rotation.copy(log.rotation); ml.scale.set(1, 0.6, 1);
  }

  // Ferns / undergrowth clumps (billboard crossed planes)
  const fernGeo = new THREE.PlaneGeometry(1.1, 1.4);
  for (let i = 0; i < 150; i++) {
    const a = rand() * Math.PI * 2, r = 6 + rand() * 20;
    const s = 0.5 + rand() * 1.3;
    const f = new THREE.Mesh(fernGeo, M.fern);
    f.position.set(Math.cos(a) * r, 0.55 * s, Math.sin(a) * r);
    f.scale.setScalar(s); f.rotation.y = rand() * Math.PI; f.rotation.z = (rand() - 0.5) * 0.25;
    f.receiveShadow = true; group.add(f);
    const f2 = new THREE.Mesh(fernGeo, M.fern);
    f2.position.copy(f.position); f2.scale.setScalar(s * 0.9); f2.rotation.y = f.rotation.y + Math.PI / 2; group.add(f2);
  }

  // Scattered leaf-litter / pebble specks (instanced)
  const pebbleGeo = new THREE.IcosahedronGeometry(0.08, 0);
  const count = 260;
  const inst = new THREE.InstancedMesh(pebbleGeo, new THREE.MeshStandardMaterial({ color: 0x4a4636, roughness: 1 }), count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 22;
    dummy.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
    dummy.scale.setScalar(0.4 + rand()); dummy.rotation.y = rand() * 6;
    dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
  }
  inst.receiveShadow = true; group.add(inst);

  return group;
}

// Light shafts (additive planes) for god-rays.
export function buildLightShafts(T, scene) {
  const shafts = new THREE.Group(); scene.add(shafts);
  const mat = new THREE.MeshBasicMaterial({ map: T.shaft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.5, side: THREE.DoubleSide, color: 0xffedc0 });
  for (let i = 0; i < 7; i++) {
    const w = 3 + Math.random() * 4, h = 16;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    const a = (i / 7) * Math.PI * 2 + 0.6;
    p.position.set(Math.cos(a) * 9, h / 2 - 1, Math.sin(a) * 9 - 4);
    p.rotation.set(-0.25 + Math.random() * 0.1, a + Math.PI / 2 + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.15);
    shafts.add(p);
  }
  return shafts;
}

function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
