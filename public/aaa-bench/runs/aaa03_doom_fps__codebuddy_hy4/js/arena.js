// arena.js — gothic hell arena, architecture, lava, atmosphere, particles
import * as THREE from '../../../_shared/three.module.js';
import { materials, mesh, box, cyl, sph, rand, randInt, pick, glowMaterial, glowTexture, clamp } from './util.js';

export const ARENA_R = 26;        // playable radius (roughly circular bowl)
export const WALL_R = 30;

export function buildArena(scene) {
  const M = materials();
  const root = new THREE.Group();
  scene.add(root);

  // ---------------- Sky dome ----------------
  const skyGeo = new THREE.SphereGeometry(160, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vPos; uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec3 d = normalize(vPos);
        float h = d.y*0.5+0.5;
        vec3 horizon = vec3(0.28,0.10,0.07);
        vec3 mid = vec3(0.16,0.07,0.09);
        vec3 top = vec3(0.05,0.03,0.06);
        vec3 col = mix(horizon, mid, smoothstep(0.35,0.6,h));
        col = mix(col, top, smoothstep(0.6,0.95,h));
        // churning smoke clouds
        float n = noise(d.xz*4.0 + vec2(uTime*0.02, uTime*0.013));
        n += 0.5*noise(d.xz*9.0 - vec2(uTime*0.03,0.0));
        col += vec3(0.20,0.08,0.04)*n*smoothstep(0.2,0.75,h);
        // hot glow near horizon
        col += vec3(0.5,0.16,0.03)*pow(1.0-abs(d.y),6.0)*0.7;
        // stars/embers
        float st = step(0.9985, hash(floor(d.xz*260.0+d.y*90.0)));
        col += vec3(1.0,0.6,0.3)*st*(0.4+0.6*sin(uTime*3.0+d.x*40.0));
        gl_FragColor = vec4(col,1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // ---------------- Floor ----------------
  // central stone disc
  const floor = mesh(new THREE.CircleGeometry(WALL_R + 2, 64), M.ground.clone(), 0, 0, 0);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.material.map.repeat.set(10, 10);
  floor.material.roughnessMap.repeat.set(10, 10);
  floor.material.normalMap.repeat.set(10, 10);
  floor.material.needsUpdate = true;
  root.add(floor);

  // radial stone tiles / metal inlays forming a ritual circle
  const ringMat = M.metal.clone();
  for (let r = 6; r <= 24; r += 6) {
    const ring = mesh(new THREE.TorusGeometry(r, 0.14, 6, 64), ringMat, 0, 0.06, 0);
    ring.rotation.x = Math.PI / 2;
    root.add(ring);
    const inner = mesh(new THREE.RingGeometry(r - 0.5, r - 0.42, 64), M.lavaDim, 0, 0.02, 0);
    inner.rotation.x = -Math.PI / 2;
    root.add(inner);
  }
  // radial spokes
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const spoke = mesh(box(0.22, 0.06, 8), M.metalDark, Math.cos(a) * 15, 0.05, Math.sin(a) * 15);
    spoke.rotation.y = -a;
    root.add(spoke);
  }
  // scattered floor slabs / cracked tiles
  for (let i = 0; i < 90; i++) {
    const a = rand(0, Math.PI * 2), r = rand(4, WALL_R - 1);
    const w = rand(0.8, 2.4), d = rand(0.8, 2.4);
    const slab = mesh(box(w, rand(0.06, 0.22), d), pick([M.stone, M.stoneDark, M.ground]),
      Math.cos(a) * r, 0.06, Math.sin(a) * r);
    slab.rotation.y = rand(0, Math.PI);
    slab.rotation.x = rand(-0.06, 0.06);
    root.add(slab);
  }

  // ---------------- Lava fissures ----------------
  const lavaPools = [];
  for (let i = 0; i < 7; i++) {
    const a = rand(0, Math.PI * 2), r = rand(10, WALL_R - 5);
    const px = Math.cos(a) * r, pz = Math.sin(a) * r;
    const rad = rand(1.4, 3.2);
    const pool = mesh(new THREE.CircleGeometry(rad, 24), M.lava, px, 0.09, pz);
    pool.rotation.x = -Math.PI / 2;
    root.add(pool);
    // dark crust rim
    const rim = mesh(new THREE.TorusGeometry(rad + 0.18, 0.35, 8, 24), M.stoneDark, px, 0.05, pz);
    rim.rotation.x = Math.PI / 2;
    root.add(rim);
    lavaPools.push({ mesh: pool, x: px, z: pz, r: rad, phase: rand(0, 10) });
  }

  // ---------------- Perimeter wall (gothic segments) ----------------
  const wallGroup = new THREE.Group();
  root.add(wallGroup);
  const N = 24;
  let runeLightBudget = 3; // cap real point lights (software renderer cost)
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const ang = a;
    const R = WALL_R;
    const seg = new THREE.Group();
    seg.position.set(Math.cos(ang) * R, 0, Math.sin(ang) * R);
    seg.rotation.y = -ang + Math.PI / 2;
    // main wall block
    const h = rand(7, 10);
    const wblk = mesh(box(6.2, h, 1.6), M.stone, 0, h / 2, 0);
    seg.add(wblk);
    // buttress
    const butt = mesh(box(1.2, h * 1.05, 2.6), M.stoneDark, 0, h * 0.5, -0.9);
    seg.add(butt);
    // pointed arch top / merlon
    const cap = mesh(cyl(0.05, 1.5, 2.2, 6), M.stoneDark, 0, h + 1.1, 0);
    seg.add(cap);
    // vertical ribs
    for (let k = -1; k <= 1; k += 2) {
      const rib = mesh(box(0.4, h * 0.9, 0.4), M.metalDark, k * 2.7, h * 0.45, -0.85);
      seg.add(rib);
    }
    // glowing rune insets (emissive + sprite, only a few real lights)
    if (i % 3 === 0) {
      const ru = mesh(box(0.5, 1.6, 0.08), M.rune, 0, h * 0.55, -0.83);
      seg.add(ru);
      const rg = new THREE.Sprite(glowMaterial(0x36d8ff, 0.5, 3));
      rg.position.set(0, h * 0.55, -0.7); rg.scale.set(3, 3, 1);
      seg.add(rg);
      if (runeLightBudget-- > 0) {
        const pl = new THREE.PointLight(0x36aaff, 7, 18, 2);
        pl.position.set(0, h * 0.55, -1.5); seg.add(pl);
      }
    }
    wallGroup.add(seg);
  }

  // ---------------- Pillars / cover ----------------
  const pillars = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rand(-0.15, 0.15);
    const r = rand(12, 20);
    const px = Math.cos(a) * r, pz = Math.sin(a) * r;
    pillars.push({ x: px, z: pz, r: 1.1 });
    const g = new THREE.Group();
    g.position.set(px, 0, pz);
    const H = rand(5, 8);
    // base
    g.add(mesh(box(2.2, 0.7, 2.2), M.stoneDark, 0, 0.35, 0));
    // shaft (fluted via several cylinders)
    const shaft = mesh(cyl(0.85, 1.0, H, 10), M.stone, 0, H / 2 + 0.7, 0);
    g.add(shaft);
    for (let f = 0; f < 8; f++) {
      const fa = (f / 8) * Math.PI * 2;
      const flute = mesh(cyl(0.12, 0.12, H, 6), M.stoneDark, Math.cos(fa) * 0.92, H / 2 + 0.7, Math.sin(fa) * 0.92);
      g.add(flute);
    }
    // capital
    g.add(mesh(cyl(1.3, 0.95, 0.8, 10), M.stone, 0, H + 0.9, 0));
    // spiked crown
    for (let s = 0; s < 5; s++) {
      const sa = (s / 5) * Math.PI * 2;
      g.add(mesh(cyl(0.02, 0.22, 1.1, 5), M.stoneDark, Math.cos(sa) * 0.8, H + 1.7, Math.sin(sa) * 0.8));
    }
    // broken top for some
    if (i % 3 === 0) {
      const broken = mesh(new THREE.DodecahedronGeometry(1.1, 0), M.stone, 0, H + 1.4, 0);
      broken.rotation.set(rand(0, 1), rand(0, 1), rand(0, 1));
      g.add(broken);
    }
    // brazier on top of some pillars (sprite glow, light only on a few)
    if (i % 2 === 0) {
      const bowl = mesh(cyl(0.7, 0.35, 0.5, 10), M.metalDark, 0, H + 1.6, 0);
      g.add(bowl);
      const flame = new THREE.Sprite(glowMaterial(0xff7a20, 0.9, 4));
      flame.position.set(0, H + 2.1, 0); flame.scale.set(3.2, 3.2, 1);
      g.add(flame);
      pillars[pillars.length - 1].flame = flame;
      if (i % 4 === 0) {
        const fl = new THREE.PointLight(0xff6a20, 14, 22, 2);
        fl.position.set(0, H + 2.0, 0); g.add(fl);
        pillars[pillars.length - 1].light = fl;
      }
    }
    root.add(g);
  }

  // ---------------- Rubble, bone spikes, chains ----------------
  for (let i = 0; i < 60; i++) {
    const a = rand(0, Math.PI * 2), r = rand(6, WALL_R - 1);
    const s = rand(0.3, 1.1);
    const rock = mesh(new THREE.DodecahedronGeometry(s, 0), pick([M.stone, M.stoneDark, M.ground]),
      Math.cos(a) * r, s * 0.5, Math.sin(a) * r);
    rock.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    root.add(rock);
  }
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2), r = rand(9, WALL_R - 2);
    const H = rand(1.2, 3.6);
    const spike = mesh(cyl(0.02, rand(0.25, 0.5), H, 6), M.bone,
      Math.cos(a) * r, H / 2, Math.sin(a) * r);
    spike.rotation.z = rand(-0.2, 0.2); spike.rotation.x = rand(-0.2, 0.2);
    root.add(spike);
  }
  // hanging chains from wall
  for (let i = 0; i < 12; i++) {
    const a = rand(0, Math.PI * 2);
    const R = WALL_R - 0.5;
    const cx = Math.cos(a) * R, cz = Math.sin(a) * R;
    const len = rand(3, 6);
    const chainG = new THREE.Group();
    chainG.position.set(cx, 9, cz);
    for (let k = 0; k < Math.floor(len / 0.5); k++) {
      const link = mesh(new THREE.TorusGeometry(0.16, 0.05, 6, 10), M.metalDark, 0, -k * 0.5, 0);
      link.rotation.x = k % 2 ? Math.PI / 2 : 0;
      chainG.add(link);
    }
    root.add(chainG);
  }

  // ---------------- Braziers at ground ----------------
  const braziers = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, r = WALL_R - 3;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r;
    const g = new THREE.Group(); g.position.set(px, 0, pz);
    g.add(mesh(cyl(0.25, 0.4, 1.4, 8), M.metalDark, 0, 0.7, 0));
    g.add(mesh(cyl(0.75, 0.45, 0.45, 10), M.metal, 0, 1.5, 0));
    const fire = mesh(new THREE.IcosahedronGeometry(0.45, 0), M.lava, 0, 1.85, 0);
    g.add(fire);
    const flame = new THREE.Sprite(glowMaterial(0xff8a20, 0.95, 4));
    flame.position.set(0, 2.0, 0); flame.scale.set(3.5, 3.5, 1);
    g.add(flame);
    // only 4 real ground lights; the rest are faked with emissive + sprite glow
    let pl = null;
    if (i % 2 === 0) {
      pl = new THREE.PointLight(0xff6a18, 16, 26, 2);
      pl.position.set(0, 2.1, 0); g.add(pl);
    }
    root.add(g);
    braziers.push({ light: pl, flame, fire, phase: rand(0, 10), x: px, z: pz });
  }

  // ---------------- Global lighting ----------------
  // Bright ambient/hemi base so albedo reads even where no local light reaches.
  scene.add(new THREE.AmbientLight(0xb09080, 1.15));
  const hemi = new THREE.HemisphereLight(0xa8c0e0, 0x8a4020, 1.15);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffc090, 1.5);
  key.position.set(20, 35, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -35; key.shadow.camera.right = 35;
  key.shadow.camera.top = 35; key.shadow.camera.bottom = -35;
  key.shadow.camera.near = 1; key.shadow.camera.far = 90;
  key.shadow.bias = -0.001;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x4488ff, 0.5);
  rim.position.set(-18, 14, -20); scene.add(rim);
  // central hell glow from below
  const coreLight = new THREE.PointLight(0xff4400, 10, 60, 2);
  coreLight.position.set(0, -2, 0); scene.add(coreLight);

  // fog
  scene.fog = new THREE.FogExp2(0x2a1410, 0.012);

  // ---------------- Ambient ember particles ----------------
  const EMBERS = 420;
  const eg = new THREE.BufferGeometry();
  const epos = new Float32Array(EMBERS * 3);
  const evel = new Float32Array(EMBERS * 3);
  const ecol = new Float32Array(EMBERS * 3);
  for (let i = 0; i < EMBERS; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, WALL_R);
    epos[i * 3] = Math.cos(a) * r;
    epos[i * 3 + 1] = rand(0.2, 16);
    epos[i * 3 + 2] = Math.sin(a) * r;
    evel[i * 3] = rand(-0.15, 0.15);
    evel[i * 3 + 1] = rand(0.25, 1.1);
    evel[i * 3 + 2] = rand(-0.15, 0.15);
    const warm = Math.random() > 0.3;
    ecol[i * 3] = warm ? rand(0.8, 1.0) : rand(0.2, 0.4);
    ecol[i * 3 + 1] = warm ? rand(0.25, 0.6) : rand(0.5, 0.8);
    ecol[i * 3 + 2] = warm ? rand(0.05, 0.2) : rand(0.8, 1.0);
  }
  eg.setAttribute('position', new THREE.BufferAttribute(epos, 3));
  eg.setAttribute('color', new THREE.BufferAttribute(ecol, 3));
  const emberMat = new THREE.PointsMaterial({
    size: 0.18, map: glowTexture(), vertexColors: true, transparent: true,
    opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
    sizeAttenuation: true,
  });
  const embers = new THREE.Points(eg, emberMat);
  scene.add(embers);

  // dust motes (cool)
  const DUST = 180;
  const dg = new THREE.BufferGeometry();
  const dpos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const a = rand(0, Math.PI * 2), r = rand(0, WALL_R);
    dpos[i * 3] = Math.cos(a) * r; dpos[i * 3 + 1] = rand(0.5, 14); dpos[i * 3 + 2] = Math.sin(a) * r;
  }
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({
    size: 0.07, color: 0x7799bb, transparent: true, opacity: 0.4,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(dust);

  return {
    root, pillars, braziers, lavaPools, embers, dust, sky,
    epos, evel, embersCount: EMBERS, dpos, dustCount: DUST,
    colliders: pillars, // simple circular cover
    update(t, dt) {
      skyMat.uniforms.uTime.value = t;
      // embers rise and wrap
      const P = embers.geometry.attributes.position.array;
      for (let i = 0; i < EMBERS; i++) {
        P[i * 3] += evel[i * 3] * dt;
        P[i * 3 + 1] += evel[i * 3 + 1] * dt;
        P[i * 3 + 2] += evel[i * 3 + 2] * dt;
        if (P[i * 3 + 1] > 17) {
          const a = rand(0, Math.PI * 2), r = rand(0, WALL_R);
          P[i * 3] = Math.cos(a) * r; P[i * 3 + 1] = 0.2; P[i * 3 + 2] = Math.sin(a) * r;
        }
      }
      embers.geometry.attributes.position.needsUpdate = true;
      // dust slow drift
      const D = dust.geometry.attributes.position.array;
      for (let i = 0; i < DUST; i++) {
        D[i * 3 + 1] += dt * 0.15;
        D[i * 3] += Math.sin(t * 0.3 + i) * dt * 0.05;
        if (D[i * 3 + 1] > 15) D[i * 3 + 1] = 0.5;
      }
      dust.geometry.attributes.position.needsUpdate = true;
      // flicker
      for (const b of braziers) {
        const f = 0.75 + Math.sin(t * 9 + b.phase) * 0.15 + Math.sin(t * 23 + b.phase * 3) * 0.1;
        if (b.light) b.light.intensity = 14 * f;
        b.flame.scale.setScalar(3.2 * f + 0.6);
        b.fire.scale.setScalar(0.8 + f * 0.4);
        b.fire.rotation.y += dt * 2;
      }
      for (const p of pillars) {
        const f = 0.75 + Math.sin(t * 7 + p.x) * 0.2;
        if (p.light) p.light.intensity = 12 * f;
        if (p.flame) p.flame.scale.setScalar(2.8 * f + 0.5);
      }
      // lava pulse
      for (const l of lavaPools) {
        l.mesh.material.emissiveIntensity = 2.0 + Math.sin(t * 3 + l.phase) * 0.8;
      }
    },
  };
}
