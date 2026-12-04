import * as THREE from 'three';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, x: c.getContext('2d') };
}

function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function tex(c, { repeat = [1, 1], aniso = 8, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Speckled asphalt with subtle aggregate, cracks and patchy wear.
export function makeAsphalt() {
  const { c, x } = canvas(512, 512);
  const r = rand(9137);
  x.fillStyle = '#4a4744'; x.fillRect(0, 0, 512, 512);
  // large tonal patches
  for (let i = 0; i < 90; i++) {
    const px = r() * 512, py = r() * 512, rad = 20 + r() * 90;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    const l = 60 + Math.floor(r() * 22);
    g.addColorStop(0, `rgba(${l},${l - 2},${l - 4},${0.12 + r() * 0.12})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  }
  // aggregate grains
  for (let i = 0; i < 26000; i++) {
    const v = 40 + Math.floor(r() * 70);
    x.fillStyle = `rgba(${v},${v - 1},${v - 3},${0.25 + r() * 0.5})`;
    const s = 0.5 + r() * 1.6;
    x.fillRect(r() * 512, r() * 512, s, s);
  }
  // faint cracks
  x.strokeStyle = 'rgba(20,18,18,0.35)'; x.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    x.beginPath(); let px = r() * 512, py = r() * 512; x.moveTo(px, py);
    for (let j = 0; j < 8; j++) { px += (r() - 0.5) * 40; py += (r() - 0.5) * 40; x.lineTo(px, py); }
    x.stroke();
  }
  return tex(c, { repeat: [1, 1] });
}

// Roughness map for asphalt (mostly rough, some smoother worn patches).
export function makeAsphaltRough() {
  const { c, x } = canvas(256, 256);
  const r = rand(4421);
  x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = 150 + Math.floor(r() * 100);
    x.fillStyle = `rgba(${v},${v},${v},0.5)`;
    x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  return tex(c, { srgb: false });
}

// Sandy desert ground: warm ochre with grains, pebbles and dry tufts.
export function makeSand() {
  const { c, x } = canvas(512, 512);
  const r = rand(777);
  x.fillStyle = '#c8a878'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const px = r() * 512, py = r() * 512, rad = 15 + r() * 70;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    const warm = r() > 0.5;
    g.addColorStop(0, warm ? 'rgba(196,160,110,0.35)' : 'rgba(224,200,158,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, 7); x.fill();
  }
  for (let i = 0; i < 22000; i++) {
    const v = 150 + Math.floor(r() * 80);
    x.fillStyle = `rgba(${v},${Math.floor(v * 0.82)},${Math.floor(v * 0.58)},${0.3 + r() * 0.45})`;
    x.fillRect(r() * 512, r() * 512, 0.6 + r() * 1.6, 0.6 + r() * 1.6);
  }
  // pebbles
  for (let i = 0; i < 500; i++) {
    const v = 90 + Math.floor(r() * 70);
    x.fillStyle = `rgba(${v},${v - 10},${v - 22},0.7)`;
    x.beginPath(); x.ellipse(r() * 512, r() * 512, 1 + r() * 2.4, 1 + r() * 1.6, r() * 3, 0, 7); x.fill();
  }
  // dry grass specks
  for (let i = 0; i < 700; i++) {
    x.fillStyle = `rgba(${120 + r() * 40},${110 + r() * 35},${70 + r() * 30},0.55)`;
    x.fillRect(r() * 512, r() * 512, 1, 2 + r() * 4);
  }
  return tex(c, { repeat: [1, 1] });
}

// Grass verge (festival zone).
export function makeGrass() {
  const { c, x } = canvas(256, 256);
  const r = rand(31);
  x.fillStyle = '#6f8f3e'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const g = 90 + Math.floor(r() * 70);
    x.fillStyle = `rgba(${Math.floor(g * 0.55)},${g},${Math.floor(g * 0.32)},0.6)`;
    x.fillRect(r() * 256, r() * 256, 1, 1 + r() * 3);
  }
  for (let i = 0; i < 1200; i++) {
    x.fillStyle = `rgba(150,140,70,${0.2 + r() * 0.4})`;
    x.fillRect(r() * 256, r() * 256, 1, 1 + r() * 2);
  }
  return tex(c, { repeat: [1, 1] });
}

// Concrete / painted barrier with chevrons and grime.
export function makeBarrier() {
  const { c, x } = canvas(256, 128);
  const r = rand(555);
  x.fillStyle = '#33312f'; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 3000; i++) {
    const v = 30 + Math.floor(r() * 45);
    x.fillStyle = `rgba(${v},${v},${v - 2},0.5)`;
    x.fillRect(r() * 256, r() * 128, 1 + r() * 2, 1);
  }
  // grime streaks
  for (let i = 0; i < 60; i++) {
    x.fillStyle = `rgba(90,80,66,${0.05 + r() * 0.12})`;
    x.fillRect(r() * 256, 0, 1 + r() * 3, 128);
  }
  return tex(c, { repeat: [1, 1] });
}

// Chevron arrow board (black/yellow) for corners.
export function makeChevron() {
  const { c, x } = canvas(256, 128);
  x.fillStyle = '#1c1c1a'; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#f2b41d';
  for (let i = -1; i < 4; i++) {
    const ox = i * 64 + 8;
    x.beginPath();
    x.moveTo(ox, 12); x.lineTo(ox + 30, 12); x.lineTo(ox + 56, 64);
    x.lineTo(ox + 30, 116); x.lineTo(ox, 116); x.lineTo(ox + 26, 64);
    x.closePath(); x.fill();
  }
  // scuffs
  const r = rand(88);
  for (let i = 0; i < 500; i++) {
    x.fillStyle = `rgba(0,0,0,${r() * 0.25})`;
    x.fillRect(r() * 256, r() * 128, 1 + r() * 3, 1);
  }
  return tex(c);
}

// Horizon festival banner (teal/blue gradient with text).
export function makeBanner(text = 'HORIZON', bg1 = '#12a6c9', bg2 = '#0a4f8a') {
  const { c, x } = canvas(128, 512);
  const g = x.createLinearGradient(0, 0, 128, 512);
  g.addColorStop(0, bg1); g.addColorStop(1, bg2);
  x.fillStyle = g; x.fillRect(0, 0, 128, 512);
  // geometric shards
  const r = rand(212);
  for (let i = 0; i < 22; i++) {
    x.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.08})`;
    x.beginPath();
    const px = r() * 128;
    x.moveTo(px, r() * 512); x.lineTo(px + 20 + r() * 60, r() * 512); x.lineTo(px - 10, r() * 512);
    x.fill();
  }
  x.save(); x.translate(64, 256); x.rotate(-Math.PI / 2);
  x.font = 'bold 44px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(255,255,255,0.92)'; x.fillText(text, 0, 0);
  x.font = 'bold 16px Arial'; x.fillStyle = 'rgba(190,240,255,0.85)';
  x.fillText('F E S T I V A L', 0, 40);
  x.restore();
  return tex(c);
}

// Lime CHECKPOINT flag banner.
export function makeCheckpointFlag() {
  const { c, x } = canvas(128, 256);
  x.fillStyle = '#b6e21b'; x.fillRect(0, 0, 128, 256);
  x.fillStyle = '#1a2b06';
  for (let i = 0; i < 8; i++) x.fillRect(0, i * 32, 128, 4);
  x.save(); x.translate(64, 128); x.rotate(-Math.PI / 2);
  x.font = 'bold 26px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#16210a'; x.fillText('CHECKPOINT', 0, 0);
  x.restore();
  return tex(c);
}

// Parse a 0xRRGGBB number into raw sRGB byte components (canvas is sRGB).
function hexBytes(hex) {
  if (typeof hex === 'string') {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

// Car paint: subtle metallic flake + clearcoat highlight gradient.
export function makeCarPaint(hex) {
  const { c, x } = canvas(256, 256);
  const [R, G, B] = hexBytes(hex);
  const base = `rgb(${R},${G},${B})`;
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0.18)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.02)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.10)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const r = rand(1234);
  for (let i = 0; i < 7000; i++) {
    const v = 180 + Math.floor(r() * 70);
    x.fillStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.12})`;
    x.fillRect(r() * 256, r() * 256, 0.6, 0.6);
  }
  return tex(c);
}

// Dark tinted glass / window texture.
export function makeGlass() {
  const { c, x } = canvas(128, 128);
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#20262e'); g.addColorStop(0.5, '#0d1218'); g.addColorStop(1, '#05070b');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const gl = x.createLinearGradient(0, 0, 128, 128);
  gl.addColorStop(0, 'rgba(150,190,220,0.20)'); gl.addColorStop(0.3, 'rgba(150,190,220,0)');
  x.fillStyle = gl; x.fillRect(0, 0, 128, 128);
  return tex(c);
}

// Tire tread / rubber.
export function makeTire() {
  const { c, x } = canvas(128, 128);
  x.fillStyle = '#17181a'; x.fillRect(0, 0, 128, 128);
  const r = rand(9);
  for (let i = 0; i < 16; i++) {
    x.fillStyle = 'rgba(60,62,66,0.6)';
    x.fillRect(0, i * 8, 128, 2);
  }
  for (let i = 0; i < 3000; i++) {
    const v = 20 + Math.floor(r() * 30);
    x.fillStyle = `rgba(${v},${v},${v},0.5)`;
    x.fillRect(r() * 128, r() * 128, 1, 1);
  }
  return tex(c);
}

// Soft radial glow sprite (for sun glow, headlight bloom, sparks).
export function makeGlow(hex = 0xffffff) {
  const { c, x } = canvas(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  const [R, G, B] = hexBytes(hex);
  g.addColorStop(0, `rgba(${R},${G},${B},1)`);
  g.addColorStop(0.25, `rgba(${R},${G},${B},0.55)`);
  g.addColorStop(0.6, `rgba(${R},${G},${B},0.12)`);
  g.addColorStop(1, `rgba(${R},${G},${B},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

// Sky gradient dome texture (painted on inside of a large sphere).
export function makeSky() {
  const { c, x } = canvas(512, 512);
  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#1e5faf');
  g.addColorStop(0.35, '#3f86c9');
  g.addColorStop(0.62, '#8fc0e2');
  g.addColorStop(0.86, '#dbeaf0');
  g.addColorStop(1, '#ece4cf');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  // soft cumulus cloud banks near horizon
  const r = rand(2024);
  for (let i = 0; i < 90; i++) {
    const px = r() * 512, py = 250 + r() * 150;
    const rx = 30 + r() * 90, ry = 8 + r() * 20;
    const cg = x.createRadialGradient(px, py, 0, px, py, rx);
    cg.addColorStop(0, `rgba(255,255,255,${0.25 + r() * 0.4})`);
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = cg;
    x.save(); x.translate(px, py); x.scale(1, ry / rx); x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill(); x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// License plate texture (yellow EU-style with plate number).
export function makePlate() {
  const { c, x } = canvas(256, 64);
  x.fillStyle = '#f4c518'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#0a1a4a'; x.fillRect(0, 0, 28, 64);
  x.fillStyle = '#f6d94a';
  for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(14, 12 + i * 8, 2.2, 0, 7); x.fill(); }
  x.fillStyle = '#111'; x.font = 'bold 38px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('H5 334', 142, 34);
  return tex(c);
}
