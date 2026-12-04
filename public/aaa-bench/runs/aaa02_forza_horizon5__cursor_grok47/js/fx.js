import * as THREE from '../../../_shared/three.module.js';

export function createFX(scene, softMap) {
  const N = 280;
  const positions = new Float32Array(N * 3);
  const colors = new Float32Array(N * 3);
  const sizes = new Float32Array(N);
  const vel = new Float32Array(N * 3);
  const life = new Float32Array(N);
  const maxLife = new Float32Array(N);
  const baseSize = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    positions[i * 3 + 1] = -50;
    life[i] = 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: { uMap: { value: softMap } },
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (300.0 / max(8.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        if (t.a < 0.04) discard;
        gl_FragColor = vec4(vColor, t.a * 0.85);
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  scene.add(points);
  let cursor = 0;

  function spawn(x, y, z, vx, vy, vz, r, g, b, size, ttl) {
    const i = cursor;
    cursor = (cursor + 1) % N;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    vel[i * 3] = vx;
    vel[i * 3 + 1] = vy;
    vel[i * 3 + 2] = vz;
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
    baseSize[i] = size;
    sizes[i] = size;
    life[i] = ttl;
    maxLife[i] = ttl;
  }

  function update(dt) {
    const pos = geo.attributes.position;
    const sz = geo.attributes.aSize;
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) {
        sizes[i] = 0;
        continue;
      }
      life[i] -= dt;
      vel[i * 3 + 1] -= 2.2 * dt;
      positions[i * 3] += vel[i * 3] * dt;
      positions[i * 3 + 1] += vel[i * 3 + 1] * dt;
      positions[i * 3 + 2] += vel[i * 3 + 2] * dt;
      const k = Math.max(0, life[i] / maxLife[i]);
      sizes[i] = baseSize[i] * (0.55 + (1 - k) * 1.4) * k;
    }
    pos.needsUpdate = true;
    sz.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
  }

  return { spawn, update };
}
