import * as THREE from '../../_shared/three.module.js';
import { randomSeed, noise, clamp } from './route.js';

export const color = hex => new THREE.Color(hex);
export const matte = (hex, options = {}) => new THREE.MeshStandardMaterial({ color: hex, roughness: .9, ...options });

function canvasPixels(width, height, fill) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const [r, g, b] = fill(x, y);
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return { canvas, ctx };
}

function texture(canvas, linear = false) {
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  if (!linear) map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function surfaceMaterials() {
  const rand = randomSeed(9201);
  const dirt = canvasPixels(512, 512, (x, y) => {
    const margin = Math.abs(x - 255.5) / 256;
    const lane = Math.exp(-((margin - .37) ** 2) / .007);
    const n = (noise(x / 34, y / 31) - .5) * 31 + (noise(x / 7, y / 6) - .5) * 28
      + (noise(x * .39, y * .41) - .5) * 24 + rand() * 25 - 12 + margin * 6 - lane * 11;
    return [144 + n, 91 + n * .75, 46 + n * .62];
  });
  for (let i = 0; i < 8500; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const width = rand() ** 2 * 6 + .35;
    dirt.ctx.fillStyle = rand() < .45 ? '#321c104b' : '#e2ab6d70';
    dirt.ctx.beginPath();
    dirt.ctx.ellipse(x, y, width, width * (.27 + rand() * .6), rand() * Math.PI, 0, Math.PI * 2);
    dirt.ctx.fill();
  }
  for (let i = 0; i < 580; i++) {
    const x = (rand() < .5 ? 0 : 512) + (rand() ** 2) * (rand() < .5 ? -125 : 125);
    const y = rand() * 512;
    dirt.ctx.save();
    dirt.ctx.translate(x, y);
    dirt.ctx.rotate(rand() * 6.3);
    dirt.ctx.fillStyle = ['#a16032', '#c5934e', '#836036', '#584120'][Math.floor(rand() * 4)];
    dirt.ctx.globalAlpha = .70;
    dirt.ctx.beginPath();
    dirt.ctx.moveTo(-2, 0);
    dirt.ctx.quadraticCurveTo(0, -8, 5, 0);
    dirt.ctx.quadraticCurveTo(0, 5, -2, 0);
    dirt.ctx.fill();
    dirt.ctx.restore();
  }
  const terrain = canvasPixels(256, 256, (x, y) => {
    const n = 175 + (noise(x * .034, y * .036) - .5) * 40 + (noise(x * .20, y * .20) - .5) * 55 + rand() * 36;
    return [n * 1.02, n, n * .88];
  });
  for (let i = 0; i < 2900; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    terrain.ctx.strokeStyle = rand() < .52 ? '#22241941' : '#f5e5b166';
    terrain.ctx.beginPath();
    terrain.ctx.moveTo(x, y);
    terrain.ctx.lineTo(x + (rand() - .5) * 3, y + rand() * 4 + 1);
    terrain.ctx.stroke();
  }
  const bark = canvasPixels(256, 256, (x, y) => {
    const n = (noise(x * .14, y * .017) - .5) * 56 + (noise(x * .44, y * .045) - .5) * 49 + rand() * 17;
    return [92 + n, 66 + n * .8, 44 + n * .62];
  });
  const wood = canvasPixels(256, 256, (x, y) => {
    const n = (noise(x * .20, y * .019) - .5) * 30 + (noise(x * .54, y * .030) - .5) * 33 + rand() * 13;
    const seam = x % 64 < 2 ? -40 : 0;
    return [117 + n + seam, 83 + n * .8 + seam, 54 + n * .66 + seam];
  });
  const stone = canvasPixels(256, 256, (x, y) => {
    const row = Math.floor(y / 43);
    const seam = x + (row % 2) * 31;
    const crack = y % 43 < 2 || seam % 64 < 2 ? -41 : 0;
    const block = (noise(Math.floor(seam / 64) + .27, row + .45) - .5) * 51;
    const n = (noise(x * .09, y * .07) - .5) * 38 + (noise(x * .34, y * .31) - .5) * 37 + rand() * 19;
    return [150 + n + block + crack, 149 + n + block + crack, 133 + n + block + crack];
  });
  const make = (surface, bumpScale, options = {}) => matte(0xffffff, {
    map: texture(surface.canvas), bumpMap: texture(surface.canvas, true), bumpScale, ...options
  });
  const rubber = canvasPixels(128, 128, (x, y) => {
    const channel = ((y + Math.abs(x - 64) * .45) % 15 < 4 || Math.abs(x - 64) < 3) ? -20 : 0;
    const base = 40 + channel + rand() * 9;
    return [base, base, base * 1.05];
  });
  return {
    ground: make(terrain, .18, { vertexColors: true }),
    dirt: make(dirt, .105, { vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    stone: make(stone, .19), wood: make(wood, .12), bark: make(bark, .23, { vertexColors: true }),
    rubber: make(rubber, .043), rock: make(terrain, .28, { vertexColors: true }),
    hill: make(terrain, .4, { vertexColors: true })
  };
}

export function mesh(geometry, material, parent, x = 0, y = 0, z = 0, shadows = true) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = shadows;
  object.receiveShadow = true;
  if (parent) parent.add(object);
  return object;
}

export function geometry(positions, indices, uv, tint) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (indices) geo.setIndex(indices);
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (tint) geo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  geo.computeVertexNormals();
  return geo;
}

export function cylinderBetween(a, b, base, tip, material, parent, faces = 7) {
  const delta = new THREE.Vector3().subVectors(b, a);
  const object = mesh(new THREE.CylinderGeometry(tip, base, delta.length(), faces), material, parent);
  object.position.copy(a).addScaledVector(delta, .5);
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  return object;
}

function appendGeometry(source, matrix, shade, data) {
  const offset = data.pos.length / 3;
  const pos = source.attributes.position;
  const uv = source.attributes.uv;
  const vertex = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    vertex.fromBufferAttribute(pos, i).applyMatrix4(matrix);
    data.pos.push(vertex.x, vertex.y, vertex.z);
    data.uv.push(uv ? uv.getX(i) : vertex.x, uv ? uv.getY(i) : vertex.z);
    const value = .86 + .18 * noise(vertex.x * 2, vertex.z * 2 + vertex.y);
    data.tint.push(shade.r * value, shade.g * value, shade.b * value);
  }
  if (source.index) for (const i of source.index.array) data.ids.push(i + offset);
  else for (let i = 0; i < pos.count; i++) data.ids.push(i + offset);
}

const tmp = new THREE.Object3D();
const unitTwig = new THREE.CylinderGeometry(.2, 1, 1, 6);
const cluster = new THREE.IcosahedronGeometry(1, 1);
const smallCluster = new THREE.IcosahedronGeometry(1, 0);
const treeData = () => ({ pos: [], uv: [], tint: [], ids: [] });
const endTree = data => geometry(data.pos, data.ids, data.uv, data.tint);

function appendBranch(data, a, b, radius, shade) {
  const direction = new THREE.Vector3().subVectors(b, a);
  tmp.position.copy(a).lerp(b, .5);
  tmp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
  tmp.scale.set(radius, direction.length(), radius);
  tmp.updateMatrix();
  appendGeometry(unitTwig, tmp.matrix, shade, data);
}

export function treeGeometry(kind, seed, distant = false) {
  const rnd = randomSeed(seed);
  const trunk = treeData();
  const leaves = treeData();
  const bark = color(kind === 'birch' ? 0xd8d6bd : 0x93816c);
  const lean = (rnd() - .5) * .57;
  const height = kind === 'pine' ? 12.4 : kind === 'birch' ? 11.1 : 10.2;
  const stem = y => new THREE.Vector3(lean * (y / height) ** 2, y, Math.sin(y * .22) * .32);
  let base = stem(0);
  for (let i = 1; i <= 5; i++) {
    const tip = stem(height * i / 5);
    const dx = tip.clone().sub(base);
    const radius = kind === 'birch' ? .27 : .44;
    const section = new THREE.CylinderGeometry(radius * (1 - i / 5) + .021, radius * (1 - (i - 1) / 5) + .021, dx.length() + .025, 8);
    tmp.position.copy(base).lerp(tip, .5);
    tmp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dx.normalize());
    tmp.scale.setScalar(1);
    tmp.updateMatrix();
    appendGeometry(section, tmp.matrix, bark, trunk);
    section.dispose();
    base = tip;
  }
  if (kind === 'pine') {
    for (let level = 0; level < 9; level++) {
      const y = 2.1 + level * 1.20;
      const start = stem(y);
      const arms = 7 - Math.floor(level / 4);
      const maxReach = 3.30 * (1 - level / 11) + .22;
      for (let i = 0; i < arms; i++) {
        const angle = i / arms * Math.PI * 2 + level * 1.57 + (rnd() - .5) * .49;
        const end = start.clone().add(new THREE.Vector3(Math.cos(angle) * maxReach, -.42 + rnd() * .94, Math.sin(angle) * maxReach));
        if (!distant) appendBranch(trunk, start, end, .078 * (1 - level * .077), bark);
        for (let j = 1; j < 5; j++) {
          const t = j / 4.55;
          const center = start.clone().lerp(end, t);
          const width = (.63 + Math.sin(t * Math.PI) * .31) * maxReach * .55 * (1 - t * .66);
          for (const side of [-1, 1]) {
            const shade = color([0x253e23, 0x36552b, 0x405a27, 0x29482e, 0x466735][Math.floor(rnd() * 5)]);
            const leafAngle = angle + side * (1.00 - t * .42);
            const lx = Math.cos(leafAngle);
            const lz = Math.sin(leafAngle);
            const spread = width * (.76 + rnd() * .5);
            const peak = center.clone().add(new THREE.Vector3(lx * spread * .48, .25 + rnd() * .38, lz * spread * .48));
            const k = leaves.pos.length / 3;
            const verts = [center, peak];
            for (let q = 0; q < 7; q++) {
              const a = leafAngle + (q - 3) * .31;
              const edge = spread * (q === 3 ? 1.26 : q % 2 === 0 ? .55 : .90);
              verts.push(center.clone().add(new THREE.Vector3(Math.cos(a) * edge, -.16 + rnd() * .24, Math.sin(a) * edge)));
            }
            for (const v of verts) {
              leaves.pos.push(v.x, v.y, v.z);
              leaves.tint.push(shade.r, shade.g, shade.b);
            }
            if (!distant) {
              for (let q = 2; q < 8; q++) leaves.ids.push(k + 1, k + q, k + q + 1, k, k + q + 1, k + q);
            } else if (j % 2 === 0) {
              leaves.ids.push(k + 1, k + 3, k + 5, k + 1, k + 5, k + 7, k, k + 3, k + 7);
            }
          }
        }
      }
    }
  } else {
    const isBirch = kind === 'birch';
    const palette = kind === 'copper' ? [0xb76825, 0xc68126, 0x9a451e, 0xdb963e, 0x9c5828]
      : kind === 'gold' ? [0xb19332, 0x886f26, 0xc9a235, 0x9f8a34, 0xceac4c]
      : [0x576727, 0x74813a, 0x48622a, 0x8d9749, 0x566b36];
    for (let i = 0; i < 13; i++) {
      const angle = i * 2.4;
      const spread = (isBirch ? 2.0 : 3.7) * Math.sin(.35 + i / 13 * 2.55) * (.71 + rnd() * .52);
      const y = 4.2 + i * .47;
      const start = stem(y - 2);
      const elbow = new THREE.Vector3(Math.cos(angle) * spread * .57, y - .05, Math.sin(angle) * spread * .57);
      const end = new THREE.Vector3(Math.cos(angle) * spread, y + 1.1 + rnd() * 1.2, Math.sin(angle) * spread);
      appendBranch(trunk, start, elbow, .22 - i * .010, bark);
      appendBranch(trunk, elbow, end, .12 - i * .005, bark);
      for (let j = 0; j < 7; j++) {
        const t = .50 + rnd() * .63;
        const twirl = j * 2.39;
        tmp.position.copy(elbow).lerp(end, t);
        tmp.position.x += Math.cos(twirl) * (.4 + rnd() * 1.17);
        tmp.position.z += Math.sin(twirl) * (.4 + rnd() * 1.17);
        tmp.position.y += (rnd() - .27) * 1.72;
        const radius = .54 + rnd() * (isBirch ? .50 : 1.02);
        tmp.rotation.set(rnd(), rnd() * 6.28, rnd() * .8);
        tmp.scale.set(radius, radius * (isBirch ? 1.6 : .81), radius * (.74 + rnd() * .5));
        tmp.updateMatrix();
        appendGeometry(distant || j > 4 ? smallCluster : cluster, tmp.matrix, color(palette[Math.floor(rnd() * palette.length)]), leaves);
      }
    }
  }
  return [endTree(trunk), endTree(leaves)];
}

export function rockGeometry(seed) {
  const base = new THREE.IcosahedronGeometry(1, 2);
  const pos = base.attributes.position;
  const tint = [];
  const tex = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = noise(x * 2.1 + seed, z * 2.7 + y * 2);
    const m = noise(x * 9 + y * 7, z * 13 + seed);
    const scale = .76 + n * .36;
    pos.setXYZ(i, x * scale, y * scale + (m - .5) * .085, z * scale);
    const shade = color(y > .14 && n > .53 ? 0x697047 : 0x7c8280);
    shade.multiplyScalar((.63 + m * .48) * (.67 + n * .54));
    tint.push(shade.r, shade.g, shade.b);
    tex.push(x * 1.5 + z * .53, y * 1.6 + z * .65);
  }
  base.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  base.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  base.computeVertexNormals();
  return base;
}

export function instances(parent, geo, material, transforms, casts = true) {
  if (!transforms.length) return null;
  const inst = new THREE.InstancedMesh(geo, material, transforms.length);
  for (let i = 0; i < transforms.length; i++) {
    const { x, y, z, turn, size, sx = size, sy = size, sz = size, lean = 0, tint } = transforms[i];
    tmp.position.set(x, y, z);
    tmp.rotation.set(0, turn, lean);
    tmp.scale.set(sx, sy, sz);
    tmp.updateMatrix();
    inst.setMatrixAt(i, tmp.matrix);
    if (tint) inst.setColorAt(i, tint);
  }
  inst.castShadow = casts;
  inst.receiveShadow = true;
  inst.computeBoundingSphere();
  parent.add(inst);
  return inst;
}

export function portrait(canvas) {
  const g = canvas.getContext('2d');
  g.translate(48, 48);
  g.fillStyle = '#152c2a';
  g.strokeStyle = '#f3d17f';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-37, -29); g.quadraticCurveTo(0, -50, 37, -29);
  g.lineTo(37, 16); g.quadraticCurveTo(29, 33, 0, 44);
  g.quadraticCurveTo(-29, 33, -37, 16); g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = '#bb6842';
  g.beginPath();
  g.moveTo(-23, -5); g.lineTo(-29, -28); g.quadraticCurveTo(-19, -36, -10, -19);
  g.quadraticCurveTo(0, -23, 10, -19); g.quadraticCurveTo(19, -36, 29, -28);
  g.lineTo(23, -5); g.quadraticCurveTo(25, 18, 0, 28);
  g.quadraticCurveTo(-25, 18, -23, -5); g.fill();
  g.fillStyle = '#ffe1ab';
  g.beginPath(); g.ellipse(0, 13, 19, 11, 0, 0, 7); g.fill();
  g.fillStyle = '#282f32';
  g.fillRect(-24, -13, 48, 12);
  g.fillStyle = '#8fe5ce';
  g.fillRect(-21, -11, 18, 7); g.fillRect(3, -11, 18, 7);
  g.fillStyle = '#42332c';
  g.beginPath(); g.ellipse(0, 8, 5, 3.5, 0, 0, 7); g.fill();
}
