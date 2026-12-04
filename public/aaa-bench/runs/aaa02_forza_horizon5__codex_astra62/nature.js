import * as T from '../../_shared/three.module.js';
import { V, geometry, mesh, matte, standard, bake, canvasTex, rod } from './art.js';
import { seed, place, road, LENGTH } from './track.js';
function vertexColor(hex, m = 1) {
  const c = new T.Color(hex).multiplyScalar(m);
  return [c.r, c.g, c.b];
}
const foliage = matte(0xffffff, { vertexColors: true, side: T.DoubleSide }),
  barkmat = matte(0xffffff, { vertexColors: true });
function palm(id) {
  const r = seed(2912 + id * 854),
    root = new T.Group(),
    H = 7.2 + r() * 2.4,
    bend = (r() - 0.35) * 1.8,
    bz = (r() - 0.5) * 1.5;
  const center = (y) => V(bend * (y / H) ** 1.8, y, bz * (y / H) ** 2);
  const p = [],
    ix = [],
    col = [];
  const rings = 28,
    seg = 9;
  for (let i = 0; i <= rings * 2; i++) {
    let f = i / (rings * 2),
      cen = center(f * H),
      radius = (0.215 - 0.085 * f + 0.145 * Math.exp(-f * 15)) * (i % 2 ? 0.88 : 1.05);
    for (let j = 0; j < seg; j++) {
      const a = (j * 2 * Math.PI) / seg;
      p.push(cen.x + radius * Math.cos(a), cen.y, cen.z + radius * Math.sin(a));
      col.push(...vertexColor(i % 2 ? 0x776247 : 0x9e8c6a, 0.88 + 0.15 * r()));
      if (i) {
        let d = i * seg + j,
          n = i * seg + ((j + 1) % seg);
        ix.push(d - seg, d, n, n, n - seg, d - seg);
      }
    }
  }
  mesh(geometry(p, ix, null, col), barkmat, root);
  const lp = [],
    li = [],
    lc = [];
  function tri(a, b, c, shade, light = 1) {
    const n = lp.length / 3;
    lp.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    lc.push(
      ...vertexColor(shade, light),
      ...vertexColor(shade, light * 0.86),
      ...vertexColor(shade, light * 1.09),
    );
    li.push(n, n + 1, n + 2);
  }
  const top = center(H);
  for (let j = 0; j < 22; j++) {
    let a = j * 2.399 + r() * 0.27,
      lower = j < 8,
      mid = j < 18,
      L = lower ? 2.5 + r() * 1.1 : mid ? 3 + r() * 1.2 : 2 + r(),
      lift = lower ? 0.6 + r() * 0.65 : mid ? 1.45 + r() * 0.65 : 2.15 + r() * 0.7,
      drop = lower ? 1.8 + r() * 0.9 : mid ? 1.65 + r() * 0.55 : 0.9 + r() * 0.4;
    let dir = V(Math.cos(a), 0, Math.sin(a)),
      side = V(-dir.z, 0, dir.x);
    const spine = (f) =>
      top
        .clone()
        .addScaledVector(dir, L * f)
        .addScaledVector(side, 0.22 * Math.sin(f * 3 + a) * f)
        .add(V(0, lift * Math.sin(f * Math.PI * 0.84) - drop * f * f, 0));
    let shade = lower
      ? j % 3 === 0
        ? 0x998850
        : 0x707a3b
      : [0x527934, 0x66833b, 0x849440, 0x49743e, 0x739640][j % 5];
    let steps = 14;
    for (let k = 0; k < steps; k++) {
      let t = (k + 0.25) / steps,
        at = spine(t),
        next = spine((k + 1.23) / steps),
        width = (0.21 + 0.58 * Math.sin(t * Math.PI) ** 0.68) * (1 - t * 0.24);
      tri(
        at.clone().addScaledVector(side, 0.025),
        at.clone().addScaledVector(side, -0.025),
        next,
        0x87934e,
      );
      for (let d of [-1, 1]) {
        const end = at
          .clone()
          .addScaledVector(side, width * d)
          .addScaledVector(dir, 0.165 + 0.18 * t);
        end.y -= 0.2 + 0.36 * t + 0.1 * r();
        const base = at.clone().lerp(next, 0.64);
        const ridge = at.clone().lerp(end, 0.67).addScaledVector(dir, 0.096);
        ridge.y += 0.07;
        tri(at, base, ridge, shade, 1 + 0.09 * r());
        tri(base, end, ridge, shade, 0.82);
        tri(end, at, ridge, shade, 0.95);
      }
    }
  }
  mesh(geometry(lp, li, null, lc), foliage, root);
  return bake(root);
}
function cactus(id) {
  const r = seed(412 + id * 532);
  let cp = [],
    ci = [],
    cc = [];
  function stem(path, baseRad) {
    let last = -1;
    for (let i = 0; i < path.length; i++) {
      const [x, y, z, rad] = path[i],
        tan = V(...path[Math.min(path.length - 1, i + 1)].slice(0, 3))
          .sub(V(...path[Math.max(0, i - 1)].slice(0, 3)))
          .normalize(),
        u = V(0, 0, 1).cross(tan).normalize(),
        v = tan.clone().cross(u);
      const first = cp.length / 3;
      for (let j = 0; j < 18; j++) {
        let a = (j * 2 * Math.PI) / 18,
          R = baseRad * rad * (j % 2 ? 0.83 : 1),
          pos = V(x, y, z)
            .addScaledVector(u, Math.cos(a) * R)
            .addScaledVector(v, Math.sin(a) * R);
        cp.push(...pos.toArray());
        cc.push(...vertexColor(j % 2 ? 0x486448 : 0x79916c, 0.85 + 0.14 * Math.cos(a) + 0.05 * r()));
        if (i) {
          let k = first + j,
            n = first + ((j + 1) % 18);
          ci.push(last + j, k, n, last + j, n, last + ((j + 1) % 18));
        }
      }
      last = first;
    }
  }
  let H = 3.9 + r() * 1.3;
  stem(
    [
      [0, 0, 0, 1.2],
      [0, 0.5, 0, 1],
      [0.04, H * 0.4, 0, 0.95],
      [0.07, H - 0.25, 0, 0.85],
      [0.07, H - 0.08, 0, 0.6],
      [0.07, H, 0, 0.05],
    ],
    0.243,
  );
  for (let j = 0; j < 2 + (id % 2); j++) {
    const d = j % 2 ? -1 : 1,
      y = 1.2 + r() * 1.8,
      x = d * (0.61 + r() * 0.38),
      h = 0.6 + r() * 1.65,
      z = j === 2 ? 0.54 : (r() - 0.5) * 0.3;
    stem(
      [
        [0, y, 0, 1],
        [x * 0.52, y + 0.03, z * 0.5, 1],
        [x * 0.86, y + 0.17, z * 0.86, 1],
        [x, y + 0.41, z, 1],
        [x, y + 0.53 + h, z, 0.84],
        [x, y + 0.65 + h, z, 0.55],
        [x, y + 0.7 + h, z, 0.04],
      ],
      0.165,
    );
  }
  return mesh(geometry(cp, ci, null, cc), foliage, new T.Group()).parent;
}
function agave(id) {
  const r = seed(900 + id),
    p = [],
    idx = [],
    col = [];
  for (let j = 0; j < 30; j++) {
    const a = j * 2.39996,
      l = 0.55 + r() * 0.76,
      f = j / 30,
      h = 0.25 + f * 0.85 + r() * 0.22,
      dx = Math.cos(a),
      dz = Math.sin(a),
      w = 0.055 + r() * 0.09;
    const rows = [
      [0, 0.018, 0],
      [l * 0.33, 0.16 + h * 0.15, w],
      [l * 0.74, 0.22 + h * 0.46, w * 0.6],
      [l * (1 - f * 0.58), h, w * 0.02],
    ];
    let last = -1;
    for (const [fwd, y, width] of rows) {
      let s = p.length / 3;
      for (let k of [-1, 0, 1]) {
        p.push(dx * fwd - dz * width * k, y + (!k ? 0.035 : 0), dz * fwd + dx * width * k);
        col.push(...vertexColor(!k ? 0x8d9a69 : k < 0 ? 0x495d45 : 0x687b53, 0.92 + r() * 0.1));
      }
      if (last >= 0)
        idx.push(
          last,
          s,
          last + 1,
          last + 1,
          s,
          s + 1,
          last + 1,
          s + 1,
          last + 2,
          last + 2,
          s + 1,
          s + 2,
        );
      last = s;
    }
  }
  return mesh(geometry(p, idx, null, col), foliage, new T.Group()).parent;
}
const bushImage = canvasTex(256, 180, (c) => {
  const r = seed(843);
  function branch(x, y, a, len, w, level) {
    const endx = x + Math.cos(a) * len,
      endy = y + Math.sin(a) * len;
    c.lineCap = 'round';
    c.strokeStyle = level > 2 ? '#695c41' : '#8c8763';
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + (endx - x) * 0.4 + 2, (y + endy) * 0.5, endx, endy);
    c.stroke();
    if (level > 0) {
      for (let k = 0; k < 3; k++)
        branch(
          endx,
          endy,
          a + (k - 1) * (0.35 + r() * 0.35) + (r() - 0.5) * 0.28,
          len * (0.55 + r() * 0.2),
          w * 0.61,
          level - 1,
        );
    } else {
      for (let n = 0; n < 12; n++) {
        c.fillStyle = ['#84905d', '#9a9e6e', '#617946', '#999c73', '#667c4a', '#a7a170'][
          Math.floor(r() * 6)
        ];
        c.beginPath();
        c.ellipse(
          endx + (r() - 0.5) * 17,
          endy + (r() - 0.5) * 13,
          1.2 + r() * 2.8,
          0.8 + r() * 1.65,
          r() * 3,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
  }
  for (let i = 0; i < 11; i++)
    branch(116 + r() * 25, 178, -Math.PI * 0.93 + i * 0.185, 26 + r() * 23, 2 + r() * 2, 3);
});
const bushMat = matte(0xffffff, { map: bushImage, side: T.DoubleSide, alphaTest: 0.36 });
function bush() {
  let g = new T.Group();
  for (let n = 0; n < 3; n++) {
    let m = mesh(new T.PlaneGeometry(3.3, 2.15), bushMat, g, 0, 1.05, 0);
    m.rotation.y = (n * Math.PI) / 3;
  }
  return bake(g);
}
function grass() {
  const r = seed(111),
    p = [],
    ix = [],
    col = [];
  for (let j = 0; j < 37; j++) {
    let a = r() * 6.283,
      dx = Math.cos(a),
      dz = Math.sin(a),
      dist = r() * 0.4,
      h = 0.2 + r() * 0.58,
      w = 0.015 + r() * 0.036,
      s = p.length / 3;
    let x = dx * dist,
      z = dz * dist;
    p.push(
      x - dz * w,
      0,
      z + dx * w,
      x + dz * w,
      0,
      z - dx * w,
      x + dx * 0.13,
      h * 0.66,
      z + dz * 0.13,
      x + dx * (0.14 + h * 0.39),
      h,
      z + dz * (0.14 + h * 0.39),
    );
    ix.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
    let sh = [0x888044, 0xa79e62, 0xb2a36a, 0x82834e, 0xb6a570][j % 5];
    for (let k = 0; k < 4; k++) col.push(...vertexColor(sh, 0.76 + k * 0.078));
  }
  return mesh(geometry(p, ix, null, col), foliage, new T.Group()).parent;
}
function rock(id) {
  const r = seed(988 + id),
    g = new T.IcosahedronGeometry(1, 1),
    p = g.attributes.position,
    c = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      n = 1 + 0.13 * Math.sin(x * 25 + y * 11 + z * 2);
    p.setXYZ(i, x * n, Math.max(-0.23, y * n) * 0.68, z * n * 0.83);
    c.push(...vertexColor(id ? 0xb79f7c : 0x9e8b73, 0.9 + 0.16 * r()));
  }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.computeVertexNormals();
  return mesh(g, foliage, new T.Group()).parent;
}
function palmCard(id) {
  const rand = seed(7931 + id * 33),
    tex = canvasTex(320, 352, (c) => {
      const cx = 158 + id * 4,
        cy = 112;
      const bark = c.createLinearGradient(cx - 7, 0, cx + 6, 0);
      bark.addColorStop(0, '#534634');
      bark.addColorStop(0.65, '#9e9072');
      bark.addColorStop(1, '#bdae91');
      c.strokeStyle = bark;
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(150, 352);
      c.quadraticCurveTo(147, 226, cx, cy);
      c.stroke();
      c.lineWidth = 1.4;
      c.strokeStyle = '#645c48';
      for (let i = 0; i < 38; i++) {
        let f = i / 38,
          y = cy + f * (352 - cy),
          x = cx + (150 - cx) * f - 3 * Math.sin(f * 3);
        c.beginPath();
        c.moveTo(x - 3, y);
        c.lineTo(x + 3, y - 1);
        c.stroke();
      }
      for (let j = 0; j < 30; j++) {
        let a = j * 2.399 + rand() * 0.4,
          L = 75 + rand() * 60,
          dx = Math.cos(a) * L,
          dy = -Math.sin(a) * 36 + (rand() - 0.4) * 72,
          lift = 36 + rand() * 30;
        const point = (t) => [cx + dx * t, cy + dy * t - lift * Math.sin(t * Math.PI)];
        let shade = ['#4d672f', '#556a32', '#6c7d3a', '#818b48', '#929557', '#5c783e'][j % 6];
        c.strokeStyle = shade;
        c.lineWidth = 1.6;
        c.beginPath();
        for (let k = 0; k <= 20; k++) {
          const [x, y] = point(k / 20);
          k ? c.lineTo(x, y) : c.moveTo(x, y);
        }
        c.stroke();
        for (let k = 1; k < 22; k++) {
          let t = k / 22,
            [x, y] = point(t),
            [xx, yy] = point((k + 0.86) / 22);
          for (let sign of [-1, 1]) {
            let width = (6 + 12 * Math.sin(t * 3.14)) * (0.6 + rand() * 0.4);
            c.fillStyle = sign > 0 ? shade : ['#697c3c', '#728740', '#858e49'][j % 3];
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(xx, yy);
            c.lineTo(
              x + sign * width * (0.35 + Math.abs(dy) / 62) + dx * 0.055,
              y + width * (1.0 + sign * 0.32) + dy * 0.06,
            );
            c.fill();
          }
        }
      }
    });
  const mat = matte(0xffffff, { map: tex, side: T.DoubleSide, alphaTest: 0.31 });
  let g = new T.Group();
  for (let i = 0; i < 2; i++) {
    let m = mesh(new T.PlaneGeometry(10.2, 11.2), mat, g, 0, 5.57, 0);
    m.rotation.y = (i * Math.PI) / 2;
  }
  return bake(g);
}
export function plantWorld(scene) {
  const r = seed(8273),
    proto = [
      palm(0),
      palm(1),
      palm(2),
      cactus(0),
      cactus(1),
      cactus(2),
      agave(0),
      bush(),
      grass(),
      rock(0),
      rock(1),
      palmCard(0),
      palmCard(1),
      palmCard(2),
    ],
    instances = new Map(),
    D = new T.Object3D();
  function add(id, s, d, scale = 1, height = 1, rot = r() * 6.283) {
    const v = place(s, d);
    D.position.copy(v);
    D.rotation.set(0, rot, 0);
    D.scale.set(scale, scale * height, scale);
    D.updateMatrix();
    const key = id + '/' + Math.floor(s / 55);
    if (!instances.has(key)) instances.set(key, { id, arr: [] });
    instances.get(key).arr.push(D.matrix.clone());
  }
  for (let i = 0; i < 365; i++) {
    let s = -65 + r() * (LENGTH + 150),
      d = (r() < 0.5 ? -1 : 1) * (16 + r() ** 1.6 * 88);
    const kind = Math.abs(d) < 34 ? i % 3 : 11 + (i % 3);
    add(kind, s, d, 0.57 + r() * 0.72, 0.85 + r() * 0.42);
  }
  for (const [s, d, h] of [
    [-3, -15, 1.25],
    [13, -21, 1.06],
    [22, 15, 1.24],
    [40, -16, 0.87],
    [70, 18, 1.1],
    [86, 23, 0.95],
    [134, -16, 1.18],
    [6, 35, 1.06],
  ])
    add(Math.floor(r() * 3), s, d, h);
  for (let i = 0; i < 615; i++) {
    let s = -55 + r() * (LENGTH + 125),
      d = (r() < 0.5 ? -1 : 1) * (8.8 + r() ** 1.4 * 106);
    add(3 + (i % 3), s, d, 0.33 + r() ** 1.4 * 0.95);
  }
  for (let i = 0; i < 6500; i++) {
    let s = -52 + r() * (LENGTH + 141),
      d = (r() < 0.5 ? -1 : 1) * (7.2 + r() ** 1.5 * 86);
    let k = r();
    add(
      k < 0.14 ? 6 : k < 0.47 ? 7 : k < 0.83 ? 8 : 9 + (i % 2),
      s,
      d,
      k > 0.83 ? 0.12 + r() ** 2 * 0.95 : 0.32 + r() * 0.95,
      0.8 + r() * 0.34,
    );
  }
  const batches = [];
  for (const [key, { id, arr }] of instances) {
    const s = (Number(key.split('/')[1]) + 0.5) * 55;
    for (const src of proto[id].children) {
      const m = new T.InstancedMesh(src.geometry, src.material, arr.length);
      arr.forEach((a, i) => m.setMatrixAt(i, a));
      m.receiveShadow = true;
      m.castShadow = id < 8;
      scene.add(m);
      batches.push({ m, id, s, far: false });
    }
    if (id < 3) {
      for (const src of proto[11 + id].children) {
        const m = new T.InstancedMesh(src.geometry, src.material, arr.length);
        arr.forEach((a, i) => m.setMatrixAt(i, a));
        m.castShadow = false;
        scene.add(m);
        batches.push({ m, id: id + 11, s, far: true });
      }
    }
  }
  return function (s, detail = 1) {
    const palmRange = detail < 0.8 ? 43 : 83;
    for (const batch of batches) {
      const ds = batch.s - s;
      batch.m.visible =
        ds > -57 &&
        ds <
          (batch.id < 3
            ? palmRange
            : batch.id >= 11
              ? 520
              : batch.id === 8
                ? 70 * detail
                : batch.id < 6
                  ? 145 * detail
                  : 125 * detail) &&
        (!batch.far || ds >= palmRange);
    }
  };
}
