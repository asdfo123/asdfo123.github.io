import * as T from '../../_shared/three.module.js';
import { seed } from './track.js';
export const V = (x, y, z) => new T.Vector3(x, y, z);
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), c);
  const tex = new T.CanvasTexture(c);
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
export const standard = (color, roughness = 0.65, metalness = 0, props = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...props });
export const matte = (color, props = {}) => new T.MeshLambertMaterial({ color, ...props });
export function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export function box(parent, mat, x, y, z, w, h, d) {
  return mesh(new T.BoxGeometry(w, h, d), mat, parent, x, y, z);
}
export function rod(parent, mat, a, b, r1, r2 = r1, n = 8) {
  const delta = b.clone().sub(a);
  const m = mesh(new T.CylinderGeometry(r2, r1, delta.length(), n), mat, parent);
  m.position.copy(a).lerp(b, 0.5);
  m.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize());
  return m;
}
export function geometry(pos, idx, uv = null, colors = null) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (colors) g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export function surface(parent, mat, rows) {
  const p = [],
    idx = [],
    uv = [];
  for (let i = 0; i < rows.length; i++) {
    for (let j = 0; j < rows[i].length; j++) {
      p.push(...rows[i][j]);
      uv.push(j / (rows[i].length - 1), i / (rows.length - 1));
      if (i && j) {
        const d = i * rows[i].length + j,
          c = d - 1,
          b = d - rows[i].length,
          a = b - 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  return mesh(geometry(p, idx, uv), mat, parent);
}
// Static parts sharing a material are drawn together. Coordinates are relative to the assembly.
export function bake(root) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    bags = new Map(),
    mat4 = new T.Matrix4(),
    nm = new T.Matrix3(),
    v = new T.Vector3();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const key = m.material.uuid;
    if (!bags.has(key)) bags.set(key, { mat: m.material, p: [], n: [], uv: [], idx: [], col: [] });
    const b = bags.get(key),
      g = m.geometry,
      att = g.attributes;
    if (!att.normal) g.computeVertexNormals();
    mat4.multiplyMatrices(inv, m.matrixWorld);
    nm.getNormalMatrix(mat4);
    const off = b.p.length / 3;
    for (let i = 0; i < att.position.count; i++) {
      v.fromBufferAttribute(att.position, i).applyMatrix4(mat4);
      b.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(att.normal, i).applyNormalMatrix(nm);
      b.n.push(v.x, v.y, v.z);
      b.uv.push(att.uv?.getX(i) || 0, att.uv?.getY(i) || 0);
      if (att.color) b.col.push(att.color.getX(i), att.color.getY(i), att.color.getZ(i));
    }
    for (let i = 0; i < (g.index?.count ?? att.position.count); i++)
      b.idx.push(off + (g.index ? g.index.getX(i) : i));
  });
  root.clear();
  for (const b of bags.values()) {
    const g = new T.BufferGeometry();
    for (const [k, a, n] of [
      ['position', b.p, 3],
      ['normal', b.n, 3],
      ['uv', b.uv, 2],
      ['color', b.col, 3],
    ])
      if (a.length) g.setAttribute(k, new T.Float32BufferAttribute(a, n));
    g.setIndex(b.idx);
    mesh(g, b.mat, root);
  }
  return root;
}
export function shadowTex() {
  return canvasTex(128, 128, (ctx) => {
    const r = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    r.addColorStop(0, 'rgba(19,14,24,.82)');
    r.addColorStop(0.48, 'rgba(23,18,22,.68)');
    r.addColorStop(0.8, 'rgba(28,22,22,.24)');
    r.addColorStop(1, 'rgba(26,21,22,0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, 128, 128);
  });
}
export function roadTextures() {
  const r = seed(1233),
    w = 512,
    h = 1024;
  const a = canvasTex(w, h, (c) => {
    const data = c.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const n =
          (r() + r() - 1) * 19 +
          3 * Math.sin(x * 0.28) +
          2 * Math.cos(x * 0.099 + y * 0.005) +
          2 * Math.sin(y * 0.071 + x * 0.14);
        const tire = -5 * Math.cos((x * Math.PI) / 65) ** 8;
        const v = 90 + n + tire;
        let i = (y * w + x) * 4;
        data.data.set([v + 6, v + 3, v + 4, 255], i);
      }
    c.putImageData(data, 0, 0);
    for (let i = 0; i < 1300; i++) {
      const x = r() * w,
        y = r() * h;
      c.fillStyle = r() > 0.5 ? 'rgba(220,215,192,.27)' : 'rgba(29,27,31,.23)';
      c.fillRect(x, y, r() * 1.8 + 0.4, r() * 2 + 0.4);
    }
    for (let i = 0; i < 12; i++) {
      let x = r() * w,
        y = r() * h;
      c.lineWidth = 0.5 + r() * 0.7;
      c.strokeStyle = 'rgba(32,29,30,.37)';
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 5; j++) {
        x += (r() - 0.5) * 21;
        y += r() * 20;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  });
  a.wrapS = a.wrapT = T.RepeatWrapping;
  const ground = canvasTex(512, 512, (c) => {
    const img = c.createImageData(512, 512);
    for (let y = 0; y < 512; y++)
      for (let x = 0; x < 512; x++) {
        const u = (x * 2 * Math.PI) / 512,
          v = (y * 2 * Math.PI) / 512;
        const m =
            5 * Math.sin(u * 3 + Math.cos(4 * v)) +
            5 * Math.cos(v * 2 + Math.sin(u * 2)) +
            4 * Math.cos(7 * v + 3 * u) +
            3 * Math.sin(19 * u + 8 * v),
          k = m + (r() + r() - 1) * 23;
        img.data.set([207 + k, 183 + k, 146 + k, 255], (y * 512 + x) * 4);
      }
    c.putImageData(img, 0, 0);
    for (let i = 0; i < 1900; i++) {
      let x = r() * 512,
        y = r() * 512,
        s = 0.5 + r() ** 3 * 4;
      c.fillStyle = 'rgba(101,85,56,.26)';
      c.fillRect(x, y, s, s * 0.5);
      c.fillStyle = 'rgba(246,227,188,.6)';
      c.fillRect(x, y - 0.5, s * 0.8, 0.8);
    }
  });
  ground.wrapS = ground.wrapT = T.RepeatWrapping;
  const normal = canvasTex(
    256,
    256,
    (c) => {
      const img = c.createImageData(256, 256);
      for (let i = 0; i < 256 * 256; i++)
        img.data.set([128 + (r() - 0.5) * 42, 128 + (r() - 0.5) * 42, 252, 255], i * 4);
      c.putImageData(img, 0, 0);
    },
    false,
  );
  normal.wrapS = normal.wrapT = T.RepeatWrapping;
  return { a, ground, normal };
}
