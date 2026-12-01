import * as THREE from '../../_shared/three.module.js';
import { box, ball } from './scenery.mjs';
import { clamp, random, place, frame } from './course.mjs';

const standard = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: .67, ...opts });
const tau = Math.PI * 2;
const rng = random(928558);
function output(group, geometry, material, x, y, z, rotation = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.rotation.z = rotation;
  m.castShadow = m.receiveShadow = true;
  group.add(m);
  return m;
}
function panel(group, mat, outline, top, depth) {
  const shape = new THREE.Shape();
  outline.forEach(([x, z], i) => i ? shape.lineTo(x, z) : shape.moveTo(x, z));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: .075, bevelSize: .07, bevelSegments: 2, steps: 1
  });
  g.rotateX(Math.PI / 2);
  return output(group, g, mat, 0, top, 0);
}
export function makeKart(scene) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.rotation.order = 'YXZ'; root.add(body); scene.add(root);
  const blue = new THREE.MeshPhysicalMaterial({ color: '#173868', roughness: .34, metalness: .22, clearcoat: .8 });
  const enamel = new THREE.MeshPhysicalMaterial({ color: '#326bb1', roughness: .31, metalness: .13, clearcoat: .9 });
  const pearl = standard('#e5f2eb', { metalness: .22, roughness: .35 });
  const teal = standard('#38c0b1', { roughness: .38, emissive: '#127f67', emissiveIntensity: .16 });
  const steel = standard('#7c8d94', { metalness: .64, roughness: .38 });
  const dark = standard('#212532', { metalness: .33 });
  const rubber = standard('#171619', { roughness: .94 });
  const tread = standard('#24262b', { roughness: 1 });
  const red = standard('#b01f32', { emissive: '#fe2135', emissiveIntensity: .39, roughness: .33 });
  const amber = standard('#fbd786', { emissive: '#ffe5a5', emissiveIntensity: .64, roughness: .38 });
  const seat = standard('#453a56');
  box(body, dark, 0, .43, 0, 1.69, .27, 2.76);
  panel(body, blue, [[-.98,-1.24],[-.64,-1.55],[.65,-1.55],[.98,-1.18],[.97,-.25],[.69,.39],[.60,1.46],[.37,1.66],[-.38,1.66],[-.63,1.4],[-.69,.38],[-.99,-.24]], .77, .34);
  ball(body, enamel, 0, .73, .93, .57, .26, .82);
  box(body, pearl, 0, .846, 1.14, .16, .10, .83).rotation.x = -.10;
  box(body, seat, 0, .84, -.49, .79, .38, .76).rotation.x = -.34;
  box(body, steel, 0, .40, -1.57, 1.89, .13, .18);
  box(body, dark, 0, .525, -1.60, 1.43, .26, .072);
  box(body, enamel, 0, .59, -1.63, 1.67, .17, .11);
  box(body, steel, 0, .39, 1.61, 1.29, .114, .19);
  for (const side of [-1, 1]) {
    box(body, steel, side * .91, .46, .01, .14, .21, 1.26);
    ball(body, enamel, side * .83, .66, .05, .277, .20, .69);
    box(body, teal, side * .91, .736, .062, .18, .062, .76);
    box(body, red, side * .62, .779, -1.513, .45, .12, .13);
    box(body, amber, side * .34, .64, 1.62, .24, .112, .09);
    box(body, steel, side * .47, .85, -1.15, .095, .59, .095).rotation.x = -.22;
    output(body, new THREE.CylinderGeometry(.143, .194, .62, 10).rotateX(Math.PI / 2), steel, side * .57, .36, -1.47);
    output(body, new THREE.CylinderGeometry(.083, .083, .016, 10).rotateX(Math.PI / 2), dark, side * .57, .36, -1.783);
  }
  panel(body, enamel, [[-1.30,-1.35],[-.98,-1.07],[.98,-1.07],[1.30,-1.35],[1.05,-1.56],[-1.05,-1.56]], 1.158, .09);
  box(body, teal, 0, 1.12, -1.568, 1.92, .055, .033);
  for (const side of [-1, 1]) {
    box(body, pearl, side * .925, 1.179, -1.35, .12, .025, .34).rotation.y = side * -.21;
    box(body, blue, side * 1.23, 1.175, -1.31, .092, .219, .44).rotation.y = side * -.14;
  }
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.canvas.width = 128; ctx.canvas.height = 48;
  ctx.fillStyle = '#e9ead6'; ctx.fillRect(0, 0, 128, 48);
  ctx.fillStyle = '#194250'; ctx.fillRect(0, 0, 12, 48);
  ctx.font = '900 31px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('ALD 07', 70, 26);
  const decal = new THREE.CanvasTexture(ctx.canvas);
  decal.colorSpace = THREE.SRGBColorSpace;
  const plate = output(body, new THREE.PlaneGeometry(.67, .255), standard(0xffffff, { map: decal }), 0, .557, -1.68);
  plate.rotation.y = Math.PI;

  const wheels = [];
  for (const side of [-1, 1]) for (const front of [false, true]) {
    const joint = new THREE.Group(), roller = new THREE.Group();
    joint.position.set(side * (front ? .99 : 1.05), front ? .42 : .49, front ? 1.055 : -1.062);
    root.add(joint); joint.add(roller);
    const r = front ? .383 : .452, w = front ? .29 : .40;
    output(roller, new THREE.CylinderGeometry(r, r, w, 24).rotateZ(Math.PI / 2), rubber, 0, 0, 0);
    for (const x of [-1, 0, 1]) {
      output(roller, new THREE.TorusGeometry(r * .992, .0165, 4, 21).rotateY(Math.PI / 2), tread, x * w * .34, 0, 0);
    }
    output(roller, new THREE.CylinderGeometry(r * .64, r * .64, .035, 12).rotateZ(Math.PI / 2), pearl, side * (w / 2 + .01), 0, 0);
    output(roller, new THREE.CylinderGeometry(r * .31, r * .31, .041, 8).rotateZ(Math.PI / 2), steel, side * (w / 2 + .033), 0, 0);
    output(roller, new THREE.CylinderGeometry(r * .12, r * .12, .045, 6).rotateZ(Math.PI / 2), teal, side * (w / 2 + .053), 0, 0);
    wheels.push({ roller, joint, front });
  }
  const mauve = standard('#bd82b3', { roughness: .79 });
  const pink = standard('#ebacbc'), offWhite = standard('#f3dbc9'), eye = standard('#241b2b');
  const driver = new THREE.Group(); driver.position.set(0, .88, -.38); body.add(driver);
  ball(driver, mauve, 0, .25, 0, .38, .39, .31);
  ball(driver, teal, 0, .55, .01, .314, .13, .27);
  const scarf = box(driver, teal, -.23, .47, -.30, .16, .16, .39);
  scarf.rotation.x = -.58; scarf.rotation.y = .31;
  const head = new THREE.Group(); head.position.set(0, .78, .072); driver.add(head);
  ball(head, mauve, 0, 0, 0, .352, .317, .324);
  ball(head, offWhite, 0, -.095, .23, .263, .164, .151);
  ball(head, pink, 0, -.043, .368, .082, .062, .049);
  const ears = [];
  for (const sign of [-1, 1]) {
    ball(head, offWhite, sign * .219, .091, .216, .101, .108, .08);
    ball(head, eye, sign * .235, .086, .273, .052, .067, .048);
    const ear = new THREE.Group(); head.add(ear);
    ear.position.set(sign * .158, .214, -.02);
    ear.rotation.z = -sign * .32; ear.rotation.x = -.19 + .18 * sign;
    ball(ear, mauve, 0, .234, 0, .111, sign > 0 ? .376 : .32, .096);
    ball(ear, pink, 0, .244, .071, .066, sign > 0 ? .269 : .227, .032);
    ears.push(ear);
    ball(driver, mauve, sign * .29, .23, .41, .114, .119, .29).rotation.y = sign * .22;
  }
  output(driver, new THREE.TorusGeometry(.256, .045, 6, 14).rotateX(-.32), dark, 0, .30, .62);
  return { root, body, driver, scarf, ears, wheels };
}

export function makeStarter(scene) {
  const group = new THREE.Group(), wings = [];
  scene.add(group);
  const shell = standard('#234968', { metalness: .46, roughness: .34 });
  const metal = standard('#997850', { metalness: .29 });
  const top = standard('#578dbc', { metalness: .1, side: THREE.DoubleSide, roughness: .39 });
  const dark = standard('#284286', { metalness: .17, side: THREE.DoubleSide });
  const lamp = standard('#ff3923', { emissive: '#ff3923', emissiveIntensity: 1.5 });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: drawFlare(), color: '#ff3923', opacity: .61,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(0, -.48, -.53); glow.scale.setScalar(1.39); group.add(glow);
  ball(group, shell, 0, .25, 0, .49, .39, .48);
  box(group, metal, 0, -.14, 0, .14, .48, .14);
  box(group, shell, 0, -.48, 0, .73, .59, .69);
  box(group, metal, 0, -.28, -.016, .83, .11, .73);
  box(group, metal, 0, -.73, -.016, .77, .11, .72);
  const ring = output(group, new THREE.TorusGeometry(.25, .062, 8, 20), metal, 0, -.48, -.36);
  ring.rotation.y = Math.PI;
  ball(group, lamp, 0, -.48, -.367, .211, .211, .115);
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(side * .23, .35, 0); group.add(pivot);
    const shape = new THREE.Shape();
    shape.moveTo(0, -.34); shape.quadraticCurveTo(side * 1.16, -.92, side * 2.85, -.52);
    shape.quadraticCurveTo(side * 2.46, .25, side * 1.91, .49);
    shape.quadraticCurveTo(side * .94, .67, 0, .30); shape.closePath();
    const wing = output(pivot, new THREE.ShapeGeometry(shape, 14).rotateX(Math.PI / 2), top, 0, 0, 0);
    wing.castShadow = false;
    for (let i = 0; i < 10; i++) {
      const x = side * (.33 + i * .215);
      const feather = box(pivot, dark, x, .011, .27 - i ** 2 * .004, .057, .021, .63 - i * .022, false);
      feather.rotation.y = -side * (.73 + .03 * i);
    }
    wings.push(pivot);
  }
  const pos = place(2.5, -3.25), f = frame(2.5);
  return (t, count) => {
    const flying = Math.max(0, -count);
    group.visible = flying < 1.2;
    group.position.set(pos.x - f.nx * flying * 3, pos.y + 4.36 + Math.sin(t * 5.4) * .13 + flying ** 2 * 10, pos.z + f.tz * flying * 5);
    group.rotation.y = Math.atan2(f.tx, f.tz) - .07 + flying * .8;
    wings.forEach((wing, i) => wing.rotation.z = (i ? 1 : -1) * (.26 + .67 * Math.sin(t * 12)));
    const color = count > 1.06 ? '#ff2932' : count > 0 ? '#ff9d16' : '#57ff32';
    lamp.color.set(color); lamp.emissive.set(color); glow.material.color.set(color);
  };
}

function drawFlare() {
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.canvas.width = ctx.canvas.height = 96;
  const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 47);
  g.addColorStop(0, '#fff'); g.addColorStop(.13, '#fff9');
  g.addColorStop(.47, '#fff3'); g.addColorStop(1, '#fff0');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
  return new THREE.CanvasTexture(ctx.canvas);
}
export function makeEffects(scene, renderer) {
  const count = 540, particles = [];
  const p = new Float32Array(count * 3), c = new Float32Array(count * 3), d = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  for (const [name, data] of [['position', p], ['tint', c], ['detail', d]]) {
    geo.setAttribute(name, new THREE.BufferAttribute(data, 3).setUsage(THREE.DynamicDrawUsage));
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { screen: { value: 720 } },
    vertexShader: `
      attribute vec3 tint;
      attribute vec3 detail;
      uniform float screen;
      varying vec3 col;
      varying vec2 info;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(detail.x * screen * .81 / -mv.z, 1., 99.);
        info=detail.yz; col=tint;
      }`,
    fragmentShader: `
      varying vec3 col;
      varying vec2 info;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float shape=1.-smoothstep(.09,.5,length(p));
        if(info.y>.5) shape*=.52+.48*sin(p.x*27.+p.y*19.);
        gl_FragColor=vec4(col,shape*info.x);
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Points(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh);
  for (let i = 0; i < count; i++) particles.push({ life: 0 });
  let head = 0;
  const colors = ['#b98547', '#ffdb69', '#ffa126', '#51caff', '#ffe998', '#e6bd65', '#b26032'].map(c => new THREE.Color(c));
  const flareMap = drawFlare();
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flareMap, color: '#ff981e', opacity: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(flame); flame.renderOrder = 3;
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    map: flareMap, color: '#ff8822', opacity: 0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(lamp);

  function emit(x, y, z, vx, vy, vz, life, size, kind, alpha) {
    particles[head] = { x, y, z, vx, vy, vz, life, total: life, size, kind, alpha };
    head = (head + 1) % count;
  }
  function burst(v, kind) {
    for (let i = 0; i < 25; i++) {
      const a = rng() * tau, speed = 1.5 + rng() * 4.1;
      emit(v.x, v.y + .3, v.z, Math.cos(a) * speed, 1.5 + rng() * 4.0, Math.sin(a) * speed,
        .25 + rng() * .65, .11 + rng() * .16, kind, .87);
    }
  }
  function update(dt, body, f, speed, drift, boost, surface, t) {
    const emission = clamp(Math.abs(speed) / 25, 0, 1);
    const active = boost || drift || emission > .64;
    const v = body.position;
    const color = boost ? '#54cafa' : drift ? '#ffb223' : '#ff7b24';
    flame.material.color.set(color); lamp.material.color.set(color);
    flame.material.opacity = boost ? .88 : drift ? .58 : emission * .18;
    flame.position.set(v.x - f.tx * 1.51, v.y + .27, v.z - f.tz * 1.51);
    flame.scale.setScalar((boost ? 3.6 : drift ? 2.75 : 1.4) + .29 * Math.sin(t * 97));
    lamp.position.set(flame.position.x, v.y + .03, flame.position.z);
    lamp.scale.set(boost ? 4.5 : 3.0, 1, boost ? 6.5 : 3.2);
    lamp.material.opacity = boost ? .64 : drift ? .51 : emission * .27;
    for (const side of [-1, 1]) {
      if (rng() > emission * .90) continue;
      const x = v.x + side * f.nx * .98 - f.tx * 1.21;
      const z = v.z + side * f.nz * .98 - f.tz * 1.21;
      if (surface !== 'stone') emit(x, v.y + .055, z, (rng() - .5) * 2.8, .29 + rng() * .74, (rng() - .5) * 2.8,
        .28 + rng() * .45, .21 + rng() * .21, 0, .34);
      if (active) emit(x, v.y + .15, z, -f.tx * (boost ? 9 : 2), .17 + rng() * .45, -f.tz * (boost ? 9 : 2),
        .19 + rng() * (boost ? .39 : .26), boost ? .40 + rng() * .40 : .15 + rng() * .14,
        boost ? 3 : drift ? 2 : 1, boost ? .67 : .59);
    }
    for (let i = 0; i < count; i++) {
      const a = particles[i];
      if (a.life <= 0) { d[i * 3 + 1] = 0; continue; }
      a.life -= dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      if (a.kind === 4) a.vy -= dt * 9;
      const left = clamp(a.life / a.total, 0, 1);
      p.set([a.x, a.y, a.z], i * 3);
      const shade = colors[a.kind]; c.set([shade.r, shade.g, shade.b], i * 3);
      d.set([a.size * (a.kind < 4 ? 1.83 - left * .83 : 1.0), left * a.alpha, a.kind === 3 ? 0 : 1], i * 3);
    }
    for (const a of Object.values(geo.attributes)) a.needsUpdate = true;
    mat.uniforms.screen.value = renderer.domElement.height;
  }
  function clear() {
    for (const p of particles) p.life = 0;
  }
  return { burst, emit, update, clear };
}

export function makeItems(scene, specs) {
  const electric = new THREE.MeshPhysicalMaterial({ color: '#1269bf', roughness: .27, metalness: .26, clearcoat: .88, emissive: '#00358e', emissiveIntensity: .42 });
  const steel = standard('#a6bfc9', { metalness: .52 });
  const glass = standard('#65eeff', { emissive: '#22bfff', emissiveIntensity: 1.4 });
  const gold = standard('#cc7a13', { roughness: .68 });
  const top = standard('#ffc740', { roughness: .66 });
  const dark = standard('#745522');
  const map = drawFlare();
  return specs.map(({ s, lane, kind }, i) => {
    const g = new THREE.Group();
    g.position.copy(place(s, lane)); scene.add(g);
    const prop = new THREE.Group(); g.add(prop);
    if (kind === 'nitro') {
      const core = new THREE.Group(); prop.add(core);
      core.rotation.z = -.25;
      ball(core, electric, 0, .44, 0, .46, .59, .35);
      output(core, new THREE.CylinderGeometry(.235, .23, .22, 12), steel, 0, .973, 0);
      output(core, new THREE.CylinderGeometry(.149, .149, .14, 12), glass, 0, 1.12, 0);
      for (const side of [-1, 1]) {
        const shape = new THREE.Shape();
        shape.moveTo(.06, .79); shape.lineTo(-.19, .48); shape.lineTo(-.03, .47);
        shape.lineTo(-.11, .22); shape.lineTo(.20, .56); shape.lineTo(.038, .55); shape.closePath();
        const badge = output(core, new THREE.ShapeGeometry(shape), glass, 0, 0, side * .35);
        badge.rotation.y = side < 0 ? Math.PI : 0;
      }
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#2c8bff', transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.y = .48; glow.scale.setScalar(2.18); prop.add(glow);
    } else {
      output(prop, new THREE.ConeGeometry(.26, 1.40, 7), top, 0, .73, 0).rotation.z = -.16;
      output(prop, new THREE.CylinderGeometry(.065, .12, .20, 5), dark, -.112, 1.34, 0);
      for (let j = 0; j < 5; j++) {
        const angle = j * tau / 5;
        const shard = ball(prop, j % 2 ? gold : top, Math.cos(angle) * .39, .14, Math.sin(angle) * .39, .62, .145, .174);
        shard.rotation.y = -angle; shard.rotation.z = Math.sin(j) * .14;
      }
    }
    return { s, lane, kind, g, prop, i, active: true };
  });
}
