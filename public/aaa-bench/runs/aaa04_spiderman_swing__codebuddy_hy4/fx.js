// fx.js — web strands, speed lines, dust motes, spark bursts, muzzle glow
import * as THREE from '../../_shared/three.module.js';
import { makeGlowTexture } from './textures.js';

export function buildFX(scene, camera) {
  const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const softTex = makeGlowTexture('rgba(220,235,255,0.8)', 'rgba(200,220,255,0)');

  // ------------------------------------------------------------ web strands
  // Two thin tapered lines from the wrist to the anchor, with a bright core + soft halo.
  const WEB_SEG = 14;
  function makeWebLine(color, width, opacity) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array((WEB_SEG + 1) * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, linewidth: width, fog: false });
    const line = new THREE.Line(g, m);
    line.frustumCulled = false;
    return line;
  }
  const webCore = makeWebLine(0xffffff, 3, 0.95);
  const webHalo = makeWebLine(0xbfe0ff, 8, 0.28);
  const webWarm = makeWebLine(0xffd9a0, 2, 0.6);
  scene.add(webHalo, webCore, webWarm);
  // Solid tube so the strand has real thickness (WebGL ignores line widths).
  const webTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.55, 1, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  webTube.frustumCulled = false;
  scene.add(webTube);
  const webGroup = { core: webCore, halo: webHalo, warm: webWarm,
    lines: [webHalo, webCore, webWarm, webTube] };
  const _up = new THREE.Vector3(0, 1, 0);
  const _mid = new THREE.Vector3(), _dir = new THREE.Vector3(), _q = new THREE.Quaternion();

  function updateWeb(from, to, visible, t) {
    for (const l of webGroup.lines) l.visible = visible;
    if (!visible) return;
    // orient the tube between wrist and anchor
    _dir.subVectors(to, from);
    const len = _dir.length();
    _mid.addVectors(from, to).multiplyScalar(0.5);
    _q.setFromUnitVectors(_up, _dir.normalize());
    webTube.position.copy(_mid);
    webTube.quaternion.copy(_q);
    webTube.scale.set(1, len, 1);
    webTube.material.opacity = 0.55 + Math.sin(t * 24) * 0.15;
    for (const l of webGroup.lines) {
      if (l === webTube) continue;
      const p = l.geometry.attributes.position;
      for (let i = 0; i <= WEB_SEG; i++) {
        const f = i / WEB_SEG;
        // slight catenary sag + shimmer along the strand
        const sag = Math.sin(f * Math.PI) * (3 + Math.sin(t * 6 + f * 10) * 1.2);
        const shimmer = Math.sin(f * 40 + t * 22) * 0.35;
        p.setXYZ(i,
          from.x + (to.x - from.x) * f + shimmer,
          from.y + (to.y - from.y) * f - sag,
          from.z + (to.z - from.z) * f + shimmer);
      }
      p.needsUpdate = true;
    }
    webCore.material.opacity = 0.8 + Math.sin(t * 30) * 0.15;
  }

  // web impact glow sprite at the anchor
  const anchorGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xbfe8ff,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9, fog: false }));
  anchorGlow.scale.set(10, 10, 1);
  scene.add(anchorGlow);
  function setAnchor(pos, visible) { anchorGlow.visible = visible; if (visible) anchorGlow.position.copy(pos); }

  // ------------------------------------------------------------ dust / air motes (camera-attached)
  const DUST = 240;
  const dustPos = new Float32Array(DUST * 3);
  const dustVel = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 180;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 140;
    dustPos[i * 3 + 2] = -10 - Math.random() * 160;
    dustVel[i] = 0.5 + Math.random() * 1.5;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: softTex, color: 0xffe6c0, size: 1.6, sizeAttenuation: true, transparent: true,
    opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  dust.frustumCulled = false;
  camera.add(dust); // dust lives in camera space so it always streaks past the lens
  scene.add(camera);

  function updateDust(dt, speed) {
    const p = dustGeo.attributes.position;
    const flow = 30 + speed * 0.9;
    for (let i = 0; i < DUST; i++) {
      let z = p.getZ(i) + flow * dt * dustVel[i];
      if (z > 8) {
        z = -170;
        p.setX(i, (Math.random() - 0.5) * 180);
        p.setY(i, (Math.random() - 0.5) * 140);
      }
      p.setZ(i, z);
    }
    p.needsUpdate = true;
    dust.material.opacity = 0.25 + Math.min(0.45, speed * 0.006);
  }

  // ------------------------------------------------------------ speed lines (radial streaks, screen-space)
  const SL = 90;
  const slGeo = new THREE.BufferGeometry();
  const slPos = new Float32Array(SL * 2 * 3);
  const slSeed = new Float32Array(SL * 3); // angle, radius, speed
  for (let i = 0; i < SL; i++) {
    slSeed[i * 3] = Math.random() * Math.PI * 2;
    slSeed[i * 3 + 1] = 0.2 + Math.random() * 0.9;
    slSeed[i * 3 + 2] = 0.6 + Math.random() * 1.2;
  }
  slGeo.setAttribute('position', new THREE.BufferAttribute(slPos, 3));
  const slMat = new THREE.LineBasicMaterial({ color: 0xffd9b0, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const speedLines = new THREE.LineSegments(slGeo, slMat);
  speedLines.frustumCulled = false;
  camera.add(speedLines);

  function updateSpeedLines(dt, speed, t) {
    const intensity = Math.max(0, Math.min(1, (speed - 40) / 90));
    slMat.opacity = intensity * 0.5;
    speedLines.visible = intensity > 0.02;
    if (!speedLines.visible) return;
    const len = 0.06 + intensity * 0.22;
    for (let i = 0; i < SL; i++) {
      const a = slSeed[i * 3];
      let r = slSeed[i * 3 + 1] - dt * slSeed[i * 3 + 2] * (0.4 + intensity * 1.4);
      if (r < 0.12) r += 0.85;
      slSeed[i * 3 + 1] = r;
      const ca = Math.cos(a), sa = Math.sin(a);
      const near = -6, far = -6;
      // project onto a plane in front of the camera (camera-local z = -6)
      const x0 = ca * r * 7, y0 = sa * r * 4;
      const x1 = ca * (r + len) * 7, y1 = sa * (r + len) * 4;
      slPos[i * 6 + 0] = x0; slPos[i * 6 + 1] = y0; slPos[i * 6 + 2] = near;
      slPos[i * 6 + 3] = x1; slPos[i * 6 + 4] = y1; slPos[i * 6 + 5] = far;
    }
    slGeo.attributes.position.needsUpdate = true;
  }

  // ------------------------------------------------------------ spark burst pool (world space)
  const SPARKS = 220;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkLife = new Float32Array(SPARKS);
  const sparkVel = new Float32Array(SPARKS * 3);
  const sparkCol = new Float32Array(SPARKS * 3);
  for (let i = 0; i < SPARKS; i++) sparkLife[i] = 0;
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  spGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({
    map: glowTex, size: 2.4, sizeAttenuation: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, vertexColors: true, fog: false,
  }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  let sparkCursor = 0;

  function burst(pos, color, n = 30, spread = 22) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = sparkCursor; sparkCursor = (sparkCursor + 1) % SPARKS;
      sparkPos[i * 3] = pos.x; sparkPos[i * 3 + 1] = pos.y; sparkPos[i * 3 + 2] = pos.z;
      sparkVel[i * 3] = (Math.random() - 0.5) * spread;
      sparkVel[i * 3 + 1] = (Math.random() - 0.2) * spread;
      sparkVel[i * 3 + 2] = (Math.random() - 0.5) * spread;
      sparkLife[i] = 0.5 + Math.random() * 0.7;
      sparkCol[i * 3] = c.r; sparkCol[i * 3 + 1] = c.g; sparkCol[i * 3 + 2] = c.b;
    }
  }

  function updateSparks(dt) {
    for (let i = 0; i < SPARKS; i++) {
      if (sparkLife[i] <= 0) { sparkPos[i * 3 + 1] = -9999; continue; }
      sparkLife[i] -= dt;
      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
      sparkVel[i * 3 + 1] -= 18 * dt;
      const f = Math.max(0, sparkLife[i]);
      sparkCol[i * 3] *= 0.985; sparkCol[i * 3 + 1] *= 0.985; sparkCol[i * 3 + 2] *= 0.985;
    }
    spGeo.attributes.position.needsUpdate = true;
    spGeo.attributes.color.needsUpdate = true;
  }

  // ------------------------------------------------------------ trailing ribbon (web fluid trail)
  const TRAIL = 26;
  const trailPos = new Float32Array(TRAIL * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ color: 0xdceeff,
    transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  trail.frustumCulled = false;
  scene.add(trail);
  const trailPts = [];
  for (let i = 0; i < TRAIL; i++) trailPts.push(new THREE.Vector3());

  function pushTrail(p) {
    for (let i = TRAIL - 1; i > 0; i--) trailPts[i].copy(trailPts[i - 1]);
    trailPts[0].copy(p);
    const a = trailGeo.attributes.position;
    for (let i = 0; i < TRAIL; i++) a.setXYZ(i, trailPts[i].x, trailPts[i].y, trailPts[i].z);
    a.needsUpdate = true;
  }

  return { updateWeb, setAnchor, updateDust, updateSpeedLines, burst, updateSparks, pushTrail,
    webGroup, anchorGlow };
}
