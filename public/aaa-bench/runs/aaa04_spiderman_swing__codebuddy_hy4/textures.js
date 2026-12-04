// textures.js — procedural Canvas PBR textures (albedo / emissive / roughness / normal)
import * as THREE from '../../_shared/three.module.js';

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function makeTexture(c, { srgb = false, repeat = null, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// Deterministic PRNG so the city is identical every run (fixed-timestep friendly).
export function rng(seed) {
  let s = seed >>> 0;
  return function () {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) / 4294967296);
  };
}

// Build a facade set: dark glass/steel tower with a grid of glowing windows.
// Returns { map, emissiveMap, roughnessMap, normalMap } plus palette info.
export function makeFacadeSet(seed) {
  const R = rng(seed);
  const S = 512;
  const cols = 16, rows = 32;
  const cw = S / cols, ch = S / rows;

  // ---- albedo ----
  const a = canvas(S), ac = a.getContext('2d');
  // base dark facade gradient (warm charcoal to cool slate)
  const g = ac.createLinearGradient(0, 0, S, S);
  const warm = 0.12 + R() * 0.10;
  g.addColorStop(0, `rgb(${Math.round(26 + warm * 60)},${Math.round(24 + warm * 40)},${Math.round(30 + warm * 30)})`);
  g.addColorStop(1, `rgb(${Math.round(14 + warm * 30)},${Math.round(16 + warm * 26)},${Math.round(24 + warm * 34)})`);
  ac.fillStyle = g; ac.fillRect(0, 0, S, S);
  // vertical mullions / panel seams
  ac.strokeStyle = 'rgba(0,0,0,0.35)'; ac.lineWidth = 2;
  for (let x = 0; x <= cols; x++) { ac.beginPath(); ac.moveTo(x * cw, 0); ac.lineTo(x * cw, S); ac.stroke(); }
  for (let y = 0; y <= rows; y++) { ac.beginPath(); ac.moveTo(0, y * ch); ac.lineTo(S, y * ch); ac.stroke(); }
  // fine speckle / grime
  for (let i = 0; i < 2600; i++) {
    ac.fillStyle = `rgba(${120 + Math.random() * 60},${110 + Math.random() * 50},${100 + Math.random() * 40},${Math.random() * 0.05})`;
    ac.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }

  // ---- emissive (lit windows) ----
  const e = canvas(S), ec = e.getContext('2d');
  ec.fillStyle = '#000'; ec.fillRect(0, 0, S, S);
  // ---- roughness ----
  const r = canvas(S), rc = r.getContext('2d');
  rc.fillStyle = '#b0b0b0'; rc.fillRect(0, 0, S, S);
  // ---- normal ----
  const n = canvas(S), nc = n.getContext('2d');
  nc.fillStyle = '#8080ff'; nc.fillRect(0, 0, S, S);

  const litColor = () => {
    const t = R();
    if (t < 0.62) return [255, 226, 168];      // warm amber
    if (t < 0.86) return [255, 244, 214];      // pale white
    if (t < 0.95) return [150, 200, 255];      // cool blue office
    return [255, 150, 120];                     // warm interior
  };

  const winPad = Math.max(2, cw * 0.16);
  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const px = cx * cw, py = ry * ch;
      const lit = R() < 0.55;
      const bright = 0.35 + R() * 0.65;
      if (lit) {
        const [cr, cg, cb] = litColor();
        ec.fillStyle = `rgb(${Math.round(cr * bright)},${Math.round(cg * bright)},${Math.round(cb * bright)})`;
        ec.fillRect(px + winPad, py + winPad * 0.7, cw - winPad * 2, ch - winPad * 1.4);
        // glow bleed
        ec.fillStyle = `rgba(${cr},${cg},${cb},0.12)`;
        ec.fillRect(px + 1, py + 1, cw - 2, ch - 2);
        ac.fillStyle = `rgba(${cr},${cg},${cb},${0.05 + bright * 0.10})`;
        ac.fillRect(px + winPad, py + winPad * 0.7, cw - winPad * 2, ch - winPad * 1.4);
        rc.fillStyle = '#6a6a6a'; // glass smoother than concrete
        rc.fillRect(px + winPad, py + winPad * 0.7, cw - winPad * 2, ch - winPad * 1.4);
      } else {
        ac.fillStyle = 'rgba(6,10,16,0.55)';
        ac.fillRect(px + winPad, py + winPad * 0.7, cw - winPad * 2, ch - winPad * 1.4);
      }
      // window inset normal (recessed glass): frame bevel
      nc.fillStyle = '#7d7dff';
      nc.fillRect(px + winPad, py + winPad * 0.7, cw - winPad * 2, ch - winPad * 1.4);
      nc.strokeStyle = '#9a9aff'; nc.lineWidth = 1;
      nc.strokeRect(px + winPad + 0.5, py + winPad * 0.7 + 0.5, cw - winPad * 2 - 1, ch - winPad * 1.4 - 1);
      // top bevel highlight / bottom shadow for a recessed feel
      nc.fillStyle = '#7a7aff';
      nc.fillRect(px + winPad, py + winPad * 0.7, cw - winPad * 2, 1.5);
    }
  }
  // horizontal spandrel bands (roughness + normal detail)
  for (let ry = 0; ry <= rows; ry++) {
    rc.fillStyle = '#d0d0d0'; rc.fillRect(0, ry * ch - 1, S, 2);
  }

  return {
    map: makeTexture(a, { srgb: true }),
    emissiveMap: makeTexture(e, { srgb: true }),
    roughnessMap: makeTexture(r),
    normalMap: makeTexture(n),
    emissive: new THREE.Color(0xffd9a0),
  };
}

// A few facade variants (different window densities / tints) for variety.
export function facadeVariants(count = 4) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(makeFacadeSet(1337 + i * 7919));
  return out;
}

// Street / ground texture: dark asphalt with lane markings and warm streetlight pools.
export function makeStreetTexture(seed = 99) {
  const R = rng(seed), S = 512;
  const c = canvas(S), x = c.getContext('2d');
  x.fillStyle = '#161719'; x.fillRect(0, 0, S, S);
  // asphalt noise
  for (let i = 0; i < 9000; i++) {
    const v = 18 + R() * 28;
    x.fillStyle = `rgba(${v},${v},${v + 3},${R() * 0.5})`;
    x.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2);
  }
  // road grid lines
  x.strokeStyle = 'rgba(210,190,140,0.10)'; x.lineWidth = 3;
  x.strokeRect(6, 6, S - 12, S - 12);
  // dashed center line
  x.fillStyle = 'rgba(220,190,120,0.18)';
  for (let i = 0; i < 16; i++) x.fillRect(S / 2 - 2, i * 32 + 4, 4, 16);
  // warm light pools
  for (let i = 0; i < 5; i++) {
    const px = R() * S, py = R() * S, rad = 40 + R() * 70;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, 'rgba(255,190,110,0.10)'); g.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = g; x.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  const map = makeTexture(c, { srgb: true, repeat: [1, 1] });
  // normal (flat + subtle bumps)
  const n = canvas(S), nx = n.getContext('2d');
  nx.fillStyle = '#8080ff'; nx.fillRect(0, 0, S, S);
  for (let i = 0; i < 5000; i++) {
    nx.fillStyle = `rgba(${110 + R() * 40},${110 + R() * 40},255,${R() * 0.4})`;
    nx.fillRect(R() * S, R() * S, 1, 1);
  }
  return { map, normalMap: makeTexture(n) };
}

// Soft radial glow sprite texture for lights / particles / speed streaks.
export function makeGlowTexture(inner = '#ffffff', outer = 'rgba(255,255,255,0)') {
  const S = 128, c = canvas(S), x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, inner);
  g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Sky dome texture: dusk gradient with soft cloud banks and a warm horizon.
export function makeSkyTexture() {
  const S = 512, H = 512;
  const c = canvas(S), x = c.getContext('2d');
  // vertical dusk gradient (top cool blue -> warm peach near horizon -> dark ground haze)
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.00, '#2a3550');
  g.addColorStop(0.28, '#3c4a66');
  g.addColorStop(0.52, '#6b6a7a');
  g.addColorStop(0.66, '#b98a72');
  g.addColorStop(0.74, '#e8a871');
  g.addColorStop(0.80, '#f3c389');
  g.addColorStop(0.87, '#6a5a58');
  g.addColorStop(1.00, '#241f28');
  x.fillStyle = g; x.fillRect(0, 0, S, H);
  // sun glow on the right side near horizon
  const sun = x.createRadialGradient(S * 0.78, H * 0.76, 0, S * 0.78, H * 0.76, S * 0.5);
  sun.addColorStop(0, 'rgba(255,224,170,0.9)');
  sun.addColorStop(0.15, 'rgba(255,196,130,0.45)');
  sun.addColorStop(1, 'rgba(255,180,120,0)');
  x.fillStyle = sun; x.fillRect(0, 0, S, H);
  // soft layered cloud banks
  const R = rng(4242);
  for (let i = 0; i < 90; i++) {
    const cy = H * (0.10 + R() * 0.55);
    const cw = 40 + R() * 220, ch = 6 + R() * 22;
    const cx = R() * S;
    const dark = R() < 0.6;
    x.fillStyle = dark ? `rgba(28,32,48,${0.05 + R() * 0.12})` : `rgba(230,170,130,${0.03 + R() * 0.08})`;
    x.beginPath(); x.ellipse(cx, cy, cw / 2, ch / 2, 0, 0, Math.PI * 2); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// Billboard / neon sign texture.
export function makeBillboardTexture(seed) {
  const R = rng(seed), S = 256;
  const c = canvas(S), x = c.getContext('2d');
  x.fillStyle = '#0a0a12'; x.fillRect(0, 0, S, S);
  const hues = ['#ff3ad0', '#38e8ff', '#ffb020', '#a06bff'];
  const col = hues[Math.floor(R() * hues.length)];
  x.strokeStyle = col; x.lineWidth = 6; x.strokeRect(8, 8, S - 16, S - 16);
  x.fillStyle = col; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const words = ['NEON', 'OSCORP', 'WEB', 'CITY', 'MAX', 'TECH', 'SKY'];
  const w = words[Math.floor(R() * words.length)];
  x.fillText(w, S / 2, S / 2 - 22);
  x.font = 'bold 22px sans-serif';
  x.fillText('◆ ◆ ◆', S / 2, S / 2 + 40);
  for (let i = 0; i < 6; i++) { x.fillStyle = col; x.globalAlpha = 0.4; x.fillRect(20 + i * 38, 200, 18, 18); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Rooftop texture (gravel + vents + helipad markings).
export function makeRoofTexture(seed = 7) {
  const R = rng(seed), S = 256;
  const c = canvas(S), x = c.getContext('2d');
  x.fillStyle = '#26262c'; x.fillRect(0, 0, S, S);
  for (let i = 0; i < 4000; i++) {
    const v = 30 + R() * 30;
    x.fillStyle = `rgba(${v},${v},${v + 4},${R() * 0.6})`;
    x.fillRect(R() * S, R() * S, 2, 2);
  }
  x.strokeStyle = 'rgba(200,190,160,0.22)'; x.lineWidth = 4;
  x.beginPath(); x.arc(S / 2, S / 2, S * 0.28, 0, Math.PI * 2); x.stroke();
  x.font = 'bold 44px sans-serif'; x.fillStyle = 'rgba(210,200,170,0.3)'; x.textAlign = 'center';
  x.fillText('H', S / 2, S / 2 + 16);
  const t = makeTexture(c, { srgb: true });
  return t;
}
