import * as THREE from '../../../_shared/three.module.js';

function hash(ix, iy) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y) {
  let v = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < 5; i++) {
    v += a * vnoise(x * f, y * f);
    a *= 0.5;
    f *= 2;
  }
  return v;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function texOf(c, colorSpace) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = colorSpace || THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function heightToNormal(src, strength) {
  const w = src.width;
  const h = src.height;
  const sctx = src.getContext('2d');
  const data = sctx.getImageData(0, 0, w, h).data;
  const out = canvas(w, h);
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = data[((x - 1 + w) % w + y * w) * 4];
      const r = data[((x + 1) % w + y * w) * 4];
      const d = data[(x + ((y - 1 + h) % h) * w) * 4];
      const u = data[(x + ((y + 1) % h) * w) * 4];
      let nx = (l - r) / 255 * strength;
      let ny = (d - u) / 255 * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      const i = (x + y * w) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const t = texOf(out, THREE.NoColorSpace);
  return t;
}

function makeAsphalt() {
  const w = 1024;
  const h = 256;
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const ang = (y / h) * Math.PI * 2;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n = fbm(u * 9, Math.cos(ang) * 2.2 + Math.sin(ang) * 0.2);
      const grit = hash(x, y);
      let shade = 78 + n * 36 + grit * 10;
      const lane = Math.abs(u - 0.28) < 0.06 || Math.abs(u - 0.72) < 0.06;
      if (lane) shade -= 8;
      const edge = u < 0.045 || u > 0.955;
      const yellow = (u > 0.478 && u < 0.494) || (u > 0.506 && u < 0.522);
      let r = shade;
      let gc = shade;
      let b = shade + 2;
      if (edge) {
        r = 228 + grit * 18;
        gc = 228 + grit * 16;
        b = 224 + grit * 14;
      } else if (yellow) {
        r = 214 + grit * 12;
        gc = 176 + grit * 8;
        b = 42;
      }
      const i = (x + y * w) * 4;
      img.data[i] = r;
      img.data[i + 1] = gc;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const map = texOf(c);
  const normal = heightToNormal(c, 2.4);
  const roughC = canvas(w, h);
  const rg = roughC.getContext('2d');
  const rimg = rg.createImageData(w, h);
  const src = img.data;
  for (let i = 0; i < w * h; i++) {
    const painted = src[i * 4] > 160;
    const v = painted ? 150 : 230;
    rimg.data[i * 4] = v;
    rimg.data[i * 4 + 1] = v;
    rimg.data[i * 4 + 2] = v;
    rimg.data[i * 4 + 3] = 255;
  }
  rg.putImageData(rimg, 0, 0);
  const rough = texOf(roughC, THREE.NoColorSpace);
  return { map, normal, rough };
}

function makeGravel() {
  const w = 256;
  const h = 256;
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.08, y * 0.08);
      const grit = hash(x * 3, y * 5);
      const base = 150 + n * 50;
      const pebble = grit > 0.82 ? 40 : grit < 0.08 ? -30 : 0;
      const r = base + 18 + pebble;
      const gc = base + pebble * 0.6;
      const b = base - 22 + pebble * 0.4;
      const i = (x + y * w) * 4;
      img.data[i] = r;
      img.data[i + 1] = gc;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return { map: texOf(c), normal: heightToNormal(c, 3.2) };
}

function makeSand() {
  const w = 256;
  const h = 256;
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.09, y * 0.09);
      const v = 205 + n * 40 + hash(x, y) * 12;
      const i = (x + y * w) * 4;
      img.data[i] = v;
      img.data[i + 1] = v - 4;
      img.data[i + 2] = v - 12;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const map = texOf(c);
  map.repeat.set(1, 1);
  return { map, normal: heightToNormal(c, 1.6) };
}

function makeBark() {
  const c = canvas(128, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#6a4a30';
  g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 18; i++) {
    g.strokeStyle = i % 2 ? '#4e341f' : '#8a6240';
    g.lineWidth = 2 + (i % 3);
    g.beginPath();
    const x = (i / 18) * 128;
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 8, 80, x - 8, 160, x + 2, 256);
    g.stroke();
  }
  return texOf(c);
}

function makeCactus() {
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  g.fillStyle = '#3f7a3a';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#2f5e2c' : '#4e9146';
    g.fillRect(i * 16, 0, 7, 128);
  }
  return texOf(c);
}

function makeLeaf() {
  const c = canvas(128, 256);
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 256);
  const grd = g.createLinearGradient(0, 256, 0, 0);
  grd.addColorStop(0, '#1c5a28');
  grd.addColorStop(0.5, '#2f8a3c');
  grd.addColorStop(1, '#8fbf4a');
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(64, 248);
  g.quadraticCurveTo(122, 150, 78, 16);
  g.quadraticCurveTo(64, 36, 50, 16);
  g.quadraticCurveTo(6, 150, 64, 248);
  g.fill();
  g.strokeStyle = 'rgba(12,50,18,0.7)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(64, 230);
  g.lineTo(64, 30);
  g.stroke();
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeClouds() {
  const c = canvas(1024, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 48; i++) {
    const x = Math.random() * 1024;
    const y = 40 + Math.random() * 220;
    const rx = 50 + Math.random() * 120;
    const ry = 18 + Math.random() * 36;
    const grd = g.createRadialGradient(x, y, 4, x, y, rx);
    grd.addColorStop(0, 'rgba(255,255,255,0.95)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = texOf(c, THREE.NoColorSpace);
  return t;
}

function makeSoft() {
  const c = canvas(64, 64);
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = texOf(c, THREE.SRGBColorSpace);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeRim() {
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#14161a';
  g.beginPath();
  g.arc(128, 128, 126, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#e6e8ee';
  g.lineWidth = 16;
  g.beginPath();
  g.arc(128, 128, 104, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = '#f2f3f6';
  g.lineWidth = 14;
  g.lineCap = 'butt';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2 + 0.18;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * 24, 128 + Math.sin(a) * 24);
    g.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100);
    g.stroke();
  }
  g.fillStyle = '#c5c8d0';
  g.beginPath();
  g.arc(128, 128, 20, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a2c30';
  g.beginPath();
  g.arc(128, 128, 6, 0, Math.PI * 2);
  g.fill();
  return texOf(c);
}

function makePlate(text) {
  const c = canvas(256, 128);
  const g = c.getContext('2d');
  g.fillStyle = '#f0c93a';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#222';
  g.lineWidth = 8;
  g.strokeRect(6, 6, 244, 116);
  g.fillStyle = '#1a1a1a';
  g.font = '700 64px Impact, Arial Narrow, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 68);
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeDecal(mark) {
  const c = canvas(128, 128);
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = '#111';
  g.fillRect(8, 28, 112, 72);
  g.fillStyle = '#f4f4f2';
  g.font = '700 54px Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(mark, 64, 66);
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeChevron(dir) {
  const c = canvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#141414';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#f0c400';
  g.lineWidth = 22;
  g.lineJoin = 'miter';
  const flip = dir < 0 ? -1 : 1;
  for (let i = 0; i < 3; i++) {
    const x = 48 + i * 62;
    g.beginPath();
    g.moveTo(x, 36);
    g.lineTo(x + 48 * flip, 128);
    g.lineTo(x, 220);
    g.stroke();
  }
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeBanner(kind) {
  const c = canvas(128, 512);
  const g = c.getContext('2d');
  const palettes = [
    ['#14c8d4', '#e9fbff', '#0a6e78'],
    ['#b6e04a', '#f4ffd8', '#3d6a12'],
    ['#ff4f8b', '#fff0f6', '#8a1848'],
    ['#f2f2f2', '#1a1a1a', '#d0d4dc'],
  ];
  const p = palettes[kind % palettes.length];
  g.fillStyle = p[0];
  g.fillRect(0, 0, 128, 512);
  g.fillStyle = p[1];
  g.beginPath();
  g.moveTo(0, 80);
  g.lineTo(128, 150);
  g.lineTo(128, 210);
  g.lineTo(0, 140);
  g.fill();
  g.fillStyle = p[2];
  g.beginPath();
  g.arc(64, 300, 36, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = p[1];
  g.fillRect(18, 400, 92, 14);
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeWall() {
  const c = canvas(1024, 256);
  const g = c.getContext('2d');
  const img = g.createImageData(1024, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 1024; x++) {
      const n = fbm(x * 0.03, y * 0.05);
      const v = 168 + n * 30;
      const i = (x + y * 1024) * 4;
      img.data[i] = v + 8;
      img.data[i + 1] = v;
      img.data[i + 2] = v - 10;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  g.fillStyle = 'rgba(20,18,16,0.18)';
  for (let i = 0; i < 8; i++) g.fillRect(i * 128, 0, 3, 256);
  g.fillStyle = '#f4efe4';
  g.font = '700 78px Impact, Arial Narrow, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('HORIZON FESTIVAL', 512, 128);
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 4;
  g.strokeText('HORIZON FESTIVAL', 512, 128);
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeFinish() {
  const c = canvas(512, 128);
  const g = c.getContext('2d');
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      g.fillStyle = (x + y) % 2 ? '#111' : '#f2f2f2';
      g.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  g.fillStyle = '#e7b423';
  g.fillRect(0, 52, 512, 28);
  g.fillStyle = '#1a1204';
  g.font = '700 22px Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('FINISH', 256, 66);
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

function makeFestivalBanner() {
  const c = canvas(512, 160);
  const g = c.getContext('2d');
  g.fillStyle = '#10242c';
  g.fillRect(0, 0, 512, 160);
  g.fillStyle = '#19c6d4';
  g.fillRect(0, 0, 18, 160);
  g.fillRect(494, 0, 18, 160);
  g.fillStyle = '#f6f3ea';
  g.font = '700 64px Impact, Arial Narrow, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('FESTIVAL', 256, 78);
  g.fillStyle = '#e7c15a';
  g.fillRect(140, 122, 232, 6);
  const t = texOf(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function createTextures() {
  const asphalt = makeAsphalt();
  const gravel = makeGravel();
  const sand = makeSand();
  return {
    asphalt,
    gravel,
    sand,
    bark: makeBark(),
    cactus: makeCactus(),
    leaf: makeLeaf(),
    clouds: makeClouds(),
    soft: makeSoft(),
    rim: makeRim(),
    wall: makeWall(),
    finish: makeFinish(),
    festival: makeFestivalBanner(),
    plate: makePlate,
    decal: makeDecal,
    chevron: makeChevron,
    banner: makeBanner,
  };
}

export function tuneTextures(renderer, textures) {
  const max = renderer.capabilities.getMaxAnisotropy();
  const list = [
    textures.asphalt.map, textures.asphalt.normal, textures.asphalt.rough,
    textures.gravel.map, textures.gravel.normal,
    textures.sand.map, textures.sand.normal,
    textures.bark, textures.cactus, textures.leaf, textures.rim, textures.wall,
  ];
  for (const t of list) t.anisotropy = max;
}
