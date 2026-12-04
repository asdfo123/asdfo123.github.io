/** Procedural canvas PBR textures and shared materials. */

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d", { willReadFrequently: true }) };
}

function hash(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function vnoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i++) {
    val += amp * vnoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function makeTex(THREE, source, srgb, repeat = 1) {
  const t = new THREE.CanvasTexture(source);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function normalFromLuma(THREE, src, strength) {
  const w = src.width;
  const h = src.height;
  const srcData = src.getContext("2d").getImageData(0, 0, w, h).data;
  const height = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) height[i] = srcData[i * 4] / 255;
  const { c, g } = canvas(w, h);
  const out = g.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = height[y * w + ((x - 1 + w) % w)];
      const r = height[y * w + ((x + 1) % w)];
      const u = height[((y - 1 + h) % h) * w + x];
      const d = height[((y + 1) % h) * w + x];
      let nx = (l - r) * strength;
      let ny = (u - d) * strength;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      const i = (y * w + x) * 4;
      out.data[i] = (nx * 0.5 + 0.5) * 255;
      out.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      out.data[i + 2] = (nz / len) * 127.5 + 127.5;
      out.data[i + 3] = 255;
    }
  }
  g.putImageData(out, 0, 0);
  return makeTex(THREE, c, false);
}

function roughnessFrom(THREE, src, invert = false) {
  const w = src.width;
  const h = src.height;
  const data = src.getContext("2d").getImageData(0, 0, w, h);
  const { c, g } = canvas(w, h);
  const out = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    let r = data.data[i * 4] / 255;
    r = invert ? r : 1 - r * 0.35;
    r = Math.min(1, Math.max(0, r));
    const v = r * 255;
    const o = i * 4;
    out.data[o] = out.data[o + 1] = out.data[o + 2] = v;
    out.data[o + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  return makeTex(THREE, c, false);
}

function paintGround() {
  const { c, g } = canvas(1024, 1024);
  const img = g.createImageData(1024, 1024);
  for (let y = 0; y < 1024; y++) {
    for (let x = 0; x < 1024; x++) {
      const u = x / 1024;
      const v = y / 1024;
      const n = fbm(u * 7.5, v * 7.5);
      const n2 = fbm(u * 28 + 4, v * 28);
      const dx = u - 0.5;
      const dy = v - 0.5;
      const path = Math.exp(-(dx * dx) / 0.045 - (dy * dy) / 0.09);
      const moss = 0.35 + n * 0.65;
      let r = 42 + moss * 40;
      let gc = 62 + moss * 48;
      let b = 28 + moss * 18;
      r = r * (1 - path) + (92 + n2 * 40) * path;
      gc = gc * (1 - path) + (74 + n2 * 24) * path;
      b = b * (1 - path) + (42 + n2 * 16) * path;
      if (n2 > 0.72 && path < 0.4) {
        r += 18;
        gc += 16;
        b += 10;
      }
      if (hash(x, y) > 0.992) {
        r += 30;
        gc += 26;
        b += 16;
      }
      const i = (y * 1024 + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = gc;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function paintBark() {
  const { c, g } = canvas(256, 512);
  g.fillStyle = "#4a3424";
  g.fillRect(0, 0, 256, 512);
  for (let x = 0; x < 256; x += 7) {
    const wob = fbm(x * 0.08, 0.2) * 10;
    g.strokeStyle = `rgba(20,12,8,${0.35 + hash(x, 2) * 0.4})`;
    g.lineWidth = 1 + hash(x, 3) * 2;
    g.beginPath();
    g.moveTo(x + wob, 0);
    for (let y = 0; y <= 512; y += 16) {
      g.lineTo(x + wob + Math.sin(y * 0.05 + x) * 2, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 80; i++) {
    g.fillStyle = `rgba(90,70,40,${0.15 + Math.random() * 0.25})`;
    g.fillRect(Math.random() * 256, Math.random() * 512, 8 + Math.random() * 20, 3);
  }
  // moss patches
  for (let i = 0; i < 18; i++) {
    g.fillStyle = `rgba(70,110,50,${0.25 + Math.random() * 0.35})`;
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 512, 10 + Math.random() * 22, 6 + Math.random() * 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function paintStone() {
  const { c, g } = canvas(512, 512);
  const img = g.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n = fbm(x / 70, y / 70);
      const crack = Math.abs(Math.sin(x * 0.08 + fbm(x / 20, y / 20) * 6)) < 0.08 ? 0.35 : 1;
      const moss = fbm(x / 40 + 9, y / 40) > 0.62 ? 1 : 0;
      let r = 118 + n * 50;
      let gc = 114 + n * 46;
      let b = 104 + n * 40;
      r *= crack;
      gc *= crack;
      b *= crack;
      if (moss) {
        r = r * 0.45 + 60;
        gc = gc * 0.45 + 90;
        b = b * 0.4 + 40;
      }
      const i = (y * 512 + x) * 4;
      img.data[i] = r;
      img.data[i + 1] = gc;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function paintWeave(base, line) {
  const { c, g } = canvas(256, 256);
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    g.fillStyle = (y / 4) % 2 === 0 ? line : "rgba(0,0,0,0.08)";
    g.fillRect(0, y, 256, 1);
  }
  for (let x = 0; x < 256; x += 4) {
    g.fillStyle = "rgba(255,255,255,0.03)";
    g.fillRect(x, 0, 1, 256);
  }
  for (let i = 0; i < 400; i++) {
    const shade = Math.random() > 0.5 ? "rgba(0,0,0,0.15)" : "rgba(255,255,255,0.08)";
    g.fillStyle = shade;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return c;
}

function paintSkin() {
  const { c, g } = canvas(256, 256);
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const n = fbm(x / 28, y / 28);
      const pore = hash(x, y) > 0.85 ? 12 : 0;
      const i = (y * 256 + x) * 4;
      img.data[i] = 168 + n * 40 - pore;
      img.data[i + 1] = 132 + n * 28 - pore;
      img.data[i + 2] = 92 + n * 16 - pore * 0.5;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function paintWood() {
  const { c, g } = canvas(128, 256);
  g.fillStyle = "#6a4324";
  g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y++) {
    const band = 0.65 + Math.sin(y * 0.35) * 0.08 + fbm(2, y / 30) * 0.2;
    g.strokeStyle = `rgba(40,22,10,${0.25 + (y % 7 === 0 ? 0.3 : 0)})`;
    g.globalAlpha = band > 0.8 ? 0.45 : 0.15;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(128, y + Math.sin(y * 0.2) * 1.5);
    g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}

function paintFrond() {
  const { c, g } = canvas(128, 256);
  g.clearRect(0, 0, 128, 256);
  g.translate(64, 250);
  function frond(len, spread, depth) {
    if (depth === 0 || len < 8) return;
    g.strokeStyle = depth > 2 ? "#2f5a28" : "#6ea24a";
    g.lineWidth = Math.max(1, depth * 0.7);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(spread * 0.2, -len * 0.5, 0, -len);
    g.stroke();
    const leaves = 5 + depth;
    for (let i = 1; i < leaves; i++) {
      const t = i / leaves;
      g.save();
      g.translate(0, -len * t);
      g.fillStyle = t > 0.5 ? "#7fb255" : "#3e6b30";
      for (const s of [-1, 1]) {
        g.beginPath();
        g.ellipse(s * (6 + t * 10), 0, 4 + (1 - t) * 6, 2.2, s * -0.8, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }
  frond(220, 10, 4);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}

function paintBlade() {
  const { c, g } = canvas(64, 128);
  g.clearRect(0, 0, 64, 128);
  g.strokeStyle = "#8fbf62";
  g.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    g.lineWidth = 2;
    g.globalAlpha = 0.75 + (i % 2) * 0.25;
    g.beginPath();
    g.moveTo(32, 124);
    g.quadraticCurveTo(20 + i * 6, 70, 18 + i * 8, 8 + (i % 3) * 6);
    g.stroke();
  }
  g.globalAlpha = 1;
  return c;
}

function paintRobe() {
  const { c, g } = canvas(256, 256);
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const n = fbm(x / 36, y / 48);
      const fold = 0.82 + Math.sin(x * 0.05 + n * 3) * 0.1;
      const i = (y * 256 + x) * 4;
      img.data[i] = (118 + n * 55) * fold;
      img.data[i + 1] = (58 + n * 28) * fold;
      img.data[i + 2] = (46 + n * 16) * fold;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function paintLeather() {
  return paintWeave("#3a2c3a", "rgba(0,0,0,0.18)");
}

function radialGlow(inner, outer) {
  const { c, g } = canvas(128, 128);
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.35, outer);
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return c;
}

export function createLibrary(THREE) {
  const groundC = paintGround();
  const barkC = paintBark();
  const stoneC = paintStone();
  const clothC = paintWeave("#efe4d0", "rgba(90,70,40,0.15)");
  const skinC = paintSkin();
  const woodC = paintWood();
  const fernC = paintFrond();
  const grassC = paintBlade();
  const leatherC = paintLeather();
  const robeC = paintRobe();

  const groundMap = makeTex(THREE, groundC, true, 1);
  const groundN = normalFromLuma(THREE, groundC, 2.4);
  groundN.repeat.set(1, 1);
  const groundR = roughnessFrom(THREE, groundC, false);
  groundR.repeat.set(1, 1);

  const barkMap = makeTex(THREE, barkC, true, 1);
  const barkN = normalFromLuma(THREE, barkC, 2.4);
  const stoneMap = makeTex(THREE, stoneC, true, 1);
  const stoneN = normalFromLuma(THREE, stoneC, 2.8);
  const clothMap = makeTex(THREE, clothC, true, 1);
  const skinMap = makeTex(THREE, skinC, true, 1);
  const woodMap = makeTex(THREE, woodC, true, 1);
  const fernMap = makeTex(THREE, fernC, true, 1);
  fernMap.wrapS = fernMap.wrapT = THREE.ClampToEdgeWrapping;
  const grassMap = makeTex(THREE, grassC, true, 1);
  grassMap.wrapS = grassMap.wrapT = THREE.ClampToEdgeWrapping;
  const leatherMap = makeTex(THREE, leatherC, true, 1);
  const robeMap = makeTex(THREE, robeC, true, 1);
  const glowMap = makeTex(THREE, radialGlow("rgba(255,220,150,1)", "rgba(255,140,40,0.35)"), true, 1);
  glowMap.wrapS = glowMap.wrapT = THREE.ClampToEdgeWrapping;
  const dustMap = makeTex(THREE, radialGlow("rgba(220,200,160,0.9)", "rgba(140,110,70,0.2)"), true, 1);
  dustMap.wrapS = dustMap.wrapT = THREE.ClampToEdgeWrapping;

  const std = (opts) => new THREE.MeshStandardMaterial(opts);

  const materials = {
    ground: std({
      map: groundMap,
      normalMap: groundN,
      roughnessMap: groundR,
      roughness: 1,
      metalness: 0.02,
    }),
    bark: std({ map: barkMap, normalMap: barkN, roughness: 0.92, metalness: 0.02, color: 0xffffff }),
    leaf: std({ color: 0x3f6a34, roughness: 0.85, metalness: 0.0 }),
    leafDark: std({ color: 0x24381e, roughness: 0.9, metalness: 0.0 }),
    stone: std({ map: stoneMap, normalMap: stoneN, roughness: 0.9, metalness: 0.05, color: 0xffffff }),
    moss: std({ color: 0x4e7a3c, roughness: 0.95, metalness: 0.0 }),
    cloth: std({ map: clothMap, roughness: 0.82, metalness: 0.0, color: 0xf3ead8 }),
    indigo: std({ map: leatherMap, roughness: 0.78, metalness: 0.04, color: 0x2c3358 }),
    sash: std({ map: clothMap, roughness: 0.6, metalness: 0.05, color: 0x9d2434 }),
    skin: std({ map: skinMap, roughness: 0.58, metalness: 0.02, color: 0xd2b08a }),
    fur: std({ map: barkMap, roughness: 0.95, metalness: 0.0, color: 0x4a3422 }),
    wood: std({ map: woodMap, roughness: 0.72, metalness: 0.02, color: 0xffffff }),
    iron: std({ color: 0x8d9298, roughness: 0.32, metalness: 0.82 }),
    gold: std({ color: 0xe0b44e, roughness: 0.28, metalness: 0.78, emissive: 0x3a2808, emissiveIntensity: 0.25 }),
    boot: std({ color: 0x2a2118, roughness: 0.7, metalness: 0.1 }),
    robe: std({ map: robeMap, roughness: 0.84, metalness: 0.03, color: 0xffffff }),
    bossSkin: std({
      map: skinMap,
      roughness: 0.58,
      metalness: 0.14,
      color: 0xd2bc96,
      emissive: 0x3a2816,
      emissiveIntensity: 0.28,
    }),
    bossLimb: std({
      map: skinMap,
      roughness: 0.66,
      metalness: 0.08,
      color: 0x7f8ea4,
      emissive: 0x101820,
      emissiveIntensity: 0.12,
    }),
    belly: std({
      map: skinMap,
      roughness: 0.6,
      metalness: 0.1,
      color: 0xd8c4a0,
      emissive: 0x2a1a10,
      emissiveIntensity: 0.15,
    }),
    crack: std({
      color: 0xff7a2a,
      emissive: 0xff5a12,
      emissiveIntensity: 0.8,
      roughness: 0.4,
      metalness: 0.1,
    }),
    gem: std({
      color: 0xff4458,
      emissive: 0xff2244,
      emissiveIntensity: 0.7,
      roughness: 0.25,
      metalness: 0.3,
    }),
    eyeWhite: std({ color: 0xe8e0d0, roughness: 0.35, metalness: 0.05 }),
    pupil: std({ color: 0x140c08, roughness: 0.4, metalness: 0.1, emissive: 0x1a0a00, emissiveIntensity: 0.4 }),
    fern: std({
      map: fernMap,
      alphaTest: 0.35,
      roughness: 0.85,
      metalness: 0,
      side: THREE.DoubleSide,
      color: 0xb6d48a,
    }),
    grass: std({
      map: grassMap,
      alphaTest: 0.3,
      roughness: 0.9,
      metalness: 0,
      side: THREE.DoubleSide,
      color: 0xa8cc72,
    }),
    shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }),
  };

  materials.ground.normalScale = new THREE.Vector2(0.7, 0.7);
  materials.stone.normalScale = new THREE.Vector2(0.85, 0.85);

  const spriteGlow = new THREE.SpriteMaterial({
    map: glowMap,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    color: 0xffcc88,
  });

  return { materials, glowMap, dustMap, spriteGlow };
}
