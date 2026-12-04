/** Mosswood clearing: trees, steles, rocks, ferns, and a dirt-and-moss floor. */

function mergeGeos(THREE, geos) {
  let vc = 0;
  let ic = 0;
  for (const g of geos) {
    vc += g.getAttribute("position").count;
    ic += g.getIndex().count;
  }
  const pos = new Float32Array(vc * 3);
  const nrm = new Float32Array(vc * 3);
  const uv = new Float32Array(vc * 2);
  const idx = new Uint32Array(ic);
  let vo = 0;
  let io = 0;
  for (const g of geos) {
    const p = g.getAttribute("position");
    const n = g.getAttribute("normal");
    const u = g.getAttribute("uv");
    const id = g.getIndex();
    pos.set(p.array, vo * 3);
    nrm.set(n.array, vo * 3);
    uv.set(u.array, vo * 2);
    for (let i = 0; i < id.count; i++) idx[io + i] = id.getX(i) + vo;
    vo += p.count;
    io += id.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

function tuftGeometry(THREE) {
  const planes = [];
  for (const rot of [0, Math.PI / 3, -Math.PI / 3]) {
    const g = new THREE.PlaneGeometry(0.55, 0.85, 1, 1);
    g.translate(0, 0.42, 0);
    g.rotateY(rot);
    planes.push(g);
  }
  return mergeGeos(THREE, planes);
}

export function createWorld(THREE, lib, scene) {
  const M = lib.materials;
  const obstacles = [];
  const root = new THREE.Group();
  scene.add(root);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(32, 64), M.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // sky
  const skyC = document.createElement("canvas");
  skyC.width = 16;
  skyC.height = 256;
  const sg = skyC.getContext("2d");
  const grd = sg.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, "#161e1a");
  grd.addColorStop(0.42, "#24302a");
  grd.addColorStop(0.72, "#4c584e");
  grd.addColorStop(1, "#8d846e");
  sg.fillStyle = grd;
  sg.fillRect(0, 0, 16, 256);
  const skyTex = new THREE.CanvasTexture(skyC);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(78, 28, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })
  );
  scene.add(sky);

  const sunSpriteMat = new THREE.SpriteMaterial({
    map: lib.glowMap,
    color: 0xffe2b8,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.85,
    fog: false,
  });
  const sunSprite = new THREE.Sprite(sunSpriteMat);
  sunSprite.position.set(-16, 28, 18);
  sunSprite.scale.set(7, 7, 1);
  sunSpriteMat.opacity = 0.4;
  scene.add(sunSprite);

  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffe6c0,
    transparent: true,
    opacity: 0.035,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rayAngles = [-0.6, -0.2, 0.25, 0.7, 1.15];
  rayAngles.forEach((a, i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1 + (i % 2) * 0.5, 18, 7, 1, true), rayMat);
    cone.position.set(Math.sin(a) * 6 - 2, 11, Math.cos(a) * 6 + 2);
    cone.rotation.x = Math.PI;
    cone.rotation.z = -0.25 + i * 0.04;
    scene.add(cone);
  });

  function tree(x, z, scale, lean) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = lean;
    const trunkH = 7.5 * scale;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.55 * scale, trunkH, 7), M.bark);
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    g.add(trunk);
    // roots
    for (let i = 0; i < 4; i++) {
      const rootM = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.18 * scale, 1.1 * scale, 5), M.bark);
      const ang = (i / 4) * Math.PI * 2;
      rootM.position.set(Math.cos(ang) * 0.45 * scale, 0.25, Math.sin(ang) * 0.45 * scale);
      rootM.rotation.z = Math.cos(ang) * 0.7;
      rootM.rotation.x = -Math.sin(ang) * 0.7;
      rootM.castShadow = true;
      g.add(rootM);
    }
    const canopyY = trunkH * 0.78;
    const blobs = [
      [0, 0.4, 0, 2.1],
      [1.1, 0, 0.4, 1.5],
      [-1.0, 0.2, -0.3, 1.6],
      [0.3, 0.6, -1.0, 1.3],
      [-0.2, -0.2, 1.1, 1.4],
    ];
    blobs.forEach((b, i) => {
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(b[3] * scale, 0), i % 2 ? M.leaf : M.leafDark);
      leaf.position.set(b[0] * scale, canopyY + b[1] * scale, b[2] * scale);
      leaf.castShadow = false;
      g.add(leaf);
    });
    // moss collar
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.45 * scale, 8, 6), M.moss);
    moss.position.y = 0.6;
    moss.scale.y = 0.45;
    g.add(moss);
    root.add(g);
    obstacles.push({ x, z, r: 0.7 * scale + 0.25 });
  }

  const treeSpots = [
    [-11.5, 3.2, 1.15, 0.4],
    [12.2, 1.4, 1.05, 1.2],
    [-9.4, -9.2, 1.25, 0.2],
    [10.5, -8.4, 1.0, 2.1],
    [-15.2, -1.5, 0.9, 0.8],
    [15.4, 4.6, 0.95, 1.7],
    [2.8, -15.2, 1.2, 0.5],
    [-3.6, 14.6, 1.1, 2.4],
    [14.2, 11.0, 0.85, 0.3],
    [-13.5, 10.2, 0.9, 1.1],
    [6.5, 12.5, 0.8, 0.9],
    [-7.2, 8.8, 0.75, 1.5],
  ];
  for (const s of treeSpots) tree(s[0], s[1], s[2], s[3]);

  function rock(x, z, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), M.stone);
    m.position.set(x, sy * 0.45, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(Math.random(), Math.random(), Math.random());
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    const moss = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 5), M.moss);
    moss.position.set(x + sx * 0.2, sy * 0.7, z);
    moss.scale.set(sx * 0.5, sy * 0.25, sz * 0.5);
    root.add(moss);
    if (sx > 0.9) obstacles.push({ x, z, r: Math.max(sx, sz) * 0.75 });
  }
  const rocks = [
    [-6.2, 6.4, 1.4, 0.8, 1.2],
    [8.4, 7.2, 1.6, 0.9, 1.3],
    [-8.8, 2.2, 1.1, 0.7, 1.0],
    [5.5, -6.8, 1.3, 0.6, 1.1],
    [-4.2, -7.5, 1.5, 0.85, 1.2],
    [11.2, -3.2, 1.8, 1.0, 1.4],
    [-12.4, 6.5, 1.2, 0.7, 1.0],
    [3.2, 8.6, 0.8, 0.45, 0.7],
  ];
  for (const r of rocks) rock(r[0], r[1], r[2], r[3], r[4]);

  function pillar(x, z, h, broken) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.85, h, 0.85), M.stone);
    shaft.position.y = h * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    g.add(shaft);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 1.05), M.stone);
    cap.position.y = broken ? h * 0.62 : h + 0.05;
    cap.rotation.z = broken ? 0.15 : 0;
    cap.rotation.y = 0.2;
    cap.castShadow = true;
    g.add(cap);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.05, 5, 12), M.gold);
    band.position.y = h * 0.72;
    band.rotation.x = Math.PI / 2;
    g.add(band);
    if (!broken) {
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), M.stone);
      face.position.set(0, h * 0.55, 0.4);
      face.scale.z = 0.4;
      g.add(face);
    }
    root.add(g);
    obstacles.push({ x, z, r: 0.7 });
  }
  pillar(7.4, 4.2, 3.4, false);
  pillar(-6.8, -4.6, 2.6, true);
  pillar(4.6, -10.2, 3.1, true);

  // fallen logs
  function log(x, z, rot, len) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, len, 6), M.bark);
    m.position.set(x, 0.28, z);
    m.rotation.z = Math.PI / 2;
    m.rotation.y = rot;
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    obstacles.push({ x, z, r: 0.55 });
  }
  log(-5.5, 9.2, 0.6, 3.2);
  log(9.2, -5.6, 1.4, 2.8);

  // mushrooms
  for (let i = 0; i < 16; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 8.5 + Math.random() * 8;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.16, 5), M.cloth);
    stem.position.set(x, 0.08, z);
    root.add(stem);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 6, 5),
      i % 2 ? M.sash : M.gold
    );
    cap.position.set(x, 0.16, z);
    cap.scale.y = 0.55;
    root.add(cap);
  }

  // grass
  const tuft = tuftGeometry(THREE);
  const grassN = 260;
  const grass = new THREE.InstancedMesh(tuft, M.grass, grassN);
  grass.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const gColor = new THREE.Color();
  let gi = 0;
  let guard = 0;
  while (gi < grassN && guard < 5000) {
    guard++;
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random()) * 20;
    if (rad < 6.2) continue;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (Math.abs(x) < 2.2 && rad < 12) continue;
    dummy.position.set(x, 0, z);
    dummy.rotation.y = Math.random() * Math.PI;
    const s = 0.55 + Math.random() * 0.9;
    dummy.scale.set(s, 0.7 + Math.random() * 0.8, s);
    dummy.updateMatrix();
    grass.setMatrixAt(gi, dummy.matrix);
    gColor.setHSL(0.24 + Math.random() * 0.07, 0.32 + Math.random() * 0.2, 0.18 + Math.random() * 0.12);
    grass.setColorAt(gi, gColor);
    gi++;
  }
  grass.count = gi;
  if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  root.add(grass);

  // ferns
  const fernGeo = new THREE.PlaneGeometry(0.9, 1.5);
  fernGeo.translate(0, 0.75, 0);
  const fernN = 70;
  const ferns = new THREE.InstancedMesh(fernGeo, M.fern, fernN);
  let fi = 0;
  for (let i = 0; i < fernN; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 7 + Math.random() * 11;
    dummy.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    const s = 0.7 + Math.random() * 0.8;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    ferns.setMatrixAt(fi++, dummy.matrix);
  }
  root.add(ferns);

  // boundary stones, low, to read the arena edge
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const rr = 20.5;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), M.stone);
    m.position.set(Math.cos(a) * rr, 0.2, Math.sin(a) * rr);
    m.scale.y = 0.6;
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  }

  return { root, obstacles, radius: 18.6 };
}
