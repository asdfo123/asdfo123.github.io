import * as THREE from '../../_shared/three.module.js';
import { bridgeStart, bridgeEnd, clamp, fbm, frame, length, mix, nearest, noise,
  place, random, riverZ, roadY, samples, smooth, stations, terrainY, width, wrap } from './course.mjs';

const rng = random(83194);
const TAU = Math.PI * 2;
const BLUE = new THREE.Color('#83a8c2');
export const sunlight = new THREE.Vector3(.76, .55, .42).normalize();
const dummy = new THREE.Object3D();
const white = new THREE.Color(0xffffff);

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d');
}
function texture(ctx, color = true) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  if (color) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
function repeatTexture(ctx, color = true) {
  const map = texture(ctx, color);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}
function dirtMaps() {
  const size = 384, ctx = canvas(size), relief = canvas(size);
  const img = ctx.createImageData(size, size), alt = relief.createImageData(size, size);
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
      const detail = fbm(x * .037, z * .038), fine = noise(x * .52, z * .49);
      const drift = fbm(x * .081 + 15, z * .023);
      const grit = (fine - .5) * 29 + (detail - .5) * 66 + (drift - .5) * 39;
      const pebble = smooth(.66, .85, noise(x * .17, z * .14) * .65 + fine * .35);
      const i = (x + z * size) * 4;
      const v = 119 + grit + pebble * 37;
      img.data.set([v * 1.16, v * .73, v * .385, 255], i);
      const n = 125 + grit * .92 + pebble * 52;
      alt.data.set([n, n, n, 255], i);
    }
  }
  ctx.putImageData(img, 0, 0);
  relief.putImageData(alt, 0, 0);
  for (let i = 0; i < 920; i++) {
    const x = rng() * size, z = rng() * size, r = .25 + rng() ** 4 * 2.9;
    ctx.fillStyle = i % 3 ? '#c4954b52' : '#36251556';
    ctx.beginPath(); ctx.ellipse(x, z, r * 1.8, r, rng() * 3, 0, TAU); ctx.fill();
  }
  return { map: repeatTexture(ctx), bumpMap: repeatTexture(relief, false) };
}
function grain(kind) {
  const size = 160, ctx = canvas(size);
  const im = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let g = fbm(x * .115, y * .12);
      let n = 223 + (g - .5) * 94 + (rng() - .5) * 28;
      if (kind === 'wood') {
        g = fbm(x * .34, y * .027);
        n = 169 + (g - .5) * 117 + 21 * noise(x * .8, y * .07);
      }
      if (kind === 'grass') n = 208 + (g - .5) * 112 + (rng() - .5) * 42;
      if (kind === 'roof') {
        const r = y % 20, tile = (x + Math.floor(y / 20) * 10) % 20;
        n = 190 + (g - .5) * 34 - (r < 2 ? 55 : 0) - (tile < 1 ? 43 : 0) + 11 * Math.sin(tile / 20 * Math.PI);
      }
      if (kind === 'masonry') {
        const row = Math.floor(y / 20), shift = row % 2 * 20;
        const c = Math.floor((x + shift) / 40), mortar = y % 20 < 2 || (x + shift) % 40 < 2;
        n = mortar ? 154 + g * 30 : 195 + 45 * noise(c, row * 3.2) + (g - .5) * 52;
      }
      im.data.set([n, n, n, 255], (x + y * size) * 4);
    }
  }
  ctx.putImageData(im, 0, 0);
  return repeatTexture(ctx);
}
const material = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: .86, ...opts });
const boxGeometry = new THREE.BoxGeometry(1, 1, 1);
const sphereGeometry = new THREE.SphereGeometry(1, 12, 8);
const up = new THREE.Vector3(0, 1, 0);

function add(parent, geometry, mat, x, y, z, a = 1, b = a, c = a, shadow = true) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(a, b, c);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export const box = (parent, mat, x, y, z, w, h, d, shadow = true) =>
  add(parent, boxGeometry, mat, x, y, z, w, h, d, shadow);
export const ball = (parent, mat, x, y, z, a, b = a, c = a, shadow = true) =>
  add(parent, sphereGeometry, mat, x, y, z, a, b, c, shadow);

function meshFrom(parent, mat, p, ids, uv, colors) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(ids);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function instances(parent, geo, mat, data, cast = true, receive = true) {
  if (!data.length) return;
  const mesh = new THREE.InstancedMesh(geo, mat, data.length);
  for (let i = 0; i < data.length; i++) {
    const { x, y, z, a = 1, b = a, c = a, rotation = 0, color = white, quaternion } = data[i];
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotation, 0);
    if (quaternion) dummy.quaternion.copy(quaternion);
    dummy.scale.set(a, b, c);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color);
  }
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}
function merge(geometries) {
  const positions = [], normals = [], uv = [];
  for (const original of geometries) {
    const g = original.index ? original.toNonIndexed() : original;
    for (const v of g.attributes.position.array) positions.push(v);
    for (const v of g.attributes.normal.array) normals.push(v);
    for (const v of g.attributes.uv.array) uv.push(v);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function sky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { sun: { value: sunlight } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      uniform vec3 sun;
      varying vec3 ray;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(37.1, 263.7))) * 43758.5453); }
      float n(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
      }
      float cloud(vec2 p){ return .53*n(p)+.24*n(p*2.05)+.12*n(p*4.1)+.07*n(p*8.2)+.04*n(p*16.4); }
      void main(){
        vec3 d=normalize(ray);
        float h=max(0.,d.y);
        vec3 col=mix(vec3(.22,.45,.75),vec3(.023,.134,.465),pow(h,.43));
        col=mix(col,vec3(.015,.079,.327),smoothstep(.13,.72,h)*.77);
        vec2 q=d.xz/(max(.11,h)+.2);
        float c=cloud(q*vec2(4.2,10.)+vec2(2.0,1.0));
        c=smoothstep(.52,.76,c)*smoothstep(.01,.25,h)*.29;
        col=mix(col,vec3(.63,.74,.87),c);
        float l=max(0.,dot(d,sun));
        col+=pow(l,28.)*vec3(.30,.21,.09);
        col+=pow(l,160.)*vec3(.44,.33,.17);
        col=mix(col,vec3(1.,.96,.77),smoothstep(.9991,.99976,l));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1250, 48, 28), mat);
  dome.frustumCulled = false;
  dome.renderOrder = 1000;
  scene.add(dome);
  return dome;
}
function buildTerrain(scene, map) {
  const green = new THREE.Color('#679639'), dark = new THREE.Color('#3b5b27');
  const soil = new THREE.Color('#94714a'), stone = new THREE.Color('#697579');
  const mountain = new THREE.Color('#37583c'), pale = new THREE.Color('#999f86');
  const autumn = new THREE.Color('#805f42');
  const color = new THREE.Color();
  const turfMat = material(0xffffff, { map, vertexColors: true, roughness: 1 });
  const farTurf = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  function grid(x0, z0, x1, z1, targetStep, hole) {
    const cols = Math.ceil((x1 - x0) / targetStep), rows = Math.ceil((z1 - z0) / targetStep);
    const ps = [], is = [], uv = [], cs = [];
    for (let j = 0; j <= rows; j++) {
      const z = mix(z0, z1, j / rows);
      for (let i = 0; i <= cols; i++) {
        const x = mix(x0, x1, i / cols);
        const at = nearest(x, z), y = terrainY(x, z, at);
        const variation = fbm(x * .082 + 92, z * .082 + 17);
        const valley = fbm(x * .024 - 13, z * .021);
        ps.push(x, y - (hole ? .45 : 0), z);
        uv.push(x * .18, z * .18);
        color.copy(dark).lerp(green, clamp(variation * 1.24 + .10, 0, 1));
        if (at.distance < 49) {
          const f = frame(at.s);
          const forest = 1 - smooth(stations[7], stations[10], at.s) + smooth(length - 80, length - 22, at.s);
          const left = smooth(0, 7, -(x - f.x) * f.nx - (z - f.z) * f.nz);
          const edge = 1 - smooth(width(at.s), width(at.s) + 5 + 12 * variation, at.distance);
          color.lerp(soil, clamp(edge * .79 + forest * left * (.37 + variation * .64), 0, .9));
          if (forest * left > .3) color.lerp(stone, smooth(.62, .87, valley) * .53);
        }
        const radius = Math.hypot(x - 70, z + 145);
        if (radius > 310) {
          color.lerp(mountain, smooth(310, 540, radius) * (.48 + variation * .42));
          color.lerp(autumn, smooth(.58, .74, noise(x * .057, z * .06)) * smooth(320, 670, radius) * .74);
          color.lerp(pale, smooth(93, 218, y) * smooth(.38, .69, valley) * .81);
          color.lerp(BLUE, smooth(520, 1190, radius) * .29);
        }
        if (y < 1) color.lerp(stone, .33);
        cs.push(color.r, color.g, color.b);
        if (i >= cols || j >= rows) continue;
        if (hole && x >= hole[0] && x < hole[2] && z >= hole[1] && z < hole[3]) continue;
        const a = i + j * (cols + 1), b = a + 1, c = a + cols + 1, d = c + 1;
        is.push(a, c, b, b, c, d);
      }
    }
    meshFrom(scene, hole ? farTurf : turfMat, ps, is, uv, cs);
  }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) {
    grid(mix(-166, 343, i / 6), mix(-451, 175, j / 7),
      mix(-166, 343, (i + 1) / 6), mix(-451, 175, (j + 1) / 7), 2.9);
  }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    grid(mix(-1080, 1270, i / 5), mix(-1080, 960, j / 5),
      mix(-1080, 1270, (i + 1) / 5), mix(-1080, 960, (j + 1) / 5), 14, [-153, -437, 327, 159]);
  }
}
function buildRoad(scene, stoneMap) {
  const dirs = dirtMaps();
  const dirt = material(0xffffff, { ...dirs, bumpScale: .17, vertexColors: true, roughness: .96 });
  const stone = material('#b9b6a8', { map: stoneMap, bumpMap: stoneMap, bumpScale: .15, vertexColors: true });
  const color = new THREE.Color();
  function strip(start, end, mat, isStone) {
    const ps = [], uv = [], is = [], cs = [], cols = 18;
    const count = Math.ceil((end - start) / 1.42);
    for (let i = 0; i <= count; i++) {
      const s = mix(start, end, i / count), f = frame(s);
      for (let j = 0; j <= cols; j++) {
        const fraction = j / cols * 2 - 1;
        const wobble = isStone ? 0 : ((noise(s * .45, j) - .49) * .7 + Math.sin(s * .12) * .21);
        const w = fraction * (width(s) + wobble * Math.abs(fraction) ** 4);
        const y = roadY(f, s, w) + (isStone ? .055 : 0);
        ps.push(f.x + f.nx * w, y, f.z + f.nz * w);
        uv.push(w * .15, s * .155);
        const trail = Math.exp(-((w - 2.45) ** 2) * .21) + Math.exp(-((w + 2.45) ** 2) * .21);
        const v = clamp(.98 - .15 * smooth(.68, 1, Math.abs(fraction)) - .088 * trail +
          (fbm(s * .19, w * .27) - .5) * .41, .6, 1.13);
        color.setRGB(v, v * (.955 + wobble * .05), v * .92);
        if (isStone) color.setScalar(v);
        cs.push(color.r, color.g, color.b);
        if (i >= count || j >= cols) continue;
        const a = i * (cols + 1) + j, b = a + 1, c = a + cols + 1, d = c + 1;
        is.push(a, b, c, b, d, c);
      }
    }
    meshFrom(scene, mat, ps, is, uv, cs);
  }
  const dirtLength = length + bridgeStart - bridgeEnd, sectionCount = Math.ceil(dirtLength / 105);
  for (let i = 0; i < sectionCount; i++) {
    strip(bridgeEnd + dirtLength * i / sectionCount, bridgeEnd + dirtLength * (i + 1) / sectionCount, dirt, false);
  }
  strip(bridgeStart, bridgeEnd, stone, true);
  const ctx = canvas(1024, 64);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = (i + j) % 2 ? '#202322' : '#fff7dc';
      ctx.fillRect(i * 64, j * 32, 64, 32);
    }
  }
  const p = [], u = [], ix = [];
  for (let row = 0; row < 2; row++) {
    const station = row ? .98 : -.98;
    for (let col = 0; col <= 16; col++) {
      const v = col / 16, pos = place(station, (v * 2 - 1) * (width(station) - .07));
      p.push(pos.x, pos.y + .068, pos.z);
      u.push(v, row);
      if (!row && col < 16) ix.push(col, col + 1, col + 17, col + 1, col + 18, col + 17);
    }
  }
  meshFrom(scene, material(0xffffff, { map: texture(ctx) }), p, ix, u);
}

function needleMap() {
  const ctx = canvas(384, 240);
  ctx.lineCap = 'round';
  for (let i = 0; i < 118; i++) {
    const u = i / 118, x = mix(10, 371, u), y = 126 - 14 * u + 5 * Math.sin(u * 12);
    for (const sign of [-1, 1]) {
      const tip = Math.sin(u ** .52 * Math.PI) * (1 - u * .52) * (76 + 35 * rng());
      const reach = tip * (.4 + rng() * .46);
      ctx.strokeStyle = i % 9 === 0 ? '#525035' : '#344b2b';
      ctx.lineWidth = 2.3 - u;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + reach * .63, y + sign * tip * .46, x + reach, y + sign * tip); ctx.stroke();
      for (let j = 0; j < 10; j++) {
        const t = j / 10, bx = x + reach * t, by = y + sign * tip * t;
        const n = Math.sin(t * Math.PI) * (6 + rng() * 13);
        const shade = rng();
        ctx.strokeStyle = shade > .84 ? '#7d8a45' : shade > .5 ? '#4c6c37' : shade > .24 ? '#315530' : '#233a28';
        ctx.lineWidth = 1 + rng() * 1.5;
        ctx.beginPath(); ctx.moveTo(bx - 3, by + sign * 2); ctx.lineTo(bx + 6 + n * .51, by + sign * n); ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = '#49432b'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(1, 126); ctx.bezierCurveTo(108, 127, 240, 118, 380, 111); ctx.stroke();
  return texture(ctx);
}
function leafMap() {
  const ctx = canvas(256);
  for (let i = 0; i < 3000; i++) {
    const rot = rng() * TAU, r = Math.sqrt(rng());
    const x = 128 + Math.cos(rot) * 121 * r, y = 128 + Math.sin(rot) * 119 * r;
    const scatter = fbm(x * .055, y * .058);
    if (scatter < .32 || r ** 4 > .66 + .34 * Math.sin(rot * 13 + .6)) continue;
    const a = rng() * TAU, n = 2 + rng() * (6 + 3 * scatter);
    const shade = Math.floor(94 + 132 * rng() + (scatter - .5) * 29);
    ctx.fillStyle = `rgb(${shade},${Math.floor(shade * .96)},${Math.floor(shade * .8)})`;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a - 1) * n * .69, y + Math.sin(a - 1) * n * .69);
    ctx.lineTo(x + Math.cos(a) * n * 1.34, y + Math.sin(a) * n * 1.34);
    ctx.lineTo(x + Math.cos(a + 1) * n * .76, y + Math.sin(a + 1) * n * .76);
    ctx.fill();
  }
  return texture(ctx);
}
function branchGeometry(a, b, radius, endRadius, sides = 6) {
  const direction = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(endRadius, radius, direction.length(), sides, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()));
  const c = a.clone().lerp(b, .5);
  return g.translate(c.x, c.y, c.z);
}
function pinePrototype(detailed) {
  const p = [], uv = [], ids = [];
  const b = [branchGeometry(new THREE.Vector3(0, -.018, 0), new THREE.Vector3(.008, 1, -.014), .026, .004, 7)];
  function spray(x, y, z, angle, r, q, vertical) {
    const c = Math.cos(angle), s = Math.sin(angle), o = p.length / 3;
    for (const [d, w] of [[0, -1], [r, -.84], [r, .84], [0, 1]]) {
      p.push(x + c * d - s * w * q * (vertical ? .16 : 1),
        y + d * .15 + w * q * (vertical ? .92 : .2), z + s * d + c * w * q * (vertical ? .16 : 1));
    }
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    ids.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const tiers = detailed ? 12 : 8;
  for (let tier = 0; tier < tiers; tier++) {
    const y = .26 + tier * .638 / (tiers - 1) + (rng() - .5) * .025;
    const count = detailed ? (tier < 7 ? 6 : 5) : 5, phase = rng() * TAU;
    for (let j = 0; j < count; j++) {
      const a = phase + j * TAU / count + (rng() - .5) * .42;
      const r = (.048 + .27 * ((1.04 - y) / .78) ** 1.04) * (.72 + rng() * .55);
      const dy = y + (rng() - .5) * .038, q = r * (.36 + rng() * .15);
      spray(0, dy, 0, a, r, q, false);
      if (detailed ? j % 2 || tier < 8 : j % 2 === 0) spray(0, dy - .013, 0, a + .12, r * .92, q * .62, true);
      if (detailed && tier < 6) {
        const tip = new THREE.Vector3(Math.cos(a) * r * .68, dy + r * .11, Math.sin(a) * r * .68);
        if (j % 2 === 0) b.push(branchGeometry(new THREE.Vector3(0, dy - .009, 0), tip, .0078, .0012, 4));
        spray(tip.x * .46, dy - .019, tip.z * .46, a + (j % 2 ? -.47 : .47), r * .53, q * .6, false);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ids); g.computeVertexNormals();
  return { bark: merge(b), foliage: g };
}
function broadPrototype(detailed) {
  const trunk = [], sheets = [];
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  trunk.push(branchGeometry(point(0, -.03, 0), point(.025, .56, -.01), .055, .025));
  trunk.push(branchGeometry(point(.025, .56, -.01), point(-.027, .88, .034), .027, .009));
  for (let i = 0; i < 8; i++) {
    const a = i * 2.399, x = Math.cos(a), z = Math.sin(a);
    const y = .36 + rng() * .38, w = .085 + rng() * .17;
    trunk.push(branchGeometry(point(.018, y, 0), point(x * w, y + .17, z * w), .027 - y * .019, .0048, 5));
    if (i < 5) trunk.push(branchGeometry(point(0, .08, 0), point(x * .14, -.005, z * .14), .026, .004, 5));
  }
  const clusters = detailed ? 34 : 17;
  for (let i = 0; i < clusters; i++) {
    const a = i * 2.399, h = mix(.54, 1.02, i / clusters), r = Math.sin((h - .48) / .59 * Math.PI) * (.14 + rng() * .145);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, size = .145 + .13 * rng();
    for (let j = 0; j < (detailed ? 3 : 2); j++) {
      sheets.push(new THREE.PlaneGeometry(size, size * (1 + rng() * .35))
        .rotateX(.3 + (j === 1 ? 1.2 : rng() * .72))
        .rotateY(a + j * 1.72).translate(x, h, z));
    }
  }
  return { bark: merge(trunk), foliage: merge(sheets) };
}
function woods(scene, wood) {
  const needles = material('#ffffff', { map: needleMap(), alphaTest: .35, side: THREE.DoubleSide, roughness: 1 });
  const leaves = material('#ffffff', { map: leafMap(), alphaTest: .48, side: THREE.DoubleSide, roughness: 1 });
  const bark = material('#6c5240', { map: wood, bumpMap: wood, bumpScale: .05 });
  const pines = [], broad = [], backdrop = [];
  const tints = ['#a9b65b', '#f7af49', '#ef782b', '#d85b29', '#8eaa56', '#eab95a'].map(c => new THREE.Color(c));
  function tree(s, lane, i) {
    const point = place(s, lane), at = nearest(point.x, point.z);
    if (at.distance < width(at.s) + 2.5 || at.s > bridgeStart - 5 && at.s < bridgeEnd + 5) return;
    const h = 8.5 + rng() ** .8 * 12.8;
    const color = new THREE.Color().setRGB(.63 + rng() * .54, .71 + rng() * .45, .65 + rng() * .4);
    const t = { x: point.x, y: terrainY(point.x, point.z, at) - .17, z: point.z, a: h * (.8 + rng() * .25), b: h, rotation: rng() * TAU, color };
    if (i % 5 === 0 || (i % 3 === 0 && s > stations[7])) {
      t.color = tints[Math.floor(rng() * tints.length)].clone().multiplyScalar(.76 + rng() * .39);
      broad.push(t);
    } else pines.push(t);
  }
  for (let i = 0; i < 480; i++) {
    const s = i * length / 480 + (rng() - .5) * 5, startArea = s < stations[9] || s > stations[25];
    const cottageGreen = s > stations[13] && s < stations[17];
    if (startArea || cottageGreen && i % 3 === 1 || i % 11 === 1) {
      const side = i % 2 ? -1 : 1;
      const extra = i % 9 === 1 ? 20 : 1;
      tree(s, (width(s) + 3.8 + rng() ** 2 * (18 + extra)) * side, i);
      if (startArea && i % 3 !== 1) tree(s, -(width(s) + 11 + rng() * 37) * side, i + 1);
    }
  }
  tree(-2, -14, 15);
  tree(13, 16, 26);
  tree(33, -15, 29);
  tree(stations[16] - 9, -15, 5);
  for (let i = 0; i < 1850; i++) {
    const x = -420 + rng() * 980, z = -685 + rng() * 986;
    const at = nearest(x, z);
    const d = at.distance;
    const valley = x > 103 && Math.abs(z - riverZ(x)) < 15;
    if (valley || d < 33 || (d < 64 && at.s > stations[9] && at.s < stations[25])) continue;
    const dense = fbm(x * .018, z * .018);
    if (d > 73 && dense < .34) continue;
    const y = terrainY(x, z, at), h = 5.5 + rng() * 13;
    const color = new THREE.Color().setHSL(.26 + rng() * .085, .25 + rng() * .2, .14 + rng() * .19);
    backdrop.push({ x, y, z, a: h * (.15 + rng() * .07), b: h, rotation: rng() * TAU, color });
  }
  const reducedPine = (function () {
    const pieces = [];
    for (let i = 0; i < 4; i++) {
      const w = 1.08 - i * .21;
      pieces.push(new THREE.ConeGeometry(w, .43, 7).rotateY(i * .48).translate(0, .31 + i * .163, 0));
    }
    return merge(pieces);
  })();
  const distantMat = new THREE.MeshLambertMaterial({ color: '#a6b8a0', flatShading: true });
  function treeChunks(data) {
    const chunks = new Map();
    for (const t of data) {
      const k = Math.floor(t.x / 50) + ',' + Math.floor(t.z / 50);
      if (!chunks.has(k)) chunks.set(k, []);
      chunks.get(k).push(t);
    }
    return chunks.values();
  }
  for (const group of treeChunks(backdrop)) instances(scene, reducedPine, distantMat, group, false);
  const groves = [];
  for (const [make, mat, set] of [[pinePrototype, needles, pines], [broadPrototype, leaves, broad]]) {
    const detailed = make(true), simplified = make(false);
    for (const group of treeChunks(set)) {
      const untinted = group.map(t => ({ ...t, color: white }));
      const near = [instances(scene, detailed.foliage, mat, group), instances(scene, detailed.bark, bark, untinted)];
      const far = [instances(scene, simplified.foliage, mat, group, false), instances(scene, simplified.bark, bark, untinted, false)];
      const x = group.reduce((sum, p) => sum + p.x, 0) / group.length;
      const z = group.reduce((sum, p) => sum + p.z, 0) / group.length;
      groves.push({ x, z, near, far });
    }
  }
  return eye => {
    for (const { x, z, near, far } of groves) {
      const close = (x - eye.x) ** 2 + (z - eye.z) ** 2 < 125 ** 2;
      near[0].visible = near[1].visible = close;
      far[0].visible = far[1].visible = !close;
    }
  };
}

function roadside(scene, wood, gray) {
  const greens = ['#506a21', '#779b2e', '#66842d', '#abc354', '#415c22', '#8ba642'].map(c => new THREE.Color(c));
  const base = [];
  const blades = [];
  for (let i = 0; i < 7; i++) {
    const angle = rng() * TAU, c = Math.cos(angle), s = Math.sin(angle);
    const h = .35 + rng() * .65, bend = .22 + rng() * .35, w = .045 + rng() * .06;
    const x = (rng() - .5) * .46, z = (rng() - .5) * .46, k = base.length / 3;
    base.push(x + c * w, 0, z + s * w, x - c * w, 0, z - s * w,
      x + s * bend * .38 - c * w * .45, h * .62, z - c * bend * .38 - s * w * .45,
      x + s * bend, h, z - c * bend, x + s * bend * .38 + c * w * .45, h * .62, z - c * bend * .38 + s * w * .45);
    blades.push(k, k + 1, k + 2, k, k + 2, k + 4, k + 4, k + 2, k + 3);
  }
  const grasses = [], stones = [], blooms = [], litter = [];
  const rockColors = ['#7e7e74', '#6d7176', '#575954', '#86836f', '#9b9686'].map(c => new THREE.Color(c));
  const blossomColors = ['#6578e0', '#ad8fe5', '#f4c941', '#f8e2a3'].map(c => new THREE.Color(c));
  const litterColors = ['#896038', '#ac782a', '#85542a', '#bc772b'].map(c => new THREE.Color(c));
  for (let i = 0; i < 13200; i++) {
    const s = rng() * length;
    if (s >= bridgeStart - 2 && s <= bridgeEnd + 2) continue;
    const side = rng() < .53 ? 1 : -1;
    const l = side * (width(s) + .26 + rng() ** 2 * 36);
    const p = place(s, l), near = nearest(p.x, p.z);
    if (near.distance < width(near.s) + .15) continue;
    const n = fbm(p.x * .11, p.z * .11);
    const y = terrainY(p.x, p.z, near);
    if (i < 850 && (n < .63 || side < 0)) {
      const a = .14 + rng() ** 3 * 2.0;
      stones.push({ x: p.x, y: y + a * .16, z: p.z, a, b: a * (.35 + rng() * .34), c: a * (.59 + rng()), rotation: rng() * TAU, color: rockColors[i % rockColors.length] });
    }
    if (n > .39 && (side === 1 || i % 3 || s > stations[9])) {
      const a = (.29 + rng() ** 2 * 1.3) * (.48 + n);
      grasses.push({ x: p.x, y: y - .04, z: p.z, a: a * .87, b: a, c: a * .87, rotation: rng() * TAU, color: greens[i % greens.length] });
      if (i % 9 === 0 && n > .49 && side > 0) blooms.push({
        x: p.x + .12, y: y + a * .62, z: p.z, a: .105 + rng() * .16, b: .105, rotation: rng() * TAU, color: blossomColors[i % 4]
      });
    }
    if (side < 0 && s < stations[9] && i % 3 === 0) {
      const size = .065 + rng() * .27;
      litter.push({ x: p.x, y: y + .026, z: p.z, a: size, b: .02, c: size * .63, rotation: rng() * TAU, color: litterColors[i % 4] });
    }
  }
  for (const [i, side, a] of [[0, -1, 7.8], [0, 1, 4.3], [2,-1,8], [3,1,5], [6,-1,6.8], [7,1,7], [22,-1,8], [23,1,5], [25,-1,6], [27,-1,4.5]]) {
    for (let j = 0; j < 6; j++) {
      const s = stations[i] + (j - 2.5) * 8;
      const p = place(s, side * (width(s) + a + rng() * 6));
      const y = terrainY(p.x, p.z);
      stones.push({ x: p.x, y: y + a * .22, z: p.z, a: a * (.5 + rng() * .42), b: a * (.43 + rng() * .58),
        c: a * (.54 + rng() * .54), color: rockColors[j % rockColors.length], rotation: rng() * TAU });
    }
  }
  const grassGeo = new THREE.BufferGeometry();
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(base, 3));
  grassGeo.setIndex(blades); grassGeo.computeVertexNormals();
  const grass = material(0xffffff, { side: THREE.DoubleSide });
  const rough = new THREE.IcosahedronGeometry(1, 1);
  const data = rough.attributes.position;
  for (let i = 0; i < data.count; i++) {
    const x = data.getX(i), y = data.getY(i), z = data.getZ(i);
    const scale = .78 + .12 * Math.sin(x * 15 + z * 8) + .09 * Math.cos(y * 14.5 + z * 12);
    data.setXYZ(i, x * scale, Math.max(-.55, y * scale + .13 * x), z * scale);
  }
  rough.computeVertexNormals();
  const rock = material('#c4bcae', { map: gray, bumpMap: gray, bumpScale: .21, flatShading: true });
  for (const [geometry, mat, items, casts] of [
    [grassGeo, grass, grasses, false], [rough, rock, stones, true],
    [new THREE.OctahedronGeometry(1, 0), material(0xffffff), blooms, false],
    [new THREE.OctahedronGeometry(1, 0), material(0xffffff), litter, false],
  ]) {
    const chunks = new Map();
    for (const t of items) {
      const key = Math.floor(t.x / 65) + ',' + Math.floor(t.z / 65);
      if (!chunks.has(key)) chunks.set(key, []);
      chunks.get(key).push(t);
    }
    for (const set of chunks.values()) instances(scene, geometry, mat, set, casts);
  }
  const log = material('#6e4832', { map: wood, bumpMap: wood, bumpScale: .12 });
  const cutWood = material('#bb8d4f', { map: wood });
  const pileAt = place(stations[5] + 12, -17);
  const pile = new THREE.Group();
  pile.position.copy(pileAt); pile.position.y = terrainY(pileAt.x, pileAt.z);
  pile.rotation.y = .53;
  scene.add(pile);
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 4 - r; i++) {
      const z = (i - (3 - r) * .5) * 1.02;
      add(pile, new THREE.CylinderGeometry(.54, .58, 5 - rng() * 1.2, 11).rotateZ(Math.PI / 2),
        [log, cutWood, cutWood], (rng() - .5) * 1.4, .55 + r * .88, z);
    }
  }
}

function buildFarm(scene, woodMap, stoneMap, roofMap) {
  const timber = material('#674735', { map: woodMap, bumpMap: woodMap, bumpScale: .09 });
  const weathered = material('#78634d', { map: woodMap, bumpMap: woodMap, bumpScale: .1 });
  const plaster = material('#efe2be', { map: stoneMap, bumpMap: stoneMap, bumpScale: .06 });
  const stone = material('#a6a198', { map: stoneMap, bumpMap: stoneMap, bumpScale: .08 });
  const roof = material('#9e4c29', { map: roofMap, bumpMap: roofMap, bumpScale: .16 });
  const darkRoof = material('#463b37', { map: roofMap, bumpMap: roofMap, bumpScale: .14 });
  const glass = material('#486681', { metalness: .34, roughness: .26 });
  const frameMat = material('#b49672', { map: woodMap });
  const straw = material('#c7a055', { map: woodMap, bumpMap: woodMap, bumpScale: .09 });
  const fenceData = [];
  function fence(start, end, side, offset) {
    let previous;
    for (let s = start; s < end; s += 4.6) {
      const p = place(s, side * (width(s) + offset));
      p.y = terrainY(p.x, p.z);
      fenceData.push({ x: p.x, y: p.y + .87, z: p.z, a: .33, b: 1.75, c: .36, rotation: rng() * .3 });
      if (previous) {
        const d = p.clone().sub(previous), c = p.clone().lerp(previous, .5);
        const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
        for (const elevation of [.61, 1.24]) fenceData.push({
          x: c.x, y: c.y + elevation, z: c.z, a: .22, b: d.length() + .14, c: .21, quaternion: q,
        });
      }
      previous = p;
    }
  }
  fence(stations[9] + 9, stations[13] + 15, 1, 2.2);
  fence(stations[10] - 12, stations[12] + 7, -1, 3.7);
  fence(stations[14] + 12, stations[17] + 7, -1, 2.75);
  fence(stations[22] + 14, stations[24] + 2, 1, 4.2);
  instances(scene, boxGeometry, weathered, fenceData);

  function window(group, x, y, z, rotated = false) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotated ? Math.PI / 2 : 0;
    group.add(g);
    box(g, timber, 0, 0, 0, 1.19, 1.46, .24);
    box(g, glass, 0, 0, .13, .98, 1.2, .10, false);
    box(g, frameMat, 0, 0, .20, .09, 1.27, .07);
    box(g, frameMat, 0, 0, .20, 1.04, .09, .07);
    box(g, frameMat, 0, -.70, .25, 1.35, .12, .38);
  }
  function house(s, lane, angle, scale, barn = false) {
    const p = place(s, lane);
    const g = new THREE.Group();
    g.position.set(p.x, terrainY(p.x, p.z) - .58, p.z);
    const f = frame(s);
    g.rotation.y = Math.atan2(f.tx, f.tz) + angle;
    g.scale.setScalar(scale);
    scene.add(g);
    const w = barn ? 13.9 : 10.7, depth = barn ? 8.5 : 7, h = barn ? 5.2 : 5.6;
    box(g, stone, 0, .34, 0, w + .16, 1.36, depth + .18);
    box(g, barn ? weathered : plaster, 0, h / 2 + .83, 0, w, h, depth);
    const slope = .58, run = depth / 2 + .68, ridge = h + .78 + Math.tan(slope) * run;
    for (const sign of [-1, 1]) {
      const r = box(g, barn ? darkRoof : roof, 0, ridge - Math.tan(slope) * run / 2, sign * run / 2,
        w + 1.3, .28, run / Math.cos(slope));
      r.rotation.x = sign * slope;
      box(g, timber, 0, h + .79, sign * (depth / 2 + .02), w + .12, .21, .26);
      for (let i = 0; i < 7; i++) {
        const x = mix(-w / 2, w / 2, i / 6);
        box(g, timber, x, h / 2 + .83, sign * (depth / 2 + .035), .23, h, .23);
        if (!barn && i < 6) {
          const beam = box(g, timber, x + w / 12, 2.09, sign * (depth / 2 + .06), .19, 2.47, .21);
          beam.rotation.z = (i % 2 ? 1 : -1) * .82;
        }
        if (i % 2 && sign > 0) window(g, x, barn ? 4.42 : 4.49, depth / 2 + .045);
      }
      box(g, timber, 0, 3.30, sign * (depth / 2 + .032), w, .21, .22);
      const shape = new THREE.Shape();
      shape.moveTo(-depth / 2, h + .7);
      shape.lineTo(depth / 2, h + .7); shape.lineTo(0, ridge - .16); shape.closePath();
      const gableMat = (barn ? weathered : plaster).clone();
      gableMat.side = THREE.DoubleSide;
      add(g, new THREE.ShapeGeometry(shape).rotateY(Math.PI / 2), gableMat, sign * w / 2, 0, 0);
      box(g, timber, sign * (w / 2 + .09), h + 1.7, 0, .17, 2, .17);
      if (sign === 1) window(g, w / 2 + .045, 4.2, 1.6, true);
    }
    box(g, timber, 0, 2.04, depth / 2 + .12, barn ? 2.7 : 1.42, 2.6, .28);
    box(g, stone, w * .25, ridge - .02, -1.2, .83, 2.54, .82);
    box(g, stone, w * .25, ridge + 1.23, -1.2, 1.0, .25, 1.0);
  }
  house(stations[10] + 15, -30, .1, 1.22);
  house(stations[11] + 7, -53, -.15, 1.03, true);
  house(stations[13] + 19, 27, -.31, 1.4, true);
  house(stations[15] + 27, 17, .13, 1.52, true);
  house(stations[17] + 5, 21, -.3, 1.06);
  house(stations[21] + 30, -54, .14, 1.0);
  house(stations[22] + 7, -43, -.2, 1.12);
  house(stations[22] + 43, -70, .4, .9, true);
  house(stations[23] + 26, 41, -.4, .90);
  for (let i = 0; i < 9; i++) {
    const p = place(stations[11] + 8 + i * 4.7, 20 + rng() * 11);
    add(scene, new THREE.CylinderGeometry(1.08, 1.08, 1.44, 16).rotateZ(Math.PI / 2), straw,
      p.x, terrainY(p.x, p.z) + 1, p.z).rotation.y = rng() * Math.PI;
  }
  const cream = material('#fff1ce'), ink = material('#25252b'), rosy = material('#c78e8c'), horns = material('#cab69a');
  const cattle = [];
  for (let i = 0; i < 7; i++) {
    const p = place(stations[10] + 6 + i * 8.3 + rng() * 3, -17.8 - rng() ** 2 * 17);
    const g = new THREE.Group();
    scene.add(g);
    g.position.set(p.x, terrainY(p.x, p.z), p.z); g.rotation.y = .1 + rng() * TAU;
    g.scale.setScalar(.77 + rng() * .33);
    ball(g, cream, 0, 1.24, 0, 1.18, .70, .64);
    ball(g, ink, -.4, 1.33, .43, .46, .50, .25);
    ball(g, ink, .34, 1.63, -.35, .37, .24, .35);
    ball(g, ink, -.52, 1.13, -.45, .51, .40, .22);
    for (const x of [-.7, .68]) for (const z of [-.37, .37]) {
      const leg = box(g, cream, x, .53, z, .26, 1.03, .23);
      leg.rotation.z = (rng() - .5) * .14;
      box(g, ink, x, .11, z, .29, .2, .26);
    }
    const neck = ball(g, cream, .88, 1.46, 0, .5, .62, .43);
    neck.rotation.z = -.27;
    const head = new THREE.Group(); head.position.set(1.16, 1.66, 0); g.add(head);
    ball(head, cream, .16, 0, 0, .49, .37, .34);
    ball(head, rosy, .49, -.12, 0, .24, .18, .30);
    for (const z of [-1, 1]) {
      ball(head, ink, .23, .04, z * .294, .073, .079, .047);
      ball(head, ink, -.1, .14, z * .36, .14, .08, .19);
      ball(head, horns, -.07, .28, z * .23, .068, .16, .068).rotation.x = z * .36;
    }
    const tail = new THREE.Group(); tail.position.set(-1.03, 1.57, 0); g.add(tail);
    box(tail, ink, -.14, -.34, 0, .09, .72, .09).rotation.z = -.38;
    ball(tail, ink, -.27, -.69, 0, .11, .16, .11);
    cattle.push({ head, tail, phase: rng() * TAU });
  }
  const sign = canvas(128, 128), c = sign;
  c.fillStyle = '#1e322c'; c.fillRect(0, 0, 128, 128);
  c.strokeStyle = '#d0c070'; c.lineWidth = 9; c.strokeRect(4, 4, 120, 120);
  c.fillStyle = '#c8ed65'; c.beginPath();
  c.moveTo(23, 51); c.lineTo(61, 51); c.lineTo(61, 27); c.lineTo(109, 64);
  c.lineTo(61, 101); c.lineTo(61, 77); c.lineTo(23, 77); c.closePath(); c.fill();
  const signTex = texture(sign);
  const signFace = material(0xffffff, { map: signTex, emissive: '#abcb5d', emissiveMap: signTex, emissiveIntensity: .52 });
  for (const [index, side, turn] of [[2, -1, 1], [3, 1, -1], [6, 1, -1], [9, 1, 1], [13, -1, 1], [14, -1, 1], [16, 1, -1], [23, -1, 1], [26, 1, -1]]) {
    for (let k = 0; k < (index === 14 ? 4 : 2); k++) {
      const s = stations[index] - 13 + k * 7;
      const p = place(s, side * (width(s) + 1.2));
      const f = frame(s), g = new THREE.Group();
      g.position.set(p.x, terrainY(p.x, p.z), p.z); g.rotation.y = Math.atan2(-f.tx, -f.tz);
      scene.add(g);
      box(g, timber, 0, 1.03, 0, .24, 2.1, .23);
      box(g, timber, 0, 2.16, 0, 1.8, 1.62, .2);
      const plate = add(g, new THREE.PlaneGeometry(1.68, 1.51), signFace, 0, 2.16, .103);
      plate.scale.x = turn;
    }
  }
  return cattle;
}

function buildBridge(scene, stoneMap, woodMap) {
  const wall = material('#a0a9a5', { map: stoneMap, bumpMap: stoneMap, bumpScale: .22 });
  const parapet = material('#8294a2', { map: stoneMap, bumpMap: stoneMap, bumpScale: .14 });
  const coping = material('#b4bdb5', { map: stoneMap });
  const metal = material('#504c42', { metalness: .56, roughness: .38 });
  const sleepers = material('#745d48', { map: woodMap });
  function linearBoxes(start, end, side, height, breadth, tall, mat, interval = 5) {
    const count = Math.ceil((end - start) / interval);
    for (let i = 0; i < count; i++) {
      const a = mix(start, end, i / count), b = mix(start, end, (i + 1) / count);
      const left = place(a, side * (width(a) - .15)), right = place(b, side * (width(b) - .15));
      const mid = left.clone().lerp(right, .5);
      const d = right.sub(left);
      const block = box(scene, mat, mid.x, mid.y + height, mid.z, breadth, tall, d.length() + .08);
      block.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize());
    }
  }
  linearBoxes(bridgeStart, bridgeEnd, -1, .65, .72, 1.26, parapet);
  linearBoxes(bridgeStart, bridgeEnd, -1, 1.32, .96, .25, coping);
  linearBoxes(bridgeStart, bridgeEnd, 1.12, .24, .49, .43, coping);
  linearBoxes(bridgeStart - 9, bridgeEnd + 7, .82, .21, .14, .16, metal, 4);
  linearBoxes(bridgeStart - 9, bridgeEnd + 7, .97, .21, .14, .16, metal, 4);
  for (let s = bridgeStart - 10; s <= bridgeEnd + 8; s += 1.28) {
    const p = place(s, width(s) * .89), f = frame(s);
    box(scene, sleepers, p.x, p.y + .091, p.z, 2.20, .12, .25, false).rotation.y = Math.atan2(f.tx, f.tz);
  }
  const count = 7;
  for (let i = 0; i < count; i++) {
    const s1 = mix(bridgeStart, bridgeEnd, i / count), s2 = mix(bridgeStart, bridgeEnd, (i + 1) / count);
    const a = place(s1), b = place(s2);
    const span = Math.hypot(b.x - a.x, b.z - a.z), radius = span * .405, spring = -13.6, bottom = -36;
    const profile = new THREE.Shape();
    profile.moveTo(-.22, -.10); profile.lineTo(span + .22, b.y - a.y - .10);
    profile.lineTo(span + .22, bottom); profile.lineTo(span * .5 + radius, bottom);
    profile.lineTo(span * .5 + radius, spring);
    for (let j = 1; j <= 18; j++) {
      const theta = j * Math.PI / 18;
      profile.lineTo(span * .5 + Math.cos(theta) * radius, spring + Math.sin(theta) * radius * 1.08);
    }
    profile.lineTo(span * .5 - radius, bottom); profile.lineTo(-.22, bottom); profile.closePath();
    const depth = width((s1 + s2) / 2) * 2 - .9;
    const geo = new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: false, curveSegments: 1 });
    const uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * .1, uv.getY(j) * .15);
    geo.translate(0, 0, -depth / 2);
    const arch = add(scene, geo, wall, a.x, a.y, a.z);
    arch.rotation.y = Math.atan2(a.z - b.z, b.x - a.x);
    for (const side of [-1, 1]) {
      const p = place(s1, side * (width(s1) - .38));
      const buttress = box(scene, parapet, p.x, p.y - 13.2, p.z, 1.28, 25.8, 2.64);
      const f = frame(s1); buttress.rotation.y = Math.atan2(f.tx, f.tz);
    }
  }
}

function buildWater(scene, stoneMap) {
  const ctx = canvas(160);
  const gradient = ctx.createLinearGradient(0, 0, 0, 160);
  gradient.addColorStop(0, '#acddda'); gradient.addColorStop(.48, '#5e99b2'); gradient.addColorStop(1, '#aad3d9');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 160, 160);
  for (let i = 0; i < 630; i++) {
    const x = rng() * 160, y = rng() * 160, w = 1 + rng() ** 1.6 * 15;
    ctx.fillStyle = i % 3 ? '#e2feff33' : '#20395140';
    ctx.fillRect(x, y, w, .3 + rng() * .45);
  }
  const map = repeatTexture(ctx);
  const mat = material('#81b1be', { map, bumpMap: map, bumpScale: .16, metalness: .23, roughness: .38, side: THREE.DoubleSide });
  const p = [], uv = [], ids = [];
  for (let x = 146, i = 0; x < 505; x += 4, i++) {
    const z = riverZ(x);
    p.push(x, -.78, z - 11.5, x, -.78, z + 11.5);
    uv.push(i * .34, 0, i * .34, 2.3);
    if (x + 4 < 505) ids.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  meshFrom(scene, mat, p, ids, uv);
  const origin = place(stations[4] + 12, 24.8);
  const g = new THREE.Group();
  const f = frame(stations[4] + 12);
  g.position.set(origin.x, terrainY(origin.x, origin.z) - .17, origin.z);
  g.rotation.y = Math.atan2(-f.nx, -f.nz);
  scene.add(g);
  const rock = material('#7e8a87', { map: stoneMap, bumpMap: stoneMap, bumpScale: .18, flatShading: true });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 10; i++) {
    const sign = i % 2 ? -1 : 1;
    add(g, geo, rock, sign * (3.2 + rng() * 4), 1 + rng() * 3, -3.7 + rng() * 6, 2.3 + rng() * 2, 3.8 + rng() * 3, 3 + rng() * 2).rotation.y = rng() * TAU;
  }
  const fallMap = map.clone(); fallMap.needsUpdate = true;
  fallMap.repeat.set(.55, 2.2);
  const fall = material('#cbe6e4', { map: fallMap, transparent: true, opacity: .81, side: THREE.DoubleSide, roughness: .46, emissive: '#a9dede', emissiveIntensity: .14 });
  for (let i = 0; i < 4; i++) {
    const cascade = add(g, new THREE.PlaneGeometry(1.04 + rng() * .57, 7.2), fall, i * .71 - 1.3, 3.15, rng() * .6, 1, 1, 1, false);
    cascade.rotation.x = -.24 - rng() * .1;
  }
  add(g, new THREE.CircleGeometry(1, 34).rotateX(-Math.PI / 2), mat, 0, -.03, 1.75, 2.7, 1, 4.6, false);
  const mist = canvas(96), mg = mist.createRadialGradient(48, 48, 0, 48, 48, 47);
  mg.addColorStop(0, '#e8fff36c'); mg.addColorStop(.45, '#c8e8df46'); mg.addColorStop(1, '#dff6f000');
  mist.fillStyle = mg; mist.fillRect(0, 0, 96, 96);
  const mistMap = texture(mist), sprites = [];
  for (let i = 0; i < 8; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistMap, depthWrite: false, transparent: true }));
    g.add(sprite); sprites.push(sprite);
  }
  return (t) => {
    map.offset.x = t * .029 % 1;
    fallMap.offset.y = t * .72 % 1;
    sprites.forEach((sprite, i) => {
      const phase = (i * .123 + t * .22) % 1;
      sprite.material.opacity = Math.sin(phase * Math.PI) * .64;
      sprite.position.set((i % 4 - 1.5) * 1.18 + Math.sin(i + t) * phase, phase * 2.8, 1.3 + phase * 2.2);
      sprite.scale.set(3 + phase * 2.6, 1.4 + phase * 1.6, 1);
    });
  };
}

export function makeScenery(scene) {
  const grass = grain('grass'), wood = grain('wood'), masonry = grain('masonry'), roof = grain('roof'), rock = grain('rock');
  const skyDome = sky(scene);
  buildTerrain(scene, grass);
  buildRoad(scene, masonry);
  const trees = woods(scene, wood);
  roadside(scene, wood, rock);
  const cattle = buildFarm(scene, wood, masonry, roof);
  buildBridge(scene, masonry, wood);
  const water = buildWater(scene, masonry);
  return (t, eye) => {
    skyDome.position.copy(eye);
    trees(eye);
    water(t);
    for (const { head, tail, phase } of cattle) {
      head.rotation.z = .24 * Math.sin(t * .68 + phase) - .23;
      tail.rotation.x = Math.sin(t * 2.3 + phase) ** 3 * .55;
    }
  };
}
