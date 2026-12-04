// GPU-friendly pooled particle system + impact / speed-line VFX.
import * as THREE from '../../_shared/three.module.js';

export class Particles {
  constructor(scene, T, max = 900) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.siz = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.vel = new Float32Array(max * 3);
    this.grav = new Float32Array(max);
    this.head = 0;
    this.count = 0;

    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3); this.aPos.setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(this.col, 3); this.aCol.setUsage(THREE.DynamicDrawUsage);
    this.aSiz = new THREE.BufferAttribute(this.siz, 1); this.aSiz.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('aColor', this.aCol);
    geo.setAttribute('aSize', this.aSiz);
    geo.setDrawRange(0, 0);

    // additive point sprite material: soft disc * per-particle color & size
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: T.soft } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSize; attribute vec3 aColor;
        varying vec3 vColor;
        void main(){
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position,1.0);
          gl_PointSize = aSize * (300.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uTex; varying vec3 vColor;
        void main(){
          vec4 t = texture2D(uTex, gl_PointCoord);
          gl_FragColor = vec4(vColor, 1.0) * t.a;
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.geo = geo;

    // ambient floating dust motes (separate, always-on)
    this.ambient = this.buildAmbient(scene, T);
  }

  buildAmbient(scene, T) {
    const N = 220;
    const g = new THREE.BufferGeometry(), p = new Float32Array(N * 3), s = new Float32Array(N), c = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      p[i * 3] = (Math.random() - 0.5) * 44;
      p[i * 3 + 1] = Math.random() * 12 + 0.3;
      p[i * 3 + 2] = (Math.random() - 0.5) * 44;
      s[i] = 0.04 + Math.random() * 0.07;
      const w = 0.6 + Math.random() * 0.4;
      c[i * 3] = w; c[i * 3 + 1] = w * 0.92; c[i * 3 + 2] = w * 0.72;
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(s, 1));
    g.setAttribute('aColor', new THREE.BufferAttribute(c, 3));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: T.soft }, uTime: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aSize; attribute vec3 aColor; uniform float uTime; varying vec3 vC; varying float vTw;
        void main(){ vC=aColor; vec3 q=position; q.x+=sin(uTime*0.3+q.y)*0.5; q.y+=sin(uTime*0.2+q.x)*0.3;
        vTw=0.5+0.5*sin(uTime*1.5+position.x*3.0+position.z);
        vec4 mv=modelViewMatrix*vec4(q,1.0); gl_PointSize=aSize*(300.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D uTex; varying vec3 vC; varying float vTw;
        void main(){ gl_FragColor=vec4(vC,1.0)*texture2D(uTex,gl_PointCoord).a*(0.25+0.35*vTw); }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
    return m;
  }

  spawn(x, y, z, vx, vy, vz, life, size, r, g, b, gravity = -6) {
    const i = this.head;
    this.head = (this.head + 1) % this.max;
    this.count = Math.min(this.max, this.count + 1);
    const j = i * 3;
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z;
    this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.col[j] = r; this.col[j + 1] = g; this.col[j + 2] = b;
    this.siz[i] = size; this.life[i] = life; this.maxLife[i] = life; this.grav[i] = gravity;
  }

  // golden spark burst (staff impact)
  sparks(x, y, z, n = 26, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
      const sp = (3 + Math.random() * 7) * power;
      this.spawn(x, y, z,
        Math.cos(a) * Math.cos(e) * sp, Math.abs(Math.sin(e)) * sp * 0.8 + 1.5, Math.sin(a) * Math.cos(e) * sp,
        0.3 + Math.random() * 0.45, 0.1 + Math.random() * 0.13,
        1.0, 0.6 + Math.random() * 0.4, 0.18 + Math.random() * 0.2, -12);
    }
    // bright flash core
    for (let i = 0; i < 5; i++) this.spawn(x, y, z, (Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2, 0.18, 0.5, 1, 0.95, 0.75, -2);
  }

  // dust cloud (ground slam / dodge)
  dust(x, y, z, n = 18, power = 1, color = [0.42, 0.4, 0.32]) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (1 + Math.random() * 4) * power;
      this.spawn(x + (Math.random() - 0.5) * 0.6, y + Math.random() * 0.3, z + (Math.random() - 0.5) * 0.6,
        Math.cos(a) * sp, Math.random() * 1.6 + 0.4, Math.sin(a) * sp,
        0.5 + Math.random() * 0.6, 0.5 + Math.random() * 0.7,
        color[0], color[1], color[2], -1.2);
    }
  }

  // debris chunks (boss slam)
  debris(x, y, z, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
      this.spawn(x, y + 0.2, z, Math.cos(a) * sp, 3 + Math.random() * 5, Math.sin(a) * sp,
        0.7 + Math.random() * 0.6, 0.22 + Math.random() * 0.25, 0.3, 0.28, 0.22, -11);
    }
  }

  // enrage embers rising
  embers(x, y, z, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 1.8;
      this.spawn(x + Math.cos(a) * r, y, z + Math.sin(a) * r,
        (Math.random() - 0.5) * 0.6, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 0.6,
        1.0 + Math.random(), 0.12 + Math.random() * 0.18,
        1.0, 0.42 + Math.random() * 0.3, 0.1, 0.6);
    }
  }

  update(dt, time) {
    this.ambient.uniforms.uTime.value = time;
    const p = this.pos, v = this.vel, l = this.life, ml = this.maxLife, s = this.siz, c = this.col, g = this.grav;
    let alive = 0;
    for (let i = 0; i < this.count; i++) {
      if (l[i] <= 0) { s[i] = 0; continue; }
      l[i] -= dt;
      const j = i * 3;
      v[j + 1] += g[i] * dt;
      p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      if (p[j + 1] < 0.03) { p[j + 1] = 0.03; v[j + 1] *= -0.28; v[j] *= 0.6; v[j + 2] *= 0.6; }
      const fade = Math.max(0, l[i] / ml[i]);
      s[i] = s[i] * 0.995 * (0.4 + fade * 0.6);
      if (l[i] <= 0) s[i] = 0;
      alive++;
    }
    this.geo.setDrawRange(0, this.count);
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true; this.aSiz.needsUpdate = true;
  }
}

// Impact flash: additive sprite that scales & fades quickly.
export class FlashPool {
  constructor(scene, T) {
    this.items = [];
    this.scene = scene;
    this.tex = T.glow;
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: 0xffd08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      m.visible = false; scene.add(m);
      this.items.push({ sprite: m, t: 0, dur: 0, scale: 1 });
    }
  }
  pop(x, y, z, scale = 2.2, dur = 0.28, color = 0xffd08a) {
    const it = this.items.find(o => !o.sprite.visible) || this.items[0];
    it.sprite.visible = true; it.sprite.position.set(x, y, z);
    it.sprite.material.color.setHex(color);
    it.t = 0; it.dur = dur; it.scale = scale;
  }
  update(dt) {
    for (const it of this.items) {
      if (!it.sprite.visible) continue;
      it.t += dt;
      const f = it.t / it.dur;
      if (f >= 1) { it.sprite.visible = false; continue; }
      const s = it.scale * (0.4 + f * 1.3);
      it.sprite.scale.set(s, s, s);
      it.sprite.material.opacity = (1 - f) * 0.95;
    }
  }
}

// Speed-line streaks during a dodge (camera-space lines that fade).
export class SpeedLines {
  constructor(scene) {
    const N = 40, g = new THREE.BufferGeometry(), p = new Float32Array(N * 6), c = new Float32Array(N * 6);
    this.lines = [];
    for (let i = 0; i < N; i++) this.lines.push({ x: 0, y: 0, z: 0, len: 0, a: 0 });
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    this.obj = new THREE.LineSegments(g, m); this.obj.frustumCulled = false; this.obj.renderOrder = 20;
    scene.add(this.obj); this.geo = g; this.mat = m; this.pos = p; this.col = c; this.t = 0;
  }
  trigger() { this.t = 0.3; }
  update(dt, camera) {
    this.t = Math.max(0, this.t - dt);
    this.mat.opacity = this.t > 0 ? Math.min(1, this.t * 3) * 0.5 : 0;
    if (this.t <= 0) return;
    // place streaks in front of camera
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();
    const base = camera.position.clone().addScaledVector(fwd, 4);
    const p = this.pos, c = this.col;
    for (let i = 0; i < this.lines.length; i++) {
      const L = this.lines[i];
      const ox = (Math.random() - 0.5) * 7, oy = (Math.random() - 0.5) * 4;
      const st = base.clone().addScaledVector(right, ox).addScaledVector(up, oy);
      const en = st.clone().addScaledVector(fwd, 1 + Math.random() * 2);
      const j = i * 6;
      p[j] = st.x; p[j + 1] = st.y; p[j + 2] = st.z;
      p[j + 3] = en.x; p[j + 4] = en.y; p[j + 5] = en.z;
      const w = 0.5 + Math.random() * 0.4;
      c[j] = w; c[j + 1] = w * 0.9; c[j + 2] = w * 0.7;
      c[j + 3] = 0; c[j + 4] = 0; c[j + 5] = 0;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}
