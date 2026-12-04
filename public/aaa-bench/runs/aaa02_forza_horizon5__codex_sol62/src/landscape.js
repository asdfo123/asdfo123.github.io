import * as T from '../../../_shared/three.module.js';
import {courseLength, roadPoint, terrainAt, road, smooth, mix, seeded, festival, barrier} from './course.js';
import {canvasTexture, shadowStamp} from './materials.js';

const tau = Math.PI * 2;
const scratch = new T.Object3D();
const tint = new T.Color();
export function batch(scene, geometry, material, shadow = false, drawDistance = 0) {
  const cells = new Map();
  return {
    put(x, y, z, sx, sy, sz, heading = 0, color = 0xffffff, pitch = 0, roll = 0) {
      const key = Math.floor(x / 82) + ',' + Math.floor(z / 82);
      if (!cells.has(key)) cells.set(key, []);
      scratch.position.set(x, y, z); scratch.scale.set(sx, sy, sz);
      scratch.rotation.set(pitch, heading, roll, 'YXZ'); scratch.updateMatrix();
      cells.get(key).push([scratch.matrix.clone(), color]);
    },
    commit() {
      for (const values of cells.values()) {
        const mesh = new T.InstancedMesh(geometry, material, values.length);
        values.forEach(([matrix, color], i) => {
          mesh.setMatrixAt(i, matrix);
          mesh.setColorAt(i, tint.set(color));
        });
        mesh.castShadow = shadow;
        mesh.receiveShadow = !drawDistance;
        mesh.computeBoundingSphere();
        if (drawDistance) scene.userData.localScenery.push({mesh, radius: drawDistance, center: mesh.boundingSphere.center});
        scene.add(mesh);
      }
      cells.clear();
    },
  };
}
function coloredMesh(positions, colors) {
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}
const plantMat = new T.MeshLambertMaterial({vertexColors: true, side: T.DoubleSide});
function bladeFan(kind) {
  const rng = seeded(715 + kind), positions = [], colors = [];
  const palette = [
    [0x635639, 0x8e9346, 0xc2ab61],
    [0x445740, 0x597c4d, 0xa2a868],
    [0x355845, 0x618b7b, 0xb4bd84],
    [0x3e5835, 0x6e8a44, 0xd3b36c],
  ][kind].map(color => new T.Color(color));
  const count = [27, 26, 15, 35][kind];
  const triangle = (a, b, c, ca, cb, cc) => {
    positions.push(...a, ...b, ...c);
    colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  };
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + rng() * .35, r = .17 + rng() * .77;
    const h = [.48, .65, .93, .85][kind] * (.30 + .9 * rng());
    const w = [.036, .15, .10, .10][kind] * (.45 + rng() * .77);
    const dx = Math.sin(a), dz = Math.cos(a);
    const base = [dx * .035, 0, dz * .035], tip = [dx * r, h * (.47 + rng() * .52), dz * r];
    const cr = r * .54;
    const middle = [dx * cr, h * .82, dz * cr];
    const left = [middle[0] - dz * w, h * .73, middle[2] + dx * w];
    const right = [middle[0] + dz * w, h * .71, middle[2] - dx * w];
    triangle(base, left, middle, palette[0], palette[1], palette[1]);
    triangle(base, middle, right, palette[0], palette[1], palette[0]);
    triangle(left, tip, middle, palette[1], palette[2], palette[1]);
    triangle(middle, tip, right, palette[1], palette[2], palette[1]);
  }
  return coloredMesh(positions, colors);
}
function palmCrown() {
  const rng = seeded(683), positions = [], colors = [];
  const base = new T.Color(0x4e6329), tip = new T.Color(0xadb655), dry = new T.Color(0xa1853f);
  function tri(a, b, c, color, shade = 1) {
    positions.push(...a, ...b, ...c);
    for (const s of [.82, shade, 1.12]) colors.push(color.r * s, color.g * s, color.b * s);
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.39996 + rng() * .2;
    const length = (i < 10 ? 2.3 : 1.46) * (.76 + rng() * .42);
    const elevation = i < 10 ? rng() * .58 - .26 : rng() * .85 + .65;
    const dx = Math.sin(a), dz = Math.cos(a);
    const line = t => [dx * t * length, Math.sin(t * Math.PI * .82) * elevation - t ** 4 * (i < 10 ? .45 : .03), dz * t * length];
    for (let j = 0; j < 8; j++) {
      const t = j / 9, mid = line(t), next = line((j + 1.15) / 9);
      tri([mid[0] + dz * .024, mid[1], mid[2] - dx * .024], mid, next, j < 7 ? base : tip);
      for (const side of [-1, 1]) {
        const w = Math.sin((t * .89 + .10) * Math.PI) * (.49 + rng() * .21) * side;
        const leaf = [next[0] * 1.19 + dz * w, next[1] - .18 - rng() * .15, next[2] * 1.19 - dx * w];
        const ridge = [mix(next[0], leaf[0], .52), leaf[1] + .13, mix(next[2], leaf[2], .52)];
        const c = i < 2 && j < 7 ? dry : base.clone().lerp(tip, t * (.5 + rng() * .38));
        tri(mid, leaf, ridge, c, 1.0); tri(mid, ridge, next, c, .86);
      }
    }
  }
  return coloredMesh(positions, colors);
}
function cactusStem() {
  const geo = new T.CylinderGeometry(.92, 1, 1, 12, 3, false);
  const pos = geo.attributes.position, colors = [];
  const light = new T.Color(0x8b9a5f), shade = new T.Color(0x4d6337);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(x, z);
    const rib = Math.cos(a * 6);
    const taper = y > .27 ? 1 - 2.9 * ((y - .27) ** 2) / .23 : 1;
    pos.setXYZ(i, x * (1 + .075 * rib) * taper, y + .5, z * (1 + .075 * rib) * taper);
    const c = shade.clone().lerp(light, .27 + .30 * rib + y * .24);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
function barkTexture() {
  return canvasTexture(64, 256, (ctx, w, h) => {
    const rng = seeded(71);
    ctx.fillStyle = '#8c7459'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 720; i++) {
      ctx.fillStyle = rng() < .58 ? '#64544280' : '#baa08375';
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 5, 1 + rng() * 7);
    }
    for (let y = 5; y < h; y += 9) {
      ctx.strokeStyle = '#524734ac'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, y);
      for (let i = 1; i <= 12; i++) ctx.lineTo(i * w / 12, y + Math.sin(i * 1.7 + y) * 1.6);
      ctx.stroke();
      ctx.strokeStyle = '#c9ab8175'; ctx.beginPath(); ctx.moveTo(0, y + 2); ctx.lineTo(w, y + 3); ctx.stroke();
    }
  });
}

export function landscape(scene) {
  const rng = seeded(26081);
  const sandShade = batch(scene, new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: shadowStamp(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, opacity: .66,
  }), false, 148);
  const fans = Array.from({length: 4}, (_, i) => batch(scene, bladeFan(i), plantMat, false, 137));
  const trunkGeo = new T.CylinderGeometry(.115, .177, 1, 9, 5);
  const tp = trunkGeo.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const t = tp.getY(i) + .5;
    tp.setX(i, tp.getX(i) + t * t * .31); tp.setY(i, t);
  }
  trunkGeo.computeVertexNormals();
  const wood = batch(scene, trunkGeo, new T.MeshLambertMaterial({map: barkTexture()}), true, 275);
  const crowns = batch(scene, palmCrown(), plantMat, true, 275);
  const cactus = batch(scene, cactusStem(), new T.MeshLambertMaterial({vertexColors: true}), true, 224);
  const cactusJoints = batch(scene, new T.SphereGeometry(1, 6, 4), new T.MeshLambertMaterial({color: 0x78844c}), false, 224);
  const stones = batch(scene, new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({flatShading: true, roughness: .96}), false, 195);
  const flowerGeo = new T.IcosahedronGeometry(1, 0);
  const flowers = batch(scene, flowerGeo, new T.MeshStandardMaterial({roughness: .88}), false, 128);
  function shadow(x, y, z, r, heading) {
    sandShade.put(x + r * .16, y + .035, z + r * .14, r, r * .68, 1, heading, 0xffffff, -Math.PI / 2);
  }
  function palm(x, z, h) {
    const y = terrainAt(x, z), a = rng() * tau, scale = .63 + h * .055;
    wood.put(x, y, z, 1.15, h, 1.15, a);
    crowns.put(x + Math.cos(a) * .35, y + h - .07, z - Math.sin(a) * .35, scale, scale, scale, a);
    fans[0].put(x, y, z, h * .11, .85, h * .13, a);
    shadow(x, y, z, 1.6, a);
  }
  function saguaro(x, z, h) {
    const y = terrainAt(x, z), a = rng() * tau, r = .11 + h * .025;
    cactus.put(x, y, z, r, h, r, a);
    const arms = h > 2.3 ? 2 + Math.floor(rng() * 2) : 0;
    for (let i = 0; i < arms; i++) {
      const angle = a + i * 2.36, dx = Math.cos(angle), dz = -Math.sin(angle);
      const elbow = .31 + rng() * .34, base = y + h * (.31 + rng() * .28), radius = r * .70;
      cactusJoints.put(x + dx * elbow * .53, base, z + dz * elbow * .53, elbow * .72, radius, radius, angle);
      cactusJoints.put(x + dx * elbow, base, z + dz * elbow, radius, radius, radius, angle);
      cactus.put(x + dx * elbow, base, z + dz * elbow, radius, h * (.24 + rng() * .19), radius, angle);
    }
    shadow(x, y, z, h * .47, a);
  }
  for (let s = 12; s < courseLength - 1; s += 3.85) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const off = i < 2 ? 8.0 + rng() * 11 : 18 + rng() ** 1.8 * 96;
        const position = s + rng() * 3.8;
        if (festival(position) && off < 18) continue;
        if (off < 8.6 && barrier(position)) continue;
        const {x, z} = roadPoint(position, side * off);
        const y = terrainAt(x, z), a = rng() * tau;
        const type = rng(), season = Math.sin(s / 84 + side);
        if (type < .055 + .032 * season && off > 11 && (off < 48 || rng() < .45)) palm(x, z, 2.9 + rng() ** .75 * 6.2);
        else if (type < .175) saguaro(x, z, 1 + rng() ** .65 * 5.3);
        else if (type < .25) {
          const r = .13 + rng() ** 3 * 1.35;
          stones.put(x, y + r * .18, z, r, r * (.36 + rng() * .52), r * .76, a, rng() < .5 ? 0xa89178 : 0xc2a889);
          shadow(x, y, z, r * 1.7, a);
        } else {
          const k = Math.floor(rng() * 4);
          const r = .28 + rng() ** 1.5 * (k === 2 ? 1.25 : 1.7);
          fans[k].put(x, y - .02, z, r, r * (.56 + rng() * .6), r, a);
          if (r > .7) shadow(x, y, z, r * 1.32, a);
          if (i < 2 && k === 1 && rng() < .22) for (let j = 0; j < 6; j++) {
            flowers.put(x + (rng() - .5) * r, y + r * (.1 + rng() * .23), z + (rng() - .5) * r, .04, .04, .04, a, rng() < .6 ? 0xe1ad48 : 0xd98298);
          }
        }
      }
    }
  }
  for (const [s, o, h] of [[76,-11,6.8],[87,11,6],[104,-14,7.8],[119,13,6.2],[156,17,8],[177,-19,7],[193,-16,6],[225,19,7.3],[250,18,8.6],[260,-23,6],[285,19,7]]) {
    const {x,z} = roadPoint(s,o); palm(x,z,h);
  }
  for (let s = 57; s < courseLength - 35; s += 9 + rng() * 8) {
    for (const side of [-1,1]) {
      const origin = 8.0 + rng() * 8.0;
      for (let k = 0; k < 10; k++) {
        const pos = s + (rng() - .5) * 8, offset = Math.max(7.35, origin + (rng() - .5) * 5);
        if (festival(pos) && offset < 16) continue;
        const {x,z} = roadPoint(pos, side * offset), scale = .29 + rng() * .61;
        const variant = rng() < .51 ? 0 : rng() < .85 ? 1 : 3;
        fans[variant].put(x,terrainAt(x,z)-.027,z,scale,scale*(.37+rng()*.83),scale,rng()*tau);
      }
    }
  }
  for (const [s, o, h] of [[98,-20,4.8],[115,21,5.3],[147,-14,4],[174,26,5.9],[209,-30,3.8]]) {
    const {x,z} = roadPoint(s,o); saguaro(x,z,h);
  }
  [sandShade, ...fans, wood, crowns, cactus, cactusJoints, stones, flowers].forEach(b => b.commit());
}

export function mountains(scene) {
  const rng = seeded(71843);
  const lines = [
    [-527, -650, 980, 375, 177, 0xa58d7c], [504, -809, 612, 320, 143, 0xaf9a85],
    [-520, -1310, 1100, 670, 246, 0x938c92], [222, -1850, 950, 435, 287, 0x9d9395],
    [988, -1490, 750, 455, 214, 0xa99786], [1030, -749, 435, 225, 83, 0xb59a80],
    [1000, -2060, 870, 490, 193, 0x9d9190], [-310, -400, 425, 178, 66, 0xbba07e],
  ];
  for (const [cx, cz, width, depth, height, col] of lines) {
    const geom = new T.PlaneGeometry(width, depth, 52, 25);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position, colors = [];
    const pigment = new T.Color(col);
    const phase = rng() * 6;
    for (let i = 0; i < pos.count; i++) {
      const localX = pos.getX(i), localZ = pos.getZ(i);
      const u = localX / width + .5, v = localZ / depth + .5;
      const edge = Math.sin(u * Math.PI) ** .78 * Math.sin(v * Math.PI) ** .85;
      const ridge = .61 + Math.sin(u * 18 + phase) * .17 + Math.sin(u * 30.8 + v * 7) * .084 + Math.cos(u * 51.5 - v * 10) * .071;
      const creases = Math.sin(u * 113 + v * 27) * (1.45 + edge * height * .038);
      const y = -5 + height * edge * ridge + creases * edge + (rng() - .5) * edge * height * .025;
      pos.setY(i, y);
      const streaks = .91 + Math.sin(y * .14 + u * 12) * .05 + Math.cos(localX * .14 + localZ * .041) * .045;
      const stone = pigment.clone().multiplyScalar(streaks + .097 * rng());
      if (y > height * .66 && height > 220) stone.lerp(new T.Color(0xdad6cb), .22 * smooth(.66,.77,y / height));
      colors.push(stone.r, stone.g, stone.b);
    }
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geom.computeVertexNormals();
    const mesh = new T.Mesh(geom, new T.MeshStandardMaterial({vertexColors:true, roughness: 1}));
    mesh.position.set(cx, 0, cz);
    scene.add(mesh);
  }
}
