import * as T from '../../_shared/three.module.js';

const TAU = Math.PI * 2;
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;

function randomSource(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(w, h, paint, srgb = true) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas);
  if (srgb) map.colorSpace = T.SRGBColorSpace;
  return map;
}

function grainMaps() {
  const dim = 512;
  const rand = randomSource(4441);
  const lattice = Float32Array.from({ length: 128 * 128 }, rand);
  const at = (x, y) => lattice[(y & 127) * 128 + (x & 127)];
  function noise(x, y) {
    const a = Math.floor(x), b = Math.floor(y);
    const px = x - a, py = y - b;
    const sx = px * px * (3 - 2 * px), sy = py * py * (3 - 2 * py);
    return mix(mix(at(a, b), at(a + 1, b), sx), mix(at(a, b + 1), at(a + 1, b + 1), sx), sy);
  }
  const values = new Uint8ClampedArray(dim * dim);
  const bumps = new Uint8ClampedArray(dim * dim);
  const rough = new Uint8ClampedArray(dim * dim);
  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      const i = y * dim + x;
      const a = x / dim, b = y / dim;
      const warp = noise(17 + a * 11, b * 11);
      const broad = noise(a * 6, b * 6 + 50);
      const mottled = noise(a * 19 + warp, b * 20 + 27);
      const grain = noise(a * 113 + 14, b * 113 + 53);
      const ridge = Math.pow(.5 + .5 * Math.sin(b * 70 + warp * 5 + a * 12), 9);
      const speck = rand();
      const pit = speck < .045 ? .25 + .75 * rand() : 0;
      values[i] = 221 + 34 * (broad - .5) + 24 * (mottled - .5) + 15 * (grain - .5) + (speck - .5) * 14 - ridge * 13 - pit * 37;
      bumps[i] = 145 + (grain - .5) * 75 + (mottled - .5) * 46 + (speck - .5) * 42 - pit * 105 - ridge * 16;
      rough[i] = 201 + 36 * (mottled - .5) + 31 * grain + 20 * pit;
    }
  }
  function texture(data, srgb, tint) {
    const map = canvasTexture(dim, dim, (ctx) => {
      const img = ctx.createImageData(dim, dim);
      for (let i = 0; i < data.length; i++) {
        const p = i * 4;
        img.data[p] = data[i];
        img.data[p + 1] = data[i] * tint[0];
        img.data[p + 2] = data[i] * tint[1];
        img.data[p + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    }, srgb);
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.anisotropy = 4;
    return map;
  }
  return {
    map: texture(values, true, [.92, .79]),
    bumpMap: texture(bumps, false, [1, 1]),
    roughnessMap: texture(rough, false, [1, 1]),
  };
}

function stoneBatch(material, group) {
  const positions = [], normals = [], uvs = [], colors = [], indices = [];
  const original = new T.Vector3();
  const inner = new T.Vector3();
  const rounded = new T.Vector3();
  const normal = new T.Vector3();

  function add(x, y, z, w, h, d, tint, bevel, angle, seed) {
    const g = new T.BoxGeometry(w, h, d, 4, 4, 4);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const radius = Math.min(bevel, w * .27, h * .27, d * .27);
    const extents = [w / 2, h / 2, d / 2];
    const color = new T.Color(tint);
    const offset = positions.length / 3;
    const cs = Math.cos(angle), sn = Math.sin(angle);
    for (let i = 0; i < p.count; i++) {
      original.fromBufferAttribute(p, i);
      for (let axis = 0; axis < 3; axis++) {
        const value = original.getComponent(axis);
        if (Math.abs(Math.abs(value) - extents[axis] * .5) < .0001) {
          const shoulder = Math.max(extents[axis] * .5, extents[axis] - radius * 1.11);
          original.setComponent(axis, Math.sign(value) * shoulder);
        }
      }
      inner.set(
        clamp(original.x, -extents[0] + radius, extents[0] - radius),
        clamp(original.y, -extents[1] + radius, extents[1] - radius),
        clamp(original.z, -extents[2] + radius, extents[2] - radius),
      );
      normal.copy(original).sub(inner).normalize();
      const broad = Math.sin(original.x * 5.1 + original.y * 3.3 + original.z * 4.5 + seed) *
        Math.sin(original.z * 4.2 - original.y * 5.2 + seed * 2);
      const chips = Math.pow(.5 + .5 * Math.sin(original.x * 7.1 - original.y * 3 + original.z * 6.2 + seed), 7);
      const inset = bevel * (broad * .17 - chips * .24);
      rounded.copy(inner).addScaledVector(normal, radius + inset);
      positions.push(x + rounded.x * cs + rounded.z * sn, y + rounded.y, z - rounded.x * sn + rounded.z * cs);
      const tilt = Math.sin(original.y * 10 + original.z * 5 + seed) * .036;
      normals.push(normal.x * cs + normal.z * sn + tilt, normal.y + tilt, -normal.x * sn + normal.z * cs);
      const scale = .54;
      if (n.getY(i)) uvs.push(original.x * scale + seed * .071, original.z * scale + seed * .123);
      else if (n.getX(i)) uvs.push(original.z * scale + seed * .071, original.y * scale + seed * .123);
      else uvs.push(original.x * scale + seed * .071, original.y * scale + seed * .123);
      const shade = 1 + broad * .095 - chips * .058 + rounded.y / h * .075;
      colors.push(color.r * shade, color.g * shade, color.b * shade);
    }
    for (const index of g.index.array) indices.push(offset + index);
    g.dispose();
  }

  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { add, finish };
}

function radialMap() {
  return canvasTexture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(.18, '#ffffffc7');
    gradient.addColorStop(.5, '#ffffff40');
    gradient.addColorStop(.77, '#ffffff13');
    gradient.addColorStop(1, '#ffffff00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

export function makeLighting(scene, renderer) {
  const sun = new T.DirectionalLight(0xffe4ba, 8.6);
  sun.position.set(4, 11, 4.65);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 11, bottom: -10, near: .4, far: 29 });
  sun.shadow.normalBias = .033;
  sun.shadow.bias = -.00022;
  sun.shadow.radius = 1.6;
  scene.add(sun, sun.target);
  scene.add(new T.HemisphereLight(0xffead4, 0xa87550, 1.48));

  const bounce = new T.PointLight(0xffba81, 14, 12, 2);
  bounce.position.set(1.8, 3.15, .75);
  scene.add(bounce);

  const panorama = canvasTexture(512, 256, (ctx, w, h) => {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, '#ffe3b5');
    base.addColorStop(.29, '#a57242');
    base.addColorStop(.5, '#412111');
    base.addColorStop(.66, '#733b17');
    base.addColorStop(1, '#25150c');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const bright = ctx.createRadialGradient(309, 61, 0, 309, 61, 115);
    bright.addColorStop(0, '#fffdf3');
    bright.addColorStop(.24, '#fff2d5');
    bright.addColorStop(.42, '#ffc77bc9');
    bright.addColorStop(1, '#ffad4700');
    ctx.fillStyle = bright;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffeed4';
    ctx.fillRect(48, 107, 29, 19);
    ctx.fillStyle = '#8d4e29';
    ctx.fillRect(408, 123, 48, 68);
  });
  panorama.mapping = T.EquirectangularReflectionMapping;
  const pmrem = new T.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(panorama).texture;
  panorama.dispose();
  pmrem.dispose();
  return { sun, environment };
}

export function buildTemple(scene) {
  const rand = randomSource(1476);
  const obstacles = [];
  const blocks = new T.Group();
  const gate = new T.Group();
  scene.add(blocks, gate);
  const grain = grainMaps();
  const stone = new T.MeshStandardMaterial({ ...grain, vertexColors: true, roughness: 1, bumpScale: .037 });
  const batch = stoneBatch(stone, blocks);
  const doorBatch = stoneBatch(stone, gate);
  const colors = [0xbe946e, 0xc99b74, 0xcfaa83, 0xbe9876, 0xd3ac82, 0xb98e6b, 0xc5976f, 0xc59e79];
  const floors = [0xb59576, 0xb69474, 0xc19b74, 0xbf9b78, 0xc29f7e, 0xab886c];
  const choose = list => list[Math.floor(rand() * list.length)];
  function block(x, y, z, w, h, d, color = choose(colors), bevel = .045, angle = 0, dest = batch) {
    dest.add(x, y, z, w, h, d, color, bevel, angle, rand() * 128);
  }
  function border(x0, x1, z0, z1, isGate = false) {
    obstacles.push({ x0, x1, z0, z1, gate: isGate });
  }
  function course(a, b, y, h, wall, axis, row) {
    const length = b - a;
    if (length <= 0) return;
    const count = Math.max(1, Math.round(length / 1.56));
    let edge = a;
    for (let i = 0; i < count; i++) {
      const next = i === count - 1 ? b : a + length * (i + 1) / count + (rand() - .5) * .53;
      const depth = .71 + rand() * .105;
      const shift = (rand() - .5) * .044;
      const mid = (edge + next) / 2;
      const width = next - edge - (.019 + rand() * .026);
      if (axis === 'x') block(mid, y + shift, wall, width, h, depth, choose(colors), .052 + rand() * .022, (rand() - .5) * .024);
      else block(wall, y + shift, mid, depth, h, width, choose(colors), .052 + rand() * .022, (rand() - .5) * .024);
      edge = next;
    }
    if (row === 0) {
      if (axis === 'x') block((a + b) / 2, .13, wall, length - .05, .25, .92, 0xa47350, .038);
      else block(wall, .13, (a + b) / 2, .92, .25, length - .05, 0xa47350, .038);
    }
  }
  const east = 6.15, west = -6.15, north = -5.97, south = 6.47;
  const passages = [[-4.44, -3.08], [.78, 2.66], [4.18, 5.27]];
  const eastNiche = [-4.75, -3.6];
  const westNiche = [-1.53, -.1];
  const seamMaterial = new T.MeshStandardMaterial({ color: 0x745039, roughness: 1 });
  function backing(x, y, z, w, h, d) {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), seamMaterial);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  function solidCourse(a, b, y, h, wall, axis, openings) {
    let from = a;
    for (const [left, right] of [...openings, [b, b]]) {
      if (left > from) {
        if (axis === 'x') backing((from + left) * .5, y, wall, left - from, h, .52);
        else backing(wall, y, (from + left) * .5, .52, h, left - from);
      }
      from = right;
    }
  }
  solidCourse(west, east, 1.28, 2.56, north, 'x', passages);
  solidCourse(north, south, 1.28, 2.56, east, 'z', [eastNiche]);
  solidCourse(north, south, 1.28, 2.56, west, 'z', [westNiche]);
  solidCourse(west, east, 3.43, 1.77, north, 'x', []);
  solidCourse(north, south, 3.43, 1.77, east, 'z', []);
  solidCourse(north, south, 3.43, 1.77, west, 'z', []);
  solidCourse(west, east, 2.13, 4.26, south, 'x', []);
  for (let row = 0; row < 5; row++) {
    const y = .425 + row * .852;
    if (row < 3) {
      let from = west - .1;
      passages.forEach(([a, b]) => {
        course(from, a, y, .833, north, 'x', row);
        from = b;
      });
      course(from, east + .1, y, .833, north, 'x', row);
      course(north, eastNiche[0], y, .833, east, 'z', row);
      course(eastNiche[1], south, y, .833, east, 'z', row);
      course(north, westNiche[0], y, .833, west, 'z', row);
      course(westNiche[1], south, y, .833, west, 'z', row);
    } else {
      course(west - .15, east + .15, y, .833, north, 'x', row);
      course(north, south, y, .833, east, 'z', row);
      course(north, south, y, .833, west, 'z', row);
    }
    course(west, east, y, .833, south, 'x', row);
  }
  border(west, .78, north - .4, north + .38);
  border(2.66, east, north - .4, north + .38);
  border(.78, 2.66, north - .22, north + .22, true);

  function doorway(a, b, z, axis = 'x', active = false) {
    const center = (a + b) / 2;
    const width = b - a;
    function piece(u, y, w, h, depth, color, shift = 0) {
      if (axis === 'x') block(u, y, z + shift, w, h, depth, color, .045);
      else block(z + shift, y, u, depth, h, w, color, .045);
    }
    const trim = active ? 0xc29a70 : 0xb1835c;
    for (const u of [a - .14, b + .14]) {
      piece(u, .15, .39, .28, 1.07, 0xa77a54);
      piece(u, .78, .34, .97, .89, trim);
      piece(u, 1.85, .36, 1.13, .93, trim);
    }
    piece(center, 2.59, width + .79, .26, .94, trim);
    piece(center, 2.81, width + .99, .16, 1.04, 0xb88e67);
    piece(center, .081, width + .31, .145, 1.08, 0xac8867);
  }

  const black = new T.MeshBasicMaterial({ color: 0x170b07 });
  function alcove(a, b, wall, axis, sign) {
    doorway(a, b, wall, axis);
    const w = b - a;
    const mid = (a + b) / 2;
    const back = wall + 1.15 * sign;
    const darkness = new T.Mesh(new T.PlaneGeometry(w + .12, 2.52), black);
    if (axis === 'x') darkness.position.set(mid, 1.26, back);
    else {
      darkness.position.set(back, 1.26, mid);
      darkness.rotation.y = -sign * Math.PI / 2;
    }
    scene.add(darkness);
    for (const edge of [a, b]) {
      for (let i = 0; i < 3; i++) {
        if (axis === 'x') block(edge, .42 + i * .84, wall + .58 * sign, .3, .825, 1.21, 0x8f644b);
        else block(wall + .58 * sign, .42 + i * .84, edge, 1.21, .825, .3, 0x8f644b);
      }
    }
  }
  alcove(...passages[0], north, 'x', -1);
  alcove(...passages[2], north, 'x', -1);
  alcove(...westNiche, west, 'z', -1);
  alcove(...eastNiche, east, 'z', 1);

  doorway(...passages[1], north, 'x', true);
  for (let row = 0; row < 3; row++) {
    block(1.72, .45 + row * .82, north - .02, 1.81, .805, .35, row === 1 ? 0xa47850 : 0x997047, .039, 0, doorBatch);
    for (const x of [.51, 2.94]) {
      for (const z of [-6.66, -7.83, -9.02]) block(x, .43 + row * .86, z, .53, .833, 1.16, choose(colors));
    }
  }
  border(-6.3, .77, -10.2, north);
  border(2.68, 6.3, -10.2, north);
  border(.77, 2.68, -10.2, -9.66);
  block(1.72, 2.72, -7.96, 2.8, .33, 4.38, 0xa47755, .045);
  block(1.72, 1.34, -9.81, 2.4, 2.7, .32, 0xb5855b, .055);

  const under = new T.Mesh(new T.BoxGeometry(14.5, .17, 18.8), new T.MeshStandardMaterial({ color: 0x674332, roughness: 1 }));
  under.position.set(0, -.21, -1.45);
  under.receiveShadow = true;
  scene.add(under);
  for (let j = 0; j < 9; j++) {
    let left = -6.13;
    for (let i = 0; i < 8; i++) {
      const right = i === 7 ? 6.13 : -6.13 + (i + 1) * 1.53 + (rand() - .5) * .42 + .09 * (j % 2);
      const z = -5.99 + (j + .5) * 1.39;
      block((left + right) / 2, -.060 + rand() * .038, z + (rand() - .5) * .018,
        right - left - .025, .151, 1.39 - (.018 + rand() * .024), choose(floors), .033 + rand() * .015, (rand() - .5) * .028);
      left = right;
    }
  }
  for (let j = 0; j < 3; j++) {
    block(1.7, -.053, -6.62 - j * 1.31, 2.22, .17, 1.26, choose(floors), .042);
  }

  const roofY = 4.37;
  function roof(x0, x1, z0, z1) {
    backing((x0 + x1) / 2, roofY + .018, (z0 + z1) / 2, x1 - x0, .17, z1 - z0);
    const nx = Math.ceil((x1 - x0) / 1.93), nz = Math.ceil((z1 - z0) / 1.62);
    const w = (x1 - x0) / nx, d = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) block(x0 + w * (i + .5), roofY, z0 + d * (j + .5), w - .005, .29, d - .005, choose(colors), .035);
    }
  }
  roof(-6.58, .54, -6.42, 6.8);
  roof(5.32, 6.58, -6.42, 6.8);
  roof(.54, 5.32, -6.42, -2.03);
  roof(.54, 5.32, 3.65, 6.8);
  for (const x of [.52, 5.29]) block(x, 4.19, .8, .29, .36, 5.84, 0xae7c54, .042);
  for (const z of [-2.02, 3.63]) block(2.94, 4.19, z, 4.89, .36, .28, 0xb98a61, .045);
  for (const x of [-5.79, 5.8]) block(x, 3.99, .34, .38, .26, 12.3, 0xaa7854, .038);
  for (const z of [-5.65, 6.22]) block(0, 4.02, z, 11.77, .26, .33, 0xb18059, .04);

  const pillarData = [
    [.32, 2.12, 1.17, true],
    [2.96, -2.77, 1.18, true],
    [-3.36, 1.62, 1.06, false],
    [-3.43, -2.74, 1.02, false],
    [4.76, 1.53, 1.02, false],
    [-4.9, 4.78, .87, false],
  ];
  for (const [x, z, width, central] of pillarData) {
    backing(x, 2.1, z, width - .082, 4.2, width - .091);
    block(x, .107, z, width + .47, .214, width + .45, 0x9d6c4a, .068);
    block(x, .277, z, width + .24, .157, width + .22, 0xbe976f, .043);
    const courses = [[.79, .87], [1.78, 1.07], [2.83, 1.00], [3.67, .66]];
    courses.forEach(([y, height], i) => {
      block(x, y, z, width + (rand() - .5) * .042, height, width + (rand() - .5) * .038,
        central && i === 1 ? 0xc79b77 : choose(colors), .077 + rand() * .026, central && i === 1 ? 0 : (rand() - .5) * .05);
    });
    block(x, 4.054, z, width + .24, .20, width + .24, 0xb4845b, .059);
    block(x, 4.196, z, width + .45, .17, width + .44, 0xbc8a5e, .048);
    border(x - width * .57, x + width * .57, z - width * .57, z + width * .57);
  }

  block(4.73, .37, -3.76, 1.56, .71, .76, 0x9f785b, .071, -.03);
  block(4.73, .76, -3.77, 1.47, .16, .83, 0xaa8060, .045, -.03);
  border(3.96, 5.51, -4.16, -3.37);
  block(-5.37, .256, -3.62, 1.08, .47, 1.34, 0x996744, .082, .1);
  border(-5.95, -4.87, -4.22, -3.04);

  const stain = radialMap();
  function shadow(x, z, sx, sz, alpha = .58) {
    const mesh = new T.Mesh(new T.PlaneGeometry(sx, sz), new T.MeshBasicMaterial({
      color: 0x3c1a0e, map: stain, transparent: true, opacity: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, .039, z);
    scene.add(mesh);
  }
  pillarData.forEach(([x, z, w]) => shadow(x, z, w * 2.45, w * 2.42, .7));

  const clayMap = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c5a182';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      const y = rand() * h;
      ctx.fillStyle = rand() < .6 ? '#311e1410' : '#fce9bd10';
      ctx.fillRect(0, y, w, rand() * 2.5 + .2);
    }
    for (let i = 0; i < 5600; i++) {
      ctx.fillStyle = rand() < .65 ? '#47211122' : '#ffe3b627';
      ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 1.8, .6 + rand());
    }
  });
  clayMap.wrapS = T.RepeatWrapping;
  clayMap.anisotropy = 4;
  const jars = [
    [-2.74, 1.89, .72, .32, 0xad846b, 0], [3.87, -2.10, .66, .27, 0xe2b899, 0],
    [4.19, -.63, .78, .34, 0xce9a77, 1], [4.03, -2.86, 1.12, .47, 0xb68a6e, 2],
    [-4.55, -4.94, .54, .23, 0xb69472, 1], [-2.88, -5.3, .71, .3, 0xa97654, 0],
    [5.19, -4.9, .53, .23, 0xcb916b, 1], [-4.66, 4.41, .99, .43, 0x895739, 2],
    [-5.12, -.49, .8, .37, 0xc49771, 1], [.11, -4.62, .53, .23, 0xc4926f, 0],
    [2.35, -8.65, .57, .28, 0xa7724d, 1],
  ];
  for (const [x, z, h, width, color, shape] of jars) {
    const body = makeJar(grain.bumpMap, clayMap, rand, h, width, color, shape);
    body.position.set(x, .028, z);
    body.rotation.y = rand() * TAU;
    scene.add(body);
    shadow(x + .035, z + .03, width * 3.75, width * 3.75, .78);
    if (h > .71) border(x - width * .75, x + width * .75, z - width * .75, z + width * .75);
  }

  const chipMat = new T.MeshStandardMaterial({ roughness: .93 });
  const chips = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), chipMat, 193);
  chips.receiveShadow = true;
  const dummy = new T.Object3D();
  const chipColors = [0x8f6444, 0xa97750, 0x795239, 0xb78c65, 0xc39a71];
  const piles = [[1.15, 2.95], [3.85, -1.67], [-3.3, 2.29], [4.9, -3.11], [5.49, .9], [-4.02, -3.22], [.1, -4.25], [-5.15, 4.7], [2.62, 5.61], [4.2, 3.6], [-5.15, .85]];
  for (let i = 0; i < chips.count; i++) {
    const [baseX, baseZ] = piles[i % piles.length];
    const size = Math.pow(rand(), 3) * .073 + .009;
    dummy.position.set(baseX + (rand() - .5) * .83, .027 + size * .22, baseZ + (rand() - .5) * .81);
    dummy.scale.set(size * (1 + rand() * .8), size * (.3 + rand() * .55), size);
    dummy.rotation.set(rand(), rand() * TAU, rand());
    dummy.updateMatrix();
    chips.setMatrixAt(i, dummy.matrix);
    chips.setColorAt(i, new T.Color(choose(chipColors)));
  }
  scene.add(chips);

  const cracks = [];
  function fissure(x, y, z, length, direction, face, width) {
    let u = 0, v = 0;
    const segments = 4 + Math.floor(rand() * 4);
    const coords = (a, b) => {
      if (face === 'floor') return [x + a, y, z + b];
      if (face === 'east') return [x, y + b, z + a];
      return [x + a, y + b, z];
    };
    for (let i = 0; i < segments; i++) {
      const a = u + Math.cos(direction) * length / segments + (rand() - .5) * .084;
      const b = v + Math.sin(direction) * length / segments + (rand() - .5) * .084;
      const size = width * (1 - i / (segments + .8));
      const du = b - v, dv = u - a;
      const normalizer = size / Math.max(.001, Math.hypot(du, dv));
      const p = coords(u + du * normalizer, v + dv * normalizer);
      const q = coords(u - du * normalizer, v - dv * normalizer);
      const r = coords(a, b);
      cracks.push(...p, ...q, ...r);
      u = a;
      v = b;
    }
  }
  fissure(2.66, 2.29, -2.166, .58, -1.22, 'front', .015);
  fissure(.18, 1.28, 2.73, .56, 1.18, 'front', .012);
  fissure(-3.57, 1.39, 2.15, .75, 1.13, 'front', .016);
  for (let i = 0; i < 34; i++) {
    const x = -5.8 + rand() * 11.6, z = -5.35 + rand() * 11.1;
    fissure(x, .042, z, .16 + rand() * .4, rand() * TAU, 'floor', .003 + rand() * .009);
  }
  const crackGeo = new T.BufferGeometry();
  crackGeo.setAttribute('position', new T.Float32BufferAttribute(cracks, 3));
  const crack = new T.Mesh(crackGeo, new T.MeshBasicMaterial({ color: 0x5e3825, side: T.DoubleSide, transparent: true, opacity: .35, depthWrite: false }));
  scene.add(crack);

  batch.finish();
  doorBatch.finish();
  const doorGlow = new T.PointLight(0xffbd68, 0, 8, 2);
  doorGlow.position.set(1.72, 1.5, -7.67);
  scene.add(doorGlow);

  const passageMarker = new T.Mesh(new T.PlaneGeometry(1.65, 2.25), new T.MeshBasicMaterial({
    map: stain, color: 0xffad3b, transparent: true, opacity: .26, blending: T.AdditiveBlending, depthWrite: false,
  }));
  passageMarker.position.set(1.72, 1.35, -9.59);
  scene.add(passageMarker);
  return {
    first: new T.Vector3(.32, 1.67, 2.733),
    second: new T.Vector3(2.96, 1.68, -2.162),
    obstacles, gate, doorGlow,
  };
}

function makeJar(bumpMap, map, rand, height, width, color, shape) {
  const profiles = [
    [[.42, .02], [.52, .1], [.78, .22], [.99, .44], [1, .57], [.87, .72], [.56, .83], [.42, .89], [.43, .96], [.53, .97], [.53, 1], [.39, 1], [.36, .93], [.36, .82], [.46, .73], [.47, .28], [.25, .12]],
    [[.32, .02], [.47, .11], [.75, .24], [.95, .48], [1, .65], [.8, .77], [.52, .82], [.44, .89], [.51, .97], [.57, .99], [.55, 1], [.41, 1], [.4, .93], [.36, .83], [.55, .7], [.52, .26], [.24, .17]],
    [[.53, .02], [.69, .08], [.82, .23], [.98, .45], [1, .62], [.93, .77], [.73, .92], [.74, .96], [.83, .96], [.84, .99], [.78, 1], [.68, .99], [.64, .91], [.74, .79], [.83, .56], [.68, .17], [.31, .10]],
  ];
  const profile = profiles[shape].map(([r, y]) => new T.Vector2(r * width, y * height));
  const mat = new T.MeshStandardMaterial({ color, map, bumpMap, bumpScale: .032, roughness: .86, side: T.DoubleSide });
  const geo = new T.LatheGeometry(profile, 38);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getX(i), p.getZ(i));
    const wave = 1 + Math.sin(angle * 3 + p.getY(i) * 3.7) * .028 + Math.cos(angle * 7) * .019;
    p.setXYZ(i, p.getX(i) * wave, p.getY(i), p.getZ(i) * wave);
  }
  geo.computeVertexNormals();
  const jar = new T.Mesh(geo, mat);
  jar.castShadow = jar.receiveShadow = true;
  if (shape === 0 && rand() > .38) {
    for (const side of [-1, 1]) {
      const path = new T.CatmullRomCurve3([
        new T.Vector3(side * width * .40, height * .9, 0),
        new T.Vector3(side * width * .76, height * .88, 0),
        new T.Vector3(side * width * .97, height * .79, 0),
        new T.Vector3(side * width * .86, height * .68, 0),
      ]);
      jar.add(new T.Mesh(new T.TubeGeometry(path, 13, width * .089, 7), mat));
    }
  }
  return jar;
}

export function makeGold(environment) {
  const tooling = canvasTexture(256, 256, (ctx, w, h) => {
    const rand = randomSource(2719);
    ctx.fillStyle = '#aaa39a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 11000; i++) {
      const n = Math.floor(70 + rand() * 145);
      ctx.fillStyle = `rgba(${n},${n},${n},.42)`;
      ctx.fillRect(rand() * w, rand() * h, .3 + rand() * 2.8, .25 + rand() * 1.6);
    }
    for (let i = 0; i < 125; i++) {
      ctx.strokeStyle = i % 2 ? '#e6dac745' : '#3e342334';
      ctx.lineWidth = .35 + rand() * .56;
      const y = rand() * h, x = rand() * w;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rand() * 23, y + rand() * 1.5);
      ctx.stroke();
    }
  }, false);
  tooling.wrapS = tooling.wrapT = T.RepeatWrapping;
  const metal = (color, roughness, used = true) => new T.MeshStandardMaterial({
    color, roughness, metalness: .84, envMap: environment, envMapIntensity: 1.7,
    bumpMap: used ? tooling : null, bumpScale: .023, side: T.DoubleSide,
  });
  return {
    base: metal(0x9d5722, .43),
    rim: metal(0xe2a94b, .28),
    edge: metal(0xc78329, .32),
    shade: metal(0x60300f, .54),
    lens: metal(0xe9a131, .19, false),
    engrave: metal(0x885018, .49),
  };
}

function ring(radius, tube, z, mat, group) {
  const mesh = new T.Mesh(new T.TorusGeometry(radius, tube, 9, 64), mat);
  mesh.position.z = z;
  group.add(mesh);
  return mesh;
}

function lathe(points, material, axis, segments = 60) {
  const g = new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), segments);
  if (axis === 'z') g.rotateX(Math.PI / 2);
  return new T.Mesh(g, material);
}

function pointedRay(length, spread, offset, fancy = false, hand = 1) {
  const points = fancy ? [
    [-spread, offset, .012],
    [-spread * .84, offset + length * .36, .03],
    [-spread * .26 + hand * .035, offset + length * .6, .045],
    [hand * .075, offset + length * .76, .065],
    [hand * .054, offset + length * .91, .09],
    [hand * .087, offset + length, .11],
    [spread * .65 + hand * .035, offset + length * .89, .067],
    [spread * .92 + hand * .055, offset + length * .72, .055],
    [spread * .65 + hand * .039, offset + length * .50, .04],
    [spread * .88, offset + length * .27, .022],
    [spread, offset, .009],
  ] : [
    [-spread, offset, .012],
    [-spread * .64, offset + length * .25, .02],
    [0, offset + length, .028],
    [spread * .57, offset + length * .26, .031],
    [spread, offset, .008],
  ];
  const ridge = [fancy ? hand * .047 : .005, offset + length * .42, fancy ? .115 : .066];
  const geo = new T.BufferGeometry();
  const positions = [];
  const uvs = [];
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    positions.push(...ridge, ...b, ...a);
    uvs.push(.5, .42, .5 + b[0] / (spread * 3.5), (b[1] - offset) / length, .5 + a[0] / (spread * 3.5), (a[1] - offset) / length);
    geo.addGroup(i * 3, 3, i < points.length / 2 ? 0 : 1);
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function joinRays(rays, materials) {
  const positions = [], normals = [], uvs = [];
  const geo = new T.BufferGeometry();
  for (let material = 0; material < materials.length; material++) {
    const start = positions.length / 3;
    for (const { ray, angle, scaleY = 1, scaleZ = 1 } of rays) {
      const cs = Math.cos(angle), sn = Math.sin(angle);
      const { position, normal, uv } = ray.attributes;
      for (const group of ray.groups) {
        if (group.materialIndex !== material) continue;
        for (let i = group.start; i < group.start + group.count; i++) {
          const x = position.getX(i), y = position.getY(i) * scaleY;
          const nx = normal.getX(i), ny = normal.getY(i) / scaleY;
          positions.push(x * cs - y * sn, x * sn + y * cs, position.getZ(i) * scaleZ);
          normals.push(nx * cs - ny * sn, nx * sn + ny * cs, normal.getZ(i) / scaleZ);
          uvs.push(uv.getX(i), uv.getY(i));
        }
      }
    }
    geo.addGroup(start, positions.length / 3 - start, material);
  }
  rays.forEach(({ ray }) => ray.dispose());
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  return new T.Mesh(geo, materials);
}

export function makeSeal(scene, gold, position, scale, mark = false) {
  const root = new T.Group();
  root.position.copy(position);
  root.scale.setScalar(scale);
  scene.add(root);
  const pieces = new T.Group();
  const wings = new T.Group();
  root.add(pieces, wings);
  const matte = new T.MeshStandardMaterial({ color: 0x816446, roughness: .91, side: T.DoubleSide });
  const matteDark = new T.MeshStandardMaterial({ color: 0x64432d, roughness: .96, side: T.DoubleSide });
  const matteLight = new T.MeshStandardMaterial({ color: 0x876748, roughness: .94, side: T.DoubleSide });
  const rayMats = mark ? [matteLight, matteDark] : [gold.rim, gold.base];
  const lip = mark ? matte : gold.rim;
  const rayCount = 16;
  const rays = Array.from({ length: rayCount }, (_, i) => {
    const long = i % 2 === 0;
    const ray = pointedRay((long ? .349 : .201) * (i === 0 ? 1.14 : 1), long ? .075 : .054, .162);
    return { ray, angle: i * TAU / rayCount, scaleY: mark ? .89 + (i % 3) * .06 : 1, scaleZ: mark ? .31 : 1 };
  });
  pieces.add(joinRays(rays, rayMats));
  const base = lathe([[0, .009], [.167, .007], [.211, .019], [.226, .041], [.224, .069], [.21, .087], [.169, .089], [.148, .075], [0, .073]], mark ? matteDark : gold.base, 'z');
  pieces.add(base);
  ring(.221, .012, .067, lip, pieces);
  ring(.209, .0055, .083, mark ? matteDark : gold.shade, pieces);
  ring(.168, .008, .089, lip, pieces);
  ring(.158, .0043, .088, mark ? matteDark : gold.shade, pieces);
  const lens = lathe([
    [0, .089], [.139, .088], [.154, .092], [.152, .101], [.142, .119], [.122, .136], [.091, .147], [.052, .155], [.020, .158], [0, .159],
  ], mark ? matteLight : gold.lens, 'z');
  if (mark) lens.scale.z = .73;
  pieces.add(lens);

  if (!mark) {
    const strokes = [];
    const engravingRand = randomSource(79);
    const polar = (r, a) => new T.Vector3(Math.sin(a) * r, Math.cos(a) * r, .093);
    for (let i = 0; i < 28; i++) {
      const angle = i * TAU / 28;
      const leaning = (engravingRand() - .5) * .082;
      const a = polar(.178 + engravingRand() * .008, angle - .023);
      const b = polar(.199, angle + leaning);
      const c = polar(.183 + engravingRand() * .011, angle + .054);
      strokes.push(a, b, b, c);
      if (i % 3 === 0) strokes.push(a, c);
    }
    const engravings = new T.LineSegments(new T.BufferGeometry().setFromPoints(strokes), new T.LineBasicMaterial({ color: 0x603115, transparent: true, opacity: .85 }));
    pieces.add(engravings);
    const studs = new T.InstancedMesh(new T.SphereGeometry(.0041, 5, 4), gold.edge, 42);
    const matrix = new T.Matrix4();
    for (let i = 0; i < studs.count; i++) {
      const a = i * TAU / studs.count;
      matrix.makeTranslation(Math.sin(a) * .216, Math.cos(a) * .216, .082);
      studs.setMatrixAt(i, matrix);
    }
    pieces.add(studs);
    const branches = Array.from({ length: 14 }, (_, i) => ({
      ray: pointedRay(.54 + .17 * Math.sin(i * 1.8 + .3) + (i % 2) * .095, .062 + .022 * (i % 3), .22, true, i % 2 ? -1 : 1),
      angle: i * TAU / 14 + .135,
    }));
    wings.add(joinRays(branches, [gold.rim, gold.edge]));
  }
  if (mark) pieces.scale.z = .24;
  wings.visible = false;
  return {
    root,
    animate(bloom, relax, time) {
      wings.visible = bloom > .005;
      const spread = bloom * (1 - .92 * relax);
      wings.scale.setScalar(.17 + spread * .96);
      wings.rotation.z = -.47 * (1 - bloom) + .07 * Math.sin(time * 2.25) * spread;
      wings.position.z = .055 + .035 * bloom;
      pieces.scale.setScalar(1 + bloom * .22 - relax * .16);
      pieces.position.z = bloom * .135 - relax * .102;
      pieces.rotation.z = (bloom - relax) * .18;
    }
  };
}

export function makeBowl(gold, scale = 1) {
  const bowl = new T.Group();
  bowl.scale.setScalar(scale);
  bowl.add(lathe([
    [0, -.04], [.038, -.043], [.052, -.033], [.065, -.022], [.085, -.012], [.103, .011],
    [.113, .034], [.111, .052], [.105, .067], [.096, .093], [.077, .111], [.065, .119],
    [.052, .119], [.048, .108], [.049, .098], [.066, .085], [.067, .045], [0, .036],
  ], gold.base, 'y'));
  for (const [r, width, y, metal] of [
    [.103, .0056, .014, gold.rim], [.111, .0055, .046, gold.edge], [.098, .0048, .086, gold.rim],
    [.065, .0044, .119, gold.rim], [.057, .003, .114, gold.shade], [.061, .004, -.022, gold.edge],
  ]) {
    const band = ring(r, width, 0, metal, bowl);
    band.rotation.x = -Math.PI / 2;
    band.position.y = y;
  }
  const wick = new T.Mesh(new T.ConeGeometry(.016, .034, 9), new T.MeshStandardMaterial({ color: 0x32150d, roughness: 1 }));
  wick.position.y = .114;
  bowl.add(wick);
  const dots = new T.InstancedMesh(new T.SphereGeometry(.0029, 5, 4), gold.rim, 56);
  const matrix = new T.Matrix4();
  for (let i = 0; i < dots.count; i++) {
    const angle = i / dots.count * TAU;
    matrix.makeTranslation(Math.sin(angle) * .101, .075 + (i % 2) * .0032, Math.cos(angle) * .101);
    dots.setMatrixAt(i, matrix);
  }
  bowl.add(dots);
  for (let i = 0; i < 3; i++) {
    const plinth = new T.Mesh(new T.SphereGeometry(1, 10, 7), gold.edge);
    const angle = i / 3 * TAU;
    plinth.scale.set(.011, .024, .017);
    plinth.position.set(Math.sin(angle) * .054, -.035, Math.cos(angle) * .054);
    plinth.rotation.z = Math.sin(angle) * .48;
    bowl.add(plinth);
  }
  return bowl;
}

function organicTube(nodes, widths, depths, steps = 22, sides = 14) {
  const path = new T.CatmullRomCurve3(nodes.map(xyz => new T.Vector3(...xyz)));
  const positions = [], uv = [], idx = [];
  const axis = new T.Vector3(0, 0, 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const center = path.getPoint(t);
    const tangent = path.getTangent(t);
    const across = new T.Vector3().crossVectors(tangent, axis).normalize();
    const out = new T.Vector3().crossVectors(across, tangent).normalize();
    const k = t * (widths.length - 1);
    const j = Math.min(Math.floor(k), widths.length - 2);
    const w = mix(widths[j], widths[j + 1], k - j);
    const d = mix(depths[j], depths[j + 1], k - j);
    for (let a = 0; a <= sides; a++) {
      const ang = a / sides * TAU;
      const point = center.clone().addScaledVector(across, Math.cos(ang) * w).addScaledVector(out, Math.sin(ang) * d);
      positions.push(point.x, point.y, point.z);
      uv.push(a / sides, t);
      if (i && a) {
        const v = i * (sides + 1) + a;
        idx.push(v, v - 1, v - sides - 1, v - 1, v - sides - 2, v - sides - 1);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}

export function makeTorch(view, gold) {
  const root = new T.Group();
  view.add(root);
  const bowl = makeBowl(gold);
  bowl.rotation.z = .1;
  root.add(bowl);

  const fleshMap = canvasTexture(256, 256, (ctx, w, h) => {
    const rand = randomSource(831);
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#be7353');
    grad.addColorStop(.25, '#cf896c');
    grad.addColorStop(.58, '#e4a583');
    grad.addColorStop(1, '#be7353');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = i % 2 ? '#bd684331' : '#ffd4ab42';
      ctx.fillRect(rand() * w, rand() * h, .25 + rand() * 1.2, .25 + rand() * 1.18);
    }
  });
  const flesh = new T.MeshStandardMaterial({ map: fleshMap, roughness: .67, metalness: 0, side: T.DoubleSide });
  const nail = new T.MeshStandardMaterial({ color: 0xe6ac94, roughness: .47 });
  const hand = new T.Group();
  root.add(hand);
  hand.add(new T.Mesh(organicTube([
    [.235, -.384, .28], [.178, -.247, .182], [.123, -.145, .111], [.092, -.097, .068], [.066, -.06, .048], [.058, -.038, .021],
  ], [.079, .071, .054, .057, .052, .018], [.071, .064, .04, .035, .041, .018], 37, 20), flesh));
  const fingers = [
    [[.067, -.09, .068], [.106, -.055, .055], [.128, .011, .028], [.113, .061, -.004], [.100, .06, -.018]],
    [[.030, -.077, .071], [-.015, -.055, .080], [-.056, -.046, .056], [-.061, -.024, .012], [-.060, -.012, -.005]],
    [[.016, -.078, .055], [-.029, -.058, .046], [-.079, -.037, .024], [-.085, -.018, -.015], [-.072, -.005, -.035]],
    [[.014, -.074, .034], [-.033, -.057, .016], [-.081, -.036, -.011], [-.08, -.011, -.050], [-.063, .005, -.062]],
    [[.009, -.064, .013], [-.029, -.053, -.015], [-.068, -.032, -.041], [-.061, -.011, -.068], [-.051, -.001, -.07]],
  ];
  for (let i = 0; i < fingers.length; i++) {
    const thumb = i === 0;
    const width = thumb ? .022 : .016 - i * .0009;
    hand.add(new T.Mesh(organicTube(fingers[i], [width * 1.17, width, width * .88, width * .73, .002],
      [width, width * .95, width * .81, width * .66, .002], 19, 12), flesh));
    if (i < 2) {
      const tip = new T.Mesh(new T.SphereGeometry(1, 12, 8), nail);
      const [a, b, c] = fingers[i][3];
      tip.position.set(a + .002, b - .004, c + .010);
      tip.scale.set(width * .6, width * .67, .0036);
      tip.rotation.z = thumb ? .36 : -.42;
      hand.add(tip);
    }
  }

  const emberLight = new T.PointLight(0xffa335, 1, 1.35, 2);
  emberLight.position.set(0, .21, -.04);
  root.add(emberLight);

  const flame = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, stride: { value: 0 } },
    vertexShader: `
      varying vec2 shadeUV;
      void main() {
        shadeUV = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform float stride;
      varying vec2 shadeUV;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 s = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), s.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), s.x), s.y);
      }
      float fbm(vec2 p) { return .56*noise(p) + .27*noise(p*2.1) + .125*noise(p*4.3) + .06*noise(p*8.4); }
      void main() {
        float y = shadeUV.y;
        float x = (shadeUV.x - .5) * 2.;
        float drift = (sin(6.8*y-4.4*time)*.11 + sin(13.*y+5.6*time)*.088) * y;
        drift += (fbm(vec2(time*.93, y*6.1-time*2.6))-.46) * y * .93 + stride * .14*y;
        float n = fbm(vec2(x*6.4+11., y*7.5-time*3.7));
        float tip = .86 + (n-.52)*.28 + sin(time*9.6)*.042;
        float head = max(0., 1.-y/tip);
        float width = (.17 + .35 * sin(clamp(y*1.12+.055,0.,1.)*3.1416)) * pow(head,.47);
        width *= .74 + .49 * smoothstep(.24,.7,n);
        float edge = width - abs(x - drift) + (n-.52)*(.15+.28*y);
        float alive = smoothstep(.033,.112,y) * (1.-smoothstep(tip-.085,tip+.052,y));
        float body = smoothstep(-.032,.073,edge)*alive;
        float core = smoothstep(.055,.255, edge)*alive;
        float halo = exp(-4.5*abs(x-drift)) * smoothstep(.02,.16,y) * (1.-smoothstep(.61,.98,y)) * .23;
        float hue = clamp(core*.87 + .33*y,0.,1.);
        vec3 color = mix(vec3(1.,.17,.022), vec3(2.53,1.53,.68), hue);
        color = mix(color, vec3(.68,.15,.55), (1.-smoothstep(.05,.18,y))*.43);
        gl_FragColor = vec4(color, (body*.94+halo*(1.-body))*(1.-smoothstep(.77,1.,abs(x))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false, side: T.DoubleSide,
  });
  const flameBody = new T.Mesh(new T.PlaneGeometry(.345, .60), flame);
  flameBody.position.set(0, .359, .006);
  flameBody.renderOrder = 4;
  root.add(flameBody);
  const glow = new T.Sprite(new T.SpriteMaterial({
    map: radialMap(), color: 0xffad40, opacity: .29, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }));
  glow.position.set(0, .225, -.018);
  glow.scale.set(.36, .41, 1);
  glow.renderOrder = 3;
  root.add(glow);

  const sparkGeo = new T.BufferGeometry();
  const sparkCoords = new Float32Array(24 * 3);
  sparkGeo.setAttribute('position', new T.BufferAttribute(sparkCoords, 3));
  const sparks = new T.Points(sparkGeo, new T.PointsMaterial({
    color: 0xffbf54, map: radialMap(), size: .015, opacity: .64, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
  }));
  sparks.frustumCulled = false;
  sparks.renderOrder = 5;
  root.add(sparks);
  return {
    root,
    animate(time, stride) {
      flame.uniforms.time.value = time;
      flame.uniforms.stride.value = stride;
      emberLight.intensity = .93 + Math.sin(time * 17) * .16 + Math.sin(time * 28) * .12;
      glow.material.opacity = .24 + Math.sin(time * 12) * .043 + Math.cos(time * 21) * .027;
      for (let i = 0; i < 24; i++) {
        const age = (time * (.56 + .075 * (i % 5)) + i * .157) % 1;
        sparkCoords[i * 3] = Math.cos(i * 91.31 + age * 4.2) * age ** 1.25 * .124;
        sparkCoords[i * 3 + 1] = .127 + age * .54;
        sparkCoords[i * 3 + 2] = Math.sin(i * 81.4) * age * .12;
      }
      sparkGeo.attributes.position.needsUpdate = true;
    }
  };
}

export function makeEffects(scene, first, second) {
  const rand = randomSource(41643);
  const glowMap = radialMap();
  const sprite = (color, alpha) => new T.Sprite(new T.SpriteMaterial({
    map: glowMap, color, opacity: alpha, blending: T.AdditiveBlending, depthWrite: false,
  }));
  const glint = sprite(0xffb75a, .52);
  glint.position.copy(first).add(new T.Vector3(.015, .058, .23));
  glint.scale.set(.39, .39, 1);
  scene.add(glint);
  const aura = sprite(0x276bff, 0);
  const wings = sprite(0x438bff, 0);
  const flare = sprite(0xa9d9ff, 0);
  const firstBurst = sprite(0xffb35b, 0);
  firstBurst.position.copy(first).z += .26;
  scene.add(aura, wings, flare, firstBurst);
  aura.position.copy(second).z += .015;
  wings.position.copy(second).z += .04;
  wings.rotation.z = .13;
  flare.position.copy(second).z += .229;

  const torch = new T.PointLight(0xffa450, 0, 6, 2);
  const seal = new T.PointLight(0x336dff, 0, 6, 2);
  seal.position.copy(second).z += .55;
  scene.add(torch, seal);

  const motes = Array.from({ length: 165 }, () => [
    -3.9 + rand() * 9.7, .19 + rand() * 3.8, -5 + rand() * 10.4, rand() * TAU, rand() * 3,
  ]);
  const dust = particleCloud(motes.length, 0xfdd094, .042, .33);
  scene.add(dust.points);
  const burst = particleCloud(114, 0x75b8ff, .056, .85);
  const embers = particleCloud(58, 0xffa845, .054, .9);
  scene.add(burst.points, embers.points);
  const trajectories = Array.from({ length: 114 }, () => [rand() * TAU, .28 + rand() ** .7 * 1.69, rand(), rand() - .5]);
  let ignition = -Infinity;
  let awakening = -Infinity;
  function particleCloud(count, color, size, opacity) {
    const geo = new T.BufferGeometry();
    const coords = new Float32Array(count * 3);
    geo.setAttribute('position', new T.BufferAttribute(coords, 3).setUsage(T.DynamicDrawUsage));
    const material = new T.PointsMaterial({
      color, map: glowMap, size, opacity, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    });
    const points = new T.Points(geo, material);
    points.frustumCulled = false;
    return { points, coords, material, geo };
  }
  function radialSparks(cloud, time, origin, strength) {
    cloud.points.visible = time >= 0 && time < strength;
    if (!cloud.points.visible) return;
    const life = time / strength;
    cloud.material.opacity = (1 - life) ** 1.65;
    for (let i = 0; i < cloud.coords.length / 3; i++) {
      const [angle, force, rise, depth] = trajectories[i];
      const radius = .13 + force * Math.min(time, strength) * (.98 - life * .28);
      cloud.coords[i * 3] = origin.x + Math.cos(angle + life * depth) * radius;
      cloud.coords[i * 3 + 1] = origin.y + Math.sin(angle) * radius + time * (.42 + rise * .27) - time * time * .28;
      cloud.coords[i * 3 + 2] = origin.z + .19 + time * (.49 + depth * 1.53);
    }
    cloud.geo.attributes.position.needsUpdate = true;
  }

  return {
    torch,
    reset() {
      ignition = awakening = -Infinity;
      torch.intensity = 0;
      seal.intensity = 0;
    },
    ignite(time) { ignition = time; },
    awaken(time) { awakening = time; },
    update(time, stage) {
      const sinceIgnite = time - ignition;
      const sinceAwake = time - awakening;
      const preGlow = stage === 1 ? .04 + .035 * (1 + Math.sin(time * 2.2)) : 0;
      const power = stage >= 2 ? T.MathUtils.smoothstep(sinceAwake, 0, .65) * (1 - .87 * T.MathUtils.smoothstep(sinceAwake, 1.7, 4.5)) : 0;
      glint.visible = stage === 0;
      glint.material.opacity = .31 + .11 * Math.sin(time * 1.7);
      aura.material.opacity = preGlow + power * .85;
      aura.scale.setScalar(.75 + power * 2.5);
      wings.material.opacity = power * .53;
      wings.scale.set(4.5 + power * 2.1, .4 + power * .13, 1);
      flare.material.opacity = power * .65;
      flare.scale.setScalar(.40 + power * .84);
      seal.intensity = preGlow * 7 + power * 19;
      firstBurst.visible = sinceIgnite >= 0 && sinceIgnite < .7;
      firstBurst.material.opacity = firstBurst.visible ? .75 * (1 - sinceIgnite / .7) ** 2 : 0;
      firstBurst.scale.setScalar(.37 + clamp(sinceIgnite, 0, 1) * 1.3);
      radialSparks(embers, sinceIgnite, first, 1.08);
      radialSparks(burst, sinceAwake, second, 2.45);
      for (let i = 0; i < motes.length; i++) {
        const [x, y, z, phase, speed] = motes[i];
        dust.coords[i * 3] = x + .18 * Math.sin(time * .26 + phase);
        dust.coords[i * 3 + 1] = y + .115 * Math.sin(time * .35 * (1 + speed) + phase);
        dust.coords[i * 3 + 2] = z + .19 * Math.sin(time * .32 + phase);
      }
      dust.geo.attributes.position.needsUpdate = true;
    },
  };
}
