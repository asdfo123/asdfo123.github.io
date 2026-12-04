import * as T from '../../_shared/three.module.js';

export const TAU = Math.PI * 2;
export const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
export const mix = T.MathUtils.lerp;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ seed >>> 15, 1 | seed);
    n ^= n + Math.imul(n ^ n >>> 7, 61 | n);
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

function hash(x, y, seed) {
  let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ seed;
  n = Math.imul(n ^ n >>> 16, 0x45d9f3b);
  return ((n ^ n >>> 16) >>> 0) / 4294967295;
}

export function noise(x, y, seed = 0, periodX = 0, periodY = periodX) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = smooth(0, 1, x - ix), fy = smooth(0, 1, y - iy);
  const x0 = periodX ? T.MathUtils.euclideanModulo(ix, periodX) : ix;
  const x1 = periodX ? (x0 + 1) % periodX : ix + 1;
  const y0 = periodY ? T.MathUtils.euclideanModulo(iy, periodY) : iy;
  const y1 = periodY ? (y0 + 1) % periodY : iy + 1;
  return mix(mix(hash(x0, y0, seed), hash(x1, y0, seed), fx),
    mix(hash(x0, y1, seed), hash(x1, y1, seed), fx), fy);
}

export function canvas(size, draw, height = size) {
  const surface = document.createElement('canvas');
  surface.width = size;
  surface.height = height;
  draw(surface.getContext('2d'), size, height);
  return surface;
}

export function texture(surface, color = true, repeat = 1) {
  const result = new T.CanvasTexture(surface);
  result.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
  result.wrapS = result.wrapT = T.RepeatWrapping;
  result.repeat.setScalar(repeat);
  result.anisotropy = 8;
  return result;
}

function maps(kind, palette, options) {
  const size = 256, seed = options.seed ?? 5;
  const heights = new Float32Array(size * size);
  const albedo = new Uint8ClampedArray(size * size * 4);
  const colors = palette.map(value => {
    const c = new T.Color(value).convertLinearToSRGB();
    return [255 * c.r, 255 * c.g, 255 * c.b];
  });
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, v = j / size, a = j * size + i;
    const broad = noise(u * 7, v * 7, seed, 7);
    const grit = hash(i, j, seed + 9);
    const medium = noise(u * 61, v * 61, seed + 3, 61);
    const fine = noise(u * 29, v * 29, seed + 1, 29);
    let depth = .38 * broad + .36 * fine + .17 * medium + .09 * grit;
    let tint = depth;
    if (kind === 'bark') {
      const drift = noise(9 * u, 4 * v, seed + 4, 9, 4);
      const ridges = noise(58 * u + drift * 3, 6 * v, seed, 58, 6);
      const seams = noise(119 * u + drift * 4, 13 * v, seed + 3, 119, 13);
      depth = .5 * ridges + .31 * seams + .15 * broad + .04 * grit;
      tint = smooth(.15, .83, depth);
    } else if (kind === 'stone' || kind === 'jade') {
      const frequency = kind === 'jade' ? 11 : 19;
      const veining = Math.abs(noise(u * frequency, v * frequency, seed + 14, frequency) - .49);
      const incision = kind === 'jade' ? .096 : .036;
      depth = .32 * broad + .30 * fine + .25 * medium + .13 * grit -
        incision * (1 - smooth(.006, .037, veining));
      tint = smooth(.07, .88, depth + .03);
    } else if (kind === 'cloth') {
      const weave = (i & 1 ? .05 : -.05) + (j % 3 === 0 ? .045 : -.015);
      depth = depth * .69 + weave + .18;
      tint = .38 + (depth - .4) * .95;
    } else if (kind === 'dirt') {
      tint = smooth(.18, .82, depth);
      depth += .1 * Math.pow(medium, 4);
    }
    heights[a] = depth;
    const p = clamp(tint + (grit - .5) * .11) * (colors.length - 1);
    const left = Math.min(Math.floor(p), colors.length - 2);
    for (let c = 0; c < 3; c++) albedo[a * 4 + c] = mix(colors[left][c], colors[left + 1][c], p - left);
    albedo[a * 4 + 3] = 255;
  }

  const map = texture(canvas(size, ctx => {
    ctx.putImageData(new ImageData(albedo, size, size), 0, 0);
    if (kind !== 'dirt') return;
    const rng = random(734);
    for (let i = 0; i < 1900; i++) {
      const x = rng() * size, y = rng() * size;
      const r = rng() * 2 + .18;
      ctx.fillStyle = rng() < .5 ? '#25221866' : '#b1a5866d';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (.35 + rng() * .5), rng() * TAU, 0, TAU);
      ctx.fill();
    }
  }), true, options.repeat ?? 1);

  const rgba = new Uint8ClampedArray(size * size * 4);
  const roughness = new Uint8ClampedArray(rgba.length);
  const at = (i, j) => heights[((j + size) % size) * size + (i + size) % size];
  const bump = kind === 'dirt' ? 2.8 : kind === 'cloth' ? 1.05 : 2.2;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const n = (j * size + i) * 4;
    const x = (at(i - 1, j) - at(i + 1, j)) * bump;
    const y = (at(i, j + 1) - at(i, j - 1)) * bump;
    const z = 1 / Math.hypot(x, y, 1);
    rgba[n] = 128 + x * z * 127;
    rgba[n + 1] = 128 + y * z * 127;
    rgba[n + 2] = 128 + z * 127;
    rgba[n + 3] = 255;
    const rough = 255 * clamp((options.roughness ?? .83) + (at(i, j) - .48) * .4);
    roughness[n] = roughness[n + 1] = roughness[n + 2] = rough;
    roughness[n + 3] = 255;
  }
  const fromPixels = array => texture(canvas(size, ctx => {
    ctx.putImageData(new ImageData(array, size, size), 0, 0);
  }), false, options.repeat ?? 1);
  return {map, normalMap: fromPixels(rgba), roughnessMap: fromPixels(roughness)};
}

export function surface(kind, palette, options = {}) {
  return new T.MeshStandardMaterial({
    ...maps(kind, palette, options),
    name: options.name ?? kind,
    color: options.color ?? 0xffffff,
    roughness: 1,
    metalness: options.metalness ?? 0,
    normalScale: new T.Vector2().setScalar(options.bump ?? 1),
    vertexColors: options.vertexColors ?? false,
    side: options.side ?? T.FrontSide
  });
}

export function group(parent, x = 0, y = 0, z = 0) {
  const object = new T.Group();
  object.position.set(x, y, z);
  parent?.add(object);
  return object;
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const object = new T.Mesh(geometry, material);
  object.position.set(x, y, z);
  object.castShadow = shadow;
  object.receiveShadow = true;
  parent?.add(object);
  return object;
}

const ball = new T.SphereGeometry(1, 18, 13);
export function ellipsoid(parent, material, x, y, z, a, b, c) {
  const object = mesh(parent, ball, material, x, y, z);
  object.scale.set(a, b, c);
  return object;
}

export function line(parent, material, points, radius = .045, sides = 5) {
  const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
  return mesh(parent, new T.TubeGeometry(curve, Math.max(points.length * 3, 6), radius, sides, false), material);
}

export function extruded(outline, depth, bevel = .05) {
  const shape = new T.Shape();
  outline.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 3
  });
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * .5, (pos.getY(i) + pos.getZ(i) * .45) * .5);
  geo.computeVertexNormals();
  return geo;
}


export function mergeMeshes(meshes, parent, material) {
  const attributes = ['position', 'normal', 'uv'];
  const merged = Object.fromEntries(attributes.map(name => [name, []]));
  const indices = [];
  const normalMatrix = new T.Matrix3(), point = new T.Vector3();
  const relative = new T.Matrix4(), inverse = parent.matrixWorld.clone().invert();
  let offset = 0;
  for (const object of meshes) {
    relative.multiplyMatrices(inverse, object.matrixWorld);
    normalMatrix.getNormalMatrix(relative);
    const data = object.geometry.attributes;
    for (let i = 0; i < data.position.count; i++) {
      point.fromBufferAttribute(data.position, i).applyMatrix4(relative);
      merged.position.push(point.x, point.y, point.z);
      point.fromBufferAttribute(data.normal, i).applyNormalMatrix(normalMatrix);
      merged.normal.push(point.x, point.y, point.z);
      merged.uv.push(data.uv.getX(i), data.uv.getY(i));
    }
    const index = object.geometry.index;
    const count = index?.count ?? data.position.count;
    for (let i = 0; i < count; i++) indices.push(offset + (index ? index.getX(i) : i));
    offset += data.position.count;
    object.removeFromParent();
  }
  const geometry = new T.BufferGeometry();
  for (const name of attributes) {
    geometry.setAttribute(name, new T.Float32BufferAttribute(merged[name], name === 'uv' ? 2 : 3));
  }
  geometry.setIndex(indices);
  return mesh(parent, geometry, material, 0, 0, 0, false);
}
