import * as THREE from '../../_shared/three.module.js';
import { at, near, distance, samples, bridges, bridgeAt, groundY, roadY, noise, riverZ, riverY, riverHalf, randomSeed, lerp, clamp, smoothstep } from './route.js';
import { matte, mesh, color, geometry, cylinderBetween, instances, treeGeometry, rockGeometry } from './art.js';

const TAU = Math.PI * 2;
const random = randomSeed(78320);
const box = new THREE.BoxGeometry(1, 1, 1);
export const sunlight = new THREE.Vector3(0.57, .61, -.55).normalize();

function block(parent, mat, x, y, z, sx, sy, sz, angle = 0, casts = true) {
  const object = mesh(box, mat, parent, x, y, z, casts);
  object.scale.set(sx, sy, sz);
  object.rotation.y = angle;
  return object;
}

export function buildSky(scene) {
  const sky = mesh(new THREE.SphereGeometry(660, 28, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { sunDir: { value: sunlight } },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      uniform vec3 sunDir;
      varying vec3 direction;
      float hash(vec2 p) {return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 d=normalize(direction);
        float h=max(0.,d.y);
        float s=max(0.,dot(d,sunDir));
        vec3 horizon=vec3(.50,.71,.86);
        vec3 blue=mix(horizon,vec3(.065,.285,.67),pow(smoothstep(-.1,.73,h),.47));
        vec2 p=d.xz/(.23+h)*vec2(4.,11.);
        float n=noise(p)*.52+noise(p*2.07+41.)*.26+noise(p*4.04)*.14+noise(p*8.43)*.08;
        float clouds=smoothstep(.53,.80,n)*smoothstep(.015,.18,h)*(1.-smoothstep(.57,.86,h));
        blue=mix(blue,vec3(.94,.95,.94),clouds*.70);
        blue += vec3(1.,.83,.53)*(.20*pow(s,14.)+.31*pow(s,110.)+1.28*smoothstep(.9993,.99986,s));
        gl_FragColor=vec4(blue,1.);
        #include <colorspace_fragment>
      }`
  }), scene, 0, 0, 0, false);
  sky.receiveShadow = false;
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

function buildTerrain(scene, materials) {
  const moduleSize = 44;
  const subdivisions = 20;
  const shade = new THREE.Color();
  const meadowLow = color(0x5a6930);
  const meadowHigh = color(0x8b983e);
  const lowGreen = color(0x3e5631);
  const gravel = color(0x826446);
  const bank = color(0x66824d);
  const rockGray = color(0x77776c);
  for (let iz = -8; iz <= 3; iz++) {
    for (let ix = -4; ix <= 7; ix++) {
      const pos = [], uv = [], ids = [], tint = [];
      for (let j = 0; j <= subdivisions; j++) {
        for (let i = 0; i <= subdivisions; i++) {
          const x = (ix + i / subdivisions) * moduleSize;
          const z = (iz + j / subdivisions) * moduleSize;
          const nearest = near(x, z);
          const y = groundY(x, z, nearest);
          pos.push(x, y, z);
          uv.push(x / 8.4, z / 8.4);
          const field = smoothstep(x, 28, 105) * smoothstep(z, -284, -182) + smoothstep(z, -15, 75) * .33;
          const n = noise(x * .10, z * .10);
          shade.copy(lowGreen).lerp(meadowLow, clamp(field * 1.5 + n * .32, 0, 1));
          shade.lerp(meadowHigh, smoothstep(n, .31, .89) * .64);
          if (nearest) {
            const edge = nearest.error - nearest.half;
            const wooded = 1 - smoothstep(nearest.s / distance, .35, .43) + smoothstep(nearest.s / distance, .74, .96);
            const shoulder = 1 - smoothstep(edge, .15, 3.8 + wooded * 3.2);
            shade.lerp(gravel, shoulder * (.37 + Math.min(1, wooded) * .6));
            if (y - nearest.y > 7 && n > .5) shade.lerp(rockGray, smoothstep(y - nearest.y, 6, 18) * n * .66);
          }
          if (Math.abs(z - riverZ(x)) < riverHalf(x) * 1.65) shade.lerp(bank, .63);
          const speckle = .87 + noise(x * .52, z * .57) * .23;
          tint.push(shade.r * speckle, shade.g * speckle, shade.b * speckle);
          if (i < subdivisions && j < subdivisions) {
            const a = j * (subdivisions + 1) + i, b = a + 1, c = a + subdivisions + 1;
            ids.push(a, c, b, b, c, c + 1);
          }
        }
      }
      mesh(geometry(pos, ids, uv, tint), materials.ground, scene, 0, 0, 0, false);
    }
  }
}

function mountainRidges(scene, materials) {
  const peaks = [
    [-50, 235, 42, 118, 93], [-197, 120, 78, 98, 114], [-218, -15, 79, 96, 112],
    [-235, -172, 103, 117, 113], [-183, -302, 82, 98, 121], [-72, -388, 108, 114, 113],
    [74, -399, 87, 117, 128], [172, -378, 109, 100, 105], [289, -352, 121, 135, 116],
    [391, -222, 110, 121, 119], [414, -87, 89, 118, 89], [395, 49, 108, 128, 133],
    [300, 158, 77, 131, 104], [155, 207, 89, 110, 111], [29, 198, 66, 111, 98]
  ];
  const mat = materials.hill.clone();
  mat.fog = false;
  const fern = color(0x59786b);
  const slate = color(0x9ca3a3);
  const mist = color(0x7597aa);
  const warm = color(0xa98861);
  for (const [cx, cz, elev, rx, rz] of peaks) {
    const pos = [], uv = [], tint = [], ids = [];
    const n = 48;
    const segments = 17;
    for (let r = 0; r <= segments; r++) {
      const t = r / segments;
      for (let j = 0; j <= n; j++) {
        const a = j / n * TAU;
        const seam = Math.cos(a) * .07 + Math.sin(a * 5.0 + cx) * .08 + Math.sin(a * 9.0 + cz) * .07;
        const ridge = t * (1 + seam);
        const x = cx + Math.cos(a) * rx * ridge;
        const z = cz + Math.sin(a) * rz * ridge;
        const n1 = noise(x * .042, z * .042);
        const n2 = noise(x * .16, z * .16);
        const h = elev * Math.max(0, 1 - t) ** (1.08 + seam * 3) * (.92 + (n1 - .5) * .38 * smoothstep(t, 0, .3));
        const y = -7 + h + Math.sin(t * Math.PI) * (n1 * 8 + n2 * 6);
        const shade = fern.clone().lerp(warm, smoothstep(n1, .46, .76) * .65 * (1 - smoothstep(h / elev, .42, .73)));
        shade.lerp(slate, smoothstep(h / elev, .44, .94) * (.6 + n2 * .4));
        shade.lerp(mist, .24 + (1 - smoothstep(h, 13, 85)) * .19);
        shade.multiplyScalar(.84 + n2 * .25);
        pos.push(x, y, z);
        uv.push(x / 15, z / 15);
        tint.push(shade.r, shade.g, shade.b);
        if (r < segments && j < n) {
          const i = r * (n + 1) + j;
          ids.push(i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1);
        }
      }
    }
    mesh(geometry(pos, ids, uv, tint), mat, scene, 0, 0, 0, false);
  }
}

function ribbon(from, to, width, height, uvFor, paint = null, columns = 10, increment = 1) {
  const positions = [], ids = [], uv = [], tint = [];
  const rows = Math.ceil((to - from) / increment);
  for (let j = 0; j <= rows; j++) {
    const s = lerp(from, to, j / rows);
    const p = at(s);
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const offset = width(p, u);
      const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
      positions.push(x, height(p, offset), z);
      uv.push(...uvFor(p, s, u, x, z));
      if (paint) tint.push(...paint(p, s, u, x, z));
      if (j < rows && i < columns) {
        const a = j * (columns + 1) + i, b = a + 1, c = a + columns + 1;
        ids.push(a, b, c, b, c + 1, c);
      }
    }
  }
  return geometry(positions, ids, uv, paint ? tint : null);
}

function buildRoad(scene, materials) {
  const edges = (p, u) => {
    const ripple = Math.sin(p.s * .47 + u * 8) * .14 + Math.cos(p.s * 1.58 + u * 5.3) * .12;
    return (u * 2 - 1) * (p.half + ripple);
  };
  const tint = (p, s, u, x, z) => {
    const roughness = noise(x * .29 + 30, z * .31);
    const fine = noise(x * 1.3, z * 1.3);
    const n = .80 + roughness * .27 + fine * .15;
    const shoulder = smoothstep(Math.abs(u - .5), .40, .5);
    const biome = .94 + noise(s * .012, 22) * .19;
    return [(n + shoulder * .045) * biome, n * (.94 + shoulder * .04), n * (.84 + shoulder * .06)];
  };
  let from = 0;
  for (const region of [...bridges, { from: distance, to: distance }]) {
    for (let s = from; s < region.from; s += 50) {
      mesh(ribbon(s, Math.min(s + 50, region.from), edges, roadY, (p, q, u) => [u, q / 15], tint, 12, .84),
        materials.dirt, scene, 0, 0, 0, false);
    }
    from = region.to;
  }

  const paint = document.createElement('canvas');
  paint.width = 448;
  paint.height = 64;
  const g = paint.getContext('2d');
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 14; i++) {
      g.fillStyle = (row + i) % 2 ? '#e7dec2' : '#26322b';
      g.fillRect(i * 32, row * 32, 32, 32);
    }
  }
  const checks = new THREE.CanvasTexture(paint);
  checks.colorSpace = THREE.SRGBColorSpace;
  checks.anisotropy = 8;
  const stripes = matte(0xffffff, { map: checks, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const line = ribbon(-1.1, 1.1, (p, u) => (2 * u - 1) * p.half, (p, o) => roadY(p, o) + .061,
    (p, s, u) => [u, (s + 1.1) / 2.2], null, 14, .32);
  mesh(line, stripes, scene, 0, 0, 0, false);
}

function fence(scene, material, from, to, side, inset, height, stone = false) {
  const parent = new THREE.Group();
  scene.add(parent);
  let prev;
  const step = stone ? 2.85 : 4.15;
  const posts = [], rails = [];
  for (let s = from; s <= to + .01; s += step) {
    const p = at(s);
    const offset = (p.half + inset) * side;
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    const y = bridgeAt(p.s) ? roadY(p, offset) : groundY(x, z);
    const turn = Math.atan2(-p.fz, p.fx);
    posts.push({ x, y: y + height * .49, z, turn, sx: stone ? .68 : .29, sy: height * (stone ? 1.14 : 1.36), sz: stone ? .68 : .33 });
    if (prev) {
      const dx = x - prev.x, dz = z - prev.z;
      const pitch = y - prev.y;
      const point = { x: (x + prev.x) * .5, z: (z + prev.z) * .5, turn: Math.atan2(-dz, dx),
        sx: Math.hypot(dx, dz, pitch) + .10, lean: Math.atan2(pitch, Math.hypot(dx, dz)),
        sz: stone ? .42 : .22 };
      const mid = (y + prev.y) * .5;
      if (stone) rails.push({ ...point, y: mid + height * .46, sy: height * .92 });
      else {
        rails.push({ ...point, y: mid + height * .39, sy: .18 });
        rails.push({ ...point, y: mid + height * .79, sy: .20 });
      }
    }
    prev = { x, z, y };
  }
  const plum = stone ? material : material.clone();
  if (!stone) plum.color.setHex(0xbda186);
  instances(parent, box, material, posts, true);
  instances(parent, box, plum, rails, true);
}

function stoneArch(parent, material, atDistance, radius, height) {
  const p = at(atDistance);
  const outline = new THREE.Shape();
  const shell = radius + .76;
  outline.moveTo(-shell, -height);
  outline.lineTo(-shell, 0);
  outline.absarc(0, 0, shell, Math.PI, 0, true);
  outline.lineTo(shell, -height);
  outline.lineTo(radius, -height);
  outline.lineTo(radius, 0);
  outline.absarc(0, 0, radius, 0, Math.PI, false);
  outline.lineTo(-radius, -height);
  outline.closePath();
  const depth = (p.half - .3) * 2;
  const archHeight = p.y - radius - 1.10;
  const archGeometry = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false, curveSegments: 12 });
  const uv = archGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .27, uv.getY(i) * .27);
  const arch = mesh(archGeometry, material, parent, p.x + p.rx * depth / 2, archHeight, p.z + p.rz * depth / 2);
  arch.rotation.y = Math.atan2(-p.fz, p.fx);
}

function buildBridges(scene, materials) {
  const woodDeck = materials.wood.clone();
  const stoneDeck = materials.stone.clone();
  stoneDeck.color.setHex(0xebe4cf);
  const brace = materials.wood.clone();
  brace.color.setHex(0xb1a087);
  for (const bridge of bridges) {
    const width = (p, u) => (u * 2 - 1) * p.half;
    if (bridge.stone) {
      const stone = ribbon(bridge.from, bridge.to, width, roadY, (p, s, u, x, z) => [x / 4.4, z / 4.4]);
      mesh(stone, stoneDeck, scene, 0, 0, 0, false);
      for (let i = -1; i <= 1; i++) stoneArch(scene, materials.stone, bridge.centre + i * 10.6, 4.43, 13);
      for (let s = bridge.from; s < bridge.to; s += 2) {
        const p = at(s);
        const q = at(Math.min(s + 2, bridge.to));
        const turn = Math.atan2(-q.rx, -q.rz);
        const h = .92;
        block(scene, materials.stone, (p.x + q.x) / 2, (p.y + q.y) / 2 - h * .45, (p.z + q.z) / 2, p.half * 1.91, h, 2.13, turn);
      }
    } else {
      const boards = [], piers = [];
      const numBoards = Math.ceil((bridge.to - bridge.from) / .63);
      const stride = (bridge.to - bridge.from) / numBoards;
      for (let i = 0; i < numBoards; i++) {
        const p = at(bridge.from + (i + .5) * stride);
        boards.push({ x: p.x, y: p.y - .125, z: p.z, turn: Math.atan2(-p.rz, p.rx),
          sx: p.half * 2 + .046, sy: .235, sz: stride + .032, tint: new THREE.Color().setScalar(.66 + random() * .38) });
        if (i % 8 === 0) {
          for (const side of [-1, 1]) {
            const x = p.x + p.rx * p.half * .78 * side, z = p.z + p.rz * p.half * .78 * side;
            const foot = groundY(x, z) - .28, top = p.y - .18;
            if (top - foot > .27) piers.push({ x, y: (foot + top) * .5, z, turn: Math.atan2(-p.rz, p.rx), sx: .52, sy: top - foot, sz: .61 });
          }
        }
      }
      for (const m of [woodDeck, brace]) m.side = THREE.DoubleSide;
      instances(scene, box, woodDeck, boards);
      instances(scene, box, brace, piers);
    }
    fence(scene, bridge.stone ? materials.stone : materials.wood, bridge.from + .2, bridge.to - .12, -1, -.07, bridge.stone ? .79 : 1.07, bridge.stone);
    fence(scene, bridge.stone ? materials.stone : materials.wood, bridge.from + .2, bridge.to - .12, 1, -.07, bridge.stone ? .79 : 1.07, bridge.stone);
  }
}

function waterMaterial(falling = false) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: !falling,
    uniforms: { tick: { value: 0 }, falling: { value: Number(falling) } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 wp;
      void main() {
        vUv=uv; wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      uniform float tick;
      uniform float falling;
      varying vec2 vUv;
      varying vec3 wp;
      void main() {
        float u=vUv.x, v=vUv.y;
        float comb=sin(u*25.+sin(v*25.-tick*2.2))*sin(v*9.+sin(u*18.+tick*1.5));
        float current=sin(v*44.-tick*4.2+sin(u*22.)*1.3)*.5+.5;
        float froth=pow(max(0.,comb*.55+current*.47),7.);
        float shore=pow(smoothstep(.25,.53,abs(u-.5)),2.)*(.52+.48*current);
        vec3 fill=mix(vec3(.037,.17,.19),vec3(.14,.41,.40),current*.57+shore*.25);
        fill=mix(fill,vec3(.72,.88,.79),clamp(shore*.81+froth*1.44,0.,1.));
        if(falling>.5) {
          float streak=.58+.24*sin(u*120.+sin(v*6.-tick*2.)*.9)+.16*sin(u*267.-tick+v*12.);
          fill=mix(vec3(.26,.53,.56),vec3(.94,.99,.96),streak*.67+current*.27);
        }
        float haze=1.-exp(-distance(cameraPosition,wp)*.004);
        gl_FragColor=vec4(mix(fill,vec3(.38,.59,.68),haze),mix(.97,.83,falling));
        #include <colorspace_fragment>
      }`
  });
}

function buildWater(scene) {
  const water = waterMaterial();
  const falling = waterMaterial(true);
  const pos = [], uv = [], ids = [];
  for (let i = 0; i <= 235; i++) {
    const x = -109 + i * 2;
    const w = riverHalf(x);
    for (let j = 0; j <= 5; j++) {
      const z = riverZ(x) + (j / 5 * 2 - 1) * w;
      pos.push(x, riverY(x), z);
      uv.push(j / 5, i * .085);
      const a = i * 6 + j;
      if (i < 235 && j < 5) ids.push(a, a + 1, a + 6, a + 1, a + 7, a + 6);
    }
  }
  mesh(geometry(pos, ids, uv), water, scene, 0, 0, 0, false);
  const cut = at(bridges[0].centre);
  const p = [], t = [], faces = [];
  for (let j = 0; j <= 16; j++) {
    const k = j / 16;
    for (let i = 0; i <= 8; i++) {
      const x = cut.x + 9.4 + k ** .57 * 9.8;
      const z = riverZ(x) + (i / 8 - .5) * (1.5 + k * 2.9);
      p.push(x, riverY(x) + .14 + k ** 1.35 * 12.7 + Math.sin(i * 7) * k * .20, z);
      t.push(i / 8, k * .72);
      const a = j * 9 + i;
      if (j < 16 && i < 8) faces.push(a, a + 1, a + 9, a + 1, a + 10, a + 9);
    }
  }
  mesh(geometry(p, faces, t), falling, scene, 0, 0, 0, false);
  return [water, falling];
}

const routeRails = [
  { from: distance * .436, to: distance * .515, side: 1, inset: .68 },
  { from: distance * .432, to: distance * .476, side: -1, inset: 1.1 },
  { from: distance * .521, to: distance * .655, side: 1, inset: .80 },
  { from: distance * .758, to: distance * .803, side: -1, inset: 1.00 },
  ...bridges.flatMap(b => [-1, 1].map(side => ({ ...b, side, inset: -.02 })))
];

export function railAt(s, side) {
  return routeRails.find(r => s >= r.from && s <= r.to && side === r.side);
}

function buildFlora(scene, materials) {
  const leaves = matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  leaves.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 canopyPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ncanopyPosition=position;'
    );
    shader.fragmentShader = 'varying vec3 canopyPosition;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `
      #include <color_fragment>
      vec3 leaf = canopyPosition * vec3(19.1,26.8,18.4);
      float fine = sin(dot(leaf,vec3(.73,1.11,.67))) * sin(leaf.x+leaf.z*2.9)*sin(leaf.y*1.35);
      float coarse = sin(leaf.x*.51+leaf.y*.28)*sin(leaf.z*.36-leaf.y*.17);
      diffuseColor.rgb *= .96+.17*fine+.14*coarse;
      `
    );
  };
  const trunkBirch = materials.bark.clone();
  trunkBirch.color.setHex(0xffffff);
  const variants = ['pine', 'pine', 'pine', 'copper', 'gold', 'birch', 'broad'];
  const localGeometry = variants.map((kind, i) => treeGeometry(kind, 9940 + i * 19));
  const distantGeometry = variants.map((kind, i) => treeGeometry(kind, 9940 + i * 19, true));
  const clumps = new Map();
  const colliders = [];
  const spaced = new Map();
  const key = (x, z) => Math.round(x / 3.15) + '/' + Math.round(z / 3.15);
  const tree = (x, z, index, size, y = groundY(x, z), solid = false) => {
    const stamp = key(x, z);
    if (spaced.has(stamp)) return;
    spaced.set(stamp, true);
    const chunk = Math.floor(x / 38) + '/' + Math.floor(z / 38) + '/' + index;
    if (!clumps.has(chunk)) clumps.set(chunk, { index, transforms: [] });
    const shade = new THREE.Color().setScalar(.78 + random() * .27);
    clumps.get(chunk).transforms.push({ x, y: y - .09, z, size, turn: random() * TAU, lean: (random() - .5) * .09, tint: shade });
    if (solid) colliders.push({ x, z, radius: size * (index === 5 ? .32 : .45) });
  };
  const treeType = () => {
    const t = random();
    return t < .65 ? Math.floor(random() * 3) : t < .78 ? 3 : t < .87 ? 4 : t < .96 ? 6 : 5;
  };
  const start = at(4);
  for (const [s, side, edge, type, size] of [
    [-7,-1,2.3,1,1.87], [3,-1,2.1,4,1.67], [14,-1,2.8,5,1.39], [25,1,1.5,0,1.55],
    [41,1,3.5,3,1.31], [13,1,3.5,1,1.58], [45,-1,3.1,0,1.45], [53,-1,2.1,5,1.17],
    [105,1,5.0,4,1.6], [175,-1,1.5,3,1.54], [214,-1,1.2,3,1.61],
    [245,1,2.1,3,1.72], [285,-1,1.8,4,1.42], [440,1,2.7,3,1.38], [542,1,3.0,4,1.35]
  ]) {
    const p = at(s);
    const x = p.x + p.rx * (p.half + edge) * side;
    const z = p.z + p.rz * (p.half + edge) * side;
    tree(x, z, type, size, groundY(x, z), true);
  }
  for (let i = 0; i < 1200; i++) {
    const s = random() * distance;
    const p = at(s);
    const inside = random() < .49 ? -1 : 1;
    const offset = (p.half + 1.8 + random() ** 1.35 * 55) * inside;
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    const nearest = near(x, z);
    if (!nearest || nearest.error < nearest.half + 1.4) continue;
    const progress = nearest.s / distance;
    const waterMargin = Math.abs(z - riverZ(x));
    if (waterMargin < riverHalf(x) * 1.25) continue;
    const clearing = progress > .37 && progress < .79;
    if (clearing && (random() < (nearest.error < 17 ? .88 : .55) || bridgeAt(nearest.s))) continue;
    if (p.s < 37 && inside === 1 && offset < p.half + 11) continue;
    const y = groundY(x, z, nearest);
    if (nearest.error < 18 && Math.abs(nearest.y - y) < 3 && random() < .18) continue;
    tree(x, z, treeType(), .61 + random() ** .7 * .80, y, nearest.error < nearest.half + 9);
  }
  const details = [];
  const treeBatches = [];
  for (const { index, transforms } of clumps.values()) {
    const [a, b] = localGeometry[index];
    const [c, d] = distantGeometry[index];
    const wood = index === 5 ? trunkBirch : materials.bark;
    const bark = instances(scene, a, wood, transforms);
    const leaf = instances(scene, b, leaves, transforms);
    const distantBark = instances(scene, c, wood, transforms, false);
    const distantLeaf = instances(scene, d, leaves, transforms, false);
    treeBatches.push({ bark, leaf, distantBark, distantLeaf, centre: leaf.boundingSphere.center });
  }

  const stumpGeometry = new THREE.CylinderGeometry(.28, .50, 1.4, 8);
  const stumpMat = materials.wood.clone();
  stumpMat.color.setHex(0xc8a470);
  const stumps = [];
  const rockChunks = new Map();
  const addRock = (x, z, sx, sy, sz, turn = random() * TAU) => {
    const y = groundY(x, z);
    const stamp = Math.floor(x / 38) + '/' + Math.floor(z / 38);
    if (!rockChunks.has(stamp)) rockChunks.set(stamp, []);
    rockChunks.get(stamp).push({ x, y: y - sy * .28, z, turn, sx, sy, sz, tint: new THREE.Color().setScalar(.67 + random() * .47) });
    if (sx >= .9 && sz >= .7) colliders.push({ x, z, radius: Math.min(sx, sz) * .70 });
  };
  addRock(start.x - 9.4, start.z + 4, 2.4, 3.8, 3.3, .92);
  addRock(start.x - 12.5, start.z - 4, 4.9, 4.3, 4.4, .22);
  addRock(start.x + 10.6, start.z - 1.8, 1.5, 2.4, 2.4, .46);
  const cascade = at(bridges[0].centre);
  for (let i = 0; i < 23; i++) {
    const x = cascade.x + 13 + random() * 23;
    const z = riverZ(x) + (random() - .5) * 19;
    if (Math.abs(z - riverZ(x)) < 1.6) continue;
    addRock(x, z, 1 + random() * 4, 1.3 + random() * 3.1, 1 + random() * 2.5);
  }
  for (let i = 0; i < 440; i++) {
    const p = at(random() * distance);
    const side = random() < .5 ? -1 : 1;
    const offset = (p.half + .5 + random() ** 1.55 * 29) * side;
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    const n = near(x, z);
    if (!n || n.error < n.half + .53 || Math.abs(z - riverZ(x)) < riverHalf(x) * .85) continue;
    const b = noise(x * .035, z * .048);
    const scale = .18 + random() ** 2.6 * (b > .54 ? 3.12 : 1.48);
    if (n.error - n.half < 1.5 && scale > 1.1) continue;
    if (i % 14 === 0 && p.s < distance * .38) {
      stumps.push({ x, z, y: groundY(x, z) + .12, size: .45 + random() * .59, turn: random() * TAU });
    } else addRock(x, z, scale * 1.45, scale * (.53 + random() * .93), scale * (.7 + random() * .47));
  }
  const rock = rockGeometry(7.4);
  for (const chunk of rockChunks.values()) details.push(instances(scene, rock, materials.rock, chunk));
  instances(scene, stumpGeometry, stumpMat, stumps);

  const grassPos = [], grassTint = [], grassIdx = [];
  for (let i = 0; i < 35; i++) {
    const x = (random() - .50) * .79, z = (random() - .50) * .82;
    const h = .24 + random() ** .67 * .58;
    const w = .031 + random() * .028;
    const direction = random() * TAU;
    const dx = Math.cos(direction), dz = Math.sin(direction);
    const palette = color([0x576b2a, 0x677838, 0x93a34d, 0x859748, 0xa49349][Math.floor(random() * 5)]);
    const o = grassPos.length / 3;
    grassPos.push(x - dx * w, 0, z - dz * w, x + dx * w, .02, z + dz * w,
      x + dz * h * .16, h * .71, z - dx * h * .16, x + dz * h * .35, h, z - dx * h * .36);
    for (let j = 0; j < 4; j++) {
      const scale = j < 2 ? .51 : j === 2 ? .87 : 1.1;
      grassTint.push(palette.r * scale, palette.g * scale, palette.b * scale);
    }
    grassIdx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  const grass = geometry(grassPos, grassIdx, null, grassTint);
  const grassMat = matte(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 1 });
  const meadow = new Map();
  const flowers = [];
  const flowerGeo = new THREE.IcosahedronGeometry(.10, 0);
  for (let i = 0; i < 4200; i++) {
    const s = random() * distance;
    const p = at(s), side = random() < .5 ? -1 : 1;
    if (bridgeAt(s) && i % 8 !== 0) continue;
    const offset = (p.half + .25 + random() ** 2.1 * 19.5) * side;
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    const n = near(x, z);
    if (!n || n.error < n.half + .24 || Math.abs(z - riverZ(x)) < riverHalf(x) * .96) continue;
    const y = groundY(x, z, n);
    const density = noise(x * .21, z * .21);
    const size = .34 + random() * (.51 + density * .48);
    const stamp = Math.floor(x / 25) + '/' + Math.floor(z / 25);
    if (!meadow.has(stamp)) meadow.set(stamp, []);
    meadow.get(stamp).push({ x, y: y - .02, z, size, turn: random() * TAU, tint: new THREE.Color().setScalar(.58 + random() * .48) });
    if (density > .51 && i % 4 === 0 && flowers.length < 420) {
      const palette = s < distance * .34 ? [0xf1b65a, 0xffd461, 0xadb1fe] : [0x86aee6, 0xc8a2d7, 0xddd798, 0xe4c98b];
      for (let j = 0; j < 4; j++) {
        flowers.push({ x: x + (random() - .5) * .48, y: y + size * (.31 + random() * .27), z: z + (random() - .5) * .48,
          sx: .62 + random() * .51, sy: .47, sz: .61 + random() * .44, turn: random() * TAU, tint: color(palette[Math.floor(random() * palette.length)]) });
      }
    }
  }
  const closeGrass = [];
  for (const chunk of meadow.values()) closeGrass.push(instances(scene, grass, grassMat, chunk, false));
  instances(scene, flowerGeo, matte(0xffffff), flowers, false);

  const litter = [];
  for (let i = 0; i < 1100; i++) {
    const s = random() * distance;
    if (bridgeAt(s)) continue;
    const p = at(s);
    const offset = (p.half * (.79 + random() * .47)) * (random() < .5 ? -1 : 1);
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    const y = Math.max(roadY(p, offset), groundY(x, z));
    litter.push({ x, y: y + .021, z, sx: .055 + random() * .153, sy: .009, sz: .075 + random() * .181,
      turn: random() * TAU, tint: color([0xb47135, 0x9d632f, 0xb79545, 0x9e802d, 0xc69645, 0x633f2b][Math.floor(random() * 6)]) });
  }
  instances(scene, new THREE.IcosahedronGeometry(1, 0), matte(0xffffff), litter, false);
  return { details, treeBatches, closeGrass, colliders };
}

function labelTexture(text, dark, light, width = 512, height = 120) {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = light;
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, width - 12, height - 12);
  ctx.fillStyle = light;
  ctx.font = '850 ' + Math.round(height * .51) + 'px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height * .53, width - 35);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function startGate(scene, materials) {
  const gate = new THREE.Group();
  const p = at(0);
  gate.position.set(p.x, p.y, p.z);
  gate.rotation.y = -Math.atan2(p.fx, -p.fz);
  scene.add(gate);
  const green = matte(0x23483e);
  const brass = matte(0xa88a46, { metalness: .43, roughness: .55 });
  const beige = matte(0xe1c287);
  const stone = materials.stone;
  for (const side of [-1, 1]) {
    const x = (p.half + .86) * side;
    block(gate, stone, x, .41, 0, .92, .82, .97);
    block(gate, materials.wood, x, 2.83, 0, .46, 5.49, .53);
    block(gate, green, x, 4.85, 0, .59, .34, .67);
    block(gate, brass, x, 5.65, 0, .64, .17, .73);
    const v1 = new THREE.Vector3(x, 4.2, .01);
    const v2 = new THREE.Vector3(x - side * 1.4, 5.42, .01);
    cylinderBetween(v1, v2, .105, .105, materials.wood, gate, 4);
    const flag = block(gate, side === -1 ? green : beige, x - side * .49, 3.7, .07, .57, .94, .038);
    flag.material.side = THREE.DoubleSide;
  }
  block(gate, materials.wood, 0, 5.52, .00, p.half * 2 + 1.99, .35, .50);
  block(gate, green, 0, 5.60, .09, 4.63, 1.0, .43);
  mesh(new THREE.PlaneGeometry(4.44, .88), matte(0xffffff, {
    map: labelTexture('ALDER PASS', '#223e33', '#ebcb7a')
  }), gate, 0, 5.61, .314, false);
  const signal = new THREE.Group();
  gate.add(signal);
  signal.position.set(-2.99, 4.77, .15);
  block(signal, green, 0, 0, 0, 1.5, .54, .54);
  const lamps = [];
  const palette = [0xe54f36, 0xffb24c, 0x9ce36a];
  for (let i = 0; i < 3; i++) {
    block(signal, brass, (i - 1) * .44, 0, .25, .33, .33, .13);
    const m = matte(palette[i], { roughness: .23, emissive: palette[i], emissiveIntensity: .1 });
    const bulb = mesh(new THREE.SphereGeometry(.135, 14, 8), m, signal, (i - 1) * .44, 0, .32, false);
    bulb.scale.z = .53;
    lamps.push(m);
  }
  return stage => {
    lamps.forEach((mat, i) => { mat.emissiveIntensity = i === stage ? 2.45 : .025; });
  };
}

function chalet(scene, materials, x, z, size, turn, lodge = false) {
  const building = new THREE.Group();
  const y = groundY(x, z);
  building.position.set(x, y - .23, z);
  building.scale.setScalar(size);
  building.rotation.y = turn;
  scene.add(building);
  const width = lodge ? 10.4 : 7.3;
  const depth = lodge ? 7.7 : 5.7;
  const lower = lodge ? 4.7 : 3.4;
  const roofHeight = lodge ? 2.7 : 2.3;
  const white = matte(lodge ? 0xc6a477 : 0xddcca3);
  const wood = materials.wood.clone();
  wood.color.setHex(lodge ? 0xa18b71 : 0x9e7853);
  const tile = matte(lodge ? 0x58655e : 0x7b4834);
  const glass = matte(0xafcee1, { roughness: .22, metalness: .15 });
  block(building, materials.stone, 0, .32, 0, width + .3, .66, depth + .2);
  block(building, white, 0, lower * .5, 0, width, lower, depth);
  for (let i = 1; i <= Math.floor(lower / .32); i++) {
    const h = i * .32;
    if (!lodge && i % 4) continue;
    block(building, wood, 0, h, 0, width + .13, .13, depth + .13);
  }
  const gable = new THREE.Shape();
  gable.moveTo(-width / 2, lower);
  gable.lineTo(width / 2, lower);
  gable.lineTo(0, lower + roofHeight);
  gable.closePath();
  const end = mesh(new THREE.ExtrudeGeometry(gable, { depth, bevelEnabled: false }), wood, building, 0, 0, -depth / 2);
  end.receiveShadow = true;
  const span = width * .5 + .57;
  const slope = Math.atan2(roofHeight, width * .5);
  for (const side of [-1, 1]) {
    const roof = block(building, tile, side * span * .52, lower + roofHeight * .47, 0, span / Math.cos(slope), .21, depth + 1.29);
    roof.rotation.z = -side * slope;
    for (let i = 0; i <= Math.round(depth / .28); i++) {
      const trim = block(building, tile, roof.position.x, roof.position.y + .111, (i / Math.round(depth / .28) - .5) * depth * 1.11, span / Math.cos(slope), .08, .05, 0, false);
      trim.rotation.z = roof.rotation.z;
    }
  }
  for (const zSide of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
        if (i === 1 && zSide === 1) continue;
        const wx = (i - 1) * width * .30;
        const h = lower * .69;
        const scale = lodge ? 1.17 : .94;
        block(building, wood, wx, h, zSide * (depth / 2 + .087), scale * 1.17, scale * 1.13, .12);
        block(building, glass, wx, h, zSide * (depth / 2 + .155), scale * .87, scale * .85, .035);
        block(building, wood, wx, h, zSide * (depth / 2 + .19), scale * .07, scale * .87, .055);
      block(building, wood, wx, h, zSide * (depth / 2 + .19), scale * .88, scale * .075, .055);
    }
  }
  for (const xSide of [-1, 1]) {
    for (const zSide of [-1, 1]) block(building, wood, xSide * width * .489, lower * .52, zSide * depth * .497, .26, lower, .25);
  }
  block(building, wood, 0, 1.1, depth / 2 + .14, 1.14, 2.15, .19);
  block(building, materials.stone, width * .26, lower + roofHeight - .05, -depth * .22, .73, 1.81, .75);
  block(building, materials.stone, width * .26, lower + roofHeight + .87, -depth * .22, .94, .19, .95);
  if (lodge) {
    const deck = block(building, wood, 0, 3.44, depth * .64, width * .96, .28, 1.81);
    for (let i = 0; i < 12; i++) block(building, wood, (i / 11 - .5) * (width * .93), 3.88, deck.position.z + .82, .14, .82, .13);
    block(building, wood, 0, 4.30, deck.position.z + .82, width * .96, .16, .21);
  }
}

function pastureAnimals(scene, s) {
  const coat = matte(0xdfd7b3);
  const stripe = matte(0x3a3931);
  const pale = matte(0xbb8e69);
  const limbGeo = new THREE.CylinderGeometry(.12, .09, .84, 7);
  const headGeo = new THREE.SphereGeometry(1, 11, 8);
  const cows = [];
  for (let i = 0; i < 7; i++) {
    const p = at(s + i * 6.4);
    const offset = (p.half + 7.1 + random() * 11) * (i < 5 ? -1 : 1);
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    const cow = new THREE.Group();
    cow.position.set(x, groundY(x, z), z);
    cow.rotation.y = random() * TAU;
    cow.scale.setScalar(.73 + random() * .30);
    scene.add(cow);
    mesh(headGeo, coat, cow, 0, 1.11, 0).scale.set(.56, .53, 1.03);
    for (const side of [-1, 1]) {
      mesh(headGeo, stripe, cow, side * .382, 1.22, side * .29).scale.set(.20, .36, .50);
      for (const zSide of [-1, 1]) mesh(limbGeo, stripe, cow, side * .33, .44, zSide * .60);
    }
    const head = new THREE.Group();
    cow.add(head);
    head.position.set(0, 1.22, -.80);
    mesh(headGeo, stripe, head, 0, -.03, -.28).scale.set(.34, .30, .38);
    mesh(headGeo, pale, head, 0, -.15, -.52).scale.set(.30, .15, .22);
    for (const side of [-1, 1]) mesh(headGeo, coat, head, side * .30, .13, -.21).scale.set(.20, .078, .11);
    cows.push(head);
  }
  return cows;
}

function roadSigns(scene, materials) {
  const plank = matte(0x28483a);
  const bright = matte(0xffdd7c, { emissive: 0x957321, emissiveIntensity: .23 });
  const bannerMat = [matte(0xffcd64), matte(0xd0744d), matte(0x4a8c87)];
  for (const [s, side, sign] of [[65, -1, 'CASCADE'], [268, -1, 'PASTURE'], [395, -1, 'HIGH MEADOW'], [513, 1, 'VIADUCT'], [633, 1, 'FOXGLOVE']]) {
    const p = at(s);
    const o = side * (p.half + 1.25);
    const x = p.x + p.rx * o, z = p.z + p.rz * o;
    const group = new THREE.Group();
    group.position.set(x, groundY(x, z), z);
    group.rotation.y = -Math.atan2(p.fx, -p.fz) - side * .18;
    scene.add(group);
    block(group, materials.wood, 0, 1.01, .01, .18, 2.04, .18);
    block(group, plank, 0, 1.83, .045, 2.07, .58, .19);
    mesh(new THREE.PlaneGeometry(1.94, .49), matte(0xffffff, { map: labelTexture(sign, '#294638', '#ebd38f', 256, 72) }), group, 0, 1.83, .148, false);
  }
  for (const [begin, side] of [[99, 1], [194, 1], [423, -1], [479, -1], [564, 1], [704, -1]]) {
    for (let i = 0; i < 3; i++) {
      const p = at(begin + i * 5.1);
      const o = side * (p.half + .49);
      const x = p.x + p.rx * o, z = p.z + p.rz * o;
      const g = new THREE.Group();
      g.position.set(x, Math.max(groundY(x, z), p.y - .5), z);
      g.rotation.y = -Math.atan2(p.fx, -p.fz) - side * .32;
      scene.add(g);
      block(g, materials.wood, 0, .67, 0, .12, 1.34, .14);
      block(g, plank, 0, 1.07, .055, .91, .52, .13);
      for (const v of [-1, 1]) {
        const bar = block(g, bright, -side * .045, 1.07 + v * .096, .129, .37, .081, .035);
        bar.rotation.z = side * v * .50;
      }
    }
  }
  const banners = [];
  for (let i = 0; i < 7; i++) {
    const p = at(distance * .61 + i * 5);
    const offset = p.half + 2.1;
    const x = p.x - p.rx * offset, z = p.z - p.rz * offset;
    const y = groundY(x, z);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = -Math.atan2(p.fx, -p.fz);
    scene.add(g);
    block(g, materials.wood, 0, 1.55, 0, .094, 3.1, .099);
    const flag = mesh(geometry([0, 0, 0, 1.5, -.28, 0, .04, -.70, 0], [0, 2, 1]), bannerMat[i % 3], g, .04, 2.97, 0, false);
    flag.material.side = THREE.DoubleSide;
    banners.push(flag);
  }
  return banners;
}

export function buildScenery(scene, materials) {
  const sky = buildSky(scene);
  mountainRidges(scene, materials);
  buildTerrain(scene, materials);
  buildRoad(scene, materials);
  buildBridges(scene, materials);
  const water = buildWater(scene);
  const flora = buildFlora(scene, materials);
  const lights = startGate(scene, materials);
  for (const rail of routeRails) {
    if (rail.stone === undefined) fence(scene, materials.wood, rail.from, rail.to, rail.side, rail.inset, 1.03);
  }
  const houseSites = [
    [distance * .455, -18, 1.06, false], [distance * .47, -31, .86, false],
    [distance * .482, 29, 1.15, false], [distance * .563, 15, 1.29, true], [distance * .59, 23, .89, false],
    [distance * .68, -54, 1.02, false], [distance * .72, -69, .92, false], [distance * .76, 28, 1.05, false],
    [distance * .785, 24, .82, false]
  ];
  for (const [s, offset, size, lodge] of houseSites) {
    const p = at(s);
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    chalet(scene, materials, x, z, size, -Math.atan2(p.fx, -p.fz) + (offset > 0 ? -Math.PI / 2 : Math.PI / 2), lodge);
  }
  const cows = pastureAnimals(scene, distance * .442);
  const banners = roadSigns(scene, materials);
  return {
    colliders: flora.colliders,
    lights,
    update(time, camera, player) {
      sky.position.copy(camera.position);
      for (const material of water) material.uniforms.tick.value = time;
      for (const head of cows) head.rotation.x = Math.sin(time * .75 + head.parent.position.x) * .15;
      for (let i = 0; i < banners.length; i++) banners[i].rotation.y = Math.sin(time * 3.30 + i) * .36;
      for (const group of flora.treeBatches) {
        const d = (group.centre.x - player.x) ** 2 + (group.centre.z - player.z) ** 2;
        group.bark.visible = group.leaf.visible = d < 52 ** 2;
        group.distantBark.visible = group.distantLeaf.visible = d >= 52 ** 2 && d < 111 ** 2;
      }
      for (const object of flora.details) {
        const b = object.boundingSphere;
        const d = (b.center.x - player.x) ** 2 + (b.center.z - player.z) ** 2;
        object.visible = d < 108 ** 2;
        object.castShadow = d < 54 ** 2;
      }
      for (const object of flora.closeGrass) {
        const b = object.boundingSphere;
        object.visible = (b.center.x - player.x) ** 2 + (b.center.z - player.z) ** 2 < 61 ** 2;
      }
    }
  };
}
