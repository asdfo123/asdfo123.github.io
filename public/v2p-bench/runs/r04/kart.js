import * as THREE from '../../_shared/three.module.js';
import { at, roadY, distance, randomSeed, clamp } from './route.js';
import { color, geometry, matte, mesh } from './art.js';

const box = new THREE.BoxGeometry(1, 1, 1);
const sphere = new THREE.SphereGeometry(1, 18, 12);
const tire = new THREE.CylinderGeometry(.335, .335, .29, 26, 2);
const rim = new THREE.CylinderGeometry(.219, .219, .31, 22, 1);
const tau = Math.PI * 2;

function ellipsoid(parent, material, x, y, z, sx, sy, sz) {
  const m = mesh(sphere, material, parent, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

function cuboid(parent, material, x, y, z, sx, sy, sz) {
  const m = mesh(box, material, parent, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

function bodyShell() {
  const shapes = [
    [-1.43, .50, .31, .47], [-1.26, .69, .27, .54], [-.80, .79, .22, .63],
    [-.27, .84, .22, .57], [.22, .80, .24, .58], [.73, .78, .24, .67],
    [1.13, .70, .29, .64], [1.27, .58, .34, .56]
  ];
  const pos = [], ids = [];
  for (let i = 0; i < shapes.length; i++) {
    const [z, w, bottom, top] = shapes[i];
    pos.push(-w * .77, bottom, z, w * .77, bottom, z,
      w, bottom * .34 + top * .66, z, w * .77, top, z,
      -w * .77, top, z, -w, bottom * .34 + top * .66, z);
    if (i < shapes.length - 1) {
      for (let j = 0; j < 6; j++) {
        const a = i * 6 + j, b = i * 6 + (j + 1) % 6;
        ids.push(a, b, a + 6, b, b + 6, a + 6);
      }
    }
  }
  for (let j = 1; j < 5; j++) {
    const end = (shapes.length - 1) * 6;
    ids.push(0, j + 1, j, end, end + j, end + j + 1);
  }
  return geometry(pos, ids);
}

function foxEar(parent, outside, inside, sign) {
  const out = mesh(geometry([
    -.17, 0, 0, .13, -.015, .02, sign * .074, .36, -.073, .02, .04, -.158, .002, .035, .098
  ], [0, 2, 3, 3, 2, 1, 0, 4, 2, 2, 4, 1, 0, 3, 4, 4, 3, 1]), outside, parent, sign * .21, .19, .012);
  const lining = mesh(geometry([-.106, .042, -.075, .093, .04, -.074, sign * .061, .263, -.098], [0, 2, 1]), inside, out);
  lining.material.side = THREE.DoubleSide;
}

function license(parent) {
  const plaque = document.createElement('canvas');
  plaque.width = 192; plaque.height = 64;
  const g = plaque.getContext('2d');
  g.fillStyle = '#e7d291';
  g.fillRect(0, 0, 192, 64);
  g.strokeStyle = '#384543';
  g.lineWidth = 5;
  g.strokeRect(4, 4, 184, 56);
  g.fillStyle = '#253b37';
  g.font = '900 35px system-ui';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('ALP • 07', 96, 34);
  const map = new THREE.CanvasTexture(plaque);
  map.colorSpace = THREE.SRGBColorSpace;
  const plate = mesh(new THREE.PlaneGeometry(.55, .177), matte(0xffffff, { map }), parent, 0, .425, 1.348);
  plate.castShadow = false;
}

export function buildKart(scene, materials) {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);
  scene.add(root);
  const teal = matte(0x126e65, { roughness: .35, metalness: .31, side: THREE.DoubleSide });
  const lightTeal = matte(0x239b8a, { roughness: .36, metalness: .13 });
  const amber = matte(0xe9b053, { roughness: .43, metalness: .18 });
  const alloy = matte(0xc9c0a2, { roughness: .45, metalness: .25 });
  const black = matte(0x26312e);
  const steel = matte(0x3b4645, { roughness: .39, metalness: .6 });
  const red = matte(0xc34824, { emissive: 0xc52e13, emissiveIntensity: .6, roughness: .37 });
  const head = matte(0xffe4a8, { emissive: 0xffc86e, emissiveIntensity: .35 });
  mesh(bodyShell(), teal, rig);
  ellipsoid(rig, lightTeal, 0, .50, -.75, .64, .17, .63);
  cuboid(rig, amber, 0, .681, -.83, .15, .016, .92);
  cuboid(rig, steel, 0, .30, 1.18, 1.53, .16, .22);
  cuboid(rig, black, 0, .39, 1.307, 1.36, .18, .082);
  cuboid(rig, steel, 0, .30, -1.32, 1.48, .16, .175);
  cuboid(rig, black, 0, .56, .33, .68, .13, .82);
  ellipsoid(rig, black, 0, .705, .50, .37, .32, .20);
  for (const side of [-1, 1]) {
    cuboid(rig, alloy, side * .72, .49, .946, .13, .27, .30).rotation.y = side * .16;
    cuboid(rig, lightTeal, side * .72, .54, .29, .23, .18, .91).rotation.y = -side * .05;
    cuboid(rig, amber, side * .846, .53, .30, .031, .068, .75);
    const lamp = cuboid(rig, red, side * .56, .558, 1.29, .24, .113, .077);
    lamp.rotation.y = -side * .119;
    ellipsoid(rig, head, side * .54, .447, -1.312, .13, .083, .072);
    cuboid(rig, steel, side * .38, .78, 1.02, .07, .28, .12).rotation.x = .29;
    const nozzle = mesh(new THREE.CylinderGeometry(.105, .115, .39, 12), alloy, rig, side * .43, .34, 1.14);
    nozzle.rotation.x = Math.PI / 2;
    ellipsoid(rig, black, side * .43, .34, 1.342, .075, .075, .014);
  }
  const wing = cuboid(rig, teal, 0, .924, 1.06, 1.73, .088, .32);
  wing.rotation.x = .17;
  cuboid(rig, amber, 0, .919, 1.22, 1.72, .057, .037);
  for (const side of [-1, 1]) cuboid(rig, lightTeal, side * .854, .96, 1.04, .065, .155, .36).rotation.x = .14;
  license(rig);
  const wheels = [];
  for (const side of [-1, 1]) {
    for (const first of [true, false]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * (first ? .772 : .838), .337, first ? -.924 : .79);
      rig.add(pivot);
      const spin = new THREE.Group();
      pivot.add(spin);
      mesh(tire, materials.rubber, spin).rotation.z = Math.PI / 2;
      mesh(rim, alloy, spin).rotation.z = Math.PI / 2;
      ellipsoid(spin, steel, side * .157, 0, 0, .032, .136, .136);
      ellipsoid(spin, amber, side * .188, 0, 0, .025, .055, .055);
      for (let i = 0; i < 5; i++) {
        const a = i * tau / 5;
        ellipsoid(spin, black, side * .168, Math.sin(a) * .155, Math.cos(a) * .155, .014, .018, .018);
      }
      wheels.push({ pivot, spin, first });
    }
  }
  const driver = new THREE.Group();
  driver.position.set(0, .57, .05);
  rig.add(driver);
  const fox = matte(0xbf683e, { roughness: 1 });
  const tan = matte(0xe8c48b);
  const dark = matte(0x44302a);
  const scarf = matte(0xce793b);
  const helmet = matte(0x415a4a, { roughness: .48 });
  const glass = matte(0x46767b, { metalness: .22, roughness: .19 });
  ellipsoid(driver, fox, 0, .24, .05, .275, .36, .24);
  ellipsoid(driver, tan, 0, .25, -.122, .21, .271, .11);
  const headRig = new THREE.Group();
  headRig.position.set(0, .64, .015);
  driver.add(headRig);
  ellipsoid(headRig, fox, 0, 0, 0, .315, .295, .269);
  ellipsoid(headRig, helmet, 0, .092, .12, .318, .232, .224);
  ellipsoid(headRig, amber, 0, .245, .088, .043, .054, .174);
  ellipsoid(headRig, tan, 0, -.107, -.206, .194, .129, .136);
  ellipsoid(headRig, dark, 0, -.09, -.321, .074, .051, .061);
  const strap = mesh(new THREE.TorusGeometry(.270, .027, 8, 29), dark, headRig, 0, .03, 0);
  strap.rotation.x = Math.PI / 2;
  strap.scale.y = .91;
  for (const side of [-1, 1]) {
    foxEar(headRig, fox, tan, side);
    ellipsoid(headRig, dark, side * .145, .035, -.222, .131, .108, .048);
    ellipsoid(headRig, glass, side * .145, .042, -.262, .103, .071, .022);
    const arm = ellipsoid(driver, fox, side * .26, .27, -.18, .092, .105, .23);
    arm.rotation.y = side * .31;
  }
  const neckwear = mesh(new THREE.TorusGeometry(.197, .044, 8, 24), scarf, driver, 0, .49, .026);
  neckwear.rotation.x = Math.PI / 2;
  const scarfTail = ellipsoid(driver, scarf, -.17, .46, .278, .103, .037, .22);
  scarfTail.rotation.y = -.4;
  const steering = mesh(new THREE.TorusGeometry(.18, .031, 8, 15), black, rig, 0, .72, -.33);
  steering.rotation.x = -.92;

  const glow = new THREE.PointLight(0xffaa37, 0, 5, 2);
  glow.position.set(0, .36, 1.43);
  rig.add(glow);
  let wheelTurn = 0;
  return {
    root,
    update(state, dt, time) {
      root.position.set(state.x, state.y + state.air, state.z);
      root.rotation.y = -state.heading;
      rig.rotation.x = state.pitch + Math.sin(time * 29) * .012 * state.rumble;
      rig.rotation.z = state.roll;
      wheelTurn -= state.speed * dt / .335;
      for (const w of wheels) {
        w.pivot.rotation.y = w.first ? -.50 * state.steer : 0;
        w.spin.rotation.x = wheelTurn;
      }
      red.emissiveIntensity = state.braking ? 2.0 : .54;
      headRig.rotation.z = state.roll * -.47;
      headRig.rotation.y = -.18 * state.steer;
      scarfTail.rotation.x = Math.sin(time * 12) * state.rumble * .23;
      glow.intensity = state.boosting ? 5 : state.drifting ? 3.0 : 0;
      glow.color.setHex(state.boosting === 1 ? 0x52e6ff : 0xffa634);
    }
  };
}

function cellMesh(materials) {
  const root = new THREE.Group();
  const shell = mesh(new THREE.OctahedronGeometry(.58, 0), materials.blue, root);
  shell.scale.set(.81, 1.24, .82);
  const core = mesh(new THREE.SphereGeometry(.37, 13, 10), materials.core, root);
  core.scale.y = 1.02;
  for (const sy of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(.23, .27, .1, 8), materials.darkBlue, root, 0, sy * .46, 0);
    const ring = mesh(new THREE.TorusGeometry(.30, .022, 6, 14), materials.core, root, 0, sy * .29, 0);
    ring.rotation.x = Math.PI / 2;
  }
  const band = mesh(new THREE.TorusGeometry(.50, .024, 6, 18), materials.ice, root);
  band.rotation.x = 1.22;
  return root;
}

function hazardMesh(materials) {
  const trap = new THREE.Group();
  mesh(new THREE.CylinderGeometry(.25, .72, .12, 12), materials.dark, trap, 0, .077, 0);
  const rotor = new THREE.Group();
  trap.add(rotor);
  mesh(new THREE.CylinderGeometry(.15, .23, .36, 9), materials.yellow, rotor, 0, .23, 0);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = i * tau / 3;
    rotor.add(arm);
    const wedge = geometry([
      -.11, .16, -.18, .13, .15, -.18, .17, .07, -.69, -.10, .10, -.71, -.03, .34, -.38
    ], [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4, 0, 3, 2, 0, 2, 1]);
    mesh(wedge, materials.yellow, arm);
    cuboid(arm, materials.yellowDark, .03, .109, -.61, .21, .051, .084).rotation.x = -.3;
  }
  return { trap, rotor };
}

export function buildItems(scene) {
  const shots = [];
  const materials = {
    blue: matte(0x1d9ed7, { transparent: true, opacity: .66, emissive: 0x1469a1, emissiveIntensity: .49, roughness: .34, metalness: .30 }),
    core: matte(0x8ce7f7, { emissive: 0x39d9fc, emissiveIntensity: .94, roughness: .42 }),
    ice: matte(0x63a2cc, { emissive: 0x2892b8, emissiveIntensity: .35 }),
    darkBlue: matte(0x266a82),
    dark: matte(0x3e3527),
    yellow: matte(0xe1a542, { emissive: 0x78541b, emissiveIntensity: .13, roughness: .48, side: THREE.DoubleSide }),
    yellowDark: matte(0x855620)
  };
  const add = (s, offset, hazard) => {
    const p = at(s);
    const y = roadY(p, offset);
    const x = p.x + p.rx * offset, z = p.z + p.rz * offset;
    const model = hazard ? hazardMesh(materials) : { trap: cellMesh(materials) };
    scene.add(model.trap);
    model.trap.position.set(x, y, z);
    shots.push({ model, x, y, z, s, hazard, live: true, offset });
  };
  for (const [s, shift] of [[54, 0], [176, -.85], [251, .7], [344, -1.1], [393, 0], [482, .9], [556, -.7], [608, 0], [683, 1], [758, 0], [828, -.7]]) {
    for (const o of [-3.45, 0, 3.45]) add(s, shift + o, false);
  }
  for (const [s, offsets] of [[112, [2.7]], [195, [-2.8]], [300, [-3.1, 2.9]], [367, [2.8]], [434, [-2.9, 1.75]],
    [524, [-3.75, .1]], [593, [2.5]], [652, [-1.9, 3.3]], [729, [0, 3.9]], [803, [-2.9, .8]]]) {
    for (const offset of offsets) add(s, offset, true);
  }
  return {
    shots,
    update(time, player) {
      for (let i = 0; i < shots.length; i++) {
        const p = shots[i];
        p.model.trap.visible = p.live && (p.x - player.x) ** 2 + (p.z - player.z) ** 2 < 115 ** 2;
        if (!p.model.trap.visible) continue;
        if (p.hazard) p.model.rotor.rotation.y = Math.sin(time * 1.5 + i) * .32;
        else {
          p.model.trap.position.y = p.y + .84 + Math.sin(time * 4 + i * .87) * .12;
          p.model.trap.rotation.set(.13, time * 1.85 + i, .19);
        }
      }
    },
    reset() {
      for (const p of shots) p.live = true;
    }
  };
}

function particleMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, '#fff'); grad.addColorStop(.19, '#fffffff2');
  grad.addColorStop(.41, '#ffffffa0'); grad.addColorStop(.75, '#ffffff25'); grad.addColorStop(1, '#ffffff00');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function effects(scene) {
  const rand = randomSeed(60);
  const count = 475;
  const particles = Array.from({ length: count }, () => ({ life: 0 }));
  const positions = new Float32Array(count * 3);
  const shades = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const opacity = new Float32Array(count);
  const geo = new THREE.BufferGeometry();
  for (const [key, array, size] of [['position', positions, 3], ['hue', shades, 3], ['size', sizes, 1], ['fade', opacity, 1]]) {
    geo.setAttribute(key, new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage));
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { tex: { value: particleMap() }, scale: { value: 700 } },
    transparent: true, depthWrite: false, vertexShader: `
      attribute vec3 hue; attribute float size; attribute float fade;
      varying vec4 cl; uniform float scale;
      void main() {
        cl=vec4(hue,fade);
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=max(0.,min(96.,size*scale/max(1.,-p.z)));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec4 cl; uniform sampler2D tex;
      void main() {
        gl_FragColor=vec4(cl.rgb,texture2D(tex,gl_PointCoord).a*cl.a);
        #include <colorspace_fragment>
      }`
  });
  const cloud = new THREE.Points(geo, material);
  cloud.frustumCulled = false;
  scene.add(cloud);
  let cursor = 0;
  const paint = {
    dust: color(0xa77749), drift: color(0xffb73a), max: color(0xf9722b),
    nitro: color(0x70eaff), turf: color(0x78834f), crash: color(0xffd47f)
  };
  function spawn(x, y, z, vx, vy, vz, life, radius, tint, alpha) {
    Object.assign(particles[cursor], { x, y, z, vx, vy, vz, life, start: life, radius, tint, alpha });
    cursor = (cursor + 1) % count;
  }
  function burst(x, y, z, type) {
    for (let i = 0; i < 22; i++) {
      spawn(x, y, z, (rand() - .5) * 7, rand() * 4.0, (rand() - .5) * 7,
        .25 + rand() * .45, .05 + rand() * .14, paint[type] || paint.crash, .94);
    }
  }
  let residue = 0;
  function update(p, dt, height) {
    material.uniforms.scale.value = height * .99;
    if (Math.abs(p.speed) > 4) {
      residue += (12 + Math.abs(p.speed) * .75) * dt;
      while (residue >= 1) {
        residue--;
        for (const side of [-1, 1]) {
          const heading = p.heading;
          const x = p.x - Math.sin(heading) * .91 + Math.cos(heading) * .65 * side;
          const z = p.z + Math.cos(heading) * .91 + Math.sin(heading) * .65 * side;
          const moving = p.boosting || p.drifting;
          const y = p.y + p.air + (p.boosting ? .32 : .09);
          const tint = p.boosting === 1 ? paint.nitro : p.boosting === 2 ? paint.max : p.drifting ? paint.drift : p.offroad ? paint.turf : paint.dust;
          spawn(x, y, z, (rand() - .5) * 1.2 - Math.sin(heading) * (moving ? 2.0 : .80),
            .2 + rand() * .27, (rand() - .5) * 1.2 + Math.cos(heading) * (moving ? 2.0 : .80),
            .25 + rand() * .38, moving ? .10 + rand() * .31 : .22 + rand() * .36, tint, moving ? .88 : .35);
        }
      }
    }
    for (let i = 0; i < count; i++) {
      const o = particles[i];
      if (o.life <= 0) {
        opacity[i] = 0;
        sizes[i] = 0;
        continue;
      }
      o.life -= dt;
      o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      positions[i * 3] = o.x; positions[i * 3 + 1] = o.y; positions[i * 3 + 2] = o.z;
      shades[i * 3] = o.tint.r; shades[i * 3 + 1] = o.tint.g; shades[i * 3 + 2] = o.tint.b;
      const f = clamp(o.life / o.start, 0, 1);
      sizes[i] = o.radius * (1 + (1 - f) * 1.38);
      opacity[i] = f * o.alpha;
    }
    for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
  }
  return { update, burst, reset: () => particles.forEach(p => { p.life = 0; }) };
}
