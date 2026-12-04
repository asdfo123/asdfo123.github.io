import * as THREE from 'three';
import { makeGlow } from './textures.js';

// GPU-friendly pooled particle system using a single Points cloud.
export class Particles {
  constructor(scene, max = 900) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.gravity = new Float32Array(max);
    this.head = 0;
    for (let i = 0; i < max; i++) { this.life[i] = 0; this.pos[i * 3 + 1] = -9999; }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('psize', new THREE.BufferAttribute(this.size, 1));
    const tex = makeGlow(0xffffff);
    const m = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: tex } },
      vertexShader: `
        attribute float psize; attribute vec3 color;
        varying vec3 vColor;
        void main(){ vColor=color; vec4 mv=modelViewMatrix*vec4(position,1.0);
          gl_PointSize=psize*(300.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `
        uniform sampler2D uTex; varying vec3 vColor;
        void main(){ vec4 t=texture2D(uTex,gl_PointCoord); gl_FragColor=vec4(vColor,t.a);
          if(gl_FragColor.a<0.02) discard; }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.geo = g;
    scene.add(this.points);
  }
  spawn(x, y, z, vx, vy, vz, color, size, life, gravity = 0) {
    const i = this.head; this.head = (this.head + 1) % this.max;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = color.r; this.col[i3 + 1] = color.g; this.col[i3 + 2] = color.b;
    this.size[i] = size; this.life[i] = life; this.maxLife[i] = life; this.gravity[i] = gravity;
  }
  step(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const i3 = i * 3;
      if (this.life[i] <= 0) { this.pos[i3 + 1] = -9999; this.size[i] = 0; continue; }
      this.vel[i3 + 1] -= this.gravity[i] * dt;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      const f = this.life[i] / this.maxLife[i];
      this.col[i3] *= 1; // keep color; fade via size
      this.size[i] = this.size[i] * 0.995 + 0.001;
      void f;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.psize.needsUpdate = true;
  }
  dust(x, y, z, amount = 1, speed = 1) {
    const c = new THREE.Color(0xd8c39a);
    for (let i = 0; i < amount; i++) {
      this.spawn(x + (Math.random() - 0.5) * 1.2, y + Math.random() * 0.3, z + (Math.random() - 0.5) * 1.2,
        (Math.random() - 0.5) * 2 * speed, 0.6 + Math.random() * 1.4, (Math.random() - 0.5) * 2 * speed,
        c, 1.6 + Math.random() * 1.6, 0.5 + Math.random() * 0.5, 1.6);
    }
  }
  sparks(x, y, z, amount = 8) {
    const c = new THREE.Color(0xffcf5a);
    for (let i = 0; i < amount; i++) {
      this.spawn(x, y, z,
        (Math.random() - 0.5) * 9, Math.random() * 5 + 1, (Math.random() - 0.5) * 9,
        c, 0.9 + Math.random(), 0.3 + Math.random() * 0.3, 12);
    }
  }
  boostFlame(x, y, z, dir, amount = 3) {
    const c = new THREE.Color(0x53bdff);
    const c2 = new THREE.Color(0xffffff);
    for (let i = 0; i < amount; i++) {
      this.spawn(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.2, z,
        dir.x * (6 + Math.random() * 5) + (Math.random() - 0.5), (Math.random() - 0.5) * 0.6,
        dir.z * (6 + Math.random() * 5) + (Math.random() - 0.5),
        i % 2 ? c2 : c, 1.4 + Math.random() * 1.4, 0.18 + Math.random() * 0.2, 0);
    }
  }
}

// Speed lines / wind streaks near camera at high speed (screen-space DOM overlay handled in HUD),
// plus world-space streak quads for a sense of motion.
export class SpeedStreaks {
  constructor(scene) {
    const n = 60;
    const pos = new Float32Array(n * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending });
    this.lines = new THREE.LineSegments(g, m);
    this.lines.frustumCulled = false;
    this.mat = m; this.pos = pos; this.n = n;
    scene.add(this.lines);
    this.seed = Array.from({ length: n }, () => ({
      a: Math.random() * Math.PI * 2, r: 3 + Math.random() * 10, y: Math.random() * 5 - 1, l: 1 + Math.random() * 3,
    }));
  }
  update(camPos, camDir, speed01) {
    this.mat.opacity = Math.max(0, (speed01 - 0.45)) * 0.5;
    if (this.mat.opacity < 0.01) return;
    const p = this.pos;
    for (let i = 0; i < this.n; i++) {
      const s = this.seed[i];
      const x = camPos.x + Math.cos(s.a) * s.r;
      const z = camPos.z + Math.sin(s.a) * s.r;
      const y = camPos.y + s.y;
      const i6 = i * 6;
      p[i6] = x; p[i6 + 1] = y; p[i6 + 2] = z;
      p[i6 + 3] = x - camDir.x * s.l * (0.5 + speed01);
      p[i6 + 4] = y - camDir.y * s.l * (0.5 + speed01);
      p[i6 + 5] = z - camDir.z * s.l * (0.5 + speed01);
    }
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}
