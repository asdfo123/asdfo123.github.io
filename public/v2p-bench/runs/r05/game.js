import * as THREE from '../../_shared/three.module.js';

// =====================================================================
//  Maple Valley Kart — autumn forest kart racer (procedural, offline)
// =====================================================================
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 1337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + (b - a) * rnd();
function hash(x, y) { const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
function fbm(x, y) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= 0.5; } return s / 0.9375; }
const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---------------------------------------------------------------- renderer
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const MAXANI = renderer.capabilities.getMaxAnisotropy();

const scene = new THREE.Scene();
const FOGC = new THREE.Color(0xa8c4e4);
scene.fog = new THREE.Fog(FOGC, 140, 1150);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3200);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ---------------------------------------------------------------- canvas textures
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function toTex(c, rep = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  t.anisotropy = MAXANI; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, cols, rmin, rmax, alpha = 1) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = alpha * rr(0.4, 1); g.fillStyle = cols[(rnd() * cols.length) | 0];
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(rmin, rmax), rr(rmin, rmax) * rr(0.5, 1), rnd() * 3, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}
function texDirt() {
  const [c, g] = cvs(512, 1024);
  const gr = g.createLinearGradient(0, 0, 512, 0);
  gr.addColorStop(0, '#5a3a1c'); gr.addColorStop(0.12, '#8a4f22'); gr.addColorStop(0.3, '#ad6530');
  gr.addColorStop(0.5, '#b56a33'); gr.addColorStop(0.7, '#ad6530'); gr.addColorStop(0.88, '#8a4f22'); gr.addColorStop(1, '#5a3a1c');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 1024);
  speckle(g, 512, 1024, 2600, ['#7a4420', '#c27a3e', '#9a5a2a', '#6a3a18', '#d08a48'], 1, 4, 0.55);
  // tyre ruts
  for (const x of [150, 196, 316, 362]) {
    g.globalAlpha = 0.18; g.fillStyle = '#4a2a10'; g.fillRect(x - 12, 0, 24, 1024);
    g.globalAlpha = 0.12; g.fillStyle = '#e0a060'; g.fillRect(x - 16, 0, 4, 1024);
  }
  g.globalAlpha = 1;
  // pebbles
  speckle(g, 512, 1024, 500, ['#d9b48a', '#8a7a6a', '#b09070'], 1, 2.5, 0.8);
  // leaf litter on both verges
  for (let i = 0; i < 2600; i++) {
    const side = rnd() < 0.5;
    const x = side ? Math.pow(rnd(), 1.8) * 120 : 512 - Math.pow(rnd(), 1.8) * 120;
    const y = rnd() * 1024;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.3);
    g.fillStyle = ['#c8501c', '#e08a20', '#a8381a', '#d8a030', '#7a4a1a', '#f0b040', '#8a2a12'][(rnd() * 7) | 0];
    g.globalAlpha = rr(0.7, 1);
    g.beginPath(); g.ellipse(0, 0, rr(4, 9), rr(2, 4), 0, 0, 7); g.fill(); g.restore();
  }
  g.globalAlpha = 1;
  return toTex(c, 1);
}
function texGrass() {
  const [c, g] = cvs(256, 256);
  g.fillStyle = '#c9d6b0'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 256, y = rnd() * 256, l = rr(3, 9);
    g.strokeStyle = ['#a8bf88', '#e4ecc8', '#b5c896', '#90a874', '#f0f4d8'][(rnd() * 5) | 0];
    g.globalAlpha = rr(0.4, 0.9); g.lineWidth = rr(0.8, 1.8);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-2, 2), y - l); g.stroke();
  }
  g.globalAlpha = 1;
  return toTex(c, 1);
}
function texChecker(nx = 16, ny = 2) {
  const [c, g] = cvs(512, 64);
  const w = 512 / nx, h = 64 / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; g.fillRect(i * w, j * h, w, h); }
  const t = toTex(c, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function texPlanks(base = '#3c3a40') {
  const [c, g] = cvs(256, 256);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = `rgba(0,0,0,${rr(0.15, 0.45)})`; g.fillRect(0, y, 256, 2);
    g.fillStyle = `rgba(255,255,255,${rr(0, 0.08)})`; g.fillRect(0, y + 2, 256, 14);
  }
  speckle(g, 256, 256, 300, ['#222', '#555', '#2a2830'], 1, 3, 0.3);
  return toTex(c, 1);
}
function texTimber() {
  const [c, g] = cvs(256, 256);
  g.fillStyle = '#efeae0'; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 400, ['#ddd5c5', '#f8f4ec'], 2, 5, 0.5);
  g.fillStyle = '#4a2c1a';
  g.fillRect(0, 0, 256, 12); g.fillRect(0, 122, 256, 12); g.fillRect(0, 244, 256, 12);
  for (const x of [0, 84, 170, 244]) g.fillRect(x, 0, 12, 256);
  g.lineWidth = 9; g.strokeStyle = '#4a2c1a';
  g.beginPath(); g.moveTo(12, 122); g.lineTo(84, 12); g.moveTo(170, 12); g.lineTo(244, 122); g.stroke();
  // windows
  for (const x of [110, 196]) { g.fillStyle = '#3a4a5a'; g.fillRect(x - 14, 160, 30, 40); g.fillStyle = '#cfe0f0'; g.fillRect(x - 10, 164, 10, 15); g.fillRect(x + 4, 164, 10, 15); g.fillRect(x - 10, 183, 10, 14); g.fillRect(x + 4, 183, 10, 14); }
  g.fillStyle = '#5a3020'; g.fillRect(30, 160, 30, 84);
  return toTex(c, 1);
}
function texRoof() {
  const [c, g] = cvs(128, 128);
  g.fillStyle = '#6a3a26'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 10) for (let x = (y / 10 % 2) * 8; x < 128; x += 16) {
    g.fillStyle = `rgb(${90 + rnd() * 40},${45 + rnd() * 20},${30 + rnd() * 10})`; g.fillRect(x, y, 15, 9);
  }
  return toTex(c, 1);
}
function texBark() {
  const [c, g] = cvs(64, 256);
  g.fillStyle = '#4a3424'; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 80; i++) { g.fillStyle = rnd() < 0.5 ? '#2e2016' : '#6a5038'; g.fillRect(rnd() * 64, rnd() * 256, rr(1, 3), rr(10, 50)); }
  return toTex(c, 1);
}
function texRock() {
  const [c, g] = cvs(256, 256);
  g.fillStyle = '#6c7480'; g.fillRect(0, 0, 256, 256);
  speckle(g, 256, 256, 900, ['#5a606c', '#848c96', '#4a505a', '#9aa0a8', '#5a6a4a'], 2, 9, 0.5);
  return toTex(c, 1);
}
function texCow() {
  const [c, g] = cvs(128, 64);
  g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, 128, 64);
  speckle(g, 128, 64, 9, ['#1a1a1a'], 6, 16, 1);
  return toTex(c, 1);
}
function texItemBox() {
  const [c, g] = cvs(128, 128);
  const gr = g.createLinearGradient(0, 0, 128, 128); gr.addColorStop(0, '#9cff6a'); gr.addColorStop(1, '#1c9a3a');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#fff6a0'; g.fillRect(56, 0, 16, 128); g.fillRect(0, 56, 128, 16);
  g.strokeStyle = '#0a4a1a'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
  g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.strokeStyle = '#0a4a1a'; g.lineWidth = 6; g.strokeText('?', 64, 68); g.fillText('?', 64, 68);
  const t = toTex(c, 1); return t;
}
function texDot() {
  const [c, g] = cvs(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return toTex(c, 1);
}
function texCloud() {
  const [c, g] = cvs(256, 128);
  for (let i = 0; i < 26; i++) {
    const x = rr(40, 216), y = rr(50, 90), r = rr(18, 44);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  const t = toTex(c, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function texGrassBlades() {
  const [c, g] = cvs(128, 128);
  for (let i = 0; i < 46; i++) {
    const x = rr(10, 118), h = rr(60, 124);
    g.strokeStyle = ['#5c9a2a', '#7ab83a', '#4a7a22', '#9ac848', '#a8a040'][(rnd() * 5) | 0];
    g.lineWidth = rr(2, 4);
    g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + rr(-8, 8), 128 - h * 0.6, x + rr(-18, 18), 128 - h); g.stroke();
  }
  const t = toTex(c, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function texPlate(txt) {
  const [c, g] = cvs(128, 48);
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 128, 48); g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 44);
  g.fillStyle = '#c0207a'; g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 26);
  const t = toTex(c, 1); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

const TEX = {
  dirt: texDirt(), grass: texGrass(), checker: texChecker(), planks: texPlanks(), timber: texTimber(),
  roof: texRoof(), bark: texBark(), rock: texRock(), cow: texCow(), item: texItemBox(), dot: texDot(),
  cloud: texCloud(), blades: texGrassBlades(),
};

// ---------------------------------------------------------------- track
const S = 1.1, HW = 7, N = 1200;
const CTRL = [[0, 60], [0, -40], [-20, -120], [-80, -170], [-160, -160], [-200, -100], [-160, -40], [-170, 20], [-230, 60], [-240, 140],
  [-180, 190], [-110, 170], [-80, 110], [-30, 130], [20, 200], [100, 220], [170, 180], [190, 100], [140, 60], [80, 90], [30, 100]];
const curve = new THREE.CatmullRomCurve3(CTRL.map((p) => new THREE.Vector3(p[0] * S, 0, p[1] * S)), true, 'centripetal');
const TPts = curve.getSpacedPoints(N); TPts.pop();
const TLEN = curve.getLength(), SEG = TLEN / N;
const TX = new Float32Array(N), TZ = new Float32Array(N), TY = new Float32Array(N);
const TTx = new Float32Array(N), TTz = new Float32Array(N), TRx = new Float32Array(N), TRz = new Float32Array(N), TCurv = new Float32Array(N);
function nat(x, z) { return 3.5 * Math.sin(x * 0.011 + 0.5) * Math.cos(z * 0.009) + 2.5 * Math.sin(z * 0.017 + x * 0.004) + 1.4 * Math.sin(x * 0.03 + z * 0.025); }
for (let i = 0; i < N; i++) { TX[i] = TPts[i].x; TZ[i] = TPts[i].z; }
for (let i = 0; i < N; i++) {
  const a = (i + N - 1) % N, b = (i + 1) % N;
  let tx = TX[b] - TX[a], tz = TZ[b] - TZ[a]; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
  TTx[i] = tx; TTz[i] = tz; TRx[i] = -tz; TRz[i] = tx;
}
for (let i = 0; i < N; i++) {
  const b = (i + 12) % N; TCurv[i] = Math.abs(wrapA(Math.atan2(TTx[b], TTz[b]) - Math.atan2(TTx[i], TTz[i])));
  TY[i] = nat(TX[i], TZ[i]);
}
for (let pass = 0; pass < 3; pass++) {
  const tmp = new Float32Array(N);
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -30; k <= 30; k++) s += TY[(i + k + N) % N]; tmp[i] = s / 61; }
  TY.set(tmp);
}
const idxW = (i) => ((i % N) + N) % N;
function nearestFull(x, z) {
  let best = 1e18, bi = 0;
  for (let i = 0; i < N; i += 6) { const dx = x - TX[i], dz = z - TZ[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  for (let k = -6; k <= 6; k++) { const i = idxW(bi + k); const dx = x - TX[i], dz = z - TZ[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  const lat = (x - TX[bi]) * TRx[bi] + (z - TZ[bi]) * TRz[bi];
  return { i: bi, d: Math.sqrt(best), lat };
}
function nearestLocal(x, z, hint) {
  let best = 1e18, bi = hint;
  for (let k = -18; k <= 34; k++) { const i = idxW(hint + k); const dx = x - TX[i], dz = z - TZ[i], d = dx * dx + dz * dz; if (d < best) { best = d; bi = i; } }
  return bi;
}
const frac = (f) => idxW(Math.round(f * N));
// pond / railway section
const P0 = frac(0.66), P1 = frac(0.73);
const pondLat = -(HW + 17);
const pondW = (i) => { if (i < P0 || i > P1) return 0; return 8 * Math.pow(Math.sin(Math.PI * (i - P0) / (P1 - P0)), 0.6); };

// ---------------------------------------------------------------- terrain
const TS = 1900, TSEG = 300, TSTEP = TS / TSEG, TCX = -27, TCZ = 27, TX0 = TCX - TS / 2, TZ0 = TCZ - TS / 2;
const HG = new Float32Array((TSEG + 1) * (TSEG + 1));
const DG = new Float32Array((TSEG + 1) * (TSEG + 1));
function terrainHeight(x, z, nr) {
  const n = nat(x, z);
  const d = nr ? nr.d : 999;
  const hill = smooth(HW + 18, 170, d) * (12 + 40 * fbm(x * 0.006, z * 0.006));
  const r = Math.hypot(x - TCX, z - TCZ);
  const mtn = smooth(360, 720, r) * (60 + 190 * fbm(x * 0.0035 + 7, z * 0.0035 + 3));
  let h = n + hill + mtn;
  if (nr) {
    h = lerp(TY[nr.i], h, smooth(HW + 6, HW + 34, d));
    const w = pondW(nr.i);
    if (w > 0) { const dl = Math.abs(nr.lat - pondLat); h = lerp(h, TY[nr.i] - 2.6, smooth(w + 3, w - 1.5, dl)); }
  }
  return h;
}
const terrainGeo = new THREE.PlaneGeometry(TS, TS, TSEG, TSEG);
terrainGeo.rotateX(-Math.PI / 2); terrainGeo.translate(TCX, 0, TCZ);
{
  const pos = terrainGeo.attributes.position, cols = new Float32Array(pos.count * 3);
  const autumn = [new THREE.Color(0x2c5226), new THREE.Color(0xc8602a), new THREE.Color(0xa63220), new THREE.Color(0xd09a2c), new THREE.Color(0x6e9a40), new THREE.Color(0x3a6a2e)];
  const meadow = new THREE.Color(0x6cae38), forestFloor = new THREE.Color(0x6a4a26), verge = new THREE.Color(0x8a5a28);
  const tmp = new THREE.Color();
  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v), z = pos.getZ(v);
    const r = Math.hypot(x - TCX, z - TCZ);
    const nr = r < 640 ? nearestFull(x, z) : null;
    const h = terrainHeight(x, z, nr);
    pos.setY(v, h); HG[v] = h; DG[v] = nr ? nr.d : 999;
    const d = nr ? nr.d : 999;
    const forest = fbm(x * 0.012 + 40, z * 0.012 + 11);
    tmp.copy(meadow).multiplyScalar(0.85 + 0.3 * vnoise(x * 0.08, z * 0.08));
    if (forest > 0.5) tmp.lerp(forestFloor, smooth(0.5, 0.62, forest) * 0.8);
    tmp.lerp(verge, smooth(HW + 9, HW + 3, d) * 0.7);
    const m = smooth(300, 520, r) + smooth(10, 40, h - 8) * 0.6;
    if (m > 0) {
      const k = vnoise(x * 0.05 + 3, z * 0.05 + 9) * 0.6 + vnoise(x * 0.013, z * 0.013) * 0.4;
      const ac = autumn[Math.min(5, (k * 7.5) | 0) % 6];
      tmp.lerp(ac, clamp(m, 0, 1) * 0.92);
    }
    cols[v * 3] = tmp.r; cols[v * 3 + 1] = tmp.g; cols[v * 3 + 2] = tmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  terrainGeo.computeVertexNormals();
}
const grassTex = TEX.grass; grassTex.repeat.set(TS / 5, TS / 5);
const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ map: grassTex, vertexColors: true, roughness: 0.95 }));
terrain.receiveShadow = true; scene.add(terrain);
function terrainAt(x, z) {
  const fx = clamp((x - TX0) / TSTEP, 0, TSEG - 1.001), fz = clamp((z - TZ0) / TSTEP, 0, TSEG - 1.001);
  const ix = Math.floor(fx), iz = Math.floor(fz), ax = fx - ix, az = fz - iz, W = TSEG + 1;
  const h00 = HG[iz * W + ix], h10 = HG[iz * W + ix + 1], h01 = HG[(iz + 1) * W + ix], h11 = HG[(iz + 1) * W + ix + 1];
  return lerp(lerp(h00, h10, ax), lerp(h01, h11, ax), az);
}
function trackY(i, x, z) {
  const along = (x - TX[i]) * TTx[i] + (z - TZ[i]) * TTz[i];
  const j = along >= 0 ? idxW(i + 1) : idxW(i - 1);
  return lerp(TY[i], TY[j], clamp(Math.abs(along) / SEG, 0, 1)) + 0.1;
}

// ---------------------------------------------------------------- road ribbon
function ribbon(latA, latB, yOff, vScale, filter) {
  const pos = [], uv = [], idx = [];
  let vacc = 0, count = 0;
  for (let k = 0; k <= N; k++) {
    const i = k % N;
    if (k > 0) vacc += SEG;
    const a = typeof latA === 'function' ? latA(i) : latA, b = typeof latB === 'function' ? latB(i) : latB;
    const y = (typeof yOff === 'function' ? yOff(i) : TY[i] + yOff);
    pos.push(TX[i] + TRx[i] * a, y, TZ[i] + TRz[i] * a, TX[i] + TRx[i] * b, y, TZ[i] + TRz[i] * b);
    uv.push(0, vacc / vScale, 1, vacc / vScale);
    if (k > 0 && (!filter || filter(i))) { const o = (k - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    count++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const roadMat = new THREE.MeshStandardMaterial({ map: TEX.dirt, roughness: 0.92, bumpMap: TEX.dirt, bumpScale: 1.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const road = new THREE.Mesh(ribbon(-(HW + 2.6), HW + 2.6, 0.1, 15), roadMat);
road.receiveShadow = true; scene.add(road);
// start line
{
  const g = new THREE.PlaneGeometry(2 * HW + 1, 2.6); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: TEX.checker, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.position.set(TX[0], TY[0] + 0.12, TZ[0]); m.rotation.y = Math.atan2(TTx[0], TTz[0]); m.receiveShadow = true; scene.add(m);
}
// pond water
const water = new THREE.Mesh(
  ribbon((i) => pondLat - pondW(i), (i) => pondLat + pondW(i), (i) => TY[i] - 0.7, 20, (i) => i >= P0 && i <= P1),
  new THREE.MeshStandardMaterial({ color: 0x2a4fa8, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.92 }));
scene.add(water);
// railway beside the pond section
{
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8a8a90, metalness: 0.8, roughness: 0.35 });
  const r1 = ribbon(HW + 6.2, HW + 6.35, 0.32, 10, (i) => i >= P0 - 40 && i <= P1 + 40);
  const r2 = ribbon(HW + 7.6, HW + 7.75, 0.32, 10, (i) => i >= P0 - 40 && i <= P1 + 40);
  scene.add(new THREE.Mesh(r1, railMat), new THREE.Mesh(r2, railMat));
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.18, 0.35), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), 200);
  const o = new THREE.Object3D(); let c = 0;
  for (let i = P0 - 40; i <= P1 + 40 && c < 200; i += 1) {
    const lat = HW + 6.95; o.position.set(TX[i] + TRx[i] * lat, TY[i] + 0.18, TZ[i] + TRz[i] * lat);
    o.rotation.set(0, Math.atan2(TTx[i], TTz[i]), 0); o.updateMatrix(); sl.setMatrixAt(c++, o.matrix);
  }
  sl.count = c; sl.receiveShadow = true; scene.add(sl);
}

// ---------------------------------------------------------------- sky / lights
const SUN = new THREE.Vector3(0.45, 0.62, 0.38).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { sunDir: { value: SUN } },
  vertexShader: 'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
  fragmentShader: `uniform vec3 sunDir; varying vec3 vD;
  void main(){ float h=vD.y; vec3 top=vec3(0.10,0.30,0.78); vec3 hor=vec3(0.66,0.79,0.93);
    vec3 c=mix(hor,top,pow(clamp(h,0.0,1.0),0.55)); if(h<0.0) c=hor*0.92;
    float s=max(dot(normalize(vD),sunDir),0.0); c+=vec3(1.0,0.95,0.82)*(pow(s,900.0)*3.0+pow(s,40.0)*0.35+pow(s,6.0)*0.10);
    gl_FragColor=vec4(c,1.0);} `,
}));
scene.add(sky);
const hemi = new THREE.HemisphereLight(0xbcd6ff, 0x5a4026, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d2, 2.8);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 10; sc.far = 400;
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
// clouds + mist
const cloudMat = new THREE.SpriteMaterial({ map: TEX.cloud, fog: false, transparent: true, depthWrite: false, opacity: 0.9 });
const clouds = [];
for (let i = 0; i < 18; i++) {
  const s = new THREE.Sprite(cloudMat); const a = rr(0, Math.PI * 2), R = rr(900, 1700);
  s.position.set(TCX + Math.cos(a) * R, rr(260, 520), TCZ + Math.sin(a) * R); s.scale.set(rr(380, 720), rr(120, 220), 1);
  scene.add(s); clouds.push(s);
}
const mistMat = new THREE.SpriteMaterial({ map: TEX.cloud, transparent: true, depthWrite: false, opacity: 0.55, color: 0xeef3ff });
for (let i = 0; i < 16; i++) {
  const s = new THREE.Sprite(mistMat); const a = rr(0, Math.PI * 2), R = rr(330, 470);
  const x = TCX + Math.cos(a) * R, z = TCZ + Math.sin(a) * R;
  s.position.set(x, terrainAt(x, z) + rr(8, 25), z); s.scale.set(rr(160, 260), rr(30, 50), 1); scene.add(s);
}

// ---------------------------------------------------------------- geometry helpers
function mergeColored(parts) {
  const pos = [], nor = [], col = [];
  for (const [g0, c] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0; const p = g.attributes.position.array, n = g.attributes.normal.array;
    const cc = new THREE.Color(c);
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) col.push(cc.r, cc.g, cc.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}
function jitter(g, amt, sd) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + amt * (vnoise(x * 1.7 + sd, z * 1.7 + y) - 0.5) * 2;
    p.setXYZ(i, x * k, y * (1 + (k - 1) * 0.6), z * k);
  }
  g.computeVertexNormals(); return g;
}
const exclusions = []; // {x,z,r}
function freeSpot(x, z, minTrack, r = 0) {
  const nr = nearestFull(x, z); if (nr.d < minTrack) return false;
  if (pondW(nr.i) > 0 && Math.abs(nr.lat - pondLat) < pondW(nr.i) + 4) return false;
  if (nr.i >= P0 - 40 && nr.i <= P1 + 40 && nr.lat > HW + 3 && nr.lat < HW + 11) return false;
  for (const e of exclusions) if (Math.hypot(x - e.x, z - e.z) < e.r + r) return false;
  return true;
}
const dummy = new THREE.Object3D();

// ---------------------------------------------------------------- buildings & landmarks
function gableRoof(w, h, len, mat) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
const roofMat = new THREE.MeshStandardMaterial({ map: TEX.roof, roughness: 0.9 });
const timberMat = new THREE.MeshStandardMaterial({ map: TEX.timber, roughness: 0.85 });
const plankMat = new THREE.MeshStandardMaterial({ map: TEX.planks, roughness: 0.9 });
function house(x, z, rot, s = 1, barn = false) {
  const g = new THREE.Group();
  const w = (barn ? 14 : 8) * s, d = (barn ? 22 : 7) * s, h = (barn ? 10 : 5.5) * s;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), barn ? plankMat : timberMat);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  const roof = gableRoof(w + 1.2, (barn ? 6 : 4) * s, d + 1.2, barn ? new THREE.MeshStandardMaterial({ color: 0x3a3238, roughness: 0.8 }) : roofMat);
  roof.position.y = h; g.add(roof);
  if (!barn) { const ch = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, 0.8), new THREE.MeshStandardMaterial({ color: 0x8a5a4a })); ch.position.set(w * 0.2, h + 2.6, d * 0.2); g.add(ch); }
  g.position.set(x, terrainAt(x, z) - 0.2, z); g.rotation.y = rot; scene.add(g);
  exclusions.push({ x, z, r: Math.max(w, d) * 0.75 });
  return g;
}
function placeBeside(f, lat, fn) {
  const i = frac(f); const x = TX[i] + TRx[i] * lat, z = TZ[i] + TRz[i] * lat;
  if (!freeSpot(x, z, Math.abs(lat) * 0.6)) return null;
  return fn(x, z, Math.atan2(TTx[i], TTz[i]), i);
}
placeBeside(0.555, HW + 16, (x, z, r) => house(x, z, r, 1, true));
placeBeside(0.31, -40, (x, z, r) => house(x, z, r + 0.4));
placeBeside(0.33, -62, (x, z, r) => house(x, z, r - 0.3, 0.9));
placeBeside(0.79, 46, (x, z, r) => house(x, z, r + 1.2));
placeBeside(0.81, 70, (x, z, r) => house(x, z, r + 0.2, 1.1));
placeBeside(0.93, 55, (x, z, r) => house(x, z, r + 0.8, 1, true));
placeBeside(0.07, 70, (x, z, r) => house(x, z, r - 0.6));
// cows in the meadow
const cows = [];
{
  const cm = new THREE.MeshStandardMaterial({ map: TEX.cow, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x222222 });
  for (let k = 0; k < 7; k++) {
    const i = frac(0.30 + k * 0.006), lat = -(22 + rnd() * 14);
    const x = TX[i] + TRx[i] * lat, z = TZ[i] + TRz[i] * lat;
    if (!freeSpot(x, z, 18)) continue;
    const g = new THREE.Group();
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 1.9), cm); b.position.y = 1.15; g.add(b);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.7), cm); hd.position.set(0, 1.45, 1.15); g.add(hd);
    for (const [lx, lz] of [[-0.3, 0.7], [0.3, 0.7], [-0.3, -0.7], [0.3, -0.7]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.75, 0.2), dark); l.position.set(lx, 0.37, lz); g.add(l); }
    g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    g.position.set(x, terrainAt(x, z), z); g.rotation.y = rnd() * 6.3; scene.add(g); cows.push({ g, ph: rnd() * 6 });
  }
}
// stone arch viaduct in the valley
{
  const L = 150, H = 26, sh = new THREE.Shape();
  sh.moveTo(-L / 2, 0); sh.lineTo(L / 2, 0); sh.lineTo(L / 2, H); sh.lineTo(-L / 2, H); sh.closePath();
  for (let a = 0; a < 7; a++) {
    const cx = -L / 2 + 12 + a * 21, hp = new THREE.Path();
    hp.moveTo(cx - 7.5, -0.01); hp.lineTo(cx - 7.5, 12); hp.absarc(cx, 12, 7.5, Math.PI, 0, true); hp.lineTo(cx + 7.5, -0.01); hp.closePath();
    sh.holes.push(hp);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: 6, bevelEnabled: false });
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: TEX.rock, color: 0xd8d4cc, roughness: 0.95 }));
  const vx = -330, vz = 330;
  m.position.set(vx, terrainAt(vx, vz) - 6, vz); m.rotation.y = 0.75; m.castShadow = true; scene.add(m);
}
// rocks / cliffs
const rockMat = new THREE.MeshStandardMaterial({ map: TEX.rock, roughness: 0.95, flatShading: true });
for (const [f, lat, s] of [[0.985, -(HW + 12), 9], [0.012, HW + 13, 7], [0.05, -(HW + 14), 10], [0.5, HW + 13, 8], [0.42, -(HW + 13), 7], [0.88, -(HW + 14), 9], [0.2, HW + 15, 8], [0.6, -(HW + 13), 6]]) {
  const i = frac(f), x = TX[i] + TRx[i] * lat, z = TZ[i] + TRz[i] * lat;
  if (!freeSpot(x, z, HW + 6)) continue;
  const g = jitter(new THREE.IcosahedronGeometry(s, 1), 0.5, f * 10); g.scale(1, 1.3, 1);
  const m = new THREE.Mesh(g, rockMat); m.position.set(x, terrainAt(x, z) + s * 0.2, z); m.rotation.y = rnd() * 6;
  m.castShadow = m.receiveShadow = true; scene.add(m); exclusions.push({ x, z, r: s });
}
// fences (wooden rails)
{
  const postG = new THREE.CylinderGeometry(0.16, 0.2, 1.6, 6), railG = new THREE.CylinderGeometry(0.1, 0.1, 1, 6); railG.rotateX(Math.PI / 2);
  const wood = new THREE.MeshStandardMaterial({ map: TEX.bark, color: 0x8a6a4a, roughness: 1 });
  const posts = new THREE.InstancedMesh(postG, wood, 700), rails = new THREE.InstancedMesh(railG, wood, 1400);
  let pc = 0, rc = 0;
  const runs = [[0.50, 0.565, HW + 3.2], [0.30, 0.37, -(HW + 3.2)], [0.74, 0.80, HW + 3.2], [0.08, 0.13, -(HW + 3.2)]];
  for (const [a, b, lat] of runs) {
    let prev = null;
    for (let i = frac(a); i <= frac(b); i += 3) {
      const x = TX[i] + TRx[i] * lat, z = TZ[i] + TRz[i] * lat, y = terrainAt(x, z);
      dummy.position.set(x, y + 0.7, z); dummy.rotation.set(0, 0, (rnd() - 0.5) * 0.1); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      if (pc < 700) posts.setMatrixAt(pc++, dummy.matrix);
      if (prev) {
        for (const hh of [0.55, 1.1]) {
          const mx = (x + prev.x) / 2, mz = (z + prev.z) / 2, my = (y + prev.y) / 2 + hh;
          dummy.position.set(mx, my, mz); dummy.lookAt(x, y + hh, z); dummy.scale.set(1, 1, Math.hypot(x - prev.x, z - prev.z) + 0.3); dummy.updateMatrix();
          if (rc < 1400) rails.setMatrixAt(rc++, dummy.matrix);
        }
      }
      prev = { x, y, z };
    }
  }
  posts.count = pc; rails.count = rc; posts.castShadow = rails.castShadow = true; scene.add(posts, rails);
}

// ---------------------------------------------------------------- vegetation
const conGeo = mergeColored([
  [new THREE.CylinderGeometry(0.25, 0.4, 2.4, 6).translate(0, 1.2, 0), 0x4a3020],
  [jitter(new THREE.ConeGeometry(2.4, 3.8, 8), 0.12, 1).translate(0, 3.4, 0), 0x1f4a22],
  [jitter(new THREE.ConeGeometry(1.9, 3.3, 8), 0.12, 2).translate(0, 5.2, 0), 0x245428],
  [jitter(new THREE.ConeGeometry(1.35, 2.9, 8), 0.12, 3).translate(0, 6.9, 0), 0x2a5c2c],
  [new THREE.ConeGeometry(0.7, 2.0, 7).translate(0, 8.4, 0), 0x30662e],
]);
const decFoliage = (() => {
  const parts = [];
  for (const [x, y, z, r] of [[0, 6.2, 0, 2.7], [1.7, 5.2, 0.7, 2.0], [-1.6, 5.4, -0.6, 2.1], [0.2, 7.6, 0.3, 1.9]]) {
    parts.push([jitter(new THREE.IcosahedronGeometry(r, 1), 0.28, x * 3 + z).translate(x, y, z), 0xffffff]);
  }
  return mergeColored(parts);
})();
const decTrunk = mergeColored([
  [new THREE.CylinderGeometry(0.3, 0.5, 5, 6).translate(0, 2.5, 0), 0x4a3424],
  [new THREE.CylinderGeometry(0.12, 0.2, 2.4, 5).rotateZ(0.8).translate(0.8, 4.2, 0), 0x4a3424],
]);
const NCON = 1100, NDEC = 600;
const conMesh = new THREE.InstancedMesh(conGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), NCON);
const decMesh = new THREE.InstancedMesh(decFoliage, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), NDEC);
const decTrunkMesh = new THREE.InstancedMesh(decTrunk, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), NDEC);
const leafCols = [0xd8641c, 0xe8902a, 0xb83a1c, 0xe8b838, 0x7aa83a, 0xc8501c, 0xf0a030, 0x9a2a18];
const treeSpots = [];
{
  let cc = 0, dc = 0, tries = 0; const col = new THREE.Color();
  while ((cc < NCON || dc < NDEC) && tries < 40000) {
    tries++;
    let x, z;
    if (rnd() < 0.6) { // dense corridor along track
      const i = (rnd() * N) | 0, lat = (rnd() < 0.5 ? -1 : 1) * rr(HW + 10, HW + 55);
      x = TX[i] + TRx[i] * lat; z = TZ[i] + TRz[i] * lat;
    } else { const a = rnd() * 6.283, R = Math.sqrt(rnd()) * 560; x = TCX + Math.cos(a) * R; z = TCZ + Math.sin(a) * R; }
    const forest = fbm(x * 0.012 + 40, z * 0.012 + 11);
    if (forest < 0.42 && rnd() < 0.85) continue;
    if (!freeSpot(x, z, HW + 8.5, 2)) continue;
    const y = terrainAt(x, z);
    const autumnZone = vnoise(x * 0.02, z * 0.02);
    const s = rr(1.0, 2.1);
    dummy.position.set(x, y - 0.3, z); dummy.rotation.set(0, rnd() * 6.3, 0);
    if (autumnZone < 0.55 && cc < NCON) {
      dummy.scale.set(s * rr(0.85, 1.15), s * rr(1, 1.3), s * rr(0.85, 1.15)); dummy.updateMatrix();
      conMesh.setMatrixAt(cc, dummy.matrix); col.setHSL(0.3, 0.2, rr(0.42, 0.58)); conMesh.setColorAt(cc, col.setRGB(rr(0.8, 1.1), rr(0.85, 1.1), rr(0.8, 1))); cc++;
    } else if (dc < NDEC) {
      dummy.scale.set(s * 0.9, s, s * 0.9); dummy.updateMatrix();
      decMesh.setMatrixAt(dc, dummy.matrix); decTrunkMesh.setMatrixAt(dc, dummy.matrix);
      decMesh.setColorAt(dc, col.set(leafCols[(rnd() * leafCols.length) | 0]).multiplyScalar(rr(0.75, 1.05)));
      dc++;
    } else continue;
    treeSpots.push({ x, z });
  }
  conMesh.count = cc; decMesh.count = dc; decTrunkMesh.count = dc;
  for (const m of [conMesh, decMesh, decTrunkMesh]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }
}
// tall grass tufts
{
  const gs = [0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((a) => new THREE.PlaneGeometry(1.6, 1.3).translate(0, 0.62, 0).rotateY(a).toNonIndexed());
  const geo = new THREE.BufferGeometry();
  const p = gs.flatMap((g) => [...g.attributes.position.array]);
  const u = gs.flatMap((g) => [...g.attributes.uv.array]);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(p.length).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  const NG = 3000;
  const tufts = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ map: TEX.blades, alphaTest: 0.45, roughness: 1 }), NG);
  let c = 0; const col = new THREE.Color();
  for (let t = 0; t < 20000 && c < NG; t++) {
    let x, z;
    if (rnd() < 0.65) { const i = (rnd() * N) | 0, lat = (rnd() < 0.5 ? -1 : 1) * rr(HW + 2.6, HW + 16); x = TX[i] + TRx[i] * lat; z = TZ[i] + TRz[i] * lat; }
    else { const a = rnd() * 6.283, R = Math.sqrt(rnd()) * 330; x = TCX + Math.cos(a) * R; z = TCZ + Math.sin(a) * R; }
    if (!freeSpot(x, z, HW + 3.2)) continue;
    dummy.position.set(x, terrainAt(x, z) - 0.05, z); dummy.rotation.set(0, rnd() * 3, 0); const s = rr(0.45, 1.05); dummy.scale.set(s, s * rr(0.8, 1.3), s); dummy.updateMatrix();
    tufts.setMatrixAt(c, dummy.matrix); tufts.setColorAt(c, col.setRGB(rr(0.85, 1.1), rr(0.9, 1.1), rr(0.7, 1))); c++;
  }
  tufts.count = c; tufts.receiveShadow = true; scene.add(tufts);
}

// ---------------------------------------------------------------- start gantry + traffic light + bird
const lights = [];
{
  const i0 = 0, rot = Math.atan2(TTx[i0], TTz[i0]);
  const g = new THREE.Group(); g.position.set(TX[i0], TY[i0], TZ[i0]); g.rotation.y = rot; scene.add(g);
  const wood = new THREE.MeshStandardMaterial({ map: TEX.bark, roughness: 1 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 9, 8), wood); p.position.set(s * (HW + 1.5), 4.5, 0); p.castShadow = true; g.add(p); }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(2 * HW + 4, 1.2, 0.3), new THREE.MeshStandardMaterial({ map: texChecker(24, 3), roughness: 0.7 }));
  bar.position.y = 8.6; bar.castShadow = true; g.add(bar);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.8, 0.8), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 }));
  box.position.set(0, 6.4, 0); g.add(box);
  const cs = [0xff2010, 0xffa010, 0x20ff40];
  for (let k = 0; k < 3; k++) {
    const m = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: cs[k], emissiveIntensity: 0.05 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 8), m); l.position.set(0, 7.3 - k * 0.85, -0.42); g.add(l); lights.push(m);
  }
}
const bird = new THREE.Group();
{
  const m = new THREE.MeshStandardMaterial({ color: 0x2a3ab0, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), m); body.scale.set(1, 0.8, 1.8); bird.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8), m); head.position.set(0, 0.3, 1.1); bird.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 6), new THREE.MeshStandardMaterial({ color: 0xf0a020 })); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.25, 1.6); bird.add(beak);
  const wg = new THREE.BoxGeometry(3.2, 0.06, 1.1); wg.translate(1.6, 0, 0);
  bird.wl = new THREE.Mesh(wg, m); bird.wr = new THREE.Mesh(wg, m); bird.wr.rotation.y = Math.PI;
  bird.add(bird.wl, bird.wr); bird.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(bird);
}

// ---------------------------------------------------------------- kart model
function makeKart(c1, c2, helmet, plate) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const m1 = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.35, metalness: 0.35 });
  const m2 = new THREE.MeshStandardMaterial({ color: c2, roughness: 0.4, metalness: 0.2 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.6 });
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; body.add(m); return m; };
  add(new THREE.BoxGeometry(1.25, 0.32, 2.3), m1, 0, 0.42, 0);
  add(new THREE.BoxGeometry(0.95, 0.26, 0.8), m2, 0, 0.42, 1.35, 0.15);
  add(new THREE.BoxGeometry(1.7, 0.22, 0.5), m1, 0, 0.36, 1.75);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.35, 0.3, 1.4), m2, s * 0.75, 0.45, -0.1);
    add(new THREE.BoxGeometry(1.0, 0.05, 0.45), m1, s * 1.05, 0.75, -0.55, 0, s * 0.3, s * 0.35);
  }
  add(new THREE.BoxGeometry(2.0, 0.08, 0.5), m1, 0, 1.05, -1.1);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.08, 0.5, 0.2), dark, s * 0.5, 0.8, -1.05);
  add(new THREE.CylinderGeometry(0.33, 0.38, 0.6, 10), new THREE.MeshStandardMaterial({ color: helmet, roughness: 0.6 }), 0, 0.85, -0.25);
  add(new THREE.SphereGeometry(0.34, 16, 12), new THREE.MeshStandardMaterial({ color: helmet, roughness: 0.25, metalness: 0.2 }), 0, 1.38, -0.2);
  add(new THREE.BoxGeometry(0.5, 0.16, 0.1), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, roughness: 0.1, metalness: 0.6 }), 0, 1.4, 0.12);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.08, 0.1, 0.4, 8), dark, s * 0.32, 0.55, -1.25, Math.PI / 2);
  const tl = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1010, emissiveIntensity: 1.2 });
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.22, 0.1, 0.05), tl, s * 0.45, 0.45, -1.16);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshBasicMaterial({ map: texPlate(plate) }));
  pl.position.set(0, 0.42, -1.17); pl.rotation.y = Math.PI; body.add(pl);
  const wheels = [], steer = [];
  const tyre = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.9 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xd8d8e0, metalness: 0.7, roughness: 0.3 });
  for (const [x, z, r, w] of [[-0.82, 0.85, 0.32, 0.3], [0.82, 0.85, 0.32, 0.3], [-0.88, -0.8, 0.4, 0.42], [0.88, -0.8, 0.4, 0.42]]) {
    const piv = new THREE.Group(); piv.position.set(x, r, z); root.add(piv);
    const wg = new THREE.Group(); piv.add(wg);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 16), tyre); t.rotation.z = Math.PI / 2; t.castShadow = true; wg.add(t);
    const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 8), rim); h.rotation.z = Math.PI / 2; wg.add(h);
    wheels.push(wg); if (z > 0) steer.push(piv);
  }
  return { root, body, wheels, steer };
}

// ---------------------------------------------------------------- particles
class Particles {
  constructor(max, size) {
    this.max = max; this.i = 0;
    this.pos = new Float32Array(max * 3).fill(-9999); this.col = new Float32Array(max * 3); this.base = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.ml = new Float32Array(max).fill(1); this.g = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: TEX.dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.pts.frustumCulled = false; scene.add(this.pts);
  }
  emit(x, y, z, vx, vy, vz, r, g, b, life, grav = 6) {
    const i = this.i; this.i = (i + 1) % this.max; const k = i * 3;
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z; this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz;
    this.base[k] = r; this.base[k + 1] = g; this.base[k + 2] = b; this.life[i] = life; this.ml[i] = life; this.g[i] = grav;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const k = i * 3;
      if (this.life[i] > 0) {
        this.life[i] -= dt; this.vel[k + 1] -= this.g[i] * dt;
        this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
        const f = Math.max(0, this.life[i] / this.ml[i]);
        this.col[k] = this.base[k] * f; this.col[k + 1] = this.base[k + 1] * f; this.col[k + 2] = this.base[k + 2] * f;
      } else if (this.pos[k + 1] > -9000) { this.pos[k + 1] = -9999; this.col[k] = this.col[k + 1] = this.col[k + 2] = 0; }
    }
    this.pts.geometry.attributes.position.needsUpdate = true; this.pts.geometry.attributes.color.needsUpdate = true;
  }
}
const dust = new Particles(1800, 0.32), sparks = new Particles(900, 0.42), flames = new Particles(500, 0.7);
// falling leaves
const NLEAF = 220;
const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 0.2), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 }), NLEAF);
const leafState = [];
{ const col = new THREE.Color(); for (let i = 0; i < NLEAF; i++) { leafState.push({ x: 0, y: -999, z: 0, ph: rnd() * 6, sp: rr(0.8, 1.8) }); leaves.setColorAt(i, col.set(leafCols[i % leafCols.length])); } }
leaves.frustumCulled = false; scene.add(leaves);

// ---------------------------------------------------------------- audio
const Audio = {
  ctx: null, master: null, eng: null, engGain: null, skidGain: null, musicOn: true, musicGain: null, nextNote: 0, step: 0,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC(); this.master = c.createGain(); this.master.gain.value = 0.6; this.master.connect(c.destination);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    this.engGain = c.createGain(); this.engGain.gain.value = 0.0;
    this.eng = c.createOscillator(); this.eng.type = 'sawtooth'; this.eng2 = c.createOscillator(); this.eng2.type = 'square';
    this.eng.connect(lp); this.eng2.connect(lp); lp.connect(this.engGain); this.engGain.connect(this.master); this.eng.start(); this.eng2.start(); this.engLP = lp;
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.2;
    this.skidGain = c.createGain(); this.skidGain.gain.value = 0; ns.connect(bp); bp.connect(this.skidGain); this.skidGain.connect(this.master); ns.start();
    this.musicGain = c.createGain(); this.musicGain.gain.value = this.musicOn ? 0.11 : 0; this.musicGain.connect(this.master);
    this.nextNote = c.currentTime + 0.1;
  },
  tone(f, dur, type = 'square', vol = 0.2, slide = 0, when = 0, dest = null) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest || this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, freq, vol = 0.3) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(80, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.05);
  },
  update(speed, drifting, playing) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    const s = Math.abs(speed); const gear = (s % 12) / 12;
    const f = 55 + s * 3.2 + gear * 40;
    this.eng.frequency.setTargetAtTime(f, t, 0.05); this.eng2.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.engLP.frequency.setTargetAtTime(500 + s * 40, t, 0.1);
    this.engGain.gain.setTargetAtTime(playing ? 0.07 + s * 0.003 : 0.0, t, 0.1);
    this.skidGain.gain.setTargetAtTime(drifting && playing ? 0.06 : 0, t, 0.05);
    // procedural folk-ish music
    const notes = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]];
    while (this.nextNote < t + 0.25) {
      const bar = Math.floor(this.step / 8) % 4, n = notes[bar], st = this.step % 8;
      const midi = n[[0, 1, 2, 3, 2, 1, 3, 2][st]] + 12;
      if (this.musicOn) {
        const when = this.nextNote - t;
        this.tone(440 * Math.pow(2, (midi - 69) / 12), 0.22, 'triangle', 0.5, 0, Math.max(0, when), this.musicGain);
        if (st % 4 === 0) this.tone(440 * Math.pow(2, (n[0] - 12 - 69) / 12), 0.45, 'sine', 0.8, 0, Math.max(0, when), this.musicGain);
      }
      this.nextNote += 0.18; this.step++;
    }
  },
  toggleMusic() { this.musicOn = !this.musicOn; if (this.musicGain) this.musicGain.gain.value = this.musicOn ? 0.11 : 0; },
};

// ---------------------------------------------------------------- karts & race state
const LAPS = 3;
const RACERS = [
  { name: 'Lumi', c1: 0x3a2ad0, c2: 0x8a3ae0, helmet: 0xd070e0, plate: 'LUMI', face: '#8a4ae0', player: true },
  { name: 'Fenn', c1: 0xe06a10, c2: 0xffb020, helmet: 0xffe0a0, plate: 'FENN', face: '#e07a20', skill: 0.93 },
  { name: 'Moss', c1: 0x2a9a3a, c2: 0xa0e040, helmet: 0x3a6a2a, plate: 'MOSS', face: '#3aa040', skill: 0.9 },
  { name: 'Rook', c1: 0xc02030, c2: 0x303040, helmet: 0xf0f0f0, plate: 'ROOK', face: '#d03040', skill: 0.95 },
];
const GRID = [[-5, 2.6], [-5, -2.6], [-13, 2.6], [-13, -2.6]];
const karts = RACERS.map((r, n) => {
  const m = makeKart(r.c1, r.c2, r.helmet, r.plate); scene.add(m.root);
  return { ...r, model: m, pos: new THREE.Vector3(), yaw: 0, speed: 0, vy: 0, air: false, idx: 0, lat: 0, raceDist: 0, lap: 1,
    finished: false, finishTime: 0, nitro: 0, item: null, boost: 0, spin: 0, drift: 0, driftT: 0, slip: 0, lapStart: 0, lapTimes: [],
    nitroOn: false, wrongT: 0, aiLane: rr(-3, 3), aiItemT: 0, grid: n, up: new THREE.Vector3(0, 1, 0), spinVis: 0, hopVis: 0, lastBump: 0 };
});
const player = karts[0];

// pickups
const pickups = [];
const boxGeo = new THREE.BoxGeometry(1.1, 1.1, 1.1);
const boxMat = new THREE.MeshStandardMaterial({ map: TEX.item, emissive: 0x30ff60, emissiveIntensity: 0.35, roughness: 0.4 });
const nitroGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.9, 12);
const nitroMat = new THREE.MeshStandardMaterial({ color: 0x1a3ae0, emissive: 0x1030ff, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 });
const bananaGeo = new THREE.TorusGeometry(0.36, 0.11, 8, 16, Math.PI * 1.1);
const bananaMat = new THREE.MeshStandardMaterial({ color: 0xffd020, roughness: 0.5, emissive: 0x403000 });
const glowMat = new THREE.SpriteMaterial({ map: TEX.dot, color: 0x60ff80, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
function addPickup(type, i, lat, big = false) {
  const x = TX[i] + TRx[i] * lat, z = TZ[i] + TRz[i] * lat, y = TY[i] + 0.1;
  let mesh;
  if (type === 'box') { mesh = new THREE.Mesh(boxGeo, boxMat); const gl = new THREE.Sprite(glowMat); gl.scale.set(3, 3, 1); mesh.add(gl); }
  else if (type === 'nitro') { mesh = new THREE.Group(); const c = new THREE.Mesh(nitroGeo, nitroMat); mesh.add(c); const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0xdddddd, metalness: 0.8 })); cap.position.y = 0.55; mesh.add(cap); if (big) mesh.scale.setScalar(1.5); }
  else { mesh = new THREE.Mesh(bananaGeo, bananaMat); mesh.rotation.x = Math.PI / 2; }
  mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  mesh.position.set(x, y + (type === 'banana' ? 0.18 : 0.9), z); scene.add(mesh);
  const p = { type, mesh, x, y, z, active: true, respawn: 0, big, temp: false, ph: rnd() * 6 };
  pickups.push(p); return p;
}
for (const f of [0.1, 0.36, 0.6, 0.85]) for (const lat of [-4.5, -1.5, 1.5, 4.5]) addPickup('box', frac(f), lat);
for (const [f, lat, big] of [[0.05, 2, false], [0.18, -3, false], [0.18, 3, false], [0.27, 0, true], [0.45, -2, false], [0.5, 4, false], [0.68, 0, true], [0.77, -3, false], [0.94, 2, false], [0.94, -2, false]]) addPickup('nitro', frac(f), lat, big);
for (const [f, lat] of [[0.24, -2], [0.41, 3], [0.55, 0], [0.72, -4], [0.9, 1]]) addPickup('banana', frac(f), lat);

const rockets = [];
const rocketGeo = new THREE.ConeGeometry(0.25, 1.1, 10); rocketGeo.rotateX(Math.PI / 2);
const rocketMat = new THREE.MeshStandardMaterial({ color: 0xd02020, metalness: 0.5, roughness: 0.3, emissive: 0x400000 });

const G = { state: 'countdown', t: 0, raceTime: 0, paused: false, lookBack: false, msgT: 0, resultsShown: false, rankOrder: karts.slice(), camInit: false, finishT: 0 };
const keys = {};
function resetRace() {
  G.state = 'countdown'; G.t = 0; G.raceTime = 0; G.earlyGas = false; G.resultsShown = false; G.camInit = false; G.finishT = 0;
  $('results').style.display = 'none';
  karts.forEach((k, n) => {
    const [o, lat] = GRID[n]; const i = idxW(o);
    k.idx = i; k.lat = lat; k.pos.set(TX[i] + TRx[i] * lat, TY[i] + 0.1, TZ[i] + TRz[i] * lat); k.yaw = Math.atan2(TTx[i], TTz[i]);
    k.speed = 0; k.vy = 0; k.air = false; k.raceDist = o - (n === 0 ? 0 : 0.01 * n); k.lap = 1; k.finished = false; k.finishTime = 0;
    k.nitro = n === 0 ? 0.25 : 0.25; k.item = null; k.boost = 0; k.spin = 0; k.drift = 0; k.driftT = 0; k.slip = 0; k.lapStart = 0; k.lapTimes = []; k.wrongT = 0;
    k.aiItemT = 0; k.spinVis = 0;
  });
  for (const p of pickups) { if (p.temp) { scene.remove(p.mesh); p.dead = true; } else { p.active = true; p.mesh.visible = true; } }
  for (let i = pickups.length - 1; i >= 0; i--) if (pickups[i].dead) pickups.splice(i, 1);
  for (const r of rockets) scene.remove(r.mesh); rockets.length = 0;
  $('music').style.opacity = 1;
  showItem(null);
}

// ---------------------------------------------------------------- HUD
const itemNames = { banana: 'Banane', rocket: 'Rakete', zipper: 'Turbo' };
function showItem(it) {
  const c = $('itemCv'), g = c.getContext('2d'); g.clearRect(0, 0, 120, 120);
  $('itemLbl').textContent = it ? itemNames[it] + ' [E]' : '';
  $('itemBox').style.opacity = it ? 1 : 0.45;
  if (!it) return;
  g.save(); g.translate(60, 60);
  if (it === 'banana') {
    g.strokeStyle = '#ffd820'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.arc(-8, -14, 40, 0.35, 2.4); g.stroke();
    g.strokeStyle = '#6a4a10'; g.lineWidth = 5; g.beginPath(); g.arc(-8, -14, 40, 0.3, 0.42); g.stroke();
  } else if (it === 'rocket') {
    g.rotate(-0.7); g.fillStyle = '#d82020'; g.beginPath(); g.moveTo(0, -46); g.lineTo(14, -18); g.lineTo(14, 26); g.lineTo(-14, 26); g.lineTo(-14, -18); g.closePath(); g.fill();
    g.fillStyle = '#eee'; g.fillRect(-14, 0, 28, 8); g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(-10, 26); g.lineTo(0, 48); g.lineTo(10, 26); g.fill();
  } else {
    g.fillStyle = '#ff9a10'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-30, 26 - k * 24); g.lineTo(0, -4 - k * 24); g.lineTo(30, 26 - k * 24); g.lineTo(30, 38 - k * 24); g.lineTo(0, 8 - k * 24); g.lineTo(-30, 38 - k * 24); g.closePath(); g.fill(); }
  }
  g.restore();
}
{ // lap flag
  const g = $('flag').getContext('2d'); g.fillStyle = '#ddd'; g.fillRect(4, 2, 4, 48);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(8 + i * 8, 4 + j * 8, 8, 8); }
}
const mm = { cv: $('minimap'), g: $('minimap').getContext('2d') };
{
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < N; i++) { x0 = Math.min(x0, TX[i]); x1 = Math.max(x1, TX[i]); z0 = Math.min(z0, TZ[i]); z1 = Math.max(z1, TZ[i]); }
  const s = Math.min(560 / (x1 - x0), 460 / (z1 - z0));
  mm.map = (x, z) => [20 + (x - x0) * s, 20 + (z - z0) * s];
  const [c, g] = cvs(600, 500);
  g.lineJoin = 'round';
  for (const [w, col] of [[9, 'rgba(0,0,0,.45)'], [3.2, '#f4f4f4']]) {
    g.strokeStyle = col; g.lineWidth = w; g.beginPath();
    for (let i = 0; i <= N; i += 3) { const [x, y] = mm.map(TX[i % N], TZ[i % N]); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.stroke();
  }
  const [sx, sy] = mm.map(TX[0], TZ[0]); g.fillStyle = '#fff'; g.fillRect(sx - 9, sy - 2, 18, 4);
  mm.bg = c;
}
function drawMinimap() {
  const g = mm.g; g.clearRect(0, 0, 600, 500); g.drawImage(mm.bg, 0, 0);
  for (let n = karts.length - 1; n >= 0; n--) {
    const k = karts[n], [x, y] = mm.map(k.pos.x, k.pos.z);
    g.fillStyle = k.face; g.strokeStyle = k.player ? '#fff' : '#111'; g.lineWidth = k.player ? 4 : 2;
    g.beginPath(); g.arc(x, y, k.player ? 11 : 8, 0, 7); g.fill(); g.stroke();
  }
}
const gauge = $('gauge').getContext('2d');
function drawGauge(speedFrac, rank, nitro, nitroOn) {
  const g = gauge; g.clearRect(0, 0, 520, 520);
  const cx = 290, cy = 290, R0 = 115, R1 = 205, a0 = (125 * Math.PI) / 180, a1 = (318 * Math.PI) / 180, SEGS = 13;
  g.fillStyle = 'rgba(10,10,20,.35)'; g.beginPath(); g.arc(cx, cy, R1 + 6, a0 - 0.05, a1 + 0.05); g.arc(cx, cy, R0 - 6, a1 + 0.05, a0 - 0.05, true); g.closePath(); g.fill();
  const lit = speedFrac * SEGS;
  for (let s = 0; s < SEGS; s++) {
    const t0 = a0 + ((a1 - a0) * s) / SEGS + 0.025, t1 = a0 + ((a1 - a0) * (s + 1)) / SEGS - 0.025;
    const f = s / (SEGS - 1);
    const on = clamp(lit - s, 0, 1);
    const ro = R0 + (R1 - R0) * (0.55 + 0.45 * f);
    g.fillStyle = on > 0 ? `hsl(${58 - f * 56},100%,${50 + on * 4}%)` : 'rgba(60,60,70,.35)';
    g.globalAlpha = on > 0 ? 0.35 + 0.65 * on : 1;
    g.beginPath(); g.arc(cx, cy, ro, t0, t1); g.arc(cx, cy, R0, t1, t0, true); g.closePath(); g.fill();
  }
  g.globalAlpha = 1;
  // nitro meter (blue arc at the bottom)
  const n0 = (100 * Math.PI) / 180, n1 = (10 * Math.PI) / 180;
  g.fillStyle = 'rgba(30,40,70,.45)'; g.beginPath(); g.arc(cx, cy, R0 - 8, n0, n1, true); g.arc(cx, cy, R0 - 38, n1, n0); g.closePath(); g.fill();
  if (nitro > 0.001) {
    const ne = n0 - (n0 - n1) * nitro;
    g.fillStyle = nitroOn ? '#8ad8ff' : '#2a90e8'; g.beginPath(); g.arc(cx, cy, R0 - 10, n0, ne, true); g.arc(cx, cy, R0 - 36, ne, n0); g.closePath(); g.fill();
  }
  g.font = '900 86px "Segoe UI",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#111'; g.strokeText(String(rank), cx, cy + 4); g.fillStyle = '#fff'; g.fillText(String(rank), cx, cy + 4);
}
const arrowG = $('arrow').getContext('2d');
function drawArrow(angle) {
  const g = arrowG; g.clearRect(0, 0, 200, 140); g.save(); g.translate(100, 76); g.rotate(clamp(angle, -1.3, 1.3));
  const gr = g.createLinearGradient(0, -55, 0, 40); gr.addColorStop(0, '#ff3a10'); gr.addColorStop(0.5, '#ff9a10'); gr.addColorStop(1, '#ffe030');
  g.fillStyle = gr; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, -58); g.lineTo(52, 38); g.lineTo(0, 14); g.lineTo(-52, 38); g.closePath(); g.fill(); g.stroke();
  g.restore();
}
function fmt(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60), ms = Math.floor((t * 1000) % 1000); return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`; }
function msg(text, dur = 1.6) { const m = $('msg'); m.textContent = text; m.style.opacity = 1; G.msgT = dur; }
function updateRacerList() {
  const el = $('racers');
  el.innerHTML = G.rankOrder.map((k, n) => {
    const gap = k.finished ? fmt(k.finishTime) : n === 0 ? '' : '+' + Math.max(0, (G.rankOrder[0].raceDist - k.raceDist) * SEG / 25).toFixed(1) + 's';
    return `<div class="racer outline${k.player ? ' me' : ''}"><div class="face" style="background:${k.face}">${k.name[0]}</div><span>${n + 1}. ${k.name}</span><span class="gap">${gap}</span></div>`;
  }).join('');
}

// ---------------------------------------------------------------- input
const CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight', 'KeyE', 'ControlLeft', 'ControlRight', 'KeyR', 'KeyC', 'KeyP', 'KeyM', 'Escape', 'Enter'];
addEventListener('keydown', (e) => {
  if (CODES.includes(e.code)) e.preventDefault();
  Audio.init();
  if (e.repeat) { keys[e.code] = true; return; }
  keys[e.code] = true;
  if (e.code === 'KeyP' || e.code === 'Escape') { if (G.state !== 'finished') { G.paused = !G.paused; $('pause').style.display = G.paused ? 'block' : 'none'; } }
  if (e.code === 'KeyM') { Audio.toggleMusic(); msg(Audio.musicOn ? 'Musik an' : 'Musik aus', 1); }
  if (G.paused) return;
  if (e.code === 'KeyR') { if (G.state === 'finished' || player.finished) resetRace(); else if (G.state === 'race') rescue(player); }
  if (e.code === 'Enter' && G.resultsShown) resetRace();
  if ((e.code === 'KeyE' || e.code === 'ControlLeft' || e.code === 'ControlRight') && G.state === 'race' && !player.finished) useItem(player);
  if (e.code === 'Space' && G.state === 'race' && !player.finished) hop(player, steerInput());
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Space') endDrift(player);
});
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const steerInput = () => (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);

// ---------------------------------------------------------------- gameplay
function groundAt(k, x, z) {
  if (Math.abs(k.lat) < HW + 3) return trackY(k.idx, x, z);
  return terrainAt(x, z);
}
function hop(k, steer) {
  if (k.air || k.spin > 0) return;
  k.vy = 3.6; k.air = true; k.hopVis = 1;
  if (Math.abs(steer) > 0.25 && k.speed > 9) { k.drift = Math.sign(steer); k.driftT = 0; }
  if (k.player) Audio.tone(300, 0.12, 'sine', 0.15, 200);
}
function endDrift(k) {
  if (!k.drift) return;
  if (k.driftT > 0.9) {
    const lvl = k.driftT > 2.0 ? 2 : 1; k.boost = Math.max(k.boost, lvl === 2 ? 1.4 : 0.8);
    if (k.player) { Audio.noise(0.6, 3000, 0.25); Audio.tone(500, 0.3, 'sawtooth', 0.08, 400); }
  }
  k.drift = 0; k.driftT = 0;
}
function rescue(k) {
  const i = k.idx; k.lat = 0; k.pos.set(TX[i], TY[i] + 2.5, TZ[i]); k.yaw = Math.atan2(TTx[i], TTz[i]);
  k.speed = 0; k.vy = 0; k.air = true; k.drift = 0; k.spin = 0;
  if (k.player) { Audio.tone(900, 0.4, 'sine', 0.15, -600); msg('Rettung!', 1); }
}
function spinOut(k, strength = 1) {
  if (k.spin > 0) return; k.spin = 1.1 * strength; k.speed *= 0.35; k.drift = 0;
  if (k.player) { Audio.noise(0.5, 1200, 0.35); Audio.tone(200, 0.5, 'square', 0.1, -150); }
}
function giveItem(k) {
  const r = rnd(); k.item = r < 0.38 ? 'banana' : r < 0.7 ? 'zipper' : 'rocket';
  if (k.player) { showItem(k.item); Audio.tone(660, 0.08, 'square', 0.12); Audio.tone(990, 0.12, 'square', 0.12, 0, 0.08); }
  k.aiItemT = rr(1, 4);
}
function useItem(k) {
  if (!k.item) return;
  const fx = Math.sin(k.yaw), fz = Math.cos(k.yaw);
  if (k.item === 'banana') {
    const x = k.pos.x - fx * 2.4, z = k.pos.z - fz * 2.4; const i = nearestLocal(x, z, k.idx);
    const lat = (x - TX[i]) * TRx[i] + (z - TZ[i]) * TRz[i];
    const p = addPickup('banana', i, clamp(lat, -HW - 2, HW + 2)); p.temp = true; p.owner = k; p.grace = 0.6;
    if (k.player) Audio.tone(300, 0.15, 'triangle', 0.15, -100);
  } else if (k.item === 'zipper') {
    k.boost = Math.max(k.boost, 1.8); k.speed = Math.max(k.speed, 30);
    if (k.player) { Audio.noise(0.8, 4000, 0.3); msg('Turbo!', 0.8); }
  } else if (k.item === 'rocket') {
    const m = new THREE.Mesh(rocketGeo, rocketMat); m.castShadow = true; scene.add(m);
    let target = null, best = 1e9;
    for (const o of karts) { if (o === k) continue; const d = o.raceDist - k.raceDist; if (d > 0 && d < 120 && d < best) { best = d; target = o; } }
    rockets.push({ mesh: m, owner: k, target, idx: k.idx, lat: k.lat, pos: k.pos.clone().add(new THREE.Vector3(fx * 2, 0.6, fz * 2)), life: 4, speed: Math.max(40, k.speed + 18) });
    if (k.player) Audio.noise(0.7, 2500, 0.3);
  }
  k.item = null; if (k.player) showItem(null);
}
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _q = new THREE.Quaternion(), _qs = new THREE.Quaternion();
const YAX = new THREE.Vector3(0, 1, 0);
function aiInput(k) {
  const sp = Math.abs(k.speed);
  const look = Math.round(7 + sp * 0.55);
  const ti = idxW(k.idx + look);
  const lane = clamp(k.aiLane, -HW + 1.5, HW - 1.5);
  const tx = TX[ti] + TRx[ti] * lane, tz = TZ[ti] + TRz[ti] * lane;
  const des = Math.atan2(tx - k.pos.x, tz - k.pos.z);
  const diff = wrapA(des - k.yaw);
  let curv = 0; for (let j = 0; j < 40; j += 8) curv = Math.max(curv, TCurv[idxW(k.idx + j + 4)]);
  let skill = k.skill || 0.95;
  if (!k.player) { const gap = k.raceDist - player.raceDist; if (gap > 60) skill *= 0.92; else if (gap < -60) skill *= 1.07; }
  const target = 27 * skill * (1 - Math.min(0.5, curv * 0.55));
  return { throttle: sp < target ? 1 : sp > target + 3 ? -0.5 : 0, steer: clamp(diff * 2.6, -1, 1), nitro: k.nitro > 0.3 && curv < 0.2 && rnd() < 0.5 };
}
function physics(k, inp, dt) {
  let { throttle, steer } = inp;
  if (k.spin > 0) { throttle = 0; steer = 0; k.spin -= dt; k.spinVis += dt * 14; }
  else k.spinVis = 0;
  const onRoad = Math.abs(k.lat) < HW + 0.8;
  k.nitroOn = !!inp.nitro && k.nitro > 0 && k.spin <= 0 && throttle >= 0;
  if (k.nitroOn) k.nitro = Math.max(0, k.nitro - dt * 0.28);
  let maxS = onRoad ? 27 : 13;
  if (k.boost > 0) { maxS += 11; k.boost -= dt; }
  if (k.nitroOn) maxS += 8;
  const sp = Math.abs(k.speed);
  if (throttle > 0) {
    if (k.speed < 0) k.speed += 40 * dt;
    else if (k.speed < maxS) k.speed += (17 * (1 - 0.5 * k.speed / maxS) + (k.boost > 0 || k.nitroOn ? 22 : 0)) * throttle * dt;
  } else if (throttle < 0) {
    if (k.speed > 0) k.speed -= 36 * dt * -throttle; else k.speed = Math.max(-9, k.speed - 12 * dt);
  } else k.speed -= Math.sign(k.speed) * Math.min(Math.abs(k.speed), 5 * dt);
  if (k.speed > maxS) k.speed -= (k.speed - maxS) * (onRoad ? 1.2 : 2.2) * dt;
  // steering
  const steerF = Math.min(1, sp / 5) * (1 - 0.3 * Math.min(1, sp / 32));
  let yawRate = steer * 2.0 * steerF * (k.speed >= 0 ? 1 : -1);
  if (k.drift) {
    if (sp < 7 || k.spin > 0) { k.drift = 0; k.driftT = 0; }
    else { yawRate = k.drift * (1.25 + 0.95 * steer * k.drift) * steerF; if (!k.air) k.driftT += dt; }
  }
  k.slip = lerp(k.slip, k.drift ? k.drift * 0.38 : 0, Math.min(1, dt * 6));
  if (k.air) yawRate *= 0.6;
  k.yaw += yawRate * dt;
  const md = k.yaw - k.slip;
  k.pos.x += Math.sin(md) * k.speed * dt; k.pos.z += Math.cos(md) * k.speed * dt;
  // track tracking
  const ni = nearestLocal(k.pos.x, k.pos.z, k.idx);
  let d = ni - k.idx; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
  k.raceDist += d; k.idx = ni;
  k.lat = (k.pos.x - TX[ni]) * TRx[ni] + (k.pos.z - TZ[ni]) * TRz[ni];
  // barrier
  const lim = HW + 5;
  if (Math.abs(k.lat) > lim) {
    const over = Math.abs(k.lat) - lim, s = Math.sign(k.lat);
    k.pos.x -= TRx[ni] * over * s; k.pos.z -= TRz[ni] * over * s; k.lat = s * lim;
    if (k.speed > 8) { k.speed *= 0.75; if (k.player && G.t - k.lastBump > 0.4) { Audio.noise(0.25, 600, 0.3); k.lastBump = G.t; } }
  }
  // vertical
  const gy = groundAt(k, k.pos.x, k.pos.z);
  if (k.air) {
    k.vy -= 26 * dt; k.pos.y += k.vy * dt;
    if (k.pos.y <= gy) { k.pos.y = gy; k.vy = 0; k.air = false; }
  } else {
    if (gy < k.pos.y - 0.6 && sp > 18) { k.air = true; k.vy = 0; } else k.pos.y = gy;
  }
  // wrong way
  const fwdDot = Math.sin(k.yaw) * TTx[ni] + Math.cos(k.yaw) * TTz[ni];
  if (fwdDot < -0.25 && k.speed > 2) k.wrongT += dt; else k.wrongT = 0;
}
function updateKartVisual(k, dt) {
  const m = k.model;
  const f = 1.1, sx = Math.sin(k.yaw), cz = Math.cos(k.yaw);
  if (!k.air) {
    const hF = groundAt(k, k.pos.x + sx * f, k.pos.z + cz * f), hB = groundAt(k, k.pos.x - sx * f, k.pos.z - cz * f);
    const hL = groundAt(k, k.pos.x + cz * 0.8, k.pos.z - sx * 0.8), hR = groundAt(k, k.pos.x - cz * 0.8, k.pos.z + sx * 0.8);
    _v.set(-(hF - hB) / (2 * f) * sx - (hL - hR) / 1.6 * cz, 1, -(hF - hB) / (2 * f) * cz + (hL - hR) / 1.6 * sx).normalize();
    k.up.lerp(_v, Math.min(1, dt * 10)).normalize();
  } else k.up.lerp(YAX, Math.min(1, dt * 3)).normalize();
  _z.set(sx, 0, cz); _x.crossVectors(k.up, _z).normalize(); _z.crossVectors(_x, k.up).normalize();
  _m.makeBasis(_x, k.up, _z); m.root.quaternion.setFromRotationMatrix(_m);
  m.root.position.copy(k.pos);
  m.body.rotation.y = k.spinVis + k.slip * 0.6;
  m.body.rotation.z = lerp(m.body.rotation.z, -(k.drift ? k.drift * 0.08 : 0) - inputSteerVis(k) * 0.04, Math.min(1, dt * 8));
  k.hopVis = Math.max(0, k.hopVis - dt * 3);
  for (const w of m.wheels) w.rotation.x += (k.speed * dt) / 0.36;
  for (const p of m.steer) p.rotation.y = lerp(p.rotation.y, inputSteerVis(k) * 0.4, Math.min(1, dt * 10));
}
function inputSteerVis(k) { return k._steer || 0; }
function emitEffects(k, dt) {
  const sp = Math.abs(k.speed);
  const sx = Math.sin(k.yaw), cz = Math.cos(k.yaw);
  const onRoad = Math.abs(k.lat) < HW + 0.8;
  const near = k.pos.distanceToSquared(camera.position) < 90 * 90;
  if (!near || k.air) return;
  for (const s of [-1, 1]) {
    const wx = k.pos.x - sx * 0.9 + cz * 0.88 * s, wz = k.pos.z - cz * 0.9 - sx * 0.88 * s, wy = k.pos.y + 0.1;
    const rate = sp > 3 ? (k.player ? 1 : 0.4) * Math.min(3, sp / 9) : 0;
    for (let e = 0; e < rate; e++) {
      if (rnd() > rate - e) break;
      if (onRoad) dust.emit(wx + rr(-0.2, 0.2), wy, wz + rr(-0.2, 0.2), -sx * sp * 0.15 + rr(-0.8, 0.8), rr(0.5, 2.2), -cz * sp * 0.15 + rr(-0.8, 0.8), 1.0, rr(0.65, 0.85), 0.25, rr(0.4, 0.9), 5);
      else dust.emit(wx, wy, wz, rr(-1, 1), rr(1, 3), rr(-1, 1), 0.35, 0.7, 0.15, 0.5, 8);
    }
    if (k.drift && k.driftT > 0.2) {
      const lvl = k.driftT > 2.0 ? 2 : k.driftT > 0.9 ? 1 : 0;
      const c = [[1, 0.9, 0.3], [1, 0.5, 0.1], [1, 0.15, 0.1]][lvl];
      for (let e = 0; e < 2; e++) sparks.emit(wx, wy + 0.1, wz, rr(-2.5, 2.5) - sx * 2, rr(1.5, 4), rr(-2.5, 2.5) - cz * 2, c[0], c[1], c[2], rr(0.2, 0.4), 12);
    }
  }
  if (k.nitroOn || k.boost > 0) {
    for (const s of [-1, 1]) {
      const ex = k.pos.x - sx * 1.45 + cz * 0.32 * s, ez = k.pos.z - cz * 1.45 - sx * 0.32 * s;
      const c = k.nitroOn ? [0.3, 0.6, 1.0] : [1.0, 0.55, 0.15];
      flames.emit(ex, k.pos.y + 0.55, ez, -sx * 6 + rr(-0.5, 0.5), rr(-0.2, 0.6), -cz * 6 + rr(-0.5, 0.5), c[0], c[1], c[2], rr(0.12, 0.25), 0);
    }
  }
}

// ---------------------------------------------------------------- main loop
resetRace();
updateRacerList();
const clock = new THREE.Clock();
const fpsS = { frames: 0, acc: 0, cur: 0, min: 999, max: 0, hist: [] };
let hudAcc = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const rawDt = clock.getDelta();
  const dt = Math.min(0.05, rawDt);
  // fps
  fpsS.frames++; fpsS.acc += rawDt;
  if (fpsS.acc >= 0.5) {
    fpsS.cur = Math.round(fpsS.frames / fpsS.acc); fpsS.hist.push(fpsS.cur); if (fpsS.hist.length > 10) fpsS.hist.shift();
    fpsS.min = Math.min(...fpsS.hist); fpsS.max = Math.max(...fpsS.hist); fpsS.frames = 0; fpsS.acc = 0;
    $('fpsbar').textContent = `FPS: ${fpsS.cur}/${fpsS.min}/${fpsS.max} – ${Math.round(renderer.info.render.triangles / 1000)} Tsd. Dreiecke, Ping: 0 ms`;
  }
  if (!G.paused) step(dt);
  render(dt);
}
function step(dt) {
  G.t += dt;
  // countdown
  if (G.state === 'countdown') {
    const t = G.t; const c = $('center');
    const phase = t < 1.2 ? 0 : t < 2.4 ? 1 : 2;
    lights.forEach((m, n) => { m.emissiveIntensity = n === phase ? 3 : 0.05; m.color.set(n === phase ? 0xffffff : 0x222222); });
    const txt = ['Auf die Plätze!', 'Fertig?', 'Los!'][phase];
    if (c.textContent !== txt) { c.textContent = txt; Audio.tone(phase === 2 ? 880 : 440, phase === 2 ? 0.6 : 0.3, 'square', 0.15); }
    if (t >= 2.4) {
      G.state = 'race'; G.raceTime = 0;
      if ((keys.KeyW || keys.ArrowUp) && !G.earlyGas) { player.boost = 1.2; msg('Raketenstart!', 1); }
    }
    if (t < 1.9 && (keys.KeyW || keys.ArrowUp)) G.earlyGas = true;
  } else {
    if (G.t > 3.4 && $('center').textContent === 'Los!') $('center').textContent = '';
    if (G.state === 'race') G.raceTime += dt;
    if (G.t > 3.4) lights.forEach((m, n) => { m.emissiveIntensity = n === 2 ? 3 : 0.05; m.color.set(n === 2 ? 0xffffff : 0x222222); });
  }
  if (G.t > 11) $('music').style.opacity = 0;
  const racing = G.state !== 'countdown';
  // karts
  for (const k of karts) {
    let inp;
    if (!racing) inp = { throttle: 0, steer: 0, nitro: false };
    else if (k.player && !k.finished && !G.autopilot) {
      inp = { throttle: (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), steer: steerInput(), nitro: !!(keys.ShiftLeft || keys.ShiftRight) };
    } else {
      inp = aiInput(k);
      if (!k.player && k.item && !k.finished) { k.aiItemT -= dt; if (k.aiItemT <= 0) useItem(k); }
      if (!k.player && rnd() < dt * 0.15) k.aiLane = rr(-3.5, 3.5);
      // AI avoid bananas ahead
      if (!k.player) for (const p of pickups) if (p.active && p.type === 'banana') {
        const dx = p.x - k.pos.x, dz = p.z - k.pos.z; const ahead = dx * Math.sin(k.yaw) + dz * Math.cos(k.yaw);
        if (ahead > 0 && ahead < 18) { const side = dx * Math.cos(k.yaw) - dz * Math.sin(k.yaw); if (Math.abs(side) < 1.6) inp.steer = clamp(inp.steer + (side > 0 ? -0.8 : 0.8), -1, 1); }
      }
    }
    k._steer = inp.steer;
    physics(k, inp, dt);
    // laps
    if (racing && !k.finished) {
      const lapNow = Math.floor(k.raceDist / N) + 1;
      if (lapNow > k.lap && k.raceDist >= 0) {
        k.lapTimes.push(G.raceTime - k.lapStart); k.lapStart = G.raceTime; k.lap = lapNow;
        if (k.lap > LAPS) {
          k.finished = true; k.finishTime = G.raceTime; k.lap = LAPS;
          if (k.player) finishRace();
        } else if (k.player) {
          msg(k.lap === LAPS ? 'Letzte Runde!' : `Runde ${k.lap}/${LAPS}`, 1.8);
          Audio.tone(784, 0.15, 'square', 0.12); Audio.tone(1046, 0.25, 'square', 0.12, 0, 0.15);
        }
      }
    }
  }
  // kart-kart collisions
  for (let a = 0; a < karts.length; a++) for (let b = a + 1; b < karts.length; b++) {
    const A = karts[a], B = karts[b]; const dx = B.pos.x - A.pos.x, dz = B.pos.z - A.pos.z, d = Math.hypot(dx, dz);
    if (d < 2.1 && d > 0.001 && Math.abs(A.pos.y - B.pos.y) < 1.5) {
      const o = (2.1 - d) / 2, nx = dx / d, nz = dz / d;
      A.pos.x -= nx * o; A.pos.z -= nz * o; B.pos.x += nx * o; B.pos.z += nz * o;
      const avg = (A.speed + B.speed) / 2; A.speed = lerp(A.speed, avg, 0.3); B.speed = lerp(B.speed, avg, 0.3);
      if ((A.player || B.player) && G.t - player.lastBump > 0.3) { Audio.noise(0.2, 900, 0.25); player.lastBump = G.t; }
    }
  }
  // pickups
  for (const p of pickups) {
    if (!p.active) { p.respawn -= dt; if (p.respawn <= 0 && !p.temp) { p.active = true; p.mesh.visible = true; } continue; }
    if (p.type === 'box') { p.mesh.rotation.y += dt * 1.5; p.mesh.rotation.x = 0.4; p.mesh.position.y = p.y + 0.95 + Math.sin(G.t * 2 + p.ph) * 0.15; }
    if (p.type === 'nitro') { p.mesh.rotation.y += dt * 2; p.mesh.position.y = p.y + 0.8 + Math.sin(G.t * 3 + p.ph) * 0.1; }
    if (p.grace) p.grace = Math.max(0, p.grace - dt);
    for (const k of karts) {
      const dx = k.pos.x - p.x, dz = k.pos.z - p.z; if (dx * dx + dz * dz > (p.type === 'banana' ? 1.3 * 1.3 : 1.9 * 1.9)) continue;
      if (p.type === 'banana' && p.grace > 0 && p.owner === k) continue;
      if (p.type === 'box') {
        if (!k.item) giveItem(k);
        p.active = false; p.mesh.visible = false; p.respawn = 3;
        for (let e = 0; e < 24; e++) sparks.emit(p.x, p.y + 1, p.z, rr(-5, 5), rr(1, 6), rr(-5, 5), 0.4, 1, 0.5, 0.6, 8);
      } else if (p.type === 'nitro') {
        k.nitro = Math.min(1, k.nitro + (p.big ? 0.5 : 0.22)); p.active = false; p.mesh.visible = false; p.respawn = 6;
        if (k.player) { Audio.tone(1200, 0.1, 'sine', 0.15); Audio.tone(1600, 0.15, 'sine', 0.12, 0, 0.07); }
        for (let e = 0; e < 16; e++) sparks.emit(p.x, p.y + 0.8, p.z, rr(-3, 3), rr(1, 4), rr(-3, 3), 0.3, 0.5, 1, 0.5, 6);
      } else if (p.type === 'banana') {
        spinOut(k); p.active = false; p.mesh.visible = false; p.respawn = 8;
        if (p.temp) { scene.remove(p.mesh); p.dead = true; }
      }
      break;
    }
  }
  for (let i = pickups.length - 1; i >= 0; i--) if (pickups[i].dead) pickups.splice(i, 1);
  // rockets
  for (let r = rockets.length - 1; r >= 0; r--) {
    const R = rockets[r]; R.life -= dt;
    const look = idxW(R.idx + 10);
    let tlat = 0; if (R.target) { const dd = R.target.raceDist - (R.owner.raceDist); tlat = R.target.lat; void dd; }
    R.lat = lerp(R.lat, tlat, Math.min(1, dt * 2));
    const tx = TX[look] + TRx[look] * R.lat, tz = TZ[look] + TRz[look] * R.lat;
    let dx = tx - R.pos.x, dz = tz - R.pos.z;
    if (R.target && R.target.pos.distanceTo(R.pos) < 25) { dx = R.target.pos.x - R.pos.x; dz = R.target.pos.z - R.pos.z; }
    const l = Math.hypot(dx, dz) || 1; R.pos.x += (dx / l) * R.speed * dt; R.pos.z += (dz / l) * R.speed * dt;
    R.idx = nearestLocal(R.pos.x, R.pos.z, R.idx); R.pos.y = TY[R.idx] + 0.8;
    R.mesh.position.copy(R.pos); R.mesh.rotation.y = Math.atan2(dx, dz);
    flames.emit(R.pos.x, R.pos.y, R.pos.z, rr(-1, 1), rr(0, 1), rr(-1, 1), 1, 0.5, 0.15, 0.3, 0);
    let hit = null; for (const k of karts) if (k !== R.owner && k.pos.distanceTo(R.pos) < 1.8) hit = k;
    if (hit || R.life <= 0) {
      if (hit) { spinOut(hit, 1.3); hit.vy = 5; hit.air = true; }
      for (let e = 0; e < 50; e++) sparks.emit(R.pos.x, R.pos.y, R.pos.z, rr(-7, 7), rr(0, 8), rr(-7, 7), 1, rr(0.3, 0.8), 0.1, rr(0.4, 0.9), 9);
      if (hit && (hit.player || R.owner.player)) Audio.noise(0.7, 1500, 0.5);
      scene.remove(R.mesh); rockets.splice(r, 1);
    }
  }
  for (const k of karts) { updateKartVisual(k, dt); if (racing) emitEffects(k, dt); }
  dust.update(dt); sparks.update(dt); flames.update(dt);
  // ranks
  G.rankOrder = karts.slice().sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.raceDist - a.raceDist));
  // bird
  const bt = G.t * 0.25; const bcx = TX[30], bcz = TZ[30];
  bird.position.set(bcx + Math.cos(bt) * 26, TY[30] + 14 + Math.sin(G.t * 0.7) * 2, bcz + Math.sin(bt) * 26);
  bird.rotation.y = -bt; bird.wl.rotation.z = Math.sin(G.t * 9) * 0.6; bird.wr.rotation.z = -Math.sin(G.t * 9) * 0.6 + Math.PI;
  bird.wr.rotation.y = Math.PI;
  for (const c of cows) c.g.children[1].rotation.x = Math.sin(G.t + c.ph) * 0.15;
  if (G.msgT > 0) { G.msgT -= dt; if (G.msgT <= 0) $('msg').style.opacity = 0; }
  if (player.finished && !G.resultsShown) { G.finishT += dt; if (G.finishT > 2.5) showResults(); }
  Audio.update(player.speed, !!player.drift, true);
}
function finishRace() {
  const rank = G.rankOrder.indexOf(player) + 1;
  msg(rank === 1 ? 'Sieg! Platz 1!' : `Ziel! Platz ${rank}`, 3);
  Audio.tone(523, 0.2, 'square', 0.15); Audio.tone(659, 0.2, 'square', 0.15, 0, 0.2); Audio.tone(784, 0.5, 'square', 0.15, 0, 0.4);
  const fl = $('flash'); fl.style.opacity = 0.6; setTimeout(() => (fl.style.opacity = 0), 150);
}
function showResults() {
  G.resultsShown = true; G.state = 'finished';
  const rows = karts.map((k) => {
    let t = k.finishTime;
    if (!k.finished) { const remain = LAPS * N - k.raceDist; t = G.raceTime + (remain * SEG) / 24; }
    return { k, t };
  }).sort((a, b) => a.t - b.t);
  const rank = rows.findIndex((r) => r.k === player) + 1;
  $('resTitle').textContent = rank === 1 ? 'Sieg! 🏆' : `Platz ${rank}`;
  $('resTable').innerHTML = '<tr><td>#</td><td>Fahrer</td><td>Zeit</td><td>Beste Runde</td></tr>' + rows.map((r, n) =>
    `<tr class="${r.k.player ? 'me' : ''}"><td>${n + 1}</td><td>${r.k.name}</td><td>${fmt(r.t)}${r.k.finished ? '' : ' *'}</td><td>${r.k.lapTimes.length ? fmt(Math.min(...r.k.lapTimes)) : '--'}</td></tr>`).join('');
  $('results').style.display = 'block';
}
function render(dt) {
  // camera
  const k = player, sx = Math.sin(k.yaw - k.slip * 0.5), cz = Math.cos(k.yaw - k.slip * 0.5);
  G.lookBack = !!keys.KeyC;
  const back = G.lookBack ? -7.5 : 6.6, dist = back + Math.min(2, Math.abs(k.speed) * 0.04);
  const intro = G.state === 'countdown' ? (1 - smooth(0, 2.4, G.t)) : 0;
  const want = _v.set(k.pos.x - sx * dist * (1 + intro * 0.3), k.pos.y + 2.5 + intro * 1.5, k.pos.z - cz * dist * (1 + intro * 0.3));
  const gy = terrainAt(want.x, want.z); if (want.y < gy + 1.2) want.y = gy + 1.2;
  if (!G.camInit) { camPos.copy(want); G.camInit = true; }
  camPos.lerp(want, G.lookBack ? 1 : Math.min(1, dt * 7));
  { const cg = Math.max(terrainAt(camPos.x, camPos.z), Math.abs(player.lat) < HW + 6 ? TY[player.idx] : -1e9) + 1.0; if (camPos.y < cg) camPos.y = cg; }
  camera.position.copy(camPos);
  const lookAhead = G.lookBack ? -4 : 5;
  camLook.set(k.pos.x + Math.sin(k.yaw) * lookAhead, k.pos.y + 1.3, k.pos.z + Math.cos(k.yaw) * lookAhead);
  camera.lookAt(camLook);
  const fovT = 62 + (k.nitroOn || k.boost > 0 ? 8 : 0) + Math.abs(k.speed) * 0.12;
  camera.fov = lerp(camera.fov, fovT, Math.min(1, dt * 3)); camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  sun.position.set(k.pos.x + SUN.x * 160, k.pos.y + SUN.y * 160, k.pos.z + SUN.z * 160); sun.target.position.copy(k.pos);
  // leaves around camera
  for (let i = 0; i < NLEAF; i++) {
    const L = leafState[i];
    if (L.y < camera.position.y - 4 || Math.abs(L.x - camera.position.x) > 30 || Math.abs(L.z - camera.position.z) > 30) {
      L.x = camera.position.x + rr(-28, 28); L.z = camera.position.z + rr(-28, 28); L.y = camera.position.y + rr(4, 16);
    }
    L.y -= L.sp * dt; L.x += Math.sin(G.t * 1.3 + L.ph) * dt * 1.2 + dt * 0.8; L.z += Math.cos(G.t * 0.9 + L.ph) * dt * 0.8;
    dummy.position.set(L.x, L.y, L.z); dummy.rotation.set(G.t * 2 + L.ph, G.t * 1.5 + L.ph * 2, G.t + L.ph); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
  }
  leaves.instanceMatrix.needsUpdate = true;
  for (const c of clouds) c.position.x += dt * 2;
  renderer.render(scene, camera);
  // HUD
  $('timer').textContent = fmt(G.raceTime);
  $('lapTxt').textContent = `${Math.min(player.lap, LAPS)}/${LAPS}`;
  const rank = G.rankOrder.indexOf(player) + 1;
  drawGauge(clamp(Math.abs(player.speed) / 40, 0, 1), rank, player.nitro, player.nitroOn);
  drawMinimap();
  const ai = idxW(player.idx + 45), ta = Math.atan2(TX[ai] - player.pos.x, TZ[ai] - player.pos.z);
  const camYaw = Math.atan2(camLook.x - camPos.x, camLook.z - camPos.z);
  drawArrow(-wrapA(ta - camYaw) * (G.lookBack ? 0 : 1));
  $('wrongway').style.display = player.wrongT > 0.8 && !player.finished ? 'block' : 'none';
  hudAcc += dt; if (hudAcc > 0.25) { hudAcc = 0; updateRacerList(); }
}
window.__game = { G, karts, player, keys, resetRace, TLEN, N, step: (n, dt = 1 / 60) => { for (let i = 0; i < n; i++) step(dt); }, pickups };
requestAnimationFrame(frame);
