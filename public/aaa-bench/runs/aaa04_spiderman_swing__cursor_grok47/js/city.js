import * as THREE from '../../../_shared/three.module.js';

const CELL = 58;
const ROAD = 18;
const IX0 = -12, IX1 = 12, IZ0 = -16, IZ1 = 14;
const HASH = 64;
const STREET_Y = 0.05;
const TU = 4.2;
const TV = 3.4;

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(canvas, srgb, repeat) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function noise2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function paintTile(kind) {
  const w = 128, h = 96;
  const albedo = document.createElement('canvas');
  albedo.width = w; albedo.height = h;
  const em = document.createElement('canvas');
  em.width = w; em.height = h;
  const rough = document.createElement('canvas');
  rough.width = w; rough.height = h;
  const height = document.createElement('canvas');
  height.width = w; height.height = h;
  const ga = albedo.getContext('2d');
  const ge = em.getContext('2d');
  const gr = rough.getContext('2d');
  const gh = height.getContext('2d');

  ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);
  gh.fillStyle = '#808080'; gh.fillRect(0, 0, w, h);

  if (kind === 'glass') {
    ga.fillStyle = '#141a26'; ga.fillRect(0, 0, w, h);
    gr.fillStyle = '#c8c8c8'; gr.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const n = noise2(3, y);
      ga.fillStyle = `rgba(180,200,230,${0.03 + n * 0.04})`;
      ga.fillRect(0, y, w, 1);
    }
    const panes = [
      [10, 8, 50, 36], [68, 8, 50, 36],
      [10, 52, 50, 36], [68, 52, 50, 36],
    ];
    panes.forEach((p, i) => {
      const lit = i !== 2;
      const warm = noise2(i, 4) > 0.55;
      ga.fillStyle = lit ? (warm ? '#3a4458' : '#2a384c') : '#10141c';
      ga.fillRect(p[0], p[1], p[2], p[3]);
      ge.fillStyle = lit ? (warm ? '#fff1d2' : '#d5e6ff') : '#1a1e28';
      ge.fillRect(p[0] + 2, p[1] + 2, p[2] - 4, p[3] - 4);
      gr.fillStyle = '#2a2a2a';
      gr.fillRect(p[0], p[1], p[2], p[3]);
      gh.fillStyle = '#404040';
      gh.fillRect(p[0], p[1], p[2], p[3]);
    });
    ga.fillStyle = '#0c1018';
    ga.fillRect(60, 0, 8, h);
    ga.fillRect(0, 44, w, 8);
    gh.fillStyle = '#e8e8e8';
    gh.fillRect(60, 0, 8, h);
    gh.fillRect(0, 44, w, 8);
    gr.fillStyle = '#e6e6e6';
    gr.fillRect(60, 0, 8, h);
    gr.fillRect(0, 44, w, 8);
  } else if (kind === 'brick') {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const row = Math.floor(y / 8);
        const off = (row % 2) * 10;
        const brick = Math.floor((x + off) / 20);
        const mortar = (y % 8) < 1 || ((x + off) % 20) < 1;
        const n = noise2(brick, row);
        const r = mortar ? 90 : 120 + n * 50;
        const g = mortar ? 78 : 52 + n * 24;
        const b = mortar ? 72 : 42 + n * 16;
        ga.fillStyle = `rgb(${r|0},${g|0},${b|0})`;
        ga.fillRect(x, y, 1, 1);
      }
    }
    gr.fillStyle = '#d0d0d0'; gr.fillRect(0, 0, w, h);
    gh.fillStyle = '#b0b0b0'; gh.fillRect(0, 0, w, h);
    ga.fillStyle = '#1c2430';
    ga.fillRect(38, 22, 52, 54);
    ge.fillStyle = '#ffe6bf';
    ge.fillRect(42, 26, 20, 20);
    ge.fillRect(66, 26, 18, 20);
    ge.fillStyle = '#c9d8ef';
    ge.fillRect(42, 50, 20, 20);
    ge.fillStyle = '#2a3038';
    ge.fillRect(66, 50, 18, 20);
    gr.fillStyle = '#333';
    gr.fillRect(38, 22, 52, 54);
    gh.fillStyle = '#303030';
    gh.fillRect(38, 22, 52, 54);
    ga.fillStyle = '#6a5038';
    ga.fillRect(36, 74, 56, 5);
    gh.fillStyle = '#ddd';
    gh.fillRect(36, 74, 56, 5);
  } else {
    ga.fillStyle = '#8a8680'; ga.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) {
      const x = (noise2(i, 1) * w) | 0;
      const y = (noise2(i, 2) * h) | 0;
      const v = 90 + noise2(i, 3) * 50;
      ga.fillStyle = `rgba(${v|0},${v-4|0},${v-8|0},0.35)`;
      ga.fillRect(x, y, 2, 2);
    }
    ga.fillStyle = '#5c5954';
    for (let x = 0; x < w; x += 32) ga.fillRect(x, 0, 2, h);
    ga.fillStyle = '#2c3340';
    ga.fillRect(6, 28, w - 12, 22);
    ga.fillRect(6, 62, w - 12, 18);
    ge.fillStyle = '#fff0d0';
    for (let x = 10; x < w - 10; x += 16) {
      if (noise2(x, 8) > 0.25) ge.fillRect(x, 30, 12, 16);
      if (noise2(x, 9) > 0.4) ge.fillRect(x, 64, 12, 12);
    }
    gr.fillStyle = '#cfcfcf'; gr.fillRect(0, 0, w, h);
    gr.fillStyle = '#3a3a3a';
    gr.fillRect(6, 28, w - 12, 22);
    gr.fillRect(6, 62, w - 12, 18);
    gh.fillStyle = '#a0a0a0'; gh.fillRect(0, 0, w, h);
    gh.fillStyle = '#505050';
    gh.fillRect(6, 28, w - 12, 22);
    gh.fillRect(6, 62, w - 12, 18);
  }
  return { albedo, em, rough, height };
}

function normalsFrom(heightCanvas) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const H = (x, y) => {
    x = (x + w) % w; y = (y + h) % h;
    return src[(y * w + x) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = H(x + 1, y) - H(x - 1, y);
      const dy = H(x, y + 1) - H(x, y - 1);
      let nx = -dx * 2.4, ny = dy * 2.4, nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const i = (y * w + x) * 4;
      img.data[i] = (nx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function applyWindowShader(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpSwing = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpSwing = instanceMatrix * wpSwing;
        #endif
        vWorldPos = (modelMatrix * wpSwing).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorldPos;
        float swingHash(vec3 p){
          p = fract(p * vec3(0.1031, 0.1030, 0.0973));
          p += dot(p, p.yxz + 33.33);
          return fract((p.x + p.y) * p.z);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (abs(normal.y) < 0.55) {
          vec3 cell = floor(vWorldPos * vec3(0.24, 0.30, 0.24));
          float hv = swingHash(cell);
          float lit = smoothstep(0.22, 0.42, hv);
          vec3 tint = mix(vec3(1.0, 0.70, 0.36), vec3(0.70, 0.86, 1.0), smoothstep(0.72, 0.88, hv));
          tint = mix(tint, vec3(0.78, 0.40, 1.0), smoothstep(0.94, 0.995, hv));
          totalEmissiveRadiance *= lit * tint * 2.35;
          roughnessFactor = mix(roughnessFactor, 0.16, lit * 0.7);
        } else {
          totalEmissiveRadiance *= 0.04;
        }`);
  };
}

function makeFacadeMaterial(kind, emissiveIntensity) {
  const tiles = paintTile(kind);
  const mat = new THREE.MeshStandardMaterial({
    map: canvasTex(tiles.albedo, true, true),
    emissiveMap: canvasTex(tiles.em, true, true),
    roughnessMap: canvasTex(tiles.rough, false, true),
    normalMap: canvasTex(normalsFrom(tiles.height), false, true),
    emissive: new THREE.Color(kind === 'glass' ? 0xfff0dd : 0xffe2c0),
    emissiveIntensity,
    roughness: kind === 'glass' ? 0.38 : 0.82,
    metalness: kind === 'glass' ? 0.42 : 0.04,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  mat.normalScale.set(0.45, 0.45);
  applyWindowShader(mat);
  return mat;
}

function roofTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#5c5a56';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = (noise2(i, 4) * 128) | 0;
    const y = (noise2(i, 5) * 128) | 0;
    const v = 30 + noise2(i, 6) * 40;
    g.fillStyle = `rgb(${v|0},${v|0},${v-2|0})`;
    g.fillRect(x, y, 2, 2);
  }
  g.strokeStyle = '#3a3a3a';
  g.strokeRect(2, 2, 124, 124);
  return c;
}

function asphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#23262c';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    const x = (noise2(i, 8) * 128) | 0;
    const y = (noise2(i, 9) * 128) | 0;
    const v = 28 + noise2(i, 10) * 24;
    g.fillStyle = `rgb(${v|0},${v|0},${v+2|0})`;
    g.fillRect(x, y, 2, 2);
  }
  g.fillStyle = '#d8d2a4';
  g.fillRect(58, 8, 6, 28);
  g.fillRect(58, 52, 6, 28);
  g.fillRect(58, 96, 6, 24);
  g.fillStyle = '#b9b39a';
  g.fillRect(0, 0, 128, 3);
  g.fillRect(0, 125, 128, 3);
  return c;
}

function grassTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1d4a28';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1200; i++) {
    const x = (noise2(i, 12) * 128) | 0;
    const y = (noise2(i, 13) * 128) | 0;
    const v = noise2(i, 14);
    g.fillStyle = v > 0.5 ? '#2f6a38' : '#16381e';
    g.fillRect(x, y, 2, 3);
  }
  return c;
}

function textSign(lines, fg, bg, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.shadowColor = fg;
  g.shadowBlur = 18;
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((line, i) => {
    g.font = `700 ${Math.floor(h / (n + 0.8))}px Arial, sans-serif`;
    g.fillText(line, w / 2, (h * (i + 1)) / (n + 1));
  });
  const t = canvasTex(c, true, false);
  const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  return m;
}

export function createCity(scene) {
  const rnd = makeRng(0x51de12);
  const boxes = [];
  const footprints = [];
  const buildings = [];
  const hash = new Map();
  let stamp = 1;
  const near = [];

  function addHash(b) {
    const x0 = Math.floor((b.x - b.hw) / HASH);
    const x1 = Math.floor((b.x + b.hw) / HASH);
    const z0 = Math.floor((b.z - b.hd) / HASH);
    const z1 = Math.floor((b.z + b.hd) / HASH);
    for (let x = x0; x <= x1; x++) {
      for (let z = z0; z <= z1; z++) {
        const k = x + ',' + z;
        let a = hash.get(k);
        if (!a) hash.set(k, a = []);
        a.push(b);
      }
    }
  }

  function pushBox(x, z, hw, hd, y0, y1) {
    const b = { x, z, hw, hd, y0, y1, _s: 0 };
    boxes.push(b);
    addHash(b);
    return b;
  }

  function gather(x, z, r) {
    stamp++;
    near.length = 0;
    const x0 = Math.floor((x - r) / HASH);
    const x1 = Math.floor((x + r) / HASH);
    const z0 = Math.floor((z - r) / HASH);
    const z1 = Math.floor((z + r) / HASH);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const a = hash.get(ix + ',' + iz);
        if (!a) continue;
        for (const b of a) {
          if (b._s === stamp) continue;
          b._s = stamp;
          near.push(b);
        }
      }
    }
    return near;
  }

  function rayAABB(ox, oy, oz, dx, dy, dz, b, maxT) {
    const min = [b.x - b.hw, b.y0, b.z - b.hd];
    const max = [b.x + b.hw, b.y1, b.z + b.hd];
    const o = [ox, oy, oz];
    const d = [dx, dy, dz];
    let tmin = 0, tmax = maxT;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-8) {
        if (o[a] < min[a] || o[a] > max[a]) return null;
      } else {
        let t1 = (min[a] - o[a]) / d[a];
        let t2 = (max[a] - o[a]) / d[a];
        if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return null;
      }
    }
    if (tmax < 0) return null;
    const t = tmin >= 0 ? tmin : tmax;
    if (t < 0 || t > maxT) return null;
    return t;
  }

  const geos = {
    glass: blank(), glassDim: blank(), brick: blank(), concrete: blank(), roof: blank(), street: blank(),
  };
  function blank() {
    return { p: [], n: [], u: [], c: [], i: [] };
  }

  function shadeAt(y, tint) {
    const k = Math.min(1, 0.38 + Math.max(0, y) / 48);
    return [tint[0] * k, tint[1] * k, tint[2] * k];
  }

  function quad(G, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, uva, uvb, uvc, uvd, ca, cb, cc, cd) {
    const base = G.p.length / 3;
    const vs = [
      [ax, ay, az, uva, ca],
      [bx, by, bz, uvb, cb],
      [cx, cy, cz, uvc, cc],
      [dx, dy, dz, uvd, cd],
    ];
    for (const v of vs) {
      G.p.push(v[0], v[1], v[2]);
      G.n.push(nx, ny, nz);
      G.u.push(v[3][0], v[3][1]);
      G.c.push(v[4][0], v[4][1], v[4][2]);
    }
    G.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  function addWalls(G, x, z, hw, hd, y0, y1, tint) {
    const x0 = x - hw, x1 = x + hw, z0 = z - hd, z1 = z + hd;
    const c0 = shadeAt(y0, tint), c1 = shadeAt(y1, tint);
    const uh = (hw * 2) / TU, ud = (hd * 2) / TU, uv = (y1 - y0) / TV;
    // +X
    quad(G, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, 1, 0, 0,
      [0, 0], [ud, 0], [ud, uv], [0, uv], c0, c0, c1, c1);
    // -X
    quad(G, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, -1, 0, 0,
      [0, 0], [ud, 0], [ud, uv], [0, uv], c0, c0, c1, c1);
    // +Z
    quad(G, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, 0, 0, 1,
      [0, 0], [uh, 0], [uh, uv], [0, uv], c0, c0, c1, c1);
    // -Z
    quad(G, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, 0, 0, -1,
      [0, 0], [uh, 0], [uh, uv], [0, uv], c0, c0, c1, c1);
  }

  function addRoof(x, z, hw, hd, y, tint) {
    const G = geos.roof;
    const c = tint;
    const u = (hw * 2) / 3.5, v = (hd * 2) / 3.5;
    quad(G, x - hw, y, z - hd, x + hw, y, z - hd, x + hw, y, z + hd, x - hw, y, z + hd, 0, 1, 0,
      [0, 0], [u, 0], [u, v], [0, v], c, c, c, c);
  }

  function inPark(x, z) {
    return x > 370 && x < 680 && z > -100 && z < 510;
  }
  function parkCell(ix, iz) {
    return ix >= 7 && ix <= 11 && iz >= -1 && iz <= 8;
  }

  const oscorpCell = { ix: 6, iz: 7 };
  const spireCell = { ix: 0, iz: 1 };
  const coleCell = { ix: -9, iz: -7 };

  function skipCell(ix, iz) {
    if (parkCell(ix, iz)) return true;
    if (ix === oscorpCell.ix && iz === oscorpCell.iz) return true;
    if (ix === spireCell.ix && iz === spireCell.iz) return true;
    if (ix === coleCell.ix && iz === coleCell.iz) return true;
    return false;
  }

  const roofTops = [];

  function placeTower(x, z, hw, hd, y0, y1, kind, tint, collide) {
    const G = geos[kind];
    addWalls(G, x, z, hw, hd, y0, y1, tint);
    addRoof(x, z, hw, hd, y1, [0.82, 0.8, 0.76]);
    if (collide) pushBox(x, z, hw, hd, y0, y1);
  }

  for (let ix = IX0; ix <= IX1; ix++) {
    for (let iz = IZ0; iz <= IZ1; iz++) {
      if (skipCell(ix, iz)) continue;
      const x = ix * CELL;
      const z = iz * CELL;
      const lot = CELL - ROAD;
      const hw = lot * (0.32 + rnd() * 0.16);
      const hd = lot * (0.32 + rnd() * 0.16);
      const downtown = iz < -6;
      const core = Math.abs(ix) < 6 && iz > -8 && iz < 6;
      let h = 16 + rnd() * 26;
      if (downtown) h = 40 + rnd() * 110;
      if (core) h = 30 + rnd() * 85;
      if (rnd() > 0.9) h += 40 + rnd() * 70;
      if (ix >= 5 && ix <= 6) h *= 0.62;
      if (Math.abs(ix) >= 11) h *= 0.72;
      h = Math.max(14, Math.min(200, h));
      let kind = rnd() < 0.3 ? 'brick' : (rnd() < 0.55 ? 'concrete' : (rnd() > 0.45 ? 'glass' : 'glassDim'));
      if (downtown && rnd() < 0.55) kind = rnd() > 0.4 ? 'glass' : 'glassDim';
      const tint = kind.startsWith('glass')
        ? [0.75 + rnd() * 0.3, 0.8 + rnd() * 0.25, 0.9 + rnd() * 0.2]
        : [0.85 + rnd() * 0.25, 0.8 + rnd() * 0.2, 0.75 + rnd() * 0.15];
      const bld = { x, z, hw, hd, h, kind };
      buildings.push(bld);
      footprints.push({ x, z, hw, hd });
      if (h > 62) {
        const h0 = h * 0.55, h1 = h * 0.28, h2 = h * 0.17;
        placeTower(x, z, hw, hd, 0, h0, kind, tint, true);
        placeTower(x, z, hw * 0.72, hd * 0.72, h0, h0 + h1, kind, tint, true);
        placeTower(x, z, hw * 0.48, hd * 0.48, h0 + h1, h, kind, tint, true);
        roofTops.push({ x, y: h, z, hw: hw * 0.48 });
      } else if (h > 36) {
        const h0 = h * 0.7;
        placeTower(x, z, hw, hd, 0, h0, kind, tint, true);
        placeTower(x, z, hw * 0.66, hd * 0.66, h0, h, kind, tint, true);
        roofTops.push({ x, y: h, z, hw: hw * 0.66 });
      } else {
        placeTower(x, z, hw, hd, 0, h, kind, tint, true);
        roofTops.push({ x, y: h, z, hw });
      }
      bld.h = h;
    }
  }

  // Landmarks
  const ox = oscorpCell.ix * CELL;
  const oz = oscorpCell.iz * CELL;
  const oscH = 176;
  placeTower(ox, oz, 22, 20, 0, 110, 'glassDim', [0.7, 0.72, 0.85], true);
  placeTower(ox, oz, 16, 15, 110, 150, 'glass', [0.75, 0.7, 0.95], true);
  placeTower(ox, oz, 12, 11, 150, oscH, 'glass', [0.8, 0.75, 1], true);
  footprints.push({ x: ox, z: oz, hw: 22, hd: 20 });

  const sx = spireCell.ix * CELL;
  const sz = spireCell.iz * CELL;
  const tiers = [[26, 26, 0, 70], [20, 20, 70, 120], [14, 14, 120, 160], [9, 9, 160, 198], [5, 5, 198, 226]];
  for (const t of tiers) placeTower(sx, sz, t[0], t[1], t[2], t[3], 'glass', [1.0, 0.92, 0.8], true);
  footprints.push({ x: sx, z: sz, hw: 26, hd: 26 });

  const cx = coleCell.ix * CELL;
  const cz = coleCell.iz * CELL;
  placeTower(cx, cz, 18, 16, 0, 78, 'brick', [1, 0.9, 0.82], true);
  placeTower(cx, cz, 14, 12, 78, 128, 'concrete', [0.95, 0.9, 0.85], true);
  footprints.push({ x: cx, z: cz, hw: 18, hd: 16 });

  // Bridge over the west river
  pushBox(-860, -20, 150, 9, 6.2, 8.2);
  const deckG = geos.street;
  // visual deck handled below as a mesh

  function finish(G, mat) {
    if (!G.p.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(G.u, 2));
    if (G.c.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(G.c, 3));
    geo.setIndex(G.i);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  const glassMat = makeFacadeMaterial('glass', 2.15);
  const glassDimMat = makeFacadeMaterial('glass', 0.55);
  const brickMat = makeFacadeMaterial('brick', 1.35);
  const concreteMat = makeFacadeMaterial('concrete', 1.15);
  const roofMat = new THREE.MeshStandardMaterial({
    map: canvasTex(roofTexture(), true, true),
    color: 0x9a9894,
    roughness: 0.92,
    metalness: 0.05,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const streetMat = new THREE.MeshStandardMaterial({
    map: canvasTex(asphaltTexture(), true, true),
    roughness: 0.95,
    metalness: 0.0,
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  // Streets
  function addStreet(x, z, hw, hd, alongX) {
    const G = geos.street;
    const y = STREET_Y;
    const tint = [0.7, 0.7, 0.72];
    const u = (hw * 2) / 8;
    const v = (hd * 2) / 8;
    quad(G, x - hw, y, z - hd, x + hw, y, z - hd, x + hw, y, z + hd, x - hw, y, z + hd, 0, 1, 0,
      alongX ? [0, 0] : [0, 0],
      alongX ? [u, 0] : [v, 0],
      alongX ? [u, v] : [v, u],
      alongX ? [0, v] : [0, u],
      tint, tint, tint, tint);
  }

  for (let iz = IZ0; iz <= IZ1 + 1; iz++) {
    const z = (iz - 0.5) * CELL;
    for (let ix = IX0; ix <= IX1; ix++) {
      const x = ix * CELL;
      if (inPark(x, z)) continue;
      if (x < -740) continue;
      addStreet(x, z, CELL * 0.5 - 0.4, ROAD * 0.42, true);
    }
  }
  for (let ix = IX0; ix <= IX1 + 1; ix++) {
    const x = (ix - 0.5) * CELL;
    for (let iz = IZ0; iz <= IZ1; iz++) {
      const z = iz * CELL;
      if (inPark(x, z)) continue;
      if (x < -740) continue;
      addStreet(x, z, ROAD * 0.42, CELL * 0.5 - 0.4, false);
    }
  }

  finish(geos.glass, glassMat);
  finish(geos.glassDim, glassDimMat);
  finish(geos.brick, brickMat);
  finish(geos.concrete, concreteMat);
  finish(geos.roof, roofMat);
  finish(geos.street, streetMat);

  // Base plaza under buildings so gaps aren't void
  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(1700, 2000),
    new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 1, metalness: 0 })
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0;
  base.receiveShadow = true;
  scene.add(base);

  // Park
  const park = new THREE.Mesh(
    new THREE.PlaneGeometry(310, 610),
    new THREE.MeshStandardMaterial({
      map: canvasTex(grassTexture(), true, true),
      roughness: 0.95,
      metalness: 0,
    })
  );
  park.material.map.repeat.set(8, 14);
  park.rotation.x = -Math.PI / 2;
  park.position.set(525, 0.08, 200);
  scene.add(park);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0x6d6556, roughness: 0.9 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(8, 520), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(470, 0.12, 200);
  scene.add(path);
  const path2 = new THREE.Mesh(new THREE.PlaneGeometry(220, 7), pathMat);
  path2.rotation.x = -Math.PI / 2;
  path2.position.set(540, 0.12, 80);
  scene.add(path2);

  // Pond
  const pond = new THREE.Mesh(
    new THREE.CircleGeometry(34, 28),
    new THREE.MeshStandardMaterial({ color: 0x163246, roughness: 0.18, metalness: 0.45 })
  );
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(560, 0.15, 250);
  scene.add(pond);

  const glowMat = new THREE.MeshBasicMaterial({ color: 0x49f0c8, toneMapped: false, transparent: true, opacity: 0.9 });
  const glow = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.18, 8, 24), glowMat);
  glow.position.set(600, 2.2, 330);
  glow.rotation.x = Math.PI / 2;
  scene.add(glow);
  const glowLight = new THREE.PointLight(0x3dffe0, 8, 40, 2);
  glowLight.position.copy(glow.position);
  scene.add(glowLight);

  // Water
  const waterUniforms = {
    uTime: { value: 0 },
    uFog: { value: new THREE.Color(0xc4846c) },
  };
  const waterMat = new THREE.ShaderMaterial({
    transparent: false,
    uniforms: waterUniforms,
    vertexShader: `
      varying vec3 vW;
      void main() {
        vec4 wpos = modelMatrix * vec4(position, 1.0);
        vW = wpos.xyz;
        gl_Position = projectionMatrix * viewMatrix * wpos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uFog;
      varying vec3 vW;
      void main() {
        float w1 = sin(vW.x * 0.045 + uTime * 0.8) * sin(vW.z * 0.038 - uTime * 0.55);
        float w2 = sin(vW.x * 0.11 - uTime * 1.3 + vW.z * 0.07);
        vec3 deep = vec3(0.03, 0.07, 0.12);
        vec3 mid = vec3(0.08, 0.16, 0.22);
        vec3 col = mix(deep, mid, w1 * 0.5 + 0.5);
        float spec = pow(max(0.0, w2 * w1), 4.0);
        col += vec3(1.0, 0.62, 0.38) * spec * 0.45;
        col += vec3(0.55, 0.32, 0.22) * pow(max(w1, 0.0), 2.0) * 0.18;
        float dist = length(cameraPosition - vW);
        float f = 1.0 - exp(-0.00075 * dist);
        col = mix(col, uFog, clamp(f, 0.0, 0.85));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.6;
  scene.add(water);

  // Bridge visual
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x6a727c, roughness: 0.55, metalness: 0.45 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(320, 1.6, 16), bridgeMat);
  deck.position.set(-860, 7.2, -20);
  scene.add(deck);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.6, roughness: 0.35 });
  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(320, 0.8, 0.4), railMat);
    rail.position.set(-860, 8.5, -20 + s * 7.5);
    scene.add(rail);
  }
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x8d6a45, roughness: 0.7, metalness: 0.2 });
  for (const tx of [-960, -760]) {
    const tw = new THREE.Mesh(new THREE.BoxGeometry(6, 28, 6), towerMat);
    tw.position.set(tx, 20, -20);
    scene.add(tw);
    pushBox(tx, -20, 3.2, 3.2, 8, 34);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.6, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe1a8, toneMapped: false })
    );
    lamp.position.set(tx, 34.4, -20);
    scene.add(lamp);
  }
  const cableMat = new THREE.MeshBasicMaterial({ color: 0xd7dde4 });
  function cable(x0, y0, z0, x1, y1, z1) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    const len = Math.hypot(dx, dy, dz);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 4), cableMat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
    scene.add(m);
  }
  for (const tx of [-960, -760]) {
    for (let i = -6; i <= 6; i++) {
      cable(tx, 33, -20, tx + i * 14, 8.4, -20 + (i % 2 === 0 ? 6 : -6));
    }
  }

  // Spire mast
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 1.6, 42, 8),
    new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.7, roughness: 0.3 })
  );
  mast.position.set(sx, 247, sz);
  scene.add(mast);
  pushBox(sx, sz, 1.2, 1.2, 226, 268);
  const beaconRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.8, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false })
  );
  beaconRed.position.set(sx, 269, sz);
  scene.add(beaconRed);

  // OSCORP sign + corner neon
  const oscMat = textSign(['OSCORP'], '#e7b6ff', '#14081c', 128, 512);
  const oscSign = new THREE.Mesh(new THREE.PlaneGeometry(10, 42), oscMat);
  oscSign.position.set(ox + 16.2, 132, oz);
  oscSign.rotation.y = Math.PI / 2;
  scene.add(oscSign);
  const oscSign2 = oscSign.clone();
  oscSign2.position.set(ox - 16.2, 132, oz);
  oscSign2.rotation.y = -Math.PI / 2;
  scene.add(oscSign2);
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xc060ff, toneMapped: false });
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 70, 0.45), neonMat);
      strip.position.set(ox + s * 15.5, 120, oz + t * 14.5);
      scene.add(strip);
    }
  }
  const helipadC = document.createElement('canvas');
  helipadC.width = 256; helipadC.height = 256;
  const hg = helipadC.getContext('2d');
  hg.clearRect(0, 0, 256, 256);
  hg.strokeStyle = '#f2f2f2';
  hg.lineWidth = 8;
  hg.beginPath(); hg.arc(128, 128, 100, 0, Math.PI * 2); hg.stroke();
  hg.font = '700 92px Arial';
  hg.fillStyle = '#f4f4f4';
  hg.textAlign = 'center';
  hg.textBaseline = 'middle';
  hg.fillText('H', 128, 136);
  const heliPad = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ map: canvasTex(helipadC, true, false), transparent: true, depthWrite: false })
  );
  heliPad.rotation.x = -Math.PI / 2;
  heliPad.position.set(ox, oscH + 0.15, oz);
  scene.add(heliPad);

  const coleMat = textSign(['COLE & CO'], '#ffb15a', '#1a0d06', 512, 96);
  const coleSign = new THREE.Mesh(new THREE.PlaneGeometry(22, 4.2), coleMat);
  coleSign.position.set(cx, 118, cz + 12.2);
  scene.add(coleSign);
  const coleSignB = coleSign.clone();
  coleSignB.position.set(cx, 118, cz - 12.2);
  coleSignB.rotation.y = Math.PI;
  scene.add(coleSignB);

  // A few extra neon signs on tall buildings
  const signSpecs = [
    ['HOTEL', '#7fd0ff', '#061018'],
    ['BANK', '#ffd36a', '#161208'],
    ['PLAZA', '#ff7ad1', '#160812'],
    ['NEWS', '#b6ff7a', '#081408'],
  ];
  const tall = buildings.slice().sort((a, b) => b.h - a.h).slice(0, 8);
  tall.forEach((b, i) => {
    if (i >= signSpecs.length) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.35, Math.min(40, b.h * 0.35), 0.35), neonMat);
      strip.position.set(b.x + b.hw - 0.4, b.h * 0.62, b.z + b.hd - 0.4);
      scene.add(strip);
      return;
    }
    const spec = signSpecs[i];
    const mat = textSign([spec[0]], spec[1], spec[2], 256, 96);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(16, b.hw * 1.4), 3.4), mat);
    sign.position.set(b.x, b.h * 0.72, b.z + b.hd + 0.3);
    scene.add(sign);
  });

  // Roof clutter
  const acGeo = new THREE.BoxGeometry(1, 1, 1);
  const acMat = new THREE.MeshStandardMaterial({ color: 0x8d9298, roughness: 0.6, metalness: 0.4 });
  const tankGeo = new THREE.CylinderGeometry(0.8, 0.8, 2.2, 8);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x6a4e3a, roughness: 0.7 });
  const antGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 4);
  const antMat = new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.6, roughness: 0.3 });
  const clutter = roofTops.filter((_, i) => i % 2 === 0);
  const acMesh = new THREE.InstancedMesh(acGeo, acMat, clutter.length);
  const tankMesh = new THREE.InstancedMesh(tankGeo, tankMat, Math.ceil(clutter.length / 2));
  const antMesh = new THREE.InstancedMesh(antGeo, antMat, clutter.length);
  acMesh.frustumCulled = false;
  tankMesh.frustumCulled = false;
  antMesh.frustumCulled = false;
  const dummy = new THREE.Object3D();
  let tanks = 0;
  clutter.forEach((r, i) => {
    dummy.position.set(r.x + (i % 5) - 2, r.y + 0.7, r.z);
    dummy.scale.set(1.6 + (i % 3) * 0.4, 0.8, 1.1);
    dummy.rotation.set(0, i, 0);
    dummy.updateMatrix();
    acMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.set(r.x, r.y + 3.2, r.z);
    dummy.scale.set(1, 2.5 + (i % 4), 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    antMesh.setMatrixAt(i, dummy.matrix);
    if (i % 2 === 0) {
      dummy.position.set(r.x - 1.5, r.y + 1.3, r.z + 1.2);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tankMesh.setMatrixAt(tanks++, dummy.matrix);
    }
  });
  tankMesh.count = tanks;
  scene.add(acMesh, tankMesh, antMesh);

  // Trees
  const treeSpots = [];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 30 + rnd() * 230;
    const x = 525 + Math.cos(a) * rad * 0.55;
    const z = 200 + Math.sin(a) * rad;
    if ((x - 560) ** 2 / 40 ** 2 + (z - 250) ** 2 / 28 ** 2 < 1) continue;
    if (!inPark(x, z)) continue;
    treeSpots.push({ x, z, s: 0.8 + rnd() * 0.9 });
  }
  for (let i = 0; i < 40; i++) {
    const ix = IX0 + Math.floor(rnd() * (IX1 - IX0));
    const iz = IZ0 + Math.floor(rnd() * (IZ1 - IZ0));
    if (parkCell(ix, iz)) continue;
    treeSpots.push({ x: ix * CELL + 16, z: (iz - 0.5) * CELL, s: 0.55 + rnd() * 0.35 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2.4, 5);
  const leafGeo = new THREE.IcosahedronGeometry(1.5, 1);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3b28, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f8a3e, roughness: 0.85 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, treeSpots.length);
  trunks.frustumCulled = false;
  leaves.frustumCulled = false;
  const leafCol = new THREE.Color();
  treeSpots.forEach((t, i) => {
    dummy.position.set(t.x, 1.2, t.z);
    dummy.scale.setScalar(t.s);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(t.x, 2.6 * t.s + 0.4, t.z);
    dummy.scale.set(t.s * 1.15, t.s * 0.75, t.s * 1.15);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    leafCol.setHSL(0.28 + rnd() * 0.08, 0.45, 0.28 + rnd() * 0.1);
    leaves.setColorAt(i, leafCol);
  });
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  scene.add(trunks, leaves);

  // Cars
  const carGeo = new THREE.BoxGeometry(1.7, 0.55, 4.1);
  const cabGeo = new THREE.BoxGeometry(1.45, 0.42, 2.0);
  // merge cabin by using two instanced meshes
  const carMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.55 });
  const lampGeo = new THREE.BoxGeometry(0.22, 0.16, 0.12);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff1c4, toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false });
  const lanes = [];
  for (const zc of [-14, -11, -8, -4, 2, 6, 11, 13]) {
    const z = (zc - 0.5) * CELL;
    lanes.push({ axis: 'x', fixed: z, min: -680, max: 340, dir: zc % 2 === 0 ? 1 : -1 });
  }
  for (const xc of [-11, -8, -5, -2, 1, 3, 5]) {
    const x = (xc - 0.5) * CELL;
    lanes.push({ axis: 'z', fixed: x, min: -860, max: 760, dir: xc % 2 === 0 ? 1 : -1 });
  }
  const carCount = lanes.length * 3;
  const carsBody = new THREE.InstancedMesh(carGeo, carMat, carCount);
  const carsCab = new THREE.InstancedMesh(cabGeo, carMat, carCount);
  const heads = new THREE.InstancedMesh(lampGeo, headMat, carCount * 2);
  const tails = new THREE.InstancedMesh(lampGeo, tailMat, carCount * 2);
  for (const m of [carsBody, carsCab, heads, tails]) m.frustumCulled = false;
  const cars = [];
  const palette = [0xc83a3a, 0x2a3c66, 0x1c1e22, 0xd8d8d8, 0xf0c01e, 0x3a3a3a, 0x6a2a4a, 0x1a4a3a];
  let ci = 0;
  for (const lane of lanes) {
    for (let k = 0; k < 3; k++) {
      const span = lane.max - lane.min;
      const pos = lane.min + ((k + 0.3) / 3) * span;
      cars.push({
        axis: lane.axis,
        fixed: lane.fixed + (k === 1 ? 2.2 : -2.2),
        min: lane.min,
        max: lane.max,
        dir: lane.dir,
        pos,
        speed: 10 + rnd() * 14,
        color: palette[ci % palette.length],
        i: ci,
      });
      ci++;
    }
  }
  const col = new THREE.Color();
  cars.forEach((c) => {
    col.setHex(c.color);
    carsBody.setColorAt(c.i, col);
    carsCab.setColorAt(c.i, col);
  });
  if (carsBody.instanceColor) carsBody.instanceColor.needsUpdate = true;
  if (carsCab.instanceColor) carsCab.instanceColor.needsUpdate = true;
  scene.add(carsBody, carsCab, heads, tails);

  // Boats
  const boats = [];
  const boatMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.5, metalness: 0.2 });
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 14), boatMat);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(3, 1.4, 4),
      new THREE.MeshStandardMaterial({ color: i === 1 ? 0x992222 : 0x223355, roughness: 0.45 })
    );
    cabin.position.set(0, 1.1, -1);
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.2, 0.2),
      new THREE.MeshBasicMaterial({ color: 0xfff0c0, toneMapped: false })
    );
    light.position.set(0, 0.5, 7);
    g.add(hull, cabin, light);
    g.position.set(-900 - i * 30, 0.2, -400 + i * 280);
    scene.add(g);
    boats.push({ g, z: g.position.z, speed: 6 + i * 2, dir: i === 1 ? -1 : 1 });
  }

  // Helicopters
  function makeHeli(color) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(1.1, 3.2, 3, 8),
      new THREE.MeshStandardMaterial({ color, metalness: 0.4, roughness: 0.4 })
    );
    body.rotation.z = Math.PI / 2;
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.35, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 })
    );
    tail.position.set(-3.1, 0.4, 0);
    const rotor = new THREE.Mesh(
      new THREE.BoxGeometry(7.5, 0.08, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.5, roughness: 0.4 })
    );
    rotor.position.y = 1.25;
    const nav = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3333, toneMapped: false })
    );
    nav.position.set(-4.6, 0.4, 0);
    g.add(body, tail, rotor, nav);
    scene.add(g);
    return { g, rotor };
  }
  const helis = [makeHeli(0xdedede), makeHeli(0xc23b3b)];

  // Street lamps along a couple of avenues
  const lampPole = new THREE.CylinderGeometry(0.12, 0.16, 6, 5);
  const lampHead = new THREE.SphereGeometry(0.28, 6, 5);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.5, roughness: 0.4 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe1a2, toneMapped: false });
  const lampSpots = [];
  for (let iz = IZ0; iz <= IZ1; iz += 2) {
    for (const ix of [-6, -1, 4]) {
      const x = (ix - 0.5) * CELL;
      const z = iz * CELL;
      if (inPark(x, z)) continue;
      lampSpots.push({ x, z });
    }
  }
  const poles = new THREE.InstancedMesh(lampPole, poleMat, lampSpots.length);
  const bulbs = new THREE.InstancedMesh(lampHead, bulbMat, lampSpots.length);
  poles.frustumCulled = false;
  bulbs.frustumCulled = false;
  lampSpots.forEach((p, i) => {
    dummy.position.set(p.x, 3, p.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(p.x, 6.2, p.z);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  scene.add(poles, bulbs);

  // Sky
  const sunDir = new THREE.Vector3(0.82, 0.22, 0.42).normalize();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSun: { value: sunDir.clone() },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uSun;
      uniform float uTime;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 zenith = vec3(0.05, 0.09, 0.22);
        vec3 midc = vec3(0.28, 0.24, 0.48);
        vec3 hor = vec3(0.95, 0.48, 0.26);
        vec3 col = mix(hor, midc, smoothstep(-0.02, 0.28, d.y));
        col = mix(col, zenith, smoothstep(0.08, 0.72, d.y));
        float sun = pow(max(dot(d, uSun), 0.0), 90.0);
        float glow = pow(max(dot(d, uSun), 0.0), 3.5);
        col += vec3(1.0, 0.55, 0.25) * glow * 1.15;
        col += vec3(1.0, 0.95, 0.8) * sun * 1.4;
        float streaks = sin(d.x * 16.0 + d.z * 11.0 + uTime * 0.03 + sin(d.z * 28.0));
        streaks *= sin(d.x * 6.0 - d.y * 14.0);
        float cloud = smoothstep(0.2, 0.85, streaks) * smoothstep(-0.02, 0.22, d.y) * (1.0 - smoothstep(0.35, 0.8, d.y));
        col = mix(col, vec3(0.95, 0.55, 0.40), cloud * 0.38);
        float hi = sin(d.x * 26.0 + d.z * 18.0 - 1.4);
        col = mix(col, vec3(0.16, 0.15, 0.28), smoothstep(0.55, 0.95, hi) * clamp(d.y, 0.0, 1.0) * 0.4);
        if (d.y < 0.0) col = mix(col, vec3(0.05, 0.04, 0.06), clamp(-d.y * 2.0, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4200, 32, 20), skyMat);
  scene.add(sky);

  scene.fog = new THREE.FogExp2(0xc4846c, 0.00082);

  const hemi = new THREE.HemisphereLight(0xb7c4dc, 0x3a2a22, 0.72);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffc49a, 1.85);
  sun.position.copy(sunDir).multiplyScalar(800);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x7f93b8, 0.38);
  fill.position.set(-400, 180, -300);
  scene.add(fill);

  const oscLight = new THREE.PointLight(0xb060ff, 18, 90, 2);
  oscLight.position.set(ox + 10, 130, oz);
  scene.add(oscLight);
  const beaconLight = new THREE.PointLight(0xffcc66, 16, 70, 2);
  beaconLight.position.set(ox, oscH + 10, oz);
  scene.add(beaconLight);

  const beacon = { x: ox, y: oscH + 8, z: oz };
  const spawn = {
    x: -3.5 * CELL,
    y: 54,
    z: -10.5 * CELL,
    vx: 0,
    vy: 4,
    vz: 0,
  };
  {
    const dx = beacon.x - spawn.x;
    const dz = beacon.z - spawn.z;
    const len = Math.hypot(dx, dz) || 1;
    spawn.vx = (dx / len) * 28;
    spawn.vz = (dz / len) * 28;
  }

  function isWater(x, z) {
    if (inPark(x, z)) return false;
    // bridge deck is solid even though x is "west"
    if (x < -700 && x > -1040 && Math.abs(z + 20) < 11) return false;
    return x < -740 || x > 820 || z < -1020 || z > 980;
  }

  function groundHeight(x, y, z) {
    let h = isWater(x, z) ? -30 : STREET_Y;
    const list = gather(x, z, 40);
    for (const b of list) {
      if (x < b.x - b.hw || x > b.x + b.hw || z < b.z - b.hd || z > b.z + b.hd) continue;
      if (b.y1 <= y + 2.4 && b.y1 > h) h = b.y1;
    }
    return h;
  }

  function roofAt(x, z) {
    let h = 0;
    const list = gather(x, z, 30);
    for (const b of list) {
      if (x < b.x - b.hw || x > b.x + b.hw || z < b.z - b.hd || z > b.z + b.hd) continue;
      if (b.y1 > h) h = b.y1;
    }
    return h;
  }

  function raycast(ox, oy, oz, dx, dy, dz, maxT) {
    const steps = Math.ceil(maxT / 50);
    let bestT = maxT;
    let best = null;
    const seen = new Set();
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * maxT;
      const list = gather(ox + dx * t, oz + dz * t, 36);
      for (const b of list) {
        if (seen.has(b)) continue;
        seen.add(b);
        const hit = rayAABB(ox, oy, oz, dx, dy, dz, b, bestT);
        if (hit !== null && hit < bestT && hit > 0.4) {
          bestT = hit;
          best = b;
        }
      }
    }
    if (!best) return null;
    return {
      t: bestT,
      x: ox + dx * bestT,
      y: oy + dy * bestT,
      z: oz + dz * bestT,
      box: best,
    };
  }

  function raycastFan(feet, heading, vel, avoid) {
    const hs = Math.hypot(vel.x, vel.z);
    const fx = hs > 6 ? vel.x / hs : Math.sin(heading);
    const fz = hs > 6 ? vel.z / hs : Math.cos(heading);
    const baseYaw = Math.atan2(fx, fz);
    const oy = feet.y + 1.55;
    let best = null;
    let bestS = -1e9;
    const pitches = [0.55, 0.28, 0.9, 0.05, -0.22, -0.48];
    const yaws = [0, 0.32, -0.32, 0.62, -0.62];
    for (const p of pitches) {
      const cp = Math.cos(p), sp = Math.sin(p);
      for (const yo of yaws) {
        const y = baseYaw + yo;
        const dx = Math.sin(y) * cp;
        const dy = sp;
        const dz = Math.cos(y) * cp;
        const hit = raycast(feet.x, oy, feet.z, dx, dy, dz, 150);
        if (!hit) continue;
        if (hit.y < 8) continue;
        if (hit.y < feet.y - 42) continue;
        const flat = Math.hypot(hit.x - feet.x, hit.z - feet.z);
        if (flat < 10) continue;
        if (avoid && Math.hypot(hit.x - avoid.x, hit.y - avoid.y, hit.z - avoid.z) < 14) continue;
        let score = (hit.y - feet.y) * 0.22 + Math.cos(yo) * 36 - Math.abs(hit.t - 46) * 0.2;
        if (p > 0.1 && p < 0.8) score += 12;
        if (hit.y > feet.y) score += 8;
        if (score > bestS) {
          bestS = score;
          best = hit;
        }
      }
    }
    return best;
  }

  function district(x, z) {
    if (inPark(x, z)) return 'THE PARK';
    if (x < -520) return 'THE HARBOR';
    if (z < -430) return 'FINANCIAL';
    if (z > 430) return 'UPTOWN';
    return 'MIDTOWN';
  }

  const carDummy = new THREE.Object3D();
  const headDummy = new THREE.Object3D();

  function updateCars(dt) {
    cars.forEach((c) => {
      c.pos += c.dir * c.speed * dt;
      if (c.pos > c.max) c.pos = c.min;
      if (c.pos < c.min) c.pos = c.max;
      const x = c.axis === 'x' ? c.pos : c.fixed;
      const z = c.axis === 'z' ? c.pos : c.fixed;
      const yaw = c.axis === 'x' ? (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (c.dir > 0 ? 0 : Math.PI);
      carDummy.position.set(x, 0.55, z);
      carDummy.rotation.set(0, yaw, 0);
      carDummy.scale.set(1, 1, 1);
      carDummy.updateMatrix();
      carsBody.setMatrixAt(c.i, carDummy.matrix);
      carDummy.position.y = 0.95;
      carDummy.position.x += Math.sin(yaw) * -0.2;
      carDummy.position.z += Math.cos(yaw) * -0.2;
      carDummy.updateMatrix();
      carsCab.setMatrixAt(c.i, carDummy.matrix);
      // headlights / tails in car local: forward is +z before yaw... our yaw matches car facing
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      for (let s = -1; s <= 1; s += 2) {
        const idx = c.i * 2 + (s < 0 ? 0 : 1);
        headDummy.position.set(x + fx * 2.05 + rx * s * 0.55, 0.55, z + fz * 2.05 + rz * s * 0.55);
        headDummy.scale.set(1, 1, 1);
        headDummy.rotation.set(0, 0, 0);
        headDummy.updateMatrix();
        heads.setMatrixAt(idx, headDummy.matrix);
        headDummy.position.set(x - fx * 2.05 + rx * s * 0.55, 0.5, z - fz * 2.05 + rz * s * 0.55);
        headDummy.updateMatrix();
        tails.setMatrixAt(idx, headDummy.matrix);
      }
    });
    carsBody.instanceMatrix.needsUpdate = true;
    carsCab.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    tails.instanceMatrix.needsUpdate = true;
  }

  function update(dt, time) {
    waterUniforms.uTime.value = time;
    skyMat.uniforms.uTime.value = time;
    sky.position.set(0, 0, 0);
    glow.rotation.z = time * 0.8;
    beaconRed.material.color.setHex(Math.sin(time * 6) > 0 ? 0xff2a2a : 0x550000);
    boats.forEach((b) => {
      b.z += b.dir * b.speed * dt;
      if (b.z > 700) b.z = -700;
      if (b.z < -700) b.z = 700;
      b.g.position.z = b.z;
      b.g.position.y = 0.25 + Math.sin(time * 1.4 + b.z) * 0.15;
      b.g.rotation.y = b.dir > 0 ? 0 : Math.PI;
    });
    helis.forEach((h, i) => {
      const a = time * (0.12 + i * 0.04) + i;
      const rad = 280 + i * 80;
      h.g.position.set(Math.cos(a) * rad + 40, 150 + i * 30 + Math.sin(time * 0.5 + i) * 8, Math.sin(a) * rad * 0.7 - 40);
      h.g.rotation.y = -a + Math.PI / 2;
      h.rotor.rotation.y = time * 18;
    });
    updateCars(dt);
  }

  updateCars(0.016);

  return {
    boxes,
    footprints,
    beacon,
    spawn,
    park: { x: 525, z: 200, w: 310, d: 610 },
    bounds: { minX: IX0 * CELL, maxX: IX1 * CELL, minZ: IZ0 * CELL, maxZ: IZ1 * CELL },
    sunDir,
    sky,
    isWater,
    inPark,
    groundHeight,
    roofAt,
    raycast,
    raycastFan,
    gather,
    district,
    update,
  };
}
