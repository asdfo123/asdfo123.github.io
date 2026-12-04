import * as T from '../../_shared/three.module.js';
import { place, road, seed, LENGTH, WIDTH, gates } from './track.js';
import { V, geometry, standard, matte, mesh, box, rod, bake, canvasTex, roadTextures } from './art.js';
import { plantWorld } from './nature.js';
const r = seed(22111),
  white = matte(0xf9f3df, { side: T.DoubleSide }),
  steel = standard(0x89969d, 0.5, 0.43),
  black = matte(0x242930),
  orange = matte(0xff9644, { side: T.DoubleSide }),
  teal = matte(0x18b6bc, { side: T.DoubleSide }),
  pink = matte(0xf45272, { side: T.DoubleSide });
const two = { side: T.DoubleSide };
const hardEdges = [];
export function barrierLimit(s, side) {
  for (const [a, b, k, d] of hardEdges) if (s >= a && s <= b && k === side) return d;
  return 17;
}
function printMat(w, h, draw) {
  return matte(0xffffff, { ...two, map: canvasTex(w, h, draw) });
}
function stripes(c, x, y, size, color) {
  c.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(x + i * size * 0.36, y + size);
    c.lineTo(x + size * 0.53 + i * size * 0.36, y);
    c.lineTo(x + size * 0.81 + i * size * 0.36, y);
    c.lineTo(x + size * 0.28 + i * size * 0.36, y + size);
    c.fill();
  }
}
const banner = printMat(512, 112, (c) => {
  c.fillStyle = '#252a2d';
  c.fillRect(0, 0, 512, 112);
  stripes(c, 22, 20, 72, '#ffc14a');
  c.fillStyle = '#fff8e8';
  c.font = 'italic 900 57px sans-serif';
  c.fillText('SOLSTICE', 135, 63);
  c.font = 'bold 17px sans-serif';
  c.fillStyle = '#ffc14a';
  c.fillText('M O T O R   F E S T I V A L', 140, 88);
});
const aquaBanner = printMat(512, 112, (c) => {
  c.fillStyle = '#1ab9bf';
  c.fillRect(0, 0, 512, 112);
  stripes(c, -15, -4, 134, '#149ba6');
  c.fillStyle = 'white';
  c.font = 'italic 900 46px sans-serif';
  c.fillText('COSTA DEL SOL', 82, 64);
  c.font = 'bold 16px sans-serif';
  c.fillText('F E S T I V A L    D E    V E L O C I D A D', 81, 88);
});
const checkTex = printMat(128, 512, (c) => {
  c.fillStyle = '#e0f451';
  c.fillRect(0, 0, 128, 512);
  c.fillStyle = '#1b2927';
  c.fillRect(0, 0, 128, 40);
  c.fillStyle = '#e2f951';
  c.font = 'italic bold 25px sans-serif';
  c.fillText('S / F', 29, 30);
  c.translate(78, 472);
  c.rotate(-Math.PI / 2);
  c.textAlign = 'left';
  c.fillStyle = '#192728';
  c.font = 'italic 900 52px sans-serif';
  c.fillText('CHECKPOINT', 0, 0);
});
const sailMats = ['#08b6bb', '#ff8450', '#f25483', '#f3e7cc'].map((color, i) =>
  printMat(96, 512, (c) => {
    c.fillStyle = color;
    c.fillRect(0, 0, 96, 512);
    stripes(c, 2, 10, 65, i === 3 ? '#191e28' : '#fff6df');
    c.save();
    c.translate(66, 479);
    c.rotate(-Math.PI / 2);
    c.fillStyle = i === 3 ? '#252d33' : '#fffbeb';
    c.font = 'italic 900 51px sans-serif';
    c.fillText(i === 1 ? 'SONORA' : 'SOLSTICE', 0, 0);
    c.restore();
  }),
);
const chevrons = [-1, 1].map((s) =>
  printMat(300, 180, (c) => {
    c.fillStyle = '#292929';
    c.fillRect(0, 0, 300, 180);
    c.fillStyle = '#ffbd3c';
    for (let x = -130; x < 450; x += 126) {
      c.beginPath();
      [
        [0, 0],
        [53, 0],
        [105, 90],
        [53, 180],
        [0, 180],
        [52, 90],
      ].forEach(([a, b], i) =>
        i ? c.lineTo(s === 1 ? x + a : 300 - x - a, b) : c.moveTo(s === 1 ? x + a : 300 - x - a, b),
      );
      c.fill();
    }
    c.fillStyle = '#39332b';
    c.fillRect(0, 0, 300, 6);
    c.fillRect(0, 174, 300, 6);
  }),
);
function plane(g, mat, x, y, z, w, h, angle = 0) {
  const m = mesh(new T.PlaneGeometry(w, h), mat, g, x, y, z);
  m.rotation.y = angle;
  return m;
}
function at(s, d) {
  let g = new T.Group();
  g.position.copy(place(s, d));
  g.rotation.y = -road(s).a;
  return g;
}
function roadSurface(scene) {
  const { a, ground, normal } = roadTextures(),
    asphalt = standard(0xd1ced0, 0.93, 0.015, {
      map: a,
      normalMap: normal,
      normalScale: new T.Vector2(0.22, 0.22),
      side: T.DoubleSide,
    }),
    sand = matte(0xffffff, { map: ground, vertexColors: true, side: T.DoubleSide });
  const pa = [],
    uv = [],
    idx = [],
    co = [];
  let col = new T.Color(),
    nx = 0;
  const cross = [
    -260, -172, -120, -80, -55, -36, -25, -18, -14, -11, -8.7, -7.35, -6.25, -4, 0, 4, 6.25, 7.35, 8.7,
    11, 14, 18, 25, 36, 55, 80, 120, 172, 260,
  ];
  for (let s = -153; s <= LENGTH + 115; s += 5) {
    for (let j = 0; j < cross.length; j++) {
      let d = cross[j],
        pos = place(s, d, -0.067);
      if (Math.abs(d) > 10) {
        pos.x += (r() - 0.5) * Math.min(3, Math.abs(d) * 0.025);
        pos.z += (r() - 0.5) * 1.7;
      }
      pa.push(...pos.toArray());
      uv.push(pos.x / 14, -pos.z / 14);
      let scrub =
        Math.sin(d * 0.074 + s * 0.037) * 0.48 +
        Math.sin(s * 0.079 + Math.cos(d * 0.13) * 3) * 0.37 +
        Math.sin(d * 0.22 - s * 0.09) * 0.2;
      if (Math.abs(d) < 8.6) col.set(0xf1e8d6);
      else col.set(0xe6e4cd).lerp(new T.Color(0x8d986b), Math.max(0, scrub + 0.2) * 0.86);
      col.multiplyScalar(0.97 + 0.045 * r());
      co.push(col.r, col.g, col.b);
      if (nx && j) {
        let k = pa.length / 3 - 1;
        idx.push(k - cross.length - 1, k - cross.length, k, k - cross.length - 1, k, k - 1);
      }
    }
    nx++;
  }
  const gr = mesh(geometry(pa, idx, uv, co), sand, scene);
  gr.castShadow = false;
  const floor = new T.Mesh(new T.PlaneGeometry(4200, 4200), matte(0xcab397));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(road(800).x, -6, road(800).z);
  scene.add(floor);
  function ribbon(mat, d1, d2, y, variation = false) {
    let p = [],
      uv = [],
      idx = [];
    let n = 0;
    for (let s = -154; s <= LENGTH + 120; s += 2) {
      let v = variation ? Math.sin(s * 1.29) * 0.015 + Math.cos(s * 0.43) * 0.013 : 0;
      for (let [d, u] of [
        [d1 + v, 0],
        [d2 + v, 1],
      ]) {
        let a = place(s, d, y);
        p.push(...a.toArray());
        uv.push(u, s / 24);
      }
      if (n) {
        let i = n * 2;
        idx.push(i - 2, i - 1, i + 1, i - 2, i + 1, i);
      }
      n++;
    }
    let m = mesh(geometry(p, idx, uv), mat, scene);
    m.castShadow = false;
  }
  ribbon(asphalt, -WIDTH, WIDTH, 0.001);
  const worn = canvasTex(48, 384, (c) => {
    c.fillStyle = '#e9e8df';
    c.fillRect(0, 0, 48, 384);
    for (let i = 0; i < 1100; i++) {
      let x = r() * 48,
        y = r() * 384;
      c.fillStyle = r() > 0.27 ? '#b3afa2' : '#747273';
      c.fillRect(x, y, 0.5 + r() * 2, 1 + r() * 3);
    }
    for (let side of [0, 45]) {
      for (let y = 0; y < 384; y += 2) {
        c.fillStyle = '#99958c';
        c.fillRect(side, y, r() * 3, 2);
      }
    }
  });
  worn.wrapS = worn.wrapT = T.RepeatWrapping;
  const edge = matte(0xdbd9cc, { ...two, map: worn }),
    median = matte(0xe6ac45, { ...two, map: worn });
  ribbon(edge, -6.03, -5.91, 0.016, true);
  ribbon(edge, 5.91, 6.03, 0.016, true);
  ribbon(median, -0.068, 0.068, 0.019, true);
  const skid = matte(0x484448, { ...two, transparent: true, opacity: 0.26, depthWrite: false }),
    p = [],
    ix = [];
  for (let k = 0; k < 83; k++) {
    let s = 20 + r() * (LENGTH - 45),
      d = (r() - 0.5) * 9,
      length = 6 + r() * 28,
      dr = (r() - 0.5) * 2;
    for (let tire of [-0.79, 0.79]) {
      let start = p.length / 3;
      for (let i = 0; i < 9; i++) {
        let f = i / 8,
          off = d + tire + dr * f * f;
        for (let w of [-0.058, 0.058]) p.push(...place(s + length * f, off + w, 0.024).toArray());
        if (i) {
          let j = start + 2 * i;
          ix.push(j - 2, j - 1, j + 1, j - 2, j + 1, j);
        }
      }
    }
  }
  const sk = mesh(geometry(p, ix), skid, scene);
  sk.castShadow = false;
  const chips = [],
    chIdx = [],
    chCol = [];
  for (let i = 0; i < 5200; i++) {
    let s = -30 + r() * (LENGTH + 75),
      side = r() < 0.5 ? -1 : 1,
      d = side * (WIDTH - 0.25 + r() ** 2 * 2.65);
    let g = place(s, d, 0.026),
      sz = 0.012 + 0.052 * r() ** 2;
    const n = chips.length / 3;
    chips.push(g.x - sz, g.y, g.z, g.x + sz, g.y, g.z + sz * 0.2, g.x, g.y + sz * 0.4, g.z + sz * 1.2);
    chIdx.push(n, n + 1, n + 2);
    const c = new T.Color(r() < 0.49 ? 0xad9f86 : 0x806f5f).multiplyScalar(0.85 + r() * 0.28);
    for (let j = 0; j < 3; j++) chCol.push(c.r, c.g, c.b);
  }
  const gravel = mesh(
    geometry(chips, chIdx, null, chCol),
    matte(0xffffff, { side: T.DoubleSide, vertexColors: true }),
    scene,
  );
  gravel.castShadow = false;
}
function mountains(scene) {
  const range = new T.Group();
  scene.add(range);
  const ridgeTex = canvasTex(1024, 224, (ctx) => {
    const img = ctx.createImageData(1024, 224);
    for (let y = 0; y < 224; y++)
      for (let x = 0; x < 1024; x++) {
        const a = (x / 1024) * 2 * Math.PI,
          f = y / 224;
        const warp = 4.8 * Math.sin(a * 7) + 2.1 * Math.sin(a * 19 + 0.75 * f) + 7 * f;
        const slope = Math.sin(a * 52 + warp + 2.4 * Math.sin(a * 13 + 4 * f));
        const gully = Math.sin(a * 119 + 2.4 * warp + f * 2 + 2.5 * Math.sin(a * 37 + 6 * f));
        const strata = Math.cos(52 * f + Math.sin(12 * a + 4 * f) * 3 + 2 * Math.sin(25 * a));
        const n =
          (slope * 0.43 +
            gully * 0.27 +
            strata * 0.1 +
            Math.sin(a * 275 + 4 * warp) * 0.1 +
            (r() - 0.5) * 0.14) *
          (0.62 + 0.35 * Math.sin(f * 3));
        const val = 215 + n * 52;
        img.data.set([val, val * 0.997, val * 0.99, 255], (y * 1024 + x) * 4);
      }
    ctx.putImageData(img, 0, 0);
  });
  ridgeTex.wrapS = T.RepeatWrapping;

  for (let ring = 0; ring < 2; ring++) {
    const p = [],
      col = [],
      idx = [],
      uv = [],
      n = 550,
      steps = 16,
      dist = ring ? 940 : 1270;
    for (let i = 0; i <= n; i++) {
      let a = (i / n) * Math.PI * 2,
        angle = a + (ring ? 0 : 0.52);
      const peak = (0.5 + 0.5 * Math.sin(3 * angle - 1.72 + 1.15 * Math.sin(2 * angle))) ** 1.54,
        shoulder = (0.5 + 0.5 * Math.sin(6 * angle - 0.4)) ** 3;
      let crest =
        dist *
        (0.026 +
          0.076 * peak +
          0.037 * shoulder +
          0.012 * Math.cos(angle * 12 + 0.92) +
          0.006 * Math.sin(angle * 23) +
          0.0034 * Math.sin(angle * 53 - 1.5));
      for (let j = 0; j <= steps; j++) {
        let f = j / steps,
          cut = 0.5 + 0.5 * Math.cos(33 * a + 1.3 * Math.sin(9 * a) + f * 2.1),
          spine = 0.5 + 0.5 * Math.cos(17 * a + 1.1 * Math.sin(6 * a) - f * 0.88);
        let rad = dist + (f - 0.5) * 230 + Math.sin(a * 9) * 34 + Math.sin(a * 4) * 30 + cut * 31 * f;
        let h =
          -21 +
          f * (crest + 21) +
          (0.5 - spine) * f * (1 - f) * 55 +
          Math.sin(a * 69 + f * 5) * 3.2 * f;
        p.push(Math.sin(a) * rad, h, -Math.cos(a) * rad);
        uv.push(i / n, j / steps);
        const c = new T.Color(ring ? 0xb5a69a : 0xb9c2cd).lerp(
          new T.Color(ring ? 0x99929a : 0xabaebf),
          f * 0.78,
        );
        c.multiplyScalar(
          0.91 +
            0.21 * Math.sin(31 * a + Math.sin(11 * a) * 1.5 + f * 5.7) +
            0.12 * Math.sin(16 * a - f * 4) +
            0.08 * Math.sin(a * 64 + f * 6) +
            0.047 * Math.cos(i * 1.38 + j * 0.87),
        );
        col.push(c.r, c.g, c.b);
        if (i && j) {
          let k = i * (steps + 1) + j;
          idx.push(k - steps - 2, k - steps - 1, k, k - steps - 2, k, k - 1);
        }
      }
    }
    const m = mesh(
      geometry(p, idx, uv, col),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        map: ridgeTex,
        vertexColors: true,
        fog: false,
        toneMapped: false,
      }),
      range,
    );
    m.castShadow = m.receiveShadow = false;
  }
  return function (pos) {
    range.position.set(pos.x * 0.88, 0, pos.z * 0.88);
  };
}
const wood = matte(0x806d53),
  cableMat = matte(0x48494a),
  tentCloth = matte(0xffffff, { ...two, vertexColors: true }),
  towerLogo = printMat(160, 128, (c) => {
    c.fillStyle = '#181f24';
    c.fillRect(0, 0, 160, 128);
    stripes(c, 10, 20, 85, '#ffbc3c');
  });
function festival(scene) {
  let chunks = new Map();
  function put(g, s) {
    let k = Math.floor(s / 140);
    if (!chunks.has(k)) chunks.set(k, new T.Group());
    chunks.get(k).add(g);
  }
  function barrier(a, b, side, d) {
    hardEdges.push([a - 1, b + 2, side, d - 0.98]);
    for (let s = a; s < b; s += 5.5) {
      let p = place(s, side * d),
        q = place(s + 5.38, side * d),
        g = new T.Group();
      g.position.copy(p).lerp(q, 0.5);
      let len = p.distanceTo(q);
      g.rotation.y = Math.atan2(q.x - p.x, q.z - p.z);
      box(g, s % 3 > 1 ? white : black, 0, 0.484, 0, 0.55, 0.968, len);
      const mat = Math.floor((s - a) / 5.5) % 4 === 1 ? aquaBanner : banner;
      plane(g, mat, 0.282, 0.535, 0, len - 0.06, 0.72, Math.PI / 2);
      plane(g, mat, -0.282, 0.535, 0, len - 0.06, 0.72, -Math.PI / 2);
      put(g, s);
    }
  }
  function flag(s, d, h, id, gate = false) {
    let g = at(s, d),
      side = d < 0 ? 1 : -1,
      w = gate ? 0.85 : 0.88;
    rod(g, steel, V(0, 0, 0), V(0, h + 0.02, 0), 0.036, 0.023, 6);
    let p = [],
      uv = [],
      idx = [];
    for (let j = 0; j <= 12; j++) {
      let t = j / 12,
        y = 0.29 + t * (h - 0.29);
      let vx = gate ? 0 : 0.28 * t * t,
        width = w * (gate ? 1 : 0.88 + 0.12 * Math.sin(t * 3) - Math.max(0, (t - 0.74) / 0.26) * 0.79);
      let zz = 0.1 * Math.sin(t * 6.8 + s);
      p.push(vx, y, 0, vx + side * width, y + (gate ? 0 : 0.13 * (1 - t)), zz);
      uv.push(side < 0 ? 1 : 0, t, side < 0 ? 0 : 1, t);
      if (j) {
        let k = j * 2;
        idx.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
      }
    }
    // Each flag face carries a legible print from its own side.
    const face = mesh(geometry(p, idx, uv), gate ? checkTex : sailMats[id % 4], g);
    face.material.side = T.FrontSide;
    const back = face.geometry.clone();
    const ids = back.index.array;
    for (let j = 0; j < ids.length; j += 3) {
      const u = ids[j];
      ids[j] = ids[j + 2];
      ids[j + 2] = u;
    }
    const uvBack = back.attributes.uv;
    for (let j = 0; j < uvBack.count; j++) uvBack.setX(j, 1 - uvBack.getX(j));
    back.computeVertexNormals();
    mesh(back, face.material, g);
    put(g, s);
  }
  function tent(s, d, k, size) {
    let g = at(s, d),
      w = size,
      h = w * 0.49;
    for (let x of [-w / 2, w / 2])
      for (let z of [-w / 2, w / 2]) rod(g, steel, V(x, 0, z), V(x, h, z), 0.041, 0.034);
    let p = [],
      ix = [],
      colors = [];
    const corners = [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ];
    for (let i = 0; i < 4; i++) {
      let [x, z] = corners[i],
        [a, b] = corners[(i + 1) % 4],
        o = p.length / 3;
      p.push(0, h + w * 0.43, 0, x * w * 0.52, h, z * w * 0.52, a * w * 0.52, h, b * w * 0.52);
      ix.push(o, o + 1, o + 2);
      let c = new T.Color([0xfffcf0, 0xede5d5, 0xf8f1e5, 0xe2e1d4][i]);
      for (let n = 0; n < 3; n++) colors.push(c.r, c.g, c.b);
    }
    mesh(geometry(p, ix, null, colors), tentCloth, g);
    box(g, k % 3 === 1 ? teal : white, 0, h - 0.1, 0, w * 1.046, 0.21, w * 1.046);
    box(g, black, 0, 0.64, w * 0.29, w * 0.72, 0.12, 0.72);
    put(g, s);
  }
  function tower(s, d, h) {
    let g = at(s, d),
      w = 1.0;
    for (let x of [-w, w]) for (let z of [-w, w]) rod(g, steel, V(x, 0, z), V(x, h, z), 0.078, 0.07);
    for (let y = 0.4; y < h - 0.75; y += 1.75) {
      for (let side of [-1, 1]) {
        rod(g, steel, V(-w, y, side * w), V(w, y + 1.65, side * w), 0.031, 0.031, 5);
        rod(g, steel, V(side * w, y, -w), V(side * w, y + 1.65, w), 0.031, 0.031, 5);
      }
    }
    box(g, black, 0, h - 0.78, 0, 2.19, 1.58, 2.19);
    for (let side of [-1, 1]) {
      plane(g, sailMats[0], 0, (h - 1.6) * 0.5, side * 1.009, 1.48, h - 1.7, side === 1 ? 0 : Math.PI);
      plane(g, towerLogo, 0, h - 0.78, side * 1.103, 2.16, 1.54, side === 1 ? 0 : (Math.PI / 2) * 2);
    }
    put(g, s);
  }
  function chevron(s, d, dir) {
    let g = at(s, d);
    g.rotation.y += Math.sign(d) * -0.36;
    for (let x of [-0.96, 0.96]) rod(g, steel, V(x, 0, 0), V(x, 2.8, 0), 0.048, 0.043);
    box(g, black, 0, 2.08, -0.04, 3.35, 1.96, 0.09);
    plane(g, chevrons[dir === 1 ? 1 : 0], 0, 2.08, 0.014, 3.3, 1.93);
    put(g, s);
  }
  const sites = [
    [14, 96, -1],
    [128, 234, -1],
    [395, 436, 1],
    [551, 628, 1],
    [956, 1000, -1],
    [1303, 1343, -1],
    [1573, 1655, 1],
  ];
  for (let i = 0; i < sites.length; i++) {
    const [a, b, k] = sites[i];
    barrier(a, b, k, i === 0 ? 10.8 : 8.45);
    for (let j = 0, s = a + 4; s < b; s += 10.5, j++) {
      flag(s, k * (i === 0 ? 12.4 : 10.1), 4.05 + r() * 1.35, j + i);
      if (j % 3 === 1) tent(s + 4, k * (17 + r() * 3), j, 5.6 + r() * 1.2);
    }
    tower(a + 15, k * (i === 0 ? 14 : 12.1), 6.7 + r());
    if (i === 1 || i === 3) for (let s = a + 9; s < b; s += 13) chevron(s, k * 9.85, i === 1 ? 1 : -1);
  }
  // Trackside viewers clustered behind the barriers.
  const skin = [0xaf8062, 0xe2ae85, 0xa76e50, 0xc18d6e].map((x) => matte(x)),
    shirts = [teal, pink, white, orange, matte(0x4c6568), matte(0x596b85)],
    denim = matte(0x424954);
  for (let [a, b, k] of sites) {
    for (let i = 0; i < (b - a) * 0.38; i++) {
      let s = a + r() * (b - a),
        d = k * (11.9 + r() * 3.8 + (a === 14 ? 1 : 0)),
        g = at(s, d),
        scale = 0.84 + r() * 0.24;
      g.scale.setScalar(scale);
      g.rotation.y += (k * Math.PI) / 2 + (r() - 0.5);
      let sk = skin[i % 4],
        sh = shirts[i % 6];
      rod(g, denim, V(-0.11, 0.04, 0), V(-0.09, 0.85, 0), 0.067, 0.093, 5);
      rod(g, denim, V(0.13, 0.04, 0.03), V(0.09, 0.85, 0), 0.067, 0.09, 5);
      rod(g, sh, V(0, 0.83, 0), V(0, 1.38, 0), 0.145, 0.204, 7);
      const head = mesh(new T.SphereGeometry(0.135, 8, 6), sk, g, 0, 1.565, 0);
      head.scale.y = 1.23;
      const hat = mesh(
        new T.SphereGeometry(0.139, 8, 5, 0, Math.PI * 2, 0, 1.35),
        denim,
        g,
        0,
        1.588,
        0,
      );
      for (const u of [-1, 1]) {
        let raised = r() < 0.28;
        rod(
          g,
          sk,
          V(u * 0.184, 1.33, 0),
          V(u * (raised ? 0.35 : 0.22), raised ? 1.64 : 0.88, 0.12),
          0.056,
          0.042,
          5,
        );
      }
      put(g, s);
    }
  }
  for (const s of gates.slice(0, -1)) {
    flag(s, -6.86, 4.1, 0, true);
    flag(s, 6.86, 4.1, 0, true);
  }
  const arch = at(LENGTH, 0),
    finish = printMat(1024, 128, (c) => {
      c.fillStyle = '#232830';
      c.fillRect(0, 0, 1024, 128);
      stripes(c, 15, 17, 98, '#ffb732');
      stripes(c, 857, 17, 98, '#ffb732');
      c.font = 'italic 900 90px sans-serif';
      c.fillStyle = '#fff8de';
      c.textAlign = 'center';
      c.fillText('FINISH', 512, 99);
    });
  box(arch, black, 0, 6.49, 0, 15.9, 1.55, 0.55);
  plane(arch, finish, 0, 6.49, 0.29, 15.75, 1.5);
  for (let x of [-7.3, 7.3]) box(arch, teal, x, 3, 0, 0.8, 6, 1.1);
  put(arch, LENGTH);
  for (let side of [-1, 1]) {
    let prev = null;
    for (let s = -49; s < LENGTH + 90; s += 44 + r() * 15) {
      let d = side * (19 + 3 * r()),
        g = at(s, d);
      let H = 7.1 + r() * 0.75;
      rod(g, wood, V(0, 0, 0), V(0.07, H, 0), 0.134, 0.087, 8);
      box(g, wood, 0, H - 0.4, 0, 1.7, 0.13, 0.14);
      for (let x of [-0.71, 0.71]) box(g, white, x, H - 0.23, 0, 0.1, 0.22, 0.1);
      put(g, s);
      let now = place(s, d, H - 0.14);
      if (prev) {
        const cable = cableMat,
          line = new T.Group();
        for (let shift of [-0.7, 0.7]) {
          for (let j = 0; j < 5; j++) {
            const t = j / 5,
              u = (j + 1) / 5,
              a = prev.clone().lerp(now, t),
              b = prev.clone().lerp(now, u);
            a.x += shift;
            b.x += shift;
            a.y -= Math.sin(t * Math.PI) * 0.84;
            b.y -= Math.sin(u * Math.PI) * 0.84;
            rod(line, cable, a, b, 0.015, 0.015, 4);
          }
        }
        put(line, s);
      }
      prev = now;
    }
  }
  for (const g of chunks.values()) {
    bake(g);
    scene.add(g);
  }
  return function (s) {
    for (const [id, g] of chunks) g.visible = id * 140 < s + 325 && (id + 1) * 140 > s - 20;
  };
}
export function createWorld(scene, renderer) {
  scene.background = new T.Color(0x87bedf);
  scene.fog = new T.FogExp2(0xd8dbd5, 0.00093);
  const loader = new T.TextureLoader();
  loader.load('./assets/sonora-sky.jpg', (tex) => {
    tex.colorSpace = T.SRGBColorSpace;
    tex.mapping = T.EquirectangularReflectionMapping;
    scene.background = tex;
    scene.backgroundRotation.y = -0.46;
    scene.backgroundIntensity = 1.0;
    scene.userData.dirty = true;
  });
  scene.environmentIntensity = 0.68;
  const reflection = canvasTex(1024, 512, (c, cv) => {
    c.fillStyle = '#7499b8';
    c.fillRect(0, 0, 1024, 216);
    let grad = c.createLinearGradient(0, 0, 0, 512);
    for (const [f, v] of [
      [0, '#5883ac'],
      [0.3, '#91b7d6'],
      [0.452, '#cbd9dd'],
      [0.478, '#b2b7a5'],
      [0.51, '#6c6955'],
      [0.57, '#bcb49c'],
      [0.7, '#8d8c86'],
      [1, '#424748'],
    ])
      grad.addColorStop(f, v);
    c.fillStyle = grad;
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 120; i++) {
      let x = r() * 1024,
        y = 242 + r() * 12,
        h = 1 + r() ** 2 * 27,
        side = r() > 0.5 ? 1 : -1;
      c.strokeStyle = r() > 0.45 ? '#65715f' : '#88907a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + side * h * 0.09, y - h);
      c.stroke();
      for (let j = 0; j < 7; j++) {
        let d = (j - 3) / 3;
        c.beginPath();
        c.moveTo(x + side * h * 0.09, y - h);
        c.quadraticCurveTo(x + d * h * 0.43, y - h * 1.28, x + d * h * 0.57, y - h * 0.78);
        c.stroke();
      }
    }
    for (let i = 0; i < 12; i++) {
      let x = i * 92 + 12;
      c.fillStyle = i % 3 ? '#e5e1cf' : '#8aa99b';
      c.beginPath();
      c.moveTo(x, 249);
      c.lineTo(x + 9, 239);
      c.lineTo(x + 21, 249);
      c.fill();
    }
  });
  reflection.mapping = T.EquirectangularReflectionMapping;
  scene.environment = reflection;
  const hemi = new T.HemisphereLight(0xe1f1ff, 0xc4a883, 1.48);
  scene.add(hemi);
  const light = new T.DirectionalLight(0xffefce, 2.28);
  scene.add(light, light.target);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.autoUpdate = false;
  light.shadow.needsUpdate = true;
  Object.assign(light.shadow.camera, { left: -38, right: 38, top: 46, bottom: -30, near: 1, far: 160 });
  light.shadow.bias = -0.00022;
  light.shadow.normalBias = 0.022;
  light.shadow.radius = 1.6;
  const small = window.matchMedia('(pointer:coarse)').matches;
  if (small) {
    light.shadow.mapSize.set(768, 768);
  }
  roadSurface(scene);
  const ridges = mountains(scene),
    plants = plantWorld(scene),
    structures = festival(scene);
  let lastS = -100,
    lastX = 0;
  return {
    light,
    follow(pos, s, detail = 1) {
      if (Math.abs(s - lastS) > (detail < 0.8 ? 3.7 : 1.1) || Math.abs(pos.x - lastX) > 1.1) {
        light.shadow.needsUpdate = true;
        lastS = s;
        lastX = pos.x;
      }
      ridges(pos);
      plants(s, detail);
      structures(s);
      const x = Math.round(pos.x / 2) * 2,
        z = Math.round(pos.z / 2) * 2;
      light.target.position.set(x, pos.y, z - 15);
      light.position.set(x - 59, pos.y + 61, z - 31);
    },
  };
}
